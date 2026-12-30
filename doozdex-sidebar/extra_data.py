"""Small data files for the sidebar, next to build_data.py (which runs this at its end):
  ability_moves.json  ability -> the moves it affects [{does, rule, moves}] or [{does, rule, tbd}] while the game's flag isn't set
  other_items.json    the items worth showing that aren't signature items: {icon, desc, g (its group), buffed, mon (its changed text names a Pokemon)}
                      which ones and in which group: remix-data/item_groups.txt
  item_locations.json, type_changes.json   from remix-data
  ability_groups.json ability -> {g: New / Buffed / ..., was: its old name, before: its old text}, from remix-data/ability_groups.txt
Only reads the game (type table, original item texts). Run alone:  python doozdex-sidebar/extra_data.py
"""
import json, os, re, sys, unicodedata
HERE = os.path.dirname(os.path.abspath(__file__))
CALC = os.path.join(HERE, "..")
RD = os.path.join(CALC, "remix-data")
OUT = os.path.join(CALC, "src", "doozdex-sidebar")
GAME = "D:/3ds Hacking Stuff/PackEnglishV9/PackEnglishV9/"
sys.path.insert(0, os.path.join(CALC, "tools"))
read = lambda p: json.load(open(p, encoding="utf8"))
key = lambda s: re.sub(r"[^a-z0-9]", "", unicodedata.normalize("NFD", s).lower())
def write(name, d):
    with open(os.path.join(OUT, name), "w", encoding="utf8") as f:
        json.dump(d, f, ensure_ascii=False, separators=(",", ":"))

# ---- moves per ability ----
ts = open(os.path.join(CALC, "calc", "src", "data", "remix_moves.ts"), encoding="utf8").read()
table = json.loads(ts[ts.index("= {") + 2:].rstrip().rstrip(";"))
side = {m["name"]: m for m in read(os.path.join(OUT, "data.json"))["moves"].values()}
MOVES = {n: t for n, t in table.items() if n in side and not t.get("isZ") and side[n].get("desc") != "Doesn't exist."
         and not n.startswith("OLD ") and n != "Struggle" and not 622 <= side[n]["num"] <= 658}
for n, t in MOVES.items(): t["acc"] = side[n]["acc"]
hits = lambda f: sorted(n for n, t in MOVES.items() if f(t))
att = lambda t: t["category"] != "Status"
of = lambda *ty: (lambda t: att(t) and t["type"] in ty)
flag = lambda *k: (lambda t: any(t.get(x) or (t.get("remix") or {}).get(x) for x in k))
prio = lambda t: att(t) and t.get("priority", 0) > 0
drain = lambda t: bool(t.get("drain"))
T = {}
def rule(names, does, text, f, tbd=False):
    for n in names.split(","):
        T.setdefault(n, []).append((does, text, f, tbd))
for a, ty in (("Overgrow", "Grass"), ("Blaze", "Fire"), ("Torrent", "Water"), ("Flash Fire", "Fire"), ("Levitate", "Flying"),
              ("Liquid Veil", "Water"), ("Seaweed", "Grass"), ("Corrosion", "Poison"), ("Toxic Boost", "Poison"), ("Star Power", "Flying")):
    rule(a, "Boosts", f"{ty} attacks", of(ty))
rule("Titanic", "Boosts", "Ice, Rock and Steel attacks", of("Ice", "Rock", "Steel"))
rule("Steelworker", "Boosts", "Steel and Fire attacks", of("Steel", "Fire"))
rule("Lunar Aura", "Boosts", "Fairy, Dark, Ghost and Psychic attacks, Surf and Draco Meteor", of("Fairy", "Dark", "Ghost", "Psychic"))
rule("Neurotoxin", "Super effective on Psychic", "Poison attacks", of("Poison"))
rule("Ectoplasm", "Turns into Ghost", "Poison attacks", of("Poison"))
for a, ty in (("Refrigerate", "Ice"), ("Pixilate", "Fairy"), ("Aerilate", "Flying"), ("Galvanize", "Electric"), ("Incinerate", "Fire"),
              ("Dragonize", "Dragon"), ("Petrify", "Rock"), ("RKS System", "its Memory's type"), ("Trifecta", "Fire, Ice or Electric")):
    rule(a, f"Turns into {ty}", "Normal attacks", of("Normal"))
