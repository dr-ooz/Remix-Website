"""Boss teams made on the site -> the game's Trainer files, in both copies (!Remix Files and the Citra mods folder).

    python tools/trainer_team.py            self-test, writes nothing: every Trainer read and packed again must give the same bytes
    (the page uses it through tools/dev_server.py, route /__trainer, only on this computer)

Dooz's OK for writing to the game: December 29. Every save: both copies the same, Citra and pk3DS closed, the install turn taken
("Notes 12-26/Install turn.txt"), backup in !Remix Files/Backups/SentFromSite_..., new files read back before and after.
Which boss has which slot: "Remix Website/Boss teams/boss slots.txt". Level, order and status: "Notes 12-26/Boss plan.txt" (only read).
"Remix Website/Boss teams/teams before each save.json": what every slot held before each save, for "Go back one save".

a/1/0/6, 20 bytes per Trainer: 0 class, 2 double, 3 number of Pokémon, 4 four items (u16), 12 AI bits (u32), 16 heals you after, 17 money
a/1/0/7, 32 bytes per Pokémon: 0 gender (bits 0-1) + Ability slot (bits 4-5), 1 nature, 2 EVs HP Atk Def SpA SpD Spe,
         8 IVs, 5 bits each: HP Atk Def Spe SpA SpD, bit 30 shiny; 14 level, 16 species, 18 form, 20 item, 24 four moves (u16)

Shared with the story scripts (StoryTests/team_lib.py): they leave a slot alone when its TEAM differs from their placeholder, and they
own the Trainer class (byte 0) and the name. So this never touches those two, and refuses a save their check could not notice.
"""
import hashlib, json, os, shutil, struct, subprocess, sys, threading, time

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.normpath(os.path.join(HERE, ".."))
sys.path.insert(0, HERE)
from refresh_ability_names import clean, garc_files, text_lines   # noqa: E402
from send_to_game import MODS, PERS, REMIX, Stop, data, rebuild, rows_index, running   # noqa: E402

BASE = "D:/Remix Hex Editing"
TEAMS = os.path.normpath(os.path.join(ROOT, "..", "Boss teams"))
SLOTS, HISTORY = os.path.join(TEAMS, "boss slots.txt"), os.path.join(TEAMS, "teams before each save.json")
TURN = BASE + "/Notes 12-26/INSTALLING NOW"
WORDS_FROM, TEST = REMIX, os.environ.get("TRAINER_TEST")   # a folder with copies (remix/romfs/..., mods/romfs/...): tests never touch the game
if TEST:
    REMIX, MODS, HISTORY, TURN = TEST + "/remix/romfs", TEST + "/mods/romfs", TEST + "/history.json", TEST + "/INSTALLING NOW"
PLAN, FROZEN = BASE + "/Notes 12-26/Boss plan.txt", BASE + "/StoryTests/placeholder teams"
PAIRS = {19, 523, 527, 546, 241, 442, 91, 150, 349, 403, 127, 128, 281, 287, 329, 353}   # two Trainers side by side: each stays "single", double is untested there (story chat, 12-28)
# written by older scripts that don't have team_lib's check: saving is fine, but their "off" then refuses or may not know the team
OLDER = {227: "Ryuki's gate scene", 442: "the Faba and Colress scene", 88: "the Memorial Hill scene", 485: "the Trainers' School", 486: "the Trainers' School", 487: "the Trainers' School"}
MOVED = "Moved or gone in the boss plan"
INFO, TEAM = "a/1/0/6", "a/1/0/7"
NATURES = ("Hardy Lonely Brave Adamant Naughty Bold Docile Relaxed Impish Lax Timid Hasty Serious Jolly Naive Modest Mild Quiet Bashful "
           "Rash Calm Gentle Sassy Careful Quirky").split()
IVS = ("hp", "at", "df", "sp", "sa", "sd")
EVS = ("hp", "at", "df", "sa", "sd", "sp")
LOCK = threading.Lock()
WORDS = {}   # names and Pokémon data, read once per start of the server


