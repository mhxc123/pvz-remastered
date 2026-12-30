import os
import sys
import json
from collections import deque
import numpy as np
from PIL import Image

def remove_white_bg_floodfill(img_rgba, tol=38, soft_band=26):
    """Flood-fill exterior white/near-white pixels from image edges so interior whites (eyes/teeth) stay 100% opaque."""
    arr = np.array(img_rgba, dtype=np.int16)
    h, w, _ = arr.shape
    r, g, b = arr[:, :, 0], arr[:, :, 1], arr[:, :, 2]

    # Distance from pure white (255, 255, 255)
    dist = np.maximum(np.maximum(255 - r, 255 - g), 255 - b)
    is_bg_cand = dist <= (tol + soft_band)

    visited = np.zeros((h, w), dtype=bool)
    q = deque()
    for x in range(w):
        if is_bg_cand[0, x]:
            visited[0, x] = True
            q.append((0, x))
        if is_bg_cand[h - 1, x]:
            visited[h - 1, x] = True
            q.append((h - 1, x))
    for y in range(h):
        if is_bg_cand[y, 0] and not visited[y, 0]:
            visited[y, 0] = True
            q.append((y, 0))
        if is_bg_cand[y, w - 1] and not visited[y, w - 1]:
            visited[y, w - 1] = True
            q.append((y, w - 1))

    while q:
        cy, cx = q.popleft()
        for ny, nx in ((cy - 1, cx), (cy + 1, cx), (cy, cx - 1), (cy, cx + 1)):
            if 0 <= ny < h and 0 <= nx < w and not visited[ny, nx] and is_bg_cand[ny, nx]:
                visited[ny, nx] = True
                q.append((ny, nx))

    out = arr.astype(np.uint8)
    alpha = out[:, :, 3].astype(np.float32)

    # Hard transparent for clear exterior background, smooth ramp for anti-aliased fringe
    hard_bg = visited & (dist <= tol)
    soft_bg = visited & (dist > tol) & (dist <= tol + soft_band)
    alpha[hard_bg] = 0.0
    if np.any(soft_bg):
        t = (dist[soft_bg] - tol) / float(soft_band)
        alpha[soft_bg] = np.clip(t * 255.0, 0.0, 255.0)
        # De-fringe white halo on edge pixels by darkening slightly toward true ink color
        for ch in range(3):
            c_vals = out[:, :, ch].astype(np.float32)
            a_norm = np.maximum(0.15, t)
            c_vals[soft_bg] = np.clip((c_vals[soft_bg] - 255.0 * (1.0 - a_norm)) / a_norm, 0, 255)
            out[:, :, ch] = c_vals.astype(np.uint8)

    out[:, :, 3] = alpha.astype(np.uint8)
    return Image.fromarray(out, 'RGBA')

def slice_grid(sheet_path, out_dir, names, cols=4, rows=2, target_size=220):
    os.makedirs(out_dir, exist_ok=True)
    img = Image.open(sheet_path).convert('RGBA')
    W, H = img.size
    cw = W / cols
    ch = H / rows

    saved = []
    for idx, name in enumerate(names):
        if not name:
            continue
        r = idx // cols
        c = idx % cols
        # Slight inset to avoid bleeding from neighboring cells
        x0 = int(round(c * cw))
        y0 = int(round(r * ch))
        x1 = int(round((c + 1) * cw))
        y1 = int(round((r + 1) * ch))
        cell = img.crop((x0, y0, x1, y1))
        keyed = remove_white_bg_floodfill(cell)

        # Auto-crop tight bounding box with small padding
        bbox = keyed.getbbox()
        if not bbox:
            continue
        cropped = keyed.crop(bbox)
        bw, bh = cropped.size
        scale = min((target_size - 16) / max(1, bw), (target_size - 16) / max(1, bh))
        nw = max(1, int(round(bw * scale)))
        nh = max(1, int(round(bh * scale)))
        resized = cropped.resize((nw, nh), Image.LANCZOS)

        # Place bottom-centered in a uniform square PNG so ground-anchor alignment is effortless!
        canvas = Image.new('RGBA', (target_size, target_size), (0, 0, 0, 0))
        px = (target_size - nw) // 2
        py = target_size - nh - 8
        canvas.paste(resized, (px, py), resized)

        out_path = os.path.join(out_dir, f"{name}.png")
        canvas.save(out_path, 'PNG')
        saved.append(out_path)
    print(json.dumps({"saved": len(saved), "files": saved}, ensure_ascii=False))

if __name__ == '__main__':
    # Usage: python slice_sprites.py <sheet_path> <out_dir> <comma_separated_names> [cols] [rows]
    sheet_path = sys.argv[1]
    out_dir = sys.argv[2]
    names = [n.strip() for n in sys.argv[3].split(',')]
    cols = int(sys.argv[4]) if len(sys.argv) > 4 else 4
    rows = int(sys.argv[5]) if len(sys.argv) > 5 else 2
    slice_grid(sheet_path, out_dir, names, cols=cols, rows=rows)