# never miss (accuracy 101 in the game): priority, pivot and more
rule("Hustle", "Never miss, even with Hustle", "physical attacks", lambda t: t["category"] == "Physical" and t["acc"] > 100)
rule("Technician", "Boosts", "attacks with 60 power or less", lambda t: att(t) and 0 < t["bp"] <= 60)
rule("Tough Claws", "Boosts", "contact moves", flag("makesContact"))
rule("Reckless", "Boosts", "recoil moves", lambda t: bool(t.get("recoil")) or t.get("hasCrashDamage"))
rule("Sheer Force", "Boosts", "attacks with an extra effect", lambda t: att(t) and bool(t.get("secondaries")))
rule("Skill Link", "Always the most hits", "moves that hit 2 to 5 times", lambda t: isinstance(t.get("multihit"), list))
rule("Prankster", "+1 priority", "status moves", lambda t: not att(t))
rule("Gale Wings", "+1 priority", "Flying moves", lambda t: t["type"] == "Flying")
rule("Dazzling,Swiftness,Elegance", "Blocks", "priority attacks", prio)
rule("Liquid Ooze", "Hurts the user", "draining moves", drain)
# lists that come from move flags Dooz sets in the game: TBD until there are some (they fill in by themselves)
rule("Iron Fist", "Boosts", "punching moves", flag("isPunch"), True)
rule("Strong Jaw,Bloodbath", "Boosts", "biting moves", flag("isBite"), True)
rule("Bloodbath", "Boosts", "Water attacks", of("Water"))
rule("Sharpness", "Boosts", "sharp moves", flag("isSlicing"), True)
rule("Mega Launcher", "Boosts", "projectile moves", flag("isPulse"), True)
rule("Showstopper", "Boosts", "elegant, flashy, dance and light moves", flag("showstopper"), True)
rule("Amplifier", "Boosts", "sound moves", flag("isSound"), True)
rule("Wind Rider", "Boosts and is immune to", "wind moves", flag("isWind"), True)
rule("Soundproof", "Blocks", "sound moves", flag("isSound"), True)
rule("Bulletproof", "Not very effective at most", "bomb, bullet, ball and blast moves", flag("isBullet"), True)
rule("Dancer", "Copies", "dance moves", flag("dance"), True)
rule("Rapid Fire", "+3 priority", "moves that hit 3+ times, explosions and more", flag("rapidfire"), True)
# abilities whose list only shows moves that some Pokemon with the ability can learn. Dooz: add "Hustle" once it is final
# who gets the ability and which moves they learn.
ONLY_LEARNABLE = set()
def learnable(ability):
    return {m[0] for p in read(os.path.join(OUT, "data.json"))["pokedex"].values() if ability in p["abilities"] for m in p["learntMoves"]}
known = read(os.path.join(OUT, "abilities.json"))
# Dooz's lists that aren't in the game yet (his own page, "Not decided yet" stays out): shown as coming until the game has the flags
PLAN, plan_at = {}, os.path.join(CALC, "..", "..", "Notes 12-26", "Move flags", "Move flags, final lists.txt")
if os.path.exists(plan_at):
    names_ok = {key(n): n for n in MOVES}
    for m in re.finditer(r"^== (.+?) \(flag.*\n(.+)", open(plan_at, encoding="utf-8-sig").read(), re.M):
        l = [x.strip() for x in m[2].split(",")]
        if m[1] == "SOUND" and "Aeroblast" in l: l.remove("Aeroblast")   # Dooz, December 29: "Aeroblast no" (his page still says yes)
        for x in l:
            if key(x) not in names_ok: print("  move flags list,", m[1] + ":", x, "is not a move")
        PLAN[m[1].title()] = sorted(names_ok[key(x)] for x in l if key(x) in names_ok)
