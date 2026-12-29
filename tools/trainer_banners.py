"""The trainer banners of the boss guide: pictures in the size the site needs, and colors taken from them.

    python tools/trainer_banners.py

Reads remix-data/trainer_banners.json and the big pictures in "Remix Website/Trainer pictures" (made from the game's own models and
battle backgrounds, only read). Writes src + dist: img/trainers/*.webp and js/remix_trainer_art.js.

trainer_banners.json: {"pictures": {name: {"file", "face": [top, bottom, middle]}}   the part of the picture that fills the banner (0 to 1)
                       "backgrounds": {name: {"file", "y": which height of it is shown, in %}}
                       "trainers": {Trainer name: {"picture", "background", "at": {Trainer number: another background}}}
                       "places": {Trainer numbers: background}}   for every fight whose Trainer has no background of their own. Picked by the place's name, not proven
Colors: button 1 = the background's main color, button 2 = the Trainer's own strongest color that looks different from it.
Every color is brought to a brightness where white text is easy to read; the words Where and When get light versions of the same two.
"""
import json, math, os, shutil
import numpy as np
from PIL import Image

ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
BIG = os.path.join(ROOT, "..", "Trainer pictures")
HIGH = 164   # height of the banner on the site


def oklab(rgb):
    c = np.asarray(rgb, float) / 255
    c = np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)
    m = np.cbrt(c @ np.array([[.4122214708, .2119034982, .0883024619], [.5363325363, .6806995451, .2817188376], [.0514459929, .1073969566, .6299787005]]))
    return m @ np.array([[.2104542553, 1.9779984951, .0259040371], [.7936177850, -2.4285922050, .7827717662], [-.0040720468, .4505937099, -.8086757660]])


def rgb(L, C, h):
    """OKLCH -> rgb; the color gets weaker until the screen can show it"""
    while True:
        a, b = C * math.cos(h), C * math.sin(h)
        l, m, s = (L + .3963377774 * a + .2158037573 * b) ** 3, (L - .1055613458 * a - .0638541728 * b) ** 3, (L - .0894841775 * a - 1.2914855480 * b) ** 3
        c = [4.0767416621 * l - 3.3077115913 * m + .2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - .3413193965 * s, -.0041960863 * l - .7034186147 * m + 1.7076147010 * s]
        if min(c) >= -.001 and max(c) <= 1.001 or C < .004:
            return [round(255 * (12.92 * x if x <= .0031308 else 1.055 * x ** (1 / 2.4) - .055)) for x in np.clip(c, 0, 1)]
        C *= .96


def light(c):
    x = [v / 255 for v in c]
    x = [v / 12.92 if v <= .04045 else ((v + .055) / 1.055) ** 2.4 for v in x]
    return .2126 * x[0] + .7152 * x[1] + .0722 * x[2]


def contrast(a, b):
    a, b = sorted((light(a), light(b)), reverse=True)
    return (a + .05) / (b + .05)


def hues(img, skin=False):
    """[(weight, hue, chroma)], strongest first: 24 hue groups, weighted by how many pixels and how colorful"""
    p = np.asarray(img.convert("RGBA")).reshape(-1, 4)
    p = p[p[:, 3] > 200][:, :3]
    lab = oklab(p)
    C, h = np.hypot(lab[:, 1], lab[:, 2]), np.arctan2(lab[:, 2], lab[:, 1])
    ok = (C > .035) & (lab[:, 0] > .18)
    if skin:   # faces and hands say nothing about a Trainer
        ok &= ~((np.degrees(h) > 25) & (np.degrees(h) < 78) & (lab[:, 0] > .5) & (C < .115))
    out = []
    for k in range(24):
        w = ok & (np.abs((h - math.radians(k * 15 - 180) + math.pi) % (2 * math.pi) - math.pi) < math.radians(15))
        if w.any():
            out.append((float((C[w] ** 1.5).sum() / len(p)), math.atan2(np.sin(h[w]).mean(), np.cos(h[w]).mean()), float(np.percentile(C[w], 80))))
    return sorted(out, reverse=True)


def apart(a, b):
    return abs(math.degrees((a - b + math.pi) % (2 * math.pi) - math.pi))


