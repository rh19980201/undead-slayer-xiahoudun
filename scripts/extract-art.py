#!/usr/bin/env python3
"""Extract clean transparent WebP chibi sprites, bosses, 12 soldiers, 7 skins,
6 weapons, 15 circular skill icons, and 5 chapter thumbnails from the two
uploaded concept sheets using pure Python + Pillow (zero numpy dependency).
"""
from collections import deque
from pathlib import Path
import statistics
from PIL import Image, ImageDraw

S1_PATH = Path("/home/antigravity/upload/275d2358-b1f4-44f3-b2d6-5dc8bfcea73a/image.png")
S2_PATH = Path("/home/antigravity/upload/85dcacae-0d63-4491-aff6-b8ce1cea8b1b/image.png")
OUT_ROOT = Path("/home/antigravity/undead-slayer-xiahoudun/public/assets/chibi")
CONTACT_PATH = Path(
    "/home/antigravity/.gemini/jetski/brain/v1/default/jetski_remote_agents_3p_devbox/"
    "9e8873ba-fa27-4fba-96d6-bb2b9c0a48ef/scratch/extracted_contact_sheet.png"
)


def estimate_bg(px, w, h):
    pts = []
    for x in (1, w // 4, w // 2, 3 * w // 4, w - 2):
        pts.append(px[x, 1][:3])
        pts.append(px[x, h - 2][:3])
    for y in (1, h // 3, 2 * h // 3, h - 2):
        pts.append(px[1, y][:3])
        pts.append(px[w - 2, y][:3])
    # Filter out accidentally dark pixels (stroke touching border)
    bright = [p for p in pts if sum(p) > 360] or pts
    return (
        int(statistics.median(p[0] for p in bright)),
        int(statistics.median(p[1] for p in bright)),
        int(statistics.median(p[2] for p in bright)),
    )


def l1_dist(c, ref):
    return abs(c[0] - ref[0]) + abs(c[1] - ref[1]) + abs(c[2] - ref[2])


def extract_sprite(sheet, box, bg_thresh=74, max_sat=66, bg_override=None, pad_trim=2, min_comp=40, clear_holes=True, strict_bg=False):
    crop = sheet.crop(box).convert("RGBA")
    w, h = crop.size
    px = crop.load()
    bg = bg_override if bg_override else estimate_bg(px, w, h)

    def is_bg_like(rgb):
        r, g, b = rgb
        sat = max(r, g, b) - min(r, g, b)
        if l1_dist(rgb, bg) <= bg_thresh and sat <= max_sat:
            return True
        if not strict_bg and r >= 186 and g >= 166 and b >= 146 and sat <= 60 and l1_dist(rgb, bg) <= bg_thresh + 48:
            return True
        return False

    # 1. Exterior BFS flood fill from all 4 border edges only
    bg_mask = [[False] * w for _ in range(h)]
    q = deque()
    for x in range(w):
        for y in (0, h - 1):
            rgb = px[x, y][:3]
            if not bg_mask[y][x] and is_bg_like(rgb):
                bg_mask[y][x] = True
                q.append((x, y))
    for y in range(h):
        for x in (0, w - 1):
            rgb = px[x, y][:3]
            if not bg_mask[y][x] and is_bg_like(rgb):
                bg_mask[y][x] = True
                q.append((x, y))

    while q:
        cx, cy = q.popleft()
        cur = px[cx, cy][:3]
        for dx, dy in ((-1, 0), (1, 0), (0, -1), (0, 1)):
            nx, ny = cx + dx, cy + dy
            if 0 <= nx < w and 0 <= ny < h and not bg_mask[ny][nx]:
                nrgb = px[nx, ny][:3]
                if is_bg_like(nrgb):
                    bg_mask[ny][nx] = True
                    q.append((nx, ny))
                elif l1_dist(nrgb, cur) <= 34 and l1_dist(nrgb, bg) <= bg_thresh + 36 and (max(nrgb) - min(nrgb)) <= 62:
                    bg_mask[ny][nx] = True
                    q.append((nx, ny))

    # Apply exterior transparent mask
    for y in range(h):
        for x in range(w):
            if bg_mask[y][x]:
                r, g, b, _ = px[x, y]
                px[x, y] = (r, g, b, 0)

    # 2. Remove tiny floating text fragments / dust specks far from main body
    vis = [[False] * w for _ in range(h)]
    comps = []
    for y in range(h):
        for x in range(w):
            if vis[y][x] or px[x, y][3] == 0:
                continue
            comp = []
            cq = deque([(x, y)])
            vis[y][x] = True
            while cq:
                cx, cy = cq.popleft()
                comp.append((cx, cy))
                for dx, dy in ((-1, 0), (1, 0), (0, -1), (0, 1)):
                    nx, ny = cx + dx, cy + dy
                    if 0 <= nx < w and 0 <= ny < h and not vis[ny][nx] and px[nx, ny][3] > 0:
                        vis[ny][nx] = True
                        cq.append((nx, ny))
            comps.append(comp)

    if comps:
        largest = len(max(comps, key=len))
        for comp in comps:
            if len(comp) < min_comp and len(comp) < largest * 0.04:
                for cx, cy in comp:
                    r, g, b, _ = px[cx, cy]
                    px[cx, cy] = (r, g, b, 0)

    # 3. 1px border fringe decontamination (fade pale cream halo on dark maps)
    to_fade = []
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            if a == 0:
                continue
            adj_trans = False
            for dx, dy in ((-1, 0), (1, 0), (0, -1), (0, 1)):
                nx, ny = x + dx, y + dy
                if nx < 0 or ny < 0 or nx >= w or ny >= h or px[nx, ny][3] == 0:
                    adj_trans = True
                    break
            if adj_trans:
                d = l1_dist((r, g, b), bg)
                sat = max(r, g, b) - min(r, g, b)
                lum = (r + g + b) / 3
                if lum > 115 and sat <= 68 and d < 145:
                    alpha = int(max(0, min(255, (d - 42) * 2.5)))
                    # Darken residual parchment tint slightly for clean dark outline blending
                    scale = 0.72 if alpha < 220 else 1.0
                    to_fade.append((x, y, (int(r * scale), int(g * scale), int(b * scale), alpha)))
    for x, y, val in to_fade:
        px[x, y] = val

    # 4. Also remove small enclosed bright parchment holes (>24px) near outer silhouette
    # Only target pixels with exact strong parchment match (keep white armor/eyes safe via low thresh)
    hole_vis = [[False] * w for _ in range(h)]
    for y in range(1, h - 1):
        for x in range(1, w - 1):
            if hole_vis[y][x] or px[x, y][3] == 0:
                continue
            r, g, b, _ = px[x, y]
            sat = max(r, g, b) - min(r, g, b)
            if l1_dist((r, g, b), bg) <= 28 and sat <= 42 and r >= 205 and g >= 188:
                hq = deque([(x, y)])
                hole_vis[y][x] = True
                hcomp = []
                while hq:
                    cx, cy = hq.popleft()
                    hcomp.append((cx, cy))
                    for dx, dy in ((-1, 0), (1, 0), (0, -1), (0, 1)):
                        nx, ny = cx + dx, cy + dy
                        if 0 <= nx < w and 0 <= ny < h and not hole_vis[ny][nx] and px[nx, ny][3] > 0:
                            nr, ng, nb, _ = px[nx, ny]
                            nsat = max(nr, ng, nb) - min(nr, ng, nb)
                            if l1_dist((nr, ng, nb), bg) <= 32 and nsat <= 45 and nr >= 200 and ng >= 182:
                                hole_vis[ny][nx] = True
                                hq.append((nx, ny))
                # Clear clear interior gaps (e.g. between bowstring/legs/cape) if big enough
                if len(hcomp) >= 18:
                    for cx, cy in hcomp:
                        cr, cg, cb, _ = px[cx, cy]
                        px[cx, cy] = (cr, cg, cb, 0)

    # 5. Trim transparent margins with small padding
    bbox = crop.getbbox()
    if bbox:
        x0 = max(0, bbox[0] - pad_trim)
        y0 = max(0, bbox[1] - pad_trim)
        x1 = min(w, bbox[2] + pad_trim)
        y1 = min(h, bbox[3] + pad_trim)
        crop = crop.crop((x0, y0, x1, y1))
    return crop


def extract_circle_icon(sheet, box, out_size=96):
    crop = sheet.crop(box).convert("RGB")
    w, h = crop.size
    px = crop.load()
    bg = estimate_bg(px, w, h)
    x0, y0, x1, y1 = w, h, 0, 0
    for y in range(h):
        for x in range(w):
            if l1_dist(px[x, y], bg) > 58:
                if x < x0: x0 = x
                if x > x1: x1 = x
                if y < y0: y0 = y
                if y > y1: y1 = y
    if x1 <= x0 or y1 <= y0:
        x0, y0, x1, y1 = 0, 0, w, h
    cx = (x0 + x1) / 2.0
    cy = (y0 + y1) / 2.0
    radius = min(x1 - x0, y1 - y0) * 0.485
    # Crop tightly around circle and render smooth 2x antialiased mask
    sq_l = int(round(cx - radius - 1))
    sq_t = int(round(cy - radius - 1))
    sq_r = int(round(cx + radius + 1))
    sq_b = int(round(cy + radius + 1))
    sq = crop.crop((sq_l, sq_t, sq_r, sq_b)).convert("RGBA")
    sq = sq.resize((out_size, out_size), Image.LANCZOS)
    spx = sq.load()
    c = (out_size - 1) / 2.0
    rr = out_size * 0.482
    feather = 1.6
    for y in range(out_size):
        for x in range(out_size):
            dist = ((x - c) ** 2 + (y - c) ** 2) ** 0.5
            if dist <= rr - feather:
                a = 255
            elif dist >= rr:
                a = 0
            else:
                a = int(255 * (rr - dist) / feather)
            r, g, b, _ = spx[x, y]
            spx[x, y] = (r, g, b, a)
    return sq


def extract_stage_thumb(sheet, box, out_w=256, out_h=192):
    crop = sheet.crop(box).convert("RGB")
    return crop.resize((out_w, out_h), Image.LANCZOS)


def main():
    s1 = Image.open(S1_PATH).convert("RGBA")
    s2 = Image.open(S2_PATH).convert("RGBA")

    for sub in ("heroes", "skins", "enemies", "bosses", "icons", "weapons", "stages"):
        (OUT_ROOT / sub).mkdir(parents=True, exist_ok=True)

    saved = []  # (label, Image)

    def save_sprite(sub, name, sheet, box, **kw):
        im = extract_sprite(sheet, box, **kw)
        p = OUT_ROOT / sub / f"{name}.webp"
        im.save(p, "WEBP", quality=92, method=6)
        saved.append((f"{sub}/{name}", im))

    def save_icon(name, sheet, box):
        im = extract_circle_icon(sheet, box, 96)
        p = OUT_ROOT / "icons" / f"{name}.webp"
        im.save(p, "WEBP", quality=92, method=6)
        saved.append((f"icons/{name}", im))

    def save_stage(name, sheet, box):
        im = extract_stage_thumb(sheet, box, 256, 192)
        p = OUT_ROOT / "stages" / f"{name}.webp"
        im.save(p, "WEBP", quality=88, method=6)
        saved.append((f"stages/{name}", im))

    # 4 Main Heroes (S2)
    save_sprite("heroes", "xiahoudun", s2, (18, 120, 244, 278))
    save_sprite("heroes", "guanyu", s2, (14, 825, 208, 968))
    save_sprite("heroes", "zhaoyun", s2, (394, 825, 562, 968))
    save_sprite("heroes", "zhugeliang", s2, (588, 825, 728, 968))

    # 7 Protagonist Outfits (S2 TL bottom row)
    save_sprite("skins", "default", s2, (18, 430, 108, 500))
    save_sprite("skins", "hero", s2, (124, 430, 216, 500))
    save_sprite("skins", "dragon", s2, (230, 430, 322, 500))
    save_sprite("skins", "chitu", s2, (338, 430, 428, 500))
    save_sprite("skins", "taoist", s2, (444, 428, 540, 500))
    save_sprite("skins", "youth", s2, (558, 428, 642, 500))
    save_sprite("skins", "overlord", s2, (664, 428, 748, 500))

    # 12 Soldiers (S2 TR)
    save_sprite("enemies", "footman", s2, (794, 140, 892, 240))
    save_sprite("enemies", "archer", s2, (906, 138, 1004, 240))
    save_sprite("enemies", "shield", s2, (1024, 134, 1108, 238))
    save_sprite("enemies", "cavalry", s2, (1122, 102, 1268, 240))
    save_sprite("enemies", "spearman", s2, (1282, 124, 1390, 238))
    save_sprite("enemies", "elite_shield", s2, (1408, 128, 1502, 238))
    save_sprite("enemies", "catapult", s2, (780, 275, 904, 394))
    save_sprite("enemies", "crossbow", s2, (916, 279, 1018, 382))
    save_sprite("enemies", "elite_warlock", s2, (1026, 273, 1124, 382))
    save_sprite("enemies", "bomber", s2, (1138, 281, 1260, 382))
    save_sprite("enemies", "brute", s2, (1274, 271, 1384, 386))
    save_sprite("enemies", "general", s2, (1388, 269, 1512, 390))

    # Bosses (S2 BL + S1 mounted Lu Bu)
    save_sprite("bosses", "dongzhuo", s2, (50, 650, 208, 780))
    save_sprite("bosses", "lubu", s2, (212, 636, 382, 780))
    save_sprite("bosses", "lubu_mount", s1, (862, 468, 996, 586))
    save_sprite("bosses", "caocao", s2, (406, 640, 556, 780))
    save_sprite("bosses", "zhouyu", s2, (570, 640, 718, 780))
    save_sprite("bosses", "zhangfei", s2, (224, 825, 388, 968))

    # 15 Circular Painted Skill Icons
    save_icon("sweep", s1, (38, 748, 112, 822))
    save_icon("whirl", s1, (150, 746, 226, 822))
    save_icon("thrust", s1, (268, 746, 344, 820))
    save_icon("swordwave", s1, (378, 738, 462, 822))
    save_icon("ult", s1, (500, 738, 588, 822))
    save_icon("dodge", s1, (38, 877, 112, 951))
    save_icon("shield", s1, (152, 877, 226, 955))
    save_icon("heal", s1, (270, 877, 344, 951))
    save_icon("rage", s1, (386, 873, 464, 951))
    save_icon("thunder", s1, (506, 873, 586, 951))
    save_icon("p_atk", s2, (798, 914, 878, 988))
    save_icon("p_crit", s2, (906, 914, 986, 988))
    save_icon("p_blood", s2, (1014, 914, 1092, 988))
    save_icon("p_def", s2, (1115, 916, 1192, 988))
    save_icon("p_xp", s2, (1212, 916, 1290, 988))

    # 6 Weapons (S2 TL) — strict matting preserves thin wooden shafts
    w_kw = dict(bg_thresh=38, max_sat=36, min_comp=16, clear_holes=False, strict_bg=True)
    save_sprite("weapons", "sword", s2, (498, 138, 560, 254), **w_kw)
    save_sprite("weapons", "spear", s2, (548, 150, 590, 252), **w_kw)
    save_sprite("weapons", "blade", s2, (582, 138, 630, 252), **w_kw)
    save_sprite("weapons", "bow", s2, (616, 136, 670, 252), **w_kw)
    save_sprite("weapons", "fan", s2, (664, 148, 718, 226), **w_kw)
    save_sprite("weapons", "staff", s2, (698, 138, 754, 240), **w_kw)

    # 5 Stage Backdrops (S1 bottom-right)
    save_stage("st_1", s1, (538, 1040, 680, 1147))
    save_stage("st_2", s1, (692, 1044, 834, 1147))
    save_stage("st_3", s1, (848, 1044, 988, 1147))
    save_stage("st_4", s1, (1002, 1044, 1142, 1147))
    save_stage("st_5", s1, (1156, 1044, 1294, 1147))

    # Build dark contact sheet for visual QA
    cols = 8
    cell_w, cell_h = 152, 138
    rows = (len(saved) + cols - 1) // cols
    sheet_img = Image.new("RGBA", (cols * cell_w, rows * cell_h), (30, 25, 24, 255))
    draw = ImageDraw.Draw(sheet_img)
    for idx, (label, im) in enumerate(saved):
        r, c = divmod(idx, cols)
        ox, oy = c * cell_w, r * cell_h
        draw.rectangle([ox + 2, oy + 2, ox + cell_w - 3, oy + cell_h - 3], outline=(74, 58, 48, 255))
        thumb = im.copy()
        thumb.thumbnail((cell_w - 14, cell_h - 28), Image.LANCZOS)
        tx = ox + (cell_w - thumb.width) // 2
        ty = oy + 6 + (cell_h - 28 - thumb.height) // 2
        sheet_img.alpha_composite(thumb.convert("RGBA"), (tx, ty))
        draw.text((ox + 6, oy + cell_h - 18), f"{label} ({im.width}x{im.height})", fill=(235, 214, 168, 255))

    CONTACT_PATH.parent.mkdir(parents=True, exist_ok=True)
    sheet_img.convert("RGB").save(CONTACT_PATH, "PNG")

    total_bytes = sum(p.stat().st_size for p in OUT_ROOT.rglob("*.webp"))
    print(f"Extracted {len(saved)} assets -> {total_bytes / 1024:.1f} KB total")
    print(f"Contact sheet: {CONTACT_PATH}")


if __name__ == "__main__":
    main()
