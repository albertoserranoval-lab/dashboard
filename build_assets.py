#!/usr/bin/env python3
"""Genera la identidad gráfica de fōlio. (fuentes, logotipos, iconos, ilustraciones, Open Graph).

Uso:  python3 tools/build_assets.py
Requiere fontTools, Pillow y Playwright (Chromium). Solo es necesario si se quiere
regenerar los recursos: los archivos finales ya están incluidos en /assets.
"""
import base64, io, shutil, sys
from pathlib import Path

from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from PIL import Image
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
A = ROOT / "assets"
GF = Path("/usr/share/fonts/truetype/google-fonts/ofl")

IVORY, STONE, CHARCOAL, BLUSH = "#F7F5F1", "#E9E5DF", "#252525", "#D8AFC0"
LAVENDER, SAGE, SLATE = "#B4ADCB", "#9CAF94", "#93A8BA"

UNICODES = (list(range(0x20, 0x7F)) + list(range(0xA0, 0x180)) +
            [0x2013, 0x2014, 0x2018, 0x2019, 0x201C, 0x201D, 0x2022, 0x2026, 0x2039, 0x203A,
             0x20AC, 0x2122, 0x2190, 0x2191, 0x2192, 0x2193, 0x2212])


def build_fonts():
    def save(font, name):
        opts = subset.Options()
        opts.flavor = "woff"
        opts.layout_features = ["*"]
        sub = subset.Subsetter(opts)
        sub.populate(unicodes=UNICODES)
        sub.subset(font)
        font.flavor = "woff"
        font.save(A / "fonts" / name)

    INTER = Path("/usr/share/fonts/opentype/inter")
    for weight in ("Regular", "Medium", "SemiBold", "Bold"):
        save(TTFont(INTER / f"Inter-{weight}.otf"), f"inter-{weight.lower()}.woff")
    save(TTFont(GF / "cardo" / "Cardo-Italic.ttf"), "cardo-italic.woff")
    shutil.copy(GF / "cardo" / "OFL.txt", A / "fonts" / "OFL-Cardo.txt")
    for doc in ("/usr/share/doc/fonts-inter/copyright", "/usr/share/doc/fonts-inter/LICENSE.txt"):
        if Path(doc).exists():
            shutil.copy(doc, A / "fonts" / "LICENSE-Inter.txt")
            break


def text_path(text, size, x, y):
    """Convierte texto en Cardo itálica a un trazado SVG (el logotipo no depende de fuentes)."""
    font = TTFont(GF / "cardo" / "Cardo-Italic.ttf")
    glyphs, cmap = font.getGlyphSet(), font.getBestCmap()
    scale = size / font["head"].unitsPerEm
    pen, cursor = SVGPathPen(glyphs), x
    for ch in text:
        g = glyphs[cmap[ord(ch)]]
        g.draw(TransformPen(pen, (scale, 0, 0, -scale, cursor, y)))
        cursor += g.width * scale
    return pen.getCommands(), cursor - x


# ---- Construcción geométrica ------------------------------------------------
def wordmark(ink, accent):
    """'fōlio.' dibujado a medida. Línea base y=100, altura x=46, ascendente y=12, trazo 8."""
    return f'''<g fill="none" stroke="{ink}" stroke-width="8">
    <path d="M16 100V31C16 21 23.5 16 34 16"/><path d="M4 50H31"/>
    <circle cx="66" cy="73" r="23"/>
    <path d="M106 12V100"/><path d="M124 46V100"/>
    <circle cx="165" cy="73" r="23"/>
  </g>
  <path fill="{accent}" d="M50 29h32v7.5H50z"/>
  <circle cx="124" cy="31" r="5.5" fill="{ink}"/>
  <circle cx="204" cy="94" r="6" fill="{accent}"/>'''


def reduced(ink, accent):
    return f'''<g fill="none" stroke="{ink}" stroke-width="8">
    <path d="M16 100V31C16 21 23.5 16 34 16"/><path d="M4 50H31"/>
    <circle cx="66" cy="73" r="23"/>
  </g>
  <path fill="{accent}" d="M50 29h32v7.5H50z"/>
  <circle cx="105" cy="94" r="6" fill="{accent}"/>'''


def symbol(ink, accent):
    """Isotipo (caja 64×64): una ō partida por el pliegue de un folio."""
    return f'''<path fill="{ink}" d="M17 3h30v7H17z"/>
  <path fill="{ink}" d="M30.5 16.05A23 23 0 0 0 30.5 61.95V51.91A13 13 0 0 1 30.5 26.09Z"/>
  <path fill="{accent}" d="M33.5 16.05A23 23 0 0 1 33.5 61.95V51.91A13 13 0 0 0 33.5 26.09Z"/>'''


