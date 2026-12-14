"""Sync the whole site from the game in one go: every Remix Files change (stats, types, abilities, learnsets, moves,
trainers, evolution levels, box icons) -> remix-data / sprites, then rebuild the calc, the DoozDex sidebar and dist/.

Usage:  python tools/sync_from_game.py ["<!Remix Files folder>"]     (default below; it must hold romfs/ + ExtractedExeFS/)
        python tools/sync_from_game.py --no-build                   (data only, skip the rebuild)

Read-only on the game files. New species living in reused slots (Clefable in Lugia's, Mewlong in Ho-Oh's, Meltan /
Melmetal in Giratina's / Arceus's, Alibite in Gourgeist-Large's) and the Remix megas are mapped in
tools/sync_personal.py (REMIX_MEGAS, ADD_FORMS), remix-data/species_renames.json and tools/sync_game_sprites.py
(ICON_FORMS), so they follow the game like everything else. Game text (abilities/items/moves) syncs on every build.
RemixHex has its own port: tools/port_swelthex.py.
"""
import os, subprocess, sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.join(HERE, "..")
DEFAULT = r"D:/3ds Hacking Stuff/PackEnglishV9/PackEnglishV9/!Remix Files"


def run(*cmd):
    print(">", " ".join(os.path.basename(c) if c.endswith(".py") else c for c in cmd), flush=True)
    subprocess.run(cmd, cwd=ROOT, check=True, shell=(os.name == "nt" and cmd[0] in ("npm", "node")))


def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    remix = args[0] if args else DEFAULT
    romfs = os.path.join(remix, "romfs")
    py = sys.executable
    for tool in ("sync_moves.py", "refresh_move_extras.py", "sync_personal.py", "sync_learnsets.py",
                 "refresh_evo_levels.py", "export_trainers.py", "build_move_blurbs.py"):
        run(py, os.path.join(HERE, tool), romfs)
    run(py, os.path.join(HERE, "sync_game_sprites.py"), remix)
    if "--no-build" in sys.argv:
        return
    run("npm", "run", "compile")                        # calc data + calc + dist
    run("npm", "--prefix", "doozdex-sidebar", "run", "build")
    run(py, os.path.join(HERE, "refresh_evolutions.py"), romfs)  # the Pokémon Changes page's evolution lines
    run("node", "build", "view")                        # copy the fresh sidebar into dist
    print("done - check the site, then commit")


if __name__ == "__main__":
    main()
