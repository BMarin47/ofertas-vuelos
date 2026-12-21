import { AEROLINEAS, LIMITE_MENSUAL } from './config.mjs';
import { corta } from './fechas.mjs';

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
export const textoEscalas = (n) => (n === null || n === undefined ? 'escalas sin dato' : n === 0 ? 'directo' : n === 1 ? '1 escala' : `${n} escalas`);
const AVISO = 'Los precios pueden cambiar o agotarse en cualquier momento. Confirmá el valor final antes de comprar.';

export function armarCorreo({ grupos, hoy, usadas, aviso, errores = [], sitio, prueba = false }) {
  const n = grupos.reduce((s, g) => s + g.items.length, 0);
  const reales = grupos.flatMap((g) => g.items).filter((o) => o.esOferta).length;
  const titulo = n === 0 ? 'Vuelos: hoy no hay ofertas nuevas'
    : reales ? `Vuelos: ${reales} ${reales === 1 ? 'oferta' : 'ofertas'} para hoy` : `Vuelos: ${n} precios más bajos por región`;
  const asunto = `${prueba ? '[Prueba] ' : ''}${titulo} (${corta(hoy)})`;
  const html = [], texto = [];
  if (aviso) { html.push(`<p style="background:#fff3cd;padding:12px;border-radius:6px"><b>Límite de búsquedas:</b> ${esc(aviso)}</p>`); texto.push('LÍMITE DE BÚSQUEDAS: ' + aviso); }
  if (!n) { html.push('<p>No apareció nada nuevo ni más barato que lo que ya te mandé.</p>'); texto.push('No apareció nada nuevo ni más barato que lo que ya te mandé.'); }
  let origen = null;
  for (const g of grupos) {
    if (g.origen.id !== origen) {
      origen = g.origen.id;
      html.push(`<h2 style="margin:28px 0 4px;font-size:20px">Desde ${esc(g.origen.nombre)}</h2>`);
      texto.push(`\n== Desde ${g.origen.nombre} ==`);
    }
    html.push(`<h3 style="margin:14px 0 4px;font-size:15px;color:#52606d">${esc(g.region)}</h3>`);
    texto.push(`\n${g.region}`);
    for (const o of g.items) {
      const etiqueta = o.esOferta ? `${Math.round(o.descuento * 100)}% menos que el promedio (USD ${o.promedio})` : 'Lo más barato por ahora (todavía sin historial)';
      const detalle = `${corta(o.ida)} al ${corta(o.vuelta)} · ${o.aerolinea || 'aerolínea a confirmar'} · ${textoEscalas(o.escalas)}`;
      html.push(`<div style="border-top:1px solid #d9e2ec;padding:10px 0"><b>${esc(o.ciudad)} (${esc(o.destino)}): USD ${o.precio}</b> ida y vuelta<br>${esc(detalle)}<br><span style="color:${o.esOferta ? '#0b6b3a' : '#52606d'}">${esc(etiqueta)}</span><br><a href="${esc(o.link)}">Ver y comprar</a></div>`);
      texto.push(`- ${o.ciudad} (${o.destino}): USD ${o.precio} ida y vuelta\n  ${detalle}\n  ${etiqueta}\n  ${o.link}`);
    }
  }
  if (errores.length) { html.push(`<p>Algunas búsquedas de hoy fallaron:<br>${errores.map(esc).join('<br>')}</p>`); texto.push('\nBúsquedas que fallaron hoy:\n' + errores.join('\n')); }
  html.push(`<p style="margin-top:24px"><b>${AVISO}</b></p>`);
  html.push(`<p style="font-size:13px;color:#52606d">Ofertas oficiales: ${AEROLINEAS.map((a) => `<a href="${esc(a.url)}">${esc(a.nombre)}</a>`).join(' · ')}<br>${sitio ? `<a href="${esc(sitio)}">Ver todo en la web</a> · ` : ''}Búsquedas del mes: ${usadas} de ${LIMITE_MENSUAL}</p>`);
  texto.push(`\n${AVISO}\n${sitio ? sitio + '\n' : ''}Búsquedas del mes: ${usadas} de ${LIMITE_MENSUAL}`);
  return {
    asunto, texto: texto.join('\n'),
    html: `<!doctype html><html lang="es"><body style="margin:0;padding:16px;font:15px/1.5 Arial,sans-serif;color:#102a43"><div style="max-width:620px;margin:auto"><h1 style="font-size:22px">${esc(titulo)}</h1>${html.join('')}</div></body></html>`,
  };
}
