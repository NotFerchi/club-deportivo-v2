// U5-08: el generador de contraseñas y la escritura del .env de la simulación.
const fs = require('fs');
const os = require('os');
const path = require('path');
const { generarContrasena, leerArgumentos, aplicarEnv, rotarSimulacion, VARIABLES_SIM } = require('../../scripts/rotarContrasenasPrueba');

describe('generarContrasena', () => {
  it('tiene al menos 12 caracteres con minúscula, mayúscula, dígito y símbolo', () => {
    for (let i = 0; i < 200; i++) {
      const p = generarContrasena();
      expect(p.length).toBeGreaterThanOrEqual(12);
      expect(p).toMatch(/[a-z]/);
      expect(p).toMatch(/[A-Z]/);
      expect(p).toMatch(/[0-9]/);
      expect(p).toMatch(/[#$%&*+=?@-]/);
    }
  });
  it('nunca usa # ni $ ni comillas ni espacios (dotenv los interpreta)', () => {
    for (let i = 0; i < 300; i++) expect(generarContrasena()).not.toMatch(/[#$'"` ]/);
  });

  it('no repite valores y se niega a generar menos de 12', () => {
    expect(new Set(Array.from({ length: 100 }, () => generarContrasena())).size).toBe(100);
    expect(() => generarContrasena(8)).toThrow();
  });
});

describe('leerArgumentos', () => {
  it('exige elegir un destino', () => {
    expect(() => leerArgumentos([])).toThrow();
    expect(() => leerArgumentos(['--simulacion', '--produccion'])).toThrow();
  });
  it('producción exige cuentas y respaldo', () => {
    expect(() => leerArgumentos(['--produccion'])).toThrow(/cuentas/);
    expect(() => leerArgumentos(['--produccion', '--cuentas=a@x.com'])).toThrow(/respaldo/);
    expect(leerArgumentos(['--produccion', '--cuentas=A@x.com, b@x.com', '--respaldo-hecho']).cuentas).toEqual(['a@x.com', 'b@x.com']);
  });
});

describe('aplicarEnv y rotarSimulacion', () => {
  it('reemplaza claves existentes y agrega las que faltan', () => {
    const t = aplicarEnv('A=1\nSIM_PASS_ADMIN=\nB=2\n', { SIM_PASS_ADMIN: 'x', SIM_PASS_SOCIO: 'y' });
    expect(t).toBe('A=1\nSIM_PASS_ADMIN=x\nB=2\nSIM_PASS_SOCIO=y\n');
  });
  it('genera las 6 variables, conserva las que ya tienen valor y no las imprime en el resultado', () => {
    const ruta = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'rot-')), '.env.simulacion');
    fs.writeFileSync(ruta, 'SIMULACION_DATABASE_URL=algo\nSIM_PASS_ADMIN=ya-existe\n');
    const r = rotarSimulacion({ forzar: false, ruta });
    expect(r.conservadas).toEqual(['SIM_PASS_ADMIN']);
    expect(r.generadas).toHaveLength(VARIABLES_SIM.length - 1);
    expect(JSON.stringify(r)).not.toMatch(/ya-existe/);
    const texto = fs.readFileSync(ruta, 'utf8');
    expect(texto).toMatch(/SIM_PASS_ADMIN=ya-existe/);
    for (const v of VARIABLES_SIM.filter((x) => x !== 'SIM_PASS_ADMIN')) expect(texto).toMatch(new RegExp(`${v}=.{12,}`));
    expect(texto).toMatch(/SIMULACION_DATABASE_URL=algo/);
  });
});
