# Ofertas de vuelos

Busca vuelos baratos de ida y vuelta desde Buenos Aires, Córdoba, Mendoza y Santiago, los muestra en una web y manda un resumen a las 9:00 (Argentina).

- **Búsqueda:** `scripts/recolectar.mjs` hace 4 consultas a Travel Explore y hasta 4 a Google Flights por día. Cada origen recorre todas las zonas en 8 días.
- **Límite:** 8 por día y 250 por mes, contadas antes de cada consulta. También se respeta el saldo de la cuenta. Si frena, avisa por correo.
- **Oferta:** 20% o más por debajo del promedio de los días anteriores de esa ruta (mínimo 3 días con datos).
- **Correo:** `scripts/correo.mjs`. No repite una ruta salvo que baje de precio o pasen 60 días.
- **Datos:** `data/*.json`, actualizados por GitHub Actions. La web se publica en GitHub Pages después de cada búsqueda y de cada cambio en `main`.

## Claves
GitHub → Settings → Secrets and variables → Actions: `SERPAPI_KEY`, `GMAIL_USER`, `GMAIL_APP_PASSWORD`, `MAIL_TO`. Variable opcional: `SITE_URL`.

## Fuentes
- **Aerolíneas:** solo se enlazan. No se encontró permiso claro para extraer sus ofertas, y algunas bloquean el acceso automático.
- **Ola y HotelDO:** conector desactivado en `lib/mayoristas.mjs`. Requiere credenciales y documentación de agencia.

## Uso local
`npm install`, `npm test`, `npm run dev`. Ejecución manual: Actions → Ofertas diarias → Run workflow.
