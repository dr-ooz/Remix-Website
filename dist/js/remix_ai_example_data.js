// The Trainer AI guide's example fight + the short examples at the bottom of its topics. Public since 12-29 (Dooz: okay to show).
// The damage is the Remix calc's highest roll in % of max HP, with Gladion's team as it is in the game (Trainer 240, Mount Lanakila).
// The player's Pokemon are made up: Lv. 75, Calm, max HP and Sp. Def, no item.
//  parts: t = title, foe / you = who is in (hp = your HP left in %), rows = [move or Pokemon, number, note], unit = "%" or "" (power),
//         line = where the KO is, hit = the rows it picks, v = vanilla, r = Remix, why = one line, go = the topic it links to.
var REMIX_AI_EXAMPLE = {
	title: "Example fight",
	note: "This is a rough first version. I'll update it and rewrite it to be clearer once the Trainer rosters are done.",
	say: "Gladion at Mount Lanakila, against a made-up team: *Metagross, Venusaur and Snorlax*. Every number is the most a move can do, in % of max HP.",
	parts: [
		{t: "Crobat can't hurt Metagross", foe: "Crobat", you: "Metagross", hp: 100, unit: "%", rows: [["Hurricane", 19]], hit: [],
			v: "Swapping came down to dice rolls. It could leave right away, or stay in and keep using Hurricane.",
			r: "Its only attack does under 20%, so it's *walled*. It uses its useful status moves first, like putting Metagross to sleep. Then it swaps.",
			why: "It only hard swaps when it's walled.", go: "Hard swapping"},
		{t: "Who comes in for Crobat?", foe: "", you: "Metagross", hp: 100, unit: "", head: "Strongest move into Metagross (power x matchup)", hit: [0],
			rows: [["Lycanroc", 240, "Headlong Rush"], ["Zoroark", 224, "Night Daze"], ["Silvally", 210, "Hell Thrust"], ["Porygon-Z", 188, "Explosion"], ["Lucario", 140, "Submission"]],
			v: "On a hard swap, this was mostly random.",
			r: "*Lycanroc.* Its Ground move has the highest number.",
			why: "Only power and matchup count. It doesn't look at stats or STAB.", go: "Switch-in AI"},
		{t: "Zoroark uses its Z-Move", foe: "Zoroark", you: "Venusaur", hp: 55, unit: "%", hit: [0],
			rows: [["Black Hole Eclipse", 58, "Z-Move"], ["Night Daze", 41], ["Sludge Bomb", 22], ["Focus Blast", 15]],
			v: "It picked Night Daze, then rolled for the Z-Move. It used it about 3 out of 4 times.",
			r: "No regular move KOs, but the Z-Move can. It *always* uses the Z-Move.",
			why: "It only counts on the Z-Move when it needs it.", go: "Specific moves"},
		{t: "Zoroark saves its Z-Move", foe: "Zoroark", you: "Venusaur", hp: 40, unit: "%", hit: [1],
			rows: [["Black Hole Eclipse", 58, "Z-Move"], ["Night Daze", 41], ["Sludge Bomb", 22], ["Focus Blast", 15]],
			v: "It thought Night Daze did 23%: the lowest roll, without the crit. It missed the KO, and still used the Z-Move about 3 out of 4 times.",
			r: "It knows Night Daze always crits and can do 41%. That KOs, so it uses Night Daze and *saves the Z-Move*.",
			why: "Same Pokémon, a little less HP, and a different move.", go: "How it sees damage"},
		{t: "Zoroark faints. Who comes in against Snorlax?", foe: "", you: "Snorlax", hp: 100, unit: "", head: "Strongest move into Snorlax (power x matchup)", hit: [0],
			rows: [["Porygon-Z", 375, "Explosion, always crits"], ["Lycanroc", 280, "Submission"], ["Lucario", 280, "Submission"], ["Crobat", 125, "Hurricane"], ["Silvally", 105, "Hell Thrust"]],
			v: "It didn't see the crit, so Explosion was only 250. *Lycanroc* came in.",
			r: "It counts the crit as 1.5x, so Explosion is 375. *Porygon-Z* comes in.",
			why: "Always-crit and multi-hit moves can change who you'll face next.", go: "Switch-in AI"},
		{t: "Porygon-Z explodes on Snorlax", foe: "Porygon-Z", you: "Snorlax", hp: 100, unit: "%", hit: [0],
			rows: [["Explosion", 141], ["Brain Blast", 24], ["Blizzard", 24], ["Energy Ball", 17]],
			v: "It might explode, or just use a weak attack. That was a dice roll.",
			r: "No regular move does half of Snorlax's HP, and it has no status or pivot move. It *always* explodes.",
			why: "If it had a useful status move or a pivot, it would be random between them.", go: "Specific moves"},
		{t: "Porygon-Z doesn't explode on Venusaur", foe: "Porygon-Z", you: "Venusaur", hp: 100, unit: "%", hit: [1, 2],
			rows: [["Explosion", 217], ["Brain Blast", 73], ["Blizzard", 73], ["Energy Ball", 7]],
			v: "Explosion was its strongest attack, so it could still throw itself away here.",
			r: "Brain Blast and Blizzard both do over half, so it uses one of those and *stays alive*.",
			why: "The lower your HP, the easier its other moves reach half, so the less it explodes.", go: "Specific moves"}
	],
	// a short example at the bottom of a topic: text, and the part of the fight that shows it (counted from 1; 0 = none)
	short: {
		"Its turn, step by step": ["Zoroark is in against a Venusaur with 40% HP left. Night Daze can do 41%, so that's a KO. It takes it and never gets to the later steps.", 4],
		"Hard swapping": ["Crobat's Hurricane does 19% to Metagross at most. That's under 20%, so it's walled: a status move first, then it swaps.", 1],
		"Switch-in AI": ["Against Snorlax, Explosion counts as 250 x 1.5 = 375 because it always crits. That beats Lycanroc's 280, so Porygon-Z comes in.", 5],
		"Fairness and immunities": ["Your Pokémon has Levitate and hasn't shown it. Lycanroc's best move into it is Headlong Rush, so it tries it once. After that it knows, and uses its 2nd best move.", 0],
		"Moves it won't waste": ["Psychic Terrain is up and your Pokémon is on the ground. Silvally won't use Extreme Speed, even if it would KO. It picks its best move out of the rest.", 0],
		"How it sees damage": ["Night Daze into Venusaur: vanilla saw 23% (lowest roll, no crit). Now it sees 41% (highest roll, with the crit).", 4],
		"Specific moves": ["Porygon-Z explodes on Snorlax, because its other attacks only do 24%. It doesn't on Venusaur, because Brain Blast already does 73%.", 6],
		"Double battles": ["A made-up one: its first Pokémon does 80% to your left and 60% to your right. Its second does 70% to your left and 30% to your right. First left + second right is 110%. First right + second left is 130%, so it goes for that.", 0]
	},
	// an example inside one line of the guide: the line's title exactly as in remix_ai_guide_data.js, then the text. Change or delete any of them here (Dooz okayed all 18, 12-30)
	lines: {
		"It uses a pivot move instead if it can": "Every attack does under 20% to you, and its only other move is Parting Shot. It uses *Parting Shot* and leaves that way.",
		"When it swaps right away": "It only has Normal and Fighting attacks and no useful status move, and you bring in a Ghost type. It can't touch you, so it swaps *without attacking first*.",
		"It needs someone better to bring in": "Crobat is walled by your Metagross: Hurricane does 19% at most. The only other Pokémon left does 15% at most. Both are under 20%, so there's no reason to swap, and *Crobat stays in*.",
		"It now sees multi-hit and crit moves": "Bullet Seed has 25 power, but counts as 3 hits: *75*. If the next best move on the bench is 70, the Bullet Seed user comes in. Vanilla saw 25 and sent the other one.",
		"Resist berries": "Your Snorlax has 80% HP left and holds a Chople Berry. Lucario expects Submission to do 88% and goes for the KO. The berry cuts it to 44%, so *Snorlax lives*.",
		"Sturdy": "Your Pokémon has full HP and Sturdy. It sees a KO and goes for it, *every time*. It doesn't use a weak move first to break Sturdy.",
		"Damage-reducing abilities": "Your Snorlax has Thick Fat and hasn't shown it. Porygon-Z already counts Blizzard as *12%*, not 24%.",
		"When its best move is blocked": "Silvally's best move into Metagross is Hell Thrust, 54%. You use Disable on it. Next turn it uses *Earthquake*, 51%. Vanilla picked any of its moves at random.",
		"Status moves the terrain blocks": "Electric Terrain is up and your Metagross is on the ground. Crobat *won't try Mesmer-Eyes*, because Metagross can't fall asleep.",
		"It always expects its highest damage": "A move does 60% to 71% to you, and you have 70% HP left. It counts that as a KO and goes for it, even though it can miss it *by a little*.",
		"High-crit moves": "It has Super Luck and a high-crit move that does 40%, or 60% with a crit. It counts *60%*. Without Super Luck it counts 40%.",
		"Fake Out moves": "It comes in with a Fake Out move while you're at 10% HP. Its strongest attack would KO too, but it *still starts with Fake Out*. The next turn it can't, and picks normally.",
		"Finishers": "Close Combat and Power-Up Punch both KO you. It uses *Power-Up Punch*, because that also raises its Attack.",
		"Z-Moves": "Zoroark is in against a healthy Venusaur. Night Daze does 41%, Black Hole Eclipse does 58%. No KO, but the Z-Move does over half and beats Night Daze, so it *uses the Z-Move*.",
		"When they both attack the same Pokémon": "Its left Pokémon does 10% to the one across and 45% to the other. It's walled by the first and has no useful status move, so *both go for the second one*.",
		"When they swap": "It does 12% to your left and 35% to your right. It's only walled by one of them, so it *stays in*."
	},
	// more examples under the numbered steps
	steps: {
		"Its turn, step by step": [
			"Silvally is in against a Metagross with 15% HP left. Hell Thrust does 54%, Extreme Speed does 18%. Both KO, so it uses *Extreme Speed*.",
			"Silvally is in against a healthy Metagross. Hell Thrust does 54%, so no KO, but it isn't walled. It's close to a coin flip between *Hell Thrust and Swords Dance*. It doesn't swap."
		]
	}
};
