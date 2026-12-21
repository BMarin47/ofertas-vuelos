import { readFile, writeFile, rename, mkdir } from 'node:fs/promises';
import path from 'node:path';

const dir = () => process.env.DATA_DIR || path.join(process.cwd(), 'data');
const VACIO = {
  ofertas: () => ({ actualizado: null, ofertas: {} }),
  historial: () => ({}),
  estado: () => ({ uso: {}, rotacion: {}, enviados: {}, aviso: null, errores: [], ultimaRecoleccion: null, ultimoCorreo: null }),
};
export async function leer(nombre) {
  try {
    return { ...VACIO[nombre](), ...JSON.parse(await readFile(path.join(dir(), nombre + '.json'), 'utf8')) };
  } catch (e) {
    if (e.code === 'ENOENT') return VACIO[nombre]();
    throw e; // un JSON dañado no debe reiniciar el contador en silencio
  }
}
export async function guardar(nombre, valor) {
  await mkdir(dir(), { recursive: true });
  const f = path.join(dir(), nombre + '.json');
  await writeFile(f + '.tmp', JSON.stringify(valor, null, 1) + '\n');
  await rename(f + '.tmp', f);
}