def svg(viewbox, body, label="fōlio.", bg=None):
    x, y, w, h = viewbox
    back = f'<rect x="{x}" y="{y}" width="{w}" height="{h}" fill="{bg}"/>' if bg else ""
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{x} {y} {w} {h}" width="{w*3}" height="{h*3}" '
            f'role="img" aria-label="{label}">\n  {back}{body}\n</svg>\n')


def build_logos():
    L = A / "logo"
    for tone, ink in (("light", CHARCOAL), ("dark", IVORY)):
        # "light" = para fondos claros; "dark" = para fondos oscuros
        accent = "#B9798F" if tone == "light" else BLUSH
        suffix = f"on-{tone}"
        (L / f"folio-logo-{suffix}.svg").write_text(svg((0, 6, 214, 100), wordmark(ink, accent)))
        horizontal = (f'<g transform="translate(0 25) scale(1.2)">{symbol(ink, accent)}</g>'
                      f'<g transform="translate(94 0)">{wordmark(ink, accent)}</g>')
        (L / f"folio-horizontal-{suffix}.svg").write_text(svg((0, 6, 310, 100), horizontal))
        (L / f"folio-reduced-{suffix}.svg").write_text(svg((0, 6, 116, 100), reduced(ink, accent)))
        (L / f"folio-symbol-{suffix}.svg").write_text(svg((0, 0, 64, 64), symbol(ink, accent)))
        d, _ = text_path("Your personal workspace.", 23, 4, 136)
        lockup = wordmark(ink, accent) + f'<path fill="{ink}" d="{d}"/>'
        (L / f"folio-descriptor-{suffix}.svg").write_text(
            svg((0, 6, 232, 142), lockup, "fōlio. Your personal workspace."))


def tile(radius, scale):
    """Icono de aplicación en caja 512×512. scale controla el margen del isotipo."""
    s = 512 * scale / 64
    off = (512 - 64 * s) / 2
    return (f'<rect width="512" height="512" rx="{radius}" fill="{CHARCOAL}"/>'
            f'<g transform="translate({off} {off - 0.5 * s}) scale({s})">{symbol(IVORY, BLUSH)}</g>')


def illustrations():
    I = A / "images"
    line = '#8F8A82'
    base = lambda body: (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 112" fill="none" '
                         f'stroke="{line}" stroke-width="1.25">{body}</svg>\n')
    art = {
        "empty-tasks": f'<path d="M44 14h58l16 16v70H44z"/><path d="M102 14v16h16"/><path d="M58 46h46M58 60h46M58 74h28"/><path stroke="{BLUSH}" stroke-width="4" d="M58 32h20"/>',
        "empty-subjects": f'<path d="M30 28h26v72H30z" fill="{BLUSH}" fill-opacity=".35"/><path d="M56 18h24v82H56z"/><path d="M80 36h22v64H80z" fill="{SAGE}" fill-opacity=".3"/><path d="m106 38 21-6 18 64-21 6z"/><path d="M16 100h134"/><path d="M62 30h12M62 36h12"/>',
        "empty-stats": f'<path d="M18 96h124"/><path stroke-dasharray="3 4" d="M32 96V70h14v26M60 96V50h14v46M88 96V62h14v34M116 96V32h14v64"/><path stroke="{BLUSH}" stroke-width="4" d="M114 20h18"/>',
        "empty-time": f'<circle cx="80" cy="64" r="38"/><path d="M80 40v24l16 10"/><path stroke="{BLUSH}" stroke-width="4" d="M68 14h24"/>',
        "empty-reviews": f'<path d="M80 30C66 20 46 20 30 26v70c16-6 36-6 50 4 14-10 34-10 50-4V26c-16-6-36-6-50 4z"/><path d="M80 30v70"/><path d="M42 42c9-2 18-1 26 2M42 56c9-2 18-1 26 2"/><path stroke="{BLUSH}" stroke-width="4" d="M96 46h20"/>',
    }
    for name, body in art.items():
        (I / f"{name}.svg").write_text(base(body))


def shot(page, markup, w, h, out, transparent=True):
    page.set_viewport_size({"width": w, "height": h})
    page.set_content(f"<style>*{{margin:0;padding:0}}svg{{display:block;width:{w}px;height:{h}px}}</style>{markup}")
    page.screenshot(path=str(out), omit_background=transparent)


