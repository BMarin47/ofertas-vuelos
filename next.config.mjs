export default {
  poweredByHeader: false,
  turbopack: { root: import.meta.dirname },
  // La página se regenera cada hora en Vercel y necesita los JSON junto a la función.
  outputFileTracingIncludes: { '/': ['./data/**/*.json'] },
};
