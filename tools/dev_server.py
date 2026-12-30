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
# the notes under the boss fights: outside the repo, so they can't go online by accident
NOTES = os.path.join(ROOT, "..", "Boss notes", "boss_notes.json")


# Dooz's yes / no list for the move flags (http://localhost:8765/move-flags), also outside the repo
FLAGS = os.path.join(ROOT, "..", "..", "Notes 12-26", "Move flags")


def move_flags(body=None):
    """body None: the suggestions and Dooz's answers. Else {answers, lists}: saves them, and writes the lists as text."""
    import time, shutil
    with LOCK:
        mine = os.path.join(FLAGS, "answers.json")
        with open(os.path.join(FLAGS, "suggestions.json"), encoding="utf8") as f:
            data = json.load(f)
        if body is None:
            answers = {}
            if os.path.exists(mine):
                with open(mine, encoding="utf8") as f:
                    answers = json.load(f)
            return {"data": data, "answers": answers}
        answers, lists = body["answers"], body["lists"]
        if not isinstance(answers, dict) or not isinstance(lists, dict):
            raise ValueError("not a flag list")
        if os.path.exists(mine):  # how the file was at the start of each day
            old = os.path.join(FLAGS, "Older copies", "answers %s.json" % time.strftime("%Y-%m-%d"))
            if not os.path.exists(old):
                os.makedirs(os.path.dirname(old), exist_ok=True)
                shutil.copyfile(mine, old)
        with open(mine + ".tmp", "w", encoding="utf8") as f:
            json.dump(answers, f, ensure_ascii=False, indent=1)
        os.replace(mine + ".tmp", mine)
        text = ["MOVE FLAGS, as they stand on the page right now", ""]
        for x in data["flags"]:
            now = lists.get(x["id"], {})
            text += ["== %s (flag %d in pk3DS): %d moves" % (x["name"].upper(), x["bit"], len(now.get("yes", []))), ", ".join(sorted(now.get("yes", [])))]
            text += ["Not decided yet: " + ", ".join(sorted(now["open"]))] if now.get("open") else []
            note = str(answers.get(x["id"], {}).get("note", "")).strip()
            text += (["Your notes: " + note] if note else []) + [""]
        with open(os.path.join(FLAGS, "Move flags, final lists.txt"), "w", encoding="utf-8-sig") as f:
            f.write("\n".join(text))
        return {"ok": True}


# Dooz's picks for the TMs and tutors (http://localhost:8765/tm-tutors): saved in Notes 12-26/TMs and tutors, nothing goes into the game
ROSTER = os.path.join(ROOT, "..", "..", "Notes 12-26", "TMs and tutors")


def tm_tutors(body=None):
    import time, shutil
    with LOCK:
        mine = os.path.join(ROSTER, "answers.json")
        with open(os.path.join(ROSTER, "data.json"), encoding="utf8") as f:
            data = json.load(f)
        if body is None:
            answers = {}
            if os.path.exists(mine):
                with open(mine, encoding="utf8") as f:
                    answers = json.load(f)
            return {"data": data, "answers": answers}
        answers = body["answers"]
        places = [("tm", data["tm"])] + [(t[0], t[1]) for t in data["tutors"]]
        size = {k: len(v) for k, v in places}
        size["out"] = 1000                    # moves Dooz ruled out
        size["places"] = len(data["tm"])      # Dooz's own place for a TM, "" = the suggested one
        if not isinstance(answers, dict) or any(k not in size or not isinstance(v, list) or len(v) > size[k] or not all(isinstance(x, str) for x in v) for k, v in answers.items()):
            raise ValueError("not a TM and tutor list")
        if os.path.exists(mine):  # how the file was at the start of each day
            old = os.path.join(ROSTER, "Older copies", "answers %s.json" % time.strftime("%Y-%m-%d"))
            if not os.path.exists(old):
                os.makedirs(os.path.dirname(old), exist_ok=True)
                shutil.copyfile(mine, old)
        with open(mine + ".tmp", "w", encoding="utf8") as f:
            json.dump(answers, f, ensure_ascii=False, indent=1)
        os.replace(mine + ".tmp", mine)
        text = ["TMs AND TUTORS, as picked on the page", ""]
        story, own = data.get("story") or [], answers.get("places", [])
        for k, today in places:
            now = answers.get(k, [])
            if k == "tm" and story:      # TM 1 to 100 in the order you find them
                today = [s[0] for s in story]
                spot = [own[i] if i < len(own) and own[i] else s[1] for i, s in enumerate(story)]
                text += ["== TMs, in the order you find them"] + ["%d. %s   [%s]" % (i + 1, now[i] if i < len(now) and now[i] else "(empty, today: %s)" % w, spot[i]) for i, w in enumerate(today)] + [""]
                continue
            text += ["== " + ("TMs" if k == "tm" else k)] + ["%d. %s" % (i + 1, now[i] if i < len(now) and now[i] else "(empty, today: %s)" % w) for i, w in enumerate(today)] + [""]
        ex, ours = {m[0] for m in data.get("ex", [])}, [m for k, _ in places for m in answers.get(k, []) if m]
        text += ["== Exclusive moves you picked (still marked Exclusive on the site)"] + ([m for m in dict.fromkeys(ours) if m in ex] or ["(none)"]) + [""]
        text += ["== Ruled out"] + (sorted(answers.get("out", [])) or ["(none)"]) + [""]
        with open(os.path.join(ROSTER, "TMs and tutors, picked.txt"), "w", encoding="utf-8-sig") as f:
            f.write("\n".join(text))
        return {"ok": True}


