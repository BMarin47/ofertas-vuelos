'use client';
import { useEffect, useMemo, useState } from 'react';
import { corta, hoyAR } from '../lib/fechas.mjs';
import { textoEscalas } from '../lib/plantilla.mjs';

const VACIO = { origen: '', region: '', precio: '', mes: '', solo: false };
const momento = (iso) => new Intl.DateTimeFormat('es-AR', { timeZone: 'America/Argentina/Buenos_Aires', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(iso));
const nombreMes = (m) => new Intl.DateTimeFormat('es-AR', { timeZone: 'UTC', month: 'long', year: 'numeric' }).format(new Date(m + '-01T00:00:00Z'));

function Vuelo({ o, origen }) {
  return (
    <li className={o.esOferta ? 'vuelo oferta' : 'vuelo'}>
      <div className="ruta">
        <h3>{o.ciudad} <span className="codigo">{o.destino}</span></h3>
        <p>Desde {origen}{o.salida && o.salida !== o.origen ? ` (${o.salida})` : ''}{o.pais ? ` · ${o.pais}` : ''}</p>
      </div>
      <div className="detalle">
        <p>{corta(o.ida)} al {corta(o.vuelta)}</p>
        <p>{o.aerolinea || 'Aerolínea a confirmar'} · {textoEscalas(o.escalas)}</p>
        <p className="dato">{o.verificado ? 'Verificado' : 'Visto'} el {momento(o.actualizado)}</p>
      </div>
      <div className="compra">
        <p className="precio"><small>USD</small> {o.precio.toLocaleString('es-AR')}</p>
        {o.esOferta && <p className="baja">{Math.round(o.descuento * 100)}% menos que su promedio de USD {o.promedio.toLocaleString('es-AR')}</p>}
        <a href={o.link} target="_blank" rel="noopener noreferrer" aria-label={`Ver vuelo a ${o.ciudad} desde ${origen}`}>Ver vuelo</a>
      </div>
    </li>
  );
}

export default function Buscador({ ofertas: todas, actualizado, origenes, regiones }) {
  const [f, setF] = useState(VACIO);
  // La página se genera una vez por día: en el navegador se ocultan los vuelos que ya salieron.
  const [hoy, setHoy] = useState('');
  useEffect(() => setHoy(hoyAR()), []);
  const ofertas = useMemo(() => todas.filter((o) => o.ida >= hoy), [todas, hoy]);
  const poner = (k) => (e) => setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });
  const meses = useMemo(() => [...new Set(ofertas.map((o) => o.ida.slice(0, 7)))].sort(), [ofertas]);
  const hayOfertas = ofertas.some((o) => o.esOferta);
  const lista = ofertas.filter((o) => (!f.origen || o.origen === f.origen) && (!f.region || o.region === f.region)
    && (!f.precio || o.precio <= Number(f.precio)) && (!f.mes || o.ida.startsWith(f.mes)) && (!f.solo || o.esOferta))
    .sort((a, b) => Number(b.esOferta) - Number(a.esOferta) || a.precio - b.precio);
  const nombre = Object.fromEntries(origenes.map((o) => [o.id, o.nombre]));

  if (!ofertas.length) return <p className="vacio">Todavía no hay precios cargados. Aparecen después de la próxima búsqueda diaria.</p>;
  return (
    <>
      <form className="filtros" onSubmit={(e) => e.preventDefault()}>
        <label>Origen<select value={f.origen} onChange={poner('origen')}><option value="">Todos</option>{origenes.map((o) => <option key={o.id} value={o.id}>{o.nombre}</option>)}</select></label>
        <label>Región<select value={f.region} onChange={poner('region')}><option value="">Todas</option>{regiones.map((r) => <option key={r}>{r}</option>)}</select></label>
        <label>Precio máximo (USD)<input type="number" inputMode="numeric" min="0" step="50" placeholder="Sin límite" value={f.precio} onChange={poner('precio')} /></label>
        <label>Mes de salida<select value={f.mes} onChange={poner('mes')}><option value="">Cualquiera</option>{meses.map((m) => <option key={m} value={m}>{nombreMes(m)}</option>)}</select></label>
        {hayOfertas && <label className="casilla"><input type="checkbox" checked={f.solo} onChange={poner('solo')} /> Solo ofertas</label>}
      </form>
      <div className="resumen">
        <p aria-live="polite"><strong>{lista.length}</strong> {lista.length === 1 ? 'vuelo' : 'vuelos'}</p>
        {actualizado && <p>Última búsqueda: {momento(actualizado)} (hora de Argentina)</p>}
      </div>
      {!hayOfertas && <p className="nota">Todavía no hay ofertas confirmadas: hacen falta al menos 3 días de precios por ruta para calcular un promedio. Mientras tanto, estos son los precios más bajos encontrados.</p>}
      {lista.length ? <ul className="lista">{lista.map((o) => <Vuelo key={o.id} o={o} origen={nombre[o.origen]} />)}</ul>
        : <div className="vacio"><p>Ningún vuelo coincide con esos filtros.</p><button type="button" onClick={() => setF(VACIO)}>Quitar filtros</button></div>}
    </>
  );
}
