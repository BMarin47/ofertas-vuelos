export const LIMITE_MENSUAL = 250;
// 8 x 31 = 248: nunca supera 250 en ninguna ventana de 31 días.
export const LIMITE_DIARIO = 8;
export const DESCUENTO_MINIMO = 0.2;
export const MIN_OBSERVACIONES = 3; // días previos con precio para hablar de "promedio"
export const DIAS_HISTORIAL = 180;
export const DIAS_VIGENCIA = 10; // cada par origen-zona se revisita cada ~8 días
export const DIAS_CORREO = 3; // el correo solo usa precios vistos hace poco

export const ORIGENES = [
  { id: 'BUE', nombre: 'Buenos Aires', aeropuertos: 'EZE,AEP', gl: 'ar' },
  { id: 'COR', nombre: 'Córdoba', aeropuertos: 'COR', gl: 'ar' },
  { id: 'MDZ', nombre: 'Mendoza', aeropuertos: 'MDZ', gl: 'ar' },
  { id: 'SCL', nombre: 'Santiago de Chile', aeropuertos: 'SCL', gl: 'cl' },
];

export const REGIONES = [
  'Sudamérica', 'Centroamérica y Caribe', 'Estados Unidos y Canadá',
  'Europa', 'Asia', 'África', 'Oceanía',
];

// Identificadores de Google (propiedad P646 de Wikidata).
// duracion: 2 = una semana, 3 = dos semanas.
export const ZONAS = [
  { id: 'sudamerica', mid: '/m/06n3y', region: 'Sudamérica', duracion: 2 },
  { id: 'norteamerica', mid: '/m/059g4', region: 'Estados Unidos y Canadá', duracion: 2 },
  { id: 'europa', mid: '/m/02j9z', region: 'Europa', duracion: 3 },
  { id: 'caribe', mid: '/m/0261m', region: 'Centroamérica y Caribe', duracion: 2 },
  { id: 'asia', mid: '/m/0j0k', region: 'Asia', duracion: 3 },
  { id: 'centroamerica', mid: '/m/01tzh', region: 'Centroamérica y Caribe', duracion: 2 },
  { id: 'africa', mid: '/m/0dg3n1', region: 'África', duracion: 3 },
  { id: 'oceania', mid: '/m/05nrg', region: 'Oceanía', duracion: 3 },
];

export const AEROLINEAS = [
  { nombre: 'Aerolíneas Argentinas', url: 'https://www.aerolineas.com.ar/' },
  { nombre: 'LATAM', url: 'https://www.latamairlines.com/ar/es/ofertas' },
  { nombre: 'JetSmart', url: 'https://jetsmart.com/ar/es/' },
  { nombre: 'Flybondi', url: 'https://flybondi.com/ar' },
  { nombre: 'Sky', url: 'https://www.skyairline.com/es/argentina' },
];