def unpack(info, team):
    out = {"doubles": info[2] == 1, "items": list(struct.unpack_from("<4H", info, 4)), "ai": struct.unpack_from("<I", info, 12)[0],
           "heal": info[16] == 1, "money": info[17], "team": []}
    for k in range(0, len(team), 32):
        e = team[k:k + 32]
        iv = struct.unpack_from("<I", e, 8)[0]
        level, num, form, item = struct.unpack_from("<4H", e, 14)
        out["team"].append({"num": num, "form": form, "level": level, "item": item, "gender": e[0] & 3, "ability": e[0] >> 4 & 3,
                            "nature": e[1], "shiny": bool(iv >> 30 & 1), "ivs": {s: iv >> 5 * i & 31 for i, s in enumerate(IVS)},
                            "evs": dict(zip(EVS, e[2:8])), "moves": list(struct.unpack_from("<4H", e, 24))})
    return out


def pack(t, old):
    """-> (a/1/0/6 entry, a/1/0/7 entry). The Trainer class and every byte we don't know stay as they are in `old`"""
    d = bytearray(old)
    d[2], d[3], d[16], d[17] = int(t["doubles"]), len(t["team"]), int(t["heal"]), t["money"]
    struct.pack_into("<4H", d, 4, *t["items"])
    struct.pack_into("<I", d, 12, t["ai"])
    out = b""
    for m in t["team"]:
        iv = sum(m["ivs"][s] << 5 * i for i, s in enumerate(IVS)) | int(m["shiny"]) << 30
        out += struct.pack("<BB6BIH4HH4H", m["gender"] | m["ability"] << 4, m["nature"], *[m["evs"][s] for s in EVS], iv, 0,
                           m["level"], m["num"], m["form"], m["item"], 0, *m["moves"])
    return bytes(d), out


def words():
    key = [os.path.getmtime(os.path.join(WORDS_FROM, g)) for g in ("a/0/3/2", PERS, "a/0/1/3")]
    if WORDS.get("key") == key:
        return WORDS
    text = garc_files(os.path.join(WORDS_FROM, "a/0/3/2"))
    pers, learn = garc_files(os.path.join(WORDS_FROM, PERS)), garc_files(os.path.join(WORDS_FROM, "a/0/1/3"))
    ren = data("species_renames.json")
    names = [str(a[0]).replace("’", "'") for a in data("abilities.json")]
    mons = []
    for d, (num, form, idx) in zip(data("pokedex.json"), rows_index(pers, data("pokedex.json"))):
        raw = d["species"] + ("-" + d["form"].replace(" ", "-") if d.get("form") else "")
        b = pers[idx]
        ab = [names[x - 1] if 0 < x <= len(names) else "" for x in b[0x18:0x1B]]
        lv = [struct.unpack_from("<hh", learn[idx], k) for k in range(0, len(learn[idx]) - 3, 4)] if idx < len(learn) else []
        mons.append({"num": num, "form": form, "name": ren.get("rename", {}).get(raw, raw), "ab": ab, "sex": b[0x12],
                     "lv": [x for x in lv if x[0] > 0], "hide": raw in ren.get("remove", []) or (d.get("form") or "").startswith(("Mega", "Primal"))})
    items = [clean(x) for x in text_lines(text[40])]
    WORDS.update(key=key, mons=mons, items=[x if x.strip("? —-") else "" for x in items],
                 moves={str(m["num"]): m["name"].replace("’", "'") for m in data("moves.json") if m.get("name")},
                 names=[clean(x) for x in text_lines(text[110])], classes=[clean(x) for x in text_lines(text[111])], natures=NATURES)
    return WORDS


def path(g):
    return os.path.join(REMIX, g)


def history():
    """[{"when", "teams": {slot: [a/1/0/6 hex, a/1/0/7 hex] before that save}, "after": the same after it}], oldest first"""
    if not os.path.exists(HISTORY):
        return []
    with open(HISTORY, encoding="utf8") as f:
        return json.load(f)


def remember(h):
    with open(HISTORY + ".tmp", "w", encoding="utf8") as f:
        json.dump(h, f, indent=0)
    os.replace(HISTORY + ".tmp", HISTORY)


def last_save(slot, h=None):
    """the newest save of this slot, if the game still holds what it wrote"""
    return next((x for x in reversed(history() if h is None else h) if str(slot) in x["teams"]), None)


def stamp(info, team):
    return hashlib.md5(info + team).hexdigest()


def frozen(slot, g, kind):
    p = "%s/%d_%s_%s.bin" % (FROZEN, slot, g[-1], kind)
    if not os.path.exists(p):
        return None
    with open(p, "rb") as f:
        return f.read()


