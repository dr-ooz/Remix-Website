// The Trainer AI guide's text (drawn by remix_ai_guide.js, in Battle HQ). Edit the words here.
//  draft: true = only Dooz sees it (localhost dev view). Set it to false when it may go public.
//  steps: the short version at the top, in the order a trainer thinks.
//  groups: one card each. Every item: t = the bullet, v = vanilla, r = Remix, ex = example (optional),
//          list = a small list under it (optional), test: true = built, but never confirmed in a battle (tag in the dev view only).
// *text* is bold. "Walled" is explained in the intro; keep the 20% in step with the game's switch rule.
var REMIX_AI_GUIDE = {
	draft: true,
	intro: "Vanilla trainers roll dice for almost everything. Remix trainers follow rules, so you can learn them and plan around them. Click any point to see how it works.",
	walled: "*Walled* = none of its attacks can KO you or do at least 20% of your max HP.",
	steps: [
		"*First turn out with a Fake Out move?* It uses it.",
		"*Can something KO you?* It takes the KO, with priority first.",
		"*No KO?* It usually goes for its strongest attack. It may set up or use a status move instead.",
		"*Walled?* It uses a helpful status move or pivots out. If it has neither, it attacks once, then switches."
	],
	groups: [
		{title: "How it picks an attack", items: [
			{t: "It always takes the KO", test: true,
				v: "A KO only made a move more likely. Trainers could still click a status move while you were in KO range.",
				r: "If any usable attack can KO you, every move that can't is ruled out.",
				ex: "You're at 30% and it has Swords Dance and a move that does 35%. It will not set up."},
			{t: "Priority KOs come first", test: true,
				v: "It only knew a handful of moves had priority, and using them for the KO was a dice roll.",
				r: "If a priority move can KO you, it uses that over its stronger attacks, so being faster won't save you. It knows every priority move in Remix, including moves that only get priority on the first turn out.",
				list: {name: "Priority only on the first turn out", items: "Brainwave, Chatter, Crabhammer, High Horsepower, Hot N' Ready, Hyper Drill, Spirit Shackle, Steam Eruption, Stinger Missile, Thorn Thrust, Trop Kick, Water Shuriken"}},
			{t: "It likes KOs that power it up", test: true,
				v: "Only Fell Stinger was treated this way.",
				r: "If one of the moves below can KO you, it picks that over its other attacks, so it gets the boost too.",
				list: {name: "Finishing moves", items: "Belch, Bubble Ballad, Charge Beam, Fiery Dance, Finishing Blow, Flame Wheel, Petal Dance, Power-Up Punch, Rage, Rapid Spin, Scale Shot"}},
			{t: "Fake Out moves on the first turn, every time", test: true,
				v: "Fake Out was likely, not guaranteed. It could also click it later, when it fails.",
				r: "On its first turn out it always uses one if it can hit you, even over a KO. After that turn it never clicks it again until it switches out and back in. First Impression is also never used after the first turn.",
				ex: "Leading with a Ghost type stops Fake Out itself, but check the list for the other types.",
				list: {name: "Fake Out moves", items: "Ancient Impact, Blindside, Bone Club, Brainfreeze, Fake Out, Fire Lash, Flashbang, Lockdown, Nature's Madness, Outbreak, Piercing Gaze, Sand Sling, Scum Shot, Spider Web, Sugar Rush, Super Fang, Toxic Thread"}},
			{t: "Explosion and Detonate are a last resort",
				v: "They count as its strongest attacks, so it could blow up on turn 1 or when a normal move would KO.",
				r: "It won't explode if a normal attack does at least half of your current HP, or if it's the trainer's last Pokémon and you still have more. Otherwise it picks at random between exploding, a helpful status move and a pivot move, whichever it has."},
			{t: "It doesn't waste turns on moves that can't work",
				v: "A move that couldn't work was only less likely to be picked.",
				r: "Moves that would fail are ruled out, and it goes to its next best move. This covers type immunities, priority into Psychic Terrain, and moves blocked by the weather."},
			{t: "Speed-dropping attacks and Knock Off are normal attacks now", test: true,
				v: "Moves like Icy Wind and Rock Tomb were avoided when it was faster and favored when it was slower. Knock Off was avoided if you had no item.",
				r: "They're judged by their damage, like everything else. It still likes Knock Off a bit more when you're holding something."}
		]},
		{title: "How it sees damage", items: [
			{t: "It always expects its highest damage roll",
				v: "It always expected its lowest roll, so it missed KOs it could have gotten.",
				r: "If the top roll can KO you, it counts as a KO. When you check a trainer's damage in the calc, look at the highest number.",
				ex: "A move that does 88 to 104% is a KO in its eyes, even though it often leaves you alive."},
			{t: "It understands multi-hit moves",
				v: "It only counted one hit.",
				r: "2 to 5 hit moves count as 3 hits, 4 with Loaded Dice effects and 5 with Skill Link. Moves with a set number of hits count all of them."},
			{t: "It understands critical hits",
				v: "It didn't count on a crit, even for moves that always crit.",
				r: "Moves that always crit are counted as crits, so your Defense boosts and its own Attack drops don't put it off. High-crit moves count too if it has Super Luck or a Scope Lens effect. Lucky Chant on your side cancels this."},
			{t: "It never knows about your resist berry", test: true,
				v: "It already knew, and worked the berry into its damage.",
				r: "It picks its move as if the berry isn't there, so a resist berry is always a surprise."},
			{t: "It never knows about Sturdy", test: true,
				v: "It could take Sturdy into account.",
				r: "It attacks as if you don't have it. Sturdy will always get you that extra turn."},
			{t: "It respects Mold Breaker, Teravolt and Turboblaze", test: true,
				v: "Its damage check still ran into the abilities these get around.",
				r: "It knows when its own Pokémon ignores your ability, including when an item gives it that effect."}
		]},
		{title: "What it knows about your abilities", items: [
			{t: "Immunities are hidden until you show them",
				v: "It guessed one of your species' possible abilities at random, which is why it felt like a coin flip.",
				r: "It doesn't guess. Until an immunity like Levitate, Sap Sipper or Volt Absorb has been shown in battle, it attacks as if you don't have it. Once it's shown, it stops using that type on you.",
				ex: "Switching a Levitate Pokémon into a predicted Ground move works once. After that, it knows."},
			{t: "Items that give an immunity work the same way", test: true,
				v: "It never learned, so it could attack into them over and over.",
				r: "The first hit you absorb reveals the item, and the trainer's whole team remembers it."},
			{t: "Other defensive abilities are known from the start",
				v: "Also a random guess until it was shown.",
				r: "Abilities that only reduce damage, like Thick Fat or Fur Coat, are always counted. Only full immunities are hidden."}
		]},
		{title: "Status and setup moves", items: [
			{t: "It doesn't use status moves that can't work",
				v: "These were less likely, but it could still put a powder into a Grass type or burn a Fire type.",
				r: "They're ruled out completely: wrong type, already statused, blocked by terrain, or blocked by an ability you've shown.",
				ex: "With Vital Spirit hidden, it may try Sleep Powder once. After it fails, it won't try again."},
			{t: "Walled? A helpful status move comes first",
				v: "It could keep attacking for tiny damage.",
				r: "If it's walled, it uses a status move that would do something right now: screens, hazards, weather, Taunt, status and so on. Healing doesn't count, so it won't sit there and heal."},
			{t: "When walled, it only sets up if it helps",
				v: "It didn't check whether the boost would be enough.",
				r: "It checks if the boost would bring one of its attacks up to 20% of your max HP. If not, it won't bother. Boosts that only raise Speed or defenses don't count here."},
			{t: "It knows Aurora Veil works in Lunar Aura", test: true,
				v: "It only wanted Aurora Veil in hail.",
				r: "It will also use it when it, or its partner in doubles, has Lunar Aura."}
		]},
		{title: "Switching", items: [
			{t: "No more random switching", test: true,
				v: "Every healthy Pokémon on the bench got its own roll each turn to come in, so full teams switched a lot. It would also switch to counter the move it thought you'd use.",
				r: "It only switches on purpose if it's walled and someone on the bench can do at least 20% to you. It never predicts your move."},
			{t: "What it does before leaving", test: true,
				v: "It decided to switch before it even looked at its moves.",
				r: "It looks at its moves first, then goes in this order: a helpful status move, then a pivot move like U-turn or Parting Shot, then one attack if it hasn't moved since coming in. After that it switches. If every attack does nothing to you, it skips the attack and leaves right away."},
			{t: "It escapes Perish Song", test: true,
				v: "This was a dice roll.",
				r: "It always switches on the last turn of the count, if it has someone to switch to."},
			{t: "How it picks who comes in", test: true,
				v: "After a KO it used base power and type matchup. For other switches it was mostly random.",
				r: "It's always the same check now: the Pokémon with the strongest single move into you, by base power and type effectiveness. Ties go to whoever is earlier in the party.",
				ex: "It ignores STAB, stats, items and abilities here, so a weak Pokémon with a super effective move can come in over a strong one.",
				list: {name: "What counts", items: "2 to 5 hit moves count as 3 hits, moves that always crit count as 1.5x, and moves that change type (like with Aerilate) use their new type"}}
		]},
		{title: "Z-Moves", items: [
			{t: "It saves its Z-Move for when it matters", test: true,
				v: "It picked a move, then rolled for the Z-Move: 75% of the time if neutral, 80% if super effective, 25% if resisted.",
				r: "It checks in this order. If a normal move already KOs you, it saves the Z-Move. If a Z-Move can KO you, it uses it. If it has a status Z-Move that would help, it uses that. Otherwise, it only uses a Z-Move that does at least half of your current HP and beats its normal moves."}
		]},
		{title: "Double battles", items: [
			{t: "The two Pokémon work as a team", test: true,
				v: "When both targets looked equally good, the pick was a coin flip.",
				r: "It looks at every way its two Pokémon can split their attacks, then picks the one with the most total damage. Extra damage past a KO counts too."},
			{t: "It doesn't double-target", test: true,
				v: "Both could go for the same Pokémon by chance.",
				r: "Each one attacks a different target. The exceptions are when you only have one Pokémon left, or when one of them is walled by its target and has nothing helpful to do, so it hits the other one instead."},
			{t: "It only switches if it's walled by both of your Pokémon", test: true,
				v: "It used the same random switching as singles.",
				r: "If it can do real damage to either one, it stays in."}
		]},
		{title: "What hasn't changed", items: [
			{t: "Setting up when it isn't walled",
				r: "If it can't KO you and isn't walled, setup moves like Swords Dance are close to a coin flip against its strongest attack. It gets less likely when its HP is low or when it's already at +2."},
			{t: "Speed boosts when it's already faster",
				r: "It still avoids moves like Agility if it already outspeeds you."},
			{t: "Protect",
				r: "Protect still uses vanilla's dice rolls, so it's one of the few things you can't fully predict."}
		]}
	]
};
