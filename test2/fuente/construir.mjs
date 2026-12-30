// Arma la app. Uso: node construir.mjs ../sitio  →  index.html (test) y panel/index.html (panel privado)
import {readFileSync as r,writeFileSync as w,mkdirSync as m} from 'node:fs';import {join} from 'node:path';
const f=n=>r(new URL(n,import.meta.url),'utf8'),o=process.argv[2];if(!o)throw Error('Falta la carpeta de salida');
const p=(t,x)=>Object.entries(x).reduce((s,[k,v])=>s.replace(`/*${k}*/`,()=>v),t);
const im=o=>JSON.stringify(Object.fromEntries(Object.entries(o).map(([k,n])=>[k,'data:image/svg+xml;base64,'+Buffer.from(f(`imagenes/${n}.svg`)).toString('base64')])));
const c={CSS:f('base.css'),PREGUNTAS:f('preguntas.js'),CIFRADO:f('cifrado.js')},t=p(f('test.html'),{...c,IMG:im({inicio:'02_inicio_test',gracias:'06_gracias_terminaste'})});
m(join(o,'panel'),{recursive:true});w(join(o,'index.html'),t);w(join(o,'panel/index.html'),p(f('panel.html'),{...c,IMG:im({portada:'01_portada',bien:'03_cuando_esta_bien',presion:'04_bajo_presion',motiva:'05_que_le_motiva',pares:'07_entre_personas',plan:'08_plan_de_desarrollo'}),TEXTOS:f('textos.js')+f('guia.js'),TEST:Buffer.from(t).toString('base64')}));
