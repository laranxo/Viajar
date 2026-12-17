// Crea un código de apoyo o de Xeito Pro (js/apoyo.js) desde el ordenador. La clave privada NUNCA va al repositorio: se pasa su ruta.
// Uso: node tools/apoyo.mjs /ruta/clave-autor-PRIVADA.json "Nombre" [pro ABCD-2345 [AAAA-MM-DD]] [--anula CÓDIGO-O-ENLACE]
//   Sin más argumentos, código de apoyo (no caduca). Con «pro», el código del móvil de quien lo recibe (Ajustes › Apoya)
//   y, si se quiere, la fecha hasta la que vale. Con --anula, añade el código del móvil anterior a data/pro.json
//   (cambio de móvil): ese móvil pierde Pro la próxima vez que abra la app con conexión.
// Escribe el enlace que se manda. Lo mismo se hace en la app: Ajustes › Apoya Xeito Overland, con la clave pegada.
import {readFileSync, writeFileSync} from 'node:fs';
import {signCode, verifyCode, codeLink, codeId, readCode, cleanDevice} from '../js/apoyo.js';
import {configDraft, configText} from '../js/admin.js';

const args = process.argv.slice(2), at = args.indexOf('--anula');
const old = at >= 0 ? decodeURIComponent(args.splice(at, 2)[1] || '').replace(/^.*#apoyo=/, '') : '';
const [file, name, tier, dev, until] = args, pro = tier === 'pro', device = pro ? cleanDevice(dev) : '';
const fail = m => { console.error(m); process.exit(1); };
if (!file || !name) fail('Uso: node tools/apoyo.mjs clave.json "Nombre" [pro ABCD-2345 [AAAA-MM-DD]] [--anula código]');
if (pro && !device) fail('Pro necesita el código del móvil (8 letras y cifras, como ABCD-2345)');
if (old && !readCode(old)) fail('El código a anular no es válido');
const code = await signCode({name, perks: [pro ? 'pro' : 'apoyo'], until: pro ? until || '' : '', device}, JSON.parse(readFileSync(file, 'utf8')));
if (!await verifyCode(code)) fail('La clave no corresponde a la clave pública de js/apoyo.js');
if (old) {
  const url = new URL('../data/pro.json', import.meta.url), id = codeId(old);
  writeFileSync(url, configText(configDraft({anular: [id]}, JSON.parse(readFileSync(url, 'utf8')))));
  console.error(`Anulado en data/pro.json: ${id} (súbelo al repositorio)`);
}
console.log(codeLink(code, 'https://laranxo.github.io/Viajar/'));
