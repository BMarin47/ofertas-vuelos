import { pathToFileURL } from 'node:url';
import { LIMITE_MENSUAL, ORIGENES, ZONAS } from '../lib/config.mjs';
import { guardar, leer } from '../lib/datos.mjs';
import { diasEntre, hoyAR } from '../lib/fechas.mjs';
import { MAYORISTAS } from '../lib/mayoristas.mjs';
import { evaluar, normalizar, registrar, verificar } from '../lib/ofertas.mjs';
import { SerpApi } from '../lib/serpapi.mjs';

/** La zona que hace más tiempo no se consulta; al inicio cada origen arranca en una distinta. */
export function proximaZona(origen, rotacion) {
  const i = ORIGENES.indexOf(origen) * 2;
  const orden = [...ZONAS.slice(i), ...ZONAS.slice(0, i)];
  return orden.sort((a, b) => (rotacion[`${origen.id}:${a.id}`] ?? '').localeCompare(rotacion[`${origen.id}:${b.id}`] ?? ''))[0];
}

export async function recolectar({ clave, forzar = false, fecha = new Date(), fetchFn = fetch, log = console.log }) {
  if (!clave) throw new Error('Falta SERPAPI_KEY');
  const hoy = hoyAR(fecha), ahora = fecha.toISOString();
  const [estado, historial, archivo] = await Promise.all([leer('estado'), leer('historial'), leer('ofertas')]);
  if (estado.ultimaRecoleccion === hoy && !forzar) { log('Ya se recolectó hoy.'); return; }

  const api = new SerpApi({ clave, estado, hoy, fetchFn, guardarUso: () => guardar('estado', estado) });
  const errores = [];
  try { await api.consultarCuenta(); } catch (e) { errores.push(`Cuenta: ${e.message}`); }

  const nuevas = {};
  let exitos = 0, frenado = false;
  for (const origen of ORIGENES) {
    if (api.disponibles <= 0) { frenado = true; break; }
    const zona = proximaZona(origen, estado.rotacion);
    estado.rotacion[`${origen.id}:${zona.id}`] = ahora;
    try {
      const r = await api.buscar({
        engine: 'google_travel_explore', departure_id: origen.aeropuertos, arrival_area_id: zona.mid,
        type: '1', travel_duration: String(zona.duracion), travel_mode: '1', gl: origen.gl,
      });
      exitos++;
      const lista = (r.destinations ?? []).map((d) => normalizar(d, origen, zona, ahora, hoy)).filter(Boolean);
      log(`${origen.id} / ${zona.id}: ${lista.length} destinos`);
      for (const o of lista) if (!nuevas[o.id] || o.precio < nuevas[o.id].precio) nuevas[o.id] = { ...o, fecha: hoy };
    } catch (e) { errores.push(`${origen.nombre} (${zona.id}): ${e.message}`); }
  }
  for (const o of Object.values(nuevas)) registrar(historial, o.id, o.precio, hoy);

  // Verifica la mejor candidata de cada origen: primero ofertas marcadas, después la más barata.
  for (const origen of ORIGENES) {
    const mejor = Object.values(nuevas).filter((o) => o.origen === origen.id).map((o) => evaluar(o, historial, hoy))
      .sort((a, b) => Number(b.esOferta) - Number(a.esOferta) || (a.esOferta ? b.descuento - a.descuento : a.precio - b.precio))[0];
    if (!mejor) continue;
    if (api.disponibles <= 0) { frenado = true; break; }
    try {
      const r = await api.buscar({
        engine: 'google_flights', departure_id: origen.aeropuertos, arrival_id: mejor.destino,
        outbound_date: mejor.ida, return_date: mejor.vuelta, type: '1', sort_by: '2', gl: origen.gl,
      });
      nuevas[mejor.id] = verificar(nuevas[mejor.id], r, ahora);
    } catch (e) { errores.push(`Verificación ${mejor.id}: ${e.message}`); }
  }

  for (const m of MAYORISTAS) if (m.activo()) {
    try { for (const o of await m.buscar()) nuevas[o.id] = { ...o, fecha: hoy }; } catch (e) { errores.push(e.message); }
  }

  const todas = { ...archivo.ofertas, ...nuevas };
  archivo.ofertas = Object.fromEntries(Object.entries(todas)
    .filter(([, o]) => o.ida >= hoy && diasEntre(o.fecha, hoy) <= 30)
    .map(([id, o]) => [id, evaluar(o, historial, o.fecha)]));
  if (exitos) { archivo.actualizado = ahora; estado.ultimaRecoleccion = hoy; }

  const mes = hoy.slice(0, 7);
  if (frenado && estado.aviso?.mes !== mes) {
    estado.aviso = { mes, enviado: false, texto: `Frené las búsquedas para no pasar el límite gratuito de SerpApi: van ${api.usadas} de ${LIMITE_MENSUAL} este mes. Se reanudan solas cuando haya cupo.` };
  }
  estado.errores = errores;
  await Promise.all([guardar('historial', historial), guardar('ofertas', archivo), guardar('estado', estado)]);
  log(`Búsquedas del mes: ${api.usadas}/${LIMITE_MENSUAL}. Destinos nuevos o actualizados: ${Object.keys(nuevas).length}.`);
  errores.forEach((e) => log('AVISO ' + e));
  if (!exitos && !frenado) throw new Error('No funcionó ninguna búsqueda');
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  recolectar({ clave: process.env.SERPAPI_KEY, forzar: process.env.FORZAR === 'true' })
    .catch((e) => { console.error(e.message); process.exitCode = 1; });
}
