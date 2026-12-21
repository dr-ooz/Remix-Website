"""Calc / DoozDex minisprites straight from the game's box icons (a/0/6/2), so icon edits in the game reach the site.

Usage:  python tools/sync_game_sprites.py "<!Remix Files folder>"  [--dry] [--only=kyurem-black,mew]
        (the folder that holds romfs/ and ExtractedExeFS/.code.bin)
Then rebuild: npm --prefix doozdex-sidebar run build  (sidebar sprites) and node build view.

Every calc sprite file in tools/sprite_slots.json (name -> a/0/6/2 member) is re-cut from the game icon; ICON_FORMS
names are looked up through the game's species -> icon table in code.bin instead (new Pokemon, megas, forms living
in other slots), so they follow the game even when an icon moves. The calc sprite = the game icon mirrored
(the game stores icons facing the other way), cropped to 40x30 at (12,1).
Only sprites that changed are written; their glow colours (src/js/sprite_colors.js) are recomputed and the
sprite version (cache buster) is bumped.
"""
import json, os, re, struct, sys, time
import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.join(HERE, "..")
OUT = os.path.join(ROOT, "dist", "img", "pokesprite")
sys.path.insert(0, HERE)
from refresh_ability_names import garc_files
from update_sprites import glow_color

ICON_TABLE, CODE_BASE = 0x5BDD50, 0x100000  # code.bin: 16 bytes per species {u16 base, u16 female, u32 form list, ...}
# calc sprite file -> (species, form) in the game's icon table
ICON_FORMS = {
    "lugia": (249, 0), "ho-oh": (250, 0), "giratina": (487, 0), "arceus": (493, 0),  # Clefable, Mewlong, Meltan, Melmetal
    "clefable": (36, 0), "meowth": (52, 0), "meowth-alola": (52, 1),                  # Cryptfable, Meowth-Lucky, Meowth-Dune
    "gourgeist-large": (711, 2), "pumpkaboo-super": (710, 3),                         # Alibite, Snagghoul
    "geodude-steam": (19, 1), "rattata-alola": (19, 1), "greninja-ash": (658, 2),     # Georupt-Steam, Mega Greninja
    "kingler-mega": (99, 1), "snorlax-mega": (143, 1), "dragonite-mega": (149, 1), "froslass-mega": (478, 1),
    "eelektross-mega": (604, 1), "chesnaught-mega": (652, 1), "delphox-mega": (655, 1), "barbaracle-mega": (689, 1),
    "dragalge-mega": (691, 1), "drampa-mega": (780, 1),
    "scolipede-mega": (545, 1), "malamar-mega": (687, 1), "necrozma-dawn-wings": (800, 2),   # 2026-12-06; Dawn Wings = Guzzleon
    "kyogre": (382, 0), "gourgeist": (711, 0), "rayquaza-mega": (384, 1),         # Regiflow Water / Fire / Mud
    "groudon": (383, 0), "vikavolt-totem": (738, 1), "rockruff-own-tempo": (546, 0),  # Fawncer, Somnia; Kamini = Cottonee's icon until its own is in the game (then (744, 1))
    # genies: their two forms were swapped in sprite_slots.json (2026-12-13)
    "tornadus": (641, 0), "tornadus-therian": (641, 1), "thundurus": (642, 0), "thundurus-therian": (642, 1),
    "landorus": (645, 0), "landorus-therian": (645, 1),
    "kyurem": (646, 0), "kyurem-white": (646, 1), "kyurem-black": (646, 2),  # (the two were swapped until 2026-12-20)
    # seasons (2026-12-06): game form 0 Spring, 1 Summer, 2 Autumn, 3 Winter (the plain name = Spring)
    "deerling": (585, 0), "deerling-summer": (585, 1), "deerling-autumn": (585, 2), "deerling-winter": (585, 3),
    "sawsbuck": (586, 0), "sawsbuck-summer": (586, 1), "sawsbuck-autumn": (586, 2), "sawsbuck-winter": (586, 3),
}


def lz11(d):
    assert d[0] == 0x11
    size = d[1] | d[2] << 8 | d[3] << 16
    i, out = 4, bytearray()
    if size == 0:
        size = struct.unpack_from("<I", d, 4)[0]; i = 8
    while len(out) < size:
        flags = d[i]; i += 1
        for bit in range(8):
            if len(out) >= size:
                break
            if not flags & (0x80 >> bit):
                out.append(d[i]); i += 1
                continue
            b = d[i]; ind = b >> 4
            if ind == 0:
                n = ((b & 0xF) << 4 | d[i + 1] >> 4) + 0x11; disp = ((d[i + 1] & 0xF) << 8 | d[i + 2]) + 1; i += 3
            elif ind == 1:
                n = ((b & 0xF) << 12 | d[i + 1] << 4 | d[i + 2] >> 4) + 0x111; disp = ((d[i + 2] & 0xF) << 8 | d[i + 3]) + 1; i += 4
            else:
                n = ind + 1; disp = ((b & 0xF) << 8 | d[i + 1]) + 1; i += 2
            for _ in range(n):
                out.append(out[-disp])
    return bytes(out)


def morton(i):  # 3DS texture tiles: 8x8, pixels in Z-order
    x = (i & 1) | (i >> 1 & 2) | (i >> 2 & 4)
    y = (i >> 1 & 1) | (i >> 2 & 2) | (i >> 3 & 4)
    return x, y


