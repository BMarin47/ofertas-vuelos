// GitHub Pages sirve archivos estáticos desde /<repositorio>/.
const base = process.env.BASE_PATH || '';
export default {
  output: 'export',
  basePath: base,
  trailingSlash: true,
  poweredByHeader: false,
  turbopack: { root: import.meta.dirname },
};
