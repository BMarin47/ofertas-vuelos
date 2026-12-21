import { DESCUENTO_MINIMO, DIAS_CORREO, DIAS_HISTORIAL, DIAS_VIGENCIA, MIN_OBSERVACIONES, ORIGENES, REGIONES } from './config.mjs';
import { diasEntre, esFecha, sumarDias } from './fechas.mjs';

const limpio = (s) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
const NORTE = new Set(['united states', 'estados unidos', 'canada', 'ee. uu.', 'usa']);
const SUR = new Set(['argentina', 'chile', 'uruguay', 'paraguay', 'bolivia', 'brazil', 'brasil', 'peru', 'ecuador', 'colombia', 'venezuela', 'guyana', 'suriname', 'surinam']);

/** Las zonas de Google en América se superponen (México y Caribe están en Norteamérica). */
export function regionDe(pais, zona) {
  const p = limpio(pais);
  if (NORTE.has(p)) return 'Estados Unidos y Canadá';
  if (SUR.has(p)) return 'Sudamérica';
  if (zona.id === 'norteamerica' && p) return 'Centroamérica y Caribe';
  return zona.region;
}

export function linkGoogle(o) {
  const q = `Flights to ${o.destino} from ${o.salida || o.origen} on ${o.ida} through ${o.vuelta}`;
  return 'https://www.google.com/travel/flights?' + new URLSearchParams({ q, curr: 'USD', hl: 'es' });
}
export function linkSeguro(u) {
  try {
    const x = new URL(u);
    return x.protocol === 'https:' && /(^|\.)google\.com$/.test(x.hostname) ? x.href : null;
  } catch { return null; }
}

/** Convierte un destino de Travel Explore; null si le falta algo esencial. */
export function normalizar(d, origen, zona, ahora, hoy) {
  const destino = d?.destination_airport?.code;
  const precio = Number(d?.flight_price);
  if (!/^[A-Z]{3}$/.test(destino ?? '') || !(precio > 0) || !esFecha(d.start_date) || d.start_date < hoy) return null;
  if (destino === origen.id || origen.aeropuertos.split(',').includes(destino)) return null;
  const vuelta = esFecha(d.end_date) ? d.end_date : sumarDias(d.start_date, zona.duracion === 3 ? 14 : 7);
  const o = {
    id: `${origen.id}-${destino}`, origen: origen.id, destino, salida: null,
    ciudad: d.name || destino, pais: d.country || '', region: regionDe(d.country, zona),
    precio, ida: d.start_date, vuelta, aerolinea: d.airline || null,
    escalas: Number.isInteger(d.number_of_stops) ? d.number_of_stops : null,
    verificado: null, nivel: null, actualizado: ahora,
  };
  return { ...o, link: linkGoogle(o) };
}

/** Aplica el resultado de Google Flights. Si no trae precios, deja la oferta sin verificar. */
export function verificar(o, r, ahora) {
  const v = [...(r.best_flights ?? []), ...(r.other_flights ?? [])]
    .filter((f) => Number(f.price) > 0 && f.flights?.length).sort((a, b) => a.price - b.price)[0];
  if (!v) return o;
  const n = {
    ...o, precio: Number(v.price), salida: v.flights[0].departure_airport?.id ?? null,
    aerolinea: [...new Set(v.flights.map((f) => f.airline).filter(Boolean))].join(' + ') || o.aerolinea,
    escalas: v.flights.length - 1, verificado: ahora, nivel: r.price_insights?.price_level ?? null, actualizado: ahora,
  };
  return { ...n, link: linkSeguro(r.search_metadata?.google_flights_url) ?? linkGoogle(n) };
}

export function registrar(historial, id, precio, hoy) {
  const previas = (historial[id] ?? []).filter(([f]) => f !== hoy && diasEntre(f, hoy) <= DIAS_HISTORIAL);
  const deHoy = (historial[id] ?? []).find(([f]) => f === hoy);
  historial[id] = [...previas, [hoy, deHoy ? Math.min(deHoy[1], precio) : precio]];
}

/** Compara contra los días ANTERIORES al dato, para no diluir el promedio con el propio precio. */
export function evaluar(o, historial, fecha) {
  const previas = (historial[o.id] ?? []).filter(([f]) => f < fecha);
  if (previas.length < MIN_OBSERVACIONES) return { ...o, promedio: null, descuento: null, esOferta: false };
  const media = previas.reduce((s, [, p]) => s + p, 0) / previas.length;
  const descuento = 1 - o.precio / media;
  // 1e-9: evita perder un 20% exacto por redondeo binario.
  return { ...o, promedio: Math.round(media), descuento, esOferta: descuento >= DESCUENTO_MINIMO - 1e-9 };
}

export const vigente = (o, hoy, maxDias = DIAS_VIGENCIA) => o.ida >= hoy && diasEntre(o.fecha, hoy) <= maxDias;

const orden = (a, b) => Number(b.esOferta) - Number(a.esOferta) || a.precio - b.precio;

/** Ofertas reales y, en los grupos sin historial suficiente, lo más barato. Omite lo ya enviado salvo que baje. */
export function elegirParaCorreo(ofertas, enviados, hoy, porGrupo = 3) {
  const grupos = [];
  for (const origen of ORIGENES) for (const region of REGIONES) {
    const todas = ofertas.filter((o) => o.origen === origen.id && o.region === region && vigente(o, hoy, DIAS_CORREO)).sort(orden);
    const reales = todas.filter((o) => o.esOferta);
    const base = reales.length ? reales : todas.filter((o) => o.promedio === null).slice(0, porGrupo);
    const items = base.filter((o) => !(enviados[o.id] && o.precio >= enviados[o.id].precio)).slice(0, porGrupo);
    if (items.length) grupos.push({ origen, region, items });
  }
  return grupos;
}
