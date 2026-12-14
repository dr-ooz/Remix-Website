/* THE stat color palette for the whole DoozDex site: one color per 10 base-stat
   points. Entry 0 = 0-9, 1 = 10-19, ... 24 = 240-249, 25 = 250 and up.
   Finalized by Dooz 2026-11-16 (40-99 retouched the same day); 110-209 re-paced 2026-11-17,
   and everything from 200 up is one color. 110-149 evened out 2026-12-13
   (120s and 130s looked the same). Only change when Dooz asks;
   on localhost the Colors button (js/remix_color_editor.js) previews changes; saving them edits this array.

   Used by: the boss guide (remix_bossguide.js), the DoozDex sidebar
   (doozdex-sidebar/alia/src/utils/constants.ts reads this file at build time),
   and any future site page that colors stats. Keep the array as plain JSON
   (double quotes, one line) - the sidebar build parses it. */
var REMIX_STAT_COLORS = ["#4f0303","#610505","#880707","#ae2400","#d15d00","#e48c01","#f4c216","#f4e50c","#e8ff00","#bdf300","#8ae400","#60cf00","#33ae00","#00b858","#00dc6a","#00ff70","#00f289","#00f5bf","#00ffe8","#00f7ff","#00d2ff","#00d2ff","#00d2ff","#00d2ff","#00d2ff","#00d2ff"];

/* Local color editor preview (only on localhost): stat colors not saved yet, in this browser only. */
var REMIX_STAT_COLORS_SAVED = REMIX_STAT_COLORS.slice();
(function () {
	if (!/^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname)) return;
	var p = null;
	try { p = JSON.parse(localStorage.getItem("remixColorPreview") || "null"); } catch (e) {}
	if (p && Array.isArray(p.stats) && p.stats.length === REMIX_STAT_COLORS.length) REMIX_STAT_COLORS.splice(0, p.stats.length, ...p.stats);
})();

/* Color for a base stat value. */
function remixStatColor(v) {
	return REMIX_STAT_COLORS[Math.max(0, Math.min(REMIX_STAT_COLORS.length - 1, Math.floor((v || 0) / 10)))];
}
