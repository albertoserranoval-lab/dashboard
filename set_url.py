#!/usr/bin/env python3
"""Sustituye USUARIO (y el nombre del repositorio, si no es «folio») por los tuyos en los metadatos.

    python3 tools/set_url.py tu-usuario [nombre-del-repositorio]
"""
import sys
from pathlib import Path

if len(sys.argv) < 2:
    sys.exit("Uso: python3 tools/set_url.py tu-usuario [repositorio]")
user, repo = sys.argv[1], (sys.argv[2] if len(sys.argv) > 2 else "folio")
root = Path(__file__).resolve().parent.parent
for name in ("index.html", "robots.txt", "sitemap.xml"):
    path = root / name
    text = path.read_text(encoding="utf-8")
    text = text.replace("https://USUARIO.github.io/folio/", f"https://{user}.github.io/{repo}/")
    path.write_text(text, encoding="utf-8")
print(f"URL pública configurada: https://{user}.github.io/{repo}/")
