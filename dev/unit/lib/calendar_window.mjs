// Loads window.casoraCalendarWindow (00-finder.js, the calendar popup's request bounds) and the Display zone helpers it
// needs (casora-time.js) into a vm context that runs 06-kalender.js. For the calendar tests that load the popup.
import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';

const read = (f) => fs.readFileSync(new URL('../../../' + f, import.meta.url), 'utf8');
const finder = read('custom_components/casora/scripts/local/00-finder.js');
const timeSource = read('custom_components/casora/scripts/casora-time.js');

export function calendarWindowBlock() {
  const a = finder.indexOf('// casora-calendar-window:start'), b = finder.indexOf('// casora-calendar-window:end');
  assert.ok(a > 0 && b > a, 'casora-calendar-window block found in 00-finder.js');
  return finder.slice(a, b);
}

// The calendar store (00-finder.js): the one place the calendar views ask Home Assistant for events.
export function calendarStoreBlock() {
  const a = finder.indexOf('// casora-calendar-store:start'), b = finder.indexOf('// casora-calendar-store:end');
  assert.ok(a > 0 && b > a, 'casora-calendar-store block found in 00-finder.js');
  return finder.slice(a, b);
}

// Window events for a test window: dispatchEvent reaches what addEventListener took (the store tells the views this way).
function windowEvents(win) {
  const handlers = {}, add = win.addEventListener;
  win.addEventListener = (type, fn, ...rest) => { (handlers[type] = handlers[type] || []).push(fn); if (add) add.call(win, type, fn, ...rest); };
  win.removeEventListener = (type, fn) => { handlers[type] = (handlers[type] || []).filter((f) => f !== fn); };
  win.dispatchEvent = (ev) => { (handlers[ev.type] || []).slice().forEach((fn) => fn(ev)); };
}

export function loadCalendarStore(win) {
  windowEvents(win);
  new Function('window', calendarStoreBlock())(win);
}

// Home Assistant's subscription sends start and end as plain strings and all_day (the REST answer has { dateTime } or { date }).
const toPush = (ev) => ({ ...ev, start: ev.start.dateTime || ev.start.date, end: ev.end.dateTime || ev.end.date, all_day: !ev.start.dateTime });

// The fake Home Assistant connection of the calendar store. answer(entity, start, end) gives the first push: a list in the REST shape, null
// (an error push), or a rejected promise (the subscription fails, as when the calendar is not found). subs: every
// subscription made (closed: true once unsubscribed). push(entity, events) pushes to the open ones; ready() is a reconnect.
export function fakeCalendarConnection(answer) {
  const subs = [], ready = [];
  let order = 0; // openedAt / closedAt: the order of the opens and closes
  return {
    subs,
    connection: {
      addEventListener: (type, fn) => { if (type === 'ready') ready.push(fn); },
      subscribeMessage: (cb, msg, opts) => {
        const sub = { entity: msg.entity_id, start: msg.start, end: msg.end, cb, opts, closed: false };
        subs.push(sub);
        return Promise.resolve(answer(sub.entity, sub.start, sub.end)).then((rows) => {
          const events = rows && rows.map(toPush);
          sub.openedAt = ++order;
          Promise.resolve().then(() => { if (!sub.closed) cb({ events }); });
          return () => { sub.closed = true; sub.closedAt = ++order; return Promise.resolve(); };
        });
      },
    },
    push: (entity, rows) => subs.filter((x) => x.entity === entity && !x.closed).forEach((x) => x.cb({ events: rows && rows.map(toPush) })),
    ready: () => ready.forEach((fn) => fn()),
  };
}

// For the tests that fake the REST answer with callApi: the store's subscription gets that answer as its first push.
export function calendarConnectionFromApi(hass) {
  const fake = fakeCalendarConnection((entity, start, end) => hass.callApi('GET', 'calendars/' + entity + '?start=' + encodeURIComponent(start) + '&end=' + encodeURIComponent(end)));
  hass.connection = fake.connection;
  hass.pushCalendar = fake.push;
  hass.readyCalendar = fake.ready;
  return hass;
}

export function loadCalendarWindowIn(ctx) {
  windowEvents(ctx.window);
  ctx.CustomEvent = CustomEvent;
  vm.runInContext(timeSource, ctx);
  vm.runInContext(calendarWindowBlock(), ctx);
  vm.runInContext(calendarStoreBlock(), ctx);
  return ctx.window.casoraCalendarWindow;
}
