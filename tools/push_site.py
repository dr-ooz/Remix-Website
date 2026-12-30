"""Dooz' own push button: checks what would become public, shows it in plain words, asks, then commits and pushes the site.
python tools/push_site.py          everything, asks before it does anything
python tools/push_site.py check    only looks, changes nothing"""
import json, os, re, subprocess, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); os.chdir(ROOT); LOOK = "check" in sys.argv[1:]
ENV = dict(os.environ, GIT_TERMINAL_PROMPT="0", GCM_INTERACTIVE="never")
ME = ["-c", "user.name=dr-ooz", "-c", "user.email=dr-ooz@users.noreply.github.com"]
NEVER = ("calc/LICENSE", "calc/README.md", "tools/_tmp_fix.py", "dist/.quick",
         "src/gallery/resized.json", "dist/gallery/resized.json", "tools/build_resized.py")      # (Resized: Dooz's view only until the new pictures are in)
# always look changed, or don't belong on the site
HIDDEN = ("src/gallery/showcases/", "dist/gallery/showcases/", "src/gallery/resized/", "dist/gallery/resized/")                     # unfinished showcases
FOLDERS = ("src/", "dist/", "remix-data/", "tools/", "calc/", "doozdex-sidebar/", "build", "package", ".gitignore", "README", "index.html")
def git(*a, quiet=False):
    r = subprocess.run(["git", *a], capture_output=True, text=True, encoding="utf-8", errors="replace", env=ENV)
    if r.returncode and not quiet: stop("Git said: " + (r.stderr or r.stdout).strip()[-600:])
    return r.stdout
def stop(why): print("\nSTOPPED, nothing went public.\n" + why); sys.exit(1)
def ask(q):
    if LOOK: print(q + "  (only looking)"); return True
    return input(q + "  Type y and press Enter: ").strip().lower() in ("y", "yes")
def old(f):
    r = subprocess.run(["git", "show", "origin/main:" + f], capture_output=True, env=ENV); return r.stdout.decode("utf-8", "replace") if not r.returncode else None
def new(f): return open(f, encoding="utf-8", errors="replace").read() if os.path.exists(f) else ""
def some(l, n=25): return "\n".join("   " + str(x) for x in l[:n]) + (f"\n   ... and {len(l)-n} more" if len(l) > n else "")

def cleaned():
    """Unrevealed Pokemon and Trainer teams never go into the finished site's files (Dooz 12-29, choice A): cleaned copies are saved for the upload, the files on this PC stay complete."""
    C = os.path.join(ROOT, "..", "..", "Notes 12-26", "Cleaned site files")
    for s in ("clean.js", "finish.js"):
        if subprocess.run(["node", os.path.join(C, s)], capture_output=True, stdin=subprocess.DEVNULL).returncode: stop(f"The cleaned files couldn't be made ({s}). Ask Claude.")
    D = os.path.join(C, "dist")
    for d, _, fs in os.walk(D):
        for f in fs:
            p = os.path.join(d, f); h = git("hash-object", "-w", p).strip()
            git("update-index", "--add", "--cacheinfo", "100644," + h + ",dist/" + os.path.relpath(p, D).replace("\\", "/"))

