"""Generate the script-free English and French reading editions with Beautiful Soup."""
from pathlib import Path
from bs4 import BeautifulSoup
from html import escape
import re
def words(tag):
    return re.sub(r'\s+([.,?!])', r'\1', ' '.join(tag.stripped_strings))

def build(fr):
    prefix='/fr/' if fr else '/'
    source=Path('fr' if fr else '.')
    main=BeautifulSoup((source/'index.html').read_text(),'html.parser')
    guide=BeautifulSoup((source/'guide.html').read_text(),'html.parser')
    lang='fr' if fr else 'en'
    title='Lecture sans images' if fr else 'Text only'
    back='Version illustrée' if fr else 'Illustrated version'
    folder=source/'read'
    folder.mkdir(exist_ok=True)
    links=[]
    chunks=[]
    for node in [main.select_one('#top'),*main.select('#chapter-cards > li:not(.index__blog)')]:
        chapter=node.get('id') or node.a['href'].split('#')[-1]
        heading='Andry Andrianarivelo' if chapter=='top' else words(node.select_one('.index__folio'))+' / '+words(node.select_one('.index__title'))
        links.append(f'<a href="#{chapter}">{escape(heading)}</a>')
        out=[f'<section id="{chapter}"><h2>{escape(heading)}</h2>']
        blocks=[main.find(id=chapter)]
        if chapter=='guide':blocks=[main.select_one('.route-intro'),*guide.select('.reel')]

        if chapter=='top':blocks.append(main.select_one('.glance__profile'))
        if chapter!='top':out.append('<p><em>'+escape(words(node.select_one('.index__note')))+'</em></p>')
        seen=set()
        for block in blocks:
            for tag in block.select('p,h2,h3,h4,h5,figcaption,.paper > a,dt,dd,.benchmark,.contact__links a'):
                if tag.find_parent(['svg','button','footer']) or tag.find_parent(attrs={'aria-hidden':'true'}):continue
                if tag.select_one('p,h3,h4'):continue
                t=words(tag)
                if not t or t in seen or re.match(r'^\d\d /',t) or tag.get('role')=='status':continue
                if any(c in tag.get('class',[]) for c in ('visually-hidden','model__cue','model__result','sr-only','panel__play','meet__how')):continue
                seen.add(t)
                name='h3' if tag.name.startswith('h') else 'p'
                anchor=' id="faculty"' if tag.get('id')=='faculty-title' else ''
                out.append('<'+name+anchor+'>'+escape(t)+'</'+name+'>')
            for link in block.select('a[href]'):
                url=link['href']
                if not url.startswith(('https:','mailto:','/assets','./assets','/andrianarivelo.bib')) or url in seen:continue
                seen.add(url)
                text=words(link)
                if 'doi.org/' in url:text=url.split('doi.org/')[-1]
                if text:out.append('<a href="'+escape(url.removeprefix('.'))+'">'+escape(text)+'</a>')
        out.append(f'<p><a href="{prefix}#{chapter}">{back}</a> · <a href="#contents">Index</a></p></section>')
        chunks.append('\n'.join(out))
    (folder/'index.html').write_text(f'''<!doctype html>
<html lang="{lang}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Andry Andrianarivelo | {title}</title>
  <meta name="description" content="{escape(main.select_one('meta[name=description]')['content'])}">
  <link rel="stylesheet" href="/css/read.css">
  <link rel="canonical" href="https://andrianarivelo.com{prefix}read/">
</head>
<body><main>
<h1 id="contents">{title}</h1>
<a href="{prefix}">{back}</a>
<nav>{' '.join(links)}</nav>
{''.join(chunks)}
</main></body></html>
''')
for fr in (False,True):build(fr)
