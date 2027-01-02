// Calendar rules shared by the Agenda tile, the greeting, the screensavers and the Studio's Agenda tile preview.
// Loaded before 06-kalender.js on the dashboard. The Studio's Agenda tile preview loads only this file,
// so the Studio gets no calendar module (event cache, popup) from it.
(function () {
  if (window.casoraCalendarAllows) return;
  // Timed first (Studio switch in calendar_options, off by default): the Agenda tile ranks a timed event above an all-day one.
  window.casoraCalendarTimedFirst = function (settings) {
    var saved = settings || (window.casoraSettings ? window.casoraSettings() : {});
    return !!(saved && saved.calendar_options && saved.calendar_options.timed_first === true);
  };
  // The calendar popup keeps every event. settings: the object to read the words from (the Studio passes
  // its settings draft); omitted, the saved settings. An entry hides a title when the entry's words appear in the
  // title as whole words, together and in the same order. A word is a run of Unicode letters, combining marks or digits
  // (JavaScript's \b knows only a-z); everything else is a word break. Text is normalized to NFC first, so ü and
  // u + combining diaeresis are the same word. Case is ignored; no plurals. Only the title and the entries decide.
  var words = function (text) { return String(text || '').normalize('NFC').toLowerCase().match(/[\p{L}\p{M}\p{N}]+/gu) || []; };
  var hasPhrase = function (title, entry) {
    for (var i = 0; i + entry.length <= title.length; i++) {
      var j = 0;
      while (j < entry.length && title[i + j] === entry[j]) j++;
      if (j === entry.length) return true;
    }
    return false;
  };
  // The entries (word lists) that hold at least one word; the Studio uses the count for its "filter on" summary.
  // saver (screensavers only): the Screensaver filter's words (calendar_filter_screensaver) count too.
  window.casoraCalendarFilterEntries = function (settings, saver) {
    var saved = settings || (window.casoraSettings ? window.casoraSettings() : {});
    var text = String((saved && saved.calendar_filter) || '');
    if (saver) text += ',' + String((saved && saved.calendar_filter_screensaver) || '');
    return text.split(',').map(words).filter(function (e) { return e.length; });
  };
  window.casoraCalendarAllows = function (title, settings, saver) {
    var entries = window.casoraCalendarFilterEntries(settings, saver);
    var text = words(title);
    return !entries.some(function (entry) { return hasPhrase(text, entry); });
  };
  // The one ranking of the Agenda tile's candidates, used by K.next (tile) and casoraCalendarNext (Studio preview).
  // events: [{ name, start (Date), end, allDay, on, cal }], already filtered. Off (Upstream's rule): a running event
  // wins, then the earliest start. timedFirst (the Studio switch): running timed, then a timed event later today,
  // then running all-day, then the rest; each group by the earliest start. A tie keeps the event listed first.
  window.casoraCalendarBest = function (events, now, timedFirst) {
    var sameDay = function (a, b) { return window.casoraDayKey(a) === window.casoraDayKey(b); };   // "today" as the calendar shows it (Display zone)
    var rank = function (ev) {
      if (!timedFirst) return ev.on ? 0 : 1;
      if (!ev.allDay && ev.on) return 0;
      if (!ev.allDay && ev.start > now && sameDay(ev.start, now)) return 1;
      if (ev.allDay && ev.on) return 2;
      return 3;
    };
    var best = null;
    (events || []).forEach(function (ev) {
      if (!best) { best = ev; return; }
      var r = rank(ev), rb = rank(best);
      if (r < rb || (r === rb && ev.start < best.start)) best = ev;
    });
    return best;
  };
  // What else is on with the pick on its day (#502): the order of the calendars decided which of two events of one day
  // showed, the other one was nowhere. An all-day pick brings the other all-day events of that day and the day's next
  // timed one; a timed pick those that start with it. The same title in two calendars counts once.
  window.casoraCalendarAlso = function (events, best, now) {
    if (!best) return [];
    var day = window.casoraDayKey(best.start > now ? best.start : now), seen = [String(best.name).trim().toLowerCase()];
    var timed = null, also = [];
    var add = function (ev) {
      var t = String(ev.name).trim().toLowerCase();
      if (!t || seen.indexOf(t) >= 0) return;
      seen.push(t); also.push(ev);
    };
    (events || []).slice().sort(function (a, b) { return a.start - b.start; }).forEach(function (ev) {
      if (ev === best) return;
      if (!best.allDay) { if (!ev.allDay && +ev.start === +best.start) add(ev); return; }
      if (window.casoraDayKey(ev.start > now ? ev.start : now) !== day) return;
      if (ev.allDay) add(ev); else if (!timed) timed = ev;
    });
    if (timed) add(timed);
    return also;
  };
  // The Agenda tile's pick (Upstream's rule): one event per calendar from the calendar states (message,
  // start_time, all_day). The order is casoraCalendarBest's. cals: [{ entity, tile }] (tile false is
  // left out); allows(title) skips filtered titles, so a filtered state event leaves its calendar out.
  // timedFirst (optional): the Timed first order; omitted, Upstream's order.
  window.casoraCalendarNext = function (states, cals, now, allows, timedFirst) {
    var events = [];
    (cals || []).forEach(function (c) {
      if (c.tile === false) return;
      var s = states[c.entity], a = s && s.attributes;
      if (!a || !a.message || !a.start_time) return;
      if (allows && !allows(a.message)) return;
      var st = window.casoraCalendarStateTime(a.start_time), en = window.casoraCalendarStateTime(a.end_time || a.start_time);
      if (isNaN(st)) return;
      var ev = { name: a.message, start: st, end: en, allDay: !!a.all_day, on: s.state === 'on', cal: c };
      if (!ev.on && en < now) return;
      events.push(ev);
    });
    return window.casoraCalendarBest(events, now, timedFirst);
  };
})();
