"""Evolutions from the game (a/0/1/4) -> src/pokedex/evolutions.json (and dist/), for the Pokémon Changes page.

    python tools/refresh_evolutions.py "<romfs folder>"        (after doozdex-sidebar/build_data.py)

{site id: [{to, how, arg, level}]}, how = a key of METHODS ("other" = one the page has no words for). Read-only on the game files.
"""
import json, os, struct, sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.join(HERE, "..")
sys.path.insert(0, HERE)
from refresh_ability_names import garc_files  # noqa: E402

METHODS = {"friend": 1, "friendday": 2, "friendnight": 3, "level": 4, "trade": 5, "tradeitem": 6, "item": 8, "move": 21,
           "male": 23, "female": 24, "rain": 31, "day": 32, "night": 33}


def item_names():
    """item names in game order (item id - 1), straight from the game text the site already keeps"""
    with open(os.path.join(ROOT, "remix-data", "item_names.json"), encoding="utf8") as f:
        return json.load(f)


def main(romfs):
    from send_to_game import rows_index
    with open(os.path.join(ROOT, "remix-data", "pokedex.json"), encoding="utf8") as f:
        dex = json.load(f)
    with open(os.path.join(ROOT, "remix-data", "site_rows.json"), encoding="utf8") as f:
        rows = json.load(f)
    with open(os.path.join(ROOT, "src", "doozdex-sidebar", "data.json"), encoding="utf8") as f:
        site = json.load(f)
    names = {v["num"]: v["name"] for v in site["moves"].values()}
    items = item_names()
    where = rows_index(garc_files(os.path.join(romfs, "a", "0", "1", "7")), dex)
    evo = garc_files(os.path.join(romfs, "a", "0", "1", "4"))
    at = {}
    for pid, row in rows.items():
        at.setdefault(where[row][:2], site["pokedex"][pid]["name"])
    how = {v: k for k, v in METHODS.items()}
    out = {}
    for pid, row in rows.items():
        num, n, idx = where[row]
        if site["pokedex"][pid].get("form", "").startswith(("Mega", "Primal")):
            continue
        lst = []
        for k in range(8):
            method, arg, target, form, level = struct.unpack_from("<HHHbB", evo[idx], 8 * k)
            to = at.get((target, n if form == -1 else form)) or at.get((target, 0))
            if not method or not target or not to:
                continue
            h = how.get(method, "other")
            a = names.get(arg, "") if h == "move" else items[arg - 1] if h in ("item", "tradeitem") and 0 < arg <= len(items) else ""
            lst.append({"to": to, "how": h, "arg": a, "level": level})
        if lst:
            out[pid] = lst
    for base in ("src", "dist"):
        with open(os.path.join(ROOT, base, "pokedex", "evolutions.json"), "w", encoding="utf8") as f:
            json.dump(out, f, ensure_ascii=False, separators=(",", ":"))
    print("evolutions:", len(out), "Pokémon")


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf8")
    main(sys.argv[1])
