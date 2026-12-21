import { pathToFileURL } from 'node:url';
import nodemailer from 'nodemailer';
import { guardar, leer } from '../lib/datos.mjs';
import { diasEntre, hoyAR } from '../lib/fechas.mjs';
import { elegirParaCorreo } from '../lib/ofertas.mjs';
import { armarCorreo } from '../lib/plantilla.mjs';

export async function enviarCorreo({ env = process.env, fecha = new Date(), transporte, log = console.log }) {
  const forzar = env.FORZAR === 'true', hoy = hoyAR(fecha);
  const [estado, archivo] = await Promise.all([leer('estado'), leer('ofertas')]);
  if (estado.ultimoCorreo === hoy && !forzar) { log('El correo de hoy ya salió.'); return; }
  for (const v of ['GMAIL_USER', 'GMAIL_APP_PASSWORD', 'MAIL_TO']) if (!env[v]) throw new Error(`Falta ${v}`);

  // Pasados 60 días una ruta puede volver a avisarse aunque no haya bajado más.
  for (const [id, e] of Object.entries(estado.enviados)) if (diasEntre(e.fecha, hoy) > 60) delete estado.enviados[id];
  const grupos = elegirParaCorreo(Object.values(archivo.ofertas), estado.enviados, hoy);
  const aviso = estado.aviso && !estado.aviso.enviado ? estado.aviso.texto : null;
  const errores = estado.ultimaRecoleccion === hoy ? estado.errores : [...estado.errores, 'Hoy no se pudieron actualizar los precios.'];
  const c = armarCorreo({ grupos, hoy, usadas: estado.uso[hoy.slice(0, 7)] ?? 0, aviso, errores, sitio: env.SITE_URL, prueba: forzar });

  const t = transporte ?? nodemailer.createTransport({
    host: 'smtp.gmail.com', port: 465, secure: true,
    auth: { user: env.GMAIL_USER, pass: env.GMAIL_APP_PASSWORD.replace(/\s/g, '') },
  });
  await t.sendMail({ from: `"Ofertas de vuelos" <${env.GMAIL_USER}>`, to: env.MAIL_TO, subject: c.asunto, text: c.texto, html: c.html });

  // Solo se marca como enviado si Gmail aceptó el mensaje.
  for (const o of grupos.flatMap((g) => g.items)) estado.enviados[o.id] = { precio: o.precio, fecha: hoy };
  if (aviso) estado.aviso.enviado = true;
  // Una prueba manual no reemplaza al resumen de las 9.
  if (!forzar) estado.ultimoCorreo = hoy;
  await guardar('estado', estado);
  log(`Correo enviado con ${grupos.reduce((s, g) => s + g.items.length, 0)} vuelos.`);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  enviarCorreo({}).catch((e) => { console.error(`No se pudo enviar el correo: ${e.code ?? ''} ${e.message}`); process.exitCode = 1; });
}
