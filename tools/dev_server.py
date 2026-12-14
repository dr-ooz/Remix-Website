"""Local preview server for the Remix DoozDex site (localhost only).

    python tools/dev_server.py [port]        (default 8769)

Serves dist/ like `python -m http.server`, plus one extra: the site's dev editors can POST /__save to write
their data file straight into the website folder (src/ AND dist/), so "Save" no longer goes to Downloads.
Only the files listed in SAVABLE can be written, and only from this computer.
"""
import json, os, sys, threading
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
DIST = os.path.join(ROOT, "dist")
# data files the dev pages can write -> the text around the saved JSON (a .js data file needs its "var x = ...;")
SAVABLE = {"moveguide/move_guide.json": ("", ""), "pokedex/pokemon_changes.json": ("", ""), "js/remix_reveals.js": ("var REMIX_REVEALS = ", ";\n")}


# the Pokémon Changes page's "Send to game" / "Get from game": one job at a time, the page asks how far it is
JOB = {"done": True, "ok": True, "step": "", "message": ""}
LOCK = threading.Lock()


def start_job(work):
    with LOCK:
        if not JOB["done"]:
            return {"error": "The last one is still running. Give it a minute."}
        JOB.update(done=False, ok=False, step="Starting", message="")

    def go():
        try:
            JOB.update(message=work(), ok=True)
        except Exception as e:  # noqa
            JOB.update(message=str(e) or repr(e), ok=False)
        JOB["done"] = True
    threading.Thread(target=go, daemon=True).start()
    return {"ok": True}


def game_request(body):
    """tools/send_to_game.py and tools/sync_from_game.py, loaded fresh each time so an updated script counts without a restart"""
    import importlib, subprocess
    sys.path.insert(0, os.path.join(ROOT, "tools")) if os.path.join(ROOT, "tools") not in sys.path else None
    act = body.get("act")
    if act == "job":
        return dict(JOB)
    if act in ("preview", "send"):
        for m in ("refresh_evolutions", "sync_personal", "send_to_game"):
            sys.modules.pop(m, None)
        tool = importlib.import_module("send_to_game")
        try:
            if act == "preview":
                return tool.main([])
            only = ",".join(x for x in body.get("only", []) if x.isalnum())
            if not only:
                return {"error": "Nothing is ticked."}

            def work():
                r = tool.main(["--write", "--only", only], lambda s: JOB.update(step=s))
                return "The game files and the site now have these changes." + (" The old game files are kept in " + r["backup"] + "." if r["backup"] else "")
            return start_job(work)
        except tool.Stop as e:
            return {"error": str(e)}
    if act == "get":
        def work():
            p = subprocess.Popen([sys.executable, "-u", os.path.join(ROOT, "tools", "sync_from_game.py")], cwd=ROOT, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, encoding="utf8", errors="replace")
            tail = []
            for line in p.stdout:
                tail = (tail + [line.strip()])[-6:]
                if line.startswith(">"):
                    JOB["step"] = line[1:].split("(")[0].strip()[:70]
            if p.wait():
                raise Exception("It stopped partway: " + " ".join(tail)[-500:])
            return "The site now has everything from the game files."
        return start_job(work)
    return {"error": "Unknown request."}


class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *a, **k):
        super().__init__(*a, directory=DIST, **k)

    def end_headers(self):
        self.send_header("Cache-Control", "no-cache")
        super().end_headers()

    def do_POST(self):
        route = self.path.split("?")[0]
        if route not in ("/__save", "/__backup", "/__game") or self.client_address[0] not in ("127.0.0.1", "::1"):
            return self.send_error(404)
        # only this site's own pages: another website open in the browser can't write files through this server
        port = self.server.server_address[1]
        if self.headers.get("Origin") not in (None, "http://localhost:%d" % port, "http://127.0.0.1:%d" % port):
            return self.send_error(403, "not from this site")
        try:
            body = json.loads(self.rfile.read(int(self.headers.get("Content-Length", 0))).decode("utf8"))
            if route == "/__game":
                out = json.dumps(game_request(body)).encode()
                self.send_response(200)
                self.send_header("Content-Type", "application/json")
                self.send_header("Content-Length", str(len(out)))
                self.end_headers()
                return self.wfile.write(out)
            rel = body["path"]
            if rel not in SAVABLE:
                return self.send_error(403, "not a savable file")
            text = body["content"]
            json.loads(text)  # must be valid JSON
            if route == "/__backup":
                # a dated copy in "Remix Website/Saved from the site/auto-backups" (the newest 40 are kept)
                import time, glob
                folder = os.path.join(ROOT, "..", "Saved from the site", "auto-backups")
                os.makedirs(folder, exist_ok=True)
                name = os.path.splitext(os.path.basename(rel))[0]
                why = "".join(ch for ch in str(body.get("why", "auto")) if ch.isalnum() or ch in "-_ ")[:20]
                dest = os.path.join(folder, "%s %s (%s).json" % (name, time.strftime("%Y-%m-%d %H%M%S"), why))
                with open(dest, "w", encoding="utf8") as f:
                    f.write(text)
                for old in sorted(glob.glob(os.path.join(folder, name + " *.json")))[:-40]:
                    os.remove(old)
                out = json.dumps({"ok": True, "backup": os.path.basename(dest)}).encode()
                self.send_response(200)
                self.send_header("Content-Type", "application/json")
                self.send_header("Content-Length", str(len(out)))
                self.end_headers()
                return self.wfile.write(out)
            for base in (os.path.join(ROOT, "src"), DIST):
                dest = os.path.join(base, *rel.split("/"))
                tmp = dest + ".tmp"
                with open(tmp, "w", encoding="utf8") as f:
                    f.write(text.join(SAVABLE[rel]))
                os.replace(tmp, dest)
            out = json.dumps({"ok": True, "saved": rel, "bytes": len(text.encode("utf8"))}).encode()
            self.send_response(200)
            self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(out)))
            self.end_headers()
            self.wfile.write(out)
        except Exception as e:  # noqa
            self.send_error(500, str(e))


if __name__ == "__main__":
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8769
    print("Remix DoozDex dev server: http://localhost:%d  (serving %s)" % (port, DIST))
    ThreadingHTTPServer(("127.0.0.1", port), Handler).serve_forever()