# Dooz's page for which items the sidebar shows (http://localhost:8765/item-list): writes remix-data/item_groups.txt
# The same for Abilities (http://localhost:8765/ability-list): writes remix-data/ability_groups.txt
def item_list(body=None, abilities=False):
    import subprocess, shutil, re
    path = os.path.join(ROOT, "remix-data", "ability_groups.txt" if abilities else "item_groups.txt")
    with LOCK:
        with open(path, encoding="utf8") as f:
            text = f.read()
        head, groups, now = text.split("\n== ")[0].rstrip("\n"), {}, None
        for l in text.splitlines():
            if l.startswith("== "):
                now = groups.setdefault(l[3:].strip(), [])
            elif l.strip() and l[0] != "#" and now is not None:
                now.append(l.strip())
        if body is None and abilities:
            with open(os.path.join(ROOT, "remix-data", "abilities.json"), encoding="utf8") as f:
                descs = dict(json.load(f))
            with open(os.path.join(ROOT, "remix-data", "ability_info.json"), encoding="utf8") as f:
                return {"groups": groups, "descs": descs, "info": json.load(f)}
        if body is None:
            with open(os.path.join(ROOT, "remix-data", "item_descs.json"), encoding="utf8") as f:
                descs = json.load(f)
            with open(os.path.join(ROOT, "src", "js", "remix_item_icons.js"), encoding="utf8") as f:
                icons = json.loads(re.search(r"REMIX_ITEM_ICON_IDS = (\{.*?\});", f.read()).group(1))
            with open(os.path.join(ROOT, "remix-data", "item_sources.json"), encoding="utf8") as f:
                hints = json.load(f)
            return {"groups": groups, "descs": descs, "icons": icons, "hints": hints}
        name, to = body["item"], body["to"]
        if to not in groups or not any(name in g for g in groups.values()):
            raise ValueError("no such item or group")
        for g in groups.values():
            if name in g:
                g.remove(name)
        groups[to].append(name)
        with open(path + ".tmp", "w", encoding="utf8") as f:
            f.write(head + "\n" + "".join("\n== %s\n%s\n" % (g, "\n".join(l)) for g, l in groups.items()))
        os.replace(path + ".tmp", path)
        if abilities:
            return {"ok": True}
        done = subprocess.run([sys.executable, os.path.join(ROOT, "doozdex-sidebar", "extra_data.py")], stdin=subprocess.DEVNULL, capture_output=True, timeout=60)
        if done.returncode:
            raise RuntimeError("saved, but the sidebar's list wasn't rebuilt")
        shutil.copyfile(os.path.join(ROOT, "src", "doozdex-sidebar", "other_items.json"), os.path.join(ROOT, "dist", "doozdex-sidebar", "other_items.json"))
        return {"ok": True}