MORTON = [morton(i) for i in range(64)]


def icon(member):
    """a/0/6/2 member -> 64x32 RGBA (as the game shows it): LZ11 BFLIM, 32x64 RGBA5551 tiled, stored rotated."""
    d = lz11(member)
    v = np.frombuffer(d[:4096], "<u2").astype(np.int64)
    px = np.stack([(v >> 11 & 31) * 255 // 31, (v >> 6 & 31) * 255 // 31, (v >> 1 & 31) * 255 // 31, (v & 1) * 255], 1).astype(np.uint8)
    w, h = 32, 64
    img = np.zeros((h, w, 4), np.uint8)
    k = 0
    for ty in range(h // 8):
        for tx in range(w // 8):
            for x, y in MORTON:
                img[ty * 8 + y, tx * 8 + x] = px[k]; k += 1
    return np.ascontiguousarray(np.rot90(img[::-1], 1))  # tiles run bottom-up


# site-only size tweaks (the game icon stays as it is): calc sprite file -> scale, shrunk around its feet / centre
SITE_SCALE = {"lugia": 0.85,  # Clefable (Lugia slot): wings were cut off in the sidebar; body ~ Cryptfable's (Dooz 2026-11-30)
              "clefable": 1.05,  # Cryptfable (Clefable slot) 5% bigger
              "druddigon": 1.07, "aerodactyl": 1.07, "aerodactyl-mega": 1.07}  # a bit bigger (Dooz 2026-11-30)
# site-only pixel fixes after the scale: calc sprite file -> {(x, y): RGBA}
SITE_PIXELS = {"lugia": {(12, 19): (255, 255, 255, 255), (12, 20): (82, 164, 180, 255)}}  # 2nd eye lost in the 0.85 shrink


def calc_sprite(member, name=""):
    im = Image.fromarray(icon(member)).transpose(Image.FLIP_LEFT_RIGHT).crop((12, 1, 52, 31))
    s = SITE_SCALE.get(name)
    box = im.getbbox() if s else None
    if box:
        c = im.crop(box)
        c = c.resize((max(1, round(c.width * s)), max(1, round(c.height * s))), Image.NEAREST)
        im = Image.new("RGBA", im.size)
        im.paste(c, ((box[0] + box[2]) // 2 - c.width // 2, box[3] - c.height))
    for (x, y), px in SITE_PIXELS.get(name, {}).items():
        im.putpixel((x, y), px)
    return im


def icon_member(code, species, form):
    base, fem, fl, al, n, _ = struct.unpack_from("<HHIIHH", code, ICON_TABLE - CODE_BASE + 16 * species)
    if not fl or form >= n:  # (form 0 too: the list's first entry can differ from the base icon, e.g. Regiflow-Lava)
        return base
    return struct.unpack_from("<H", code, fl - CODE_BASE + 2 * form)[0]


def main(remix, dry=False, only=None):
    a062 = garc_files(os.path.join(remix, "romfs", "a", "0", "6", "2"))
    code = open(os.path.join(remix, "ExtractedExeFS", ".code.bin"), "rb").read()
    slots_path = os.path.join(HERE, "sprite_slots.json")
    slots = json.load(open(slots_path))
    for name, (sp, fm) in ICON_FORMS.items():
        slots[name] = icon_member(code, sp, fm)
    changed, colors = [], {}
    for name, m in sorted(slots.items()):
        if only and name not in only:
            continue
        new = calc_sprite(a062[m], name)
        path = os.path.join(OUT, name + ".png")
        old = np.asarray(Image.open(path).convert("RGBA")).astype(int) if os.path.exists(path) else None
        nw = np.asarray(new.convert("RGBA")).astype(int)
        # same picture = same see-through pixels and colours within 8 (the old extractor rounded 5-bit colour differently)
        if old is not None and old.shape == nw.shape and np.array_equal(old[..., 3] > 0, nw[..., 3] > 0) and \
                (np.abs(old - nw)[nw[..., 3] > 0][:, :3].max(initial=0) <= 8):
            continue
        changed.append(name)
        if not dry:
            new.save(path)
            colors[name] = glow_color(new.convert("RGBA"))
    print("game minisprites: %d checked, %d changed: %s" % (len(slots), len(changed), ", ".join(changed)))
    if dry or not changed:
        return
    json.dump(dict(sorted(slots.items())), open(slots_path, "w"), indent=0)
    cpath = os.path.join(ROOT, "src", "js", "sprite_colors.js")
    js = open(cpath, encoding="utf-8").read()
    m = re.search(r"var REMIX_SPRITE_COLORS = (\{.*\});", js)
    cur = json.loads(m.group(1))
    overrides = os.path.join(HERE, "glow_overrides.json")
    keep = json.load(open(overrides)) if os.path.exists(overrides) else {}
    cur.update({k: v for k, v in colors.items() if k not in keep})
    open(cpath, "w", encoding="utf-8", newline="").write(js[:m.start(1)] + json.dumps(dict(sorted(cur.items()))) + js[m.end(1):])
    open(os.path.join(ROOT, "src", "js", "sprite_version.js"), "w").write('var REMIX_SPRITE_VERSION = "%d";\n' % int(time.time()))


if __name__ == "__main__":
    only = next((a[7:].split(",") for a in sys.argv if a.startswith("--only=")), None)
    main(sys.argv[1], "--dry" in sys.argv, only)
