"""Copies what changed in src/ to the finished site (dist/) in a few seconds and renews the version stamps, so the browser and the push button see the same files.
No calc and no game texts: those need "node build view".      python tools/quick_copy.py"""
import hashlib, os, re, shutil
os.chdir(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
def main():
    n = 0
    for d in ("js", "css", "moveguide", "gallery", "doozdex-sidebar", "pokedex", "img"):
        for r, _, fs in os.walk("src/" + d):
            for f in fs:
                a = os.path.join(r, f); b = "dist" + a[3:]
                if not os.path.exists(b) or os.stat(b).st_mtime < os.stat(a).st_mtime: os.makedirs(os.path.dirname(b), exist_ok=True); shutil.copyfile(a, b); n += 1
    for t in ("gallery", "moveguide", "pokedex"):      # the pages themselves; the calculator page needs the full build
        a, b = f"src/{t}.template.html", f"dist/{t}.html"
        if os.path.exists(a) and os.stat(b).st_mtime < os.stat(a).st_mtime: shutil.copyfile(a, b); n += 1
    def stamp(m):
        try: return f'{m[1]}="./{m[2]}?' + hashlib.md5(open("dist/" + m[2], "rb").read()).hexdigest()[:8] + '"'
        except OSError: return m[0]
    for f in [x for x in os.listdir("dist") if x.endswith(".html")]:
        t = open("dist/" + f, encoding="utf-8", newline="").read(); u = re.sub(r'(src|href)="\./([^"?]*?)\?[a-z0-9]*"', stamp, t)
        if u != t: open("dist/" + f, "w", encoding="utf-8", newline="").write(u)
    import subprocess
    subprocess.run(["node", "tools/pack_calc.js"], stdin=subprocess.DEVNULL, check=True)      # the calc page's packed files
    print(n, "files copied to the finished site"); return n
if __name__ == "__main__": main()
