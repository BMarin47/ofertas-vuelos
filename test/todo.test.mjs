import assert from 'node:assert/strict';
import { mkdtemp, readFile, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { beforeEach, test } from 'node:test';
import { ORIGENES, ZONAS } from '../lib/config.mjs';
import { elegirParaCorreo, evaluar, linkSeguro, normalizar, regionDe, registrar } from '../lib/ofertas.mjs';
import { armarCorreo } from '../lib/plantilla.mjs';
import { enviarCorreo } from '../scripts/correo.mjs';
import { proximaZona, recolectar } from '../scripts/recolectar.mjs';

let dir;
beforeEach(async () => { dir = process.env.DATA_DIR = await mkdtemp(path.join(os.tmpdir(), 'vuelos-')); });
const json = async (f) => JSON.parse(await readFile(path.join(dir, f + '.json'), 'utf8'));
const mudo = () => {};
const fecha = new Date('2026-12-21T12:00:00Z');

function falso({ restantes = 250, precio = 500, verificado = 480, falla = false } = {}) {
  const f = async (u) => {
    const url = new URL(u);
    const ok = (b, s = 200) => new Response(JSON.stringify(b), { status: s });
    if (url.pathname === '/account.json') return ok({ total_searches_left: restantes });
    f.busquedas.push(url.searchParams);
    if (falla) return ok({ error: 'Invalid API key: ' + url.searchParams.get('api_key') }, 401);
    if (url.searchParams.get('engine') === 'google_travel_explore') return ok({ destinations: [
      { name: 'Madrid', country: 'España', destination_airport: { code: 'MAD' }, start_date: '2027-03-01', end_date: '2027-03-15', flight_price: precio, number_of_stops: 1, airline: 'Iberia' },
      { name: 'Sin precio', destination_airport: { code: 'XXX' }, start_date: '2027-03-01' },
    ] });
    return ok({ best_flights: [{ price: verificado, flights: [{ airline: 'Iberia', departure_airport: { id: 'EZE' } }, { airline: 'Vueling' }] }], price_insights: { price_level: 'low' }, search_metadata: { google_flights_url: 'https://www.google.com/travel/flights?x=1' } });
  };
  f.busquedas = [];
  return f;
}

test('una corrida usa 8 búsquedas, guarda y verifica', async () => {
  const f = falso();
  await recolectar({ clave: 'k', fecha, fetchFn: f, log: mudo });
  assert.equal(f.busquedas.length, 8);
  assert.equal((await json('estado')).uso['2026-12'], 8);
  const o = (await json('ofertas')).ofertas['BUE-MAD'];
  assert.deepEqual([o.precio, o.escalas, o.aerolinea, o.salida], [480, 1, 'Iberia + Vueling', 'EZE']);
  assert.ok(o.verificado);
  await recolectar({ clave: 'k', fecha, fetchFn: f, log: mudo });
  assert.equal(f.busquedas.length, 8, 'no repite el mismo día');
});

test('frena en 250 y avisa una sola vez', async () => {
  await writeFile(path.join(dir, 'estado.json'), JSON.stringify({ uso: { '2026-12': 247 } }));
  const f = falso();
  await recolectar({ clave: 'k', fecha, fetchFn: f, log: mudo });
  assert.equal(f.busquedas.length, 3);
  let e = await json('estado');
  assert.equal(e.uso['2026-12'], 250);
  assert.equal(e.aviso.enviado, false);
  const enviados = [];
  const env = { GMAIL_USER: 'a@x', GMAIL_APP_PASSWORD: 'p', MAIL_TO: 'b@x' };
  await enviarCorreo({ env, fecha, transporte: { sendMail: async (m) => enviados.push(m) }, log: mudo });
  assert.match(enviados[0].text, /Frené las búsquedas/);
  await recolectar({ clave: 'k', forzar: true, fecha, fetchFn: f, log: mudo });
  assert.equal(f.busquedas.length, 3);
  assert.equal((await json('estado')).aviso.enviado, true);
});

test('respeta el saldo real de la cuenta', async () => {
  const f = falso({ restantes: 2 });
  await recolectar({ clave: 'k', fecha, fetchFn: f, log: mudo });
  assert.equal(f.busquedas.length, 2);
});

test('si todo falla da error, cuenta igual y no filtra la clave', async () => {
  const f = falso({ falla: true });
  await assert.rejects(recolectar({ clave: 'SECRETA', fecha, fetchFn: f, log: mudo }));
  const e = await readFile(path.join(dir, 'estado.json'), 'utf8');
  assert.equal(JSON.parse(e).uso['2026-12'], 4);
  assert.ok(!e.includes('SECRETA'));
});

test('un JSON dañado no reinicia el contador', async () => {
  await writeFile(path.join(dir, 'estado.json'), '{roto');
  const f = falso();
  await assert.rejects(recolectar({ clave: 'k', fecha, fetchFn: f, log: mudo }));
  assert.equal(f.busquedas.length, 0);
});

test('oferta: 20% exacto sí, 19% no, y sin historial no', () => {
  const h = { 'BUE-MAD': [['2026-12-01', 1000], ['2026-12-09', 1000], ['2026-12-17', 1000]] };
  const o = (precio) => evaluar({ id: 'BUE-MAD', precio }, h, '2026-12-21');
  assert.equal(o(800).esOferta, true);
  assert.equal(o(810).esOferta, false);
  assert.equal(evaluar({ id: 'BUE-MAD', precio: 1 }, { 'BUE-MAD': h['BUE-MAD'].slice(1) }, '2026-12-21').esOferta, false);
});

test('historial: un valor por día, el mínimo', () => {
  const h = {};
  registrar(h, 'A', 100, '2026-12-20'); registrar(h, 'A', 90, '2026-12-21'); registrar(h, 'A', 95, '2026-12-21');
  assert.deepEqual(h.A, [['2026-12-20', 100], ['2026-12-21', 90]]);
});

test('no repite correo salvo que baje; un envío fallido no se marca', async () => {
  const env = { GMAIL_USER: 'a@x', GMAIL_APP_PASSWORD: 'p', MAIL_TO: 'b@x' }, m = [];
  const bien = { sendMail: async (x) => m.push(x) };
  await recolectar({ clave: 'k', fecha, fetchFn: falso(), log: mudo });
  await assert.rejects(enviarCorreo({ env, fecha, transporte: { sendMail: async () => { throw new Error('x'); } }, log: mudo }));
  await enviarCorreo({ env, fecha, transporte: bien, log: mudo });
  assert.match(m[0].text, /Madrid \(MAD\): USD 480/);
  const d2 = new Date('2026-12-22T12:00:00Z'), d3 = new Date('2026-12-23T12:00:00Z');
  await recolectar({ clave: 'k', fecha: d2, fetchFn: falso(), log: mudo });
  await enviarCorreo({ env, fecha: d2, transporte: bien, log: mudo });
  assert.match(m[1].subject, /no hay ofertas nuevas/);
  await recolectar({ clave: 'k', fecha: d3, fetchFn: falso({ precio: 400, verificado: 390 }), log: mudo });
  await enviarCorreo({ env, fecha: d3, transporte: bien, log: mudo });
  assert.match(m[2].text, /USD 390/);
});

test('la rotación cubre todas las zonas en 8 días para cada origen', () => {
  const r = {};
  for (let d = 0; d < 8; d++) for (const o of ORIGENES) r[`${o.id}:${proximaZona(o, r).id}`] = `2026-12-${10 + d}`;
  assert.equal(Object.keys(r).length, ORIGENES.length * ZONAS.length);
});

test('regiones, links y HTML seguro', () => {
  const norte = ZONAS.find((z) => z.id === 'norteamerica');
  assert.equal(regionDe('México', norte), 'Centroamérica y Caribe');
  assert.equal(regionDe('Estados Unidos', norte), 'Estados Unidos y Canadá');
  assert.equal(linkSeguro('javascript:alert(1)'), null);
  assert.equal(linkSeguro('https://google.com.malo.com/'), null);
  const o = normalizar({ name: '<b>X</b>', country: 'Perú', destination_airport: { code: 'LIM' }, start_date: '2027-01-10', flight_price: 200 }, ORIGENES[0], ZONAS[0], 'a', '2026-12-21');
  assert.equal(o.vuelta, '2027-01-17');
  const g = elegirParaCorreo([{ ...evaluar(o, {}, '2026-12-21'), fecha: '2026-12-21' }], {}, '2026-12-21');
  const c = armarCorreo({ grupos: g, hoy: '2026-12-21', usadas: 8 });
  assert.ok(!c.html.includes('<b>X</b>'));
  assert.match(c.html, /pueden cambiar/);
});
