// Crea un código de apoyo (js/apoyo.js) desde el ordenador. La clave privada NUNCA va al repositorio: se pasa su ruta.
// Uso: node tools/apoyo.mjs /ruta/clave-autor-PRIVADA.json "Nombre" [pro AAAA-MM-DD]
//   Sin más argumentos, código de apoyo (no caduca). Con «pro» y fecha, código de pago que vale hasta ese día.
// Escribe el enlace que se manda a quien apoya. Lo mismo se hace en la app: Ajustes › Apoya Xeito Overland, con la clave pegada.
import {readFileSync} from 'node:fs';
import {signCode, verifyCode, codeLink} from '../js/apoyo.js';

const [file, name, tier, until] = process.argv.slice(2);
if (!file || !name) { console.error('Uso: node tools/apoyo.mjs clave.json "Nombre" [pro AAAA-MM-DD]'); process.exit(1); }
const code = await signCode({name, perks: [tier === 'pro' ? 'pro' : 'apoyo'], until: tier === 'pro' ? until : ''}, JSON.parse(readFileSync(file, 'utf8')));
if (!await verifyCode(code)) { console.error('La clave no corresponde a la clave pública de js/apoyo.js'); process.exit(1); }
console.log(codeLink(code, 'https://laranxo.github.io/Viajar/'));
