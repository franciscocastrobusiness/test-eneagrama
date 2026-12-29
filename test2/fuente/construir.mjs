// Arma la app. Uso: node construir.mjs <carpeta de salida>  →  index.html (test) y panel/index.html (panel privado)
import {readFileSync as r,writeFileSync as w,mkdirSync as m} from 'node:fs';import {join} from 'node:path';
const f=n=>r(new URL(n,import.meta.url),'utf8'),o=process.argv[2];if(!o)throw Error('Falta la carpeta de salida');
const p=(t,x)=>Object.entries(x).reduce((s,[k,v])=>s.replace(`/*${k}*/`,()=>v),t);
const c={CSS:f('base.css'),PREGUNTAS:f('preguntas.js'),CIFRADO:f('cifrado.js')},t=p(f('test.html'),c);
m(join(o,'panel'),{recursive:true});w(join(o,'index.html'),t);w(join(o,'panel/index.html'),p(f('panel.html'),{...c,TEXTOS:f('textos.js'),TEST:Buffer.from(t).toString('base64')}));
