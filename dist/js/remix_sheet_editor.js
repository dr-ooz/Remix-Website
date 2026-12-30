// Sheets-style editor that works ON the real page (so what you edit is exactly what visitors see).
// Localhost only, and only in Edit mode; Preview mode is the plain public page.
// Laid out like Google Sheets / FortuneSheet (sheet-editor/ in the repo is FortuneSheet, kept as a reference):
//   toolbar: undo, redo, paint format, clear format | font | size | B I S U | text color, fill, borders, merge |
//            horizontal align, vertical align, wrap
//   column letters + row numbers around each table (drag their edges to resize), click / drag / Shift+click to
//   select, double-click or just type to edit a cell, Enter / Tab / arrows to move, Delete to clear,
//   Ctrl+C / X / V, Ctrl+B / I / U, right-click for rows (insert, delete, duplicate, row type) and merging.
// The page passes hooks: RemixSheetEditor.create({data, scope, rerender, changed, undo, redo, kinds, rowH})
// Cell formatting lives in each cell's extra object: c[4].st = {bg, color, ff, fs, b, i, u, s, al, va, wrap, bd}.
var RemixSheetEditor = (function () {
	var FONTS = ["Comfortaa", "Arial", "Verdana", "Trebuchet MS", "Tahoma", "Georgia", "Times New Roman", "Courier New", "Impact"];
	var SIZES = [6, 7, 8, 9, 10, 11, 12, 14, 16, 18, 20, 24, 28, 30, 36, 48, 60, 72];
	var LOGO = ["#3163ad", "#2d6fa0", "#448fb3", "#6eb3da", "#7bd8e9", "#c3dff6", "#096f84", "#05586f", "#063e58", "#082949",
		"#361b70", "#8c72c8", "#a096f9", "#981ee6", "#9f01be", "#7d1bc0", "#ef1c7b", "#c9a6ef"];
	var K_SAVED = "remixSheetSwatches";
	var LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";

	function colName(x) { return (x > 25 ? LETTERS[Math.floor(x / 26) - 1] : "") + LETTERS[x % 26]; } // A ... Z, AA, AB ...

	// ---- saved colors (shared by every sheet page in this browser) ----
	function savedColors() { try { return JSON.parse(localStorage.getItem(K_SAVED)) || []; } catch (e) { return []; } }
	function setSaved(list) { try { localStorage.setItem(K_SAVED, JSON.stringify(list)); } catch (e) {} refreshSwatches(); }
	function baseColors() {
		var types = typeof REMIX_TYPE_COLORS !== "undefined" ? Object.keys(REMIX_TYPE_COLORS).map(function (t) { return [REMIX_TYPE_COLORS[t], t]; }) : [];
		return [["#ffffff", "White"], ["#000000", "Black"]].concat(types, LOGO.map(function (c) { return [c, "Remix logo"]; }));
	}
	function swatchInner(attr) {
		var dot = function (c, tip, saved) { return "<i style='background:" + c + "' " + attr + "='" + c + "' title='" + tip + " " + c + "'" + (saved ? " data-saved='1'" : "") + "></i>"; };
		return baseColors().map(function (b) { return dot(b[0], b[1]); }).join("") +
			savedColors().map(function (c) { return dot(c, "Saved (right-click to remove)", 1); }).join("") +
			"<button type='button' class='rse-sw-add' title='Save the color in the picker to this list'>＋</button>";
	}
	function swatchHtml(attr, act) { return "<span class='rse-sw' data-attr='" + attr + "'" + (act ? " data-act='" + act + "'" : "") + ">" + swatchInner(attr) + "</span>"; }
	function refreshSwatches() { document.querySelectorAll(".rse-sw").forEach(function (s) { s.innerHTML = swatchInner(s.getAttribute("data-attr")); }); }
	document.addEventListener("click", function (e) {
		var add = e.target.closest && e.target.closest(".rse-sw-add");
		if (!add) return;
		e.preventDefault(); e.stopPropagation();
		var box = add.closest(".rse-sw"), scope = box.parentNode, inp = scope && scope.querySelector("input[type=color]");
		if (!inp) return;
		var list = savedColors();
		if (list.indexOf(inp.value) < 0) { list.push(inp.value); setSaved(list); }
	}, true);
	document.addEventListener("contextmenu", function (e) {
		var i = e.target.closest && e.target.closest(".rse-sw i[data-saved]");
		if (!i) return;
		e.preventDefault(); e.stopPropagation();
		var c = i.getAttribute(i.closest(".rse-sw").getAttribute("data-attr"));
		setSaved(savedColors().filter(function (x) { return x !== c; }));
	}, true);

	// cell formatting -> css (wins over the sheet's own classes and the page's colors)
	// scope: only inside this element (a page with several sheets)
	function cellCss(data, scope) {
		var css = "";
		data.rows.forEach(function (r, i) {
			r.c.forEach(function (c, j) {
				var st = c[4] && c[4].st;
				if (!st) return;
				var td = (scope ? scope + " " : "") + "tr[data-i='" + i + "'] > td[data-j='" + j + "']", all = td + "," + td + " *", a = "", t = "";
				if (st.bg) a += "background-color:" + st.bg + " !important;";
				if (st.al) a += "text-align:" + st.al + " !important;";
				if (st.va) a += "vertical-align:" + st.va + " !important;";
				if (st.wrap === "wrap") a += "white-space:normal !important;";
				if (st.wrap === "clip") a += "white-space:nowrap !important;overflow:hidden !important;text-overflow:clip;";
				if (st.wrap === "overflow") a += "white-space:nowrap !important;overflow:visible !important;";
				if (st.bd) ["top", "right", "bottom", "left"].forEach(function (s) { if (st.bd[s[0]]) a += "border-" + s + ":" + st.bd[s[0]] + " !important;"; });
				if (st.color) t += "color:" + st.color + " !important;";
				if (st.ff) t += "font-family:'" + st.ff + "',Arial,sans-serif !important;";
				if (st.fs) t += "font-size:" + st.fs + "pt !important;";
				if (st.b != null) t += "font-weight:" + (st.b ? "bold" : "normal") + " !important;";
				if (st.i != null) t += "font-style:" + (st.i ? "italic" : "normal") + " !important;";
				if (st.u != null || st.s != null) t += "text-decoration:" + ((st.u ? "underline " : "") + (st.s ? "line-through" : "") || "none") + " !important;";
				if (a) css += td + "{" + a + "}";
				if (t) css += all + "{" + t + "}";
			});
		});
		return css;
	}

	// ---- whole-sheet edits that respect merged cells (pages that pass grid: true) ----
	// every cell with its place on the sheet; holes are filled and overlaps cut, so a sheet can never fall apart
	function toGrid(d) {
		var taken = {}, cells = [], W = d.cols.length, H = d.rows.length;
		d.rows.forEach(function (r, y) {
			var x = 0;
			r.c.forEach(function (c) {
				while (taken[y + ":" + x]) x++;
				if (x >= W) return;
				var cs = Math.max(1, Math.min(c[1] || 1, W - x)), rs = Math.max(1, Math.min(c[2] || 1, H - y));
				for (var b = 1; b < cs; b++) if (taken[y + ":" + (x + b)]) { cs = b; break; }
				for (var a = 0; a < rs; a++) for (b = 0; b < cs; b++) taken[(y + a) + ":" + (x + b)] = 1;
				cells.push({y: y, x: x, cs: cs, rs: rs, c: c}); x += cs;
			});
		});
		return cells;
	}
	function fromGrid(d, cells, blank) {
		var taken = {}, W = d.cols.length;
		cells.forEach(function (q) { for (var a = 0; a < q.rs; a++) for (var b = 0; b < q.cs; b++) taken[(q.y + a) + ":" + (q.x + b)] = 1; });
		d.rows.forEach(function (r, y) { for (var x = 0; x < W; x++) if (!taken[y + ":" + x]) cells.push({y: y, x: x, cs: 1, rs: 1, c: blank ? blank(y, x) : ["pd-c", 1, 1, ""]}); r.c = []; });
		cells.sort(function (a, b) { return a.y - b.y || a.x - b.x; }).forEach(function (q) { q.c[1] = q.cs; q.c[2] = q.rs; if (d.rows[q.y]) d.rows[q.y].c.push(q.c); });
	}
	function tidy(d) { fromGrid(d, toGrid(d)); }
	// add (n > 0) or take away (n < 0) rows / columns at a spot. axis "y" | "x"
	function slice(d, axis, at, n, size) {
		var cells = toGrid(d), span = axis === "y" ? "rs" : "cs", cut = -n;
		if (n > 0) {
			cells.forEach(function (q) { if (q[axis] >= at) q[axis] += n; else if (q[axis] + q[span] > at) q[span] += n; });
			for (var k = 0; k < n; k++) { if (axis === "y") d.rows.splice(at, 0, {k: "row", h: size, c: []}); else d.cols.splice(at, 0, size); }
		} else {
			cells = cells.filter(function (q) {
				var a = q[axis], b = a + q[span], lost = Math.max(0, Math.min(b, at + cut) - Math.max(a, at));
				q[span] -= lost;
				if (a >= at + cut) q[axis] -= cut; else if (a > at) q[axis] = at;
				return q[span] > 0;
			});
			(axis === "y" ? d.rows : d.cols).splice(at, cut);
		}
		fromGrid(d, cells);
	}

	// drag the edge between blocks: everything that meets that line (beside what's picked) follows it, so nothing overlaps and
	// nothing else moves. Empty single squares are just room to grow into. Returns where the line ended up.
	function moveEdge(d, axis, line, to, from, upto) {
		var P = axis, N = axis === "x" ? "cs" : "rs", Q = axis === "x" ? "y" : "x", M = axis === "x" ? "rs" : "cs", cells = toGrid(d);
		var free = function (q) { return q.cs === 1 && q.rs === 1 && !q.c[3] && !(q.c[4] && (q.c[4].auto || q.c[4].st)); };
		var end = function (q) { return q[P] + q[N]; }, lanes = {}, before = [], after = [], grew = true;
		for (var i = from; i <= upto; i++) lanes[i] = 1;
		var inLanes = function (q) { for (var k = q[Q]; k < q[Q] + q[M]; k++) if (lanes[k]) return true; return false; };
		while (grew) {
			grew = false;
			cells.forEach(function (q) {
				if (free(q) || before.indexOf(q) >= 0 || after.indexOf(q) >= 0 || !(end(q) === line || q[P] === line) || !inLanes(q)) return;
				(q[P] === line ? after : before).push(q); grew = true;
				for (var k = q[Q]; k < q[Q] + q[M]; k++) lanes[k] = 1;
			});
		}
		cells.forEach(function (q) {
			if (free(q) || !inLanes(q)) return;
			if (to > line && end(q) > line && q[P] < to) to = Math.min(to, after.indexOf(q) >= 0 ? end(q) - 1 : q[P]);
			if (to < line && q[P] < line && end(q) > to) to = Math.max(to, before.indexOf(q) >= 0 ? q[P] + 1 : end(q));
		});
		if (to === line) return line;
		var lo = Math.min(line, to), hi = Math.max(line, to);
		cells = cells.filter(function (q) { return !(free(q) && inLanes(q) && q[P] >= lo && q[P] < hi); });
		before.forEach(function (q) { q[N] = to - q[P]; });
		after.forEach(function (q) { var e = end(q); q[P] = to; q[N] = e - to; });
		fromGrid(d, cells);
		return to;
	}

	function create(o) {
		var api = {on: false}, sel = null, active = null, dragging = false, editTd = null, editOrig = null, bar = null, menu = null, clip = null, painter = null;
		var data = function () { return o.data(); };
		var cellAt = function (i, j) { var r = data().rows[i]; return r && r.c[j]; };
		var ext = function (c) { if (!c[4] || typeof c[4] !== "object") c[4] = {}; return c[4]; };

		// ---- grid positions of a table (merged cells cover several columns / rows) ----
		var grids = null;
		function grid(tb) {
			grids = grids || new Map();
			if (grids.has(tb)) return grids.get(tb);
			var rows = Array.prototype.slice.call(tb.children).filter(function (tr) { return tr.hasAttribute("data-i"); });
			var taken = {}, cells = [], byTd = new Map();
			rows.forEach(function (tr, y) {
				var x = 0, i = +tr.getAttribute("data-i");
				Array.prototype.forEach.call(tr.children, function (td) {
					if (td.tagName !== "TD") return;
					while (taken[y + ":" + x]) x++;
					var cs = td.colSpan || 1, rs = td.rowSpan || 1;
					for (var a = 0; a < rs; a++) for (var b = 0; b < cs; b++) taken[(y + a) + ":" + (x + b)] = 1;
					var cell = {i: i, j: +td.getAttribute("data-j"), y: y, x: x, cs: cs, rs: rs, td: td, tr: tr};
					cells.push(cell); byTd.set(td, cell);
					x += cs;
				});
			});
			var g = {tb: tb, rows: rows, cells: cells, byTd: byTd};
			grids.set(tb, g);
			return g;
		}
		// a table is named by its page area + which table it is there (the guide is one table per section)
		function tableId(tb) {
			var h = tb.closest("[id]"); if (!h) return "";
			return h.id + ":" + Array.prototype.indexOf.call(h.querySelectorAll("table.mg"), tb.parentNode);
		}
		function tbodyById(id) {
			var p = id.split(":"), t = document.querySelectorAll("#" + p[0] + " table.mg")[+p[1] || 0];
			return t ? t.tBodies[0] : null;
		}
		function cellAtXY(g, y, x) { return g.cells.filter(function (c) { return y >= c.y && y < c.y + c.rs && x >= c.x && x < c.x + c.cs; })[0]; }

		// ---- selection: a rectangle in one table (grows to include whole merged cells, like Sheets) ----
		function setSel(tb, y0, x0, y1, x1, head) {
			var g = grid(tb), r = {y0: Math.min(y0, y1), y1: Math.max(y0, y1), x0: Math.min(x0, x1), x1: Math.max(x0, x1)};
			for (var k = 0; k < 6 && !head; k++) {
				var grew = false;
				g.cells.forEach(function (c) {
					if (c.y > r.y1 || c.y + c.rs - 1 < r.y0 || c.x > r.x1 || c.x + c.cs - 1 < r.x0) return;
					if (c.y < r.y0) { r.y0 = c.y; grew = true; } if (c.x < r.x0) { r.x0 = c.x; grew = true; }
					if (c.y + c.rs - 1 > r.y1) { r.y1 = c.y + c.rs - 1; grew = true; } if (c.x + c.cs - 1 > r.x1) { r.x1 = c.x + c.cs - 1; grew = true; }
				});
				if (!grew) break;
			}
			sel = {id: tableId(tb), y0: r.y0, y1: r.y1, x0: r.x0, x1: r.x1};
			if (head) sel.head = head;
			draw();
		}
		// o.grid: rows (axis "y") or columns ("x") from..to, anchor = where the pick started (Shift+click stretches from there)
		function selHead(axis, tb, from, to) {
			var g = grid(tb), H = g.rows.length - 1, W = data().cols.length - 1;
			active = null;
			if (axis === "y") setSel(tb, from, 0, to, W, {axis: "y", anchor: from}); else setSel(tb, 0, from, H, to, {axis: "x", anchor: from});
			active = selCells()[0] || null; draw();
		}
		function headRange(axis) { return sel && sel.head && sel.head.axis === axis ? (axis === "y" ? [sel.y0, sel.y1] : [sel.x0, sel.x1]) : null; }
		function selCells() {
			if (!sel) return [];
			var tb = tbodyById(sel.id); if (!tb) return [];
			return grid(tb).cells.filter(function (c) { return c.y >= sel.y0 && c.y + c.rs - 1 <= sel.y1 && c.x >= sel.x0 && c.x + c.cs - 1 <= sel.x1; });
		}
		function clearContents() { var cells = selCells(); cells.forEach(function (c) { cellAt(c.i, c.j)[3] = ""; }); o.changed(); o.rerender(rowsOf(cells)); }
		function rowsOf(cells) { var s2 = {}; cells.forEach(function (c) { s2[c.i] = 1; for (var a = 1; a < (c.rs || 1); a++) s2[c.i + a] = 1; }); return Object.keys(s2).map(Number); }
		function selRows() { var s = {}; if (o.grid && sel) { var l = []; for (var y = sel.y0; y <= sel.y1; y++) l.push(y); return l; } selCells().forEach(function (c) { s[c.i] = 1; }); return Object.keys(s).map(Number).sort(function (a, b) { return a - b; }); }
		function draw() {
			var box = document.getElementById("rse-selbox"), act = document.getElementById("rse-active");
			if (!box) {
				box = document.createElement("div"); box.id = "rse-selbox"; if (o.grid) box.innerHTML = ["l", "r", "t", "b"].map(function (k) { return "<i class='rse-edge rse-edge-" + k + "' data-edge='" + k + "' title='Drag to make this block bigger or smaller'></i>"; }).join(""); document.body.appendChild(box);
				act = document.createElement("div"); act.id = "rse-active"; document.body.appendChild(act);
			}
			var cells = selCells();
			if (o.grid) {
				document.querySelectorAll(".rse-hsel, .rse-hfull").forEach(function (h) { h.classList.remove("rse-hsel", "rse-hfull"); });
				var tb0 = api.on && sel && tbodyById(sel.id), hd = sel && sel.head;
				box.className = hd ? "rse-head-" + hd.axis : "";
				if (tb0 && tb0.parentNode.tHead) {
					Array.prototype.forEach.call(tb0.rows, function (tr, y) { if (y >= sel.y0 && y <= sel.y1) tr.cells[0].classList.add(hd && hd.axis === "y" ? "rse-hfull" : "rse-hsel"); });
					tb0.parentNode.tHead.querySelectorAll("th[data-col]").forEach(function (th) { var x = +th.getAttribute("data-col"); if (x >= sel.x0 && x <= sel.x1) th.classList.add(hd && hd.axis === "x" ? "rse-hfull" : "rse-hsel"); });
					if (hd) {
						var mk = headMarks(tb0, "y"), mx = headMarks(tb0, "x");
						place(box, mx[sel.x0], mk[sel.y0], mx[sel.x1 + 1], mk[sel.y1 + 1]); act.style.display = "none"; updateBar(); return;
					}
				}
			}
			if (!api.on || !cells.length) { box.style.display = act.style.display = "none"; updateBar(); return; }
			var L = 1e9, T = 1e9, R = -1e9, B = -1e9;
			cells.forEach(function (c) { var b = c.td.getBoundingClientRect(); if (!b.width && !b.height) return; L = Math.min(L, b.left); T = Math.min(T, b.top); R = Math.max(R, b.right); B = Math.max(B, b.bottom); });
			if (L > R) { box.style.display = act.style.display = "none"; return; }
			place(box, L, T, R, B);
			var a = active && document.body.contains(active.td) ? active.td.getBoundingClientRect() : null;
			if (a) place(act, a.left, a.top, a.right, a.bottom); else act.style.display = "none";
			updateBar();
		}
		function place(el, L, T, R, B) { el.style.display = "block"; el.style.left = (L + scrollX) + "px"; el.style.top = (T + scrollY) + "px"; el.style.width = (R - L) + "px"; el.style.height = (B - T) + "px"; }

		// where every row / column line is on screen
		function headMarks(tb, axis) {
			var els = axis === "y" ? Array.prototype.slice.call(tb.rows) : Array.prototype.slice.call(tb.parentNode.tHead.querySelectorAll("th[data-col]"));
			var m = els.map(function (el) { var b = el.getBoundingClientRect(); return axis === "y" ? b.top : b.left; }), z = els[els.length - 1].getBoundingClientRect();
			m.push(axis === "y" ? z.bottom : z.right); return m;
		}
		function markAt(marks, p) { for (var i = 0; i < marks.length - 2; i++) if (p < marks[i + 1]) return i; return marks.length - 2; }
		// dragging near the top or bottom of the screen scrolls the page along
		function autoScroll(again) {
			var last = null, t = setInterval(function () {
				if (!last) return;
				var top = (bar ? bar.offsetHeight : 0) + 70, d = last.clientY > innerHeight - 40 ? 14 : last.clientY < top ? -14 : 0;
				if (d) { var was = scrollY; window.scrollBy(0, d); if (scrollY !== was) again(last); }
			}, 30);
			return {see: function (e) { last = e; }, stop: function () { clearInterval(t); }};
		}

		// ---- editing a cell's text ----
		function inner(td) { var m = td.querySelector(":scope > .mg-in"); return m || td; }
		function cleanHtml(td) {
			var clone = td.cloneNode(true);
			clone.querySelectorAll(".mg-caret").forEach(function (x) { x.remove(); });
			var m = clone.querySelector(":scope > .mg-in");
			if (!m) return clone.innerHTML;
			// anything typed beside the inner box (an empty cell) belongs to the cell too
			var html = "";
			Array.prototype.forEach.call(clone.childNodes, function (n) { html += n === m ? m.innerHTML : (n.nodeType === 3 ? n.nodeValue.replace(/&/g, "&amp;").replace(/</g, "&lt;") : n.outerHTML); });
			return html;
		}
		function beginEdit(cell, replace) {
			if (!cell) return;
			endEdit(true);
			var td = cell.td;
			editTd = {cell: cell, td: td};
			editOrig = cellAt(cell.i, cell.j)[3];
			td.contentEditable = "true";
			td.classList.add("rse-editing");
			if (o.begin) o.begin(td, editOrig != null && cellAt(cell.i, cell.j));
			var target = inner(td);
			target.style.zoom = 1; target.style.whiteSpace = "normal";
			if (replace != null) target.innerHTML = replace.replace(/&/g, "&amp;").replace(/</g, "&lt;");
			td.focus();
			var r = document.createRange(); r.selectNodeContents(target); r.collapse(false);
			var s = window.getSelection(); s.removeAllRanges(); s.addRange(r);
		}
		function endEdit(commit) {
			if (!editTd) return;
			if (o.end) o.end();
			var td = editTd.td, cellI = editTd.cell.i, c = cellAt(editTd.cell.i, editTd.cell.j), html = cleanHtml(td);
			td.contentEditable = "false"; td.classList.remove("rse-editing");
			editTd = null;
			if (c && commit && html !== c[3]) { c[3] = html; o.changed(); }
			else if (c && !commit) c[3] = editOrig;
			o.rerender([cellI]);
		}

		// ---- formatting ----
		var savedRange = null;
		document.addEventListener("selectionchange", function () {
			if (!editTd) return;
			var s = window.getSelection();
			if (s.rangeCount && !s.isCollapsed && editTd.td.contains(s.anchorNode)) {
				savedRange = s.getRangeAt(0).cloneRange();
				var pt = selPt(); if (pt && bar) bar.querySelector("[data-in=fs]").value = pt; // the size box shows the highlighted text's size
			}
		});
		// the size (pt) of the highlighted text, where it starts
		function selPt() {
			if (!savedRange) return 0;
			var n = savedRange.startContainer; n = n.nodeType === 1 ? (n.childNodes[savedRange.startOffset] || n) : n.parentNode;
			if (n.nodeType !== 1) n = n.parentNode;
			return n ? Math.round(parseFloat(getComputedStyle(n).fontSize) * 0.75) : 0;
		}
		function looks(cell) {
			var td = cell.td, probe = td.querySelector(".mg-in span, :scope > span:not(.mg-caret)") || td, cs = getComputedStyle(probe);
			return {b: parseInt(cs.fontWeight, 10) >= 600, i: cs.fontStyle === "italic", u: /underline/.test(cs.textDecorationLine), s: /line-through/.test(cs.textDecorationLine)};
		}
		// a text format: the highlighted text while typing in a cell, else every selected cell
		function fmt(prop, val) {
			if (editTd && savedRange && editTd.td.contains(savedRange.startContainer) && !savedRange.collapsed) {
				var s = window.getSelection(); s.removeAllRanges(); s.addRange(savedRange);
				// the browser wraps the highlighted text in a new styled piece, but text inside it keeps the sheet's own
				// size / color / weight, which would win. Remember the pieces before, then push the new style down into them.
				var before = new Map();
				editTd.td.querySelectorAll("span, font, b, i, u, s, strike").forEach(function (el) { before.set(el, el.getAttribute("style") || ""); });
				var push = function () {
					var PROPS = ["font-size", "color", "font-family", "font-weight", "font-style", "text-decoration-line", "text-decoration"];
					editTd.td.querySelectorAll("span, font, b, i, u, s, strike").forEach(function (el) {
						if (before.get(el) === (el.getAttribute("style") || "")) return; // unchanged piece
						PROPS.forEach(function (p) {
							var v = el.style.getPropertyValue(p);
							if (!v) return;
							// important: beats the cell's own formatting (a whole-cell color) the way a text run does in Sheets
							el.style.setProperty(p, v, "important");
							el.querySelectorAll("*").forEach(function (kid) { kid.style.setProperty(p, v, "important"); });
						});
					});
				};
				setTimeout(push, 0);
				document.execCommand("styleWithCSS", false, true);
				if (prop === "b") document.execCommand("bold");
				else if (prop === "i") document.execCommand("italic");
				else if (prop === "u") document.execCommand("underline");
				else if (prop === "s") document.execCommand("strikeThrough");
				else if (prop === "color") document.execCommand("foreColor", false, val);
				else if (prop === "ff") document.execCommand("fontName", false, val);
				else if (prop === "fs") {
					document.execCommand("fontSize", false, 7);
					editTd.td.querySelectorAll("font[size='7']").forEach(function (f) { var sp = document.createElement("span"); sp.style.fontSize = val + "pt"; sp.innerHTML = f.innerHTML; f.parentNode.replaceChild(sp, f); });
					editTd.td.querySelectorAll("span[style*='xxx-large']").forEach(function (sp) { sp.style.fontSize = val + "pt"; });
				}
				return;
			}
			if (editTd) endEdit(true);
			var cells = selCells();
			if (!cells.length) return;
			var now = looks(active && cells.indexOf(active) >= 0 ? active : cells[0]);
			var v = /^[bius]$/.test(prop) ? !now[prop] : val;
			cells.forEach(function (c) { var e = ext(cellAt(c.i, c.j)); e.st = e.st || {}; if (v === "" || v == null) delete e.st[prop]; else e.st[prop] = v; });
			o.changed(); o.rerender(rowsOf(cells));
		}
		function setCells(fn) { if (editTd) endEdit(true); var cells = selCells(); cells.forEach(function (c) { var e = ext(cellAt(c.i, c.j)); e.st = e.st || {}; fn(e.st, c); }); o.changed(); o.rerender(rowsOf(cells)); }
		function borders(kind, color, style) {
			var line = style.replace("#", color);
			setCells(function (st, c) {
				var top = c.y === sel.y0, bot = c.y + c.rs - 1 === sel.y1, left = c.x === sel.x0, right = c.x + c.cs - 1 === sel.x1;
				st.bd = st.bd || {};
				var set = function (k, on) { if (on) st.bd[k] = line; };
				if (kind === "all") st.bd = {t: line, r: line, b: line, l: line};
				else if (kind === "outer") { set("t", top); set("b", bot); set("l", left); set("r", right); }
				else if (kind === "inner") { set("t", !top); set("l", !left); }
				else if (kind === "horizontal") set("t", !top);
				else if (kind === "vertical") set("l", !left);
				else if (kind === "none") st.bd = {t: "0 none", r: "0 none", b: "0 none", l: "0 none"};
				else if (kind === "reset") delete st.bd;
				else set(kind, kind === "t" ? top : kind === "b" ? bot : kind === "l" ? left : right);
			});
		}

		// ---- merge / unmerge ----
		// o.grid: merge everything picked into one, or each row ("h") / each column ("v") of it. Blocks already merged in there just join in.
		// The first text found stays (Sheets keeps one value too); the toolbar button splits a merged block again.
		function gridMerge(how) {
			if (editTd) endEdit(true);
			if (!sel) return note("Select the cells to merge first.");
			if (sel.head) setSel(tbodyById(sel.id), sel.y0, sel.x0, sel.y1, sel.x1);
			var d = data(), S = {id: sel.id, y0: sel.y0, y1: sel.y1, x0: sel.x0, x1: sel.x1}, cells = toGrid(d);
			var inside = cells.filter(function (q) { return q.y >= S.y0 && q.y + q.rs - 1 <= S.y1 && q.x >= S.x0 && q.x + q.cs - 1 <= S.x1; }).sort(function (a, b) { return a.y - b.y || a.x - b.x; });
			if (inside.length === 1) return note("Select more than one cell to merge.");
			var rects = [], lost = 0, i;
			if (how === "h") for (i = S.y0; i <= S.y1; i++) rects.push([i, S.x0, 1, S.x1 - S.x0 + 1]);
			else if (how === "v") for (i = S.x0; i <= S.x1; i++) rects.push([S.y0, i, S.y1 - S.y0 + 1, 1]);
			else rects.push([S.y0, S.x0, S.y1 - S.y0 + 1, S.x1 - S.x0 + 1]);
			var full = function (q) { return q.c[3] || (q.c[4] && q.c[4].auto); };
			cells = cells.filter(function (q) { return inside.indexOf(q) < 0; });
			rects.forEach(function (r) {
				var mine = inside.filter(function (q) { return q.y >= r[0] && q.y < r[0] + r[2] && q.x >= r[1] && q.x < r[1] + r[3]; }), has = mine.filter(full);
				var keep = has[0] || mine.filter(function (q) { return q.c[0] !== "pd-c" || (q.c[4] && q.c[4].st); })[0] || mine[0], c = keep ? keep.c : ["pd-c", 1, 1, ""];
				if (c[0] === "pd-c") c[0] = "pd-b pd-note"; // plain squares turn into a normal block
				lost += Math.max(0, has.length - 1);
				cells.push({y: r[0], x: r[1], rs: r[2], cs: r[3], c: c});
			});
			fromGrid(d, cells);
			sel = null; active = null; o.changed(); o.rerender();
			var tb = tbodyById(S.id); active = cellAtXY(grid(tb), S.y0, S.x0); setSel(tb, S.y0, S.x0, S.y1, S.x1);
			if (lost) note("Only the first cell's content is kept when cells merge. Ctrl+Z brings the rest back.");
		}
		function merge() {
			if (o.grid) return gridMerge();
			if (editTd) endEdit(true);
			if (sel && sel.head) setSel(tbodyById(sel.id), sel.y0, sel.x0, sel.y1, sel.x1);
			var cells = selCells(); if (cells.length < 2) return;
			var top = cells.filter(function (c) { return c.y === sel.y0 && c.x === sel.x0; })[0];
			if (!top) return;
			var keep = cellAt(top.i, top.j);
			keep[1] = sel.x1 - sel.x0 + 1; keep[2] = sel.y1 - sel.y0 + 1;
			cells.filter(function (c) { return c !== top; }).sort(function (a, b) { return b.i - a.i || b.j - a.j; })
				.forEach(function (c) { data().rows[c.i].c.splice(c.j, 1); });
			active = null; o.changed(); o.rerender();
		}
		function unmerge() {
			if (editTd) endEdit(true);
			if (!sel) return;
			var keepSel = o.grid && {id: sel.id, y0: sel.y0, y1: sel.y1, x0: sel.x0, x1: sel.x1};
			var tb = tbodyById(sel.id), g = grid(tb);
			selCells().filter(function (c) { return c.cs > 1 || c.rs > 1; }).sort(function (a, b) { return b.i - a.i || b.j - a.j; }).forEach(function (c) {
				var cell = cellAt(c.i, c.j), cls = cell[0];
				cell[1] = 1; cell[2] = 1;
				for (var b = 1; b < c.cs; b++) data().rows[c.i].c.splice(c.j + b, 0, [o.grid ? "pd-c" : cls, 1, 1, ""]);
				for (var a = 1; a < c.rs; a++) {
					var tr = g.rows[c.y + a]; if (!tr) break;
					var ri = +tr.getAttribute("data-i"), at = g.cells.filter(function (q) { return q.i === ri && q.x < c.x; }).length;
					for (b = 0; b < c.cs; b++) data().rows[ri].c.splice(at + b, 0, [o.grid ? "pd-c" : cls, 1, 1, ""]);
				}
			});
			active = null; o.changed(); o.rerender();
			if (keepSel) { var tb1 = tbodyById(keepSel.id); active = cellAtXY(grid(tb1), keepSel.y0, keepSel.x0); setSel(tb1, keepSel.y0, keepSel.x0, keepSel.y1, keepSel.x1); }
		}

		// ---- rows ----
		function rowOp(op, kind) {
			if (editTd) endEdit(true);
			var rows = selRows(); if (!rows.length) return;
			if (o.grid) return gridRows(op);
			var R = data().rows;
			var added = null; // [first new row, how many]: selected afterwards, ready to type or paste in
			if (op === "del") rows.slice().reverse().forEach(function (i) { R.splice(i, 1); });
			else if (op === "dup") { added = [rows[rows.length - 1] + 1, 1]; R.splice(added[0], 0, copyOf(R[rows[rows.length - 1]])); if (o.fresh) o.fresh(R[added[0]]); }
			else if (op === "above" || op === "below") {
				var i = op === "above" ? rows[0] : rows[rows.length - 1], src = R[i], like = src;
				if (src.k !== "intro" && src.k !== "toc" && !fullRow(src)) // next to a header or a thin divider: look like the nearest real row
					for (var n = 1; n < 12 && like === src; n++) like = [R[i + n], R[i - n]].filter(function (q) { return q && fullRow(q) && q.zone === src.zone; })[0] || src;
				var blank = {k: src.k === "intro" || src.k === "toc" ? src.k : "row", h: Math.round(o.rowH ? o.rowH(like) : like.h), hSet: 1, // hSet: an empty row would be a thin divider
					c: like.c.map(function (c) { var q = [c[0], c[1], 1, ""]; if (c[4] && c[4].st) q[4] = {st: copyOf(c[4].st)}; return q; })};
				if (src.zone) blank.zone = src.zone;
				added = [op === "above" ? i : i + 1, 1];
				R.splice(added[0], 0, blank);
			} else if (op === "kind") rows.forEach(function (i) {
				var r = R[i];
				if (!r.zone && (r.k === "intro" || r.k === "toc")) r.zone = r.k;
				r.k = kind;
				if (kind === "intro" || kind === "toc") delete r.zone;
			});
			var from = op === "del" ? rows[0] - 1 : rows[0];
			redraw(from, from + (op === "above" ? 1 : 0));
			if (added) selectRows(added[0], added[1]);
		}
		function gridRows(op) {
			var d = data(), a = sel.y0, b = sel.y1, id = sel.id, many = sel.head || selCells().length > 1 ? b - a + 1 : 1; // like Sheets: 5 rows picked = 5 new rows
			if (op === "del") { if (b - a + 1 >= d.rows.length) return note("A window needs at least one row."); slice(d, "y", a, a - b - 1); }
			else if (op === "above") slice(d, "y", a, many, d.rows[a].h);
			else if (op === "below") slice(d, "y", b + 1, many, d.rows[b].h);
			else if (op === "dup") {
				var src = d.rows[b].c.map(copyOf), at = toGrid(d).filter(function (q) { return q.y === b; });
				var past = toGrid(d).filter(function (q) { return q.y + q.rs > b + 1; }); // cells that run on below simply get one row taller
				slice(d, "y", b + 1, 1, d.rows[b].h);
				var now = toGrid(d).filter(function (q) { return q.y === b + 1; });
				at.forEach(function (q, n) {
					if (past.some(function (p) { return p.c === q.c; })) return;
					now.filter(function (t) { return t.x >= q.x && t.x < q.x + q.cs; }).forEach(function (t, m) { t.c[0] = src[n][0]; t.c[3] = m ? "" : src[n][3]; if (src[n][4]) t.c[4] = copyOf(src[n][4]); });
				});
			} else return;
			afterSlice(id, op === "above" ? a : op === "del" ? Math.min(a, d.rows.length - 1) : b + 1, sel.x0);
		}
		function gridCols(op) {
			if (editTd) endEdit(true);
			if (!sel) return note("Click a cell first.");
			var d = data(), a = sel.x0, b = sel.x1, id = sel.id, many = sel.head || selCells().length > 1 ? b - a + 1 : 1;
			if (op === "del") { if (b - a + 1 >= d.cols.length) return note("A window needs at least one column."); slice(d, "x", a, a - b - 1); }
			else if (d.cols.length + many > 200) return note("200 columns is the most a window can have.");
			else slice(d, "x", op === "left" ? a : b + 1, many, d.cols[a]);
			afterSlice(id, sel.y0, op === "right" ? b + 1 : Math.min(a, d.cols.length - 1));
		}
		function afterSlice(id, y, x) {
			sel = null; active = null; o.changed(); o.rerender();
			var tb = tbodyById(id); if (!tb) return;
			active = cellAtXY(grid(tb), y, x); if (active) setSel(tb, active.y, active.x, active.y + active.rs - 1, active.x + active.cs - 1);
		}
		// a full re-draw (rows came or went) without the page jumping: row "was", now numbered "is", stays where it was on screen
		function redraw(was, is) {
			var top = function (i) { var tr = document.querySelector(o.scope + " tr[data-i='" + i + "']"), b = tr && tr.getBoundingClientRect(); return b && b.height ? b.top : null; };
			var y = top(was), keep = function () { var now = top(is); if (y != null && now != null && Math.abs(now - y) > 1) window.scrollBy(0, now - y); draw(); };
			sel = null; active = null; o.changed(); o.rerender(); keep(); setTimeout(keep, 30);
		}
		function copyOf(x) { return JSON.parse(JSON.stringify(x)); }
		function fullRow(r) { return r.k === "row" && r.c.length >= 8 && r.c.some(function (c) { return c[3].replace(/<[^>]+>|&nbsp;|\s/g, ""); }); }
		function selectRows(i, n) {
			var tr = document.querySelector(o.scope + " tr[data-i='" + i + "']"); if (!tr) return;
			var tb = tr.closest("tbody"), g = grid(tb), y = g.rows.indexOf(tr);
			active = cellAtXY(g, y, 0);
			setSel(tb, y, 0, Math.min(g.rows.length, y + n) - 1, data().cols.length - 1);
		}
		// every selected row in a type's colors (type "" = the one written in the row)
		function rowColors(type) {
			if (!o.rowColors) return;
			if (editTd) endEdit(true);
			var rows = selRows(); if (!rows.length) return note("Click a row first.");
			var done = o.rowColors(rows, type);
			if (!done.length) return note(type ? "Only move rows can take a type's colors." : "That row has no type written in it: pick one of the types instead.");
			o.changed(); o.rerender(done);
		}
		function typeChips() {
			return (o.rowTypes ? o.rowTypes() : []).map(function (t) {
				return "<i class='rse-rt' data-rowtype='" + t[0] + "' title='" + t[0] + " row colors' style='background:linear-gradient(90deg," + t[1] + " 55%," + t[2] + " 55%)'>" + t[0] + "</i>";
			}).join("");
		}

		// ---- clipboard ----
		function copy(cut) {
			var cells = selCells(); if (!cells.length) return;
			clip = cells.map(function (c) { return {dy: c.y - sel.y0, dx: c.x - sel.x0, cell: JSON.parse(JSON.stringify(cellAt(c.i, c.j)))}; });
			var text = [];
			cells.forEach(function (c) { (text[c.y - sel.y0] = text[c.y - sel.y0] || [])[c.x - sel.x0] = c.td.innerText.replace(/\s+/g, " ").trim(); });
			clip.text = text.map(function (r) { return (r || []).join("\t"); }).join("\n");
			// whole rows copied: they paste as whole rows, wherever in the target row you are
			if (o.grid) { clip.h = sel.y1 - sel.y0 + 1; clip.w = sel.x1 - sel.x0 + 1; }
			else if (sel.x0 === 0 && sel.x1 >= data().cols.length - 1) clip.rows = selRows().map(function (i) { return copyOf(data().rows[i]); });
			toClipboard(clip.text);
			note(clip.rows ? (clip.rows.length > 1 ? clip.rows.length + " rows" : "Row") + " copied. Ctrl+V pastes over the row you pick; right-click or ＋ Row pastes as a new row." : "Copied");
			if (cut) { cells.forEach(function (c) { cellAt(c.i, c.j)[3] = ""; }); o.changed(); o.rerender(rowsOf(cells)); }
		}
		// the system clipboard, for pasting elsewhere and to know later if something else was copied since. clip.sys = it got there
		function toClipboard(text) {
			var mine = clip, put = function (e) { e.preventDefault(); e.stopImmediatePropagation(); e.clipboardData.setData("text/plain", text); mine.sys = true; };
			document.addEventListener("copy", put, true);
			try { document.execCommand("copy"); } catch (e) {}
			document.removeEventListener("copy", put, true);
			if (!mine.sys) try { navigator.clipboard.writeText(text).then(function () { mine.sys = true; }, function () {}); } catch (e2) {}
		}
		function isMine(text) {
			var flat = function (t) { return t.replace(/\s+/g, " ").trim(); }; // Windows changes the line breaks
			return clip && (text == null || !clip.sys || flat(text) === flat(clip.text));
		}
		// from a button: read the clipboard, but never wait on a browser that blocks it or asks
		function pasteFromButton(where) {
			var used = false, go = function (t) { if (used) return; used = true; if (where) pasteRows(where); else paste(t); };
			if (where || !navigator.clipboard || !navigator.clipboard.readText) return go(null);
			navigator.clipboard.readText().then(go, function () { go(null); });
			if (clip) setTimeout(function () { go(null); }, 400);
		}
		// copied rows as new rows above / below the selected one
		function pasteRows(where) {
			if (editTd) endEdit(true);
			if (!clip || !clip.rows) return note("Copy a whole row first: click its row number, then Ctrl+C.");
			var rows = selRows(), R = data().rows; if (!rows.length) return note("Click the row to paste next to.");
			var at = where === "above" ? rows[0] : rows[rows.length - 1] + 1, next = R[where === "above" ? rows[0] : rows[rows.length - 1]];
			var add = clip.rows.map(function (r) { var q = copyOf(r); delete q.zone; if (next.zone) q.zone = next.zone; return q; });
			Array.prototype.splice.apply(R, [at, 0].concat(add));
			if (o.fresh) add.forEach(o.fresh);
			redraw(rows[0], rows[0] + (where === "above" ? add.length : 0)); selectRows(at, add.length);
		}
		// o.grid: a copied group goes down as it was, merges and all (the sheet grows if it runs past the bottom)
		function pasteGroup() {
			var d = data(), Y = sel.y0, X = sel.x0, id = sel.id, w = clip.w, h = clip.h;
			if (X + w > d.cols.length) return note("Not enough room to the right: this group is " + w + " squares wide.");
			while (d.rows.length < Y + h) d.rows.push({k: "row", h: d.rows[d.rows.length - 1].h, c: []});
			var cells = toGrid(d), hit = function (q) { return q.y < Y + h && q.y + q.rs > Y && q.x < X + w && q.x + q.cs > X; };
			// blocks in the way: ones holding something have to be moved or unmerged first unless the group covers them whole
			var cut = cells.filter(function (q) { return hit(q) && (q.y < Y || q.x < X || q.y + q.rs > Y + h || q.x + q.cs > X + w); });
			if (cut.some(function (q) { return q.c[3]; })) { tidy(d); return note("A block is in the way: unmerge it or move its edge first."); }
			cells = cells.filter(function (q) { return !hit(q); });
			clip.forEach(function (p) { cells.push({y: Y + p.dy, x: X + p.dx, cs: p.cell[1] || 1, rs: p.cell[2] || 1, c: copyOf(p.cell)}); });
			fromGrid(d, cells);
			sel = null; active = null; o.changed({pasted: true}); o.rerender();
			var tb = tbodyById(id); active = cellAtXY(grid(tb), Y, X); setSel(tb, Y, X, Y + h - 1, X + w - 1);
		}
		function paste(text) {
			if (!sel) return note("Click the cell or row to paste into first.");
			var tb = tbodyById(sel.id), g = grid(tb), touched = [];
			if (clip && clip.rows && isMine(text)) {
				var R = data().rows, first = selRows()[0], over = [];
				clip.rows.forEach(function (r, n) { over.push(first + n); });
				// a header or a merged row isn't overwritten: the copied rows go in under it
				if (over.some(function (i, n) { return !R[i] || R[i].k !== clip.rows[n].k || R[i].c.length !== clip.rows[n].c.length; })) return pasteRows("below");
				over.forEach(function (i, n) {
					var q = copyOf(clip.rows[n]); R[i].c = q.c; R[i].h = q.h;
					if (q.hSet) R[i].hSet = q.hSet; else delete R[i].hSet;
					if (o.fresh) o.fresh(R[i]);
				});
				o.changed({pasted: true}); o.rerender(over); return;
			}
			// one block onto another block: only what it holds (that block keeps its size)
			var one = selCells(), into = clip && clip.length === 1 && one.length === 1 && one[0].rs * one[0].cs > 1;
			if (o.grid && clip && !into && (clip.w > 1 || clip.h > 1) && isMine(text)) return pasteGroup();
			if (isMine(text)) {
				clip.forEach(function (p) {
					var t = cellAtXY(g, sel.y0 + p.dy, sel.x0 + p.dx); if (!t) return;
					var c = cellAt(t.i, t.j); c[0] = p.cell[0]; c[3] = p.cell[3]; touched.push(t);
					if (p.cell[4]) c[4] = JSON.parse(JSON.stringify(p.cell[4])); else c.length = Math.min(c.length, 4);
				});
			} else if (text != null) {
				text.replace(/\r/g, "").split("\n").forEach(function (line, dy) {
					line.split("\t").forEach(function (v, dx) {
						var t = cellAtXY(g, sel.y0 + dy, sel.x0 + dx); if (t) { cellAt(t.i, t.j)[3] = v.replace(/&/g, "&amp;").replace(/</g, "&lt;"); touched.push(t); }
					});
				});
			}
			if (!touched.length) return;
			o.changed({pasted: true}); o.rerender(rowsOf(touched));
		}

		// ---- the toolbar (like Google Sheets) ----
		function svg(body) { return "<svg viewBox='0 0 24 24' width='19' height='19'>" + body + "</svg>"; }
		function fillIc(d) { return svg("<path fill='currentColor' d='" + d + "'/>"); }
		var IC = {
			undo: fillIc("M12.5 8c-2.65 0-5.05.99-6.9 2.6L2 7v9h9l-3.62-3.62c1.39-1.16 3.16-1.88 5.12-1.88 3.54 0 6.55 2.31 7.6 5.5l2.37-.78C21.08 11.03 17.15 8 12.5 8z"),
			redo: fillIc("M18.4 10.6C16.55 8.99 14.15 8 11.5 8c-4.65 0-8.58 3.03-9.96 7.22L3.9 16c1.05-3.19 4.05-5.5 7.6-5.5 1.95 0 3.73.72 5.12 1.88L13 16h9V7l-3.6 3.6z"),
			paint: fillIc("M18 4V3c0-.55-.45-1-1-1H5c-.55 0-1 .45-1 1v4c0 .55.45 1 1 1h12c.55 0 1-.45 1-1V6h1v4H9v11c0 .55.45 1 1 1h2c.55 0 1-.45 1-1v-9h8V4h-3z"),
			clear: fillIc("M3.27 5L2 6.27l6.97 6.97L6.5 19h3l1.57-3.66L16.73 21 18 19.73 3.55 5.27 3.27 5zM6 5v.18L8.82 8h2.4l-.72 1.68 2.1 2.1L14.21 8H20V5H6z"),
			bucket: fillIc("M16.56 8.94L7.62 0 6.21 1.41l2.38 2.38-5.15 5.15c-.59.59-.59 1.54 0 2.12l5.5 5.5c.29.29.68.44 1.06.44s.77-.15 1.06-.44l5.5-5.5c.59-.58.59-1.53 0-2.12zM5.21 10L10 5.21 14.79 10H5.21zM19 11.5s-2 2.17-2 3.5c0 1.1.9 2 2 2s2-.9 2-2c0-1.33-2-3.5-2-3.5z"),
			merge: svg("<path fill='none' stroke='currentColor' stroke-width='2' d='M10 4H4v4.5M4 15.5V20h6M14 4h6v4.5M20 15.5V20h-6M1.5 12H9M6.3 9.2L9.1 12l-2.8 2.8M22.5 12H15M17.7 9.2L14.9 12l2.8 2.8'/>"),
			left: fillIc("M15 15H3v2h12v-2zm0-8H3v2h12V7zM3 13h18v-2H3v2zm0 8h18v-2H3v2zM3 3v2h18V3H3z"),
			center: fillIc("M7 15v2h10v-2H7zm-4 6h18v-2H3v2zm0-8h18v-2H3v2zm4-6v2h10V7H7zM3 3v2h18V3H3z"),
			right: fillIc("M3 21h18v-2H3v2zm6-4h12v-2H9v2zm-6-4h18v-2H3v2zm6-4h12V7H9v2zM3 3v2h18V3H3z"),
			top: fillIc("M8 11h3v10h2V11h3l-4-4-4 4zM4 3v2h16V3H4z"),
			middle: fillIc("M8 19h3v4h2v-4h3l-4-4-4 4zm8-14h-3V1h-2v4H8l4 4 4-4zM4 11v2h16v-2H4z"),
			bottom: fillIc("M16 13h-3V3h-2v10H8l4 4 4-4zM4 19v2h16v-2H4z"),
			wrap: fillIc("M4 19h6v-2H4v2zM20 5H4v2h16V5zm-3 6H4v2h13.25c1.1 0 2 .9 2 2s-.9 2-2 2H15v-2l-3 3 3 3v-2h2c2.21 0 4-1.79 4-4s-1.79-4-4-4z")
		};
		// a window of four panes: the lines a border choice draws are solid, the rest faint dots
		function bdIc(on) {
			var L = {l: "M4 3v18", r: "M20 3v18", t: "M3 4h18", b: "M3 20h18", v: "M12 3v18", h: "M3 12h18"};
			return svg(Object.keys(L).map(function (k) { return on.indexOf(k) < 0 ? "<path stroke='currentColor' opacity='.45' stroke-width='2' stroke-dasharray='2 2' fill='none' d='" + L[k] + "'/>" : ""; }).join("") +
				on.split("").map(function (k) { return "<path stroke='currentColor' stroke-width='2' fill='none' d='" + L[k] + "'/>"; }).join(""));
		}
		function btn(act, label, tip, v) { return "<button type='button' class='rse-b' data-a='" + act + "'" + (v != null ? " data-v='" + v + "'" : "") + " title='" + tip + "'>" + label + "</button>"; }
		function pop(id, label, tip, body, wide) {
			return "<span class='rse-pop'><button type='button' class='rse-b rse-dd' data-pop='" + id + "' title='" + tip + "'>" + label + "<small>▾</small></button>" +
				"<div class='rse-popbox" + (wide ? " rse-wide" : "") + "' data-box='" + id + "'>" + body + "</div></span>";
		}
		function colorBtn(act, label, tip) {
			return "<span class='rse-pop'><button type='button' class='rse-b rse-color' data-pop='" + act + "' title='" + tip + "'>" + label + "<i class='rse-cbar' data-bar='" + act + "'></i></button>" +
				"<div class='rse-popbox rse-wide' data-box='" + act + "'><div class='rse-poprow'><input type='color' data-pick='" + act + "'> <span>Custom</span>" +
				"<button type='button' class='rse-b' data-a='" + act + "-reset' title='Back to the sheet&#39;s own color'>Reset</button></div>" + swatchHtml("data-sw", act) + "</div></span>";
		}
		var sep = "<i class='rse-sep'></i>";
		function buildBar() {
			bar = document.createElement("div");
			bar.id = "rse-bar";
			bar.innerHTML =
				btn("undo", IC.undo, "Undo (Ctrl+Z)") + btn("redo", IC.redo, "Redo (Ctrl+Y)") + btn("paint", IC.paint, "Paint format: copy this cell's format, then click where it goes") + btn("clear", IC.clear, "Clear formatting") + sep +
				"<select data-in='ff' title='Font'>" + FONTS.map(function (f) { return "<option style='font-family:" + f + "'>" + f + "</option>"; }).join("") + "</select>" + sep +
				btn("fs-", "−", "Smaller") + "<input data-in='fs' title='Font size (pt)'>" + btn("fs+", "+", "Bigger") + sep +
				btn("b", "<b>B</b>", "Bold (Ctrl+B)") + btn("i", "<i>I</i>", "Italic (Ctrl+I)") + btn("s", "<s>S</s>", "Strikethrough") + btn("u", "<u>U</u>", "Underline (Ctrl+U)") +
				colorBtn("color", "A", "Text color") + sep + colorBtn("bg", IC.bucket, "Fill color") +
				pop("bd", bdIc("lrtbvh"), "Borders", "<div class='rse-bdgrid'>" +
					btn("bd", bdIc("lrtbvh"), "All borders", "all") + btn("bd", bdIc("vh"), "Inner borders", "inner") + btn("bd", bdIc("h"), "Horizontal (inner) borders", "horizontal") + btn("bd", bdIc("v"), "Vertical (inner) borders", "vertical") + btn("bd", bdIc("lrtb"), "Outer borders", "outer") +
					btn("bd", bdIc("l"), "Left border", "l") + btn("bd", bdIc("t"), "Top border", "t") + btn("bd", bdIc("r"), "Right border", "r") + btn("bd", bdIc("b"), "Bottom border", "b") + btn("bd", bdIc(""), "Clear borders (none)", "none") + "</div>" +
					"<div class='rse-poprow'>Color <input type='color' data-bdcolor value='#000000'> " + btn("bd", "Sheet's own", "Back to the sheet's borders", "reset") + "</div>" +
					"<div class='rse-poprow'>Style <select data-bdstyle>" + [["1px solid #", "Thin solid"], ["2px solid #", "Medium solid"], ["3px solid #", "Thick solid"], ["4px solid #", "Extra thick solid"],
						["1px dotted #", "Dotted, fine"], ["2px dotted #", "Dotted"], ["3px dotted #", "Dotted, wide"], ["1px dashed #", "Dashed, fine"], ["2px dashed #", "Dashed"], ["3px dashed #", "Dashed, wide"],
						["3px double #", "Double"], ["5px double #", "Double, wide"]].map(function (o2, k) { return "<option value='" + o2[0] + "'" + (k === 2 ? " selected" : "") + ">" + o2[1] + "</option>"; }).join("") +
					"</select><span class='rse-bdprev'></span></div>", true) +
				"<span class='rse-split'>" + btn("mergetoggle", IC.merge, "Merge cells (on a merged cell: unmerge)") + pop("mg", "", "More ways to merge", btn("merge", "Merge all", "Merge the selected cells") + (o.grid ? btn("mergeh", "Merge horizontally", "Each row of the selection becomes one cell") + btn("mergev", "Merge vertically", "Each column of the selection becomes one cell") : "") + btn("unmerge", "Unmerge", "Split merged cells")) + "</span>" + sep +
				pop("al", IC.left, "Horizontal align", btn("al", IC.left + " Left", "Align left", "left") + btn("al", IC.center + " Center", "Align center", "center") + btn("al", IC.right + " Right", "Align right", "right")) +
				pop("va", IC.middle, "Vertical align", btn("va", IC.top + " Top", "Top", "top") + btn("va", IC.middle + " Middle", "Middle", "middle") + btn("va", IC.bottom + " Bottom", "Bottom", "bottom")) +
				pop("wr", IC.wrap, "Text wrapping", btn("wrap", "Overflow", "Text spills into the next cells", "overflow") + btn("wrap", "Wrap", "Wrap onto new lines", "wrap") + btn("wrap", "Clip", "Cut off at the edge", "clip") + btn("wrap", "Sheet's own", "Back to the sheet's setting", "")) + sep +
				pop("ins", "＋ Row", "Insert rows", btn("above", "Insert row above", "Insert a row above") + btn("below", "Insert row below", "Insert a row below") + btn("dup", "Duplicate row", "Copy the row below it") +
					btn("prow", "Paste copied row above", "Put the copied row(s) in as new rows above", "above") + btn("prow", "Paste copied row below", "Put the copied row(s) in as new rows below", "below")) +
				(o.rowColors ? pop("rt", "🎨 Row colors", "Give the whole row a type's colors", "<div class='rse-poprow'>" + btn("rowtype", "Match the row's own type", "Uses the type written in the row", "") + "</div><div class='rse-rts'>" + typeChips() + "</div>", true) : "") +
				btn("del", "🗑 Row", "Delete the selected row(s) (Undo brings them back)") +
				(o.grid ? pop("cols", "＋ Column", "Insert columns", btn("col", "Insert column left", "", "left") + btn("col", "Insert column right", "", "right")) + btn("col", "🗑 Column", "Delete the selected column(s) (Undo brings them back)", "del") : "") +
				(o.tools ? o.tools(btn, pop) : "") +
				"<select data-in='kind'" + (o.kinds ? "" : " style='display:none'") + " title='Row type: how this row behaves on the page'>" + (o.kinds || []).map(function (k) { return "<option value='" + k[0] + "'>" + k[1] + "</option>"; }).join("") + "</select>" +
				pop("sz", "↔ Size", "Row height / column width", "<div class='rse-poprow'>Row height <input type='number' data-in='h' min='8'> px</div><div class='rse-poprow'>Column width <input type='number' data-in='w' min='8'> px</div>" +
					(o.extraSize ? o.extraSize() : "")) +
				"<span class='rse-info'></span>";
			document.body.appendChild(bar);
			bar.addEventListener("mousedown", function (e) { if (e.target.closest("button, i[data-sw]")) e.preventDefault(); });
			bar.addEventListener("click", function (e) {
				var sw = e.target.closest("i[data-sw]");
				var rt = e.target.closest("[data-rowtype]");
				if (rt) { closePops(); rowColors(rt.getAttribute("data-rowtype")); return; }
				if (sw) { var act0 = sw.closest(".rse-sw").getAttribute("data-act"), c0 = sw.getAttribute("data-sw"); bar.querySelector("[data-pick='" + act0 + "']").value = c0; applyColor(act0, c0); closePops(); return; }
				var pp = e.target.closest("[data-pop]");
				if (pp) { var box = bar.querySelector("[data-box='" + pp.getAttribute("data-pop") + "']"), was = box.classList.contains("on"); closePops(); if (!was) box.classList.add("on"); return; }
				var b = e.target.closest("[data-a]"); if (!b) return;
				var a = b.getAttribute("data-a"), v = b.getAttribute("data-v");
				if (b.closest(".rse-popbox") && !/reset/.test(a)) closePops();
				if (a === "undo") { if (editTd) endEdit(true); o.undo(); } else if (a === "redo") { if (editTd) endEdit(true); o.redo(); }
				else if (/^[bius]$/.test(a)) fmt(a);
				else if (a === "fs-" || a === "fs+") {
					var cur = parseFloat(bar.querySelector("[data-in=fs]").value) || 10;
					if (editTd && savedRange && !savedRange.collapsed) cur = selPt() || cur; // highlighted text: step from its own size
					var nx = a === "fs+" ? Math.round(cur) + 1 : Math.max(4, Math.round(cur) - 1); // steps of 1, like Sheets
					bar.querySelector("[data-in=fs]").value = nx; fmt("fs", nx);
				}
				else if (a === "al" || a === "va") setCells(function (st) { st[a] = v; });
				else if (a === "wrap") setCells(function (st) { if (v) st.wrap = v; else delete st.wrap; });
				else if (a === "clear") setCells(function (st, c) { delete ext(cellAt(c.i, c.j)).st; });
				else if (a === "mergetoggle") { var mc = selCells(); if (mc.length === 1 && !(sel && sel.head)) { if (mc[0].cs * mc[0].rs > 1) unmerge(); else note("Select more than one cell to merge."); } else merge(); }
				else if (a === "merge") merge(); else if (a === "mergeh" || a === "mergev") gridMerge(a.slice(-1)); else if (a === "unmerge") unmerge();
				else if (a === "above" || a === "below" || a === "dup" || a === "del") rowOp(a);
				else if (a === "prow") pasteFromButton(v);
				else if (a === "rowtype") rowColors("");
				else if (a === "paint") { var cs = selCells(); if (cs.length) { var src = cellAt(cs[0].i, cs[0].j); painter = {cls: src[0], st: JSON.parse(JSON.stringify((src[4] || {}).st || {}))}; document.body.classList.add("rse-painting"); } }
				else if (a === "bd") borders(v, bar.querySelector("[data-bdcolor]").value, bar.querySelector("[data-bdstyle]").value);
				else if (a === "color-reset") { setCells(function (st) { delete st.color; }); closePops(); }
				else if (a === "col") gridCols(v);
				else if (o.onTool && o.onTool(a, v)) return;
				else if (a === "bg-reset") { setCells(function (st) { delete st.bg; }); closePops(); }
			});
			bar.addEventListener("change", function (e) {
				var k = e.target.getAttribute("data-in"), pick = e.target.getAttribute("data-pick");
				if (pick) { applyColor(pick, e.target.value); return; }
				if (k === "ff") fmt("ff", e.target.value);
				else if (k === "fs") { var n = parseFloat(e.target.value); if (n) fmt("fs", n); }
				else if (k === "kind") rowOp("kind", e.target.value);
				else if (k === "h" || k === "w") setSize(k, e.target.value);
				else if (o.onInput) o.onInput(k, e.target.value);
			});
			bar.addEventListener("keydown", function (e) { if (e.key === "Enter" && e.target.matches("input[data-in]")) e.target.dispatchEvent(new Event("change", {bubbles: true})); });
		}
		function setSize(kind, v) {
			v = Math.max(8, Math.round(+v || 0)); if (!sel) return;
			if (kind === "h") { var rows = selRows(); rows.forEach(function (i) { data().rows[i].h = v; data().rows[i].hSet = 1; }); o.changed(); o.rerender(rows); }
			else { for (var x = sel.x0; x <= sel.x1; x++) data().cols[x] = v; o.changed(); o.rerender(); }
		}
		function applyColor(act, c) { if (act === "color") fmt("color", c); else setCells(function (st) { st.bg = c; }); }
		function closePops() { if (bar) bar.querySelectorAll(".rse-popbox.on").forEach(function (b) { b.classList.remove("on"); }); }
		function updateBar() {
			if (!bar) return;
			var cells = selCells(), info = bar.querySelector(".rse-info");
			bar.querySelector("[data-a=mergetoggle]").classList.toggle("on", cells.length === 1 && cells[0].cs * cells[0].rs > 1);
			if (sel && sel.head) {
				var hy = sel.head.axis === "y", n0 = hy ? sel.y0 : sel.x0, n1 = hy ? sel.y1 : sel.x1, name = function (n) { return hy ? n + 1 : colName(n); }, px = 0;
				for (var q = n0; q <= n1; q++) px += hy ? data().rows[q].h : data().cols[q];
				info.textContent = (hy ? "Row" : "Column") + (n1 > n0 ? "s " + name(n0) + "–" + name(n1) : " " + name(n0)) + " · " + Math.round(px) + "px " + (hy ? "tall" : "wide");
				return;
			}
			if (!cells.length) { info.textContent = "Click a cell to start"; return; }
			var c = active && cells.indexOf(active) >= 0 ? active : cells[0], r = data().rows[c.i], st = (cellAt(c.i, c.j)[4] || {}).st || {};
			var cs = getComputedStyle(c.td.querySelector(".mg-in span, :scope > span:not(.mg-caret)") || c.td);
			var rows = selRows(); // the same row numbers as the numbers down the left
			info.textContent = colName(sel.x0) + (rows[0] + 1) + (cells.length > 1 ? ":" + colName(sel.x1) + (rows[rows.length - 1] + 1) : "") + (o.kinds ? " · " + (KIND_NAMES[r.k] || r.k) : "") + (o.info ? o.info(cellAt(c.i, c.j)) : "");
			bar.querySelector("[data-in=ff]").value = st.ff || cs.fontFamily.split(",")[0].replace(/['"]/g, "").trim() || "Comfortaa";
			bar.querySelector("[data-in=fs]").value = st.fs || Math.round(parseFloat(cs.fontSize) * 0.75);
			bar.querySelector("[data-in=kind]").value = r.k;
			bar.querySelector("[data-in=h]").value = Math.round(o.rowH ? o.rowH(r) : r.h);
			bar.querySelector("[data-in=w]").value = data().cols[sel.x0] || "";
			var lk = looks(c);
			["b", "i", "u", "s"].forEach(function (k) { bar.querySelector("[data-a=" + k + "]").classList.toggle("on", lk[k]); });
			bar.querySelector("[data-bar=color]").style.background = st.color || cs.color;
			bar.querySelector("[data-bar=bg]").style.background = st.bg || getComputedStyle(c.td).backgroundColor;
		}
		var KIND_NAMES = {};
		(o.kinds || []).forEach(function (k) { KIND_NAMES[k[0]] = k[1]; });

		// ---- right-click menu ----
		function openMenu(x, y) {
			closeMenu();
			menu = document.createElement("div");
			menu.id = "rse-menu";
			var item = function (a, label, v) { return "<div class='rse-mi' data-m='" + a + "'" + (v ? " data-v='" + v + "'" : "") + ">" + label + "</div>"; };
			menu.innerHTML = item("copy", "Copy <small>Ctrl+C</small>") + item("cut", "Cut <small>Ctrl+X</small>") + item("paste", "Paste <small>Ctrl+V</small>") +
				(clip && clip.rows ? item("prow", "Paste as new row above", "above") + item("prow", "Paste as new row below", "below") : "") + "<hr>" +
				item("above", "Insert row above") + item("below", "Insert row below") + item("dup", "Duplicate row") + item("del", "Delete row(s)") + "<hr>" +
				(o.grid ? item("col", "Insert column left", "left") + item("col", "Insert column right", "right") + item("col", "Delete column(s)", "del") + "<hr>" : "") +
				(o.rowColors ? item("rowtype", "Row colors: match its type") + "<div class='rse-rts'>" + typeChips() + "</div><hr>" : "") +
				item("merge", "Merge cells") + (o.grid ? item("mergeh", "Merge horizontally") + item("mergev", "Merge vertically") : "") + item("unmerge", "Unmerge cells") + item("clear", "Clear formatting") + item("empty", "Clear contents <small>Del</small>") + (o.kinds ? "<hr><div class='rse-mh'>Row type</div>" : "") + (o.kinds || []).map(function (k) { return item("kind", k[1], k[0]); }).join("") +
				"<hr>" + item("height", "Set row height…") + item("width", "Set column width…");
			document.body.appendChild(menu);
			// left of the pointer: a browser's own right-click menu opens to the right, so it can't cover this one
			var mw = menu.offsetWidth;
			menu.style.left = (Math.max(4, x - mw - 6 >= 4 ? x - mw - 6 : Math.min(x + 6, innerWidth - mw - 8)) + scrollX) + "px";
			menu.style.top = (Math.max(4, Math.min(y, innerHeight - menu.offsetHeight - 8)) + scrollY) + "px";
			menu.addEventListener("mousedown", function (e) { e.preventDefault(); e.stopPropagation(); });
			menu.addEventListener("click", function (e) {
				var rt = e.target.closest("[data-rowtype]");
				if (rt) { closeMenu(); rowColors(rt.getAttribute("data-rowtype")); return; }
				var m = e.target.closest("[data-m]"); if (!m) return;
				var a = m.getAttribute("data-m"), v = m.getAttribute("data-v");
				closeMenu();
				if (a === "copy") copy(false); else if (a === "cut") copy(true);
				else if (a === "paste") pasteFromButton();
				else if (a === "prow") pasteFromButton(v);
				else if (a === "rowtype") rowColors("");
				else if (a === "merge") merge(); else if (a === "mergeh" || a === "mergev") gridMerge(a.slice(-1)); else if (a === "unmerge") unmerge();
				else if (a === "clear") setCells(function (st, c) { delete ext(cellAt(c.i, c.j)).st; });
				else if (a === "empty") clearContents();
				else if (a === "kind") rowOp("kind", v);
				else if (a === "col") gridCols(v);
				else if (a === "height") sizePrompt("h");
				else if (a === "width") sizePrompt("w");
				else rowOp(a);
			});
		}
		function closeMenu() { if (menu) { menu.remove(); menu = null; } }
		// row height / column width: a small box under the toolbar (the in-app browser blocks prompt())
		function sizePrompt(kind) {
			var rows = selRows(), cur = kind === "h" ? (o.rowH ? o.rowH(data().rows[rows[0]]) : data().rows[rows[0]].h) : data().cols[sel.x0];
			var box = document.createElement("div");
			box.id = "rse-size";
			box.innerHTML = (kind === "h" ? "Row height" : "Column width") + " <input type='number' min='8' value='" + Math.round(cur) + "'> px <button type='button' class='rse-b' data-ok>OK</button><button type='button' class='rse-b' data-no>Cancel</button>";
			document.body.appendChild(box);
			var inp = box.querySelector("input"); inp.focus(); inp.select();
			var done = function (ok) {
				var v = Math.max(8, Math.round(+inp.value || cur)); box.remove();
				if (!ok) return;
				if (kind === "h") rows.forEach(function (i) { data().rows[i].h = v; data().rows[i].hSet = 1; });
				else for (var x = sel.x0; x <= sel.x1; x++) data().cols[x] = v;
				o.changed(); o.rerender();
			};
			box.querySelector("[data-ok]").onclick = function () { done(true); };
			box.querySelector("[data-no]").onclick = function () { done(false); };
			inp.onkeydown = function (e) { if (e.key === "Enter") done(true); if (e.key === "Escape") done(false); e.stopPropagation(); };
		}

		// ---- mouse ----
		function cellFromEvent(e) {
			var td = e.target.closest && e.target.closest(o.scope + " td[data-j]");
			if (!td) return null;
			return grid(td.closest("tbody")).byTd.get(td) || null;
		}
		document.addEventListener("mousedown", function (e) {
			if (!api.on) return;
			if (bar && bar.contains(e.target)) return;
			if (e.target.closest && e.target.closest("#rse-size, #mg-colorpanel, .mg-bar")) return;
			if (menu && !menu.contains(e.target)) closeMenu();
			closePops();
			var eg = e.target.closest(".rse-edge"); if (eg && sel) { e.preventDefault(); dragEdge(e, eg.getAttribute("data-edge")); return; }
			var cg = e.target.closest(".rse-colgrip"), rg = e.target.closest(".rse-rowgrip");
			if (cg || rg) { e.preventDefault(); startResize(e, cg, rg); return; }
			var ch = e.target.closest(o.scope + " th[data-col]"), rh = e.target.closest(o.scope + " th.rse-rn");
			if (rh && e.button === 0 && !e.shiftKey && !o.grid) armRowDrag(e, rh);
			// the cells take no focus of their own: take it back from the sidebar or a toolbar box, or Ctrl+C / V go there
			if (ch || rh || cellFromEvent(e)) { var foc = document.activeElement; if (foc && foc !== document.body && !(editTd && editTd.td === foc)) foc.blur(); window.focus(); }
			if (ch || rh) {
				// right-click on a row number inside the selection keeps it; on another row it picks that row
				if (e.button === 2 && sel && (ch ? !o.grid || (+ch.getAttribute("data-col") >= sel.x0 && +ch.getAttribute("data-col") <= sel.x1) : selRows().indexOf(+rh.parentNode.getAttribute("data-i")) >= 0)) return;
				e.preventDefault(); if (editTd) endEdit(true);
				var tb = (ch || rh).closest("table").querySelector("tbody"), g = grid(tb);
				if (o.grid) { pickHead(e, tb, ch ? "x" : "y", ch ? +ch.getAttribute("data-col") : g.rows.indexOf(rh.parentNode)); return; }
				if (ch) { var x = +ch.getAttribute("data-col"); active = cellAtXY(g, 0, x); setSel(tb, 0, e.shiftKey && sel ? sel.x0 : x, g.rows.length - 1, x); }
				else { var y = g.rows.indexOf(rh.parentNode); active = cellAtXY(g, y, 0); setSel(tb, e.shiftKey && sel ? sel.y0 : y, 0, y, data().cols.length - 1); }
				return;
			}
			if (o.grid && e.target.closest(o.scope + " th.rse-corner")) { e.preventDefault(); if (editTd) endEdit(true); selectAll(e.target.closest("table").tBodies[0]); return; }
			if (e.target.closest(".mg-caret, .mg-caret2")) return; // the dropdown arrows still open / close
			var c = cellFromEvent(e);
			if (!c) { if (editTd) endEdit(true); return; }
			if (editTd && editTd.td === c.td) return; // clicking inside the cell you're typing in
			if (e.button === 2 && sel && selCells().indexOf(c) >= 0) return; // right-click inside the selection keeps it
			if (editTd) { var ci = c.i, cj = c.j; endEdit(true); var td2 = document.querySelector(o.scope + " tr[data-i='" + ci + "'] > td[data-j='" + cj + "']"); c = td2 && grid(td2.closest("tbody")).byTd.get(td2); if (!c) return; }
			e.preventDefault();
			var tb2 = c.td.closest("tbody");
			if (painter) {
				setSel(tb2, c.y, c.x, c.y + c.rs - 1, c.x + c.cs - 1);
				var pc = selCells(); pc.forEach(function (q) { var cc = cellAt(q.i, q.j); cc[0] = painter.cls; ext(cc).st = JSON.parse(JSON.stringify(painter.st)); });
				painter = null; document.body.classList.remove("rse-painting"); o.changed(); o.rerender(rowsOf(pc)); return;
			}
			if (e.shiftKey && sel && sel.id === tableId(tb2) && active) setSel(tb2, Math.min(active.y, c.y), Math.min(active.x, c.x), Math.max(active.y + active.rs, c.y + c.rs) - 1, Math.max(active.x + active.cs, c.x + c.cs) - 1);
			else { active = c; setSel(tb2, c.y, c.x, c.y + c.rs - 1, c.x + c.cs - 1); dragging = true; if (o.grid) scroller = autoScroll(dragTo); }
		});
		var scroller = null;
		function dragTo(e) {
			if (!api.on || !dragging || !active) return;
			if (scroller) scroller.see(e);
			var el = document.elementFromPoint(e.clientX, e.clientY), td = el && el.closest && el.closest(o.scope + " td[data-j]");
			if (!td || td.closest("tbody") !== active.td.closest("tbody")) return;
			var c = grid(td.closest("tbody")).byTd.get(td);
			if (c) setSel(td.closest("tbody"), Math.min(active.y, c.y), Math.min(active.x, c.x), Math.max(active.y + active.rs, c.y + c.rs) - 1, Math.max(active.x + active.cs, c.x + c.cs) - 1);
		}
		document.addEventListener("mousemove", dragTo);
		document.addEventListener("mouseup", function () { dragging = false; if (scroller) { scroller.stop(); scroller = null; } });
		document.addEventListener("dblclick", function (e) {
			if (!api.on) return;
			var c = cellFromEvent(e); if (!c || (editTd && editTd.td === c.td)) return;
			active = c; setSel(c.td.closest("tbody"), c.y, c.x, c.y + c.rs - 1, c.x + c.cs - 1);
			beginEdit(c);
		});
		document.addEventListener("contextmenu", function (e) {
			if (!api.on) return;
			if (menu && menu.contains(e.target)) { e.preventDefault(); return; } // no browser menu on top of this one
			var c = cellFromEvent(e) || (e.target.closest && e.target.closest(o.scope + " th.rse-rn, " + o.scope + " th[data-col]"));
			if (!c) return;
			e.preventDefault();
			openMenu(e.clientX, e.clientY);
		});

		// ---- dragging a block's edge (o.grid) ----
		// picking rows / columns by dragging across their numbers or letters; dragging ones already picked moves them
		function pickHead(e, tb, axis, at) {
			var r = headRange(axis);
			if (e.button === 0 && !e.shiftKey && r && at >= r[0] && at <= r[1]) return moveHead(e, tb, axis, at, r);
			var from = e.shiftKey && sel && sel.id === tableId(tb) ? (r ? sel.head.anchor : axis === "y" ? sel.y0 : sel.x0) : at;
			selHead(axis, tb, from, at);
			if (e.button !== 0) return;
			var go = function (ev) { sc.see(ev); selHead(axis, tb, from, markAt(headMarks(tb, axis), axis === "y" ? ev.clientY : ev.clientX)); }, sc = autoScroll(go);
			var up = function () { sc.stop(); document.removeEventListener("mousemove", go); document.removeEventListener("mouseup", up); };
			document.addEventListener("mousemove", go); document.addEventListener("mouseup", up);
		}
		function moveHead(e, tb, axis, at, r) {
			var y = axis === "y", start = y ? e.clientY : e.clientX, line = null, to = null, id = sel.id;
			var go = function (ev) {
				var p = y ? ev.clientY : ev.clientX;
				if (!line) { if (Math.abs(p - start) < 6) return; line = document.createElement("div"); line.id = "rse-edgeline"; document.body.appendChild(line); document.body.classList.add("rse-dragging"); }
				sc.see(ev);
				var m = headMarks(tb, axis), b = tb.parentNode.getBoundingClientRect(); to = 0;
				m.forEach(function (v, i) { if (Math.abs(v - p) < Math.abs(m[to] - p)) to = i; });
				line.style.cssText = y ? "left:" + (b.left + scrollX) + "px;top:" + (m[to] + scrollY - 1) + "px;height:3px;width:" + b.width + "px" : "left:" + (m[to] + scrollX - 1) + "px;top:" + (b.top + scrollY) + "px;width:3px;height:" + b.height + "px";
			}, sc = autoScroll(go);
			var up = function () {
				sc.stop(); document.removeEventListener("mousemove", go); document.removeEventListener("mouseup", up); document.body.classList.remove("rse-dragging");
				if (!line) return selHead(axis, tb, at, at); // just a click: only that one
				line.remove(); if (to >= r[0] && to <= r[1] + 1) return;
				if (!moveLines(data(), axis, r[0], r[1], to)) return note("A merged block runs across that line: unmerge it first, or drop somewhere else.");
				var n = r[1] - r[0], a = to > r[1] ? to - n - 1 : to; o.changed(); o.rerender(); selHead(axis, tbodyById(id), a, a + n);
			};
			document.addEventListener("mousemove", go); document.addEventListener("mouseup", up);
		}
		// rows / columns a..b go to line "to"; blocks that hold the whole stretch stay as they are. false = a block would be cut
		function moveLines(d, axis, a, b, to) {
			var cells = toGrid(d), span = axis === "y" ? "rs" : "cs", n = b - a + 1, lo = Math.min(a, to), hi = Math.max(b + 1, to), ok = true, plan = [];
			cells.forEach(function (q) {
				var s = q[axis], e = s + q[span];
				if (e <= lo || s >= hi || (s <= lo && e >= hi)) return;
				if (s >= a && e <= b + 1) plan.push([q, to > b ? to - b - 1 : to - a]);
				else if (to > b ? s > b && e <= to : s >= to && e <= a) plan.push([q, to > b ? -n : n]);
				else ok = false;
			});
			if (!ok) return false;
			plan.forEach(function (p) { p[0][axis] += p[1]; });
			var list = axis === "y" ? d.rows : d.cols, part = list.splice(a, n);
			Array.prototype.splice.apply(list, [to > b ? to - n : to, 0].concat(part));
			fromGrid(d, cells); return true;
		}
		function selectAll(tb) { selHead("y", tb, 0, tb.rows.length - 1); }
		// live sizes while dragging: {row or column: px}
		function showSizes(tb, axis, sizes) {
			Object.keys(sizes).forEach(function (i) { var el = axis === "y" ? tb.rows[i] : tb.parentNode.querySelector("col[data-x='" + i + "']"); if (el) el.style[axis === "y" ? "height" : "width"] = sizes[i] + "px"; });
			draw();
		}
		function writeSizes(axis, sizes) {
			Object.keys(sizes).forEach(function (i) { if (axis === "y") { data().rows[i].h = sizes[i]; data().rows[i].hSet = 1; } else data().cols[i] = sizes[i]; });
			o.changed(); o.rerender();
		}
		// the handle on a picked group: the whole group gets taller / wider together, keeping its proportions
		function stretchHead(e) {
			var axis = sel.head.axis, y = axis === "y", tb = tbodyById(sel.id), r = headRange(axis), zoom = parseFloat(tb.parentNode.style.zoom) || 1, start = y ? e.pageY : e.pageX, old = [], total = 0, sizes = {};
			for (var i = r[0]; i <= r[1]; i++) { var v = y ? data().rows[i].h : data().cols[i]; old.push(v); total += v; }
			var go = function (ev) {
				var want = Math.max(8 * old.length, Math.round(total + ((y ? ev.pageY : ev.pageX) - start) / zoom)), done = 0, acc = 0; sizes = {};
				old.forEach(function (v, n) { acc += v; var edge = Math.round(want * acc / total); sizes[r[0] + n] = Math.max(8, edge - done); done = edge; });
				showSizes(tb, axis, sizes); note(want + "px " + (y ? "tall" : "wide") + " (was " + Math.round(total) + ")");
			};
			var up = function () { document.removeEventListener("mousemove", go); document.removeEventListener("mouseup", up); if (Object.keys(sizes).length) writeSizes(axis, sizes); };
			document.addEventListener("mousemove", go); document.addEventListener("mouseup", up);
		}
		function dragEdge(e, k) {
			if (editTd) endEdit(true);
			if (sel.head) return stretchHead(e);
			var tb = tbodyById(sel.id), tab = tb.parentNode, axis = k === "l" || k === "r" ? "x" : "y", S = Object.assign({}, sel), g = grid(tb);
			var at = k === "l" ? S.x0 : k === "r" ? S.x1 + 1 : k === "t" ? S.y0 : S.y1 + 1, to = at, marks = [], b = tab.getBoundingClientRect();
			if (axis === "x") { var ths = tab.querySelectorAll("thead th[data-col]"); ths.forEach(function (th) { marks.push(th.getBoundingClientRect().left); }); marks.push(ths[ths.length - 1].getBoundingClientRect().right); }
			else { g.rows.forEach(function (tr) { marks.push(tr.getBoundingClientRect().top); }); marks.push(g.rows[g.rows.length - 1].getBoundingClientRect().bottom); }
			var base = axis === "x" ? scrollX : scrollY; marks = marks.map(function (m) { return m + base; });
			var guide = document.createElement("div"); guide.id = "rse-edgeline"; document.body.appendChild(guide);
			var show = function () {
				guide.style.cssText = axis === "x" ? "left:" + (marks[to] - 1) + "px;top:" + (b.top + scrollY) + "px;width:3px;height:" + b.height + "px" : "left:" + (b.left + scrollX) + "px;top:" + (marks[to] - 1) + "px;height:3px;width:" + b.width + "px";
			};
			var mv = function (ev) {
				var p = axis === "x" ? ev.pageX : ev.pageY, best = 0;
				marks.forEach(function (m, n) { if (Math.abs(m - p) < Math.abs(marks[best] - p)) best = n; });
				to = best; show();
			};
			var up = function () {
				document.removeEventListener("mousemove", mv); document.removeEventListener("mouseup", up); guide.remove();
				if (to === at) return;
				var got = moveEdge(data(), axis, at, to, axis === "x" ? S.y0 : S.x0, axis === "x" ? S.y1 : S.x1);
				if (got === at) return note("No room there: another block is in the way.");
				S[k === "l" ? "x0" : k === "r" ? "x1" : k === "t" ? "y0" : "y1"] = got - (k === "r" || k === "b" ? 1 : 0);
				active = null; o.changed(); o.rerender();
				var tb2 = tbodyById(S.id); active = cellAtXY(grid(tb2), S.y0, S.x0); setSel(tb2, S.y0, S.x0, S.y1, S.x1);
			};
			show(); document.addEventListener("mousemove", mv); document.addEventListener("mouseup", up);
		}

		// ---- moving rows by dragging their row number ----
		function armRowDrag(e, rh) {
			var startY = e.clientY, area = rh.closest("[id]"), moving = null, line = null, target = null;
			var mv = function (ev) {
				if (!moving) {
					if (Math.abs(ev.clientY - startY) < 6) return;
					var picked = selRows(), here = +rh.parentNode.getAttribute("data-i");
					moving = picked.indexOf(here) >= 0 ? picked : [here];
					line = document.createElement("div"); line.id = "rse-dropline"; document.body.appendChild(line);
					document.body.classList.add("rse-dragging");
				}
				var el = document.elementFromPoint(ev.clientX, ev.clientY), tr = el && el.closest && el.closest("tr[data-i]");
				if (!tr || tr.closest("[id]") !== area) { line.style.display = "none"; target = null; return; }
				var b = tr.getBoundingClientRect(), after = ev.clientY > b.top + b.height / 2;
				target = {i: +tr.getAttribute("data-i"), after: after};
				line.style.display = "block";
				line.style.left = (b.left + scrollX) + "px"; line.style.width = b.width + "px";
				line.style.top = ((after ? b.bottom : b.top) + scrollY - 2) + "px";
			};
			var up = function () {
				document.removeEventListener("mousemove", mv); document.removeEventListener("mouseup", up);
				if (line) line.remove();
				document.body.classList.remove("rse-dragging");
				if (moving && target) moveRows(moving, target.after ? target.i + 1 : target.i);
			};
			document.addEventListener("mousemove", mv); document.addEventListener("mouseup", up);
		}
		function moveRows(rows, to) {
			var R = data().rows, a = rows[0], b = rows[rows.length - 1];
			if (rows.length !== b - a + 1) return note("Pick rows that are next to each other to move them together.");
			if (to >= a && to <= b + 1) return; // dropped onto itself
			// merged cells can't be split by a move
			var spans = function (i) { return R[i].c.some(function (c) { return (c[2] || 1) > 1; }); };
			for (var i = a; i <= b; i++) if (R[i].c.some(function (c) { return i + (c[2] || 1) - 1 > b; })) return note("Unmerge the cells that run past these rows first.");
			for (var k = Math.max(0, a - 8); k < a; k++) if (R[k].c.some(function (c) { return k + (c[2] || 1) - 1 >= a; })) return note("These rows are part of a merged cell above; unmerge it first.");
			for (k = Math.max(0, to - 8); k < to; k++) if (R[k].c.some(function (c) { return k + (c[2] || 1) - 1 >= to; })) return note("Can't drop inside a merged cell.");
			var block = R.splice(a, b - a + 1);
			var at = to > b ? to - block.length : to;
			Array.prototype.splice.apply(R, [at, 0].concat(block));
			sel = null; active = null; o.changed(); o.rerender();
		}
		function note(msg) {
			var n = document.getElementById("rse-note") || document.body.appendChild(Object.assign(document.createElement("div"), {id: "rse-note"}));
			n.textContent = msg; n.style.display = "block";
			clearTimeout(note.t); note.t = setTimeout(function () { n.style.display = "none"; }, 3500);
		}

		function startResize(e, cg, rg) {
			if (o.grid) {
				var axis = cg ? "x" : "y", tb = (cg || rg).closest("table").tBodies[0], at = cg ? +cg.getAttribute("data-col") : +rg.closest("tr").getAttribute("data-i"), r = headRange(axis);
				if (editTd) endEdit(true);
				if (!r || at < r[0] || at > r[1]) { r = [at, at]; }
				var z = parseFloat(tb.parentNode.style.zoom) || 1, from = cg ? e.pageX : e.pageY, was = cg ? data().cols[at] : data().rows[at].h, size = was, one = {};
				var go = function (ev) { size = Math.max(8, Math.round(was + ((cg ? ev.pageX : ev.pageY) - from) / z)); one = {}; one[at] = size; showSizes(tb, axis, one); note(size + "px" + (r[1] > r[0] ? " for all " + (r[1] - r[0] + 1) + (cg ? " columns" : " rows") : "")); };
				var end = function () {
					document.removeEventListener("mousemove", go); document.removeEventListener("mouseup", end); if (size === was) return;
					var all = {}; for (var i = r[0]; i <= r[1]; i++) all[i] = size; writeSizes(axis, all);
				};
				document.addEventListener("mousemove", go); document.addEventListener("mouseup", end); return;
			}
			var start = cg ? e.clientX : e.clientY, zoom = parseFloat((cg || rg).closest("table").style.zoom) || 1, mv, up;
			if (cg) {
				var x = +cg.getAttribute("data-col"), w0 = data().cols[x];
				var cols = document.querySelectorAll(o.scope + " table.mg colgroup col[data-x='" + x + "']");
				mv = function (ev) { var w = Math.max(8, Math.round(w0 + (ev.clientX - start) / zoom)); cols.forEach(function (col) { col.style.width = w + "px"; }); cg.setAttribute("data-w", w); draw(); };
				up = function () { document.removeEventListener("mousemove", mv); document.removeEventListener("mouseup", up); var w = +cg.getAttribute("data-w"); if (w && w !== w0) { data().cols[x] = w; o.changed(); o.rerender(); } };
			} else {
				var tr = rg.closest("tr"), i = +tr.getAttribute("data-i"), r = data().rows[i], h0 = o.rowH ? o.rowH(r) : r.h;
				mv = function (ev) { var h = Math.max(8, Math.round(h0 + (ev.clientY - start) / zoom)); tr.style.height = h + "px"; rg.setAttribute("data-h", h); draw(); };
				up = function () { document.removeEventListener("mousemove", mv); document.removeEventListener("mouseup", up); var h = +rg.getAttribute("data-h"); if (h && h !== h0) { r.h = h; r.hSet = 1; o.changed(); o.rerender([i]); } };
			}
			document.addEventListener("mousemove", mv); document.addEventListener("mouseup", up);
		}

		// ---- keyboard ----
		function move(dy, dx, extend) {
			if (!sel) return;
			var tb = tbodyById(sel.id), g = grid(tb), from = (active && g.cells.indexOf(active) >= 0 && active) || cellAtXY(g, sel.y0, sel.x0);
			if (!from) return;
			var y = Math.max(0, Math.min(g.rows.length - 1, (dy > 0 ? from.y + from.rs - 1 : from.y) + dy));
			var x = Math.max(0, Math.min(data().cols.length - 1, (dx > 0 ? from.x + from.cs - 1 : from.x) + dx));
			var t = cellAtXY(g, y, x);
			while (t && t.tr.style.display === "none" && y > 0 && y < g.rows.length - 1) { y += dy || 1; t = cellAtXY(g, y, x); } // skip closed sections
			if (!t) return;
			if (extend && o.grid) {
				var a = from, S = {y0: sel.y0, y1: sel.y1, x0: sel.x0, x1: sel.x1}, H = g.rows.length - 1, W = data().cols.length - 1;
				for (var n = 0; n < 200; n++) { // a merged block is taken in or left out whole
					if (dy > 0) { if (S.y0 < a.y) S.y0++; else S.y1++; } if (dy < 0) { if (S.y1 > a.y + a.rs - 1) S.y1--; else S.y0--; }
					if (dx > 0) { if (S.x0 < a.x) S.x0++; else S.x1++; } if (dx < 0) { if (S.x1 > a.x + a.cs - 1) S.x1--; else S.x0--; }
					if (S.y0 < 0 || S.x0 < 0 || S.y1 > H || S.x1 > W) return;
					var o0 = [sel.y0, sel.y1, sel.x0, sel.x1].join(); setSel(tb, S.y0, S.x0, S.y1, S.x1);
					if ([sel.y0, sel.y1, sel.x0, sel.x1].join() !== o0) return;
				}
				return;
			}
			if (extend) setSel(tb, from.y, from.x, t.y, t.x);
			else { active = t; setSel(tb, t.y, t.x, t.y + t.rs - 1, t.x + t.cs - 1); }
			var b = t.td.getBoundingClientRect(); if (b.top < 90 || b.bottom > innerHeight) t.td.scrollIntoView({block: "nearest"});
		}
		document.addEventListener("keydown", function (e) {
			if (!api.on) return;
			var k = e.key, mod = e.ctrlKey || e.metaKey;
			if (e.target.closest && e.target.closest("#rse-bar input, #rse-bar select, #rse-size, .mg-search, #mg-colorpanel")) return;
			if (mod && (k.toLowerCase() === "z" || k.toLowerCase() === "y")) return; // undo / redo: the page handles it
			if (editTd) {
				if (o.key && o.key(e)) return;
				if (k === "Escape") { e.preventDefault(); endEdit(false); }
				else if (k === "Enter" && !e.shiftKey && !e.altKey) { e.preventDefault(); endEdit(true); move(1, 0); }
				else if (k === "Enter") { e.preventDefault(); document.execCommand("insertLineBreak"); }
				else if (k === "Tab") { e.preventDefault(); endEdit(true); move(0, e.shiftKey ? -1 : 1); }
				else if (mod && /^[biu]$/i.test(k)) { e.preventDefault(); fmt(k.toLowerCase()); }
				return;
			}
			if (!sel) return;
			if (mod && k.toLowerCase() === "a" && o.grid) { e.preventDefault(); selectAll(tbodyById(sel.id)); }
			else if (mod && k.toLowerCase() === "c") { e.preventDefault(); copy(false); }
			else if (mod && k.toLowerCase() === "x") { e.preventDefault(); copy(true); }
			else if (mod && k.toLowerCase() === "v") { clearTimeout(pasteT); if (clip) pasteT = setTimeout(function () { paste(null); }, 250); } // in case the browser sends no paste event
			else if (mod && /^[biu]$/i.test(k)) { e.preventDefault(); fmt(k.toLowerCase()); }
			else if (/^Arrow/.test(k)) { e.preventDefault(); move(k === "ArrowDown" ? 1 : k === "ArrowUp" ? -1 : 0, k === "ArrowRight" ? 1 : k === "ArrowLeft" ? -1 : 0, e.shiftKey); }
			else if (k === "Tab") { e.preventDefault(); move(0, e.shiftKey ? -1 : 1); }
			else if (k === "Enter" || k === "F2") { e.preventDefault(); beginEdit(active || selCells()[0]); }
			else if (k === "Delete" || k === "Backspace") { e.preventDefault(); clearContents(); }
			else if (k === "Escape") { sel = null; painter = null; document.body.classList.remove("rse-painting"); draw(); }
			else if (k.length === 1 && !mod && !e.altKey) { e.preventDefault(); beginEdit(active || selCells()[0], k); }
		});
		var pasteT = 0;
		document.addEventListener("paste", function (e) {
			clearTimeout(pasteT);
			if (!api.on || editTd || !sel) return;
			if (e.target.closest && e.target.closest("input, textarea, select")) return;
			e.preventDefault();
			paste((e.clipboardData || window.clipboardData).getData("text"));
		});
		window.addEventListener("resize", function () { if (api.on) draw(); });
		// the page got taller / shorter (sections re-fit a moment after a re-draw): the selection box follows its cell
		if (window.ResizeObserver) new ResizeObserver(function () { if (api.on && sel) setTimeout(draw, 0); }).observe(document.querySelector(o.scope) || document.body);
		window.addEventListener("scroll", function () { if (menu) closeMenu(); }, {passive: true});

		// the page sits below the toolbar, however many lines the toolbar wraps to
		function fitBar() { if (bar && api.on) document.body.style.setProperty("--rse-h", bar.offsetHeight + "px"); }
		window.addEventListener("resize", fitBar);
		api.start = function () { api.on = true; if (!bar) buildBar(); bar.style.display = "flex"; document.body.classList.add("rse-on"); fitBar(); draw(); };
		// one step back: an open menu, else the marked cells. False when there was nothing to close
		api.back = function () {
			var b = bar && bar.querySelector(".rse-popbox.on"), was = !!(b || menu); closePops(); closeMenu();
			if (was) return true;
			if (!sel && !painter) return false;
			sel = null; active = null; painter = null; document.body.classList.remove("rse-painting"); draw(); return true;
		};
		api.stop = function () { if (editTd) endEdit(true); api.on = false; sel = null; active = null; closeMenu(); if (bar) bar.style.display = "none"; document.body.classList.remove("rse-on"); draw(); };
		// after the page re-draws: forget the old table layout, keep the selection, re-place the boxes
		api.mark = function () {
			grids = null;
			if (sel && active) { var tb = tbodyById(sel.id); var g = tb && grid(tb); active = (g && cellAtXY(g, active.y, active.x)) || null; }
			if (sel && sel.head && (sel.y1 >= data().rows.length || sel.x1 >= data().cols.length)) sel = active = null;
			draw();
		};
		// for the page's own toolbar buttons: the picked cells' data, and writing to them
		api.cells = function () { if (editTd) endEdit(true); return selCells().map(function (c) { return cellAt(c.i, c.j); }); };
		api.wrote = function () { o.changed(); o.rerender(); };
		api.note = note;
		api.css = function () { return cellCss(data()); };
		api.editing = function () { return !!editTd; };
		return api;
	}
	return {create: create, swatchHtml: swatchHtml, css: cellCss, tidy: tidy, places: toGrid, LETTERS: LETTERS, colName: colName};
})();
