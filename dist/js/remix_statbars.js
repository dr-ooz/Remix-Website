// Damage calc: base stats as bars, like RemixHex's (StatEditor.Remix.cs): short stat names (HP, Atk, Def, SpA, SpD, Spe),
// then the Base box drawn as a bar with the number on it. The box is still typed into as before.
// Full bar = 140, or the Pokemon's highest base stat when that is higher; color = the site's stat palette (remix_stat_colors.js).
// The base boxes are often filled in by code (loading a set) without an event, so the bars check them a few times a second.
(function () {
	var STATS = ["hp", "at", "df", "sa", "sd", "sp"], SHORT = {hp: "HP", at: "Atk", df: "Def", sa: "SpA", sd: "SpD", sp: "Spe"};
	function lighter(hex) { // the bar's top, 30% toward white (RemixHex's gradient)
		var n = parseInt(hex.slice(1), 16), c = [n >> 16, n >> 8 & 255, n & 255].map(function (v) { return Math.round(v + (255 - v) * .3); });
		return "rgb(" + c.join(",") + ")";
	}
	function update() {
		$(".poke-info").each(function () {
			var box = $(this), vals = {}, top = 140;
			STATS.forEach(function (s) { vals[s] = parseInt(box.find("tr." + s + " .base").val(), 10) || 0; if (vals[s] > top) top = vals[s]; });
			STATS.forEach(function (s) {
				var row = box.find("tr." + s), inp = row.find(".base")[0], lab = row.find("th label")[0]; if (!inp) return;
				if (lab && lab.textContent !== SHORT[s]) { lab.title = lab.textContent; lab.textContent = SHORT[s]; }
				var v = vals[s], c = remixStatColor(v), k = v + "|" + top + "|" + c;
				if (inp.getAttribute("data-sb") === k) return;
				inp.setAttribute("data-sb", k); inp.classList.add("rx-barinput"); row.addClass("rx-statrow");
				inp.style.backgroundImage = v ? "linear-gradient(" + lighter(c) + "," + c + ")" : "none";
				inp.style.backgroundSize = (v ? Math.max(12, Math.min(1, v / top) * 100) : 0) + "% 100%";
			});
		});
	}
	$(function () { update(); setInterval(update, 300); });
	$(document).on("change keyup input", ".base", update);
})();