LIST_OF = {"Iron Fist": "Punch", "Strong Jaw": "Bite", "Bloodbath": "Bite", "Sharpness": "Sharpness", "Mega Launcher": "Mega Launcher", "Showstopper": "Showstopper",
           "Amplifier": "Sound", "Soundproof": "Sound", "Wind Rider": "Wind", "Bulletproof": "Bulletproof", "Dancer": "Dance", "Rapid Fire": "Rapid Fire"}
out = {}
for a, rules in T.items():
    if a not in known: print("  no such ability in Remix, left out:", a); continue
    for does, text, f, tbd in rules:
        names = hits(f)
        if a == "Lunar Aura": names = sorted(set(names) | {n for n in ("Surf", "Draco Meteor") if n in MOVES})
        if a in ONLY_LEARNABLE:
            can = learnable(a)
            names = [n for n in names if key(n) in can]
        e = {"does": does, "rule": text}
        if tbd and len(names) * 2 < max(6, len(PLAN.get(LIST_OF.get(a), []))):
            e["tbd"] = 1
            if PLAN.get(LIST_OF.get(a)): e["soon"] = PLAN[LIST_OF[a]]
        else: e["moves"] = names
        out.setdefault(a, []).append(e)
write("ability_moves.json", out)

# ---- move groups for the sidebar's move search ("two-turn", "punch", "slicing"): same flags as above, so they follow the game ----
# words = what else people type for it. MOVEDEX = extra words for the MoveDex's own categories
EX = read(os.path.join(RD, "move_extras.json"))
says = lambda n, r: re.search(r, side[n].get("desc", ""), re.I)
def two_turn(n): return "charge" in EX[str(side[n]["num"])].get("flags", []) and says(n, r"\b(a|1st|first|2nd|next) turn\b|on the (2nd|second)")
GROUPS = [
    ("Two-Turn Moves", "2 turn,charging,charge turn,charges first", [n for n in MOVES if two_turn(n)]),
    ("Punching Moves", "punches,fist,iron fist", hits(flag("isPunch")), "Punch"),
    ("Biting Moves", "bites,fangs,jaw,strong jaw", hits(flag("isBite")), "Bite"),
    ("Sharp Moves", "sharpness,slicing,piercing,slashing,cutting,blades,stabbing", hits(flag("isSlicing")), "Sharpness"),
    ("Sound Moves", "noise,music,amplifier,soundproof", hits(flag("isSound")), "Sound"),
    ("Ball and Bomb Moves", "bombs,bullets,blasts,bulletproof", hits(flag("isBullet")), "Bulletproof"),
    ("Projectile Moves", "pulse,aura,launcher,mega launcher", hits(flag("isPulse")), "Mega Launcher"),
    ("Showstopper Moves", "flashy,elegant,light moves", hits(flag("showstopper")), "Showstopper"),
    ("Rapid Fire Moves", "", hits(flag("rapidfire")), "Rapid Fire"),
    ("Wind Moves", "windy,wind rider", hits(flag("isWind")), "Wind"),
    ("Dance Moves", "dancing,dancer", hits(flag("dance")), "Dance"),
    ("Contact Moves", "touching,tough claws,rocky helmet", hits(flag("makesContact"))),
    ("Flinching Moves", "flinches", [n for n in MOVES if says(n, r"\bflinch")]),
    ("Moves That Never Miss", "cant miss,sure hit,always hits", [n for n in MOVES if att(MOVES[n]) and side[n]["acc"] > 100]),
]
MOVEDEX = {"Recovery Moves": "healing,heals", "HP Draining Attacks": "healing,heals,life steal", "Pivot Moves": "switching,switch out", "50% Crit Rate Moves": "critical hits,crits",
           "Setup Moves": "boosting,stat boosts,buffs", "Debuffing Moves": "stat drops,lower stats", "Entry Hazards": "spikes,stealth rock", "Trapping Moves": "binding",
           "Weather Interactions & Terrain Interactions": "rain,sun,snow,sandstorm", "Reliable Burning Moves": "burns", "Reliable Paralyzing Moves": "paralysis,paralyzes", "Reliable Poisoning Moves": "poisons"}