def load(slot, info=None, team=None):
    if info is None:
        a, b = garc_files(path(INFO)), garc_files(path(TEAM))
        if not 0 < slot < len(a):
            raise Stop("There is no Trainer %d in the game." % slot)
        info, team = a[slot], b[slot]
    w = words()
    kind = ("placeholder" if team == frozen(slot, TEAM, "placeholder") else "empty" if team == frozen(slot, TEAM, "before") or
            (len(team) == 32 and struct.unpack_from("<HH", team, 14) == (5, 734) and not any(team[24:])) else "team")
    name = w["names"][slot] if slot < len(w["names"]) else ""
    return dict(unpack(info, team), slot=slot, stamp=stamp(info, team), kind=kind, pair=slot in PAIRS,
                back=(last_save(slot) or {}).get("when", ""), note="An older script (%s) also writes this Trainer. Once you save a team here, that scene can't simply be switched off." % OLDER[slot] if slot in OLDER else "", name="" if "뷿" in name else name,
                cls=w["classes"][info[0]] if info[0] < len(w["classes"]) else "")


def check(t):
    """the team as clean numbers, or a Stop that says what is wrong"""
    w = words()
    known = {(m["num"], m["form"]): m for m in w["mons"]}

    def num(v, lo, hi, what):
        if isinstance(v, bool) or not isinstance(v, int) or not lo <= v <= hi:
            raise Stop("%s has to be a whole number from %d to %d." % (what, lo, hi))
        return v
    if not 1 <= len(t["team"]) <= 6:
        raise Stop("A team has 1 to 6 Pokémon.")
    if len(t["items"]) != 4:
        raise Stop("A Trainer has four item places.")
    out = {"doubles": bool(t["doubles"]), "heal": bool(t["heal"]), "money": num(t["money"], 0, 255, "Money"), "ai": num(t["ai"], 0, 0x1FF, "AI"),
           "items": [num(x, 0, len(w["items"]) - 1, "A Trainer item") for x in t["items"]], "team": []}
    for i, m in enumerate(t["team"]):
        who = "Pokémon %d: " % (i + 1)
        if not known.get((m["num"], m["form"])) and not m.get("kept"):
            raise Stop(who + "pick a Pokémon from the list.")
        for mv in m["moves"]:
            if mv and str(mv) not in w["moves"]:
                raise Stop(who + "there is no move number %s." % mv)
        used = [x for x in m["moves"] if x]
        if len(m["moves"]) != 4 or len(set(used)) < len(used):
            raise Stop(who + "it has the same move twice.")
        out["team"].append({"num": num(m["num"], 1, 9999, who + "species"), "form": num(m["form"], 0, 255, who + "form"),
                            "level": num(m["level"], 1, 100, who + "level"), "item": num(m["item"], 0, len(w["items"]) - 1, who + "item"),
                            "gender": num(m["gender"], 0, 2, who + "gender"), "ability": num(m["ability"], 0, 3, who + "Ability slot"),
                            "nature": num(m["nature"], 0, 24, who + "nature"), "shiny": bool(m["shiny"]),
                            "ivs": {s: num(m["ivs"][s], 0, 31, who + "every IV") for s in IVS},
                            "evs": {s: num(m["evs"][s], 0, 252, who + "every EV") for s in EVS},
                            "moves": used + [0] * (4 - len(used))})   # no gaps: the game stops at the first empty move
    if out["doubles"] and len(out["team"]) < 2:
        raise Stop("A Double Battle needs at least 2 Pokémon.")
    return out


def ready():
    """why nothing can be written right now, or """""
    busy = [] if TEST else running()
    if busy:
        return "Close %s first, then save again. What you typed stays here." % " and ".join(busy)
    for g in (INFO, TEAM):
        with open(os.path.join(REMIX, g), "rb") as a, open(os.path.join(MODS, g), "rb") as b:
            if a.read() != b.read():
                return "The Citra mods folder and !Remix Files have different Trainer files, so nothing was saved. Did you change Trainers in pk3DS? Ask Claude to sync them first (sync_check.py)."
    return ""


