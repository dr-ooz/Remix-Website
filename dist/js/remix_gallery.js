// Art gallery (gallery.html): one cell per family in Pokédex order, packed into rows at any zoom. A cell opens its before and after panels.
// Data and pictures come from ArtCollage/site_gallery.py (src/gallery/gallery.json, cells/, panels/).
//  - A panel is a base picture (logos, types) with see-through layers on top: og and dooz, each normal or shiny.
//  - gallery.html#mon=Dhelmise opens that Pokémon's cell.
(function () {
	var map = document.getElementById("ga-map"), view = document.getElementById("ga-view"), msg = document.getElementById("ga-msg");
	// Public view: every before and after is open; a showcase only shows once its set is marked "done" (ArtCollage/showcases done.txt).
	// The unfinished showcase pictures aren't on the public site at all (.gitignore).
	var PUB = !window.RemixView || RemixView.pub;
	function finished(set) { return !!(set && set.w && (!PUB || set.done)); }
	var DIR = "./gallery/", data, shiny = false, now = null;
	var STAR = "M10 3.5c.9 6.6 2.9 8.6 9.5 9.5-6.6.9-8.6 2.9-9.5 9.5-.9-6.6-2.9-8.6-9.5-9.5 6.6-.9 8.6-2.9 9.5-9.5zM19 .5c.4 3.2 1.3 4.1 4.5 4.5-3.2.4-4.1 1.3-4.5 4.5-.4-3.2-1.3-4.1-4.5-4.5 3.2-.4 4.1-1.3 4.5-4.5z";
	var KINDS = [["G", "In-game"], ["D", "Doozdex art"]];
	function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
	function sparkle() { return "<svg viewBox='0 0 24 24' aria-hidden='true'><path d='" + STAR + "'/></svg>"; }
	function button(text, cls, fn) { var b = el("button", cls, text); b.type = "button"; b.onclick = fn; return b; }
	function press(b, on) { b.setAttribute("aria-pressed", on ? "true" : "false"); }
	function plain(s) { return String(s).normalize("NFD").toLowerCase().replace(/[^a-z0-9]/g, ""); }
	function layer(set, kind, name, ver) { return DIR + "panels/" + set.i + "-" + kind.toLowerCase() + "-" + name + ".webp?" + ver; }

	// the full drawings (ArtCollage/full_cells.py): only for an opened family card and for a cell you zoomed in on; the gallery itself keeps the small ones (Dooz 12-29)
	var FULL = {};
	function art(a, large) { var f = shiny && a.s ? a.s : a.f; return DIR + "cells/" + (large && FULL[f] ? "full/" + encodeURIComponent(f) + "?" + FULL[f] : encodeURIComponent(f)); }
	function paint(cell) {
		cell.f.a.forEach(function (a, i) {
			var im = cell.pics[i], u = art(a, im.offsetWidth * (window.devicePixelRatio || 1) > a.p[2] * .8);
			if (im.getAttribute("src") !== u) im.src = u;
		});
		cell.pills.forEach(function (i, k) { if (!i.getAttribute("src")) i.src = DIR + "cells/" + cell.f.t[k][0]; });
	}
	var seen = new IntersectionObserver(function (list) {
		list.forEach(function (e) { e.target.near = e.isIntersecting; if (e.isIntersecting) paint(e.target); });
	}, {rootMargin: "600px"});

	// ---- the cells ----
	// Sizes in the data are the units of the big picture (a cell is about 900 high, a title 72). `scale` = pixels per unit.
	var STRIP = 142, GAP = 34, H = 900, K = "remixGalleryZoom", cells = [], scale = 0, single = false;
	var pen = document.createElement("canvas").getContext("2d");
	function wide(text, px) { pen.font = "bold 100px Comfortaa, Arial, sans-serif"; return pen.measureText(text).width * px / 100; }
	// the font sits high in its line: twice the distance between the middle of the capitals and the middle of the line
	var lift = 0;
	function centre() { pen.font = "bold 100px Comfortaa, Arial, sans-serif"; var m = pen.measureText("H"); lift = Math.max(0, m.actualBoundingBoxAscent - m.fontBoundingBoxAscent + m.fontBoundingBoxDescent) / 100; }
	function pct(n) { return n * 100 + "%"; }
	var GROUPS = ["Doozian Forms", "Mega Doozian Forms", "Design Tweaks", "New Pokémon & Evolutions"], heads = []; // f.k in the data
	function heading(g) { var h = el("h2", "ga-group ga-group" + g); h.appendChild(el("span", "", GROUPS[g])); return h; }
	function build() {
		GROUPS.forEach(function (t, g) { heads.push(map.appendChild(heading(g))); });
		data.cells.forEach(function (f) {
			var b = button(null, "ga-cell", function () { show(f); }), t = el("span", "ga-name"), art = el("span", "ga-art"), at = 0;
			b.group = f.group = f.k; b.f = f; b.title = f.n + (f.sub ? " " + f.sub : ""); b.setAttribute("aria-label", b.title);
			// the new Pokémon of a group are gold
			(f.g || []).forEach(function (g) {
				for (var i; (i = f.n.indexOf(g, at)) >= 0; at = i + g.length) { t.appendChild(document.createTextNode(f.n.slice(at, i))); t.appendChild(el("span", "ga-new", g)); }
			});
			t.appendChild(document.createTextNode(f.n.slice(at)));
			if (f.sub) t.appendChild(el("small", "", " " + f.sub));
			function pic(p, cls) {
				var i = el("img", cls); i.alt = "";
				i.style.cssText = "left:" + pct(p[0] / f.w) + ";top:" + pct((p[1] - STRIP) / (f.h - STRIP)) + ";width:" + pct(p[2] / f.w) + ";height:" + pct(p[3] / (f.h - STRIP));
				art.appendChild(i); return i;
			}
			(f.half || []).forEach(function (x) { var line = el("i", "ga-half"); line.style.left = pct(x); art.appendChild(line); });
			b.pics = f.a.map(function (a) { return pic(a.p, (a.wip ? "ga-wip" : "") + (a.x ? " ga-flip" : "")); }); // x: drawn mirrored
			b.pills = f.t.map(function (p) { return pic(p.slice(1)); });
			var mark = el("span", "ga-mark"); mark.innerHTML = sparkle(); b.appendChild(mark); // only seen while the shiny art is on
			b.mark = mark; b.head = t; b.art = art; b.appendChild(t); b.appendChild(art);
			map.appendChild(b); cells.push(b); seen.observe(b);
		});
	}
	// a title that wouldn't fit makes its cell a little wider
	function measure() { centre(); cells.forEach(function (b) { b.long = wide(b.f.n, 1) + (b.f.sub ? wide(" " + b.f.sub, .66) : 0); b.need = Math.max(b.f.w, b.long * 56 + 60); b.unit = b.need * H / b.f.h; }); }

	// Packs the cells into rows without changing their order. Every row keeps (nearly) the same size at any zoom: a row that isn't
	// full gets wider cells instead of bigger drawings. A few sizes close to the wanted one are tried, the one with the fullest rows wins.
	var GROW = 1.05, SHRINK = .95;
	function pack() {
		var W = map.clientWidth, list = cells.filter(function (b) { return !b.hidden; }), n = list.length, tall = Math.max(260, innerHeight * .86), want = scale, top = null;
		if (!W || !n) { map.style.height = "0"; return; }
		// every group has its own heading
		var sets = GROUPS.map(function (t, g) { return g; }).map(function (g) { return list.filter(function (b) { return b.group === g; }); }), y = 0;
		(single || want <= low() * 1.02 ? [1] : [.92, .96, 1, 1.04, 1.08]).forEach(function (k) {
			var r = sets.map(function (l) { return l.length ? rowsAt(want * k, W, l, l.length) : null; }), cost = r.reduce(function (a, q) { return a + (q ? q.cost : 0); }, 0);
			if (!top || cost < top.cost) top = {r: r, cost: cost};
		});
		sets.forEach(function (l, g) {
			heads[g].hidden = !l.length; if (!l.length) return;
			if (y) y += 26;
			heads[g].style.top = y + "px"; y += heads[g].offsetHeight + 10;
			y = place(top.r[g].rows, top.r[g].scale, W, l, tall, y);
		});
		map.style.height = y + "px";
		if (scale > .5) list.forEach(function (b) { if (b.near) paint(b); }); // zoomed in: the sharp drawings
	}
	function rowsAt(scale, W, list, n) {
		var best = [0], from = [0], i, j, rows = [];
		for (i = 1; i <= n; i++) {
			best[i] = Infinity;
			for (j = i - 1; j >= 0; j--) {
				var w = 0, k; for (k = j; k < i; k++) w += list[k].unit;
				var fill = (W / scale - GAP * (i - j - 1)) / w, one = i - j === 1;
				if (!one && (single || fill < SHRINK)) break;
				var off = fill > GROW ? fill / GROW - 1 : 0, cost = i === n ? 0 : off * off;
				if (best[j] + cost < best[i]) { best[i] = best[j] + cost; from[i] = j; }
			}
		}
		for (i = n; i > 0; i = from[i]) rows.unshift([from[i], i]);
		return {rows: rows, scale: scale, cost: best[n] / rows.length};
	}
	function place(rows, scale, W, list, tall, y) {
		var gap = Math.max(4, GAP * scale);
		rows.forEach(function (r, q) {
			var row = list.slice(r[0], r[1]), w = 0, h = H;
			row.forEach(function (b) { w += b.unit; });
			var z = (W - gap * (row.length - 1)) / w, cap = Math.min(tall / h, scale * (q === rows.length - 1 ? 1 : GROW)), s = Math.min(z, Math.max(cap, 0.01));
			var spare = (W - gap * (row.length - 1) - w * s) / row.length, x = 0;
			if (q === rows.length - 1 || single) { x = spare * row.length / 2; spare = 0; } // the last row stays in the middle instead of stretching
			row.forEach(function (b) {
				var cw = b.unit * s + spare, f = b.f, g = s * H / f.h, px = Math.min(72 * s, (cw - 14) / b.long);
				b.style.cssText = "left:" + x + "px;top:" + y + "px;width:" + cw + "px;height:" + h * s + "px";
				b.head.style.cssText = "height:" + STRIP * g + "px;font-size:" + px + "px;padding-top:" + lift * px + "px";
				b.art.style.cssText = "width:" + f.w * g + "px;height:" + (f.h - STRIP) * g + "px";
				b.mark.style.cssText = "left:" + 22 * g + "px;top:" + (STRIP + 24) * g + "px;width:" + Math.max(12, 105 * g) + "px";
				x += cw + gap;
			});
			y += h * s + gap;
		});
		return y;
	}
	// zoom: the slider runs from the whole picture (as wide as the page) to one cell per screen; what you look at stays in place
	var slider = document.getElementById("ga-zoom");
	function low() { return map.clientWidth / 14740; }
	function high() { return Math.max(low() * 1.5, innerHeight * .86 / 900); }
	function toSlider(s) { return Math.log(s / low()) / Math.log(high() / low()) * 100; }
	function zoom(s, y, keep) {
		y = y == null ? innerHeight / 2 : y;
		var hold = null, top = 0, gone = 1e9;
		cells.forEach(function (b) { if (b.hidden) return; var r = b.getBoundingClientRect(), d = Math.max(r.top - y, y - r.bottom, 0); if (d < gone) { gone = d; hold = b; top = r.top - y; } });
		scale = Math.min(high(), Math.max(low(), s)); single = scale >= high() * .97; slider.value = toSlider(scale);
		pack();
		if (hold && scrollY > 0) scrollBy(0, hold.getBoundingClientRect().top - y - (scale > low() * 3 ? Math.min(0, top) : top));
		if (!keep) try { localStorage.setItem(K, scale / Math.sqrt(map.clientWidth)); } catch (e) {}
	}
	// the first visit starts at Dooz' own setting: rows about 220 pixels high on a wide window (12-27)
	function start() { var s = 0; try { s = +localStorage.getItem(K) * Math.sqrt(map.clientWidth); } catch (e) {} return s || Math.max(.21, .0057 * Math.sqrt(map.clientWidth)); }
	slider.oninput = function () { zoom(low() * Math.pow(high() / low(), slider.value / 100)); };
	document.getElementById("ga-out").onclick = function () { zoom(scale / 1.25); };
	document.getElementById("ga-in").onclick = function () { zoom(scale * 1.25); };
	map.addEventListener("wheel", function (e) { if (!e.ctrlKey) return; e.preventDefault(); zoom(scale * Math.exp(-Math.max(-60, Math.min(60, e.deltaY)) / 300), e.clientY); }, {passive: false});
	var width = 0, later = 0;
	window.addEventListener("resize", function () { clearTimeout(later); later = setTimeout(function () { if (data && !view2 && map.clientWidth !== width) { width = map.clientWidth; zoom(start(), null, true); } }, 120); });

	function cross(d) { var b = button("\u00d7", "ga-x", function () { d.close(); }); b.title = "Close"; b.setAttribute("aria-label", "Close"); return b; }
	// one before and after panel
	function panel(set, name, kind, label, gleam) {
		var shiny1 = gleam == null ? shiny : gleam;
		var p = set.p[kind], fig = el("figure"), box = el("div", "ga-panel"), on = [shiny1 && !!p.n[1], shiny1 && !!p.o[1]], imgs = [];
		function src(i) { var v = i ? p.o : p.n; return layer(set, kind, (i ? "og" : "dooz") + (on[i] ? "-shiny" : ""), v[on[i] ? 1 : 0]); }
		var base = el("img"); base.alt = ""; if (gleam != null) base.loading = "lazy"; base.src = layer(set, kind, "base", p.b); box.appendChild(base);
		[0, 1].forEach(function (i) {
			var im = el("img"); im.alt = (i ? "Original " : "Remix ") + name + ", " + label; if (gleam != null) im.loading = "lazy"; im.src = src(i); imgs[i] = im; box.appendChild(im);
		});
		// one switch for the whole picture, in its top right corner (Dooz 12-26: not one beside every logo)
		if (p.n[1] || p.o[1]) {
			var star = button(null, "ga-star2 ga-corner", function () {
				var v = !(on[0] || on[1]);
				[0, 1].forEach(function (i) { on[i] = v && !!(i ? p.o : p.n)[1]; imgs[i].src = src(i); }); press(star, v);
			});
			star.title = "Shiny"; star.setAttribute("aria-label", "Shiny " + label); star.innerHTML = sparkle(); press(star, on[0] || on[1]); box.appendChild(star);
		}
		// the saved picture has no switches; a side that is shiny gets the star beside its logo
		function drawn(fresh) {
				var c = document.createElement("canvas"), x = c.getContext("2d"), all = fresh || [base, imgs[0], imgs[1]];
				c.width = 1250; c.height = 1563; // every layer has this size; never ask the browser (Dooz 12-28: on his phone the shiny ones came out bigger than the types)
				x.fillStyle = "#17141c"; x.fillRect(0, 0, c.width, c.height);
				all.forEach(function (i) { x.drawImage(i, 0, 0, c.width, c.height); });
				p.m.forEach(function (m) {
					if (!on[m[0]]) return;
					var z = c.width * 0.036 / 24;
					x.save(); x.translate(c.width * m[1] / 100 + 8, c.height * m[2] / 100 - 12 * z); x.scale(z, z); x.fillStyle = "#ffe066"; x.fill(new Path2D(STAR)); x.restore();
				});
				return c;
		}
		function closer() {
			var fresh = [base, imgs[0], imgs[1]].map(function (i) { var c = new Image(); c.src = i.src; return c; });
			Promise.all(fresh.map(function (i) { return i.decode(); })).then(function () { enlarge(drawn(fresh), name + ", " + label); }, function () {});
		}
		box.addEventListener("click", function (e) { if (!e.target.closest("button")) closer(); }); box.title = "Click to look closer";
		var cap = el("figcaption");
		cap.appendChild(el("span", "", label));
		// no buttons for it: a click on the picture zooms, copying and saving work with the right mouse button (Dooz 12-27)
		cap.appendChild(el("small", "ga-hint", phone.matches ? "Tap to zoom in" : "Click to zoom in. You can copy or save the picture too."));
		box.tabIndex = 0; box.setAttribute("role", "group"); box.setAttribute("aria-label", name + ", " + label + ", Enter zooms in"); box.addEventListener("keydown", function (e) { if (e.key === "Enter" && e.target === box) closer(); });
		// the panel is three see-through pictures on top of each other: for the right-click menu ("Copy image") one whole picture lies over them
		box.addEventListener("pointerdown", function (e) {
			var old = box.querySelector("canvas"); if (old) old.remove();
			if ((e.button !== 2 && !e.ctrlKey) || ![base, imgs[0], imgs[1]].every(function (i) { return i.complete && i.naturalWidth; })) return;
			var c = drawn(); c.className = "ga-whole"; box.appendChild(c);
		});
		fig.appendChild(box); fig.appendChild(cap);
		return fig;
	}

	// ---- one picture in its own window: scroll or pinch to zoom, drag to move ----
	var big = document.getElementById("ga-big"), frame = big.querySelector(".ga-bigstage"), held = null, Z = 1, X = 0, Y = 0, fit = 1, PW = 1, PH = 1, fingers = {};
	function settle() {
		var w = frame.clientWidth, h = frame.clientHeight, a = PW * Z, b = PH * Z;
		X = a <= w ? (w - a) / 2 : Math.min(0, Math.max(w - a, X)); Y = b <= h ? (h - b) / 2 : Math.min(0, Math.max(h - b, Y));
		held.style.width = PW + "px"; held.style.height = PH + "px"; held.style.transform = "translate(" + X + "px," + Y + "px) scale(" + Z + ")";
		frame.classList.toggle("ga-in", Z > fit * 1.01);
	}
	function zoomBy(k, x, y) { var o = Z; if (x == null) { x = frame.clientWidth / 2; y = frame.clientHeight / 2; } Z = Math.min(fit * 8, Math.max(fit, Z * k)); X = x - (x - X) * Z / o; Y = y - (y - Y) * Z / o; settle(); }
	function whole() { fit = Math.min(frame.clientWidth / PW, frame.clientHeight / PH); Z = fit; X = Y = 0; settle(); }
	function enlarge(e, title) {
		if (held) held.remove(); held = e; PW = e.naturalWidth || e.width; PH = e.naturalHeight || e.height; if (!PW || !PH) return;
		e.className = ""; e.draggable = false; frame.appendChild(e); document.getElementById("ga-bigname").textContent = title;
		if (!big.open) big.showModal(); fingers = {}; whole();
	}
	function closerImg(i, title) { i.classList.add("ga-can"); i.title = "Click to look closer"; i.addEventListener("click", function () { var c = new Image(); c.alt = i.alt; c.src = i.currentSrc || i.src; c.decode().then(function () { enlarge(c, title || i.alt); }, function () {}); }); return i; }
	function at(e) { var r = frame.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }
	frame.addEventListener("wheel", function (e) { e.preventDefault(); var p = at(e); zoomBy(Math.exp(-e.deltaY * (e.deltaMode ? 30 : 1) * .0015), p[0], p[1]); }, {passive: false});
	frame.addEventListener("dblclick", function (e) { var p = at(e); if (Z > fit * 1.01) whole(); else zoomBy(2.5, p[0], p[1]); });
	frame.addEventListener("pointerdown", function (e) { if (e.button) return; try { frame.setPointerCapture(e.pointerId); } catch (x) {} fingers[e.pointerId] = at(e); });
	frame.addEventListener("pointermove", function (e) {
		var o = fingers[e.pointerId]; if (!o) return; var p = at(e), ids = Object.keys(fingers), other = ids.filter(function (i) { return i !== String(e.pointerId); })[0];
		if (other) { var q = fingers[other], d = function (a) { return Math.hypot(a[0] - q[0], a[1] - q[1]) || 1; }; X += (p[0] - o[0]) / 2; Y += (p[1] - o[1]) / 2; zoomBy(d(p) / d(o), (p[0] + q[0]) / 2, (p[1] + q[1]) / 2); }
		else { X += p[0] - o[0]; Y += p[1] - o[1]; settle(); }
		fingers[e.pointerId] = p;
	});
	["pointerup", "pointercancel"].forEach(function (t) { frame.addEventListener(t, function (e) { delete fingers[e.pointerId]; }); });
	// small round buttons on the picture itself, in its right corner (Dooz 12-27)
	var lens = el("div", "ga-lens"); big.appendChild(lens);
	[["Zoom in", function () { zoomBy(1.4); }, "M12 5v14M5 12h14"], ["Zoom out", function () { zoomBy(1 / 1.4); }, "M5 12h14"], ["Whole picture", whole, "M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"]].forEach(function (b) { var k = lens.appendChild(button(null, "", b[1])); k.title = b[0]; k.setAttribute("aria-label", b[0]); k.innerHTML = "<svg viewBox='0 0 24 24' aria-hidden='true'><path d='" + b[2] + "'/></svg>"; }); big.querySelector(".ga-top").appendChild(cross(big));
	big.addEventListener("click", function (e) { if (e.target === big) big.close(); });
	big.addEventListener("keydown", function (e) {
		var m = {ArrowLeft: [80, 0], ArrowRight: [-80, 0], ArrowUp: [0, 80], ArrowDown: [0, -80]}[e.key];
		if (m) { e.preventDefault(); X += m[0]; Y += m[1]; settle(); } else if (e.key === "+" || e.key === "=") zoomBy(1.4); else if (e.key === "-") zoomBy(1 / 1.4); else if (e.key === "0") whole();
	});
	window.addEventListener("resize", function () { if (big.open) whole(); });

	// ---- the second view: every showcase below each other, in the order of the cells (a test: false hides it again) ----
	var SCROLL = true, list2 = document.getElementById("ga-list"), modes = document.getElementById("ga-modes"), rows2 = [], view2 = 0; // 0 cells, 1 showcases, 2 original Pokémon
	function wide1(set, on) { return DIR + "showcases/" + (set.si || set.i) + (on && set.w[2] ? "-shiny" : "") + ".webp?" + set.w[on && set.w[2] ? 2 : 1]; }
	// the tall slides (set.wd; his saved ones or the ready ones) stand two beside each other, on phones below each other. No landscape showcases any more (Dooz 12-26), only Shellos' old one
	function picture(set, name, on) {
		if (!set.wd) { var w = picture1(set, name, on); w.turn = function (v) { w.src = wide1(set, v); }; return w; }
		var box = el("span", "ga-slides"), k = set.wd[2], list = [], src = function (j, v) { return DIR + "showcases/" + (set.si || set.i) + "-" + (j + 1) + (v && k ? "-shiny" : "") + ".webp?" + (v && k ? k : set.wd[1]); };
		for (var j = 0; j < set.wd[0]; j++) { var i = el("img"); i.alt = name + " showcase, slide " + (j + 1); i.width = 1080; i.height = 1350; i.loading = "lazy"; i.src = src(j, on); closerImg(i); list.push(i); box.appendChild(i); }
		var star = k ? button(null, "ga-star2 ga-corner", function () { box.turn(!on); }) : null;
		box.turn = function (v) { on = v; if (star) press(star, !!on); list.forEach(function (i, q) { i.src = src(q, v); }); };
		if (star) { star.innerHTML = sparkle(); star.title = "Shiny"; star.setAttribute("aria-label", "Shiny showcase"); press(star, !!on); box.insertBefore(star, box.firstChild); }
		return box;
	}
	// a little extra below a showcase: his picture of Miltank and the professor (Dooz 12-28), behind the small Miltank
	var BONUS = {"miltank-line": ["miltank", "Bonus"]};
	function bonus(set, box) {
		var x = BONUS[set.i]; if (!x) return;
		var w = el("div", "ga-bonus"), b = button(null, "ga-bonusb", function () { i.hidden = !i.hidden; press(b, !i.hidden); if (!i.hidden) i.scrollIntoView({block: "nearest"}); }), i = el("img"), m = el("img");
		m.alt = ""; m.src = "./doozdex-sidebar/calcsprites/" + x[0] + ".png"; b.appendChild(m); b.title = x[1]; b.setAttribute("aria-label", x[1]); press(b, false);
		i.alt = "Miltank squirting a professor in the face"; i.width = 540; i.height = 329; i.hidden = true; i.loading = "lazy"; i.src = DIR + "showcases/" + set.i + "-bonus.webp"; closerImg(i, x[1]);
		w.appendChild(b); w.appendChild(i); box.appendChild(w);
	}
	function picture1(set, name, on) { var i = el("img", "ga-wide"); i.alt = name + " showcase"; i.width = 2500; i.height = set.w[0]; i.loading = "lazy"; i.src = wide1(set, on); return closerImg(i); }
	function buildList() {
		var used = {}, last = -1;
		data.cells.forEach(function (f) {
			f.s.forEach(function (n) {
				var set = data.sets[n]; if (used[n] || !(set.w || KINDS.some(function (k) { return set.p[k[0]]; }))) return; used[n] = 1; var shades = set.c || ["#8a5ab8", "#8a5ab8"];
				var r = el("section", "ga-row"), head = el("div", "ga-head"), types = el("span", "ga-types"), toggle = button(null, "ga-toggle", function () { r.expand(!r.open); if (n === "Ditto" && r.open) remixDitto(); }), im = null, minis = el("span", "ga-minis"), h = el("span", "ga-who", (set.n || [n]).join(" - ")), tools = el("span", "ga-tools"), on = false;
				var sprites = (set.k || []).map(function (k) { var i = el("img"); i.alt = ""; i.loading = "lazy"; minis.appendChild(i); return i; });
				function sprite() { sprites.forEach(function (i, q) { var k = set.k[q]; i.src = on && k[1] ? DIR + "minis/" + k[0] + ".png?" + k[1] : "./doozdex-sidebar/calcsprites/" + k[0] + ".png"; }); }
				head.style.background = "linear-gradient(90deg," + shades.map(function (c) { return "color-mix(in srgb," + c + " 42%,#17141c)"; }).join(",") + ")"; r.style.setProperty("--edge", shades[0]);
				if (f.group !== last) { last = f.group; list2.appendChild(heading(last)).group = last; }
				(set.t || []).forEach(function (t) { var i = el("img"); i.alt = i.title = t[1]; i.src = DIR + "types/" + t[0] + ".webp"; types.appendChild(i); });
				var open = el("div", "ga-openbox"), tab = -1, picks = []; open.hidden = true;
				var star = button(null, "ga-star2", function () { r.turn(!on); }); star.innerHTML = sparkle(); star.title = "Shiny"; star.setAttribute("aria-label", "Shiny " + h.textContent); press(star, false);
				sprite();
				var has = KINDS.filter(function (k) { return set.p[k[0]]; });
				// Before and after, Showcase, Design notes and Video preview switch what is shown in here, no window opens
				function put(t) {
					quiet(open); tab = t; open.textContent = ""; picks.forEach(function (b) { press(b, b.tab === t); });
					if (t === ALL) {
						var some = [0, 1].filter(function (i) { return i ? finished(set) : has.length; });
						some.forEach(function (i) { open.appendChild(el("h3", "ga-sec", TABS[i])); piece(i); });
						if (!some.length) open.appendChild(el("p", "ga-soon", "Nothing to show for this one yet. Coming soon!"));
						if (r.films) { open.appendChild(el("h3", "ga-sec", TABS[3])); piece(3); }
					} else piece(t);
				}
				function piece(t) {
					if (t === 3) open.appendChild(videos(f, set.mem));
					else if (t === 1 && finished(set)) { open.appendChild(picture(set, h.textContent, on)); bonus(set, open); }
					else if (t || !has.length) open.appendChild(el("p", "ga-soon", SOON[t]));
					else { var pair = el("div", "ga-pair ga-openpair"); has.forEach(function (k) { pair.appendChild(panel(set, n.replace(/ line$/, ""), k[0], k[1], on)); }); open.appendChild(pair); }
				}
				r.turn = function (v) { on = v; press(star, on); sprite(); if (tab === 0 || tab === 1 || tab === ALL) put(tab); };
				r.put = function (t) { tab = -1; if (r.open) put(t); else { quiet(open); open.textContent = ""; } };
				r.expand = function (v) { r.open = v; if (v && tab < 0) put(show1 === 0 && !has.length ? 1 : show1); if (!v && (tab === 3 || tab === ALL)) { quiet(open); open.textContent = ""; tab = -1; } open.hidden = !v; r.classList.toggle("ga-on", v); toggle.setAttribute("aria-expanded", v ? "true" : "false"); label(); };
				if (has.some(function (k) { var p = set.p[k[0]]; return p.n[1] || p.o[1]; }) || (finished(set) && (set.wd ? set.wd[2] : set.w[2]))) tools.appendChild(star);
				TABS.concat("Show all").forEach(function (t, i) { var b = button(t, "", function () { put(i); }); b.tab = i; press(b, false); if (i === 0 && !has.length) b.hidden = true; if (i === ALL && !finished(set)) b.hidden = true; if (i === 3) { b.hidden = true; loadClips().then(function (D) { r.films = filmed(f, set.mem, D).length; b.hidden = !r.films; if (r.films) picks[ALL].hidden = false; if (r.films && r.open && tab === ALL) put(ALL); }, function () {}); } picks.push(b); tools.appendChild(b); });
				toggle.setAttribute("aria-expanded", "false"); toggle.appendChild(el("span", "ga-arrow")); toggle.appendChild(minis); toggle.appendChild(h); toggle.appendChild(types); head.appendChild(toggle); head.appendChild(tools); r.group = f.group; r.appendChild(head); r.appendChild(open);
				r.f = f; r.find = [n].concat(set.n || [], set.mem).map(plain).concat(words(f)); list2.appendChild(r); rows2.push(r);
			});
		});
	}
	// what a bar opens with: the choice below the views (Dooz 12-25: before and afters first)
	var ALL = 4, SHOW = [[0, "Before and afters"], [1, "Showcases"], [3, "Video previews"], [ALL, "Show all"]], show1 = 0, showBar = document.getElementById("ga-show");
	try { var was = parseInt(localStorage.getItem("remixGalleryShow"), 10); if (SHOW.some(function (s) { return s[0] === was; })) show1 = was; } catch (e) {}
	SHOW.forEach(function (s) {
		var b = button(s[1], "", function () {
			show1 = s[0]; mark1(); rows2.forEach(function (r) { r.put(show1); }); search();
			try { localStorage.setItem("remixGalleryShow", show1); } catch (e) {}
		});
		b.v = s[0]; showBar.appendChild(b);
		if (s[0] === 3) b.hidden = true;
	});
	// the videos are only a choice where there are any
	function anyClips() {
		var B = showBar.children, cards = Object.keys(data.sets).some(function (n) { return finished(data.sets[n]); });
		function set2(films) {
			B[1].hidden = !cards; B[2].hidden = !films; B[3].hidden = !cards && !films; showBar.classList.toggle("ga-one", B[3].hidden);
			if ([].some.call(B, function (b) { return b.hidden && b.v === show1; })) { show1 = 0; mark1(); rows2.forEach(function (r) { r.put(0); }); }
			if (view2 === 1) search();
		}
		loadClips().then(function (D) { set2(Object.keys(D).length > 0); }, function () { set2(false); });
	}
	function mark1() { [].forEach.call(showBar.children, function (b) { press(b, b.v === show1); }); }
	mark1();
	var ABOUT = ["All the Doozdex art in one place. Click a family to see it up close.", "Pick what the bars show, then open one.", "Regular Pokémon I touched up, before and after. Click a category to open it."];
	var MODES = ["Gallery view", "Showcase view", "Pokémon touch-ups"], SAVE = ["", "showcases", "original"], old = document.getElementById("ga-old"), dirBar = document.getElementById("ga-dir");
	// the bar with the views stays below the top bar: --ga-stick = its height, for jumps
	var stick = document.querySelector(".ga-stick");
	if (window.ResizeObserver) new ResizeObserver(function () { document.documentElement.style.setProperty("--ga-stick", stick.offsetHeight + "px"); }).observe(stick);
	// the short links to the categories repeat the headings, so they only show once a category is open (Dooz 12-27: fewer button rows)
	function dirShow() { dirBar.hidden = view2 !== 2 || !old.querySelector(".ga-cat[open]"); }
	function icon(d) { return "<svg viewBox='0 0 24 24' aria-hidden='true'><path d='" + d + "'/></svg>"; }
	var CATS = {"Battle framing": "M4 9V5h4M16 5h4v4M20 15v4h-4M8 19H4v-4M12 9.5a2.5 2.5 0 1 0 0 5a2.5 2.5 0 1 0 0-5", "Resized": "M4 20V10h6v10zM14 20V4h6v16zM7 7V4m-2 2l2-2 2 2", "Custom shinies": "M10 3.5c.9 6.600 2.900 8.600 9.500 9.500-6.600.9-8.600 2.900-9.500 9.500-.9-6.600-2.900-8.600-9.500-9.500 6.600-.9 8.600-2.900 9.500-9.500z", "Resaturated": "M12 3.5c3.5 4.2 5.5 7 5.5 10a5.5 5.5 0 0 1-11 0c0-3 2-5.8 5.5-10zM12 16.5a3 3 0 0 0 3-3", "Sky Battles": "M12 20V5M6 11l6-6 6 6M5 20h14"};
	function mode(v) {
		view2 = v; if (v === 1 && !rows2.length) { buildList(); anyClips(); if (shiny) rows2.forEach(function (r) { r.turn(true); });  label(); }
		if (v === 2) loadOld();
		if (v !== 1) quiet();
		document.getElementById("ga-about").textContent = matchMedia("(hover: none)").matches || innerWidth < 768 ? ABOUT[v].replace("Click a", "Tap a") : ABOUT[v];
		map.hidden = v !== 0; list2.hidden = showBar.hidden = v !== 1; old.hidden = v !== 2;
		document.querySelector(".ga-bar .ga-zoom").hidden = v !== 0; dirShow(); every.hidden = v !== 1; document.getElementById("ga-shiny").hidden = v === 2; movingShow();
		[].forEach.call(modes.children, function (b, i) { press(b, b.mode === v); });
		if (!v) { pack(); cells.forEach(function (c) { if (c.near) paint(c); }); }
		scrollTo(0, 0); search();
		try { localStorage.setItem("remixGalleryView", SAVE[v]); } catch (e) {}
	}

	// ---- the third view: regular Pokémon, old beside new (ArtCollage/original_wall.py): Sky Battles on top, then the colour wall ----
	var pairs = [], blocks = [], asked = false;
	function oldPic(p, i, lazy) { var m = el("img"); m.alt = (i ? "New " : "Old ") + p.n; m.width = p.z[i * 2]; m.height = p.z[i * 2 + 1]; if (lazy) m.loading = "lazy"; m.src = DIR + (p.d || "wall/") + p.k + (i ? "-b" : "-a") + ".webp?" + p.z[4]; return m; }
	function pairOf(p, open) {
		var b = button(null, "ga-duo", function () { open(p); }), two = el("span", "ga-duo2");
		two.appendChild(oldPic(p, 0, true)); two.appendChild(oldPic(p, 1, true)); b.appendChild(two); var nm = el("span", "ga-duoname", p.n); if (!(p.o || p.w)) b.appendChild(nm); else { var ln = el("span", "ga-whens"); ln.appendChild(el("span", "ga-when", "Before")); ln.appendChild(nm); ln.appendChild(el("span", "ga-when ga-now", "After")); b.appendChild(ln); }
		if (p.x) b.appendChild(el("small", "", p.x));
		// drawn size in pixels, at most 118 x 146; the box is only as wide as its two pictures
		var r = p.z[0] / p.z[1], w = p.s ? 1.18 * p.s[0] : Math.min(118, 146 * r); two.style.setProperty("--w", w.toFixed(1)); two.style.setProperty("--h", (w / r).toFixed(1));
		b.p = p; b.find = plain(p.n); return b;
	}
	// battle framing: the same pictures with another Pokémon in front (BattleCamera/web3.py), one choice for all of them
	var FOES = [["p", "Small", "pikachu", "Small (Pikachu)"], ["s", "Mirror", "", "Mirror match"], ["t", "Large", "exeggutoralola", "Large (Alolan Exeggutor)"]], foe = "p", framed = []; // foe = the choice for all, "" once single Pokémon have their own
	// only = one Pokémon (Dooz 12-26): just its pictures change; without it all of them do
	function against(f, only, done) {
		(only ? [only] : framed).forEach(function (p) { p.foe = f; p.k = p.o + "-" + f; });
		foe = framed.every(function (p) { return p.foe === f; }) ? f : "";
		pairs.forEach(function (b) { if (b.p.o && (!only || b.p === only)) [].forEach.call(b.querySelectorAll("img"), function (m, i) { m.src = oldPic(b.p, i).src; }); });
		[].forEach.call(document.querySelectorAll(".ga-foes button"), function (b) { press(b, b.foe === (b.one ? b.one.foe : foe)); });
		if (done) done();
	}
	function foes(only, done) {
		var w = el("div", "ga-foes" + (only && !done ? " ga-foe1" : "")); w.setAttribute("role", "group"); w.setAttribute("aria-label", only ? "Pokémon in front of " + only.n : "Pokémon in front, for all pictures"); if (!only) w.appendChild(el("span", "", "In front, for all pictures:"));
		FOES.forEach(function (f) { var b = button(null, "ga-foe", function () { against(f[0], only, done); }), who = f[2] || (only && only.m); b.foe = f[0]; b.one = only; b.title = f[3]; b.setAttribute("aria-label", f[3]);
			// a minisprite instead of the word; the big Mirror button stands for everybody, so it keeps its word
			if (who) { var i = el("img"); i.alt = ""; i.src = "./doozdex-sidebar/calcsprites/" + who + ".png"; b.appendChild(i); } if (!only || !who) b.appendChild(el("span", "", f[1])); press(b, (only ? only.foe : foe) === f[0]); w.appendChild(b); });
		return w;
	}
	function skyCard(p) {
		var b = button(null, "ga-duo ga-skycard", function () { m.decode().then(function () { enlarge(drawn(), p.n); }, function () {}); }), head = el("span", "ga-skyhead"), m = el("img"), cut = p.c * 100 + "% 1fr";
		head.style.gridTemplateColumns = cut; ["Before", "After"].forEach(function (t) { head.appendChild(el("span", "ga-when", t)); });
		m.alt = p.n + " before and after, from the front and from behind"; m.width = p.z[0]; m.height = p.z[1]; m.loading = "lazy"; m.src = DIR + "wall/" + p.k + ".webp?" + p.z[2];
		b.appendChild(el("span", "ga-duoname", p.n)); b.appendChild(head); b.appendChild(m); b.title = "Click to look closer"; b.p = p; b.find = plain(p.n);
		function drawn() {
			var c = document.createElement("canvas"), x = c.getContext("2d"), P = 40, T = 70; c.width = p.z[0] + P * 2; c.height = p.z[1] + P * 2 + T;
			x.fillStyle = "#17141c"; x.fillRect(0, 0, c.width, c.height); x.font = "bold 38px Comfortaa, Arial, sans-serif"; x.textAlign = "center";
			x.fillStyle = "#fff"; x.fillText("Before", P + p.z[0] * p.c / 2, P + 34); x.fillStyle = "#ffd640"; x.fillText("After", P + p.z[0] * (1 + p.c) / 2, P + 34); x.drawImage(m, P, P + T); return c;
		}
		return b;
	}
	// long texts: open on a big screen, one small line to tap on a phone (Dooz 12-27)
	function fold(title, cls) { var d = el("details", "ga-fold " + cls), s = el("summary", "", title); d.open = !phone.matches; d.appendChild(s); return d; }
	function part(box, title, note, wide1) {
		var s1 = el("section", "ga-part" + (wide1 ? " ga-big" : "")), h = el("h3", "", title); if (title) s1.appendChild(h);
		if (note) s1.appendChild(el("p", "ga-side", note)); box.appendChild(s1); blocks.push(s1); return s1;
	}
	function loadOld() {
		if (asked) return; asked = true;
		function json(f) { return fetch(DIR + f, {cache: "no-cache"}).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }); }
		Promise.all([json("original.json"), json("framing.json").catch(function () { return null; }), PUB ? null : json("resized.json").catch(function () { return null; }), PUB ? null : json("shinies.json").catch(function () { return null; })]).then(function (all2) {
			var d = all2[0], fr = all2[1];
			// every category opens and closes, its number comes from the list itself (Dooz 12-27)
			function cat(title, count) {
				var c = el("details", "ga-cat"), s = el("summary", "ga-group"), w = el("span"); w.appendChild(document.createTextNode(title + " ")); w.appendChild(el("small", "", count)); s.appendChild(w); c.appendChild(s); old.appendChild(c);
				// the heading stays in sight while you scroll; closing from deep inside brings you back to it (Dooz 12-27)
				c.addEventListener("toggle", function () { dirShow(); var y = parseFloat(getComputedStyle(s).top) || 0; if (!c.open && c.getBoundingClientRect().top < y) scrollBy({top: c.getBoundingClientRect().top - y - 8, behavior: "instant"}); });
				var go1 = dirBar.appendChild(button(null, "ga-jump", function () { c.open = true; s.scrollIntoView({behavior: calm.matches ? "auto" : "smooth", block: "start"}); }));
				go1.innerHTML = icon(CATS[title] || ""); go1.appendChild(el("span", "", title));
				return c;
			}
			function put(sec, list, open, make) { var w = el("div", "ga-wall"); list.forEach(function (line) { var box = el("div", "ga-line"); line.forEach(function (p) { var b = (make || pairOf)(p, open); box.appendChild(b); if (p.o) { box.className += " ga-withfoes"; box.appendChild(foes(p)); } pairs.push(b); }); w.appendChild(box); }); sec.appendChild(w); return w; }
			var one = function (p) { return [p]; };
			// battle framing: the camera behind your Pokémon (BattleCamera/to_site.py), families together
			if (fr) {
				var c1 = cat("Battle framing", fr.drastic.length + fr.less.length), frames = framed = fr.drastic.concat(fr.less); frames.forEach(function (p) { p.o = p.k; p.foe = foe; p.k += "-" + foe; });
				var look = function (p) { duo(frames, p); }, talk = fold("About the battle framing", "ga-talk"); c1.appendChild(talk);
				["The battle camera bothered me quite a bit. So many Pokémon were framed badly from behind, so I went in and fixed a whole lot of them. The camera also adjusts by itself when the opponent is especially tall: Alolan Exeggutor, Onix, Steelix, Mewlong, Mega Drampa, Mega Kingler and Ultra Necrozma.", "Pick who stands in front: a small Pokémon, a mirror match or a tall one. The buttons up here change every picture, the ones in a box only that Pokémon.", "These pictures were made automatically with a computer simulation of the battle camera, not captured in game. Outlines and lighting might look a little different from the real battles."].forEach(function (t, i) { talk.appendChild(el("p", i === 2 ? "ga-small" : "", t)); });
				c1.appendChild(foes());
				var f1 = part(c1, "Drastic framing fixes (" + fr.drastic.length + ")"); f1.className += " ga-framing"; put(f1, fr.drastic.map(one), look);
				var f2 = part(c1, "Less drastic framing fixes (" + fr.less.length + ")"); f2.className += " ga-framing"; put(f2, fr.less.map(one), look);
			}
			// resized Pokemon (tools/build_resized.py): not public, push_site.py leaves the pictures and resized.json out
			var rs = all2[2];
			if (rs) {
				var c4 = cat("Resized", rs.count), all4 = [].concat.apply([], rs.lines), f4 = part(c4, "Only you see this", "Each Pokémon in the original game on the left and in Remix on the right: against you, on your side and in the overworld.");
				f4.className += " ga-framing ga-resized"; put(f4, rs.lines, function (p) { duo(all4, p); });
			}
			// custom shinies of regular Pokémon (tools/build_shinies.js): not public either
			var sh = all2[3];
			if (sh) {
				var c5 = cat("Custom shinies", sh.count), f5 = part(c5, "Only you see this", "Regular Pokémon: the original shiny on the left, yours on the right. Your own designs have their shiny in their own card.");
				f5.className += " ga-shinies"; put(f5, sh.list.map(one), function (p) { duo(sh.list, p); });
			}
			// one long wall in Pokédex order, no generations (Dooz 12-24); Megas and other forms stand beside the normal one (12-26)
			var lines = [].concat.apply([], d.wall.map(function (w) { return w.l; })), all = [].concat.apply([], lines), megas = d.megas || [];
			var c2 = cat("Resaturated", all.length + megas.length);
			if (megas.length) put(part(c2, "National Dex fixes", "These were touched up even further. Their light and shadow now match the rest of the game.", true), megas.map(one), function (p) { duo(megas, p); });
			put(part(c2, "", "Before on the left, after on the right"), lines, function (p) { duo(all, p); });
			// simple cards, front and back in one picture; a click only brings it closer
			var c3 = cat("Sky Battles", d.sky.length);
			put(part(c3, "", "They stand on the ground now, so they can battle anywhere."), d.sky.map(one), null, skyCard);
			if (view2 === 2) search();
		}).catch(function (e) { asked = false; old.textContent = dirBar.textContent = ""; pairs = []; blocks = []; msg.textContent = "This part didn't load. Reload the page to try again."; console.error(e); });
	}
	function duo(all, p) {
		var at = all.indexOf(p), top = el("div", "ga-top"), h = el("h2", "", p.n), box = el("div", "ga-duobig");
		view.textContent = ""; view.className = ""; h.id = "ga-title"; top.appendChild(h);
		now = {step: function (d) { duo(all, all[(at + d + all.length) % all.length]); }};
		top.appendChild(cross(view));
		view.appendChild(top); if (p.o) view.appendChild(foes(p, function () { duo(all, p); }));
		["Before", "After"].forEach(function (t, i) { var f = el("figure"); f.appendChild(closerImg(oldPic(p, i), p.n + ", " + t.toLowerCase())); f.appendChild(el("figcaption", "", t)); box.appendChild(f); });
		[["\u2039", "Previous", -1], ["\u203a", "Next", 1]].forEach(function (g) { var b = button(g[0], "ga-side1", function () { now.step(g[2]); }); b.title = g[1]; b.setAttribute("aria-label", g[1]); if (g[2] < 0) box.insertBefore(b, box.firstChild); else box.appendChild(b); });
		view.appendChild(box); if (p.x) view.appendChild(el("p", "ga-extra", p.x)); if (!view.open) view.showModal(); view.scrollTop = 0; if (p.n === "Ditto") remixDitto();
	}
	// closes everything as soon as something is open
	var every = document.getElementById("ga-every"), busy = false;
	function label() { if (busy) return; var o = rows2.some(function (r) { return r.open; }); every.innerHTML = icon(o ? "M6 11l6-6 6 6M6 19l6-6 6 6" : "M6 5l6 6 6-6M6 13l6 6 6-6"); every.appendChild(el("span", "", o ? "Close all" : "Open all")); }
	every.onclick = function () { var v = !rows2.some(function (r) { return r.open; }); busy = true; rows2.forEach(function (r) { if ((!v || !r.hidden) && !!r.open !== v) r.expand(v); }); busy = false; label(); };
	MODES.forEach(function (t, i) { if (i === 1 && !SCROLL) return; modes.appendChild(button(t, "", function () { mode(i); })).mode = i; });

	// ---- video preview: the game's animations as small videos (Showcases/Animations/make_animations.py), idle first, the others on a click ----
	// The videos are not part of this folder (about 0.7 GB): on Dooz' PC they come from the showcase server, online from their own GitHub project (Remix-Videos).
	var ONLINE = "https://dr-ooz.github.io/Remix-Videos/videos/"; // on this PC: the local videos, or the online ones when the local server is off (12-27)
	var LOGO_H = 312 / 871;      // height by width of the logo
	var VIDEOS = /^(localhost|127\.0\.0\.1)$/.test(location.hostname) ? "http://localhost:8792/Showcases/Animations/videos/" : ONLINE, clips = null, backV = false;
	var MOVES = [["idle", "Idle"], ["happy", "Happy"], ["dislike", "Upset"], ["faint", "Fainting"], ["attack", "Physical attack"], ["special", "Special attack"], ["walk", "Walk"], ["run", "Run"]], rate = 1;
	var LOOPS = {idle: 1, walk: 1, run: 1}, phone = matchMedia("(max-width: 820px)"), calm = matchMedia("(prefers-reduced-motion: reduce)");
	function loadClips() {
		if (!clips) clips = new Promise(function (ok, no) {
			if (!VIDEOS) { ok({}); return; }
			var s = el("script"); s.src = VIDEOS + "list.js?" + Date.now(); s.onload = function () { ok(window.remixVideos || {}); }; s.onerror = function () { s.remove(); clips = null; if (VIDEOS === ONLINE) { no(); return; } VIDEOS = ONLINE; loadClips().then(ok, no); }; document.head.appendChild(s);
		});
		return clips;
	}
	function quiet(where) { [].forEach.call((where || document).querySelectorAll(".ga-vid"), function (b) { if (b.stop) b.stop(); }); }
	function called(n) { return n === "Mewtwo-Base" ? "Mewtwo" : n === "Mewtwo" ? "Mega Mewtwo Y" : n.replace(/^(.+)-Mega$/, "Mega $1").replace(/^(.+)-Alola$/, "Alolan $1").replace(/-/g, " "); }
	// who of a cell (or only of one showcase) has finished videos
	// the minisprites in front of a name on a switch button: one showcase (all its Pokémon) or one Pokémon
	function minisOn(b, keys) { var s = el("span", "ga-bminis"); keys.forEach(function (k) { var i = el("img"); i.alt = ""; i.src = shiny && k[1] ? DIR + "minis/" + k[0] + ".png?" + k[1] : "./doozdex-sidebar/calcsprites/" + k[0] + ".png"; i.onerror = function () { i.remove(); }; s.appendChild(i); }); b.insertBefore(s, b.firstChild); return b; }
	function keyOf(n) { for (var s in data.sets) { var q = data.sets[s], i = q.mem.indexOf(n); if (i >= 0 && q.k && q.k.length === q.mem.length) return [[q.k[i][0], 0]]; } return []; }
	// custom cries (Dooz 12-27): made by tools/cries.py; only Pokémon with a changed cry get the button and "Videos and cries"
	var CRY = {}, cries = null, crying = null;
	function loadCries() { return cries = cries || fetch(DIR + "cries.json?" + Date.now()).then(function (r) { return r.json(); }).then(function (c) { CRY = c; }, function () {}); }
	function loud(f) { return f.a.reduce(function (l, a) { return l.concat(CRY[a.m] ? a.m : [], a.m === "Dragonite" && CRY["Dragonite-Mega"] ? "Dragonite-Mega" : []); }, []); }
	function cryButton(n, named) {
		var b = button(null, "ga-cry", function () {
			if (crying) crying.pause();
			crying = new Audio(DIR + "cries/" + encodeURIComponent(n) + ".wav?" + CRY[n]); crying.volume = .6; b.classList.add("ga-on"); crying.onended = crying.onpause = function () { b.classList.remove("ga-on"); };
			crying.play().catch(function () { b.classList.remove("ga-on"); });
		});
		b.innerHTML = "<svg viewBox='0 0 24 24' aria-hidden='true'><path d='M4 9.500v5h3.500L12 18.500v-13L7.500 9.500z' fill='currentColor'/><path d='M15 9c1.700 1.700 1.700 4.300 0 6M17.500 6.500c3 3 3 8 0 11'/></svg>"; b.appendChild(el("span", "", named ? called(n) : "Cry")); b.title = "Play " + called(n) + "'s cry"; b.setAttribute("aria-label", b.title); return b;
	}
	function filmed(f, only, D) {
		var have = [];
		f.a.forEach(function (a) { [{Mewtwo: "Mewtwo-Base", "Mewtwo-Mega": "Mewtwo"}[a.m] || a.m].concat(a.m === "Dragonite" ? ["Dragonite-Mega"] : []).forEach(function (n) { if (D[n] && D[n].front && D[n].back && have.indexOf(n) < 0 && (!only || only.indexOf(n) >= 0)) have.push(n); }); });
		return have;
	}
	// the pictures on the video buttons: his wish 12-27; the two attacks have the game's own icons
	var FACE = "<circle cx='12' cy='12' r='9.500'/><circle cx='8.700' cy='10' r='.9' fill='currentColor'/><circle cx='15.300' cy='10' r='.9' fill='currentColor'/>";
	var ACTS = {happy: FACE + "<path d='M7.500 14c1.200 2.200 2.700 3 4.500 3s3.300-.8 4.500-3'/>", dislike: FACE + "<path d='M7.800 17c1.100-1.900 2.500-2.600 4.200-2.600s3.100.7 4.200 2.600'/>",
		faint: "<path d='M12 2.500c-5 0-8.500 3.300-8.500 8 0 2.800 1.200 4.700 3.200 5.900V20h10.600v-3.600c2-1.200 3.200-3.100 3.200-5.900 0-4.700-3.500-8-8.500-8z'/><circle cx='8.500' cy='11' r='1.900' fill='currentColor'/><circle cx='15.500' cy='11' r='1.900' fill='currentColor'/><path d='M10.200 20v-2.500M13.800 20v-2.500'/>",
		walk: "<circle cx='13' cy='4' r='1.900' fill='currentColor'/><path d='M12.500 8l-1 6 3 3 1 4.500M11.500 14l-1.500 4-2.500 3.500M12.500 8l-3.500 2-.8 3M12.500 8l2 3 3 1'/>",
		run: "<circle cx='15.500' cy='4' r='1.900' fill='currentColor'/><path d='M13.500 8l-3 5.500 4 2.500-1 5M10.500 13.500l-2.500 3.500H3.500M13.500 8L9 7.500 6.500 10.500M13.500 8l2.500 3.500 4-.5'/>"};
	function actIcon(b, a) {
		if (a === "attack" || a === "special") { var i = el("img", "ga-acticon"); i.alt = ""; i.src = "./doozdex-sidebar/icons/" + (a === "attack" ? "Physical" : "Special") + ".webp"; b.insertBefore(i, b.firstChild); }
		else if (ACTS[a]) { var s = el("span", "ga-acticon"); s.innerHTML = "<svg viewBox='0 0 24 24' aria-hidden='true'>" + ACTS[a] + "</svg>"; b.insertBefore(s, b.firstChild); }
		return b;
	}
	// first = the Pokémon somebody was looking at; near = the set that is open. Without one it starts with the final evolution, never the Mega (Dooz 12-27, 12-29)
	function videos(f, only, first, set1) {
		var box = el("div", "ga-vid"), wait = box.appendChild(el("p", "ga-soon", "Loading the videos…"));
		loadClips().then(function (D) {
			var have = filmed(f, only, D);
			if (!have.length) { wait.textContent = "The videos for this one aren't made yet. Coming soon!"; loud(f).forEach(function (n) { box.appendChild(cryButton(n, true)); }); return; }
			wait.remove();
			var turnV = 0, who = el("div", "ga-sets ga-vwho"), two = el("div", "ga-vtwo"), acts = el("div", "ga-sets ga-vacts"), mon, act, still = false, SIDES = [["front", "Trainer's angle"], ["back", "Player's angle"]];
			var sides = SIDES.map(function (s) {
				var fig = el("figure"), stage = el("div", "ga-stage"), v = [0, 1].map(function () { var e = el("video"); e.muted = true; e.playsInline = true; e.setAttribute("aria-label", s[1]); stage.appendChild(e); return e; });
				var mark = stage.appendChild(el("img", "ga-vlogo")); mark.alt = ""; mark.src = "./img/logo-row.png"; mark.hidden = true; fig.appendChild(stage); tools(stage); fig.appendChild(el("figcaption", "", s[1])); two.appendChild(fig); return {k: s[0], fig: fig, v: v, up: 0, mark: mark};
			});
			var turn = button("Turn around", "ga-vturn", function () { backV = !backV; play(act, true); });
			function near0(b) { return Math.min(1.9, Math.max(1, .94 / Math.max(b[2] - b[0], b[3] - b[1]))); }
			function near(b) { return Math.min(3.6, Math.max(1, .97 / Math.max(b[2] - b[0], b[3] - b[1]))); }
			// the small logo is part of every video, placed in the corner of the first, wider zoom (Showcases/Animations/add_logo.py: same numbers). Closer up it would be cut, so that spot is
			// cut out where no Pokémon is, and the page puts the logo in the corner itself
			function oldLogo(b, z) { var W = 640, H = 576, w = .12 * W / z, h = w * LOGO_H, c = function (p, q) { return Math.min(0, Math.max(1 - z, .5 - (p + q) / 2 * z)); }, x = (1 - c(b[0], b[2]) - .025) / z * W - w, y = (1 - c(b[1], b[3])) / z * H - .025 * W / z - h; return [x / W - .008, y / H - .008, (x + w) / W + .008, (y + h) / H + .008]; }
			function logo(s, e, b, z0, z) {
				var l = oldLogo(b, z0), over = l[0] < b[2] && l[2] > b[0] && l[1] < b[3] && l[3] > b[1], same = Math.abs(z - z0) < .02, v = shift(b, z), gone = l[2] <= v[0] || l[0] >= v[0] + 1 / z || l[3] <= v[1] || l[1] >= v[1] + 1 / z, P = function (x, y) { return pct(x) + " " + pct(y); };
				e.style.clipPath = same || over || gone ? "" : "polygon(evenodd, 0 0, 100% 0, 100% 100%, 0 100%, 0 0, " + [P(l[0], l[1]), P(l[2], l[1]), P(l[2], l[3]), P(l[0], l[3]), P(l[0], l[1])].join(", ") + ")"; s.mark.hidden = same || over && !gone;
			}
			// where the Pokémon can reach that corner nothing is cut out: a hair further away instead, until the whole logo is in the picture (never below 78 % filled)
			function fit(b, z0) {
				var z = near(b), l = oldLogo(b, z0), low = Math.max(z0, .78 / Math.max(b[2] - b[0], b[3] - b[1])), q = z, part = function (z) { var v = shift(b, z), x = v[0] + 1 / z, y = v[1] + 1 / z; return l[0] < x && l[1] < y && (l[2] - .008 > x || l[3] - .008 > y); };
				if (!(l[0] < b[2] && l[2] > b[0] && l[1] < b[3] && l[3] > b[1])) return z;
				while (q > low && part(q)) q -= .01;
				return part(q) ? z : q;
			}
			// each angle on its own, as close as its whole animation allows: a few pixels from the edges (Dooz 12-27)
			function shift(b, z) { return [0, 1].map(function (i) { return -Math.min(0, Math.max(1 - z, .5 - (b[i] + b[i + 2]) / 2 * z)) / z; }); }      // left and top edge of what is visible, 0 to 1
			function look(e, b, z) { var v = shift(b, z); e.style.transform = "translate(" + -v[0] * z * 100 + "%," + -v[1] * z * 100 + "%) scale(" + z + ")"; }
			function play(a, clicked) {
				var me = ++turnV, d = D[mon], shown = sides.filter(function (s) { var on = !phone.matches || s.k === (backV ? "back" : "front"); s.fig.hidden = !on; if (!on) s.v.forEach(function (e) { e.pause(); e.onended = null; }); return on; });
				if (clicked) hold(false);
				act = a; [].forEach.call(acts.children, function (b) { press(b, b.a === a); }); [].forEach.call(who.children, function (b) { press(b, b.n === mon); });
				Promise.all(shown.map(function (s) { return new Promise(function (ok, no) {
					var e = s.v[1 - s.up]; e.onended = null; e.loop = !!LOOPS[a]; e.defaultPlaybackRate = e.playbackRate = rate; e.onloadeddata = ok; e.onerror = no; e.src = VIDEOS + encodeURIComponent(mon + "-" + s.k + "-" + a) + ".mp4?" + d[s.k].s[a]; e.load();
				}); })).then(function () {
					if (me !== turnV) return;
					shown.forEach(function (s) { var old = s.v[s.up], e = s.v[1 - s.up]; s.up = 1 - s.up; var b = d[s.k].b[a], z0 = Math.min(near0(d.front.b[a]), near0(d.back.b[a])), z = fit(b, z0); look(e, b, z); logo(s, e, b, z0, z); if (!still && (clicked || !calm.matches)) e.play().catch(function () {}); e.className = "ga-vup"; old.className = ""; old.pause(); });
					if (!LOOPS[a]) shown[0].v[shown[0].up].onended = function () { setTimeout(function () { if (me === turnV) play("idle", clicked); }, a === "faint" ? 900 : 0); };
				}).catch(function () { if (me === turnV) note.textContent = "This video didn't load. Try again in a moment."; });
				note.textContent = "";
			}
			// like a real player: press the picture or the button in its left corner to pause, the speed is behind the arrows in the right corner (they show the speed; the slider closes by itself after you let go); both sides go together
			function toggle() { hold(!still); live(function (e) { if (still) e.pause(); else e.play().catch(function () {}); }); }
			function tools(stage) {
				var b = button(null, "ga-vpause", toggle), g = button(null, "ga-vgear", function () { slider(p.hidden); if (!p.hidden) r.focus({preventScroll: true}); }), p = el("label", "ga-vspeed"), t = el("span", "", "Playback speed"), r = el("input"), n = el("b"), mid = el("span", "ga-vbig");
				b.innerHTML = "<svg viewBox='0 0 24 24' aria-hidden='true'><path class='ga-i2' d='M7 5h3.500v14H7zM13.500 5H17v14h-3.500z'/><path class='ga-i1' d='M7 4.500l12 7.500-12 7.500z'/></svg>"; mid.innerHTML = "<svg viewBox='0 0 24 24' aria-hidden='true'><path d='M7 4.500l12 7.500-12 7.500z'/></svg>";
				g.innerHTML = "<svg viewBox='0 0 24 24' aria-hidden='true'><path d='M3 5l8 7-8 7zM12 5l8 7-8 7z'/></svg><b></b>";
				var later; function slider(v) { clearTimeout(later); p.hidden = !v; g.setAttribute("aria-expanded", v ? "true" : "false"); }
				function soon() { clearTimeout(later); later = setTimeout(function () { slider(false); }, 700); }
				["pointerup", "pointercancel"].forEach(function (k) { r.addEventListener(k, soon); }); r.addEventListener("pointerdown", function () { clearTimeout(later); });
				p.addEventListener("focusout", soon); p.addEventListener("focusin", function () { clearTimeout(later); });
				g.title = "Playback speed"; g.setAttribute("aria-label", "Playback speed"); g.setAttribute("aria-expanded", "false"); r.type = "range"; r.min = .25; r.max = 2; r.step = .25; r.setAttribute("aria-label", "Playback speed"); r.className = "ga-rate";
				r.oninput = function () { rate = +r.value; pace(); sides.forEach(function (s) { s.v.forEach(function (e) { e.defaultPlaybackRate = e.playbackRate = rate; }); }); };
				r.addEventListener("keydown", function (e) { e.stopPropagation(); if (e.key === "Escape") { e.preventDefault(); g.click(); g.focus(); } });
				p.hidden = true; p.appendChild(t); p.appendChild(r); p.appendChild(n); stage.appendChild(mid); stage.appendChild(b); stage.appendChild(g); stage.appendChild(p);
				keep(stage);
				stage.addEventListener("click", function (e) { if (stage.held) { stage.held = false; return; } if (e.target.closest("button, label, .ga-keep")) return; if (!p.hidden) g.click(); else toggle(); });
			}
			// phones: hold the video to save it, share it or copy its link (Dooz 12-28). A computer has the right mouse button for that
			function keep(stage) {
				var timer, from, sheet, touch = false, ICONS = [["Save", "M12 4v11M7 11l5 5 5-5M5 20h14"], ["Share", "M12 15V3M8 7l4-4 4 4M6 11H5v9h14v-9h-1"], ["Copy link", "M10 14a4 4 0 0 0 6 0l3-3a4 4 0 0 0-6-6l-1 1M14 10a4 4 0 0 0-6 0l-3 3a4 4 0 0 0 6 6l1-1"]];
				function shut() { if (sheet) sheet.remove(); sheet = null; document.removeEventListener("pointerdown", away1, true); }
				function away1(e) { if (sheet && !sheet.contains(e.target)) { if (stage.contains(e.target)) stage.held = true; shut(); setTimeout(function () { stage.held = false; }, 600); } }
				function open() {
					var s = sides.filter(function (s) { return s.fig.contains(stage); })[0], v = s && s.v[s.up]; if (!v || !v.src) return;
					shut(); var name = decodeURIComponent(v.src.split("/").pop().split("?")[0]), link = ONLINE + encodeURIComponent(name), file = null, words = called(mon);
					// fetched at once: the phone only lets a tap share something that is already there
					var got = fetch(v.src).then(function (r) { if (!r.ok) throw 0; return r.blob(); }).then(function (b) { return file = new File([b], name, {type: "video/mp4"}); });
					got.catch(function () {});
					sheet = el("div", "ga-keep"); sheet.setAttribute("role", "group"); sheet.setAttribute("aria-label", words + " video"); var say = el("p", "ga-keepsay"); say.setAttribute("role", "status");
					function save() { got.then(function (f) { var a = el("a"), u = URL.createObjectURL(f); a.href = u; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(u); }, 60000); say.textContent = "Saved to your downloads"; }).catch(function () { say.textContent = "The video didn't load. Try again."; }); }
					function share() {
						var d = file && navigator.canShare && navigator.canShare({files: [file]}) ? {files: [file], title: words} : {url: link, title: words};
						navigator.share(d).catch(function (e) { if (e && e.name !== "AbortError") say.textContent = "Sharing didn't work. Copy the link instead."; });
					}
					function copy() { (navigator.clipboard ? navigator.clipboard.writeText(link) : Promise.reject()).then(function () { say.textContent = "Link copied"; }, function () { say.textContent = "Copying didn't work"; }); }
					[save, share, copy].forEach(function (fn, i) { if (i === 1 && !navigator.share) return; var b = button(null, "", fn); b.innerHTML = icon(ICONS[i][1]) + "<span>" + ICONS[i][0] + "</span>"; sheet.appendChild(b); });
					sheet.appendChild(say); stage.appendChild(sheet); document.addEventListener("pointerdown", away1, true);
				}
				function stop() { clearTimeout(timer); timer = 0; }
				stage.addEventListener("pointerdown", function (e) {
					touch = e.pointerType === "touch"; stop(); if (!touch || !e.isPrimary || e.target.closest("button, label, .ga-keep")) return;
					from = [e.clientX, e.clientY]; timer = setTimeout(function () { timer = 0; stage.held = true; if (navigator.vibrate) navigator.vibrate(15); open(); }, 480);
				});
				stage.addEventListener("pointermove", function (e) { if (timer && Math.hypot(e.clientX - from[0], e.clientY - from[1]) > 10) stop(); });
				["pointerup", "pointercancel", "pointerleave"].forEach(function (k) { stage.addEventListener(k, function () { stop(); if (stage.held) setTimeout(function () { stage.held = false; }, 400); }); });
				stage.addEventListener("contextmenu", function (e) { if (touch) e.preventDefault(); }); // our own menu instead of the browser's
			}
			function pace() { [].forEach.call(two.querySelectorAll(".ga-vspeed"), function (p) { p.querySelector("input").value = rate; p.querySelector("b").textContent = rate + "x"; }); [].forEach.call(two.querySelectorAll(".ga-vgear b"), function (b) { b.textContent = rate + "x"; }); }
			function live(fn) { sides.forEach(function (s) { var e = s.v[s.up]; if (!s.fig.hidden && e.src) fn(e); }); }
			function hold(v) { still = v; two.classList.toggle("ga-still", still); [].forEach.call(two.querySelectorAll(".ga-vpause"), function (b) { b.title = still ? "Play" : "Pause"; b.setAttribute("aria-label", b.title); }); }
			hold(calm.matches); pace();
			function pick(n) { mon = n; cry.textContent = ""; if (CRY[n]) cry.appendChild(cryButton(n)); acts.textContent = ""; MOVES.forEach(function (m) { if (!D[n].front.b[m[0]]) return; actIcon(acts.appendChild(button(m[1], "", function () { play(m[0], true); })), m[0]).a = m[0]; }); play("idle"); }
			var note = el("p", "ga-vnote"), cry = el("div", "ga-crybox"); note.setAttribute("role", "status");
			have.forEach(function (n) { minisOn(who.appendChild(button(called(n), "", function () { pick(n); })), keyOf(n)).n = n; });
			box.appendChild(who); var about = box.appendChild(fold("About these videos", "ga-vabout")); ["These videos were rendered in a simulation, so they're close to how it looks in game, but not 100% accurate.", "The outlines may vary slightly, and the quality is a bit less sharp."].forEach(function (t) { about.appendChild(el("p", "ga-vline", t)); }); box.appendChild(two); box.appendChild(turn); box.appendChild(cry); box.appendChild(acts); box.appendChild(note);
			box.stop = function () { turnV++; sides.forEach(function (s) { s.v.forEach(function (e) { e.onended = null; e.pause(); }); }); };
			// starts once it is on screen, waits while it isn't: many can be open at the same time
			var away = new IntersectionObserver(function (l) {
				if (!box.isConnected) { away.disconnect(); return; }
				box.here = l[l.length - 1].isIntersecting;
				if (box.here) { if (!mon) pick(have.indexOf(first) >= 0 ? first : startVideo(f, set1, have) || startVideo(f, null, have) || have[have.length - 1]); else if (!still) sides.forEach(function (s) { var e = s.v[s.up]; if (!s.fig.hidden && e.src && !e.ended) e.play().catch(function () {}); }); }
				else sides.forEach(function (s) { s.v[s.up].pause(); });
			});
			// one that finishes loading after you scrolled away does not start (12-27)
			sides.forEach(function (s) { s.v.forEach(function (e) { e.addEventListener("play", function () { if (!box.here) e.pause(); }); }); });
			if (box.isConnected) away.observe(box);
		}, function () { wait.textContent = "The videos didn't load. Try again in a moment."; });
		return box;
	}

	var SOON = ["There's no before and after for this one yet. Coming soon!", "This showcase isn't finished yet. Coming soon!", "The design notes and lore aren't written yet. Coming soon!"];
	var TABS = ["Before and after", "Showcase", "Design notes and lore", "Video preview"];
	// the buttons beside an opened Pokémon: which part, its name there, its colour and its picture
	var SIDE = [[0, "Before and after", "#ff6fb5", "<rect x='1.200' y='6' width='6.600' height='12' rx='1.500'/><rect x='16.200' y='6' width='6.600' height='12' rx='1.500' fill='currentColor'/><path d='M12 3v18' stroke-dasharray='2.500 2.500'/>"],
		[1, "Showcase", "#b57bf2", "<rect x='3' y='3' width='18' height='18' rx='2'/><circle cx='8.500' cy='8.500' r='1.800'/><path d='M21 16l-5-5-9 10'/>"],
		[2, "Notes and lore", "#ffc861", "<path d='M12 6C10 4 6 4 3 5v14c3-1 7-1 9 1 2-2 6-2 9-1V5c-3-1-7-1-9 1zM12 6v14'/>"],
		[3, "Videos", "#62b8ff", "<circle cx='12' cy='12' r='9.500'/><path d='M10 8l6 4-6 4z' fill='currentColor'/>"],
		[5, "Family card", "#7fdc8f", "<circle cx='12' cy='7' r='3.500'/><circle cx='5' cy='17' r='3'/><circle cx='19' cy='17' r='3'/><path d='M10 10l-3 4M14 10l3 4'/>"]];
	// the whole cell of the big wall, large (Dooz 12-26)
	function cardOf(f) {
		var box = el("div", "ga-familycard"); box.style.aspectRatio = f.w + " / " + (f.h - STRIP); box.style.setProperty("--r", f.w / (f.h - STRIP));
		function pic(p, src, cls) { var i = el("img", cls); i.alt = ""; i.src = src; i.style.cssText = "left:" + pct(p[0] / f.w) + ";top:" + pct((p[1] - STRIP) / (f.h - STRIP)) + ";width:" + pct(p[2] / f.w) + ";height:" + pct(p[3] / (f.h - STRIP)); box.appendChild(i); }
		f.a.forEach(function (a) { pic(a.p, art(a, true), (a.wip ? "ga-wip" : "") + (a.x ? " ga-flip" : "")); }); f.t.forEach(function (t) { pic(t.slice(1), DIR + "cells/" + t[0]); });
		// his logo, only here and not on the big wall: in the first corner that covers no art and no types (Dooz 12-27)
		var lw = f.w * .13, lh = lw * 88 / 211, gap = f.w * .015, H = f.h - STRIP, all = f.a.map(function (a) { return a.p; }).concat(f.t.map(function (t) { return t.slice(1); }));
		var spots = [[gap, gap], [f.w - lw - gap, gap], [f.w - lw - gap, H - lh - gap], [gap, H - lh - gap]], free = function (c) { return !all.some(function (p) { var y = p[1] - STRIP; return p[0] < c[0] + lw && p[0] + p[2] > c[0] && y < c[1] + lh && y + p[3] > c[1]; }); };
		var at = spots.filter(free)[0], logo = el("img", "ga-stamp" + (at ? "" : " ga-stampout")); logo.src = "./img/Dooz.png"; logo.alt = "Dooz";
		if (!at) box.className += " ga-room";
		if (at) logo.style.cssText = "left:" + pct(at[0] / f.w) + ";top:" + pct(at[1] / H) + ";width:" + pct(lw / f.w);
		box.appendChild(logo);
		return box;
	}
	// An opened family: buttons on the left, close and shiny on the right, and in the middle one long page with everything (Dooz 12-27):
	// family card, before and after, showcase, videos, notes. A part is only made when you come near it, and videos only run while you see them.
	var CREDITS = {};
	var ORDER0 = [5, 0, 1, 3, 2], leave = null, WAVES = "<path d='M2 8c3.300-4 6.700-4 10 0s6.700 4 10 0M2 16c3.300-4 6.700-4 10 0s6.700 4 10 0'/>";
	var one1 = ""; // the Pokémon a link asked for
	// without a choice the whole window is about the last one of the card: Stantler, not Unown (Dooz 12-28). Never a Mega when there is something else, and a family that splits starts with its base form (Dooz 12-29)
	var SPLITS = ["Poliwag", "Cleffa", "Spellsprout", "Machop", "Nidoran", "Pupulse", "Remoraid", "Diglett", "Primora", "Pindle", "Bounsweet", "Paneeni", "Chimpeace", "Avicero", "Regiflow-Mud", "Georupt-Magma", "Achroma", "Fawncer", "Kamini", "Tapu Bibi", "Somnia"];
	function firsts(f) { var l = f.a.map(function (a) { return a.m; }), mega = function (m) { return /-Mega$/.test(m); }; return SPLITS.indexOf(l[0]) >= 0 ? l : l.filter(function (m) { return !mega(m); }).reverse().concat(l.filter(mega)); }
	function startOf(f) { var l = firsts(f); for (var i = 0; i < l.length; i++) { var n = f.s.filter(function (s) { return data.sets[s].mem.indexOf(l[i]) >= 0; })[0]; if (n) return n; } return f.s[0]; }
	function startVideo(f, only, have) { return firsts(f).map(function (m) { return m === "Mewtwo" ? "Mewtwo-Base" : m; }).filter(function (m) { return have.indexOf(m) >= 0 && (!only || only.indexOf(m) >= 0 || m === "Mewtwo-Base"); })[0]; }
	function show(f, setName, tab) {
		var list = f.sky ? data.sky : data.cells, at = list.indexOf(f), picked = setName;
		var ORDER = moves(f) ? [3, 5, 0, 1, 2] : ORDER0;
		setName = setName || startOf(f); if (tab == null) tab = ORDER[0]; if (leave) leave();
		var ditto = setName === "Ditto" && (!view.open || now !== f); // opened just now, not a switch between its own tabs
		if (now && now !== f) one1 = "";
		now = f;
		quiet(); view.textContent = "";
		var set = data.sets[setName], has = set ? KINDS.filter(function (k) { return set.p[k[0]]; }) : [], n = finished(set) && set.wd ? set.wd[0] : 0;
		view.className = "ga-win";
		var left = el("div", "ga-left"), mid = el("div", "ga-mid"), right = el("div", "ga-right"), h = el("h2", "", f.n + (f.sub ? " " + f.sub : "")); h.id = "ga-title"; h.className = "ga-names"; // across the whole top (Dooz 12-27)
		function step(d) { show(list[(at + d + list.length) % list.length]); view.querySelector(d < 0 ? ".ga-prev" : ".ga-next").focus({preventScroll: true}); }
		ORDER.map(function (o) { return SIDE.filter(function (s) { return s[0] === o; })[0]; }).forEach(function (s) {
			var b = button(null, "ga-tab", function () { go(s[0], !calm.matches); }); b.which = s[0];
			b.innerHTML = "<svg viewBox='0 0 24 24' aria-hidden='true'>" + s[3] + "</svg>"; b.appendChild(el("span", "", s[1])); b.style.setProperty("--c", s[2]); press(b, s[0] === tab);
			if (s[0] === 3) { b.hidden = true; Promise.all([loadClips().catch(function () { return {}; }), loadCries()]).then(function (R) { b.hidden = parts[3].hidden = !filmed(f, null, R[0]).length && !loud(f).length; if (loud(f).length) { b.lastChild.textContent = "Videos and cries"; parts[3].firstChild.textContent = "Videos and cries"; parts[3].setAttribute("aria-label", "Videos and cries"); } tell(); mark(); }); }
			left.appendChild(b);
		});
		if (f.s.length > 1) {
			var sets = el("div", "ga-mons"); sets.setAttribute("role", "group"); sets.setAttribute("aria-label", "Which one");
			f.s.forEach(function (n) { var b = button(n.replace(/ line$/, ""), "ga-mon", function () { one1 = ""; var t = seen(); show(f, n, t === 0 || t === 1 ? t : 0); }); press(b, n === setName); minisOn(b, data.sets[n].k || []); sets.appendChild(b); });
			left.appendChild(sets);
		}
		right.appendChild(cross(view)); // no shiny switch for everything in here (Dooz 12-29): every picture has its own, and "All shiny" is on the page
		[["\u2039", "ga-prev", "Previous", -1], ["\u203a", "ga-next", "Next", 1]].forEach(function (g) { var b = button(g[0], "ga-go " + g[1], function () { step(g[3]); }); b.title = g[2]; b.setAttribute("aria-label", g[2]); view.appendChild(b); });
		view.insertBefore(h, view.firstChild); view.insertBefore(left, h.nextSibling); view.insertBefore(mid, left.nextSibling); view.insertBefore(right, mid.nextSibling);
		var parts = {}, fills = {
			5: function (b) { b.appendChild(cardOf(f)); b.appendChild(more); },
			3: function (b) { if (moves(f)) { var w = el("div", "ga-moves"); w.innerHTML = "<svg viewBox='0 0 24 24' aria-hidden='true'>" + WAVES + "</svg>"; w.appendChild(el("b", "", "This one moves!")); w.appendChild(el("span", "", "The texture is animated in the game, and a picture can't show that. Watch it here first.")); w.hidden = true; loadClips().then(function (D) { w.hidden = !filmed(f, null, D).length; }, function () {}); b.appendChild(w); } b.appendChild(videos(f, null, one1, set && set.mem)); },
			1: function (b) { family(b, 1); if (!SCROLL || !finished(set)) return soon(b, 1); b.appendChild(picture(set, setName, shiny)); bonus(set, b); b.className += " ga-n" + (n === 3 || n > 4 ? 3 : 2); },
			2: function (b) { var n = notesOf(f); if (!n) return soon(b, 2); var d = el("div", "ga-lore"); n.forEach(function (x) { d.appendChild(el("p", "", x)); }); b.appendChild(d); },
			0: function (b) {
				family(b, 0); if (!has.length) return soon(b, 0);
				var pair = el("div", "ga-pair");
				if (set.beside && finished(set)) { // Shellos: the whole showcase on the left
					var whole = el("figure", "ga-beside"); whole.appendChild(picture(set, setName, false)); var c1 = el("figcaption"); c1.appendChild(el("span", "", "Showcase")); whole.appendChild(c1); pair.appendChild(whole);
				}
				has.forEach(function (k) { pair.appendChild(panel(set, setName.replace(/ line$/, ""), k[0], k[1])); });
				b.appendChild(pair);
			}
		};
		// minisprites under the heading: the others of the family that have their own before and after or showcase (Dooz 12-28); the videos have their own row
		function family(b, o) {
			var l = f.s.filter(function (n, i) { var q = data.sets[n], file = function (n) { return data.sets[n].si || data.sets[n].i; }; return o ? finished(q) && f.s.map(file).indexOf(file(n)) === i : KINDS.some(function (k) { return q.p[k[0]]; }); });
			if (l.length < 2) return;
			var row = el("div", "ga-kin"); row.setAttribute("role", "group"); row.setAttribute("aria-label", "Which one");
			l.forEach(function (n) {
				var q = data.sets[n], on = n === setName || (o && (q.si || q.i) === (set.si || set.i)), w = (q.n || [n]).join(", "), k = button(null, "ga-kin1", function () { one1 = ""; show(f, n, o); });
				k.title = w; k.setAttribute("aria-label", w); press(k, on); minisOn(k, q.k || []); row.appendChild(k);
			});
			b.appendChild(row);
		}
		// below the family card: that there is more, and what (Dooz 12-27); a click goes there
		var more = button(null, "ga-more", function () { go(has.length ? 0 : finished(set) ? 1 : 3, !calm.matches); });
		function notesOf(f) { var n = (window.REMIX_GALLERY_NOTES || {})[f.n]; return n && n.length ? [].concat(n) : null; } // family name -> paragraphs; as soon as they exist the line below says so
		function tell() {
			var l = []; if (has.length) l.push("before and after"); if (finished(set)) l.push("showcase"); if (parts[3] && !parts[3].hidden && ORDER[0] !== 3) l.push(loud(f).length ? "videos and cries" : "videos"); if (notesOf(f)) l.push("notes and lore");
			more.hidden = !l.length; more.textContent = ""; more.appendChild(el("b", "", "Scroll down to see more")); more.appendChild(el("span", "", l.join("  \u00b7  ").replace(/^./, function (c) { return c.toUpperCase(); })));
			more.insertAdjacentHTML("beforeend", "<svg viewBox='0 0 24 24' aria-hidden='true'><path d='M5 9l7 7 7-7'/></svg>");
		}
		function soon(b, i) { b.className += " ga-short"; b.appendChild(el("p", "ga-soon", SOON[i])); }
		function fill(o) { var b = parts[o]; if (b.full) return; b.full = true; b.classList.remove("ga-empty"); fills[o](b); }
		ORDER.forEach(function (o) { var b = parts[o] = el("section", "ga-piece ga-empty"), t = SIDE.filter(function (s) { return s[0] === o; })[0][1]; b.setAttribute("aria-label", t); b.appendChild(el("h3", "ga-piecename", t)); b.which = o; if (o === 3) b.hidden = true; mid.appendChild(b); }); tell();
		(CREDITS[setName] || []).forEach(function (c) { var p = el("p", "ga-credit", c.t + " "), a = el("a", "", c.by); a.href = c.u; a.target = "_blank"; a.rel = "noopener"; p.appendChild(a); p.appendChild(document.createTextNode(" on " + c.at)); mid.appendChild(p); });
		// on phones the whole window scrolls, else only the middle
		function root() { return phone.matches ? view : view.querySelector(".ga-mid"); }
		function seen() { var r = root(), top = r.getBoundingClientRect().top, line = top + r.clientHeight * .4, now1 = ORDER[0]; ORDER.forEach(function (o) { if (!parts[o].hidden && parts[o].getBoundingClientRect().top <= line) now1 = o; }); if (r.scrollTop <= 0) now1 = ORDER.filter(function (o) { return !parts[o].hidden; })[0]; if (r.scrollTop > 0 && r.scrollTop + r.clientHeight >= r.scrollHeight - 4) now1 = ORDER[ORDER.length - 1]; return now1; }
		function go(o, soft) {
			for (var i = 0; i <= ORDER.indexOf(o); i++) if (!parts[ORDER[i]].hidden) fill(ORDER[i]);
			var r = root(), y = o === ORDER[0] ? 0 : r.scrollTop + parts[o].getBoundingClientRect().top - r.getBoundingClientRect().top - (phone.matches ? 8 : 0); r.scrollTo({top: y, behavior: soft ? "smooth" : "instant"});
		}
		function mark() { var s = seen(); [].forEach.call(left.querySelectorAll(".ga-tab"), function (b) { press(b, b.which === s); }); }
		if (!view.open) view.showModal();
		if (ditto) remixDitto();
		view.scrollTop = 0; go(tab); mark();
		var near = new IntersectionObserver(function (l) { l.forEach(function (e) { if (e.isIntersecting) { near.unobserve(e.target); fill(e.target.which); } }); }, {root: root(), rootMargin: "50% 0px"}), from = root();
		ORDER.forEach(function (o) { near.observe(parts[o]); }); from.addEventListener("scroll", mark, {passive: true});
		leave = function () { near.disconnect(); from.removeEventListener("scroll", mark); leave = null; };
		history.replaceState(null, "", "#mon=" + encodeURIComponent(f.n));
	}
	view.addEventListener("click", function (e) { if (e.target === view) view.close(); });
	view.addEventListener("close", function () { if (leave) leave(); quiet(); view.className = ""; history.replaceState(null, "", location.pathname); now = null; });
	document.addEventListener("keydown", function (e) {
		if (!now || big.open || !/^Arrow(Left|Right)$/.test(e.key)) return;
		if (now.step) { now.step(e.key === "ArrowRight" ? 1 : -1); return; }
		var list = now.sky ? data.sky : data.cells;
		show(list[(list.indexOf(now) + (e.key === "ArrowRight" ? 1 : list.length - 1)) % list.length]);
	});
	function shinyWord() { var b = document.getElementById("ga-shiny"); b.title = shiny ? "Make all regular" : "Make all shiny"; b.setAttribute("aria-label", "Make all shiny"); }
	document.getElementById("ga-shiny").innerHTML = sparkle() + "<span>All shiny</span>"; shinyWord();
	function turnShiny() {
		shiny = !shiny; press(document.getElementById("ga-shiny"), shiny); shinyWord(); map.classList.toggle("ga-shiny", shiny);
		cells.forEach(function (c) { if (c.near) paint(c); }); rows2.forEach(function (r) { r.turn(shiny); });
	}
	document.getElementById("ga-shiny").onclick = turnShiny;
	// the top row looks like the site's tabs: a frame and an icon in its own colour, purple on the left to teal on the right (Dooz 12-27: version A, no rows of plain buttons)
	(function () {
		function tint(e, i, n) { if (e && window.remixBlend) e.style.setProperty("--c", remixBlend(i, n)); }
		var GRID = "<rect x='3.500' y='3.500' width='7' height='7' rx='1.500'/><rect x='13.500' y='3.500' width='7' height='7' rx='1.500'/><rect x='3.500' y='13.500' width='7' height='7' rx='1.500'/><rect x='13.500' y='13.500' width='7' height='7' rx='1.500'/>";
		function put(b, d) { b.classList.add("ga-tint"); b.innerHTML = "<svg viewBox='0 0 24 24' aria-hidden='true'>" + d + "</svg><span>" + b.textContent + "</span>"; }
		[GRID, SIDE[1][3], "<path d='M3.500 20.500L11.500 12.500'/><path d='M17 1.500l1.500 4 4 1.500-4 1.500-1.500 4-1.500-4-4-1.500 4-1.500zM19 15l.9 2.100 2.100.9-2.100.9-.9 2.100-.9-2.100-2.100-.9 2.100-.9z' fill='currentColor' stroke='none'/>"].forEach(function (d, i) { var b = modes.children[i]; if (b) { put(b, d); tint(b, i, 7); } });
		[SIDE[0][3], SIDE[1][3], SIDE[3][3], GRID].forEach(function (d, i) { var b = showBar.children[i]; if (b) { put(b, d); tint(b, i, 7); } });
		[["ga-q", 3], ["ga-shiny", 4], ["ga-every", 5], ["ga-dir", 5]].forEach(function (x) { tint(document.getElementById(x[0]), x[1], 7); }); tint(document.querySelector(".ga-zoom"), 5.5, 7);
	})();
	// designs whose texture moves in the game: a filter, and their card starts with the videos (Dooz 12-29). The names come from remix-data/animated_textures.json
	var MOVING = [], onlyMoving = false, moveB = button(null, "ga-tint", function () { onlyMoving = !onlyMoving; press(moveB, onlyMoving); search(); });
	moveB.id = "ga-moving"; moveB.hidden = true; moveB.title = "Only designs that move in the game"; press(moveB, false); if (window.remixBlend) moveB.style.setProperty("--c", remixBlend(4.5, 7)); document.getElementById("ga-shiny").after(moveB);
	moveB.innerHTML = "<svg viewBox='0 0 24 24' aria-hidden='true'>" + WAVES + "</svg><span>Animated</span>";
	function moves(f) { return !!f && f.a.some(function (a) { return MOVING.indexOf(a.m) >= 0; }); }
	function movingShow() { moveB.hidden = view2 === 2 || !MOVING.length; }
	function words(f) { return [f.n, f.sub].concat(f.n.split(/, | \+ | & | \/ /), f.s, f.a.map(function (a) { return a.m; })).map(plain); }
	document.getElementById("ga-q").oninput = search;
	function search() {
		var q = plain(document.getElementById("ga-q").value), n = 0;
		if (view2 === 2) {
			pairs.forEach(function (b) { b.hidden = !!q && b.find.indexOf(q) < 0; if (!b.hidden) n++; });
			[].forEach.call(old.querySelectorAll(".ga-line"), function (l) { l.hidden = !l.querySelector(".ga-duo:not([hidden])"); });
			blocks.forEach(function (b) { b.hidden = !b.querySelector(".ga-duo:not([hidden])"); });
			// a search opens the categories that have something, and closes them again when it is empty
			[].forEach.call(old.querySelectorAll(".ga-cat"), function (m) { m.hidden = !m.querySelector(".ga-part:not([hidden])"); if (q && !m.hidden && !m.open) m.open = m.byQ = true; else if (!q && m.byQ) m.open = m.byQ = false; });
			msg.textContent = q ? n + " found" : ""; return;
		}
		if (view2) { rows2.forEach(function (r) { r.hidden = (onlyMoving && !moves(r.f)) || (show1 === 3 && !r.films) || (!!q && !r.find.some(function (w) { return w.indexOf(q) >= 0; })); if (!r.hidden) n++; }); [].forEach.call(list2.querySelectorAll(".ga-group"), function (h) { h.hidden = !rows2.some(function (r) { return r.group === h.group && !r.hidden; }); }); msg.textContent = q ? n + " found" : ""; return; }
		cells.forEach(function (c) { c.hidden = onlyMoving && !moves(c.f) || !!q && !words(c.f).some(function (w) { return w.indexOf(q) >= 0; }); if (!c.hidden) n++; });
		msg.textContent = q ? n + " found" : "";
		pack();
	}
	function fromHash() {
		var m = /^#mon=(.+)/.exec(location.hash), q = m && plain(decodeURIComponent(m[1]));
		var f = q && data.cells.concat(data.sky).filter(function (c) { return words(c).indexOf(q) >= 0; })[0];
		one1 = f && !f.sky ? f.a.map(function (a) { return a.m; }).filter(function (m) { return plain(m) === q; })[0] || "" : "";
		if (f && f.sky) { mode(2); document.getElementById("ga-q").value = f.n; search(); } else if (f) show(f, one1 && f.s.filter(function (n) { return data.sets[n].mem.indexOf(one1) >= 0; })[0]);
	}
	window.addEventListener("hashchange", fromHash);

	// back to the views and the search from anywhere on the page
	var up = button("Back to top", "ga-up", function () { scrollTo({top: 0, behavior: "instant"}); document.getElementById("ga-q").focus({preventScroll: true}); });
	up.hidden = true; document.getElementById("ga").appendChild(up);
	window.addEventListener("scroll", function () { up.hidden = scrollY < 700; }, {passive: true});
	// small credits at the bottom of a page: {set: [{t, by, u, at, a}]}. Visitors don't get them before the thing itself is public: then delete "PUB ? null : " and take credits.json off the list in tools/push_site.py
	function extra(name, fn) { return fetch(DIR + name, {cache: "no-cache"}).then(function (r) { return r.json(); }).then(fn).catch(function () {}); } // the page works without them
	Promise.all([fetch(DIR + "gallery.json", {cache: "no-cache"}).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }), extra("full.json", function (x) { FULL = x; }), extra("animated.json", function (x) { MOVING = x.names || []; }), PUB ? null : extra("credits.json", function (x) { CREDITS = x; })]).then(function (all) {
		var d = all[0];
		data = d; build(); measure(); width = map.clientWidth; zoom(start(), null, true); var saved = null; try { saved = localStorage.getItem("remixGalleryView"); } catch (e) {} mode(Math.max(0, SAVE.indexOf(saved || ""))); fromHash();
		if (document.fonts && document.fonts.load) document.fonts.load("bold 20px Comfortaa").then(function () { measure(); if (!view2) pack(); });
	}).catch(function (e) { msg.textContent = "The gallery didn't load. Reload the page to try again."; console.error(e); });
})();
