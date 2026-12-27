// Clicking any of Ditto's art first opens the glitching Ditto in its wormhole; close it and what you wanted is there (Dooz 12-24)
(function () {
	"use strict";
	var box = null, close, later, SRC = "./gallery/ditto-wormhole.webp";
	var CSS = `
#ditto-pop{border:0;padding:0;margin:auto;width:min(920px,94vw,92vh);max-width:none;max-height:none;background:none;overflow:visible}
#ditto-pop::backdrop{background:rgba(0,0,0,.72)}
#ditto-pop img{display:block;width:100%;aspect-ratio:1;object-fit:cover;border-radius:50%;background:#0d0814;box-shadow:0 0 0 3px #8a5fd0,0 0 90px #7a4fd0aa}
#ditto-pop button{position:absolute;left:85.4%;top:14.6%;transform:translate(-50%,-50%);padding:10px 20px;border:2px solid #c9a4ff;border-radius:3px;background:#1a1028;color:#fff;font:bold 20px Consolas,"Courier New",monospace;letter-spacing:2px;text-transform:uppercase;cursor:pointer;opacity:0;pointer-events:none;box-shadow:-3px 0 #38f5d0,3px 0 #ff4fd8}
#ditto-pop button.on,#ditto-pop button:focus-visible{opacity:1;pointer-events:auto;animation:ditto-in .45s steps(5),ditto-shake 3.2s .45s steps(1) infinite}
#ditto-pop button::before,#ditto-pop button::after{content:"Close";position:absolute;inset:0;display:grid;place-items:center;pointer-events:none}
#ditto-pop button::before{color:#38f5d0;transform:translateX(-3px);mix-blend-mode:screen;animation:ditto-cut 1.7s steps(1) infinite}
#ditto-pop button::after{color:#ff4fd8;transform:translateX(3px);mix-blend-mode:screen;animation:ditto-cut 2.3s steps(1) infinite reverse}
#ditto-pop button:hover{background:#5a2f96}#ditto-pop button:hover::before,#ditto-pop button:hover::after{animation-duration:.5s}
@keyframes ditto-in{0%{opacity:0;clip-path:inset(45% -9px 45% -9px)}40%{opacity:1;clip-path:inset(20% -9px 55% -9px);transform:translate(-62%,-50%)}70%{clip-path:inset(60% -9px 5% -9px);transform:translate(-40%,-50%)}100%{clip-path:inset(-9px)}}
@keyframes ditto-shake{0%,100%{transform:translate(-50%,-50%)}62%{transform:translate(-53%,-50%) skewX(-14deg)}65%{transform:translate(-46%,-52%) skewX(9deg)}68%{transform:translate(-50%,-50%)}90%{transform:translate(-48%,-48%) skewX(18deg)}92%{transform:translate(-50%,-50%)}}
@keyframes ditto-cut{0%,100%{clip-path:inset(0 0 62% 0)}20%{clip-path:inset(55% 0 12% 0)}40%{clip-path:inset(28% 0 44% 0)}60%{clip-path:inset(76% 0 0 0)}80%{clip-path:inset(12% 0 70% 0)}}
@media(max-width:600px){#ditto-pop button{font-size:16px;padding:9px 13px;letter-spacing:1px}}
@media(prefers-reduced-motion:reduce){#ditto-pop button,#ditto-pop button::before,#ditto-pop button::after{animation:none!important}}`;
	function build() {
		var st = document.createElement("style"), im = document.createElement("img"); st.textContent = CSS; document.head.appendChild(st);
		box = document.createElement("dialog"); box.id = "ditto-pop"; box.tabIndex = -1; box.style.outline = "0"; box.setAttribute("aria-label", "Ditto, glitching in a wormhole");
		im.alt = "Ditto, glitching in a wormhole"; im.onerror = function () { box.close(); }; im.src = SRC;
		close = document.createElement("button"); close.type = "button"; close.textContent = "Close"; close.onclick = function () { box.close(); };
		box.appendChild(im); box.appendChild(close); document.body.appendChild(box);
		// beside the picture closes it too, but only once the button is there, so a double click doesn't skip Ditto
		box.addEventListener("click", function (e) { if (e.target === box && close.classList.contains("on")) box.close(); });
		// arrow keys must not turn the page behind it
		box.addEventListener("keydown", function (e) {
			e.stopPropagation();
			if (e.key === "Escape") { e.preventDefault(); box.close(); } // only Ditto, not the gallery window behind it
		});
		box.addEventListener("close", function () { clearTimeout(later); close.classList.remove("on"); });
	}
	window.remixDitto = function () {
		if (box && box.open) return;
		if (!box) build();
		var im = box.querySelector("img");
		if (im.complete && !im.naturalWidth) return; // the picture didn't load: straight to the page
		box.showModal(); box.focus();
		later = setTimeout(function () { close.classList.add("on"); }, 1500);
	};
	document.addEventListener("click", function (e) {
		var t = e.target;
		// the Ultra Remix logo in the corner opens him too; it links nowhere (Dooz 12-24)
		if (t && t.closest && t.closest(".rx-nav-right")) { window.remixDitto(); return; }
		if (t && t.classList && t.classList.contains("pd-art") && /^ditto$/i.test(t.alt)) window.remixDitto();
	});
})();