def write(slots, make):
    """make(old a/1/0/6 entries, old a/1/0/7 entries) -> {file: {slot: bytes}}; written to both copies of the game, or to none"""
    try:
        os.mkdir(TURN)
    except FileExistsError:
        raise Stop("Something else is being installed into the game right now. Try again in a minute. What you typed stays here.")
    try:
        why = ready()
        if why:
            raise Stop(why)
        old = {g: garc_files(path(g)) for g in (INFO, TEAM)}   # read fresh, now that nobody else writes
        new, was, out = make(old[INFO], old[TEAM]), {}, {}
        for g in (INFO, TEAM):
            with open(path(g), "rb") as f:
                was[g] = f.read()
            out[g] = rebuild(path(g), new[g])
            for base in (REMIX, MODS):
                with open(os.path.join(base, g) + ".new", "wb") as f:
                    f.write(out[g])
            now = garc_files(path(g) + ".new")
            if len(now) != len(old[g]) or any(now[i] != new[g].get(i, old[g][i]) for i in range(len(now))):
                raise Stop("The new Trainer file did not read back right, so nothing was saved.")
        backup = os.path.join(os.path.dirname(os.path.abspath(REMIX)), "Backups", "SentFromSite_%s_Trainer_%d" % (time.strftime("%Y-%m-%d_%H%M%S"), slots[0]))
        n = 1
        while os.path.exists(backup + (" %d" % n if n > 1 else "")):   # two saves in one second
            n += 1
        backup += " %d" % n if n > 1 else ""
        os.makedirs(backup)
        for g in (INFO, TEAM):
            shutil.copy2(path(g), os.path.join(backup, g.replace("/", "_")))
        try:
            for g in (INFO, TEAM):
                for base in (REMIX, MODS):
                    os.replace(os.path.join(base, g) + ".new", os.path.join(base, g))
            for g in (INFO, TEAM):
                for base in (REMIX, MODS):
                    with open(os.path.join(base, g), "rb") as f:
                        if f.read() != out[g]:
                            raise OSError("not the same after writing")
        except OSError as e:   # all or nothing: both files belong together
            for g in (INFO, TEAM):
                for base in (REMIX, MODS):
                    with open(os.path.join(base, g), "wb") as f:
                        f.write(was[g])
            raise Stop("Windows did not let me write the Trainer files (%s), so the old ones are back." % e)
        return {str(i): [old[INFO][i].hex(), old[TEAM][i].hex()] for i in slots}, {str(i): [new[INFO][i].hex(), new[TEAM][i].hex()] for i in slots}
    finally:
        for g in (INFO, TEAM):
            for base in (REMIX, MODS):
                if os.path.exists(os.path.join(base, g) + ".new"):
                    os.remove(os.path.join(base, g) + ".new")
        os.rmdir(TURN)


def site():
    """the calc and the boss guide read the Trainers again (nothing in the game changes)"""
    if TEST:
        return {"ok": True}
    for cmd in ([sys.executable, "tools/export_trainers.py", REMIX], [sys.executable, "tools/trainer_banners.py"], ["node", "tools/build_remix_trainers.js"],
                ["node", "tools/quick_dist.js", "js/remix_guide_data.js", "js/data/sets/gen7.js", "js/remix_trainer_art.js"]):
        r = subprocess.run(cmd, cwd=ROOT, capture_output=True, text=True, encoding="utf8", errors="replace", stdin=subprocess.DEVNULL)
        if r.returncode:
            raise Stop("The team is in the game, but the boss guide could not be updated (%s). %s" % (cmd[1], (r.stderr or r.stdout)[-300:]))
    return {"ok": True}


def save(slot, t, was):
    a, b = garc_files(path(INFO)), garc_files(path(TEAM))
    if not 0 < slot < len(a):
        raise Stop("There is no Trainer %d in the game." % slot)
    if stamp(a[slot], b[slot]) != was:
        raise Stop("This Trainer was changed somewhere else since you opened it. Open it again first.")
    before = unpack(a[slot], b[slot])["team"]
    keep = {(m["num"], m["form"]) for m in before}
    for m in t["team"]:
        m["kept"] = (m["num"], m["form"]) in keep   # a form the site doesn't list may stay, but not be added
    t = check(t)
    if slot in PAIRS and t["doubles"] != (a[slot][2] == 1):
        raise Stop("This boss fights side by side with a second Trainer, so the Single or Double setting has to stay as it is.")
    info, team = pack(t, a[slot])
    for kind in ("placeholder", "before"):   # see "Shared with the story scripts"
        f = frozen(slot, INFO, kind)
        if team == frozen(slot, TEAM, kind) and f and info[1:] != f[1:]:
            raise Stop("The six Pokémon are still exactly the placeholder team of the story fight. Change at least one thing on a Pokémon too, "
                       "or the story script will put its own AI, items and money back.")
    mine = [slot] + [i for i in copies().get(slot, []) if i < len(a)]

    def make(a, b):
        if stamp(a[slot], b[slot]) != was:
            raise Stop("This Trainer was changed somewhere else since you opened it. Open it again first.")
        return {INFO: {i: a[i][:1] + info[1:] for i in mine}, TEAM: {i: team for i in mine}}   # every copy keeps its own Trainer class
    before, after = write(mine, make)
    remember(history() + [{"when": time.strftime("%Y-%m-%d %H:%M"), "teams": before, "after": after}])
    now = load(slot)
    if {k: now[k] for k in t} != t:
        raise Stop("Saved, but it did not read back the same. Press \"Go back one save\".")
    return now


