#!/usr/bin/env python3
"""Build the TalentSouq brand asset set from the approved 'T-cap' mark (option A).

Pipeline: write SVG sources -> rasterise with macOS qlmanage over WHITE and over
BLACK -> recover true per-pixel alpha -> re-encode RGBA PNG.

Alpha recovery: a pixel of true colour C at coverage a composites to
    W = C*a + 255*(1-a)   over white
    B = C*a               over black
=>  a = 1 - (W-B)/255 ,  C = B/a
This gives clean anti-aliased edges instead of white fringing.
"""
import os, re, struct, subprocess, sys, zlib

SCRATCH = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.dirname(os.path.dirname(SCRATCH))           # apps/mobile
BRAND_SRC = os.path.join(REPO, "assets", "brand")     # editable SVG sources, committed
OUT = os.path.join(REPO, "assets", "images")          # the assets app.json points at

TEAL      = "#0E6E63"   # brand, light
TEAL_DARK = "#2FA192"   # brand, dark
ORANGE    = "#EA7C20"   # accent — the one orange in the system (shared with Triovate)
PAPER     = "#FAFBFC"
WHITE     = "#FFFFFF"
INK       = "#0B1B23"

# ── the mark ────────────────────────────────────────────────────────────────
# Option A "T-cap": a T whose stem runs down into the shoulder of an S built
# from two 48r arcs (top circle c=256,258 · bottom circle c=256,354).
# The stem must stay VISIBLE between the crossbar and the S apex — that gap is
# what makes the T read as a T. Authored in a 512 box; translate(-28,10)
# centres the inked bounds (x 150..418, y 70..422) on 256,256.
def mark(mk, ac, scale=1.0, dot=True):
    dot_svg = f'      <circle cx="396" cy="92" r="22" fill="{ac}"/>' if dot else ""
    return f'''  <g transform="translate(256,256) scale({scale}) translate(-256,-256)">
    <g transform="translate(-28,10)">
      <path d="M170 108 L342 108" fill="none" stroke="{mk}" stroke-width="40" stroke-linecap="round"/>
      <path d="M256 108 L256 200" fill="none" stroke="{mk}" stroke-width="40" stroke-linecap="round"/>
      <path d="M304 258 A48 48 0 1 0 256 306 A48 48 0 1 1 208 354" fill="none" stroke="{mk}" stroke-width="40" stroke-linecap="round"/>
{dot_svg}
    </g>
  </g>'''

def svg(body, bg=None):
    rect = f'  <rect width="512" height="512" fill="{bg}"/>\n' if bg else ""
    return ('<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" '
            f'viewBox="0 0 512 512">\n{rect}{body}\n</svg>\n')

# ── PNG decode / encode (stdlib only) ───────────────────────────────────────
def png_read(path):
    d = open(path, "rb").read()
    i, idat = 8, b""
    w = h = ct = None
    while i < len(d):
        ln = struct.unpack(">I", d[i:i+4])[0]; typ = d[i+4:i+8]; data = d[i+8:i+8+ln]
        if typ == b"IHDR": w, h, bd, ct = struct.unpack(">IIBB", data[:10])
        elif typ == b"IDAT": idat += data
        elif typ == b"IEND": break
        i += 12 + ln
    raw = zlib.decompress(idat)
    ch = {0: 1, 2: 3, 4: 2, 6: 4}[ct]
    st = w * ch
    out = bytearray(); prev = bytearray(st); p = 0
    for _ in range(h):
        f = raw[p]; p += 1
        ln2 = bytearray(raw[p:p+st]); p += st
        if f == 1:
            for x in range(ch, st): ln2[x] = (ln2[x] + ln2[x-ch]) & 255
        elif f == 2:
            for x in range(st): ln2[x] = (ln2[x] + prev[x]) & 255
        elif f == 3:
            for x in range(st):
                a = ln2[x-ch] if x >= ch else 0
                ln2[x] = (ln2[x] + ((a + prev[x]) >> 1)) & 255
        elif f == 4:
            for x in range(st):
                a = ln2[x-ch] if x >= ch else 0
                b = prev[x]; c = prev[x-ch] if x >= ch else 0
                pp = a + b - c; pa = abs(pp-a); pb = abs(pp-b); pc = abs(pp-c)
                pr = a if (pa <= pb and pa <= pc) else (b if pb <= pc else c)
                ln2[x] = (ln2[x] + pr) & 255
        out += ln2; prev = ln2
    return out, w, h, ch

def png_write(path, w, h, rgba):
    raw = b"".join(b"\x00" + bytes(rgba[y*w*4:(y+1)*w*4]) for y in range(h))
    def chunk(t, d):
        return struct.pack(">I", len(d)) + t + d + struct.pack(">I", zlib.crc32(t + d) & 0xFFFFFFFF)
    png = (b"\x89PNG\r\n\x1a\n"
           + chunk(b"IHDR", struct.pack(">IIBBBBB", w, h, 8, 6, 0, 0, 0))
           + chunk(b"IDAT", zlib.compress(raw, 9))
           + chunk(b"IEND", b""))
    open(path, "wb").write(png)

