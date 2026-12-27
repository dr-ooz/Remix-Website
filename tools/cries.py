"""Custom cries for the art gallery ("Videos and cries").
Reads them from the installed game (read only) and writes src/gallery/cries/<name>.wav + src/gallery/cries.json.
A NEW CRY: add one line to CRIES (name in the gallery: voice entry in the game), run  python tools/cries.py , then python tools/quick_copy.py .
Voice entry = the species number, or for a form its row in the voice table (see Cries/crylib.py)."""
import os, sys, json, struct, types
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(HERE, "..", "src", "gallery")
MODS = os.path.join(os.environ["APPDATA"], "Citra", "load", "mods", "00040000001B5000", "romfs", "a", "0", "7", "3")
CRIES = {
    "Voltorb": 100, "Electrode": 101, "Mewlong": 250, "Vitabeat": 988, "Ditto": 132, "Dragonite-Mega": 830, "Dragalge-Mega": 836, "Malamar-Mega": 828,
    "Alibite": 936, "Scnypper": 0x3C5, "Snagghoul": 0x3A6, "Regiflow-Mud": 985, "Regiflow-Water": 382, "Regiflow-Lava": 711,
    "Georupt-Magma": 74, "Georupt-Steam": 0x3DF, "Neurego": 826, "Chrysalyx": 266, "Guzzleon": 1064,
    # custom cry, but no family in the gallery yet: they show up by themselves once there is one
    "Kangakid": 531, "Zygarde-Core": 1021, "Meltan": 487, "Melmetal": 493, "Froslass-Mega": 829, "Drampa-Mega": 831, "Chesnaught-Mega": 832,
    "Delphox-Mega": 833, "Barbaracle-Mega": 834, "Eelektross-Mega": 835, "Scolipede-Mega": 837}
class GA:
    def __init__(s,p):
        s.d=open(p,'rb').read(); d=s.d; hs=struct.unpack_from('<I',d,4)[0]; s.do=struct.unpack_from('<I',d,0x10)[0]
        n=struct.unpack_from('<H',d,hs+8)[0]; fb=hs+struct.unpack_from('<I',d,hs+4)[0]; s.m=[struct.unpack_from('<3I',d,fb+12+o+4) for o in struct.unpack_from('<%dI'%n,d,hs+12)]
    def read(s,i): a,b,l=s.m[i]; return s.d[s.do+a:s.do+a+l]

q = types.ModuleType("garc"); q.garc = GA; sys.modules["garc"] = q
sys.path.insert(0, os.path.join(HERE, "..", "..", "..", "Cries")); import crylib as C, numpy as np
code = open(C.CODE, "rb").read(); u = lambda a: struct.unpack_from("<I", code, a - 0x100000)[0]; T = u(0x3BE314); g = GA(MODS)
os.makedirs(os.path.join(OUT, "cries"), exist_ok=True); L = {}
for n, i in CRIES.items():
    x = g.read(u(T + 20 * i + 4) >> 16); ib, fb = C.u32(0x18, x), C.u32(0x24, x); _, _, wo, ws = struct.unpack_from("<HHiI", x, ib + 0xC)
    p, r = C.decode_cwav(x[fb + 8 + wo:fb + 8 + wo + ws]); f = os.path.join(OUT, "cries", n + ".wav"); C.save_wav(f, np.asarray(p), r); L[n] = os.path.getsize(f)
with open(os.path.join(OUT, "cries.json"), "w", encoding="utf-8") as h: json.dump(L, h, ensure_ascii=False); h.flush(); os.fsync(h.fileno())
print(len(L), "cries")
