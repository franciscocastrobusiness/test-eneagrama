#!/usr/bin/env python3
"""Genera <idioma>/index.html a partir de index.html (español) y i18n/<idioma>.json.

Uso: python3 i18n/build.py [idioma ...]      (por defecto, todos)

Cada tabla tiene dos listas de pares [español, traducción]:
  data: textos completos entre comillas invertidas (tipos, preguntas, consejos).
  ui:   fragmentos de la interfaz, tal como aparecen en index.html.
Si un texto español cambió y ya no se encuentra, el programa se detiene y dice cuál es.
Imágenes: i18n/img-<idioma>.json, con {"stress": {"1": "data:..."}, "growth": {...}, "cover": "data:...", "wings": "data:..."}. Sin ese archivo, la versión sale sin infografías.
"""
import json, re, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
LANGS = {'es': ('Español', 'Idioma'), 'en': ('English', 'Language'), 'fr': ('Français', 'Langue'),
         'de': ('Deutsch', 'Sprache'), 'ru': ('Русский', 'Язык'), 'zh': ('中文', '语言')}
CODE = {'zh': '中文'}  # los demás se muestran con su código en mayúsculas


def switch(lang):
    """Botón de idioma, con el actual marcado."""
    items = ''.join(
        f'<span aria-current="true">{CODE.get(c, c.upper())}</span>' if c == lang else
        f'<a href="{"../" if c == "es" else f"../{c}/"}" hreflang="{c}" lang="{c}" aria-label="{name}" onclick="setLang(\'{c}\')">{CODE.get(c, c.upper())}</a>'
        for c, (name, _) in LANGS.items())
    return f'<span class="lang-switch" id="lang-switch" role="group" aria-label="{LANGS[lang][1]}" hidden>{items}</span>'


def build(lang):
    html = (ROOT / 'index.html').read_text(encoding='utf-8')
    table = json.loads((ROOT / 'i18n' / f'{lang}.json').read_text(encoding='utf-8'))
    img_file = ROOT / 'i18n' / f'img-{lang}.json'
    imgs = json.loads(img_file.read_text()) if img_file.exists() else {'stress': {}, 'growth': {}}

    for const, key in (('DESCENTRAMIENTO_IMG', 'stress'), ('INTEGRACION_IMG', 'growth')):
        html, n = re.subn(rf'const {const} = \{{.*?\}};', lambda m: f'const {const} = {json.dumps(imgs[key])};', html, count=1)
        assert n == 1, const

    for const, key in (('MAPA_IMG', 'cover'), ('ALAS_IMG', 'wings')):
        if key in imgs:
            html, n = re.subn(rf'const {const} = ".*?";', lambda m: f'const {const} = {json.dumps(imgs[key])};', html, count=1)
            assert n == 1, const

    # La redirección por idioma solo va en la página principal.
    html, n = re.subn(r'  <script>\n    /\* Primera visita.*?</script>\n', '', html, count=1, flags=re.S)
    assert n == 1, 'redirección'

    html, n = re.subn(r'<span class="lang-switch".*?</a></span>', lambda m: switch(lang), html, count=1)
    assert n == 1, 'botón de idioma'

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


for code in sys.argv[1:] or [c for c in LANGS if c != 'es']:
    build(code)
