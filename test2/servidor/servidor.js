/* Servidor de TEST2_ENEAGRAMA. Solo guarda datos cifrados: no puede leer respuestas, informes ni claves.
   cuenta → panel de la manager, cifrado en su navegador. Se abre con una prueba derivada de su clave.
   buzón  → respuestas cifradas que esperan a que el panel las recoja; después se borran. */
import { DurableObject } from 'cloudflare:workers';

const b64u = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const huella = async s => b64u(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)));
const es43 = s => typeof s === 'string' && /^[\w-]{43}$/.test(s);
const esId = s => typeof s === 'string' && /^[\w-]{6,24}$/.test(s);
const esCodigo = s => typeof s === 'string' && s.length < 4000 && /^T2:[A-Za-z0-9+-]{100,}:2T$/.test(s);
const esPanel = v => v && v.v === 1 && ['sal', 'iv', 'c'].every(k => typeof v[k] === 'string' && /^[A-Za-z0-9+/=]+$/.test(v[k])) && v.c.length < 1500000;
const MAX = 500, FALLOS = 20, ESPERA = 15 * 60e3;

export class Caja extends DurableObject {
  get s() { return this.ctx.storage; }
  /* --- cuenta --- */
  async crear(auth, v) {
    if (await this.s.get('auth')) return { e: 409 };
    await this.s.put({ auth, v, rev: 1 });
    return { rev: 1 };
  }
  async permiso(auth) {
    const real = await this.s.get('auth');
    if (!real) return 401;
    const f = await this.s.get('fallos');
    if (f && f.n >= FALLOS && Date.now() - f.t < ESPERA) return 429;
    if (real === auth) { if (f) await this.s.delete('fallos'); return 0; }
    await this.s.put('fallos', { n: f && Date.now() - f.t < ESPERA ? f.n + 1 : 1, t: Date.now() });
    return 401;
  }
  async abrir(auth) {
    const e = await this.permiso(auth);
    return e ? { e } : { v: await this.s.get('v'), rev: await this.s.get('rev') };
  }
  async guardar(auth, v, rev) {
    const e = await this.permiso(auth);
    if (e) return { e };
    if (rev !== await this.s.get('rev')) return { e: 409 };
    await this.s.put({ v, rev: rev + 1 });
    return { rev: rev + 1 };
  }
  async eliminar(auth) {
    const e = await this.permiso(auth);
    if (e) return { e };
    await this.s.deleteAll();
    return { ok: 1 };
  }
  /* --- buzón --- */
  async registrar() { await this.s.put('buzon', 1); }
  async recibir(i, c) {
    if (!await this.s.get('buzon')) return { e: 404 };
    if (!await this.s.get('r:' + i) && (await this.s.list({ prefix: 'r:', limit: MAX })).size >= MAX) return { e: 507 };
    await this.s.put('r:' + i, { c, n: crypto.randomUUID() });
    return { ok: 1 };
  }
  async recoger() { return { r: [...await this.s.list({ prefix: 'r:', limit: 100 })].map(([k, x]) => ({ i: k.slice(2), ...x })) }; }
  async quitar(xs) {
    for (const { i, n } of xs) if ((await this.s.get('r:' + i))?.n === n) await this.s.delete('r:' + i);
    return { ok: 1 };
  }
  async vaciar() { await this.s.deleteAll(); return { ok: 1 }; }
}

const json = (o, status = 200) => Response.json(o, { status, headers: { 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' } });
const da = r => r.e ? json({}, r.e) : json(r);

async function api(req, env, ruta) {
  if (req.method !== 'POST') return json({}, 405);
  if (!(await env.LIMITE.limit({ key: (ruta === 'respuesta' ? 'r' : 'p') + (req.headers.get('cf-connecting-ip') || '') })).success) return json({}, 429);
  if (Number(req.headers.get('content-length')) > 1600000) return json({}, 413);
  let d;
  try { d = await req.json(); } catch { return json({}, 400); }
  if (!d || typeof d !== 'object') return json({}, 400);
  const caja = n => env.CAJAS.get(env.CAJAS.idFromName(n));

  if (ruta === 'respuesta') return es43(d.b) && esId(d.i) && esCodigo(d.c) ? da(await caja('b:' + d.b).recibir(d.i, d.c)) : json({}, 400);
  if (ruta === 'recoger') return es43(d.sb) ? da(await caja('b:' + await huella(d.sb)).recoger()) : json({}, 400);
  if (ruta === 'quitar') return es43(d.sb) && Array.isArray(d.x) && d.x.length <= 100 && d.x.every(x => x && esId(x.i) && typeof x.n === 'string') ? da(await caja('b:' + await huella(d.sb)).quitar(d.x)) : json({}, 400);

  if (!es43(d.u) || !es43(d.a)) return json({}, 400);
  const cuenta = caja('c:' + d.u), auth = await huella(d.a);
  if (ruta === 'entrar') return da(await cuenta.abrir(auth));
  if (ruta === 'guardar') return esPanel(d.v) && Number.isInteger(d.rev) ? da(await cuenta.guardar(auth, d.v, d.rev)) : json({}, 400);
  if (ruta === 'crear') {
    if (!esPanel(d.v) || !es43(d.sb)) return json({}, 400);
    if (typeof d.alta !== 'string' || await huella(d.alta) !== env.ALTA_HASH) return json({}, 403);
    const r = await cuenta.crear(auth, d.v);
    if (!r.e) await caja('b:' + await huella(d.sb)).registrar();
    return da(r);
  }
  if (ruta === 'eliminar') {
    if (!es43(d.sb)) return json({}, 400);
    const r = await cuenta.eliminar(auth);
    if (!r.e) await caja('b:' + await huella(d.sb)).vaciar();
    return da(r);
  }
  return json({}, 404);
}

export default {
  async fetch(req, env) {
    const p = new URL(req.url).pathname;
    if (!p.startsWith('/api/')) return env.ASSETS.fetch(req);
    try { return await api(req, env, p.slice(5)); } catch { return json({}, 500); }
  }
};
