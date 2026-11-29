// Contraseñas de las cuentas de prueba (U5-08). NUNCA imprime ni sube contraseñas: las escribe solo en
// archivos locales que git ignora (.env.simulacion y .env.credenciales, por la regla ".env.*" de .gitignore).
//
//   node scripts/rotarContrasenasPrueba.js --simulacion
//       Genera las SIM_PASS_* que falten (o todas con --forzar) y las guarda en backend/.env.simulacion.
//       No toca ninguna base. Después corre la semilla (scripts/semillaSimulacion.js), que aplica el hash.
//
//   node scripts/rotarContrasenasPrueba.js --produccion --cuentas=correo1,correo2 --respaldo-hecho [--ensayo]
//       Cambia la contraseña de ESAS cuentas (usuarios.username) en la base de DATABASE_URL (backend/.env)
//       con hash bcrypt y deja las nuevas en backend/.env.credenciales. Exige --respaldo-hecho (pg_dump
//       antes, regla del proyecto). Con --ensayo hace todo y revierte (ROLLBACK). Una cuenta que no existe
//       cancela todo. No acepta "todas las cuentas": hay que nombrarlas una por una.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const BACKEND = path.join(__dirname, '..');
const MINUSCULAS = 'abcdefghijkmnpqrstuvwxyz'; // sin l, o (se confunden con 1, 0)
const MAYUSCULAS = 'ABCDEFGHJKLMNPQRSTUVWXYZ'; // sin I, O
const DIGITOS = '23456789';
const SIMBOLOS = '%&*+-=?@'; // sin # ni $: dotenv corta el valor en # y $ se puede expandir
const TODO = MINUSCULAS + MAYUSCULAS + DIGITOS + SIMBOLOS;
const VARIABLES_SIM = ['SIM_PASS_ADMIN', 'SIM_PASS_GERENTE', 'SIM_PASS_COORDINADOR', 'SIM_PASS_RECEPCION', 'SIM_PASS_INSTRUCTOR', 'SIM_PASS_SOCIO'];

const elegir = (alfabeto) => alfabeto[crypto.randomInt(alfabeto.length)];

/** Contraseña aleatoria (CSPRNG) de `largo` >= 12 caracteres con minúscula, mayúscula, dígito y símbolo. */
function generarContrasena(largo = 16) {
  if (!Number.isInteger(largo) || largo < 12) throw new Error('La contraseña debe tener al menos 12 caracteres');
  const caracteres = [elegir(MINUSCULAS), elegir(MAYUSCULAS), elegir(DIGITOS), elegir(SIMBOLOS)];
  while (caracteres.length < largo) caracteres.push(elegir(TODO));
  for (let i = caracteres.length - 1; i > 0; i--) { // Fisher-Yates con CSPRNG
    const j = crypto.randomInt(i + 1);
    [caracteres[i], caracteres[j]] = [caracteres[j], caracteres[i]];
  }
  return caracteres.join('');
}

function leerArgumentos(argv) {
  const args = { simulacion: false, produccion: false, forzar: false, ensayo: false, respaldoHecho: false, cuentas: [] };
  for (const a of argv) {
    if (a === '--simulacion') args.simulacion = true;
    else if (a === '--produccion') args.produccion = true;
    else if (a === '--forzar') args.forzar = true;
    else if (a === '--ensayo') args.ensayo = true;
    else if (a === '--respaldo-hecho') args.respaldoHecho = true;
    else if (a.startsWith('--cuentas=')) args.cuentas = a.slice(10).split(',').map((c) => c.trim().toLowerCase()).filter(Boolean);
    else throw new Error(`Argumento desconocido: ${a}`);
  }
  if (args.simulacion === args.produccion) throw new Error('Indica exactamente uno: --simulacion o --produccion');
  if (args.produccion) {
    if (!args.cuentas.length) throw new Error('--produccion exige --cuentas=correo1,correo2 (una por una, nunca todas)');
    if (!args.respaldoHecho) throw new Error('--produccion exige --respaldo-hecho: haz el pg_dump antes de cambiar contraseñas');
  }
  return args;
}

