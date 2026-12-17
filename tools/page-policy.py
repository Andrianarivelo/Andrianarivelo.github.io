"""Refresh the static script hashes after editing an entry script.

Run from anywhere with Python 3. No processing runs on the Pages server.
"""
from pathlib import Path
from base64 import b64encode
from hashlib import sha256
import re

ROOT = Path(__file__).resolve().parents[1]
PAGES = [ROOT / page for page in ('index.html', 'fr/index.html', 'accessibility/index.html', 'read/index.html','fr/read/index.html', 'fr/guide.html', 'guide.html', '404.html')]
PAGES += sorted((ROOT / 'blog').glob('*.html'))


def update(page):
    hashes = []

    def integrity(match):
        tag = match.group()
        path = re.search(r' src="([^"?]+)', tag)[1]
        script = (page.parent / path).resolve()
        script.relative_to(ROOT)
        digest = sha256(script.read_bytes()).digest()
        key = 'sha256-' + b64encode(digest).decode()
        hashes.append("'" + key + "'")
        tag = re.sub(r' integrity="[^"]+"', '', tag)
        tag = re.sub(r' src="[^"]+"', f' src="{path}?v={digest.hex()[:12]}"', tag)
        return tag[:-1] + f' integrity="{key}">'

    original = page.read_text()
    html = re.sub(r'<script [^>]*src="[^"]+"[^>]*>', integrity, original)
    scripts = " ".join(hashes) + " 'strict-dynamic'" if hashes else "'none'"
    # The diagrams use inline presentation properties and SVG/CSS variables.
    policy = (f"default-src 'none'; script-src {scripts}; script-src-attr 'none'; "
              "style-src 'self'; style-src-attr 'unsafe-inline'; img-src 'self' data:; "
              "font-src 'self'; worker-src 'self'; manifest-src 'self'; connect-src 'self'; object-src 'none'; frame-src 'none'; "
              "base-uri 'none'; form-action 'none'; upgrade-insecure-requests")
    html = re.sub(r'  <meta (?:http-equiv="(?:Content-Security-Policy|x-dns-prefetch-control)"|name="referrer") [^>]+>\n', '', html)
    charset = '  <meta charset="utf-8">\n'
    meta = (f'  <meta http-equiv="Content-Security-Policy" content="{policy}">\n'
            '  <meta http-equiv="x-dns-prefetch-control" content="off">\n'
            '  <meta name="referrer" content="no-referrer">\n')
    html = html.replace(charset, charset + meta, 1)
    if html != original:
        page.write_text(html)


if __name__ == '__main__':
    for page in PAGES:
        update(page)
