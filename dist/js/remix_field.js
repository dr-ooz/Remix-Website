// The calc's Field box (Dooz's mock-up "Field, round 2", version A, put in 12-29): names with icons for terrain and weather,
// and every side effect written once, with You and Foe split on its two sides. The icons are the buttons.
// Only the look: the same checkboxes are moved into the new rows, so the calc reads them as before.
(function () {
	var P = {
		bolt: "M13 2L5 14h6l-1 8 8-12h-6z", leaf: "M5 19C4 9 10 4 20 4c0 10-5 16-15 15zM5 19l8-8", mist: "M4 8h16M2 12h16M6 16h16", eye: "M2 12c5-8 15-8 20 0c-5 8-15 8-20 0zM12 9a3 3 0 1 0 0 6a3 3 0 1 0 0-6",
		sun: "M12 7a5 5 0 1 0 0 10a5 5 0 1 0 0-10M12 1v3M12 20v3M1 12h3M20 12h3M4 4l2 2M18 18l2 2M4 20l2-2M18 6l2-2", drop: "M12 3c4 5 6 8 6 11a6 6 0 0 1-12 0c0-3 2-6 6-11z",
		sand: "M3 8h12a3 3 0 1 0-3-3M3 12h16a3 3 0 1 1-3 3M3 16h8a3 3 0 1 1-3 3", snow: "M12 2v20M3 7l18 10M3 17l18-10", wind: "M3 9h13a3 3 0 1 0-3-3M3 14h16a3 3 0 1 1-3 3"
	};
	var TOP = {electric: "bolt", grassy: "leaf", misty: "mist", psychic: "eye", sun: "sun", rain: "drop", sand: "sand", hail: "snow", "harsh-sunshine": "sun", "heavy-rain": "drop", "strong-winds": "wind"};
	// [checkbox id without L/R, name, icon]; one list = one group with a line above it
	var ROWS = [
		[["reflect", "Reflect", "M4 4h16v16H4zM4 12h16M12 4v8M8 12v8M16 12v8"],
			["lightScreen", "Light Screen", "M12 2l2.500 7.500L22 12l-7.500 2.500L12 22l-2.500-7.500L2 12l7.500-2.500z"],
			["auroraVeil", "Aurora/Rainbow Veil", "M3 18a9 9 0 0 1 18 0M7 18a5 5 0 0 1 10 0"],
			["lunarAura", "Lunar Aura", "M19 14A8 8 0 1 1 10 4a7 7 0 0 0 9 10z"],
			["luckyChant", "Lucky Chant", "M12 12C6 12 6 4 12 7c6-3 6 5 0 5zM12 12c-6 0-6 8 0 5c6 3 6-5 0-5zM12 17v5"],
			["protect", "Protect", "M12 2l8 3v6c0 6-4 9-8 11c-4-2-8-5-8-11V5z"]],
		[["sr", "Stealth Rock", "M4 19l3-9 6-5 6 6 1 8zM7 10l5 3 7-2"], ["spikes", "Spikes"]],
		[["leechSeed", "Leech Seed", "M12 21C6 21 5 13 12 9c7 4 6 12 0 12zM12 9V3M12 5l4-2"],
			["ingrain", "Ingrain", "M12 2v10M12 12l-7 9M12 12v10M12 12l7 9"],
			["bound", "Bound", "M9 8a4 4 0 1 0 0 8M15 8a4 4 0 1 1 0 8M8 12h8"]],
		[["helpingHand", "Helping Hand", "M12 20s-8-5-8-11a4 4 0 0 1 8-2a4 4 0 0 1 8 2c0 6-8 11-8 11z"],
			["tailwind", "Tailwind", P.wind],
			["friendGuard", "Friend Guard", "M8 5a3 3 0 1 0 0 6a3 3 0 1 0 0-6M2 20c0-8 12-8 12 0M17 7a2.500 2.500 0 1 0 0 5M16 14c4 0 6 2 6 6"],
			["switching", "Switching Out", "M4 8h14l-4-4M20 16H6l4 4"]]
	];
	function svg(d) { return "<svg viewBox='0 0 24 24' aria-hidden='true'><path d='" + d + "'/></svg>"; }
	function label(id) { return document.querySelector("label[for='" + id + "']"); }
	var table = document.querySelector("table.field"), box = document.querySelector(".field-info");
	if (!table || !box || !document.getElementById("reflectL")) return;
	Object.keys(TOP).forEach(function (id) { var l = label(id); if (l) l.insertAdjacentHTML("afterbegin", svg(P[TOP[id]])); });
	function side(r, s) { // the checkbox and its label, now an icon
		var who = s === "L" ? "you" : "foe", cell = document.createElement("span");
		cell.className = "ff-s ff-" + who;
		(r[0] === "spikes" ? s === "L" ? [0, 1, 2, 3] : [3, 2, 1, 0] : [""]).forEach(function (n) {
			var input = document.getElementById(r[0] + s + n), l = label(r[0] + s + n);
			var name = r[1] + (n === "" ? "" : n ? ", " + n + (n === 1 ? " layer" : " layers") : ", none") + ", " + who;
			input.removeAttribute("aria-describedby"); input.setAttribute("aria-label", name);
			l.className = n === 0 ? "hide" : n ? "ff-spike" : "ff-i"; l.title = name; l.innerHTML = r[2] ? svg(r[2]) : "";
			cell.appendChild(input); cell.appendChild(l);
		});
		return cell;
	}
	var out = document.createElement("div");
	out.className = "ff";
	out.innerHTML = "<div class='ff-ends'><b>You</b><b>Foe</b></div>";
	ROWS.forEach(function (g) {
		var group = document.createElement("div"); group.className = "ff-g";
		g.forEach(function (r) {
			var row = document.createElement("div"), name = document.createElement("span"); row.className = "ff-r"; name.textContent = r[1];
			row.appendChild(side(r, "L")); row.appendChild(name); row.appendChild(side(r, "R")); group.appendChild(row);
		});
		out.appendChild(group);
	});
	table.parentNode.insertBefore(out, table);
	table.classList.add("ff-old"); // what's left in it isn't used in Remix, but the calc still reads those boxes
	box.classList.add("ff-box");
})();
