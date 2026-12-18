// Battle HQ: the "Trainer AI Guide" section. Text lives in remix_ai_guide_data.js; the Hide button is remix_sections.js.
(function () {
	var G = window.REMIX_AI_GUIDE, pub = !window.RemixView || RemixView.pub;
	if (!G || (G.draft && pub)) return; // a draft is only for the dev view
	function esc(s) { return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;"); }
	function txt(s) { return esc(s).replace(/\*([^*]+)\*/g, "<b>$1</b>"); }
	function part(label, cls, s) { return s ? "<div class='ag-part'><span class='ag-lab " + cls + "'>" + label + "</span><span>" + txt(s) + "</span></div>" : ""; }
	function item(i) {
		return "<details class='ag-item'><summary><span>" + txt(i.t) + "</span>" +
			(i.test && !pub ? "<small class='ag-test' title='Only you see this tag: built, but not confirmed in a battle yet'>untested</small>" : "") + "</summary><div class='ag-body'>" +
			part("Vanilla", "ag-v", i.v) + part("Remix", "ag-r", i.r) + part("Example", "ag-e", i.ex) +
			(i.list ? "<div class='ag-list'><b>" + esc(i.list.name) + ":</b> " + esc(i.list.items) + "</div>" : "") + "</div></details>";
	}
	$(function () {
		var row = $("<div id='ag-row'><div class='rx-sec' data-sec='ai'><span class='rx-sec-title'>Trainer AI Guide</span><span class='rx-sec-blurb'>How trainers think in Remix, and everything that changed from vanilla." +
			(G.draft ? " (Draft: only you can see this)" : "") + "</span><button type='button' class='rx-sec-hide'>Hide</button></div>" +
			"<div id='ai-guide'><p class='ag-intro'>" + txt(G.intro) + "</p>" +
			"<div class='ag-short'><div class='ag-title'>The short version</div><ol>" + G.steps.map(function (s) { return "<li>" + txt(s) + "</li>"; }).join("") + "</ol>" +
			"<p>" + txt(G.walled) + "</p></div>" +
			"<div class='ag-tools'><button type='button' class='btn ag-all'>Open all</button></div>" +
			"<div class='ag-cols'>" + G.groups.map(function (g) {
				return "<section class='ag-card'><div class='ag-title'>" + esc(g.title) + "</div>" + g.items.map(item).join("") + "</section>";
			}).join("") + "</div></div></div>");
		// after the calc, before the trainer rosters (those are put in front of the doubles panel, so after this)
		var before = $("#bg-row").length ? $("#bg-row") : $(".wrapper > #dai-panel");
		if (before.length) row.insertBefore(before.first()); else $(".wrapper").first().append(row);
		function label() { row.find(".ag-all").text(row.find("details:not([open])").length ? "Open all" : "Close all"); }
		row.on("click", ".ag-all", function () {
			var open = row.find("details:not([open])").length > 0;
			row.find("details").prop("open", open);
			label();
		});
		row.find("details").on("toggle", label);
		// the calc's "Trainer AI Guide" box (remix_compact.js): its line jumps down here instead of opening "Coming soon"
		$(document).on("click", ".rf-ai-more summary", function (e) {
			e.preventDefault();
			var hide = row.find(".rx-sec.rx-sec-closed .rx-sec-hide");
			if (hide.length) hide.trigger("click"); // the guide was hidden: show it first
			row[0].scrollIntoView({behavior: "smooth", block: "start"});
		});
		if (typeof rxSecApply === "function") rxSecApply();
	});
})();
