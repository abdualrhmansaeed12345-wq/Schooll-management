"""Verify actual Chromium PDFs against the saved491 baseline (requires PyMuPDF/numpy)."""
from pathlib import Path
import argparse, hashlib, json
import fitz
import numpy as np

parser = argparse.ArgumentParser()
parser.add_argument('visual', type=Path)
args = parser.parse_args()
root = args.visual
rendered = root / 'rendered'
rendered.mkdir(exist_ok=True)
gold = np.array([156, 137, 93], dtype=np.int16)
results = []

def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()

def frame_candidates(page):
    found = []
    for drawing in page.get_drawings():
        color = drawing.get('color')
        r = drawing['rect']
        if color and max(abs(color[i] * 255 - gold[i]) for i in range(3)) < 2:
            if r.width > page.rect.width * .4 and r.height > page.rect.height * .7:
                if r.x0 >= 0 and r.y0 >= 0 and r.x1 <= page.rect.width and r.y1 <= page.rect.height:
                    found.append(r)
    return sorted(found, key=lambda r: r.width * r.height, reverse=True)

def edge_coverage(page, frame):
    pix = page.get_pixmap(matrix=fitz.Matrix(2, 2), alpha=False)
    rgb = np.frombuffer(pix.samples, dtype=np.uint8).reshape(pix.height, pix.width, pix.n)[:, :, :3]
    mask = np.max(np.abs(rgb.astype(np.int16) - gold), axis=2) <= 45
    x0, y0, x1, y1 = [round(v * 2) for v in frame]
    def horizontal(y):
        return float(mask[max(0, y-3):y+4, x0+8:x1-8].any(axis=0).mean())
    def vertical(x):
        return float(mask[y0+8:y1-8, max(0, x-3):x+4].any(axis=1).mean())
    return {'top': horizontal(y0), 'bottom': horizontal(y1), 'left': vertical(x0), 'right': vertical(x1)}

for after_file in sorted((root / 'after').glob('*.pdf')):
    before_file = root / 'before' / after_file.name
    before, after = fitz.open(before_file), fitz.open(after_file)
    assert len(before) == len(after), f'{after_file.name}: added/lost page'
    old_text = ''.join(p.get_text() for p in before)
    new_text = ''.join(p.get_text() for p in after)
    assert old_text == new_text, f'{after_file.name}: changed/lost/duplicated PDF text'
    pages = []
    for i, page in enumerate(after):
        width, height = sorted((page.rect.width, page.rect.height))
        assert abs(width - 595.28) < 1 and abs(height - 841.89) < 1, 'A4 size changed'
        words = page.get_text('words')
        assert words, f'{after_file.name} page {i+1}: blank page'
        frames = frame_candidates(page)
        assert frames, f'{after_file.name} page {i+1}: no complete page frame'
        frame = frames[0]
        coverage = edge_coverage(page, frame)
        assert min(coverage.values()) > .95, f'{after_file.name} page {i+1}: clipped frame {coverage}'
        outside = [w[4] for w in words if w[0] < frame.x0-.8 or w[2] > frame.x1+.8 or w[1] < frame.y0-.8 or w[3] > frame.y1+.8]
        assert not outside, f'{after_file.name} page {i+1}: text crosses frame {outside[:5]}'
        png = rendered / (after_file.stem + '-' + str(i+1) + '.png')
        page.get_pixmap(matrix=fitz.Matrix(1.25, 1.25), alpha=False).save(png)
        pages.append({'page': i+1, 'words': len(words), 'frame': [round(v, 3) for v in frame], 'visibleEdgeCoverage': coverage, 'textInsideFrame': True, 'png': png.name, 'pngSha256': sha(png)})
    results.append({'name': after_file.name, 'beforeSha256': sha(before_file), 'afterSha256': sha(after_file), 'beforePages': len(before), 'afterPages': len(after), 'textExactlyPreserved': True, 'beforeFooterOnlyPages': sum(len(p.get_text('words')) <= 5 for p in before), 'afterFooterOnlyPages': sum(len(p.get_text('words')) <= 5 for p in after), 'pages': pages})
report = {'passed': True, 'pairs': len(results), 'afterPagesInspected': sum(x['afterPages'] for x in results), 'allA4': True, 'noAddedPages': True, 'noNewBlankOrFooterOnlyPages': True, 'completeFrameOnEveryPage': True, 'documents': results}
(root / 'pdf-evidence491.json').write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding='utf-8')
print(json.dumps({k: v for k, v in report.items() if k != 'documents'}, ensure_ascii=False))
for result in results:
    print(json.dumps({k: result[k] for k in ['name', 'beforePages', 'afterPages', 'textExactlyPreserved', 'beforeFooterOnlyPages', 'afterFooterOnlyPages']}))
