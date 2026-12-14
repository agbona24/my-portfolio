"""Write compressed WebP copies of the project screenshots for the homepage.

The originals in public/project are ~3358x2094 PNGs (131 MB in total). The
homepage loads the copies in public/project/optimized instead. Run again after
adding a screenshot:  python3 scripts/optimize-project-images.py
"""
from pathlib import Path
from PIL import Image

SRC = Path(__file__).resolve().parent.parent / "public" / "project"
OUT = SRC / "optimized"
OUT.mkdir(exist_ok=True)

for png in sorted(SRC.glob("*.png")):
    if " " in png.name:  # unattached screenshots
        continue
    im = Image.open(png).convert("RGB")
    for width, suffix in ((1600, ""), (720, "-sm")):
        copy = im.resize((width, round(im.height * width / im.width)), Image.LANCZOS)
        copy.save(OUT / f"{png.stem}{suffix}.webp", "WEBP", quality=78, method=4)
    print(png.name)
