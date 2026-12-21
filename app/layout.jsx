import './estilos.css';
export const metadata = {
  title: 'Ofertas de vuelos desde Argentina y Chile',
  description: 'Vuelos de ida y vuelta baratos desde Buenos Aires, Córdoba, Mendoza y Santiago de Chile.',
  robots: { index: false, follow: false },
};
export const viewport = { width: 'device-width', initialScale: 1, themeColor: '#0d4f8b' };
export default function Layout({ children }) {
  return <html lang="es-AR"><body>{children}</body></html>;
}
