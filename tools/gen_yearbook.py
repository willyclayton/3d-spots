#!/usr/bin/env python3
"""The Yearbook: pictures of each year that are not of one building (gatech/data/yearbook.json).

For every year 1885-today, a set of pictures a visitor can leaf through: students, teams,
events, campus views, front pages. Only material that is public domain or openly licensed, each
item with its source, credit and licence. Sources (each a stage; run them in any order, each
resumes from its cache, then `merge`):

  bp        The Blue Print yearbooks on SMARTech, 1908-1977, the volumes printed without a
            copyright notice (guidebook 4.9c-e): photographs found on the pages and cut out
            automatically (mid-tone areas: halftones, not type), with the caption printed under
            them when the OCR reads as words. Sections of advertisements, the index and the class
            portraits are skipped.
  alumnus   The Georgia Tech Alumnus (SMARTech) 1923-1977, issues without a notice: covers, and
            photographs cut out the same way.
  technique The Technique (SMARTech) 1911-1977, issues without a notice: the top of the front
            page (masthead and headlines), three issues a year.
  archive   Georgia Tech Archives photographs dated 1905 or earlier (unpublished, author unknown,
            more than 120 years old).
  usg       The University System's System Summary (Digital Library of Georgia, a state
            publication), pages naming Georgia Tech that carry a photograph, 1965-1987.
  clean     Drop cut-outs that are grids of class portraits (periodicity test) and every picture
            listed in tools/data/yearbook_reject.txt (files deleted, items removed).
  shrink    Bring every image to the size rules (680 px / 260 px, light blur, grayscale scans);
            idempotent: files already small enough are left alone.
  merge     Everything above, plus the dated photographs already on building cards
            (histphotos, photos, commons, openverse), into gatech/data/yearbook.json, and the
            coverage report tools/data/yearbook_report.md.
  all       bp, technique, archive, alumnus, usg, clean, shrink, merge, in that order.

Item: {y, cat, src, thumb, cap, credit, lic, page}; cat is one of campus, life, sports, news.
Images: gatech/img/yb/<year>/<id>.jpg (at most 680 px) and <id>_s.jpg (260 px).

Usage:  node tools/dump_catalog.mjs gatech --full > /tmp/cat.json      (for merge's building names)
        python3 tools/gen_yearbook.py all                    (everything; hours: it resumes)
        python3 tools/gen_yearbook.py bp 1950-1960           (one stage, some years)
        python3 tools/gen_yearbook.py clean && python3 tools/gen_yearbook.py shrink && python3 tools/gen_yearbook.py merge
Guidebook 6.23 has the method, the rules and the pitfalls.
"""
import concurrent.futures as cf, json, os, re, subprocess, sys, time, urllib.parse
import numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
UA = '3d-spots-history-tool/1.0 (static map research; generic client)'
CACHE = os.path.join(ROOT, 'tools', '.yb-cache')
IMG = os.path.join(ROOT, 'gatech', 'img', 'yb')
REJECT = os.path.join(ROOT, 'tools', 'data', 'yearbook_reject.txt')
REPO = 'https://repository.gatech.edu/server/api'
# volumes that print a copyright notice (guidebook 4.9c, 4.9e): left out
BP_NOTICE = {1931, 1932, 1935, 1940, 1941, 1942, 1943, 1947, 1948, 1963, 1973, 1975, 1976, 1977}
BP_SKIP = re.compile(r'advert|index|\bads\b|senior|underclass|classes|graduates|juniors|sophomores|freshm|roster', re.I)
PER_VOLUME = 30      # photographs kept from one volume
PER_PAGE = 3


def sh(*a, **k):
    return subprocess.run(list(a), capture_output=True, text=True, **k)


def get_json(url):
    for t in range(5):
        r = sh('curl', '-sS', '-m', '90', '-A', UA, url)
        if r.returncode == 0:
            try: return json.loads(r.stdout)
            except ValueError: pass
        time.sleep(10 * (t + 1))
    raise RuntimeError('no answer: ' + url)


def download(url, out):
    for t in range(4):
        r = sh('curl', '-sS', '-m', '1800', '-A', UA, '-L', '-o', out, url)
        if r.returncode == 0 and os.path.getsize(out) > 1000: return True
        time.sleep(20 * (t + 1))
    return False


def category(section, cap=''):
    s = f'{section} {cap}'.lower()
    if re.search(r'athlet|sport|football|basketball|baseball|track|swim|tennis|golf|wrestl|team|varsity|coach|gym', s): return 'sports'
    if re.search(r'campus|building|hall\b|library|dormitor|quadrangle|scenic|views?\b|the hill\b|construction', s): return 'campus'
    return 'life'


