"""Write the checked-out release date, or a supplied Git committer timestamp."""
from datetime import datetime, timedelta, timezone
from pathlib import Path
import os, re, subprocess

stamp = os.getenv('GIT_COMMITTER_DATE') or subprocess.check_output(
    ['git','log','-1','--format=%cI'], text=True).strip()
day = datetime.fromisoformat(stamp).astimezone(timezone.utc).date()
for name, label in [('index.html','Last updated'),('fr/index.html','Dernière mise à jour')]:
    page = Path(name)
    html = page.read_text()
    line = f'<p class="updated">{label} <time datetime="{day}">{day}</time></p>'
    if '<p class="updated">' in html:
        html = re.sub(r'<p class="updated">.*?</p>', line, html)
    else:
        html = html.replace('      </footer>\n    </section>\n  </main>',
            f'        {line}\n      </footer>\n    </section>\n  </main>')
    assert line in html
    page.write_text(html)
expiry = day + timedelta(days=330)
Path('.well-known/security.txt').write_text(f'''Contact: mailto:andry.andrianarivelo@u-pariscite.fr
Expires: {expiry}T00:00:00Z
Preferred-Languages: fr, en
Canonical: https://andrianarivelo.com/.well-known/security.txt
''')
root='https://andrianarivelo.com/'
urls=['','fr/','guide.html','fr/guide.html','read/','fr/read/','accessibility/','blog/']
urls.extend(str(p) for p in sorted(Path('blog').glob('*.html')) if p.name!='index.html')
sitemap = Path('sitemap.xml')
old = dict(re.findall(r'<loc>(.*?)</loc><lastmod>(.*?)</lastmod>',sitemap.read_text()))
lines=['<?xml version="1.0" encoding="UTF-8"?>','<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">']
for route in urls:
    path=route+('index.html' if not route or route.endswith('/') else '')
    date=day if not old.get(root+route) or route in ('','fr/') else old[root+route]
    if subprocess.run(['git','diff','--quiet','HEAD','--',path]).returncode: date=day
    lines.append(f'  <url><loc>{root+route}</loc><lastmod>{date}</lastmod></url>')
sitemap.write_text('\n'.join(lines+['</urlset>','']))
