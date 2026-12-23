// ── Waste calendar fetch (moved out of the casora_trash template) ────────────
// The waste tile and popup need more dates than the sensors give, and the popup is built synchronously, so the
// calendar is read ahead: window._casoraTrashFetch(hass, calendarId) fills window._casoraTrashCal { id, ev } from the
// calendar store (00-finder.js), which keeps it live and tries a failed subscribe again.
(function () {
  if (window._casoraTrashFetch) return;
  let lastRead = null;
  window._casoraTrashFetch = (h, cal) => {
    if (!h || !h.connection) return;
    lastRead = [h, cal];
    // Home Assistant's today and the 399 days after it: readers drop dates before the Home zone's today, and a window
    // that stays the same all day is one subscription (a start at "now" would open one on every render).
    const s = new Date(window.casoraHomeDayStart(Date.now(), h)), e = new Date(window.casoraHomeDayStart(Date.now(), h, 400));
    return window.casoraCalendarEvents(h, cal, { s, e }).then((ev) => { if (!ev.failed) window._casoraTrashCal = { id: cal, ev }; }, () => {});
  };
  // A push from the store: read again, and redraw the tiles when the waste events are new.
  window.addEventListener('casora-calendar-changed', () => {
    if (!lastRead) return;
    const before = window._casoraTrashCal?.ev;
    window._casoraTrashFetch(...lastRead).then(() => { if (window._casoraTrashCal?.ev !== before) window.casoraKickAll?.('calendar'); });
  });
})();
