/* DoozDex sidebar: Alia's extension (built from doozdex-sidebar/ into
   ./doozdex-sidebar/) shown in a toggleable panel on the left. It runs in an
   iframe so its styles and the calc's styles never touch each other.
   Open/closed state and width are remembered in localStorage. */
(function () {
	var KEY_OPEN = "remixDoozdexOpen";
	var KEY_WIDTH = "remixDoozdexWidth";
	var MIN_W = 360, MAX_W = 900, DEFAULT_W = 390;
	// Phones / small touch screens get the mobile version: just the DoozDex, full screen, with a bar on top to open the
	// full website (remembered). Desktop never changes (it needs a touch-only screen that is small).
	var KEY_DESKTOP = "remixForceDesktop";
	var TOUCH = window.matchMedia && window.matchMedia("(hover: none) and (pointer: coarse)").matches;
	var PHONE = TOUCH && Math.min(screen.width, screen.height) <= 820;
	var MOBILE = PHONE && load(KEY_DESKTOP) !== "1";
	window.REMIX_PHONE = MOBILE; // remix_hq.js starts before the bar is built

	function load(key) { try { return localStorage.getItem(key); } catch (e) { return null; } }
	function save(key, v) { try { localStorage.setItem(key, v); } catch (e) {} }

	var css = "" +
		"#dz-panel{position:fixed;top:0;left:0;height:100vh;width:var(--dz-w," + DEFAULT_W + "px);z-index:2000;" +
		"background:#fff;border-right:2px solid #cfc8d8;box-shadow:4px 0 12px rgba(0,0,0,.2);display:none}" +
		"body.dark #dz-panel{background:#17141c;border-right-color:#3a3344;box-shadow:4px 0 12px rgba(0,0,0,.45)}" +
		"body.dz-open #dz-panel{display:block}" +
		"body.dz-open{margin-left:var(--dz-w," + DEFAULT_W + "px)}" +
		"#dz-panel iframe{width:100%;height:100%;border:0;display:block}" +
		"#dz-grip{position:absolute;right:-5px;top:0;width:9px;height:100%;cursor:ew-resize;z-index:1}" +
		"#dz-close{position:absolute;top:2px;right:-30px;width:26px;height:26px;border:1px solid #cfc8d8;border-left:0;" +
		"border-radius:0 4px 4px 0;background:#fff;color:#17141c;font:bold 14px/24px sans-serif;cursor:pointer;padding:0}" +
		"body.dark #dz-close{background:#221d2a;color:#fff;border-color:#3a3344}" +
		"body.dz-resizing iframe{pointer-events:none}body.dz-resizing{cursor:ew-resize;user-select:none}" +
		// a narrow screen (a phone on the full website): over the page instead of beside it, with room for its close button
		"@media (max-width:767px){body.dz-open{margin-left:0}#dz-panel{width:min(var(--dz-w," + DEFAULT_W + "px),calc(100vw - 34px))}}" +
		// closed: a small tab on the left edge opens it again (the settings-row toggle is gone)
		"#dz-reopen{position:fixed;top:8px;left:0;z-index:2000;border:2px solid #ff6fb1;border-left:0;border-radius:0 10px 10px 0;" +
		"background:#ef1c7b;color:#fff;font:bold 15px/1.15 sans-serif;padding:9px 12px 9px 10px;cursor:pointer;display:none;text-align:left;" +
		"box-shadow:0 2px 8px rgba(0,0,0,.45)}" +
		"#dz-reopen:hover{background:#ff3d93}body:not(.dz-open) #dz-reopen{display:block}" +
		// mobile version: the panel is the whole page; the rest of the site is hidden until "View the full website"
		"body.dz-mobile{margin:0!important;overflow:hidden}" +
		"body.dz-mobile:not(.dz-calc)>*:not(#dz-panel){display:none!important}" +
		// the calc as a second tab of the mobile version (Dooz 12-27): the panel shrinks to its bar, the page below scrolls
		"body.dz-mobile.dz-calc{overflow:auto;padding-bottom:calc(60px + env(safe-area-inset-bottom,0px))!important}body.dz-mobile.dz-calc #dz-panel{height:auto;top:auto;bottom:0}body.dz-mobile.dz-calc #dz-panel iframe{display:none}" +
		"body.dz-mobile.dz-calc{--rx-nav-h:0px}body.dz-mobile #rx-nav{display:none!important}html:has(body.dz-mobile.dz-calc){scroll-padding-top:var(--hq-top,8px)}" +
		"body.dz-mobile #dz-mobilebar{order:9;gap:0!important;padding:0 0 env(safe-area-inset-bottom,0px)!important;border:0!important;border-top:1px solid #4a4256!important}" +
		"#dz-mobilebar .dz-tab{flex:1 1 0;min-width:0;height:56px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;padding:0;margin:0;border:0;border-radius:0;background:none;color:#b3a7c4;font:11px/1 Verdana,sans-serif}" +
		"#dz-mobilebar .dz-tab i{display:flex;height:22px;align-items:center}#dz-mobilebar .dz-tab .rx-ti,#dz-more .rx-ti{width:22px;height:22px;color:inherit}#dz-mobilebar .dz-tab .rx-ti2,#dz-more .rx-ti2{height:16px;width:auto}" +
		"#dz-mobilebar .dz-tab[aria-pressed=true]{color:#dcb8ff;background:#33264a;box-shadow:inset 0 3px #a06cf0;font-weight:bold}#dz-mobilebar .dz-tab[aria-expanded=true]{color:#fff;background:#33264a}" +
		"#dz-more{position:fixed;left:8px;right:8px;bottom:calc(64px + env(safe-area-inset-bottom,0px));z-index:5;border:1px solid #8a5ab8;border-radius:14px;background:#221d2a;box-shadow:0 6px 30px #000c;overflow:hidden}#dz-more[hidden]{display:none}" +
		"#dz-more>*{box-sizing:border-box;width:100%;display:flex;align-items:center;gap:14px;margin:0;padding:14px 16px;border:0;border-bottom:1px solid #3a3246;border-radius:0;background:none;box-shadow:none;color:#fff!important;font:16px/1.2 Verdana,sans-serif;text-align:left;text-decoration:none}" +
		"#dz-more>:last-child{border-bottom:0}#dz-more .rx-ti{color:#c9a6ef}#dz-more small{margin-left:auto;color:#a79ab8;font-size:12px}#dz-more .dz-soon{color:#8f869c!important}#dz-more [aria-current]{background:#33264a}" +
		"body.dz-mobile #dz-panel{display:flex!important;flex-direction:column;width:100vw;height:100dvh;border:0;box-shadow:none;background:#17141c}" +
		"body.dz-mobile #dz-panel iframe{flex:1 1 auto;height:auto;min-height:0}" +
		"body.dz-mobile #dz-grip,body.dz-mobile #dz-close,body.dz-mobile #dz-reopen{display:none!important}" +
		"#dz-mobilebar{display:none;flex:none;align-items:center;gap:8px;padding:6px 8px;background:#221d2a;border-bottom:2px solid #8a5ab8;" +
		"color:#e6dcff;font:12px/1.3 sans-serif}" +
		"body.dz-mobile #dz-mobilebar{display:flex}" +
		"#dz-mobilebar span{flex:1 1 auto}#dz-mobilebar b{color:#c9a6ef}" +
		"#dz-mobilebar .dz-full{flex:none;display:flex;flex-direction:column;align-items:center;gap:2px}" +
		"#dz-mobilebar .dz-full small{font:italic 10px/1 sans-serif;color:#a59cb3}" +
		"#dz-mobilebar button{border:2px solid #ff6fb1;border-radius:8px;background:#ef1c7b;color:#fff;font:bold 12px/1 sans-serif;" +
		"padding:4px 9px;cursor:pointer}" +
		// a phone that chose the full website: a small button back to the mobile version
		// a phone on the full website: a big bar across the top of the sidebar (the page is zoomed out, so it's large)
		"body.dz-phonefull.dz-open #dz-panel{display:flex;flex-direction:column}" +
		"body.dz-phonefull #dz-panel iframe{flex:1 1 auto;height:auto;min-height:0}" +
		"#dz-tomobile{flex:none;width:100%;border:0;border-bottom:4px solid #ff6fb1;background:#ef1c7b;color:#fff;" +
		"font:bold 34px/1.1 sans-serif;padding:14px 8px;cursor:pointer;text-align:center}";

	var panel, frame, PAGE = false, remixMobileTabs = null; // PAGE: a phone on a page of its own (Move Guide, gallery, Pokémon Changes)

	function setWidth(w) {
		w = Math.max(MIN_W, Math.min(MAX_W, Math.round(w)));
		document.documentElement.style.setProperty("--dz-w", w + "px");
		return w;
	}

	function build() {
		var style = document.createElement("style");
		style.textContent = css;
		document.head.appendChild(style);

		panel = document.createElement("div");
		panel.id = "dz-panel";
		panel.innerHTML = '<div id="dz-grip" title="Drag to resize"></div>' +
			'<button type="button" id="dz-close" title="Close the DoozDex sidebar">&times;</button>';
		document.body.appendChild(panel);
		panel.querySelector("#dz-close").onclick = function () { window.remixToggleDoozdex(false); };
		var bar = document.createElement("div");
		bar.id = "dz-mobilebar";
		bar.innerHTML = "<span><b>Mobile version</b> only shows the search features by default for ease of viewing.</span>" +
			"<span class='dz-full'><button type='button'>View the full website</button><small>Unoptimized for mobile</small></span>";
		bar.querySelector("button").onclick = function () { save(KEY_DESKTOP, "1"); location.reload(); };
		// every page of the mobile version has the same bar (Dooz 12-29): a tapped move used to open the Move Guide hidden behind a second DoozDex, without a way back.
		// DoozDex and the calc live on index.html; remixMobileCalc opens it on the calc (the calc drops anything else from its address). The page you are on only comes to the front
		if (MOBILE) {
			var here = location.pathname.split("/").pop() || "index.html", tabs = [], home = here === "index.html";
			var show = function (page) { document.body.classList.toggle("dz-calc", page); window.scrollTo(0, 0); window.dispatchEvent(new Event("resize")); mark(); };
			var mark = function () { var page = document.body.classList.contains("dz-calc"); tabs.forEach(function (b) { b.setAttribute("aria-pressed", b.on(page) ? "true" : "false"); }); };
			// the tabs of the phone version, at the bottom (Dooz 12-30: "every tab on phones, looks good to me"); what doesn't fit is under More
			var IC = window.REMIX_NAV_ICONS || [], NAV = window.REMIX_NAV || [], page = function (file) { return [function (p) { return p && here === file; }, function () { if (here === file) show(true); else location.href = "./" + file; }]; };
			var svg = function (d) { return "<svg class='rx-ti' aria-hidden='true' viewBox='0 0 24 24'><path fill='none' stroke='currentColor' stroke-width='2' stroke-linecap='round' stroke-linejoin='round' d='" + d + "'/></svg>"; };
			var sheet = document.createElement("div"); sheet.id = "dz-more"; sheet.hidden = true;
			NAV.forEach(function (t, i) {
				if (/^(PokéDex|MoveDex|Battle HQ)$/.test(t.label)) return;
				var a = document.createElement(t.live ? "a" : "div"); a.innerHTML = (IC[i] || "") + "<span></span>"; a.lastChild.textContent = t.label;
				if (t.live) { a.href = t.href; if (t.ext) { a.target = "_blank"; a.rel = "noopener"; } } else { a.className = "dz-soon"; a.appendChild(document.createElement("small")).textContent = "Coming soon"; }
				if (t.href === "./" + here) a.setAttribute("aria-current", "page");
				sheet.appendChild(a);
			});
			var full = document.createElement("button"); full.type = "button"; full.innerHTML = svg("M4 5h16v11H4zM9 20h6M12 16v4") + "<span>Full site</span><small>The computer version</small>";
			full.onclick = function () { save(KEY_DESKTOP, "1"); location.reload(); }; sheet.appendChild(full);
			var more = function (open) { sheet.hidden = !open; tabs[4].setAttribute("aria-expanded", open ? "true" : "false"); };
			document.addEventListener("click", function (e) { if (!sheet.hidden && !sheet.contains(e.target) && !tabs[4].contains(e.target)) more(false); });
			[["Search", svg("M10.500 4a6.500 6.500 0 1 0 0 13a6.500 6.500 0 1 0 0-13M15.500 15.500L21 21"), function (p) { return !p; }, function () { if (home || frame) show(false); else location.href = "./index.html"; }],
				["PokéDex", IC[1]].concat(page("pokedex.html")), ["MoveDex", IC[2]].concat(page("moveguide.html")),
				["Battle HQ", IC[3], function (p) { return p && home; }, function () { if (home) show(true); else { try { sessionStorage.setItem("remixMobileCalc", "1"); } catch (e) {} location.href = "./index.html?gen=7"; } }],
				["More", svg("M5 12h.01M12 12h.01M19 12h.01"), function (p) { return p && here === "gallery.html"; }, null]].forEach(function (t) {
				var b = document.createElement("button"); b.type = "button"; b.className = "dz-tab"; b.innerHTML = "<i>" + (t[1] || "") + "</i><span></span>"; b.lastChild.textContent = t[0]; b.on = t[2];
				b.onclick = function () { if (!t[3]) return more(sheet.hidden); more(false); t[3](); }; tabs.push(b);
			});
			bar.textContent = ""; tabs.forEach(function (b) { bar.appendChild(b); }); panel.appendChild(sheet);
			PAGE = !home; remixMobileTabs = mark;
			var want = false; if (home) try { want = sessionStorage.getItem("remixMobileCalc") === "1"; sessionStorage.removeItem("remixMobileCalc"); } catch (e) {}
			if (PAGE || want) document.body.classList.add("dz-calc");
			mark();
		}
		panel.insertBefore(bar, panel.firstChild);
		if (PHONE && !MOBILE) {
			var back = document.createElement("button");
			back.type = "button";
			back.id = "dz-tomobile";
			back.innerHTML = "&#128241; Back to the<br>mobile version";
			back.onclick = function () { save(KEY_DESKTOP, "0"); location.reload(); };
			panel.insertBefore(back, panel.firstChild);
			document.body.classList.add("dz-phonefull");
		}
		var reopen = document.createElement("button");
		reopen.type = "button";
		reopen.id = "dz-reopen";
		reopen.title = "Open the DoozDex sidebar (Pokédex, moves, type chart)";
		reopen.innerHTML = "Open<br>DoozDex<br>Sidebar &rsaquo;";
		reopen.onclick = function () { window.remixToggleDoozdex(true); };
		document.body.appendChild(reopen);

		// Drag the right edge to resize.
		panel.querySelector("#dz-grip").addEventListener("mousedown", function (e) {
			e.preventDefault();
			document.body.classList.add("dz-resizing");
			var last = DEFAULT_W;
			function move(ev) { last = setWidth(ev.clientX); }
			function up() {
				document.body.classList.remove("dz-resizing");
				document.removeEventListener("mousemove", move);
				document.removeEventListener("mouseup", up);
				save(KEY_WIDTH, last);
			}
			document.addEventListener("mousemove", move);
			document.addEventListener("mouseup", up);
		});
	}

	function updateButton(open) {
		var btn = document.getElementById("doozdex-toggle");
		if (btn) btn.innerHTML = "&#128214; DoozDex: " + (open ? "Shown" : "Hidden");
	}

	window.remixToggleDoozdex = function (force) {
		var open = typeof force === "boolean" ? force : !document.body.classList.contains("dz-open");
		if (open && !frame) {
			// Load the sidebar only the first time it is opened.
			frame = document.createElement("iframe");
			// ?v= stops the browser reusing a stale page after a rebuild
			// (its script/css files have hashed names, so they never go stale).
			frame.src = "./doozdex-sidebar/index.html?v=" + Date.now() + (MOBILE ? "&mobile=1" : ""); // mobile=1: phone-only options
			frame.title = "DoozDex";
			panel.appendChild(frame);
		}
		document.body.classList.toggle("dz-open", open);
		save(KEY_OPEN, open ? "1" : "0");
		updateButton(open);
	};

	// open the sidebar on a move (the Pokémon Changes page: clicking a move or an ability)
	window.remixSidebarMove = function (name, how) {
		window.remixToggleDoozdex(true);
		if (PAGE) { document.body.classList.remove("dz-calc"); remixMobileTabs(); }
		var tries = 0;
		(function go() {
			var w = frame && frame.contentWindow;
			if (w && w.dzOpenMove) w[how || "dzOpenMove"](name); else if (tries++ < 80) setTimeout(go, 100); // still loading
		})();
	};

	function init() {
		build();
		setWidth(Number(load(KEY_WIDTH)) || DEFAULT_W);
		if (MOBILE) {
			// phone-sized layout (the pages have no viewport tag, so phones would show them zoomed out)
			if (!document.querySelector("meta[name=viewport]")) {
				var vp = document.createElement("meta");
				vp.name = "viewport";
				vp.content = "width=device-width, initial-scale=1";
				document.head.appendChild(vp);
			}
			// iPhones zoom into the page at every tap on a text box with letters under 16px; this stops that (pinching to zoom still works on iPhones; on Android it would block it, so only there)
			if (/iPhone|iPod/.test(navigator.userAgent)) document.querySelectorAll("meta[name=viewport]").forEach(function (m) { m.content += ", maximum-scale=1"; });
			document.body.classList.add("dz-mobile");
			if (PAGE) return; // the page itself is what you see; the DoozDex only loads when something in it asks for it
			var open = load(KEY_OPEN);
			window.remixToggleDoozdex(true);
			if (open !== null) save(KEY_OPEN, open); // the desktop's open/closed choice stays as it was
			return;
		}
		if (window.innerWidth < 768) { // it would cover the page: starts closed there, and the usual choice stays as it was
			var was = load(KEY_OPEN);
			window.remixToggleDoozdex(false);
			if (was === null) { try { localStorage.removeItem(KEY_OPEN); } catch (e) {} } else save(KEY_OPEN, was);
			return;
		}
		window.remixToggleDoozdex(load(KEY_OPEN) !== "0"); // open by default; closing it is remembered
	}

	if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
	else init();
})();