def group(n, ws, ms, plan=""):
    soon = plan in PLAN and len(ms) * 2 < len(PLAN[plan])   # "(coming)" only while most of the list isn't in the game
    return {"name": n + (" (coming)" if soon else ""), "words": [w for w in ws.split(",") if w], "moves": [key(m) for m in sorted(PLAN[plan] if soon else ms)]}
write("move_groups.json", {"groups": [g for g in (group(*x) for x in GROUPS) if len(g["moves"]) > 2],
                           "words": {n: w.split(",") for n, w in MOVEDEX.items()}})

# ---- every other item ----
descs, sig = read(os.path.join(RD, "item_descs.json")), read(os.path.join(RD, "signature_items.json"))
js = open(os.path.join(CALC, "src", "js", "remix_item_icons.js"), encoding="utf8").read()
icons = json.loads(re.search(r"REMIX_ITEM_ICON_IDS = (\{.*?\});", js).group(1))
from refresh_ability_names import garc_files, text_lines, clean
was = {}
try:
    g, h = garc_files(GAME + "Vanilla USun/romfs/a/0/3/2"), garc_files(GAME + "!Remix Files/romfs/a/0/3/2")
    for n, a, b in zip(text_lines(h[40]), text_lines(g[39]), text_lines(h[39])):
        was.setdefault(clean(n).strip(), key(clean(a)) == key(clean(b)))
except OSError as e: print("  original item texts not found, every text that names a Pokemon counts as new:", e)
mons = sorted({p["name"].split("-")[0] for p in read(os.path.join(OUT, "data.json"))["pokedex"].values()} - {"Type"}, key=len, reverse=True)
mon_re = re.compile(r"\b(" + "|".join(map(re.escape, mons)) + r")(?![a-z])")
buffed = [l.strip() for l in open(os.path.join(RD, "buffed_items.txt"), encoding="utf8") if l.strip() and l[0] != "#"]
GROUP = {}   # item -> its group, in the file's order
for l in open(os.path.join(RD, "item_groups.txt"), encoding="utf8"):
    l = l.strip()
    if l.startswith("== "): g_now = l[3:]
    elif l and l[0] != "#":
        if l in GROUP: print("  item_groups.txt:", l, "is in there twice")
        GROUP[l] = g_now
        if l not in descs: print("  item_groups.txt:", l, "is not an item in the game")
items, new = {}, []
for n, d in descs.items():
    if n in sig or n == "None" or n.startswith(("OLD ", "???")) or re.match(r"(TM|HM)\d", n) or not re.search(r"[A-Za-z]{3}", d): continue
    if n not in GROUP: new.append(n)
    if GROUP.get(n, "Not sure yet") == "Hidden": continue
    items[n] = {"icon": icons.get(key(n)), "desc": d, "g": GROUP.get(n, "Not sure yet")}
    if n in buffed: items[n]["buffed"] = 1
    if not was.get(n) and mon_re.search(n + " " + d): items[n]["mon"] = 1
for n in buffed:
    if n not in items and GROUP.get(n) != "Hidden": print("  buffed_items.txt:", n, "is a signature item already" if n in sig else "is not an item in the game")
if new: print("  not in item_groups.txt yet, shown under Not sure yet:", new)
at = list(GROUP)
items = dict(sorted(items.items(), key=lambda x: at.index(x[0]) if x[0] in GROUP else 1e4))
write("other_items.json", items)
write("item_locations.json", {k: v for k, v in read(os.path.join(RD, "item_locations.json")).items() if k[0] != "_"})

