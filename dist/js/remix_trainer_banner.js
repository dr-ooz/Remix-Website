// The banner over a boss team: the Trainer's picture, name and level, Where and When, and the buttons of the two notes.
// Pictures, backgrounds and the colors taken from them: remix_trainer_art.js (made by tools/trainer_banners.py).
// "Simple banners" (the switch above the team) = plain black and white with the purple and blue buttons. A Trainer without a picture
// gets a purple and blue banner. The notes and Where and When belong to remix_boss_notes.js, which calls draw().
var remixTrainerBanner = (function () {
	var KEY = "remixTrainerBanners", HIGH = 164, DEFAULT = ["#6f45b8", "#2c62b4", "#cdb4ff", "#9cc8ff"]; // purple and blue, light Ditto purple and shiny Ditto blue
	var simple = false; try { simple = localStorage.getItem(KEY) === "0"; } catch (e) {}
	var esc = function (s) { return bgEsc(s == null ? "" : s); }, last = null;
	function art(t) {
		var A = typeof REMIX_TRAINER_ART === "undefined" ? null : REMIX_TRAINER_ART, m = /^(.+) #(\d+)$/.exec(t.label), x = A && m && A.trainers[m[1]];
		if (!A || !m) return null;
		var back = x && (x.at && x.at[m[2]] || x.background) || A.backs[m[2]] || "", pic = x ? x.picture : ""; // the Trainer's own background, else the one of the place
		if (!x && !back) return null;
		return {pic: pic, p: A.pictures[pic], back: back, y: back ? A.backgrounds[back].y : 50, colors: A.colors[pic + "|" + back] || DEFAULT};
	}
	// the first text of Where and When (remix-data/trainer_places.txt); what is typed on the site wins, also when it is emptied
	function text(t, n, k) { var p = typeof REMIX_TRAINER_ART !== "undefined" && REMIX_TRAINER_ART.places[t.info.id]; return n[k] != null ? n[k] : p ? p[k === "where" ? 0 : 1] : ""; }
	// fights that share their colors: the same Trainer on the same background
	function group(label) { var m = /^(.+) #(\d+)$/.exec(label), a = art({label: label}); return (m ? m[1] : label) + "|" + (a ? a.back : ""); }
	function ink(c) { var v = [1, 3, 5].map(function (i) { var x = parseInt(c.substr(i, 2), 16) / 255; return x <= .04045 ? x / 12.92 : Math.pow((x + .055) / 1.055, 2.4); }); return .2126 * v[0] + .7152 * v[1] + .0722 * v[2] > .26 ? "#111" : "#fff"; } // black text on a light button
	function auto(t) { var a = art(t); return a ? a.colors : DEFAULT; }
	function palette(t, n) { var a = auto(t); return simple ? DEFAULT : a.map(function (c, i) { return n.colors && n.colors[i] || c; }); }
	function url(n) { return "./img/trainers/" + encodeURIComponent(n) + ".webp"; }
	function place(k, name, v, writing) {
		if (!writing && !v) return "";
		return "<label class='tn-" + k + "'><b>" + name + "</b>" + (writing ? "<input class='tn-in' data-w='" + k + "' value=\"" + esc(v) + "\" placeholder='" + (k === "where" ? "Where is this fight?" : "When in the story?") + "' spellcheck='true' autocomplete='off'>" : "<span>" + esc(v) + "</span>") + "</label>";
	}
	// t = the team (bgTeam), n = its notes, bars = [{k, name, on, full}]; gives back the banner's element
	function draw(t, n, bars, writing) {
		last = [t, n, bars, writing];
		var host = $("#boss-guide"), el = host.children(".tn"), a = simple ? null : art(t), c = palette(t, n), img = "", wh = text(t, n, "where"), we = text(t, n, "when"), vars = "--bn-a:" + c[0] + ";--bn-b:" + c[1] + ";--where:" + c[2] + ";--when:" + c[3] + ";--ink-a:" + ink(c[0]) + ";--ink-b:" + ink(c[1]);
		if (!host.length) return null;
		var f = document.activeElement, w = f && f.classList.contains("tn-in") ? [f.getAttribute("data-w"), f.selectionStart] : null;
		if (!el.length) el = $("<div class='tn'></div>").insertBefore(host.children(".bg-scale"));
		if (a && a.p) {
			var h = 100 / (a.p.face[1] - a.p.face[0]); // the picture's whole height, in % of the banner
			img = "<div class='tn-fig'><img alt='' draggable='false' src='" + url(a.pic) + "' style='height:" + h * a.p.cut + "%;top:" + -a.p.face[0] * h + "%;--mid:" + -a.p.face[2] * 100 + "%'></div>";
		}
		var title = bgEdit("tt:" + t.key).t || t.title;
		el.attr("class", "tn " + (simple ? "tn-simple" : a && a.p ? "tn-pic" : a ? "tn-none tn-place" : "tn-none") + (a && !a.back ? " tn-noback" : "")).attr("style", vars).html(
			"<div class='tn-card'" + (a && a.back ? " style=\"background-image:url('" + url(a.back) + "');background-position:center " + a.y + "%\"" : "") + ">" + img +
			"<div class='tn-tx'><div class='tn-row'>" + (t.info.doubles ? "<span class='tn-dbl' title='This is a Double Battle'>DOUBLE BATTLE</span>" : "") +
			"<span class='bg-tpick' role='button' tabindex='0' title='Click to see another trainer'><span class='tn-name'>" + esc(title) + "</span><span class='bg-caret'>&#9662;</span></span>" + (t.maxLv ? "<span class='tn-lv'>Level " + t.maxLv + "</span>" : "") + "</div>" +
			(writing || wh || we ? "<div class='tn-st'>" + place("where", "Where", wh, writing) + place("when", "When", we, writing) + "</div>" : "") +
			(bars.length ? "<div class='tn-bars'>" + bars.map(function (b) { return "<button type='button' class='bn-bar bn-" + b.k + (b.on ? " on" : "") + "' data-bn='" + b.k + "' aria-expanded='" + b.on + "'><span>" + b.name + "</span>" + (b.full ? "<em>written</em>" : "") + "<i></i></button>"; }).join("") + "</div>" : "") +
			"</div></div><div class='tn-help'><b>Every BP next to a move name is what the switch-in AI sees it as.</b> " + (matchMedia("(hover: none)").matches || innerWidth < 768 ? "Tap" : "Hover over") + " any Ability, Item or Move for details. " + (matchMedia("(hover: none)").matches || innerWidth < 768 ? "Tap" : "Click") + " a Pok&eacute;mon to jump to its changes.</div>");
		host.children(".bn").attr("style", vars);
		if (w) { var i = el.find("[data-w=" + w[0] + "]")[0]; if (i) { i.focus(); i.setSelectionRange(w[1], w[1]); } }
		fit(); return el;
	}
	// a long name gets smaller until name and level stand on one line
	function fit() {
		$("#boss-guide > .tn .tn-row").each(function () {
			var n = $(this).find(".tn-name")[0]; n.style.fontSize = "";
			var z = parseFloat(getComputedStyle(n).fontSize); while (this.scrollWidth > this.clientWidth + 1 && z > 17) n.style.fontSize = (z -= 1) + "px";
		});
	}
	$(window).on("resize", fit);
	$(document).on("change", ".tn-toggle input", function () {
		simple = !this.checked; try { localStorage.setItem(KEY, simple ? "0" : "1"); } catch (e) {}
		if (last && $("#boss-guide > .tn").length) draw.apply(null, last);
	});
	return {
		draw: draw, group: group,
		// the four color fields under the banner (only in the dev view)
		pickers: function (t, n) {
			var c = auto(t).map(function (x, i) { return n.colors && n.colors[i] || x; }); // hidden by the CSS while Simple banners is on
			return "<span class='tn-colors' title='Counts for every fight of this Trainer with this background'>Banner colors" + ["Why This Team?", "Battle Notes", "Where", "When"].map(function (x, i) { return "<label><input type='color' data-tc='" + i + "' value='" + c[i] + "'>" + x + "</label>"; }).join("") + (n.colors ? "<button type='button' data-bn='autocolors'>Automatic colors</button>" : "") + "</span>";
		},
		toggle: function () { return BG_PUB ? "" : "<label class='tn-toggle' title='On: the Trainer and the place of the fight behind the name. Off: simple black and white banners'><input type='checkbox'" + (simple ? "" : " checked") + ">Trainer banners</label>"; }
	};
})();