def boss_notes(body=None):
    """body None: all notes. Else {ids, note}: writes one fight's note, the others stay as they are in the file."""
    import time, shutil
    with LOCK:
        notes = {}
        if os.path.exists(NOTES):
            with open(NOTES, encoding="utf8") as f:
                notes = json.load(f)
        if body is None:
            return notes
        ids, note = [str(int(i)) for i in body["ids"]], body["note"]
        if not ids or not isinstance(note, dict):
            raise ValueError("not a note")
        os.makedirs(os.path.dirname(NOTES), exist_ok=True)
        if os.path.exists(NOTES):  # how the file was at the start of each day
            old = os.path.join(os.path.dirname(NOTES), "Older copies", "boss_notes %s.json" % time.strftime("%Y-%m-%d"))
            if not os.path.exists(old):
                os.makedirs(os.path.dirname(old), exist_ok=True)
                shutil.copyfile(NOTES, old)
        for i in ids:
            notes[i] = note
        with open(NOTES + ".tmp", "w", encoding="utf8") as f:
            json.dump(notes, f, ensure_ascii=False, indent=1)
        os.replace(NOTES + ".tmp", NOTES)
        return {"ok": True}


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

    def reply(self, data):
        out = json.dumps(data).encode()
        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(out)))
        self.end_headers()
        self.wfile.write(out)

    def do_GET(self):
        if self.path.split("?")[0] == "/__boss_notes" and self.client_address[0] in ("127.0.0.1", "::1"):
            try:
                return self.reply(boss_notes())
            except Exception as e:  # noqa
                return self.send_error(500, str(e))
        if self.path.split("?")[0] == "/calc-try" and self.client_address[0] in ("127.0.0.1", "::1"):  # the calc with the try for smaller screens on top, dist/ stays as it is
            try:
                k = os.path.join(ROOT, "..", "..", "Notes 12-26", "Calc on smaller screens")
                page = open(os.path.join(DIST, "index.html"), encoding="utf8").read()
                page = page.replace("</head>", "<style>" + open(os.path.join(k, "try.css"), encoding="utf8").read() + "</style></head>", 1)
                page = page.replace("</body>", "<script>" + open(os.path.join(k, "try.js"), encoding="utf8").read() + "</script></body>", 1).encode("utf8")
            except Exception as e:  # noqa
                return self.send_error(500, str(e)[:80])
            self.send_response(200)
            self.send_header("Content-Type", "text/html; charset=utf-8")
            self.send_header("Content-Length", str(len(page)))
            self.end_headers()
            return self.wfile.write(page)
        if self.path.split("?")[0] in ("/tm-tutors", "/__tm_tutors") and self.client_address[0] in ("127.0.0.1", "::1"):
            try:
                if self.path.startswith("/__"):
                    return self.reply(tm_tutors())
                with open(os.path.join(ROSTER, "page.html"), "rb") as f:
                    page = f.read()
            except Exception as e:
                return self.send_error(500, str(e)[:80])
            self.send_response(200)
            self.send_header("Content-Type", "text/html; charset=utf-8")
            self.send_header("Content-Length", str(len(page)))
            self.end_headers()
            return self.wfile.write(page)
        if self.path.split("?")[0] in ("/move-flags", "/ability-moves", "/__move_flags") and self.client_address[0] in ("127.0.0.1", "::1"):
            try:
                if self.path.startswith("/__"):
                    return self.reply(move_flags())
                with open(os.path.join(os.path.join(FLAGS, "..", "Abilities without moves") if "ability" in self.path else FLAGS, "page.html"), "rb") as f:
                    out = f.read()
                self.send_response(200)
                self.send_header("Content-Type", "text/html; charset=utf-8")
                self.send_header("Content-Length", str(len(out)))
                self.end_headers()
                return self.wfile.write(out)
            except Exception as e:  # noqa
                return self.send_error(500, str(e))
        if self.path.split("?")[0] in ("/item-list", "/__item_list", "/ability-list", "/__ability_list") and self.client_address[0] in ("127.0.0.1", "::1"):
            try:
                if self.path.startswith("/__"):
                    return self.reply(item_list(abilities="ability" in self.path))
                with open(os.path.join(ROOT, "tools", "ability_list.html" if "ability" in self.path else "item_list.html"), "rb") as f:
                    out = f.read()
                self.send_response(200)
                self.send_header("Content-Type", "text/html; charset=utf-8")
                self.send_header("Content-Length", str(len(out)))
                self.end_headers()
                return self.wfile.write(out)
            except Exception as e:  # noqa
                return self.send_error(500, str(e))
        return super().do_GET()

    def do_POST(self):
        route = self.path.split("?")[0]
        if route not in ("/__save", "/__backup", "/__game", "/__boss_notes", "/__trainer", "/__move_flags", "/__tm_tutors", "/__item_list", "/__ability_list") or self.client_address[0] not in ("127.0.0.1", "::1"):
            return self.send_error(404)
        # only this site's own pages: another website open in the browser can't write files through this server
        port = self.server.server_address[1]
        if self.headers.get("Origin") not in (None, "http://localhost:%d" % port, "http://127.0.0.1:%d" % port):
            return self.send_error(403, "not from this site")
        try:
            body = json.loads(self.rfile.read(int(self.headers.get("Content-Length", 0))).decode("utf8"))
            if route == "/__boss_notes":
                return self.reply(boss_notes(body))
            if route in ("/__item_list", "/__ability_list"):
                return self.reply(item_list(body, route == "/__ability_list"))
            if route == "/__tm_tutors":
                return self.reply(tm_tutors(body))
            if route == "/__move_flags":
                return self.reply(move_flags(body))
            if route == "/__trainer":  # the boss team builder: writes the game's Trainer files, see tools/trainer_team.py
                import importlib
                if os.path.join(ROOT, "tools") not in sys.path:
                    sys.path.insert(0, os.path.join(ROOT, "tools"))
                return self.reply(importlib.import_module("trainer_team").request(body))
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
    lib = os.path.normpath(os.path.join(ROOT, "..", "pylib"))   # Pillow for Dooz's own shortcuts, which can't see the one Claude uses
    os.environ["PYTHONPATH"] = os.pathsep.join(filter(None, [os.environ.get("PYTHONPATH"), lib]))
    sys.path.append(lib)
    print("Remix DoozDex dev server: http://localhost:%d  (serving %s)" % (port, DIST))
    ThreadingHTTPServer.request_queue_size = 256  # a page asks for ~100 files at once; the default of 5 refused some of them (12-28)
    ThreadingHTTPServer(("127.0.0.1", port), Handler).serve_forever()
