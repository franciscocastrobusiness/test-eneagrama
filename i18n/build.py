#!/usr/bin/env python3
"""Genera en/index.html a partir de index.html (español) y i18n/en.json.

Uso: python3 i18n/build.py [idioma]      (por defecto, en)

en.json tiene dos listas de pares [español, traducción]:
  data: textos completos entre comillas invertidas (tipos, preguntas, consejos).
  ui:   fragmentos de la interfaz, tal como aparecen en index.html.
Si un texto español cambió y ya no se encuentra, el programa se detiene y dice cuál es.
Imágenes: i18n/img-<idioma>.json, con {"stress": {"1": "data:..."}, "growth": {...}}. Sin ese archivo, la versión sale sin infografías.
"""
import json, re, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
lang = sys.argv[1] if len(sys.argv) > 1 else 'en'
html = (ROOT / 'index.html').read_text(encoding='utf-8')
table = json.loads((ROOT / 'i18n' / f'{lang}.json').read_text(encoding='utf-8'))
img_file = ROOT / 'i18n' / f'img-{lang}.json'
imgs = json.loads(img_file.read_text()) if img_file.exists() else {'stress': {}, 'growth': {}}

for const, key in (('DESCENTRAMIENTO_IMG', 'stress'), ('INTEGRACION_IMG', 'growth')):
    html, n = re.subn(rf'const {const} = \{{.*?\}};', lambda m: f'const {const} = {json.dumps(imgs[key])};', html, count=1)
    assert n == 1, const

# La redirección por idioma solo va en la página principal.
html, n = re.subn(r'  <script>\n    /\* Primera visita.*?</script>\n', '', html, count=1, flags=re.S)
assert n == 1, 'redirección'

missing = []
for es, tr in table['data']:
    if f'`{es}`' not in html and es != tr: missing.append(es)
done = {}
for es, tr in table['data']:
    assert done.setdefault(es, tr) == tr, f'dos traducciones para: {es}'
if done: html = re.sub(r'`([^`]*)`', lambda m: f'`{done[m[1]]}`' if m[1] in done else m[0], html)
for es, tr in table['ui']:
    if es not in html: missing.append(es)
    html = html.replace(es, tr)
if missing:
    sys.exit('No encontré en index.html:\n  ' + '\n  '.join(missing))

out = ROOT / lang / 'index.html'
out.parent.mkdir(exist_ok=True)
out.write_text(html, encoding='utf-8')
print(f'{out.relative_to(ROOT)}: {len(html) // 1024} KB, infografías: {len(imgs["stress"]) + len(imgs["growth"])}')
