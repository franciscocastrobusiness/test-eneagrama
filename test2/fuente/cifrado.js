/* Cifrado de respuestas: ECDH P-256 con clave de un solo uso + AES-GCM. Solo abre quien tiene la clave privada del panel. */
const te=new TextEncoder(),td=new TextDecoder();
const b64=u=>{let s='';for(const x of new Uint8Array(u))s+=String.fromCharCode(x);return btoa(s)};
const un64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
const url64=u=>b64(u).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,''),deurl=s=>un64(s.replace(/-/g,'+').replace(/_/g,'/'));
/* En el código se usa «-» en vez de «/», para que los chats no lo conviertan en enlace ni en cursiva. */
const cod=u=>'T2:'+b64(u).replace(/\//g,'-').replace(/=+$/,'')+':2T',decod=s=>un64(s.replace(/^T2:|:2T$/g,'').replace(/\s+/g,'').replace(/-/g,'/'));
const EC={name:'ECDH',namedCurve:'P-256'};
const llave=(pri,pub,uso)=>crypto.subtle.deriveKey({name:'ECDH',public:pub},pri,{name:'AES-GCM',length:256},false,[uso]);
async function sellar(pub64,obj){const pub=await crypto.subtle.importKey('raw',deurl(pub64),EC,false,[]),e=await crypto.subtle.generateKey(EC,false,['deriveKey']),iv=crypto.getRandomValues(new Uint8Array(12));
 const c=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv},await llave(e.privateKey,pub,'encrypt'),te.encode(JSON.stringify(obj)))),q=new Uint8Array(await crypto.subtle.exportKey('raw',e.publicKey));
 const o=new Uint8Array(77+c.length);o.set(q);o.set(iv,65);o.set(c,77);return cod(o)}
async function abrirCodigo(pri,s){const o=decod(s),pub=await crypto.subtle.importKey('raw',o.slice(0,65),EC,false,[]);
 return JSON.parse(td.decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:o.slice(65,77)},await llave(pri,pub,'decrypt'),o.slice(77))))}
