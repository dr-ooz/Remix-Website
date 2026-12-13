"""The website always writes Pokémon with its é, however it was typed (game text, Move Guide...).

    python tools/fix_pokemon_accent.py        (runs on every site build, from sync_game_text.py)

Only touches the visible text in the files below; the game's own text is never changed.
"""
import os, re

ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
FILES = ["remix-data/item_descs.json", "remix-data/abilities.json", "remix-data/moves.json", "src/moveguide/move_guide.json"]

for rel in FILES:
    p = os.path.join(ROOT, rel)
    if not os.path.exists(p):
        continue
    text = open(p, encoding="utf8", newline="").read()
    # (not inside file names / links / ids: Pokemon.png, /Pokemon, Pokemon_x)
    new, n = re.subn(r"(?<![\w/.#=-])Pokemon(?![\w/]|\.\w|-\w)", "Pokémon", text)
    if n:
        open(p, "w", encoding="utf8", newline="").write(new)
        print("Pokémon accent:", rel, n)