# ---- the Ability list: Dooz's groups (http://localhost:8765/ability-list). "Not sure yet" and "Hidden" never leave this PC ----
info, groups, g_now = read(os.path.join(RD, "ability_info.json")), {}, ""
for l in open(os.path.join(RD, "ability_groups.txt"), encoding="utf8"):
    l = l.strip()
    if l.startswith("== "): g_now = l[3:]
    elif l and l[0] != "#" and g_now not in ("Not sure yet", "Hidden"):
        if l not in known: print("  ability_groups.txt:", l, "is not an Ability in the game"); continue
        i, e = info.get(l, {}), {"g": g_now}
        if g_now == "New name, same effect" and i.get("was"): e["was"] = i["was"]
        if g_now in ("Buffed", "Reworked") and i.get("wasText"): e["before"] = i["wasText"]
        groups[l] = e
write("ability_groups.json", groups)

# ---- type chart changes: against the calc's rules and the game's own table (code.bin) ----
ch = read(os.path.join(RD, "type_chart_changes.json"))["changes"]
src = open(os.path.join(CALC, "calc", "src", "data", "types.ts"), encoding="utf8").read()
block = re.search(r"const SM = extend\(true, \{\}, XY, \{(.*?)\n\}\);", src, re.S).group(1)
calc = {(a, d): float(v) for a, body in re.findall(r"(\w+): \{(.*?)\}", block, re.S) for d, v in re.findall(r"(\w+): ([\d.]+)", body)}
if calc != {(c["attack"], c["defend"]): float(c["now"]) for c in ch}: print("  WARNING type_chart_changes.json doesn't match the calc's chart (calc/src/data/types.ts):", calc)
G = ["Normal", "Fighting", "Flying", "Poison", "Ground", "Rock", "Bug", "Ghost", "Steel", "Fire", "Water", "Grass", "Electric", "Psychic", "Ice", "Dragon", "Dark", "Fairy"]
start = bytes([4] * 5 + [2, 4, 0, 2] + [4] * 9)
def chart(p):
    b = open(GAME + p + "/ExtractedExeFS/.code.bin", "rb").read(); i = b.find(start)
    return {(G[k // 18], G[k % 18]): b[i + k] / 4 for k in range(324)} if i >= 0 else {}
extra = []
try:
    new, old = chart("!Remix Files"), chart("Vanilla USun")
    if new and old:
        for c in ch: c["inGame"] = new[c["attack"], c["defend"]] == c["now"]
        extra = [{"attack": a, "defend": d, "was": old[a, d], "now": v} for (a, d), v in new.items() if v != old[a, d] and (a, d) not in calc]
except OSError as e: print("  game type table not read:", e)
# Dooz's texts for them (remix-data/type_chart_text.txt): [top], [top short], and [key], [key short] per row
sec, cur = {}, None
for l in open(os.path.join(RD, "type_chart_text.txt"), encoding="utf8"):
    l = l.strip()
    if l.startswith("#") or not l: continue
    if re.fullmatch(r"\[.+\]", l): cur = sec.setdefault(l[1:-1], [])
    elif cur is not None: cur.append(l)
rows, KEYS = [], {("Poison", 2): "poison", ("Bug", 1): "bug", ("Bug", 0.5): "rock", ("Ice", 0): "ice"}
for c in ch:
    k = KEYS[c["attack"], c["now"]]; r = next((r for r in rows if r["key"] == k), None)
    if r: r["defend"].append(c["defend"])
    else: rows.append({"key": k, "attack": c["attack"], "defend": [c["defend"]], "was": c["was"], "now": c["now"], "short": sec[k + " short"][0], "text": sec[k]})
write("type_changes.json", {"changes": [{x: v for x, v in c.items() if x != "why"} for c in ch], "onlyInGame": extra, "text": {"top": sec["top"], "topShort": sec["top short"][0], "rows": rows}})
print("extra_data:", len(out), "abilities,", len(items), "other items,", sum("buffed" in i for i in items.values()), "buffed,", len(ch), "type changes")
if __name__ == "__main__" and "-v" in sys.argv:
    for a, r in out.items(): print(a, [(e["does"], e["rule"], len(e.get("moves", [])) or "TBD", e.get("moves", [])[:5]) for e in r])
    print([n for n, i in items.items() if "mon" in i]); print([n for n, i in items.items() if not i["icon"]][:60]); print(ch, extra)