def og_html():
    def font(name):
        return base64.b64encode((A / "fonts" / name).read_bytes()).decode()
    mark = (A / "logo" / "folio-logo-on-light.svg").read_text()
    sym = symbol(CHARCOAL, "#B9798F")
    leaves, x = "", 752
    for color, y, w in [(BLUSH, 214, 96), (LAVENDER, 150, 70), (SAGE, 262, 108), (SLATE, 184, 62), (STONE, 118, 84)]:
        leaves += (f'<rect x="{x}" y="{y}" width="{w}" height="{630-y}" rx="3" fill="{color}"/>'
                   f'<path d="M{x+w/2-16} {y+34}h32" stroke="{CHARCOAL}" stroke-width="5"/>'
                   f'<path d="M{x+14} {y+62}h{w-28}M{x+14} {y+70}h{w-28}" stroke="{CHARCOAL}" stroke-opacity=".35"/>')
        x += w + 6
    leaves += f'<path d="M728 629.5H1200" stroke="{CHARCOAL}"/>'
    return f'''<!doctype html><meta charset="utf-8"><style>
    @font-face{{font-family:S;src:url(data:font/woff;base64,{font("inter-regular.woff")})}}
    @font-face{{font-family:I;src:url(data:font/woff;base64,{font("cardo-italic.woff")})}}
    *{{margin:0;padding:0;box-sizing:border-box}}
    body{{width:1200px;height:630px;background:{IVORY};color:{CHARCOAL};overflow:hidden;position:relative;font-family:S}}
    .art{{position:absolute;inset:0}}
    .sym{{position:absolute;left:88px;top:72px;width:56px;height:56px}}
    .mark{{position:absolute;left:84px;top:208px;width:520px}} .mark svg{{width:100%;height:auto;display:block}}
    h1{{position:absolute;left:90px;top:482px;font:400 42px I;font-style:normal}}
    p{{position:absolute;left:90px;top:546px;font:400 21px S;color:#625E59}}
    </style><body>
    <svg class="art" viewBox="0 0 1200 630">{leaves}</svg>
    <svg class="sym" viewBox="0 0 64 64">{sym}</svg>
    <div class="mark">{mark}</div>
    <h1>Your personal workspace.</h1>
    <p>Estudios, proyectos, tareas y tiempo, en un solo lugar.</p></body>'''


def build_rasters():
    I = A / "icons"
    favicon = svg((0, 0, 512, 512), tile(112, 0.74)).replace('width="1536" height="1536"', "")
    (I / "favicon.svg").write_text(favicon)
    with sync_playwright() as p:
        browser = p.chromium.launch()
        page = browser.new_page(device_scale_factor=1)
        wrap = lambda body: f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">{body}</svg>'
        for size, name in ((16, "favicon-16.png"), (32, "favicon-32.png"), (48, "favicon-48.png")):
            shot(page, wrap(tile(100, 0.8)), size, size, I / name)
        shot(page, wrap(tile(0, 0.66)), 180, 180, I / "apple-touch-icon.png", False)
        shot(page, wrap(tile(112, 0.68)), 192, 192, I / "icon-192.png")
        shot(page, wrap(tile(112, 0.68)), 512, 512, I / "icon-512.png")
        shot(page, wrap(tile(0, 0.54)), 512, 512, I / "icon-maskable-512.png", False)
        shot(page, wrap(tile(0, 0.54)), 192, 192, I / "icon-maskable-192.png", False)
        # Logotipo principal también en PNG (para documentos o redes)
        for tone in ("light", "dark"):
            markup = (A / "logo" / f"folio-logo-on-{tone}.svg").read_text()
            shot(page, markup, 1284, 600, A / "logo" / f"folio-logo-on-{tone}.png")
        page.set_viewport_size({"width": 1200, "height": 630})
        page.set_content(og_html())
        page.evaluate("document.fonts.ready")
        page.screenshot(path=str(A / "og-image.png"))
        browser.close()
    imgs = [Image.open(I / f"favicon-{s}.png").convert("RGBA") for s in (48, 32, 16)]
    imgs[0].save(I / "favicon.ico", format="ICO", sizes=[(48, 48), (32, 32), (16, 16)], append_images=imgs[1:])


if __name__ == "__main__":
    build_fonts(); build_logos(); illustrations(); build_rasters()
    print("Recursos generados en", A)
