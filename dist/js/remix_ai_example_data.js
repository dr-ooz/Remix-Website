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
			rows: [["Black Hole Eclipse", 58, "Z-Move"], ["Night Daze", 42], ["Sludge Bomb", 22], ["Focus Blast", 15]],
			v: "It picked Night Daze, then rolled for the Z-Move. It used it about 3 out of 4 times.",
			r: "No regular move KOs, but the Z-Move can. It *always* uses the Z-Move.",
			why: "It only counts on the Z-Move when it needs it.", go: "Specific moves"},
		{t: "Zoroark saves its Z-Move", foe: "Zoroark", you: "Venusaur", hp: 40, unit: "%", hit: [1],
			rows: [["Black Hole Eclipse", 58, "Z-Move"], ["Night Daze", 42], ["Sludge Bomb", 22], ["Focus Blast", 15]],
			v: "It thought Night Daze did 23%: the lowest roll, without the crit. It missed the KO, and still used the Z-Move about 3 out of 4 times.",
			r: "It knows Night Daze always crits and can do 42%. That KOs, so it uses Night Daze and *saves the Z-Move*.",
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
		"Its turn, step by step": ["Zoroark is in against a Venusaur with 40% HP left. Night Daze can do 42%, so that's a KO. It takes it and never gets to the later steps.", 4],
		"Hard swapping": ["Crobat's Hurricane does 19% to Metagross at most. That's under 20%, so it's walled: a status move first, then it swaps.", 1],
		"Switch-in AI": ["Against Snorlax, Explosion counts as 250 x 1.5 = 375 because it always crits. That beats Lycanroc's 280, so Porygon-Z comes in.", 5],
		"Fairness and immunities": ["Your Pokémon has Levitate and hasn't shown it. Lycanroc's best move into it is Headlong Rush, so it tries it once. After that it knows, and uses its 2nd best move.", 0],
		"Moves it won't waste": ["Psychic Terrain is up and your Pokémon is on the ground. Silvally won't use Extreme Speed, even if it would KO. It picks its best move out of the rest.", 0],
		"How it sees damage": ["Night Daze into Venusaur: vanilla saw 23% (lowest roll, no crit). Now it sees 42% (highest roll, with the crit).", 4],
		"Specific moves": ["Porygon-Z explodes on Snorlax, because its other attacks only do 24%. It doesn't on Venusaur, because Brain Blast already does 73%.", 6],
		"Double battles": ["A made-up one: its first Pokémon does 80% to your left and 60% to your right. Its second does 70% to your left and 30% to your right. First left + second right is 110%. First right + second left is 130%, so it goes for that.", 0]
	}
};
