"""Update the level-up part of remix-data/learnsets.json straight from the game's learnset GARC (a/0/1/3).

Usage:  python tools/sync_learnsets.py "<romfs folder>"   (the !Remix Files romfs is the master copy)
Then rebuild the sidebar (npm run build in doozdex-sidebar) / the calc.

Row i of learnsets.json belongs to pokedex.json entry i (same form mapping as sync_personal.py).
Entries are [move index, level] (move index = game move id - 1, the extractor's format);
TM / tutor entries ([move index, "tm"|"tutor"...]) are kept as they are.
"""
import json, os, struct, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from refresh_ability_names import garc_files
from sync_personal import FORM_MAP, personal_index, REMIX_MEGAS

DATA = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "remix-data")


def levelup(f, idx):
    out, d = [], f[idx]
    for k in range(0, len(d) - 3, 4):
        mv, lv = struct.unpack_from("<hh", d, k)
        if mv == -1:
            break
        out.append([mv - 1, lv])
    return out


def main(romfs):
    pers = garc_files(os.path.join(romfs, "a", "0", "1", "7"))
    learn = garc_files(os.path.join(romfs, "a", "0", "1", "3"))
    dex = json.load(open(os.path.join(DATA, "pokedex.json"), encoding="utf-8"))
    path = os.path.join(DATA, "learnsets.json")
    rows = json.load(open(path, encoding="utf-8"))
    rows += [[] for _ in range(len(dex) - len(rows))]
    # new species in a reused slot: TM / tutor entries (kept from the extractor) come from the Pokemon whose data
    # the slot copied, not the slot's old owner (Lugia's TMs on the new Clefable)
    TM_DONOR = {249: 36, 250: 53, 487: 81, 493: 81}  # Clefable <- Clefable/Cryptfable, Mewlong <- Persian, Meltan/Melmetal <- Magnemite
    row_of = {}
    for i, e in enumerate(dex):
        row_of.setdefault(e["num"], i)
    for num, donor in TM_DONOR.items():
        if num in row_of and donor in row_of:
            i, j = row_of[num], row_of[donor]
            rows[i] = [x for x in (rows[i] or []) if isinstance(x[1], int)] + [x for x in (rows[j] or []) if not isinstance(x[1], int)]
    # forms in a reused slot (2026-12-06): Guzzleon = Necrozma Dawn Wings slot, its TM/tutor list = Kecleon's (where it used to live)
    FORM_TM_DONOR = {(800, "Dawn Wings"): (352, ""),
                     (382, ""): (704, ""), (711, ""): (704, ""), (384, "Mega"): (704, ""),  # Regiflow forms = Goomy copies
                     (383, ""): (585, ""), (738, "Totem"): (517, ""), (744, "Own Tempo"): (546, "")}  # Fawncer / Somnia / Kamini = Deerling / Munna / Cottonee copies
    # level-up moves too while the game slot still holds its old owner's learnset (Totem Vikavolt, Rockruff form 1)
    LEVEL_DONOR = {(738, "Totem"): 517, (744, "Own Tempo"): 546}
    # ...until their own learnset was sent from the Pokémon Changes page (tools/send_to_game.py)
    own = os.path.join(DATA, "own_learnsets.json")
    own = json.load(open(own, encoding="utf-8")) if os.path.exists(own) else []
    for key, name in (((738, "Totem"), "Somnia"), ((744, "Own Tempo"), "Kamini"), ((383, ""), "Fawncer")):
        if name in own:
            LEVEL_DONOR.pop(key, None); FORM_TM_DONOR.pop(key, None)
    at = {(e["num"], e.get("form", "")): i for i, e in enumerate(dex)}
    for key, donor in FORM_TM_DONOR.items():
        if key in at and donor in at:
            i, j = at[key], at[donor]
            rows[i] = [x for x in (rows[i] or []) if isinstance(x[1], int)] + [x for x in (rows[j] or []) if not isinstance(x[1], int)]
    seen, changed = {}, 0
    for i, e in enumerate(dex):
        num, form = e["num"], e.get("form", "")
        k = seen.get(num, 0)
        seen[num] = k + 1
        n = FORM_MAP[num][form] if num in FORM_MAP and form in FORM_MAP[num] else k
        if form == "Mega" and any(num == m for _, m in REMIX_MEGAS):
            new = []  # Remix megas: their stats sit in a retired donor entry whose learnset isn't theirs -> the base's moves
        else:
            new = levelup(learn, LEVEL_DONOR.get((num, form)) or personal_index(pers, num, n)) + [x for x in (rows[i] or []) if not isinstance(x[1], int)]
        if new != rows[i]:
            changed += 1
        rows[i] = new
    json.dump(rows, open(path, "w", encoding="utf-8"), separators=(",", ":"))
    print("learnsets.json: %d rows, %d updated from the game's level-up data" % (len(rows), changed))


if __name__ == "__main__":
    main(sys.argv[1])
