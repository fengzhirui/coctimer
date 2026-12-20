"""Generate Android launcher icons from the repo's PWA PNG assets.

Usage:
  python3 scripts/gen-android-icons.py
Requires Pillow (pip install Pillow).
"""

from pathlib import Path
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
RES_DIR = ROOT / "android" / "app" / "src" / "main" / "res"
LEGACY_ICON = ROOT / "assets" / "img" / "pwa-512x512.png"
MASKABLE_ICON = ROOT / "assets" / "img" / "maskable-icon-512x512.png"

LEGACY_SIZES = {
    "mipmap-mdpi": 48,
    "mipmap-hdpi": 72,
    "mipmap-xhdpi": 96,
    "mipmap-xxhdpi": 144,
    "mipmap-xxxhdpi": 192,
}

FOREGROUND_SIZES = {
    "mipmap-mdpi": 108,
    "mipmap-hdpi": 162,
    "mipmap-xhdpi": 216,
    "mipmap-xxhdpi": 324,
    "mipmap-xxxhdpi": 432,
}


def make_round(img: Image.Image) -> Image.Image:
    size = img.size[0]
    mask = Image.new("L", (size, size), 0)
    draw = ImageDraw.Draw(mask)
    draw.ellipse((0, 0, size - 1, size - 1), fill=255)
    out = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    out.paste(img.convert("RGBA"), (0, 0), mask)
    return out


def corner_hex(img: Image.Image, fallback: str = "#f8fafc") -> str:
    rgba = img.convert("RGBA")
    r, g, b, a = rgba.getpixel((0, 0))
    if a < 16:
        return fallback
    return f"#{r:02x}{g:02x}{b:02x}"


def main() -> None:
    if not RES_DIR.exists():
        print(f"[gen-android-icons] {RES_DIR} not found, skipping")
        return

    src_legacy = LEGACY_ICON if LEGACY_ICON.exists() else MASKABLE_ICON
    src_maskable = MASKABLE_ICON if MASKABLE_ICON.exists() else LEGACY_ICON

    if not src_legacy.exists():
        print("[gen-android-icons] No source icon found under assets/img/, skipping")
        return

    legacy_img = Image.open(src_legacy).convert("RGBA")
    maskable_img = Image.open(src_maskable).convert("RGBA")
    bg_hex = corner_hex(maskable_img)

    for folder, size in LEGACY_SIZES.items():
        target_dir = RES_DIR / folder
        target_dir.mkdir(parents=True, exist_ok=True)
        resized = legacy_img.resize((size, size), Image.Resampling.LANCZOS)
        resized.save(target_dir / "ic_launcher.png")
        make_round(resized).save(target_dir / "ic_launcher_round.png")

    for folder, size in FOREGROUND_SIZES.items():
        target_dir = RES_DIR / folder
        target_dir.mkdir(parents=True, exist_ok=True)
        if MASKABLE_ICON.exists():
            fg = maskable_img.resize((size, size), Image.Resampling.LANCZOS)
        else:
            canvas = Image.new("RGBA", (size, size), (0, 0, 0, 0))
            inner_size = int(size * 0.66)
            inner = legacy_img.resize((inner_size, inner_size), Image.Resampling.LANCZOS)
            offset = (size - inner_size) // 2
            canvas.paste(inner, (offset, offset), inner)
            fg = canvas
        fg.save(target_dir / "ic_launcher_foreground.png")

    values_dir = RES_DIR / "values"
    values_dir.mkdir(parents=True, exist_ok=True)
    bg_xml = f"""<?xml version="1.0" encoding="utf-8"?>
<resources>
    <color name="ic_launcher_background">{bg_hex}</color>
</resources>
"""
    (values_dir / "ic_launcher_background.xml").write_text(bg_xml, encoding="utf-8")
    print(f"[gen-android-icons] Generated launcher icons (background={bg_hex})")


if __name__ == "__main__":
    main()