/** Devuelve el texto de un .env con `valores` aplicados (las claves que ya existen se reemplazan). */
function aplicarEnv(texto, valores) {
  const lineas = texto.length ? texto.split(/\r?\n/) : [];
  const pendientes = { ...valores };
  const salida = lineas.map((linea) => {
    const m = linea.match(/^([A-Z0-9_]+)=/);
    if (m && Object.prototype.hasOwnProperty.call(pendientes, m[1])) {
      const nueva = `${m[1]}=${pendientes[m[1]]}`;
      delete pendientes[m[1]];
      return nueva;
    }
    return linea;
  });
  while (salida.length && salida[salida.length - 1] === '') salida.pop();
  for (const [k, v] of Object.entries(pendientes)) salida.push(`${k}=${v}`);
  return salida.join('\n').replace(/\n*$/, '\n');
}

function escribirPrivado(ruta, texto) {
  fs.writeFileSync(ruta, texto, { mode: 0o600 });
  try { fs.chmodSync(ruta, 0o600); } catch { /* Windows: no aplica */ }
}

function rotarSimulacion({ forzar, ruta = path.join(BACKEND, '.env.simulacion') }) {
  const dotenv = require('dotenv');
  const actual = fs.existsSync(ruta) ? fs.readFileSync(ruta, 'utf8') : '';
  const existentes = dotenv.parse(actual);
  const nuevas = {};
  for (const variable of VARIABLES_SIM) {
    if (forzar || !existentes[variable]) nuevas[variable] = generarContrasena();
  }
  if (Object.keys(nuevas).length) escribirPrivado(ruta, aplicarEnv(actual, nuevas));
  return { generadas: Object.keys(nuevas), conservadas: VARIABLES_SIM.filter((v) => !nuevas[v]) };
}

async function rotarProduccion({ cuentas, ensayo, ruta = path.join(BACKEND, '.env.credenciales') }) {
  const dotenv = require('dotenv');
  const bcrypt = require('bcryptjs');
  const { Client } = require('pg');
  const envPrincipal = path.join(BACKEND, '.env');
  const url = (fs.existsSync(envPrincipal) ? dotenv.parse(fs.readFileSync(envPrincipal)) : {}).DATABASE_URL || process.env.DATABASE_URL;
  if (!url) throw new Error('No hay DATABASE_URL en backend/.env');
  const client = new Client({ connectionString: url, ssl: { rejectUnauthorized: false } });
  await client.connect();
  const nuevas = {};
  try {
    await client.query('BEGIN');
    for (const cuenta of cuentas) {
      const { rows } = await client.query('SELECT usuario_id FROM usuarios WHERE LOWER(username) = $1', [cuenta]);
      if (rows.length !== 1) throw new Error(`La cuenta "${cuenta}" no existe o no es única; no se cambió nada`);
      const contrasena = generarContrasena();
      const hash = await bcrypt.hash(contrasena, 10);
      await client.query('UPDATE usuarios SET password_hash = $1 WHERE usuario_id = $2', [hash, rows[0].usuario_id]);
      nuevas[cuenta] = contrasena;
    }
    await client.query(ensayo ? 'ROLLBACK' : 'COMMIT');
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    throw error;
  } finally {
    await client.end();
  }
  if (!ensayo) {
    const cuerpo = Object.entries(nuevas).map(([c, p]) => `${c}\t${p}`).join('\n') + '\n';
    escribirPrivado(ruta, `# Contraseñas nuevas (U5-08). Compartir solo por canal privado y borrar este archivo después.\n${cuerpo}`);
  }
  return { cambiadas: Object.keys(nuevas), ensayo };
}

async function main() {
  const args = leerArgumentos(process.argv.slice(2));
  if (args.simulacion) {
    const r = rotarSimulacion(args);
    console.log(`Contraseñas generadas: ${r.generadas.length ? r.generadas.join(', ') : 'ninguna'}`);
    if (r.conservadas.length) console.log(`Ya tenían valor (se conservan; usa --forzar para cambiarlas): ${r.conservadas.join(', ')}`);
    if (r.generadas.length) {
      console.log('Guardadas en backend/.env.simulacion (ignorado por git). Los valores no se muestran.');
      console.log('Siguiente paso: correr scripts/semillaSimulacion.js para que las cuentas usen las nuevas.');
    }
  } else {
    const r = await rotarProduccion(args);
    console.log(`${r.ensayo ? 'ENSAYO (se revirtió). ' : ''}Cuentas cambiadas: ${r.cambiadas.join(', ')}`);
    if (!r.ensayo) console.log('Contraseñas nuevas en backend/.env.credenciales (ignorado por git). Los valores no se muestran.');
  }
}

if (require.main === module) {
  main().catch((error) => { console.error(`Error: ${error.message}`); process.exit(1); });
}

module.exports = { generarContrasena, leerArgumentos, aplicarEnv, rotarSimulacion, VARIABLES_SIM };
