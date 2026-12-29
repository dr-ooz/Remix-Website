"""Write the edits made on the Pokémon Changes page into the game files. Works on its own (no Claude needed): the page's
"Send to game" button runs it through tools/dev_server.py, or by hand:

    python tools/send_to_game.py                       show what would change (writes nothing)
    python tools/send_to_game.py --write               write it, then update the site's own data
    python tools/send_to_game.py --write --only infernape,monferno
    ... --mods <romfs> --remix <romfs> --code <code.bin> --no-site     other folders (testing on copies)

Edits = "edits" in src/pokedex/pokemon_changes.json: {id: {name, stats, types, abilities, add, rem, evo}}
(see "your edits to the game's own data" in src/js/remix_pokedex.js). They are changes, not whole copies, so anything
changed in the game since then stays.

Game files (the Citra mods folder and !Remix Files are kept identical):
    a/0/1/7  personal data, 84 bytes per Pokémon: stats 0-5, types 6-7, abilities 0x18-0x1A, TM bits 0x28, pledge-type
             tutor bits 0x38, tutor bits 0x3C. Its last member is a copy of all the others joined together.
    a/0/1/3  level-up moves: (move, level) pairs, ended by FFFF FFFF
    a/0/1/4  evolutions: 8 x (method, argument, species, form, level)
The TM and tutor lists are read from code.bin every time, so changing which move a TM teaches needs no change here.
"""
import json, os, re, shutil, struct, subprocess, sys, time

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.normpath(os.path.join(HERE, ".."))
sys.path.insert(0, HERE)
from refresh_ability_names import garc_files            # noqa: E402
from sync_personal import FORM_MAP, personal_index      # noqa: E402
from refresh_evolutions import ITEM, METHODS, item_names      # noqa: E402

MODS = r"C:/Users/doozc/AppData/Roaming/Citra/load/mods/00040000001B5000/romfs"
REMIX = r"D:/3ds Hacking Stuff/PackEnglishV9/PackEnglishV9/!Remix Files/romfs"
CODE = r"D:/3ds Hacking Stuff/PackEnglishV9/PackEnglishV9/!Remix Files/ExtractedExeFS/.code.bin"
CHANGES = "pokedex/pokemon_changes.json"
PERS, LEARN, EVO = "a/0/1/7", "a/0/1/3", "a/0/1/4"
SIZE = 0x54
STATS = [("HP", 0), ("Attack", 1), ("Defense", 2), ("Sp. Atk", 4), ("Sp. Def", 5), ("Speed", 3)]  # the site's order -> byte
TYPES = ["Normal", "Fighting", "Flying", "Poison", "Ground", "Rock", "Bug", "Ghost", "Steel",
         "Fire", "Water", "Grass", "Electric", "Psychic", "Ice", "Dragon", "Dark", "Fairy"]
PLEDGES = (520, 519, 518, 338, 307, 308, 434, 620)  # tutor bits 0x38: the pledges, the starters' big moves, Draco Meteor, Dragon Ascent


class Stop(Exception):
    """a reason nothing can be written, in words for Dooz"""


def data(name):
    with open(os.path.join(ROOT, "remix-data", name), encoding="utf8") as f:
        return json.load(f)


def to_id(s):
    return re.sub(r"[^a-z0-9]+", "", s.lower())


def move_list(code, first, n, what):
    """the u16 list of n different moves that starts with these moves' usual neighbours: found by its place, then checked"""
    out = struct.unpack_from("<%dH" % n, code, first)
    if len(set(out)) < n or not all(0 < m < 729 for m in out):
        raise Stop("The %s list isn't where it used to be in code.bin, so TM / tutor moves can't be written safely." % what)
    return list(out)


class Game:
    def __init__(self, romfs, code):
        self.files = {p: garc_files(os.path.join(romfs, p)) for p in (PERS, LEARN, EVO)}
        with open(code, "rb") as f:
            c = f.read()
        self.tms = move_list(c, 0x4BB98E, 100, "TM")
        self.tutors = move_list(c, 0x4E6860, 67, "tutor")
        pers = self.files[PERS]
        if len(pers[-1]) != SIZE * (len(pers) - 1):
            raise Stop("a/0/1/7 doesn't look like the usual Pokémon data file.")