def rasterise(svg_text, size, tag):
    """Render an SVG at `size` px square via Quick Look; returns flat RGB bytes."""
    s = os.path.join(SCRATCH, f"_{tag}.svg")
    open(s, "w").write(svg_text)
    for stale in (f"_{tag}.svg.png",):
        p = os.path.join(SCRATCH, stale)
        if os.path.exists(p): os.remove(p)
    subprocess.run(["qlmanage", "-t", "-s", str(size), "-o", SCRATCH, s],
                   capture_output=True, check=False)
    out = os.path.join(SCRATCH, f"_{tag}.svg.png")
    if not os.path.exists(out):
        sys.exit(f"qlmanage produced nothing for {tag}")
    px, w, h, ch = png_read(out)
    if (w, h) != (size, size):
        sys.exit(f"{tag}: expected {size}x{size}, got {w}x{h}")
    return px, ch

def build_opaque(body, bg, size, name):
    px, ch = rasterise(svg(body, bg=bg), size, "op")
    rgba = bytearray(size * size * 4)
    for i in range(size * size):
        rgba[i*4:i*4+3] = px[i*ch:i*ch+3]
        rgba[i*4+3] = 255
    png_write(os.path.join(OUT, name), size, size, rgba)
    return name, size

def build_alpha(body, size, name):
    """Render over white and black, then solve for true colour + alpha."""
    pw, chw = rasterise(svg(body, bg="#FFFFFF"), size, "w")
    pb, chb = rasterise(svg(body, bg="#000000"), size, "b")
    rgba = bytearray(size * size * 4)
    for i in range(size * size):
        w0 = pw[i*chw:i*chw+3]; b0 = pb[i*chb:i*chb+3]
        # alpha from the channel with the largest white/black spread (most reliable)
        a = 0
        for k in range(3):
            a = max(a, 255 - (w0[k] - b0[k]))
        a = max(0, min(255, a))
        if a == 0:
            rgba[i*4:i*4+4] = b"\x00\x00\x00\x00"
        else:
            for k in range(3):
                rgba[i*4+k] = max(0, min(255, round(b0[k] * 255 / a)))
            rgba[i*4+3] = a
    png_write(os.path.join(OUT, name), size, size, rgba)
    return name, size

# ── build ───────────────────────────────────────────────────────────────────
os.makedirs(BRAND_SRC, exist_ok=True)

SOURCES = {
    "mark-light.svg":      svg(mark(TEAL, ORANGE, 0.95)),
    "mark-ondark.svg":     svg(mark(TEAL_DARK, ORANGE, 0.95)),
    "icon.svg":            svg(mark(WHITE, ORANGE, 0.84), bg=TEAL),
    "splash.svg":          svg(mark(TEAL, ORANGE, 0.80)),
    "splash-dark.svg":     svg(mark(TEAL_DARK, ORANGE, 0.80)),
    "android-foreground.svg": svg(mark(WHITE, ORANGE, 0.70)),
    "android-background.svg": svg("", bg=TEAL),
    "android-monochrome.svg": svg(mark(INK, INK, 0.70)),
}
for fname, text in SOURCES.items():
    open(os.path.join(BRAND_SRC, fname), "w").write(text)
print(f"wrote {len(SOURCES)} editable SVG sources -> assets/brand/")

built = []
built.append(build_opaque(mark(WHITE, ORANGE, 0.84), TEAL, 1024, "icon.png"))
built.append(build_opaque("", TEAL, 1024, "android-icon-background.png"))
built.append(build_alpha(mark(TEAL, ORANGE, 0.80), 1024, "splash-icon.png"))
built.append(build_alpha(mark(TEAL_DARK, ORANGE, 0.80), 1024, "splash-icon-dark.png"))
built.append(build_alpha(mark(WHITE, ORANGE, 0.70), 1024, "android-icon-foreground.png"))
built.append(build_alpha(mark(INK, INK, 0.70), 1024, "android-icon-monochrome.png"))
# Notifications draw the icon at 24dp from its alpha alone: there the dot is a
# 2px smudge, so the small variant is the monogram without it, drawn larger.
built.append(build_alpha(mark(WHITE, WHITE, 0.92, dot=False), 256, "notification-icon.png"))
built.append(build_alpha(mark(TEAL, ORANGE, 0.95), 512, "ts-mark.png"))
built.append(build_alpha(mark(TEAL_DARK, ORANGE, 0.95), 512, "ts-mark-ondark.png"))

print("\nbuilt:")
for n, s in built:
    p = os.path.join(OUT, n)
    print(f"  {n:34s} {s}x{s}  {os.path.getsize(p)/1024:7.1f} KB")
