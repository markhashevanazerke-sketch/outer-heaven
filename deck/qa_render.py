# QA-рендер PPTX в PNG (без LibreOffice): фигуры + текст с метриками
# DejaVu ~ Arial (чуть шире — консервативно), DejaVu Mono ~ Courier New
import sys
from pptx import Presentation
from pptx.util import Emu
from pptx.enum.text import PP_ALIGN
from PIL import Image, ImageDraw, ImageFont

FONT_DIR = "/usr/share/fonts/TTF"
FONTS = {
    (False, False): f"{FONT_DIR}/DejaVuSans.ttf",
    (True, False): f"{FONT_DIR}/DejaVuSans-Bold.ttf",
    (False, True): f"{FONT_DIR}/DejaVuSans-Oblique.ttf",
    (True, True): f"{FONT_DIR}/DejaVuSans-BoldOblique.ttf",
    (False, "mono"): f"{FONT_DIR}/DejaVuSansMono.ttf",
    (True, "mono"): f"{FONT_DIR}/DejaVuSansMono-Bold.ttf",
}
_font_cache = {}

def get_font(name, size_px, bold, italic):
    mono = "mono" in (name or "").lower() or name in ("Courier New", "JetBrains Mono")
    key = (bold, italic and not mono, mono, round(size_px))
    if key not in _font_cache:
        face = FONTS[(bold, "mono" if mono else (italic or False))]
        _font_cache[key] = ImageFont.truetype(face, max(6, round(size_px)))
    return _font_cache[key]

EMU = 914400.0
def px(v):
    if v is None: return 0
    return v / EMU * 96.0

def run_props(run):
    sz = run.font.size.pt if run.font.size else 18
    bold = bool(run.font.bold)
    italic = bool(run.font.italic)
    color = (180, 190, 200)
    try:
        if run.font.color and run.font.color.type is not None:
            c = run.font.color.rgb
            color = (c[0] if isinstance(c[0], int) else int(str(c)[0:2], 16),
                     int(str(c)[2:4], 16), int(str(c)[4:6], 16))
    except Exception:
        pass
    spc = 0
    rPr = run._r.find("{http://schemas.openxmlformats.org/drawingml/2006/main}rPr")
    if rPr is not None and rPr.get("spc"):
        spc = int(rPr.get("spc")) / 100.0 * 96.0 / 72.0
    name = run.font.name or "Arial"
    return sz, bold, italic, color, spc, name

def text_width(d, text, font, spc):
    if spc <= 0:
        return d.textlength(text, font=font)
    return sum(d.textlength(ch, font=font) for ch in text) + spc * max(0, len(text) - 1)

def draw_run(d, x, y, text, font, color, spc):
    cx = x
    for ch in text:
        d.text((cx, y), ch, font=font, fill=color)
        cx += d.textlength(ch, font=font) + (spc if spc > 0 else 0)
    return cx

def fill_of(shape):
    try:
        f = shape.fill
        if f.type is not None and str(f.type) != "MSO_FILL_TYPE.BACKGROUND (5)":
            c = f.fore_color.rgb
            return (int(str(c)[0:2], 16), int(str(c)[2:4], 16), int(str(c)[4:6], 16))
    except Exception:
        pass
    return None

def line_of(shape):
    try:
        ln = shape.line
        if ln.fill.type is not None:
            c = ln.color.rgb
            w = max(1, round((ln.width.pt if ln.width else 1) * 96 / 72))
            return (int(str(c)[0:2], 16), int(str(c)[2:4], 16), int(str(c)[4:6], 16)), w
    except Exception:
        pass
    return None

def render(path, outdir):
    prs = Presentation(path)
    W, H = px(prs.slide_width), px(prs.slide_height)
    W, H = int(W), int(H)
    for si, slide in enumerate(prs.slides, 1):
        img = Image.new("RGB", (W, H), (2, 4, 9))
        d = ImageDraw.Draw(img)
        for sh in slide.shapes:
            try:
                x, y, w, h = px(sh.left), px(sh.top), px(sh.width), px(sh.height)
            except Exception:
                continue
            # picture
            if sh.shape_type == 13:  # PICTURE
                try:
                    blob = sh.image.blob
                    import io
                    pim = Image.open(io.BytesIO(blob)).convert("RGB")
                    if sh.transparency is not None:
                        pim.putalpha(int((100 - sh.transparency) * 255 / 100))
                        img.paste(pim, (int(x), int(y)), pim)
                        d = ImageDraw.Draw(img)
                    else:
                        pim = pim.resize((max(1, int(w)), max(1, int(h))))
                        img.paste(pim, (int(x), int(y)))
                        d = ImageDraw.Draw(img)
                    continue
                except Exception as e:
                    print("pic err", e)
                    continue
            # autoshape
            st = str(sh.shape_type)
            if "AUTO" in st or "LINE" in st or "RECT" in st or "OVAL" in st or "ELLIPSE" in st:
                fl = fill_of(sh)
                ln = line_of(sh)
                # line shape: w=0 или h=0
                if h < 2 and ln:
                    d.line([x, y, x + w, y], fill=ln[0], width=ln[1])
                    continue
                if w < 2 and ln:
                    d.line([x, y, x, y + h], fill=ln[0], width=ln[1])
                    continue
                if fl:
                    d.rectangle([x, y, x + w, y + h], fill=fl)
                if ln:
                    d.rectangle([x, y, x + w, y + h], outline=ln[0], width=ln[1])
                continue
            # text
            if sh.has_text_frame:
                tf = sh.text_frame
                for pi, para in enumerate(tf.paragraphs):
                    if not para.runs:
                        continue
                    # общая ширина для центрирования
                    total = 0
                    segs = []
                    for run in para.runs:
                        sz, bold, ital, col, spc, name = run_props(run)
                        f = get_font(name, sz * 96 / 72, bold, ital)
                        segs.append((run.text, f, col, spc))
                        total += text_width(d, run.text, f, spc)
                    align = para.alignment
                    cx = x
                    if align == PP_ALIGN.CENTER:
                        cx = x + max(0, (w - total) / 2)
                    yoff = y
                    for (text, f, col, spc) in segs:
                        draw_run(d, cx, yoff, text, f, col, spc)
                        cx += text_width(d, text, f, spc)
                    yoff += (segs[0][1].size if segs else 12) * 1.2
        out = f"{outdir}/slide-{si}.png"
        img.save(out)
        print(out)

if __name__ == "__main__":
    render(sys.argv[1], sys.argv[2])