def back(slot):
    """the team from before the newest save of this slot"""
    h = history()
    x = last_save(slot, h)
    if not x:
        raise Stop("There is no earlier save of this Trainer.")
    mine = [int(i) for i in x["teams"]]

    def make(a, b):
        if any([a[i][1:].hex(), b[i].hex()] != [x["after"][str(i)][0][2:], x["after"][str(i)][1]] for i in mine):
            raise Stop("This Trainer was changed somewhere else after your save, so going back could undo that. Nothing was changed.")
        return {INFO: {i: a[i][:1] + bytes.fromhex(x["teams"][str(i)][0])[1:] for i in mine}, TEAM: {i: bytes.fromhex(x["teams"][str(i)][1]) for i in mine}}
    write(mine, make)
    h.remove(x)
    remember(h)
    return load(slot)


def copies():
    """{first Trainer: the others} for a fight the game keeps several times (one per starter). Dooz 12-28: the same team in all of them"""
    out = {}
    with open(os.path.join(ROOT, "remix-data", "boss_fights.txt"), encoding="utf8") as f:
        for line in f:
            p = [x.strip() for x in line.split("|")]
            if line.startswith("#") or len(p) < 3 or " + " in p[1] or p[2] == "Iki Town":
                continue
            ids = []
            for x in filter(None, p[0].replace(" ", "").split(",")):
                a, _, b = x.partition("-")
                ids += range(int(a), int(b or a) + 1)
            if len(ids) > 2:
                out[ids[0]] = ids[1:]
    return out


def links(planned=False):
    """{(who, where): Trainers}. planned: only the lines that end with "kept free", an unused Trainer waiting for a scene"""
    out = {}
    if os.path.exists(SLOTS):
        with open(SLOTS, encoding="utf8") as f:
            for line in f:
                p = [x.strip() for x in line.split("|")]
                if not line.startswith("#") and len(p) >= 3 and (not planned or p[3:] == ["kept free"]):
                    out[p[0], p[1]] = [int(x) for x in p[2].replace(",", " ").split() if x.isdigit()]
    return out


