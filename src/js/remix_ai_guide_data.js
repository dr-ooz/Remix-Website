// The Trainer AI guide's text, based on Dooz's AI notes (the pop-up is remix_ai_guide.js). Edit the words here.
//  draft: true = only Dooz sees it (localhost dev view). Set it to false when it may go public.
//  biggest: the first page. Every item: t = the bullet, n = the smaller notes under it,
//           go = the topic its header opens (a title from groups).
//  groups: one topic each. say = a line at the top, steps = a numbered list, doubles: true = a button that opens the Doubles AI calc.
//          Every item: t = the bullet, v = vanilla, r = Remix (a list = one line each).
// No long move lists: they go out of date (Dooz 2026-12-18). No unrevealed items or Pokemon either.
// The examples Dooz asked for 2026-12-28 are in remix_ai_example_data.js.
// *text* is bold. Keep the 20% in step with the game's switch rule.
var REMIX_AI_GUIDE = {
	draft: false,
	biggest: [
		{t: "It always goes for the KO if it sees one", go: "Its turn, step by step", n: ["*Never* a status or setup move instead."]},
		{t: "It always uses its strongest attack, even if several would KO", go: "Specific moves", n: [
			"Unless a *priority move* or a *finisher* also gets the KO. Then it uses that. A finisher is an attack that also raises its own stats, like Power-Up Punch or Finishing Blow.",
			"Unless it has a *Fake Out move* on its first turn out. It always starts with that."]},
		{t: "It understands multi-hit and crit moves", go: "How it sees damage", n: [
			"It picks moves by *the damage they really do*, not just the listed power.",
			"Every attack does a bit more or less each time. It counts on *the most it can do*. Vanilla (the original game) counted on the least."]},
		{t: "It's smarter about moves that won't work", go: "Moves it won't waste", n: [
			"It *never spams moves into an immunity*. Once your ability or item blocks a move, it stops using it on you.",
			"It *won't* use Water moves in Sweltering Sun, Fire moves in Stormy Seas, or priority into Psychic Terrain."]},
		{t: "If its best move is blocked, it uses its 2nd best", go: "Moves it won't waste", n: [
			"Say you're immune to it, you used Disable, or the move can't be used twice in a row. Vanilla picked a completely random move instead."]},
		{t: "Hard swapping is now consistent", go: "Hard swapping", n: [
			"A hard swap is when it switches out instead of using a move. This was *completely overhauled*, so it's easy to predict: it only does it when it's *walled*, meaning every attack does *under 20%* to you.",
			"It almost always *does one thing first*, like using a status move or attacking once."]},
		{t: "Who it sends in: it now sees multi-hit, crit and type-changing moves", go: "Switch-in AI", n: [
			"Everything else is *the same as vanilla*, so you don't have to relearn it. It still ignores what it always ignored: STAB (the bonus for moves of its own type), stats and weather."]},
		{t: "No more cheating on immunities", go: "Fairness and immunities", know: true, n: []}
	],
	// what it knows about your Pokémon: three boxes on the first page, and the three parts of "Fairness and immunities" (k of an item = the box it belongs to). Dooz 12-29
	know: {
		now: ["Knows right away", "Abilities and items that only *reduce damage*, like Thick Fat, Liquid Veil and Rock-Solid, and items that block status."],
		out: ["Has to find out", "Abilities and items that make you *immune*, and abilities that block status. Once it has seen one, it remembers."],
		never: ["Never knows", "Resist berries and Sturdy. It always attacks as if you don't have them."]
	},
	groups: [
		{title: "Its turn, step by step", say: "What a trainer's Pokémon goes through each turn, in order.", steps: [
			"*First turn out with a Fake Out move?* It uses it.",
			"*Can something KO you?* It takes the KO. Priority moves and finishers go first, then its strongest attack.",
			"*Can it do at least 20% of your max HP?* It stays in. It uses its strongest attack, or sometimes a setup or status move.",
			"*If not, it's walled:* it uses a useful status move. If it has none, it uses a pivot move (one that also switches it out, like U-turn). If it has neither, it attacks once, then swaps."
		], items: []},
		{title: "Hard swapping", say: "A hard swap is when it switches out instead of using a move. It only does this when it's *walled*: none of its attacks KO you or do at least 20% of your max HP. The one exception is the last turn of Perish Song.", items: [
			{t: "It almost always does one thing first",
				v: "It decided whether to swap before it even looked at its moves.",
				r: ["It scores its moves first, then decides. When it's walled:",
					"*Has useful status moves:* it uses them up, then swaps.",
					"*Has none:* it attacks once, then swaps."]},
			{t: "It uses a pivot move instead if it can",
				r: "A pivot move also switches the user out, like U-turn or Parting Shot. If it's walled and has no useful status move, it uses one of those instead of a hard swap."},
			{t: "When it swaps right away",
				r: ["It can't touch you at all (you're immune to every attack) and it has no useful status move.", "It's on the last turn of Perish Song."]},
			{t: "What counts as a useful status move",
				r: ["It has to do something right now. No second Reflect, no Thunder Wave on a paralyzed Pokémon.",
					"A move that raises its stats only counts if one of its attacks does over 20% afterwards.",
					"Healing never counts."]},
			{t: "It needs someone better to bring in",
				v: "Every healthy Pokémon on the bench got its own chance to come in, so Trainers with more Pokémon swapped more often.",
				r: "It only swaps if someone on the bench can do at least 20% to you. It never predicts your move."}
		]},
		{title: "Switch-in AI", say: "This is who it sends in after a KO, a pivot or a hard swap. Mostly the same as vanilla: whoever has the strongest move into you, going by base power and type matchup.", items: [
			{t: "What it still ignores",
				r: "STAB (the bonus for moves of its own type), stats, weather, terrain, and anything that makes a move stronger, like abilities and items. It only looks at the power of the move and the type matchup. If two are equally good, it sends in whoever comes first in the party."},
			{t: "It now sees multi-hit and crit moves",
				v: "It only looked at the listed base power.",
				r: ["Moves with a set number of hits count all of them.", "2 to 5 hit moves count as 3 hits.", "Moves that always crit count as 1.5x."]},
			{t: "It now sees type-changing moves",
				v: "It only looked at the move's listed type.",
				r: ["Revelation Dance and other moves that match the user's type.",
					"Abilities and items that change a move's type, like Galvanize.",
					"Natural Gift with a type berry.",
					"Not Weather Ball, since that depends on the weather."]},
			{t: "Hard swaps use the same check",
				v: "Who came in on a hard swap was mostly random.",
				r: "It picks the same way whether it's after a KO, a pivot or a hard swap."}
		]},
		{title: "Fairness and immunities", say: "What it knows about your Pokémon before you've shown it. Open a line to see how vanilla did it.", items: [
			{k: "out", t: "Immunity abilities",
				v: "It guessed one of your possible abilities at random.",
				r: "It assumes you don't have one, like Levitate or Bulletproof, until it triggers. It uses that move once, then goes to its 2nd best."},
			{k: "out", t: "Immunity items",
				v: "It never learned, so it could keep using the same move on you.",
				r: "Once one triggers, the trainer's whole team remembers it."},
			{k: "out", t: "Status-blocking abilities",
				r: "It only knows about Vital Spirit, Magic Bounce, Comatose and others once it has seen them."},
			{k: "never", t: "Resist berries",
				v: "It already knew, and worked the berry into its damage.",
				r: "It always assumes you have no berry."},
			{k: "never", t: "Sturdy",
				r: "It attacks as if you don't have it."},
			{k: "now", t: "Damage-reducing abilities",
				r: "It already knows about abilities like Thick Fat, Liquid Veil and Rock-Solid before it attacks."},
			{k: "now", t: "Damage-reducing items",
				r: "If your item cuts damage the way Thick Fat does, it already knows, even if you haven't shown it. Resist berries are the only exception."},
			{k: "now", t: "Status-blocking items",
				r: "It won't try a status move that your item blocks."},
			{t: "It respects Mold Breaker, Teravolt and Turboblaze",
				r: "It knows when its own attacks go through your ability, including when an item gives it that effect."}
		]},
		{title: "Moves it won't waste", say: "Vanilla was only less likely to pick a move that couldn't work. Now it never does.", items: [
			{t: "When its best move is blocked",
				v: "It went for a completely random move.",
				r: ["It uses its 2nd best move instead. Blocked means things like:",
					"An immunity it has seen.", "Disable or Torment.", "A move that can't be used twice in a row."]},
			{t: "It never spams into an immunity",
				r: "Once your ability or item blocks a move, it stops using that type on you. This includes all the new immunity abilities in Remix."},
			{t: "Attacks blocked by something it can see",
				r: ["Water moves in Sweltering Sun, and Fire moves in Stormy Seas.", "Priority moves in Psychic Terrain, if you're on the ground (not a Flying type or floating).", "Moves that Gravity stops."]},
			{t: "Status moves your type blocks",
				r: ["*Grass:* powder moves and Leech Seed", "*Fire:* burns", "*Electric:* paralysis", "*Ground:* Thunder Wave", "*Poison and Steel:* poison (unless it has Corrosion)", "*Dark:* status moves boosted by Prankster", "*Ghost:* trapping moves", "*Already statused:* any other major status"]},
			{t: "Status moves the terrain blocks",
				r: ["*Misty Terrain:* paralysis, burn, poison, freeze and confusion", "*Electric Terrain:* sleep and drowsiness", "Both only protect you if you're on the ground (not a Flying type or floating)."]},
			{t: "Status moves your item blocks",
				r: "Unlike abilities, it already knows about items that block status."}
		]},
		{title: "How it sees damage", items: [
			{t: "It always expects its highest damage",
				v: "It always expected its lowest damage, so it missed KOs it could have gotten.",
				r: "Every attack does a bit more or less each time. If the most it can do would KO you, it counts that as a KO. When you use the calc, look at the highest number."},
			{t: "Multi-hit moves",
				v: "It only counted one hit.",
				r: "It counts every hit. 2 to 5 hit moves count as 3 hits, or more if it has Skill Link or a Loaded Dice effect."},
			{t: "Moves that always crit",
				v: "It didn't count the crit.",
				r: ["They count as real crits, so its own Attack drops and your Defense boosts don't matter. Even at -6, it knows the move hits hard.",
					"It knows Lucky Chant stops crits, but not abilities or items that do, like Battle Armor."]},
			{t: "High-crit moves",
				r: "They count as crits too if it has Super Luck or a Scope Lens effect."}
		]},
		{title: "Specific moves", items: [
			{t: "Fake Out moves",
				r: "It always uses one on its first turn out, even over a KO, unless you're immune or blocking it. It won't use it again until it has left and come back in."},
			{t: "Priority moves",
				v: "It only knew a handful of moves had priority.",
				r: ["If one gets the KO, it uses that over a stronger attack. Sucker Punch doesn't get this.", "Moves that only have priority on the first turn out count too, but only on that turn."]},
			{t: "Finishers",
				v: "Only Fell Stinger worked this way.",
				r: "If an attack that boosts its own stats gets the KO, like Power-Up Punch or Finishing Blow, it uses that over its other attacks."},
			{t: "Explosion and Detonate",
				v: "They counted as its strongest attack, so it could explode at any time.",
				r: ["If a regular move does over half of your current HP, it uses that instead.",
					"If not, it picks at random between exploding, a useful status move and a pivot move, from the ones it has.",
					"It never explodes if it knows you're immune, or if it's the last Pokémon while you still have more."]},
			{t: "Speed control moves",
				v: "It used moves like Rock Tomb in weird spots, based on who was faster.",
				r: "They count as regular attacks."},
			{t: "Knock Off",
				v: "It never used it if you had no item, which was too easy to take advantage of.",
				r: "It counts as a regular attack when you have no item."},
			{t: "Z-Moves",
				v: "It picked a move first. Whether it became a Z-Move was up to chance.",
				r: ["It goes down this list:",
					"*A regular move gets the KO?* It saves the Z-Move.",
					"*Only a Z-Move gets the KO?* It uses the Z-Move.",
					"*It has a useful status Z-Move?* It uses that.",
					"*None of those?* It uses its strongest Z-Move if it does at least half of your current HP and beats its regular moves."]},
			{t: "Aurora Veil",
				r: "It knows this also works with Lunar Aura, not just in snow."},
			{t: "Setup moves when it isn't walled",
				r: "Same as vanilla: if it can't KO you, it's close to a coin flip between setting up and attacking. It gets less likely at low HP or once it's boosted."},
			{t: "Protect",
				r: "Same as vanilla: it's still a dice roll, so you can't fully predict it."}
		]},
		{title: "Double battles", doubles: true, say: "In doubles, its two Pokémon plan together and usually attack different targets. The Doubles AI Calc shows you what they'll do against your team.", items: [
			{t: "They split their attacks",
				v: "Both could go for the same target by chance.",
				r: "It looks at every way they can split up, then picks the one that does the most damage in total. Damage beyond what a KO needs counts too."},
			{t: "When they both attack the same Pokémon",
				r: ["You only have one Pokémon left.", "One of them is walled by its target and has no useful status move, so it hits the other one instead."]},
			{t: "When they swap",
				r: "Only if it's walled by both of your Pokémon."}
		]}
	]
};
