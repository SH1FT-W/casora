// Calendar rules shared by the Agenda tile, the greeting, the screensavers and the Studio's Agenda tile preview.
// Loaded before 06-kalender.js on the dashboard. The Studio's Agenda tile preview loads only this file,
// so the Studio gets no calendar module (event cache, popup) from it.
(function () {
  if (window.casoraCalendarAllows) return;
  // calendar_filter is a section: { words, timed_first }. The old form (a plain text) still counts as the words.
  var filterOf = function (settings) {
    var all = settings || (window.casoraSettings ? window.casoraSettings() : {});
    var f = all && all.calendar_filter;
    return f && typeof f === 'object' ? f : { words: f };
  };
  // Timed first (Studio switch, off by default): the Agenda tile ranks a timed event above an all-day one.
  window.casoraCalendarTimedFirst = function (settings) {
    return filterOf(settings).timed_first === true;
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
  window.casoraCalendarFilterEntries = function (settings) {
    return String(filterOf(settings).words || '').split(',').map(words).filter(function (e) { return e.length; });
  };
  window.casoraCalendarAllows = function (title, settings) {
    var entries = window.casoraCalendarFilterEntries(settings);
    var text = words(title);
    return !entries.some(function (entry) { return hasPhrase(text, entry); });
  };
  // The Agenda tile's pick (Upstream's rule): one event per calendar from the calendar states (message,
  // start_time, all_day). A running event wins, then the earliest start. cals: [{ entity, tile }] (tile false is
  // left out); allows(title) skips filtered titles, so a filtered state event leaves its calendar out.
  window.casoraCalendarNext = function (states, cals, now, allows) {
    var best = null;
    (cals || []).forEach(function (c) {
      if (c.tile === false) return;
      var s = states[c.entity], a = s && s.attributes;
      if (!a || !a.message || !a.start_time) return;
      if (allows && !allows(a.message)) return;
      var st = new Date(String(a.start_time).replace(' ', 'T')), en = new Date(String(a.end_time || a.start_time).replace(' ', 'T'));
      if (isNaN(st)) return;
      var ev = { name: a.message, start: st, end: en, allDay: !!a.all_day, on: s.state === 'on', cal: c };
      if (!ev.on && en < now) return;
      if (!best || (ev.on && !best.on) || (ev.on === best.on && st < best.start)) best = ev;
    });
    return best;
  };
})();