def colors(trainer, back):
    """-> [button 1, button 2, Where, When] as #rrggbb"""
    B, T = hues(back) if back else [], hues(trainer, True) if trainer else []
    first = B[0] if B and B[0][0] > .0012 else T[0] if T else (1, 5.1, .1)   # a gray background: both colors come from the Trainer
    rest = [x for x in T if apart(x[1], first[1]) > 38 and x[0] > .06 * T[0][0]] or [x for x in B if apart(x[1], first[1]) > 38 and x[0] > .05 * first[0]]
    rest = rest or [x for x in T + B if apart(x[1], first[1]) > 38 and x[0] > .01 * first[0]]   # only one main color: take the next best small one (eyes, a gem)
    second = rest[0] if rest else None
    out, tint = [], []
    for x, L in ((first, .47), (second or first, .47 if second else .36)):
        C, h, col, need = min(.17, max(.075, x[2])), x[1], None, 5
        gold = 68 < math.degrees(h) < 128
        if gold:   # a yellow made darker turns into a muddy green: go towards orange, stay strong and a bit brighter
            h, C, L, need = math.radians(78), .13, (.6 if L > .4 else .45), 4.5
        while col is None or contrast(col, (255, 255, 255)) < need:
            col, L = rgb(L, C, h), L - .005
        out.append(col)
        tint.append(rgb(.88, .13, math.radians(90)) if gold and (second or not tint) else rgb(.95, .03, h) if not second and tint else rgb(.84 if x is first else .88, min(.12, C), h))
    return ["#%02x%02x%02x" % tuple(c) for c in out + tint]


