import { AEROLINEAS, DESCUENTO_MINIMO, ORIGENES, REGIONES } from '../lib/config.mjs';
import { leer } from '../lib/datos.mjs';
import { hoyAR } from '../lib/fechas.mjs';
import { vigente } from '../lib/ofertas.mjs';
import Buscador from './Buscador.jsx';

// Los datos llegan con cada despliegue; esto además quita solo las ofertas vencidas.
export const revalidate = 3600;

export default async function Pagina() {
  const { actualizado, ofertas } = await leer('ofertas');
  const hoy = hoyAR();
  const lista = Object.values(ofertas).filter((o) => vigente(o, hoy));
  return (
    <>
      <header className="cabecera">
        <div className="ancho">
          <h1>Ofertas de vuelos</h1>
          <p>Ida y vuelta, en dólares, desde Buenos Aires, Córdoba, Mendoza y Santiago de Chile.</p>
        </div>
      </header>
      <main className="ancho">
        <Buscador ofertas={lista} actualizado={actualizado} origenes={ORIGENES.map(({ id, nombre }) => ({ id, nombre }))} regiones={REGIONES} />
        <section className="fuentes">
          <h2>Promociones oficiales de las aerolíneas</h2>
          <p>Estas promociones no se copian acá: se ven en cada sitio.</p>
          <ul>{AEROLINEAS.map((a) => <li key={a.nombre}><a href={a.url} target="_blank" rel="noopener noreferrer">{a.nombre}</a></li>)}</ul>
        </section>
      </main>
      <footer className="ancho">
        <p><strong>El precio puede cambiar.</strong> Confirmá el valor final, el equipaje y los impuestos antes de comprar.</p>
        <p>Una oferta es un precio al menos {DESCUENTO_MINIMO * 100}% por debajo del promedio registrado para esa ruta. Datos de Google Flights a través de SerpApi.</p>
      </footer>
    </>
  );
}
