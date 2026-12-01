"""Copy the front end into docs/ so GitHub Pages can host the Local Mode demo.

Usage (from the project root):  python scripts/build_pages.py
Then on GitHub: Settings -> Pages -> Branch: main, Folder: /docs.
(docs/ is git-ignored by default; remove it from .gitignore before committing it.)
"""
import shutil
from pathlib import Path

root = Path(__file__).resolve().parent.parent
docs = root / "docs"
if docs.exists():
    shutil.rmtree(docs)
docs.mkdir()
shutil.copy(root / "templates" / "index.html", docs / "index.html")
shutil.copytree(root / "static", docs / "static")
(docs / ".nojekyll").touch()
print("Built", docs)
