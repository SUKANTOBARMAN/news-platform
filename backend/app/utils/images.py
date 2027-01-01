"""ছবির ভ্যারিয়েন্ট (WebP, বিভিন্ন প্রস্থ) বানানোর হেল্পার (SYNC, best-effort)।

Pillow না থাকলে বা ছবি নষ্ট হলে চুপচাপ খালি রেজাল্ট দেয় — আপলোড আটকায় না।
"""
import io
import os

try:
    from PIL import Image, ImageOps
except Exception:  # pragma: no cover
    Image = None  # type: ignore

WIDTHS = (400, 800, 1600)


def probe_and_make_variants(content: bytes, base_dir: str, stem: str) -> tuple[int | None, int | None, dict | None]:
    """(width, height, variants) ফেরত দেয়। variants = {"400": "uploads/v/<stem>-400.webp", ...}"""
    if Image is None:
        return None, None, None
    try:
        img = Image.open(io.BytesIO(content))
        img.load()
        img = ImageOps.exif_transpose(img)
        w, h = img.size
        if img.mode not in ("RGB", "RGBA"):
            img = img.convert("RGBA" if "A" in img.getbands() else "RGB")
        folder = os.path.join(base_dir, "v")
        os.makedirs(folder, exist_ok=True)
        variants: dict[str, str] = {}
        for width in WIDTHS:
            if width >= w and variants:
                break  # মূল ছবির চেয়ে বড় ভ্যারিয়েন্ট বানানো হয় না (অন্তত একটা থাকে)
            target_w = min(width, w)
            target_h = max(1, round(h * target_w / w))
            out = img.resize((target_w, target_h), Image.LANCZOS) if target_w != w else img
            path = os.path.join(folder, f"{stem}-{width}.webp")
            out.save(path, "WEBP", quality=82, method=4)
            variants[str(width)] = path.replace(os.sep, "/")
        return w, h, variants
    except Exception:
        return None, None, None