def main():
    print("Looking at what changed since the site was last updated ...", flush=True)
    if not LOOK: git("fetch", "origin", "main")
    if git("branch", "--show-current").strip() != "main": stop("The folder is not on the main branch. Ask Claude.")
    if git("rev-list", "HEAD..origin/main").strip(): stop("The site online has changes this folder doesn't have. Ask Claude to bring them together first.")
    files = [x[3:] for x in git("-c", "core.quotepath=off", "status", "--porcelain", "-uall", "-z").split("\0") if x]
    page = new("dist/doozdex-sidebar/index.html"); used = set(re.findall(r"assets/([\w.-]+)", page))
    stale = lambda f: "/doozdex-sidebar/assets/" in f and os.path.basename(f) not in used and os.path.exists(f)
    files = [f for f in files if f not in NEVER and not stale(f)]
    for d in ("src", "dist"):      # the sidebar's program is left out by .gitignore, so it is looked up by name
        for a in used:
            f = f"{d}/doozdex-sidebar/assets/{a}"
            if os.path.exists(f) and f not in files and not git("ls-files", f).strip(): files.append(f)
    waiting = git("log", "--format=%s", "origin/main..HEAD").splitlines(); going = [x for x in git("diff", "--name-only", "origin/main..HEAD").splitlines()]
    if not files and not waiting: print("\nThe site online is already the same as here. Nothing to do."); return

    # ---- things that must stay hidden ----
    bad = [f for f in files + going + git("ls-files", *HIDDEN).splitlines() if f.startswith(HIDDEN)]
    if bad: stop("These are unfinished showcases and must stay hidden:\n" + some(bad))
    odd = [f for f in files if not f.startswith(FOLDERS)]
    if odd: stop("These files are not part of the site. Ask Claude what they are:\n" + some(odd))
    big = [f"{f} ({os.path.getsize(f)//2**20} MB)" for f in files if os.path.exists(f) and os.path.getsize(f) > 40*2**20]
    if big: stop("These files are too big for the site:\n" + some(big))
    for f in ("js/remix_reveals.js", "js/remix_item_reveal.js", "js/remix_view.js"):
        if not os.path.exists("dist/" + f) or new("src/" + f).replace("\r", "") != new("dist/" + f).replace("\r", ""): stop(f"{f}: the finished site is not the same as the work folder, so something hidden could show. Build the site first (node build view).")

    if subprocess.run(["node", "tools/pack_calc.js", "check"], capture_output=True, stdin=subprocess.DEVNULL).returncode: stop("The calc page's packed files are older than the real ones. Run: node tools/pack_calc.js")

    # ---- what visitors will newly see ----
    print("\nWHAT CHANGES ONLINE"); news = False
    names = lambda t: set(re.findall(r'"([^"]+)"\s*:\s*(?:"done"|"progress")', t or ""))
    fresh = sorted(names(new("src/js/remix_reveals.js")) - names(old("src/js/remix_reveals.js")))
    if (old("src/js/remix_reveals.js") or "").replace("\r", "") != new("src/js/remix_reveals.js").replace("\r", ""):
        news = True; print("\n Which Pokémon are revealed was changed." + (" Newly revealed:\n" + some(fresh, 60) if fresh else ""))
    for f, what in (("abilities", "Ability texts"), ("item_descs", "Item texts"), ("item_names", "Item names"), ("item_only_effects", "Item effects"), ("moves", "Moves"), ("move_blurbs", "Move texts")):
        try: a, b = json.loads(old(f"remix-data/{f}.json") or "{}"), json.loads(new(f"remix-data/{f}.json") or "{}")
        except ValueError: stop(f"remix-data/{f}.json can't be read. Ask Claude.")
        if a == b: continue
        ch = sorted(k for k in set(a) | set(b) if a.get(k) != b.get(k)) if isinstance(a, dict) and isinstance(b, dict) else ["the list"]
        news = True; print(f"\n {what} that are new or changed:\n" + some(ch, 40))
    pages = {}
    for f in set(files + going):
        k = next((n for p, n in (("dist/gallery", "Art gallery pictures"), ("dist/js", "Page programs"), ("dist/css", "Looks"), ("dist/doozdex-sidebar", "Sidebar"), ("dist/pokedex", "PokéDex page"), ("dist/moveguide", "MoveDex"), ("dist/img", "Pictures"), ("dist/", "Pages")) if f.startswith(p)), None)
        if k: pages[k] = pages.get(k, 0) + 1
    print("\n Files: " + ", ".join(f"{k} {v}" for k, v in sorted(pages.items())) + ".")
    if waiting: print("\n Already saved and waiting to go online:\n" + some(waiting))
    print("\nChecked: unfinished showcases stay hidden, the hidden list on the finished site is the same as here, no strange or huge files.")
    if news and not ask("\nMay everything named above be seen by everyone?"): stop("Tell Claude which of them should stay off the site for now.")
    # names that are still secret: the list and the check are in Dooz's notes, not in this public folder (12-29)
    chk = os.path.join(ROOT, "..", "..", "Notes 12-26", "Upload without the teams", "check_names.py")
    if os.path.exists(chk):
        r = subprocess.run([sys.executable, chk, "site"], capture_output=True, text=True, encoding="utf-8", errors="replace", stdin=subprocess.DEVNULL, env=dict(ENV, PYTHONIOENCODING="utf-8"))
        if r.returncode:
            why = "These name something that must stay secret for now. Ask Claude to put the site online without them.\n" + (r.stdout or r.stderr).strip()[-3000:]
            if LOOK: print("\n" + why)
            else: stop(why)
    # new Trainer teams: the pages hide them, but they can be read in the site's files (12-29)
    sets = lambda t: set(re.findall(r'"([^"]+ #\d+)"\s*:', t or "")); f = "dist/js/data/sets/gen7.js"
    teams = sorted(x for x in sets(new(f)) - sets(old(f)) if x[0].isascii()) if f in files or f in going else []
    if teams:
        print("\n These Trainer teams are new. The pages hide them, but somebody who digs in the site's files could read them:\n" + some(teams, 40))
        if not ask("\nUpload these teams too?"): stop("Ask Claude to put the site online without these teams.")
    if LOOK: print("\nOnly looked. Nothing was changed."); return
    note = input("\nWhat is this update? (a few words, or just Enter) ").strip() or "Site update"
    if not ask("Put it online now?"): stop("You can start this again any time.")
    if files:
        print("Saving ... (many pictures can take a few minutes)", flush=True)
        for i in range(0, len(files), 200): git("add", "-f", "--", *files[i:i+200])
        cleaned()
        git(*ME, "commit", "-m", note)
    print("Sending ...", flush=True); r = subprocess.run(["git", "push", "origin", "main"], env=ENV)
    if r.returncode: print("\nSending didn't work. Your update is saved here; start this again to try once more, or ask Claude."); sys.exit(1)
    print("\nDONE. The site updates by itself in a few minutes: https://dr-ooz.github.io/Remix-Website/dist/")
if __name__ == "__main__":
    try: sys.stdout.reconfigure(encoding="utf-8")
    except Exception: pass
    main()