def bosses():
    """the boss plan in its own order, with the slots; links whose boss is gone from the plan come last"""
    known, out, area, w = links(), [], "", words()
    a, b = garc_files(path(INFO)), garc_files(path(TEAM))
    with open(PLAN, encoding="utf-8-sig") as f:
        for line in f:
            p = [x.strip() for x in line.rstrip("\n").split("|")]
            if line.startswith("=="):
                area = line.strip("= \n")
            elif len(p) >= 4 and p[0].isdigit():
                out.append({"level": int(p[0]), "who": p[1], "where": p[2], "status": p[3], "area": area, "slots": known.pop((p[1], p[2]), [])})
    out += [{"level": 0, "who": k[0], "where": k[1], "status": "", "area": MOVED, "slots": v} for k, v in known.items()]
    left, named = [x for x in out if x["area"] == MOVED], {}
    for i in range(1, len(a)):
        n = w["names"][i] if i < len(w["names"]) else ""
        named.setdefault(n, []).append([i, max(struct.unpack_from("<H", b[i], k + 14)[0] for k in range(0, len(b[i]), 32)), len(b[i]) // 32])
    free = links(True)
    mine, more = {int(i) for x in history() for i in x["teams"]}, copies()
    for x in out:
        x["planned"] = bool(x["slots"]) and (x["who"], x["where"]) in free
        x["names"] = [w["names"][s] if 0 < s < len(w["names"]) and "뷿" not in w["names"][s] else "" for s in x["slots"]]
        if x["planned"] and len(x["slots"]) > 1:   # unused Trainers have no name yet: "Ilima + Mina, double" -> Ilima, Mina
            x["names"] = [n.strip() for n in x["who"].replace(" + ", ",").split(",")][:len(x["slots"])]
        x["copies"] = {s: more[s] for s in x["slots"] if s in more}
        x["saved"] = any(s in mine for s in x["slots"])
        x["kinds"] = [load(s, a[s], b[s])["kind"] if 0 < s < len(a) else "?" for s in x["slots"]]
        # not linked yet: every Trainer with that name, closest level first. A help to pick from, not a claim
        x["maybe"] = [] if x["slots"] else [dict(name=n, id=i, level=l, n=c) for n in named if n and n != "뷿" and n in x["who"].replace(",", " ").split()
                                            for i, l, c in sorted(named[n], key=lambda z: abs(z[1] - x["level"]))[:6]]
        # the same boss had a slot at another place in the plan: most likely this fight, so it comes first
        x["was"] = [] if x["slots"] else [{"where": y["where"], "slots": y["slots"]} for y in left if y["who"] == x["who"] and y["slots"]]
    return out


def link(who, where, slots):
    slots = [int(s) for s in slots]
    n = len(garc_files(path(INFO)))
    if len(slots) > 6 or any(not 0 < s < n for s in slots):
        raise Stop("A boss has one to six Trainers, numbers from 1 to %d." % (n - 1))
    plan = {(b["who"], b["where"]) for b in bosses() if b["area"] != MOVED}
    if (who, where) not in plan:
        raise Stop("That boss is not in the boss plan.")
    taken = [k for k, v in links().items() if k in plan and k != (who, where) and set(v) & set(slots)]
    if taken:
        raise Stop("That slot already belongs to %s, %s." % taken[0])
    with open(SLOTS, encoding="utf8") as f:
        lines = f.read().splitlines()
    day = os.path.join(TEAMS, "older copies", "boss slots %s.txt" % time.strftime("%Y-%m-%d"))
    if not os.path.exists(day):
        os.makedirs(os.path.dirname(day), exist_ok=True)
        shutil.copyfile(SLOTS, day)
    gone = [k for k, v in links().items() if k not in plan and set(v) & set(slots)]   # its old place in the plan
    lines = [x for x in lines if x.startswith("#") or tuple(y.strip() for y in x.split("|"))[:2] not in gone]
    lines = [x for x in lines if x.startswith("#") or [y.strip() for y in x.split("|")][:2] != [who, where]]
    if slots:
        lines.append("%s|%s|%s" % (who, where, ", ".join(map(str, slots))))
    with open(SLOTS + ".tmp", "w", encoding="utf8") as f:
        f.write("\n".join(lines) + "\n")
    os.replace(SLOTS + ".tmp", SLOTS)
    return bosses()


def request(body):
    try:
        with LOCK:
            act = body.get("act")
            if act == "start":
                return {"bosses": bosses(), "words": words()}
            if act == "load":
                return load(int(body["slot"]))
            if act == "save":
                return save(int(body["slot"]), body["trainer"], body["stamp"])
            if act == "reset":
                return back(int(body["slot"]))
            if act == "site":
                return site()
            if act == "link":
                return {"bosses": link(body["who"], body["where"], body["slots"])}
            raise Stop("Unknown request.")
    except Stop as e:
        return {"error": str(e)}
    except OSError as e:
        return {"error": "Windows did not let me work with a file: %s. What you typed stays here." % e}


if __name__ == "__main__":
    A, B = garc_files(path(INFO)), garc_files(path(TEAM))
    bad = [i for i in range(len(A)) if pack(unpack(A[i], B[i]), A[i]) != (A[i], B[i])]
    print("Trainers: %d, not the same after reading and packing: %s" % (len(A), bad or "none"))
    w = words()
    print(len(w["mons"]), "Pokémon,", sum(m["hide"] for m in w["mons"]), "not offered; same name twice:", [m["name"] for m in w["mons"] if sum(m["name"] == x["name"] for x in w["mons"]) > 1][:10])
    for x in bosses():
        print(x["level"], x["who"], "|", x["where"], "|", x["slots"], x["kinds"], [(m["id"], m["level"]) for m in x["maybe"]][:3])
