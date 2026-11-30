#!/usr/bin/env python3
"""Keep copies of the historical photographs on the site itself.

gatech/data/histphotos.json (written by tools/gen_histphotos.py) points at images on
Wikimedia Commons and the Library of Congress. Hotlinking them is fragile: Wikimedia
answers 429 to clients that ask too often or for non-standard thumbnail widths, and a
card whose image fails shows nothing. This fetches each image once, slowly, at a
standard width (1280 px for Wikimedia thumbnails, else the URL given), keeps a copy
no wider than 1280 px (JPEG, quality 80) and makes a 500 px thumbnail from it locally
(no second request), in gatech/img/hist/, then points `src` and `thumb` at the copies.
The source `page`, `credit`, `licence`, `year` and `caption` are kept as they are:
the card shows the credit and licence (the licences allow copies with attribution).

Already-fetched files are skipped and the JSON is saved after every photograph, so it can be
stopped at any time and re-run (when the list grows, or to finish: Wikimedia throttles a client
that asks often, and a run can take hours). Until a photograph is copied, its card keeps the
link to the source's image.

    python3 tools/fetch_histphotos.py [minutes]   # fetch what is missing for up to so long (default 100)
"""
import hashlib
import io
import json
import os
import re
import sys
import time
import urllib.request

from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
SPOT = os.path.join(HERE, '..', 'gatech')
DATA = os.path.join(SPOT, 'data', 'histphotos.json')
OUT = os.path.join(SPOT, 'img', 'hist')
UA = {'User-Agent': '3d-spots-history-tool/1.0 (static map research; generic client)'}
PAUSE = 5.0


def standard(url):
    """A Wikimedia thumbnail at a standard width (1280) for an original or odd-width URL."""
    m = re.match(r'https://upload\.wikimedia\.org/wikipedia/commons/thumb/(\w/\w\w)/([^/]+)/(page\d+-)?(\d+)px-(.+)$', url)
    if m:
        return f'https://upload.wikimedia.org/wikipedia/commons/thumb/{m.group(1)}/{m.group(2)}/{m.group(3) or ""}1280px-{m.group(5)}'
    return url


def get(url):
    for attempt in range(5):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=60) as r:
                return r.read()
        except urllib.error.HTTPError as e:
            if e.code in (429, 503):
                wait = 30 * (attempt + 1)
                print(f'  {e.code}: waiting {wait} s')
                time.sleep(wait)
                continue
            raise
    raise RuntimeError('gave up: ' + url)


def save(d):
    tmp = DATA + '.tmp'
    json.dump(d, open(tmp, 'w'), ensure_ascii=False, indent=1)
    os.replace(tmp, DATA)


def main():
    minutes = float(sys.argv[1]) if len(sys.argv) > 1 else 100
    stop_at = time.time() + minutes * 60
    os.makedirs(OUT, exist_ok=True)
    d = json.load(open(DATA))
    done = failed = 0
    for bid, arr in d.items():
        for e in arr:
            src, page = e[0], e[1]
            if src.startswith('img/'):
                continue
            key = hashlib.sha1(page.encode()).hexdigest()[:12]
            big, small = f'img/hist/{key}.jpg', f'img/hist/{key}_s.jpg'
            fb, fs = os.path.join(SPOT, big), os.path.join(SPOT, small)
            if not os.path.exists(fb) and time.time() > stop_at:
                continue
            if not os.path.exists(fb):
                url = standard(src)
                try:
                    raw = get(url)
                except Exception as ex:
                    # a 1280 px thumbnail may not exist for a narrow original: try what was given
                    try:
                        raw = get(src) if url != src else None
                    except Exception:
                        raw = None
                    if raw is None:
                        print('  failed', bid, src, ex)
                        failed += 1
                        time.sleep(PAUSE)
                        continue
                im = Image.open(io.BytesIO(raw)).convert('RGB')
                if im.width > 1280:
                    im = im.resize((1280, round(im.height * 1280 / im.width)), Image.LANCZOS)
                im.save(fb, 'JPEG', quality=80, optimize=True, progressive=True)
                t = im.copy()
                t.thumbnail((500, 500 * 4), Image.LANCZOS)
                t.save(fs, 'JPEG', quality=78, optimize=True, progressive=True)
                done += 1
                print('fetched', bid, os.path.basename(page)[:60])
                time.sleep(PAUSE)
            e[0], e[6] = big, small
            save(d)
    save(d)
    left = sum(1 for a in d.values() for e in a if not e[0].startswith('img/'))
    print(f'{done} fetched, {failed} failed, {left} still linked to the source; {DATA} saved', flush=True)


if __name__ == '__main__':
    sys.exit(main())
