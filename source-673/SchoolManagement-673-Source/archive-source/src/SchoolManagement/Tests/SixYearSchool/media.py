"""Illustrated sample portraits and clearly labelled non-official test documents."""
import argparse
import random
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("folder", type=Path)
    parser.add_argument("count", type=int)
    args = parser.parse_args()
    folder = args.folder
    folder.mkdir(parents=True, exist_ok=True)
    font = ImageFont.truetype("DejaVuSans.ttf", 17)
    small = ImageFont.truetype("DejaVuSans.ttf", 12)
    tag = "تجريبي"
    logo = Image.new("RGB", (180, 180), "#174759")
    brush = ImageDraw.Draw(logo)
    brush.ellipse((10, 10, 170, 170), outline="#e6bd73", width=5)
    brush.text((90, 75), "مدرسة الآفاق", font=font, anchor="mm", fill="white")
    brush.text((90, 108), tag + "  •  QA", font=small, anchor="mm", fill="#f0d59c")
    logo.save(folder / "school.png", optimize=True)
    for i in range(1, args.count + 1):
        code = f"QA{i:05d}"
        rng = random.Random(i)
        bg = (220 + rng.randrange(25), 224 + rng.randrange(20), 225 + rng.randrange(20))
        face = rng.choice(["#bb8460", "#c5916a", "#a06c4e", "#d5a784", "#b78368"])
        portrait = Image.new("RGB", (96, 112), bg)
        draw = ImageDraw.Draw(portrait)
        draw.ellipse((17, 75, 79, 135), fill=rng.choice(["#254356", "#627389", "#3a6569", "#415874"]))
        draw.ellipse((27, 15, 69, 73), fill=face)
        draw.pieslice((25, 11, 71, 54), 182, 358, fill="#47352f")
        for ex in [39, 56]:
            draw.ellipse((ex, 42, ex+3, 45), fill="#332b29")
        draw.arc((40, 49, 56, 61), 25, 150, fill="#774e45", width=2)
        draw.rectangle((0, 88, 95, 111), fill="#243944")
        draw.text((48, 99), tag, font=small, fill="white", anchor="mm")
        portrait.save(folder / (code + "-studentPhoto.png"), optimize=True)
        kinds = [("birthCertificate", "شهادة ميلاد"), ("guardianId", "وثيقة ولي الأمر")]
        if i in {3, 27, 45, 545}:
            kinds += [("external2", "كشف درجات خارجي • ٢٠٢٥"), ("external3", "كشف درجات خارجي • ٢٠٢٦"), ("return", "خطاب عودة للمدرسة")]
        for kind, title in kinds:
            page = Image.new("RGB", (240, 92), "#f7f3e9")
            draw = ImageDraw.Draw(page)
            draw.rectangle((2, 2, 237, 89), outline="#47636c", width=2)
            draw.text((120, 19), title, font=font, fill="#263b45", anchor="mm")
            draw.text((120, 45), ("العربية ٨٥ • الرياضيات ٨٢ • تجريبي" if kind.startswith("external") else "نموذج تجريبي للتدريب"), font=small, fill="#8a443b", anchor="mm")
            draw.text((120, 70), code + " / TEST", font=small, fill="#283943", anchor="mm")
            page.save(folder / (code + "-" + kind + ".png"), optimize=True)

if __name__ == "__main__":
    main()