def rows_index(pers, dex):
    """personal entry of every remix-data/pokedex.json row (same rule as sync_personal.py)"""
    seen, out = {}, []
    for e in dex:
        num, form = e["num"], e.get("form", "")
        k = seen.get(num, 0)
        seen[num] = k + 1
        n = FORM_MAP[num][form] if num in FORM_MAP and form in FORM_MAP[num] else k
        out.append((num, n, personal_index(pers, num, n)))
    return out


def read_levels(b):
    out = []
    for k in range(0, len(b) - 3, 4):
        mv, lv = struct.unpack_from("<hh", b, k)
        if mv == -1:
            break
        out.append((mv, lv))
    return out


def plan(game, edits, only=None):
    """-> (report for the page, {file: {member: new bytes}}, {learnsets.json row: new TM/tutor part}, names now owning their learnset)"""
    with open(os.path.join(ROOT, "src", "doozdex-sidebar", "data.json"), encoding="utf8") as f:
        site = json.load(f)
    dex, rows = data("pokedex.json"), data("site_rows.json")
    moves = {k: v["num"] for k, v in site["moves"].items()}
    names = {v["num"]: v["name"] for v in site["moves"].values()}
    abilities = [str(a[0]).replace("’", "'") for a in data("abilities.json")]
    items = item_names()
    where = rows_index(game.files[PERS], dex)
    form_moves = data("form_moves.json")
    new = {PERS: {}, LEARN: {}, EVO: {}}
    report, tm_rows, owned = [], {}, []
    longest = max(len(b) for b in game.files[LEARN])
    for pid, e in edits.items():
        if only is not None and pid not in only:
            continue
        lines, skip = [], []
        report.append({"id": pid, "name": e.get("name", pid), "lines": lines, "skipped": skip})
        if pid not in rows or pid not in site["pokedex"]:
            skip.append("Has no data of its own in the game (it shares another form's), so it can't be sent.")
            continue
        row, p = rows[pid], site["pokedex"][pid]
        num, n, idx = where[row]
        b = bytearray(game.files[PERS][idx])
        # stats
        for (label, at), v in zip(STATS, e.get("stats") or []):
            if v is not None and b[at] != v:
                lines.append("%s %d → %d" % (label, b[at], v))
                b[at] = int(v)
        # types
        if e.get("types"):
            t = [TYPES.index(x) for x in e["types"]]
            t = [t[0], t[-1]]
            if [b[6], b[7]] != t:
                old = list(dict.fromkeys((TYPES[b[6]], TYPES[b[7]])))
                lines.append("Type: %s → %s" % ("/".join(old), "/".join(e["types"])))
                b[6], b[7] = t
        # abilities: a replaced one is replaced in every slot that held it; a new extra one takes the hidden slot
        if e.get("abilities"):
            want = []
            for a in e["abilities"]:
                if a not in abilities:
                    raise Stop("%s: there's no ability called %s in the game." % (e["name"], a))
                want.append(abilities.index(a) + 1)
            have = [x for x in dict.fromkeys(b[0x18:0x1B]) if x]
            slots = list(b[0x18:0x1B])
            if len(want) == len(have):
                slots = [dict(zip(have, want)).get(x, x) for x in slots]
            else:
                slots = (want + [want[0], want[-1]])[:3] if len(want) != 2 else [want[0], want[0], want[1]]
            if slots != list(b[0x18:0x1B]):
                lines.append("Abilities: %s → %s" % (", ".join(abilities[x - 1] for x in have), ", ".join(e["abilities"])))
                b[0x18:0x1B] = bytes(slots)
        # moves
        add, rem = e.get("add") or [], e.get("rem") or []
        bad = [x[0] for x in add if x[0] not in moves]
        if bad:
            raise Stop("%s: unknown move %s." % (e["name"], bad[0]))
        if (add or rem) and re.match(r"(Mega|Primal)", p.get("form") or ""):
            skip.append("Megas use their base form's moves, so move edits here aren't sent.")
            add, rem = [], []
        lv = [x for x in add if isinstance(x[1], int)], [x for x in rem if isinstance(x[1], int)]
        shown = [(moves[m], h) for m, h in p.get("learntMoves") or [] if isinstance(h, int)]
        game_lv = read_levels(game.files[LEARN][idx])
        # the site shows another list for some new Pokémon (Snagghoul: Dhelmise's) while the game's slot still has its old owner's
        borrowed = str(num) not in form_moves and shown and len(set(shown) & set(game_lv)) < len(shown) / 2
        if lv[0] or lv[1]:
            cur = list(shown if borrowed else game_lv)
            if borrowed:
                lines.append("Level-up moves: its whole new list (%d moves), since the game still has the old Pokémon's" % len(cur))
                owned.append(p["name"])
            for m, h in lv[1]:
                if (moves[m], h) in cur:
                    cur.remove((moves[m], h))
            for m, h in lv[0]:
                if (moves[m], h) not in cur:
                    cur.append((moves[m], h))
            cur.sort(key=lambda x: x[1])  # keeps the order within a level
            out = b"".join(struct.pack("<hh", *x) for x in cur) + b"\xff" * 4
            if len(out) > longest:
                skip.append("Too many level-up moves: %d, and the longest list in the game holds %d. Its level-up edits aren't sent." % (len(cur), longest // 4 - 1))
            elif out != game.files[LEARN][idx]:
                gone = {m: h for m, h in lv[1]}
                for m, h in lv[0]:
                    at = "on evolving" if h == 0 else "at level %d" % h
                    lines.append("%s %s%s" % (site["moves"][m]["name"], at, " (was level %d)" % gone.pop(m) if m in gone else " (new)"))
                lines.extend("%s no longer learned by level-up%s" % (site["moves"][m]["name"], "" if h == 0 else " (level %d)" % h) for m, h in gone.items())
                new[LEARN][idx] = out
        tt = [x for x in add if x[1] in ("tm", "tutor")], [x for x in rem if x[1] in ("tm", "tutor")]
        if tt[0] or tt[1]:
            have = [x for x in p.get("learntMoves") or [] if x[1] in ("tm", "tutor") and list(x) not in [list(y) for y in tt[1]]]
            have = [list(x) for x in have] + [list(x) for x in tt[0] if list(x) not in [list(y) for y in have]]
            bits, missing = bytearray(0x4B - 0x28 + 1), []
            for m, how in have:
                num_ = moves[m]
                if how == "tm" and num_ in game.tms:
                    k = game.tms.index(num_)
                elif how == "tutor" and num_ in game.tutors:
                    k = (0x3C - 0x28) * 8 + game.tutors.index(num_)
                elif how == "tutor" and num_ in PLEDGES:
                    k = (0x38 - 0x28) * 8 + PLEDGES.index(num_)
                else:
                    missing.append("%s isn't %s in the game yet" % (names[num_], "a TM" if how == "tm" else "a tutor move"))
                    continue
                bits[k >> 3] |= 1 << (k & 7)
            before = bytes(b[0x28:0x4C])
            if bytes(bits) != before:
                for lst, word in ((tt[0], "learns"), (tt[1], "no longer learns")):
                    for how, lab in (("tm", "TM"), ("tutor", "tutor")):
                        ms = [site["moves"][m]["name"] for m, h in lst if h == how]
                        if ms:
                            lines.append("%s: %s %s" % ("TMs" if how == "tm" else "Tutors", word, ", ".join(ms)))
                if not any(before):
                    lines.append("All of its TM and tutor moves (%d), since the game has none set for it yet" % (len(have) - len(missing)))
                b[0x28:0x4C] = bits
            skip.extend(missing)
            tm_rows[row] = [[moves[m] - 1, how] for m, how in have]
        # evolutions, first the ones the page couldn't read
        skip.extend("Evolution " + x for x in e.get("ask") or [])
        if e.get("evo"):
            ent = bytearray(game.files[EVO][idx])
            recs = [list(struct.unpack_from("<HHHbB", ent, 8 * k)) for k in range(8)]
            # the page's list is all of its evolutions: one the page knew of and no longer lists is gone
            keep = {o["to"] for o in e["evo"]}
            at = {}
            for q, r in rows.items():
                at.setdefault(where[r][:2], site["pokedex"][q]["name"])
            for k, r in enumerate(recs):
                to = at.get((r[2], n if r[3] == -1 else r[3])) or at.get((r[2], 0))
                if r[0] and to and to not in keep:
                    lines.append("No longer evolves into %s" % to)
                    recs[k] = [0, 0, 0, 0, 0]
            how = {v: k for k, v in METHODS.items()}
            want = {}  # target -> [(what the page says, [method, argument, level]), ...]; "other" = leave the game's own ones
            for o in e["evo"]:
                tid = to_id(o["to"])
                if tid not in rows:
                    skip.append("Evolving into %s: that Pokémon has no data of its own in the game." % o["to"])
                    continue
                arg, lst = 0, want.setdefault(where[rows[tid]][:2], [])
                if o["how"] == "other":
                    lst.append((o, None))
                    continue
                if o["how"] == "move":
                    arg = moves[to_id(o["arg"])]
                elif o["how"] == "hold" or o["how"] in ITEM:
                    if o["arg"] not in items:
                        skip.append("Evolving with %s: the game has no item with that name." % o["arg"])
                        lst.append((o, None))
                        continue
                    arg = items.index(o["arg"]) + 1
                for h in ("holdday", "holdnight") if o["how"] == "hold" else (o["how"],):
                    lst.append((o, [METHODS[h], arg, int(o.get("level") or 0)]))
            for (tnum, tform), lst in want.items():
                mine = [k for k, r in enumerate(recs) if r[0] and r[2] == tnum and r[3] in (-1, tform)]
                special = [k for k in mine if recs[k][0] not in how]
                if any(rec is None for _, rec in lst):
                    mine = [k for k in mine if k not in special]
                new_recs = [rec for _, rec in lst if rec]
                if [[recs[k][0], recs[k][1], recs[k][4]] for k in mine] == new_recs or not new_recs:
                    continue
                form = recs[mine[0]][3] if mine else recs[special[0]][3] if special else (tform if tform or n else -1)
                free = [k for k, r in enumerate(recs) if not r[0]]
                if len(new_recs) > len(mine) + len(free):
                    skip.append("Evolving into %s: that needs %d evolution slots, only %d of the 8 are free." % (lst[0][0]["to"], len(new_recs), len(mine) + len(free)))
                    continue
                said = []
                for k, rec in zip(mine + free, new_recs):
                    recs[k] = [rec[0], rec[1], tnum, form, rec[2]]
                for k in mine[len(new_recs):]:
                    recs[k] = [0, 0, 0, 0, 0]
                for o, rec in lst:
                    if rec and o not in said:
                        said.append(o)
                        lines.append("Evolution: %s%s" % (say(o), " (a day and a night slot)" if o["how"] == "hold" else ""))
            recs = [r for r in recs if r[0]] + [r for r in recs if not r[0]]
            out = b"".join(struct.pack("<HHHbB", *r) for r in recs)
            if out != game.files[EVO][idx]:
                new[EVO][idx] = out
        if bytes(b) != game.files[PERS][idx]:
            new[PERS][idx] = bytes(b)
    if new[PERS]:
        last = len(game.files[PERS]) - 1
        whole = bytearray(game.files[PERS][last])
        for idx, b in new[PERS].items():
            whole[idx * SIZE:(idx + 1) * SIZE] = b
        new[PERS][last] = bytes(whole)
    return report, new, tm_rows, owned


def say(o):
    lv = "at level %d" % o["level"] if o.get("level") else ""
    a = o.get("arg") or ""
    return "into %s %s" % (o["to"], {
        "level": lv, "rain": lv + " in the rain", "day": lv + " during the day", "night": lv + " at night", "male": lv + " if male",
        "female": lv + " if female", "item": "with " + a, "itemmale": "with %s if male" % a, "itemfemale": "with %s if female" % a, "hold": ("holding %s %s" % (a, lv)).strip(),
        "holdday": ("holding %s %s" % (a, lv)).strip() + " during the day", "holdnight": ("holding %s %s" % (a, lv)).strip() + " at night", "trade": "by trading", "tradeitem": "by trading with " + a,
        "friend": "with high friendship", "friendday": "with high friendship (day)", "friendnight": "with high friendship (night)",
        "move": "knowing %s%s" % (a, ", " + lv if (o.get("level") or 0) > 1 else "")}.get(o["how"], ""))


def rebuild(path, members):
    """the GARC at path with these members replaced (any size), as bytes: same header, order, alignment and FF padding"""
    with open(path, "rb") as f:
        d = f.read()
    hs = struct.unpack_from("<I", d, 4)[0]
    data_at, align = struct.unpack_from("<I", d, 0x10)[0], struct.unpack_from("<I", d, 0x20)[0] if hs >= 0x24 else 4
    n = struct.unpack_from("<H", d, hs + 8)[0]
    fatb = hs + struct.unpack_from("<I", d, hs + 4)[0]
    fimb = fatb + struct.unpack_from("<I", d, fatb + 4)[0]
    head, blob, big, bigpad = bytearray(d[:data_at]), bytearray(), 0, 0
    for i in range(n):
        at = fatb + 12 + struct.unpack_from("<I", d, hs + 12 + 4 * i)[0]
        assert struct.unpack_from("<I", d, at)[0] == 1
        s, e, l = struct.unpack_from("<III", d, at + 4)
        raw = members[i] if i in members else d[data_at + s:data_at + s + l]
        pad = d[data_at + s + l:data_at + e] if i not in members else b"\xff" * (-len(raw) % align)
        struct.pack_into("<III", head, at + 4, len(blob), len(blob) + len(raw) + len(pad), len(raw))
        blob += raw + pad
        big, bigpad = max(big, len(raw)), max(bigpad, len(raw) + len(pad))
    struct.pack_into("<I", head, fimb + 8, len(blob))
    struct.pack_into("<I", head, 0x14, len(head) + len(blob))
    struct.pack_into("<I", head, 0x18, bigpad)
    if hs >= 0x24:
        struct.pack_into("<I", head, 0x1C, big)
    return bytes(head + blob)


def running():
    if os.name != "nt":
        return []
    out = subprocess.run(["tasklist", "/fo", "csv", "/nh"], capture_output=True, text=True, errors="replace").stdout.lower()
    return [lab for exe, lab in (("citra", "Citra"), ("lime3ds", "Lime3DS"), ("azahar", "Azahar"), ("pk3ds", "pk3DS")) if '"' + exe in out]


def check_twins(mods, remix):
    for p in (PERS, LEARN, EVO):
        with open(os.path.join(mods, p), "rb") as a, open(os.path.join(remix, p), "rb") as b:
            if a.read() != b.read():
                raise Stop("The Citra mods folder and !Remix Files have different versions of %s. Make them the same first "
                           "(sync_check.py in the Remix Hex Editing folder shows which one is newer)." % p)


def write(mods, remix, new, log=print):
    stamp = time.strftime("%Y-%m-%d_%H%M%S")
    backup = os.path.join(os.path.dirname(os.path.abspath(remix)), "Backups", "SentFromSite_" + stamp)
    todo = [(p, m) for p, m in new.items() if m]
    built = []
    for p, members in todo:  # build and check everything before touching any game file
        src = os.path.join(remix, p)
        old, out = garc_files(src), rebuild(src, members)
        tmp = src + ".new"
        with open(tmp, "wb") as f:
            f.write(out)
        now = garc_files(tmp)
        if len(now) != len(old) or any(now[i] != members.get(i, old[i]) for i in range(len(old))):
            raise Stop("The new %s didn't check out, so nothing was written." % p)
        built.append((p, tmp, out))
    os.makedirs(backup)
    for p, tmp, out in built:
        shutil.copy2(os.path.join(remix, p), os.path.join(backup, p.replace("/", "_")))
    for p, tmp, out in built:
        twin = os.path.join(mods, p) + ".new"
        with open(twin, "wb") as f:
            f.write(out)
        os.replace(tmp, os.path.join(remix, p))
        os.replace(twin, os.path.join(mods, p))
        for base in (mods, remix):
            with open(os.path.join(base, p), "rb") as f:
                if f.read() != out:
                    raise Stop("%s didn't write correctly. The old one is in %s." % (p, backup))
        log("wrote " + p)
    return backup


def load_changes():
    with open(os.path.join(ROOT, "src", *CHANGES.split("/")), encoding="utf8") as f:
        return json.load(f)


def forget(sent):
    """sent edits leave the page's file: the site's own data has them from now on"""
    doc = load_changes()
    for pid in sent:
        e = (doc.get("edits") or {}).pop(pid, None)
        if e and e.get("ask"):  # the evolution it couldn't read stays flagged
            doc["edits"][pid] = {"name": e["name"], "ask": e["ask"]}
    if not doc.get("edits"):
        doc.pop("edits", None)
    text = json.dumps(doc, ensure_ascii=False, separators=(",", ":"))
    for base in ("src", "dist"):
        dest = os.path.join(ROOT, base, *CHANGES.split("/"))
        with open(dest + ".tmp", "w", encoding="utf8", newline="") as f:
            f.write(text)
        os.replace(dest + ".tmp", dest)


def update_site(remix, tm_rows, owned, log=print):
    """the site's own data from the files just written, then the calc, the sidebar and dist/"""
    path = os.path.join(ROOT, "remix-data", "learnsets.json")
    if tm_rows:
        ls = data("learnsets.json")
        for row, tms in tm_rows.items():
            ls[row] = [x for x in ls[row] or [] if isinstance(x[1], int)] + tms
        with open(path, "w", encoding="utf8") as f:
            json.dump(ls, f, separators=(",", ":"))
    if owned:
        p = os.path.join(ROOT, "remix-data", "own_learnsets.json")
        have = data("own_learnsets.json") if os.path.exists(p) else []
        with open(p, "w", encoding="utf8") as f:
            json.dump(sorted(set(have) | set(owned)), f, ensure_ascii=False)
    shell = os.name == "nt"
    py = sys.executable
    for text, cmd in [("Reading the new data back", [py, "tools/sync_personal.py", remix]), ("Reading the new data back", [py, "tools/sync_learnsets.py", remix]),
                      ("Reading the new data back", [py, "tools/refresh_evo_levels.py", remix]),
                      ("Updating the damage calculator", ["npm", "run", "compile"]),
                      ("Updating the sidebar", [py, "doozdex-sidebar/build_data.py"]),
                      ("Updating the sidebar", [py, "tools/refresh_evolutions.py", remix]),
                      ("Finishing the pages", ["node", "build", "view"])]:
        log(text)
        r = subprocess.run(cmd, cwd=ROOT, capture_output=True, text=True, encoding="utf8", errors="replace", shell=shell and cmd[0] in ("npm", "node"))
        if r.returncode:
            raise Stop("The game files are done, but updating the site stopped at “%s”. %s" % (" ".join(cmd[:3]), (r.stderr or r.stdout)[-400:]))


def main(argv, log=print):
    def opt(k, d):
        return argv[argv.index(k) + 1] if k in argv else d
    mods, remix, code = opt("--mods", MODS), opt("--remix", REMIX), opt("--code", CODE)
    only = opt("--only", None)
    only = None if only is None else [x for x in only.split(",") if x]
    edits = load_changes().get("edits") or {}
    if opt("--edits", None):
        with open(opt("--edits", None), encoding="utf8") as f:
            edits = json.load(f)
    check_twins(mods, remix)
    report, new, tm_rows, owned = plan(Game(remix, code), edits, only)
    busy = [] if "--mods" in argv else running()
    stop = "Close %s first: %s" % (" and ".join(busy), "pk3DS would write its old copy over your changes when it saves." if "pk3DS" in busy else "it's using these files.") if busy else ""
    if "--write" not in argv:
        return {"mons": report, "stop": stop}
    if stop:
        raise Stop(stop)
    sent = [m["id"] for m in report if not m["skipped"] or m["lines"]]
    where = ""
    if any(new.values()):
        log("Writing the game files")
        where = write(mods, remix, new, log)
    if "--no-site" not in argv:
        update_site(remix, tm_rows, owned, log)
        forget(sent)
    return {"mons": report, "sent": sent, "backup": where}


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf8")
    try:
        r = main(sys.argv[1:])
        for m in r["mons"]:
            print(m["name"])
            for x in m["lines"]:
                print("   ", x)
            for x in m["skipped"]:
                print("    !", x)
        if r.get("stop"):
            print(r["stop"])
        if not r["mons"]:
            print("No edits on the Pokémon Changes page.")
        elif "sent" in r:
            print("Done." + (" The old files are in " + r["backup"] if r["backup"] else ""))
        else:
            print("Nothing written. Add --write to send this to the game.")
    except Stop as e:
        print("Stopped:", e)
        sys.exit(1)
