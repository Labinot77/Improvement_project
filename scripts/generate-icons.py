"""
Render the app icons from the Life Tracker mark (app/components/BrandMark.tsx).

    python3 scripts/generate-icons.py

Writes to public/icons/ and app/favicon.ico:
  icon-192.png, icon-512.png    rounded tile, transparent corners (install icon, shortcuts)
  icon-maskable-512.png         full-bleed tile, mark inside the 80% safe zone (Android masks it)
  apple-touch-icon.png (180)    full-bleed, no transparency (iOS rounds it itself)
  badge-96.png                  white mark on transparent: Android's status-bar notification badge
  favicon.ico (16/32/48)        rounded tile

Needs Python Playwright (Chromium) and Pillow. Keep MARK below in step with BrandMark.tsx.
"""

from io import BytesIO
from pathlib import Path

from PIL import Image
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "public" / "icons"

# Same paths as BrandMark.tsx (24-unit grid)
RING = "M8.06 5.28A8.4 8.4 0 1 0 19.89 9.83"
LINE = "M7.46 14.52 10.52 11.68 12.79 13.49 17.45 8.61"
DOT = (18.58, 7.36)


def mark(scale: float, ox: float, oy: float, *, mono: bool = False, width: float = 1.75) -> str:
    """The mark on a 512 canvas: `scale` px per grid unit, offset (ox, oy)."""
    stroke = "#ffffff" if mono else "url(#st)"
    ring_opacity = "1" if mono else ".6"
    dot = "#ffffff" if mono else "#ebfdd2"
    return f"""
<g transform="translate({ox} {oy}) scale({scale})" fill="none" stroke-linecap="round" stroke-linejoin="round">
  <path d="{RING}" stroke="{stroke}" stroke-width="{width}" stroke-opacity="{ring_opacity}"/>
  <path d="{LINE}" stroke="{stroke}" stroke-width="{width * 1.06}"/>
  <circle cx="{DOT[0]}" cy="{DOT[1]}" r="1.62" fill="{dot}"/>
</g>"""


DEFS = """
<defs>
  <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="#21321c"/><stop offset="1" stop-color="#0a0f09"/>
  </linearGradient>
  <linearGradient id="st" gradientUnits="userSpaceOnUse" x1="4" y1="20" x2="20" y2="5">
    <stop offset="0" stop-color="#5a8a4b"/><stop offset=".6" stop-color="#a8e672"/><stop offset="1" stop-color="#dcfcaa"/>
  </linearGradient>
  <radialGradient id="glow" cx=".73" cy=".32" r=".55">
    <stop offset="0" stop-color="#b5f36b" stop-opacity=".30"/><stop offset="1" stop-color="#b5f36b" stop-opacity="0"/>
  </radialGradient>
</defs>"""


def tile(rounded: bool, safe: float = 1.0) -> str:
    """The icon: dark plate, glow behind the breakout point, the mark. `safe` shrinks the mark."""
    rx = 'rx="112"' if rounded else ""
    s = 512 / 24 * 0.86 * safe  # the mark fills ~86% of the tile
    o = (512 - 24 * s) / 2
    return f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">{DEFS}
<rect width="512" height="512" {rx} fill="url(#bg)"/><rect width="512" height="512" {rx} fill="url(#glow)"/>
{mark(s, o, o + s * 0.15)}</svg>"""


def badge() -> str:
    s = 512 / 24 * 0.98
    o = (512 - 24 * s) / 2
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">{mark(s, o, o + s * 0.15, mono=True, width=2.3)}</svg>'


def render(page, svg: str, size: int) -> Image.Image:
    page.set_viewport_size({"width": 512, "height": 512})
    page.set_content(f'<body style="margin:0;background:transparent">{svg}</body>')
    png = page.screenshot(omit_background=True, clip={"x": 0, "y": 0, "width": 512, "height": 512})
    return Image.open(BytesIO(png)).convert("RGBA").resize((size, size), Image.LANCZOS)


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as p:
        page = p.chromium.launch().new_page()
        rounded = render(page, tile(True), 512)
        rounded.save(OUT / "icon-512.png")
        rounded.resize((192, 192), Image.LANCZOS).save(OUT / "icon-192.png")
        render(page, tile(False, safe=0.78), 512).save(OUT / "icon-maskable-512.png")
        render(page, tile(False), 180).convert("RGB").save(OUT / "apple-touch-icon.png")
        render(page, badge(), 96).save(OUT / "badge-96.png")
        rounded.save(ROOT / "app" / "favicon.ico", sizes=[(16, 16), (32, 32), (48, 48)])
    print("Icons written to", OUT)


if __name__ == "__main__":
    main()