def small_copy(i):
    return i.resize((max(1, i.width * 160 // i.height), 160))


def store(img, name, source, places, quality):
    """only when the picture or its line in the table is newer than what the site has"""
    a, b = [os.path.join(p, name + ".webp") for p in places]
    new = max(os.path.getmtime(os.path.join(BIG, source)), os.path.getmtime(os.path.join(ROOT, "remix-data", "trainer_banners.json")))
    if not os.path.exists(a) or os.path.getmtime(a) < new:
        img.save(a, quality=quality, method=4)
    shutil.copyfile(a, b)


STARTERS = "Popplio Brionne Primarina Rowlet Dartrix Decidueye Litten Torracat Incineroar".split()


def numbers(text):
    out = []
    for i in filter(None, text.replace(" ", "").split(",")):
        a, _, b = i.partition("-")
        out += range(int(a), int(b or a) + 1)
    return out


def fights():
    """the boss guide's list: [{group}, {ids, show: [[Trainer number, text]], name}]. Names get their number here, equal teams show once."""
    with open(os.path.join(ROOT, "remix-data", "boss_fights.txt"), encoding="utf8") as f:
        lines = [l.strip() for l in f if l.strip() and not l.startswith("#")]
    with open(os.path.join(ROOT, "remix-data", "trainers.json"), encoding="utf8") as f:
        T = {t["id"]: t for t in json.load(f)}
    rows = [l if l.startswith("==") else [x.strip() for x in l.split("|")] for l in lines]
    people = [p for r in rows if isinstance(r, list) for p in r[1].split(" + ")]
    count, out = {}, []
    for r in rows:
        if isinstance(r, str):
            out.append({"group": r[2:].strip()})
            continue
        who = []
        for p in r[1].split(" + "):
            count[p] = count.get(p, 0) + 1
            who.append("%s %d" % (p, count[p]) if people.count(p) > 1 else p)
        name, ids = "%s (%s)" % (" + ".join(who), r[2]), [i for i in numbers(r[0]) if i in T]
        show, seen, pair = [], [], " + " in r[1]
        for i in ids:
            if T[i]["team"] not in seen:
                seen.append(T[i]["team"])
                show.append(i)
        mons = {i: [m["species"] for m in T[i]["team"]] for i in show}
        if not pair and len(ids) > 2 and r[2] != "Iki Town":   # Dooz 12-28: only Hau's very first fight depends on your starter
            show = show[:1]
        texts = []
        for n, i in enumerate(show):
            only = [m for m in mons[i] if any(m not in mons[k] for k in show)]
            only = [m for m in only if m in STARTERS] or only
            extra = "" if len(show) == 1 else r[1].split(" + ")[n] if pair else "with " + only[-1] if only and len(show) < 4 else "version %d" % (n + 1)
            texts.append([i, extra])
        out.append({"name": name, "ids": ids, "show": texts})
    return out


def main():
    with open(os.path.join(ROOT, "remix-data", "trainer_banners.json"), encoding="utf8") as f:
        T = json.load(f)
    pics, backs, art, seen = {}, {}, {"pictures": {}, "backgrounds": {}, "trainers": T["trainers"], "backs": {}, "colors": {}}, []
    for k, b in T["places"].items():
        art["backs"].update({str(i): b for i in numbers(k)})
    places = [os.path.join(ROOT, d, "img", "trainers") for d in ("src", "dist")]
    for p in places:
        os.makedirs(p, exist_ok=True)
    for n, x in T["pictures"].items():
        i = Image.open(os.path.join(BIG, x["file"])).convert("RGBA")
        top, end, mid = x["face"]
        high = round(HIGH / (end - top) * 2)   # sharp on screens with twice the pixels
        small = i.resize((round(i.width * high / i.height), high), Image.LANCZOS) if high < i.height else i
        cut = small.crop((0, 0, small.width, min(small.height, round(small.height * (end + .02)))))   # the legs are never seen
        pics[n] = cut
        art["pictures"][n] = {"face": [top, end, mid], "w": small.width / small.height, "cut": cut.height / small.height}
        store(cut, n, x["file"], places, 88)
    for n, x in T["backgrounds"].items():
        i = Image.open(os.path.join(BIG, x["file"])).convert("RGB")
        backs[n] = i.resize((1280, round(i.height * 1280 / i.width)), Image.LANCZOS)
        art["backgrounds"][n] = {"y": x.get("y", 50)}
        store(backs[n], n, x["file"], places, 80)
    with open(os.path.join(ROOT, "remix-data", "trainers.json"), encoding="utf8") as f:
        by = {}
        for t in json.load(f):
            by.setdefault(t["name"], []).append(str(t["id"]))
    todo = [("", b) for b in dict.fromkeys(art["backs"].values())]   # a Trainer without a picture
    for who, x in T["trainers"].items():
        own = [x["background"]] + list(x.get("at", {}).values())
        todo += [(x["picture"], b) for b in own + ([] if x["background"] else [art["backs"][i] for i in by.get(who, []) if i in art["backs"]])]
    for pic, b in todo:
        k = pic + "|" + b
        if k not in art["colors"]:
            strip = None
            if b:   # only the strip that is on screen counts
                h = backs[b].height
                y = round((h - 330) * T["backgrounds"][b].get("y", 50) / 100)
                strip = backs[b].crop((0, y, 1280, y + 330)).resize((320, 82))
            art["colors"][k] = colors(small_copy(pics[pic]) if pic else None, strip)
            seen.append((k, art["colors"][k]))
    with open(os.path.join(ROOT, "remix-data", "trainer_places.txt"), encoding="utf8") as f:   # Where and When, until something else is typed on the site
        art["places"] = {}
        for l in f:
            p = [x.strip() for x in l.split("|")]
            if len(p) == 3 and not l.startswith("#"):
                for i in p[0].replace(" ", "").split(","):
                    a, _, b = i.partition("-")
                    art["places"].update({str(k): [p[1], p[2]] for k in range(int(a), int(b or a) + 1)})
    art["fights"] = fights()
    text = "// GENERATED by tools/trainer_banners.py from remix-data/trainer_banners.json. Do not edit by hand.\nvar REMIX_TRAINER_ART = " + json.dumps(art, ensure_ascii=False) + ";\n"
    for d in ("src", "dist"):
        with open(os.path.join(ROOT, d, "js", "remix_trainer_art.js"), "w", encoding="utf8", newline="\n") as f:
            f.write(text)
    for k, c in seen:
        print(k, c, [round(contrast([int(x[i:i + 2], 16) for i in (1, 3, 5)], (255, 255, 255)), 1) for x in c[:2]])
    print("kB:", sum(os.path.getsize(os.path.join(places[0], f)) for f in os.listdir(places[0])) // 1024)


if __name__ == "__main__":
    main()
