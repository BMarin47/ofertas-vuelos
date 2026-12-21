import { LIMITE_DIARIO, LIMITE_MENSUAL } from './config.mjs';

export class SinPresupuesto extends Error {}

export class SerpApi {
  /** guardarUso se llama ANTES de cada búsqueda: si algo falla, contamos de más, nunca de menos. */
  constructor({ clave, estado, hoy, guardarUso, fetchFn = fetch }) {
    Object.assign(this, { clave, estado, hoy, guardarUso, fetchFn, enCorrida: 0, restantesCuenta: Infinity });
  }
  get usadas() { return this.estado.uso[this.hoy.slice(0, 7)] ?? 0; }
  get restantesMes() { return Math.max(0, Math.min(LIMITE_MENSUAL - this.usadas, this.restantesCuenta)); }
  get disponibles() { return Math.min(LIMITE_DIARIO - this.enCorrida, this.restantesMes); }

  async #json(url) {
    let r;
    try {
      r = await this.fetchFn(url, { signal: AbortSignal.timeout(90_000) });
    } catch (e) {
      throw new Error(`SerpApi no respondió (${e.name})`); // sin la URL: contiene la clave
    }
    const j = await r.json().catch(() => ({}));
    if (j.error && /hasn't returned any results|no results/i.test(j.error)) return {};
    if (!r.ok || j.error) throw new Error(`SerpApi ${r.status}: ${String(j.error ?? 'error').replaceAll(this.clave, '***')}`);
    return j;
  }
  /** Consulta gratuita: no descuenta búsquedas. */
  async consultarCuenta() {
    const j = await this.#json(`https://serpapi.com/account.json?api_key=${encodeURIComponent(this.clave)}`);
    const n = j.total_searches_left ?? j.plan_searches_left;
    if (Number.isFinite(n)) this.restantesCuenta = n;
    return n;
  }
  async buscar(params) {
    if (this.disponibles <= 0) throw new SinPresupuesto('Límite de búsquedas alcanzado');
    this.enCorrida++;
    this.restantesCuenta--;
    this.estado.uso[this.hoy.slice(0, 7)] = this.usadas + 1;
    await this.guardarUso();
    return this.#json('https://serpapi.com/search.json?' + new URLSearchParams({ hl: 'es', currency: 'USD', ...params, api_key: this.clave }));
  }
}