# ------------------------------------------------------------------ finding photographs on a page
def find_photos(gray):
    """Boxes (x0, y0, x1, y1) of photographs on a page image (numpy, 0-255): halftones are
    mid-tone over large areas, type is black on white."""
    h, w = gray.shape
    paper = min(235.0, float(np.percentile(gray, 90)))      # the page's own paper (old paper is beige)
    mid = ((gray > 35) & (gray < paper - 28)).astype(np.float32)
    k = max(9, w // 60)
    frac = ndimage.uniform_filter(mid, size=k)
    mask = frac > 0.42
    mask = ndimage.binary_closing(mask, structure=np.ones((k, k)))
    mask = ndimage.binary_opening(mask, structure=np.ones((k // 2, k // 2)))
    lab, n = ndimage.label(mask)
    boxes = []
    for sl in ndimage.find_objects(lab):
        y0, y1, x0, x1 = sl[0].start, sl[0].stop, sl[1].start, sl[1].stop
        bw, bh = x1 - x0, y1 - y0
        if bw * bh < 0.04 * w * h or bw < 0.15 * w or bh < 0.1 * h: continue
        if bh > 1.9 * bw or bw > 4.5 * bh: continue      # a strip of class portraits; a rule
        fill = mask[y0:y1, x0:x1].mean()
        if fill < 0.6: continue
        # the binding's shadow or a page edge: a thin band along a side
        if (bw < 0.12 * w and (x0 < 0.03 * w or x1 > 0.97 * w)) or (bh < 0.1 * h and (y0 < 0.03 * h or y1 > 0.97 * h)): continue
        # a near-whole-page box that is mostly the scan's dark surround
        if bw > 0.97 * w and bh > 0.97 * h: continue
        # tone spread: a photograph has many grey levels; a tinted panel of type does not
        reg = gray[y0:y1, x0:x1]
        if np.percentile(reg, 90) - np.percentile(reg, 10) < 60: continue
        if grid_of_portraits(reg, paper): continue
        boxes.append((x0, y0, x1, y1, bw * bh))
    boxes.sort(key=lambda b: -b[4])
    return [b[:4] for b in boxes]


def gutters(white, min_run):
    """Runs of (near) all-white lines inside a box, not counting its edges."""
    runs, n = 0, 0
    for k, v in enumerate(white):
        if v: n += 1
        else:
            if n >= min_run and k - n > 0: runs += 1
            n = 0
    return runs


def grid_of_portraits(reg, paper):
    """A page of class portraits printed as one block: paper-white gutters both ways, at least
    three each (a collage's gutters do not run all the way across)."""
    white = reg > paper - 18
    cols = white.mean(0) > 0.85; rows = white.mean(1) > 0.85
    return gutters(cols, 1) >= 3 and gutters(rows, 1) >= 3


def periodic(img_path):
    """A grid of class portraits: its brightness repeats at a regular spacing both across and down
    (autocorrelation of the column and row means, detrended; collages score under 0.32, grids over 0.45)."""
    a = np.asarray(Image.open(img_path).convert('L')).astype(float)
    def per(p):
        if len(p) < 80: return 0.0
        p = p - np.convolve(p, np.ones(31) / 31, 'same'); p = p[15:-15]
        if p.std() < 1e-6: return 0.0
        p = (p - p.mean()) / p.std(); n = len(p)
        ac = np.correlate(p, p, 'full')[n - 1:] / n
        return float(ac[int(n * 0.06):int(n * 0.4)].max())
    return per(a.mean(0)) > 0.38 and per(a.mean(1)) > 0.38


def caption_under(pdf, p, box, scale, pw, ph):
    """The printed words just under (or over) a photograph: pdftotext's word boxes."""
    r = sh('pdftotext', '-f', str(p), '-l', str(p), '-bbox', pdf, '-')
    words = re.findall(r'<word xMin="([\d.]+)" yMin="([\d.]+)" xMax="([\d.]+)" yMax="([\d.]+)">([^<]*)</word>', r.stdout)
    m = re.search(r'<page width="([\d.]+)" height="([\d.]+)"', r.stdout)
    if not words or not m: return ''
    sx = float(m.group(1)) / pw; sy = float(m.group(2)) / ph
    x0, y0, x1, y1 = box[0] * sx, box[1] * sy, box[2] * sx, box[3] * sy
    lh = 0.05 * float(m.group(2))
    def band(a, b):
        ws = [(float(wy0), float(wx0), t) for wx0, wy0, wx1, wy1, t in words
              if float(wx0) >= x0 - 10 and float(wx1) <= x1 + 10 and a <= float(wy0) <= b]
        ws.sort()
        return ' '.join(t for _, _, t in ws)
    for a, b in ((y1, y1 + lh), (y0 - lh, y0)):
        t = re.sub(r'\s+', ' ', band(a, b)).strip()
        t = t.replace('&amp;', '&').replace('&quot;', '"').replace('&#39;', "'")
        letters = sum(c.isalpha() for c in t)
        real = [w for w in t.split() if re.fullmatch(r"[A-Za-z][a-z'’.,;:-]*|[A-Z][A-Z'.,-]+", w) and len(w) > 2]
        if len(t) >= 12 and letters > 0.72 * len(t) and len(real) >= 3: return t[:200]
    return ''


def save_jpeg(im, f, small):
    """Small files: at most 680 px (300 for the thumbnail), black-and-white scans saved as
    grayscale, and a light blur on the big one (a halftone's dots cost the most bytes)."""
    im = im.convert('RGB')
    a = np.asarray(im.resize((64, 64))).astype(int)
    gray = np.abs(a - a.mean(2, keepdims=True)).mean() < 6
    im.thumbnail((260, 260) if small else (680, 680))
    if not small: im = im.filter(ImageFilter.GaussianBlur(0.6))
    if gray: im = im.convert('L')
    im.save(f, quality=62 if small else 64, optimize=True, progressive=not small)


def save_crop(img, box, year, ident, pad=4):
    x0, y0, x1, y1 = box
    c = img.crop((max(0, x0 - pad), max(0, y0 - pad), min(img.width, x1 + pad), min(img.height, y1 + pad)))
    d = os.path.join(IMG, str(year)); os.makedirs(d, exist_ok=True)
    save_jpeg(c, os.path.join(d, ident + '.jpg'), False)
    save_jpeg(c, os.path.join(d, ident + '_s.jpg'), True)
    return f'img/yb/{year}/{ident}.jpg', f'img/yb/{year}/{ident}_s.jpg'


def photos_from_pdf(pdf, year, prefix, section, maxn, dpi=110, pages=None, cover=False, BACK=1.0):
    """Cut the photographs out of a PDF; returns [(src, thumb, cap, pageno, pagetext)], spread
    through the document (the pages in six runs, the largest photographs of each run first)."""
    try: n = int(re.search(r'Pages:\s+(\d+)', sh('pdfinfo', pdf).stdout).group(1))
    except Exception: return []
    found = []
    tmp = pdf + '.png'
    LO = 45
    last = int(n * BACK) if BACK < 1 else n                                   # find at 45 dpi, cut at `dpi` (only the chosen pages)
    for p in (pages or range(1, last + 1)):
        sh('pdftoppm', '-r', str(LO), '-gray', '-f', str(p), '-l', str(p), '-singlefile', '-png', pdf, pdf)
        if not os.path.exists(tmp): continue
        img = Image.open(tmp); img.load(); os.remove(tmp)
        gray = np.asarray(img.convert("L")).astype(np.float32)
        if cover and p == 1:
            found.append((10 ** 9, p, (0, 0, img.width, img.height), img.size)); continue
        boxes = find_photos(gray)
        if len(boxes) >= 5: continue          # a page of class portraits
        for b in boxes[:PER_PAGE]:
            found.append(((b[2] - b[0]) * (b[3] - b[1]), p, b, img.size))
    runs = [sorted([f for f in found if int(6 * (f[1] - 1) / max(1, n)) == k], key=lambda f: -f[0]) for k in range(6)]
    pick = []
    while len(pick) < maxn and any(runs):
        for r in runs:
            if r and len(pick) < maxn: pick.append(r.pop(0))
    out, pages_img = [], {}
    for area, p, b, size in sorted(pick, key=lambda f: (f[1], f[2][1])):
        if p not in pages_img:
            sh('pdftoppm', '-r', str(dpi), '-f', str(p), '-l', str(p), '-singlefile', '-jpeg', '-jpegopt', 'quality=92', pdf, pdf)
            if not os.path.exists(pdf + '.jpg'): continue
            im = Image.open(pdf + '.jpg'); im.load(); os.remove(pdf + '.jpg'); pages_img = {p: im}
        img = pages_img[p]; k = img.width / size[0]
        bb = tuple(int(v * k) for v in b)
        ident = f'{prefix}_p{p}_{b[0]}_{b[1]}'
        cap = '' if cover and p == 1 else caption_under(pdf, p, bb, 1, img.width, img.height)
        ptext = sh('pdftotext', '-f', str(p), '-l', str(p), pdf, '-').stdout[:3000]
        src, th = save_crop(img, bb, year, ident, pad=int(4 * k))
        if periodic(os.path.join(ROOT, 'gatech', src)):
            for f in (src, th): os.remove(os.path.join(ROOT, 'gatech', f))
            continue
        out.append((src, th, cap, p, ptext))
    return out


# ------------------------------------------------------------------ the Blue Prints
def bp_volume_list():
    """Every Blue Print volume on SMARTech: year, item uuid, handle (cached in bp_volumes.txt)."""
    fn = os.path.join(CACHE, 'bp_volumes.txt')
    if not os.path.exists(fn):
        out = set()
        for q in ('dc.title:"Blue Print"', 'dc.title:"Blueprint"', '"Blue print" yearbook'):
            for pg in range(4):
                its = search(q, 100, pg)
                for it in its:
                    m = re.match(r'(?:The )?Blue ?[Pp]rint,? (\d{4})$', it['metadata']['dc.title'][0]['value'].strip())
                    if m: out.add((int(m.group(1)), it['uuid'], it['handle']))
                if len(its) < 100: break
        open(fn, 'w').write(''.join(f'{y} {u} {h}\n' for y, u, h in sorted(out)))
    return [l.split() for l in open(fn) if l.strip()]


def stage_bp(years):
    vols = bp_volume_list()
    vols = [(int(y), u, h) for y, u, h in vols if years[0] <= int(y) <= years[1] and int(y) <= 1977 and int(y) not in BP_NOTICE]
    with cf.ThreadPoolExecutor(3) as ex:
        for msg in ex.map(bp_volume, vols): print(msg, flush=True)


def bp_volume(v):
    year, uuid, handle = v
    out_fn = os.path.join(CACHE, 'items', f'bp{year}.json')
    if os.path.exists(out_fn): return f'{year} cached'
    os.makedirs(os.path.dirname(out_fn), exist_ok=True)
    d = get_json(f'{REPO}/core/items/{uuid}/bundles?embed=bitstreams&size=60')
    files = [s for B in d['_embedded']['bundles'] if B['name'] == 'ORIGINAL' for s in B['_embedded']['bitstreams']['_embedded']['bitstreams']
             if s['name'].lower().endswith('.pdf')]
    # the whole-volume copy beside its sections: its size is about the others' sum
    if len(files) > 2:
        big = max(files, key=lambda s: s['sizeBytes']); rest = sum(s['sizeBytes'] for s in files) - big['sizeBytes']
        if big['sizeBytes'] > 0.6 * rest: files = [s for s in files if s is not big]
    whole = [s for s in files if re.search(r'compress|full|finished', s['name'], re.I)] or (files if len(files) == 1 else [])
    if whole: files = whole[:1]                 # the whole volume, small: page by page
    else: files = [s for s in files if not BP_SKIP.search(s['name'])]
    if not files: return f'{year}: no sections'
    share = PER_VOLUME if whole else max(4, PER_VOLUME // len(files) + 2)
    items = []
    for s in files:
        sec = '' if whole else re.sub(r'\.pdf$', '', s['name'], flags=re.I)
        sec = re.sub(r'^\s*\d+\s*-?\s*(\d{4}\s*)?-?\s*', '', sec).replace('-', ' ').strip()
        sec = re.sub(r'^\d{4}\s*', '', sec).strip()
        pdf = os.path.join(CACHE, f'bp{year}_{s["uuid"][:8]}.pdf')
        if not download(f'{REPO}/core/bitstreams/{s["uuid"]}/content', pdf): continue
        prefix = f'bp{year}_' + (re.sub(r'[^a-z0-9]+', '', sec.lower())[:12] or 'vol')
        for src, th, cap, p, ptext in photos_from_pdf(pdf, year, prefix, sec, share, BACK=0.85 if whole else 1.0):
            if whole and re.search(r'\b(Ga\.|Georgia)\b.*\b(Ga\.|Georgia)\b.*\b(Ga\.|Georgia)\b', ptext) and re.search(r'\b(Senior|Junior|Sophomore|Freshman|class of)\b', ptext, re.I) and not cap:
                for k in (src, th): os.remove(os.path.join(ROOT, 'gatech', k))
                continue                            # a class page (hometowns): portraits
            where = f'“{sec}”, p. {p}' if sec else f'p. {p}'
            items.append({'y': year, 'cat': category(sec + ' ' + ptext[:600], cap), 'src': src, 'thumb': th,
                          'cap': cap or f'From the {year} Blue Print' + (f' ({sec})' if sec else ''),
                          'credit': f'The Blue Print {year}, {where} (Georgia Tech Library, SMARTech)',
                          'lic': f'Public domain (published {year}' + (')' if year < 1931 else ' without a copyright notice)'),
                          'page': f'https://repository.gatech.edu/handle/{handle}'})
        os.remove(pdf)
    # keep the volume's best PER_VOLUME, spread over its sections
    by = {}
    for it in items: by.setdefault(it['cat'], []).append(it)
    keep, groups = [], list(by.values())
    while len(keep) < PER_VOLUME and any(groups):
        for g in groups:
            if g and len(keep) < PER_VOLUME: keep.append(g.pop(0))
    drop = [it for it in items if it not in keep]
    for it in drop:
        for k in ('src', 'thumb'):
            f = os.path.join(ROOT, 'gatech', it[k])
            if os.path.exists(f): os.remove(f)
    json.dump(keep, open(out_fn, 'w'), indent=0)
    return f'{year}: {len(keep)} photographs from {len(files)} sections'



# ------------------------------------------------------------------ the Alumnus magazine
ALUM_NOTICE = {'1853/51096'}          # October 1958: "Copyright 1958 by Thomas H. Hall, III and the Georgia Tech Alumnus"
PER_ISSUE = 4


def alum_issue_list():
    """Every Alumnus issue on SMARTech: uuid, handle, date, title (cached in alum_issues.txt)."""
    fn = os.path.join(CACHE, 'alum_issues.txt')
    if not os.path.exists(fn):
        rows = {}
        for pg in range(13):
            for it in search('"Georgia Tech Alumni Magazine"', 100, pg):
                t = it['metadata']['dc.title'][0]['value']
                if 'Alumni Magazine' in t:
                    rows[it['uuid']] = f"{it['uuid']} {it['handle']} {it['metadata'].get('dc.date.issued', [{'value': '0000'}])[0]['value']} {t}"
        open(fn, 'w').write('\n'.join(sorted(rows.values(), key=lambda l: l.split()[2])) + '\n')
    return [l.split(None, 3) for l in open(fn) if l.strip()]


def stage_alumnus(years):
    rows = alum_issue_list()
    rows = [r for r in rows if years[0] <= int(r[2][:4]) <= min(years[1], 1977) and r[1] not in ALUM_NOTICE]
    with cf.ThreadPoolExecutor(3) as ex:
        for msg in ex.map(alum_issue, rows): print(msg, flush=True)


def alum_issue(r):
    uuid, handle, date, title = r
    out_fn = os.path.join(CACHE, 'items', f'alum_{handle.split("/")[1]}.json')
    if os.path.exists(out_fn): return f'{date} cached'
    y = int(date[:4])
    d = get_json(f'{REPO}/core/items/{uuid}/bundles?embed=bitstreams')
    pdfs = [s for B in d['_embedded']['bundles'] if B['name'] == 'ORIGINAL' for s in B['_embedded']['bitstreams']['_embedded']['bitstreams'] if s['name'].lower().endswith('.pdf')]
    if not pdfs: json.dump([], open(out_fn, 'w')); return f'{date}: no scan'
    pdf = os.path.join(CACHE, f'alum_{handle.split("/")[1]}.pdf')
    if not download(f'{REPO}/core/bitstreams/{pdfs[0]["uuid"]}/content', pdf): return f'{date}: download failed'
    # its own text: an issue that prints a notice for itself is left out
    t = sh('pdftotext', '-l', '6', pdf, '-').stdout
    if re.search(r'copyright\s*(©\s*)?\d{4}\s+by\s+[^.]{0,60}(alumnus|alumni association)', t, re.I):
        os.remove(pdf); json.dump([], open(out_fn, 'w')); return f'{date}: notice, skipped'
    m = re.search(r'\[(.*)\]', title); issue = m.group(1) if m else date
    month = re.search(r'(January|February|March|April|May|June|July|August|September|October|November|December)[^,\]]*', issue)
    when = month.group(0) + f' {y}' if month else str(y)
    items = []
    for src, th, cap, p, ptext in photos_from_pdf(pdf, y, f'alum{handle.split("/")[1]}', '', PER_ISSUE + 1, cover=True):
        items.append({'y': y, 'cat': 'news' if p == 1 else category(ptext[:600], cap), 'src': src, 'thumb': th,
                      'cap': (f'Cover of the Georgia Tech Alumnus, {when}' if p == 1 else (cap or f'From the Georgia Tech Alumnus, {when}')),
                      'credit': f'The Georgia Tech Alumnus, {when}' + (f', p. {p}' if p > 1 else ', cover') + ' (Georgia Tech Alumni Association; Georgia Tech Library, SMARTech)',
                      'lic': f'Public domain (published {y} without a copyright notice)' if y >= 1931 else f'Public domain (published {y})',
                      'page': f'https://repository.gatech.edu/handle/{handle}'})
    os.remove(pdf)
    json.dump(items, open(out_fn, 'w'), indent=0)
    return f'{date}: {len(items)}'


# ------------------------------------------------------------------ the Technique
def search(query, size=100, page=0):
    q = urllib.parse.urlencode({'query': query, 'dsoType': 'ITEM', 'size': size, 'page': page})
    d = get_json(f'{REPO}/discover/search/objects?{q}')
    return [o['_embedded']['indexableObject'] for o in d['_embedded']['searchResult']['_embedded']['objects']]


def stage_technique(years):
    with cf.ThreadPoolExecutor(3) as ex:
        for msg in ex.map(tech_year, range(max(1911, years[0]), min(1977, years[1]) + 1)): print(msg, flush=True)


def tech_year(y):
    out_fn = os.path.join(CACHE, 'items', f'tech{y}.json')
    if os.path.exists(out_fn): return f'{y} cached'
    its = [i for i in search(f'dc.title:Technique AND dc.date.issued:[{y} TO {y}]', 100)
           if re.match(r'Technique \[', i['metadata']['dc.title'][0]['value'])]
    its.sort(key=lambda i: i['metadata'].get('dc.date.issued', [{'value': ''}])[0]['value'])
    if not its: json.dump([], open(out_fn, 'w')); return f'{y}: none'
    # three issues spread through the year (autumn, winter, spring), each without a notice
    want = [its[int(len(its) * f)] for f in (0.15, 0.5, 0.85)] if len(its) >= 3 else its
    items = []
    for it in want:
        date = it['metadata']['dc.date.issued'][0]['value']
        d = get_json(f'{REPO}/core/items/{it["uuid"]}/bundles?embed=bitstreams')
        pdfs = [s for B in d['_embedded']['bundles'] if B['name'] == 'ORIGINAL' for s in B['_embedded']['bitstreams']['_embedded']['bitstreams'] if s['name'].lower().endswith('.pdf')]
        if not pdfs: continue
        pdf = os.path.join(CACHE, f'tech_{it["uuid"][:8]}.pdf')
        if not download(f'{REPO}/core/bitstreams/{pdfs[0]["uuid"]}/content', pdf): continue
        t = sh('pdftotext', pdf, '-').stdout
        if re.search(r'copyright\s*(©\s*)?(\d{4}\s*)?(by\s+)?(the\s+)?(technique|board of student publications)', t, re.I):
            os.remove(pdf); continue
        sh('pdftoppm', '-r', '110', '-f', '1', '-l', '1', '-singlefile', '-jpeg', pdf, pdf)
        if not os.path.exists(pdf + '.jpg'): os.remove(pdf); continue
        img = Image.open(pdf + '.jpg'); img.load(); os.remove(pdf + '.jpg')
        top = (0, 0, img.width, int(img.height * 0.55))
        head = headline(pdf)
        nice = time.strftime('%-d %B %Y', time.strptime(date[:10], '%Y-%m-%d')) if len(date) >= 10 else date
        src, th = save_crop(img, top, y, f'tech_{date[:10]}', pad=0)
        items.append({'y': y, 'cat': 'news', 'src': src, 'thumb': th,
                      'cap': f'The Technique, {nice}' + (f': “{head}”' if head else ' (front page)'),
                      'credit': f'The Technique, {nice}, front page (Georgia Tech Library, SMARTech)',
                      'lic': f'Public domain (published {y}' + (')' if y < 1931 else ' without a copyright notice)'),
                      'page': f'https://repository.gatech.edu/handle/{it["handle"]}'})
        os.remove(pdf)
    json.dump(items, open(out_fn, 'w'), indent=0)
    return f'{y}: {len(items)}'


def headline(pdf):
    """The biggest type on the front page below the masthead."""
    r = sh('pdftotext', '-f', '1', '-l', '1', '-bbox', pdf, '-').stdout
    m = re.search(r'<page width="([\d.]+)" height="([\d.]+)"', r)
    if not m: return ''
    H = float(m.group(2))
    ws = [(float(a), float(b), float(c), float(d), t) for a, b, c, d, t in re.findall(r'<word xMin="([\d.]+)" yMin="([\d.]+)" xMax="([\d.]+)" yMax="([\d.]+)">([^<]*)</word>', r)]
    ws = [w for w in ws if H * 0.12 < w[1] < H * 0.6 and re.fullmatch(r"[A-Za-z][A-Za-z'’.,:;!?-]*", w[4]) and not re.search('technique', w[4], re.I)]
    if not ws: return ''
    hmax = max(w[3] - w[1] for w in ws)
    big = [w for w in ws if w[3] - w[1] > 0.75 * hmax]
    top = min(w[1] for w in big)
    line = sorted([w for w in big if w[1] - top < 0.6 * hmax], key=lambda w: w[0])
    seg = [line[0]]
    for w in line[1:]:
        if w[0] - seg[-1][2] > 2.5 * hmax: break       # the next column's headline
        seg.append(w)
    # a headline set on two lines: the line under it, in the same column
    nxt = sorted([w for w in big if 0.6 * hmax <= w[1] - top < 1.9 * hmax and seg[0][0] - hmax <= w[0] <= seg[-1][2]], key=lambda w: w[0])
    words = [w[4] for w in seg + nxt]
    t = ' '.join(words[:8]) + ('…' if len(words) > 8 else '')
    t = t.replace('&amp;', '&')
    return t if len(t) > 8 and len(t.split()) >= 2 else ''


# ------------------------------------------------------------------ the archives' early photographs
def stage_archive(years):
    items, out_fn = [], os.path.join(CACHE, 'items', 'archive.json')
    seen = set()
    for page in range(4):
        for it in search('dc.type:"Still Image" AND dc.date:[1880 TO 1905]', 100, page):
            md = it['metadata']; g = lambda k: ' / '.join(x['value'] for x in md.get(k, []))
            if it['handle'] in seen: continue
            seen.add(it['handle'])
            date = g('dc.date'); ys = [int(v) for v in re.findall(r'\b(18[89]\d|190\d)\b', date)]
            if not ys: continue
            y = max(ys)
            # unpublished, author unknown, made more than 120 years ago: a circa date must be 1904 or before
            if y > 1905 or (y == 1905 and re.search(r'circa|ca\.|\?|-', date)): continue
            who = g('dc.contributor.author') or g('dc.creator')
            if who and not re.search(r'unknown', who, re.I): continue
            title = g('dc.title')
            if re.search(r'railroad|tunnel|train|Tennessee|Carolina|Radford|Exposition|Piedmont', title): continue   # not Tech
            d = get_json(f'{REPO}/core/items/{it["uuid"]}/bundles?embed=bitstreams')
            jpgs = [s for B in d['_embedded']['bundles'] if B['name'] == 'ORIGINAL' for s in B['_embedded']['bitstreams']['_embedded']['bitstreams'] if s['name'].lower().endswith(('.jpg', '.jpeg'))]
            if not jpgs: continue
            f = os.path.join(CACHE, f'arch_{it["handle"].split("/")[1]}.jpg')
            if not os.path.exists(f) and not download(f'{REPO}/core/bitstreams/{jpgs[0]["uuid"]}/content', f): continue
            try: img = Image.open(f); img.load()
            except Exception: continue
            src, th = save_crop(img, (0, 0, img.width, img.height), y, 'arch_' + it['handle'].split('/')[1], pad=0)
            items.append({'y': y, 'cat': category(title), 'src': src, 'thumb': th, 'cap': title + (f' ({date})' if date else ''),
                          'credit': 'Georgia Tech Archives (Georgia Tech Library, SMARTech' + (', ' + g('dc.identifier.GTid') if g('dc.identifier.GTid') else '') + ')',
                          'lic': f'Public domain (an unpublished photograph by an unknown photographer, made {date}: more than 120 years ago)',
                          'page': f'https://repository.gatech.edu/handle/{it["handle"]}'})
            print(y, title[:70], flush=True)
    json.dump(items, open(out_fn, 'w'), indent=0)
    print(f'archive: {len(items)}')


# ------------------------------------------------------------------ the University System's System Summary
def usg_fetch(base):
    """The System Summary volumes as PDFs (dlg.usg.edu search, dlg.galileo.usg.edu files)."""
    os.makedirs(os.path.join(base, 'pdf'), exist_ok=True)
    ids = set()
    for p in (1, 2, 3):
        q = urllib.parse.urlencode({'q': '"System Summary"', 'f[collection_titles_sms][]': 'Georgia Government Publications', 'per_page': 100, 'page': p})
        for x in get_json(f'https://dlg.usg.edu/records.json?{q}')['response']['docs']:
            if 'System Summary' in x['title'] and 'NoC-US' in str(x.get('dc_right')): ids.add(x['id'])
    for i in sorted(ids):
        f = os.path.join(base, 'pdf', i + '.pdf')
        if not os.path.exists(f): download(f'https://dlg.galileo.usg.edu/do:{i}', f)


def stage_usg(years):
    base = os.path.join(ROOT, 'tools', '.dlg-cache', 'usg')
    if not os.path.isdir(os.path.join(base, 'pdf')) or not os.listdir(os.path.join(base, 'pdf')): usg_fetch(base)
    out_fn = os.path.join(CACHE, 'items', 'usg.json')
    items = []
    GT = re.compile(r'Georgia Tech|Georgia Institute of Technology|\bTech\b')
    for f in sorted(os.listdir(os.path.join(base, 'pdf'))):
        if 'bs9' not in f: continue
        pdf = os.path.join(base, 'pdf', f); ident = f[:-4]
        m = re.search(r'-b(\d{4})', ident); y = int(m.group(1)) if m else None
        if not y: continue
        if re.search(r'-h(\d\d)$', ident): y += 1               # "b1965-h66": the 1966 volume
        try: n = int(re.search(r'Pages:\s+(\d+)', sh('pdfinfo', pdf).stdout).group(1))
        except Exception: continue
        pages = [p for p in range(1, n + 1) if re.search(r'Georgia Tech|Georgia Institute of Technology', sh('pdftotext', '-f', str(p), '-l', str(p), pdf, '-').stdout)]
        for src, th, cap, p, ptext in photos_from_pdf(pdf, y, 'usg' + str(y), '', 12, pages=pages):
            if not GT.search(cap):          # a photograph of another institution's news
                for k in (src, th): os.remove(os.path.join(ROOT, 'gatech', k))
                continue
            items.append({'y': y, 'cat': 'news', 'src': src, 'thumb': th, 'cap': cap,
                          'credit': f'The System Summary, University System of Georgia, {y}, PDF p. {p} (Digital Library of Georgia)',
                          'lic': 'Public domain (a Georgia government publication; No Copyright – United States, as the Digital Library of Georgia marks it)',
                          'page': f'https://dlg.usg.edu/record/{ident}'})
        print(y, len(items), flush=True)
    json.dump(items, open(out_fn, 'w'), indent=0)


# ------------------------------------------------------------------ clean: drop the portrait grids already cut
def rejected():
    """tools/data/yearbook_reject.txt: one picture per line (its src, img/yb/...), # comments."""
    if not os.path.exists(REJECT): return set()
    return {l.split('#')[0].strip() for l in open(REJECT) if l.split('#')[0].strip()}


def clean(_):
    gone = 0
    bad = rejected()
    for f in sorted(os.listdir(os.path.join(CACHE, 'items'))):
        fn = os.path.join(CACHE, 'items', f)
        items = json.load(open(fn)); keep = []
        for it in items:
            p = os.path.join(ROOT, 'gatech', it['src'])
            if it['src'] in bad or (it['src'].startswith('img/yb/') and os.path.exists(p) and periodic(p)):
                for k in ('src', 'thumb'):
                    q = os.path.join(ROOT, 'gatech', it[k])
                    if os.path.exists(q): os.remove(q)
                gone += 1
            else: keep.append(it)
        if len(keep) != len(items): json.dump(keep, open(fn, 'w'), indent=0)
    print('removed (portrait grids and the reject list):', gone)


def shrink(_):
    n = 0
    for d, _, fs in os.walk(IMG):
        for f in fs:
            if not f.endswith('.jpg'): continue
            p = os.path.join(d, f); small = f.endswith('_s.jpg')
            im = Image.open(p); im.load()
            if max(im.size) <= (260 if small else 680): continue
            save_jpeg(im, p, small); n += 1
    print('shrunk', n)


# ------------------------------------------------------------------ merge
def merge():
    years = {}
    def add(it): years.setdefault(int(it['y']), []).append(it)
    for f in sorted(os.listdir(os.path.join(CACHE, 'items'))):
        for it in json.load(open(os.path.join(CACHE, 'items', f))): add(it)
    # the dated photographs already on building cards (their year, the building's name)
    names = {}
    try:
        cat = json.load(open(sys.argv[2] if len(sys.argv) > 2 and sys.argv[2].endswith('.json') else '/tmp/cat.json'))
        names = {r['id']: r['name'] for r in cat if r.get('name')}
    except Exception: pass
    # the committed yearbook: its cut-outs stay even when tools/.yb-cache is gone (a new container)
    prev = os.path.join(ROOT, 'gatech', 'data', 'yearbook.json')
    have = {it['src'] for v in years.values() for it in v}
    if os.path.exists(prev):
        for y, rows in json.load(open(prev)).get('years', {}).items():
            for cat, src, thumb, cap, credit, lic, page, b in rows:
                if src.startswith('img/yb/') and src not in have and os.path.exists(os.path.join(ROOT, 'gatech', src)):
                    add({'y': int(y), 'cat': cat, 'src': src, 'thumb': thumb, 'cap': cap, 'credit': credit, 'lic': lic, 'page': page})
                    have.add(src)
    bad = rejected()
    for y in list(years): years[y] = [it for it in years[y] if it['src'] not in bad]
    seen = set(it['src'] for v in years.values() for it in v)
    for fn in ('histphotos.json', 'photos.json', 'commons.json', 'openverse.json'):
        p = os.path.join(ROOT, 'gatech', 'data', fn)
        if not os.path.exists(p): continue
        for rid, rows in json.load(open(p)).items():
            for r in rows:
                src, page, credit, lic, y, cap = r[:6]
                thumb = r[6] if len(r) > 6 else src
                if not y or src in seen or src in bad: continue
                seen.add(src)
                nm = names.get(rid, '')
                add({'y': y, 'cat': 'campus', 'src': src, 'thumb': thumb, 'cap': cap or nm, 'credit': credit, 'lic': lic, 'page': page, 'b': rid})
    out = {}
    order = {'news': 0, 'campus': 1, 'life': 2, 'sports': 3}
    for y in sorted(years):
        if not 1885 <= y <= 2026: continue        # the site's years
        v = sorted(years[y], key=lambda it: (order.get(it['cat'], 9), it['src']))
        out[str(y)] = [[it['cat'], it['src'], it['thumb'], it['cap'], it['credit'], it['lic'], it['page'], it.get('b', '')] for it in v]
    fn = os.path.join(ROOT, 'gatech', 'data', 'yearbook.json')
    with open(fn, 'w', encoding='utf-8') as f:
        json.dump({'fields': ['cat', 'src', 'thumb', 'cap', 'credit', 'licence', 'page', 'building'], 'years': out}, f, ensure_ascii=False, separators=(',', ':'))
        f.write('\n')
    n = sum(len(v) for v in out.values())
    print(f'wrote {fn}: {n} pictures for {len(out)} years ({min(out)}-{max(out)})')
    report(out)


def report(out):
    """tools/data/yearbook_report.md: per year, pictures by tab and by source; the thin years."""
    def source(row):
        s = row[1]
        for k, v in (('/bp', 'Blue Print'), ('/tech_', 'Technique'), ('/alum', 'Alumnus'), ('/arch_', 'archives'), ('/usg', 'System Summary')):
            if k in s: return v
        return 'building photos'
    lines = ['# Yearbook coverage (gen_yearbook.py merge)', '',
             'Pictures per year, by tab and by source. Thin years (under 10) are where to look next.', '',
             '| Year | All | News | Campus | Life | Sports | Sources |', '|---|---|---|---|---|---|---|']
    thin, empty = [], []
    for y in range(1885, 2027):
        v = out.get(str(y), [])
        if not v: empty.append(y); continue
        c = {k: sum(1 for r in v if r[0] == k) for k in ('news', 'campus', 'life', 'sports')}
        src = {}
        for r in v: src[source(r)] = src.get(source(r), 0) + 1
        if len(v) < 10: thin.append(y)
        lines.append(f"| {y} | {len(v)} | {c['news']} | {c['campus']} | {c['life']} | {c['sports']} | " + ', '.join(f'{k} {n}' for k, n in sorted(src.items(), key=lambda kv: -kv[1])) + ' |')
    def spans(ys):
        out, a = [], None
        for i, y in enumerate(ys):
            if a is None: a = y
            if i + 1 == len(ys) or ys[i + 1] != y + 1: out.append(f'{a}' if a == y else f'{a}-{y}'); a = None
        return ', '.join(out) or 'none'
    lines += ['', f'Years with no pictures: {spans(empty)}', '', f'Thin years (1-9 pictures): {spans(thin)}', '']
    open(os.path.join(ROOT, 'tools', 'data', 'yearbook_report.md'), 'w').write('\n'.join(lines))


def main():
    stage = sys.argv[1] if len(sys.argv) > 1 else 'merge'
    yr = sys.argv[2] if len(sys.argv) > 2 and not sys.argv[2].endswith('.json') else '1885-2026'
    a, _, b = yr.partition('-'); years = (int(a), int(b or a))
    os.makedirs(os.path.join(CACHE, 'items'), exist_ok=True)
    {'bp': stage_bp, 'alumnus': stage_alumnus, 'technique': stage_technique, 'archive': stage_archive,
     'usg': stage_usg, 'clean': clean, 'shrink': shrink, 'merge': lambda _: merge(), 'all': run_all}[stage](years)


def run_all(years):
    for f in (stage_bp, stage_technique, stage_archive, stage_alumnus, stage_usg, clean, shrink):
        print('==', f.__name__, flush=True); f(years)
    merge()


if __name__ == '__main__':
    main()
