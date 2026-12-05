'use strict';

jest.mock('../config/database');
jest.mock('../helpers/qrSecurity.helper');

const pool = require('../config/database');
const { validarQrFirmado } = require('../helpers/qrSecurity.helper');
const asistenciaQrController = require('../controllers/asistenciaQrController');

// ── helpers ──────────────────────────────────────────────────────────────────

const mockRes = () => {
  const res = {};
  res.status = jest.fn().mockReturnValue(res);
  res.json = jest.fn().mockReturnValue(res);
  return res;
};

const mockReq = (sesionId, body = {}) => ({
  params: { sesion_id: String(sesionId) },
  body
});

/**
 * Devuelve un client mock cuyo método query retorna sucesivamente los valores
 * provistos en `queryResults`. Cada llamada a query consume el primer elemento.
 */
const makeMockClient = (...queryResults) => {
  const query = jest.fn();
  queryResults.forEach((result) => query.mockResolvedValueOnce(result));
  return {
    query,
    release: jest.fn()
  };
};

/**
 * Las validaciones de entrada viven en la ruta (middleware): ejecuta la cadena de
 * POST /:sesion_id/asistencia-qr sin verifyToken/checkRole, y después el controlador.
 */
const rutaChain = require('../routes/sesiones.routes')
  .stack.find((layer) => layer.route?.path === '/:sesion_id/asistencia-qr' && layer.route.methods.post)
  .route.stack.slice(2)
  .map((layer) => layer.handle);

async function runRuta(req, res) {
  for (const handler of rutaChain) {
    let siguiente = false;
    await handler(req, res, () => {
      siguiente = true;
    });
    if (!siguiente) return;
  }
}

// ── suite ─────────────────────────────────────────────────────────────────────

describe('POST /api/sesiones/:sesion_id/asistencia-qr', () => {
  // ── 1. QR inválido → 401 ────────────────────────────────────────────────────
  describe('QR inválido', () => {
    it('responde 401 cuando el HMAC es inválido', async () => {
      const hmacError = new Error('QR inválido o manipulado');
      hmacError.statusCode = 401;
      validarQrFirmado.mockImplementation(() => {
        throw hmacError;
      });

      const req = mockReq(1, { codigo_qr: '{"type":"socio","socio_id":1,"hash":"badhash"}' });
      const res = mockRes();

      await asistenciaQrController.registrarAsistenciaQr(req, res);

      expect(res.status).toHaveBeenCalledWith(401);
      expect(res.json).toHaveBeenCalledWith({ error: 'QR inválido o HMAC inválido' });
    });

    it('responde 400 cuando codigo_qr no se envía', async () => {
      const req = mockReq(1, {});
      const res = mockRes();

      // validarQrFirmado no llega a invocarse porque la validación previa falla
      validarQrFirmado.mockImplementation(() => {
        throw Object.assign(new Error('codigo_qr es requerido'), { statusCode: 400 });
      });

      await runRuta(req, res);

      expect(res.status).toHaveBeenCalledWith(400);
    });
  });

  // ── 2. Socio no inscrito → se auto-inscribe (desde 704aa96) ────────────────
  describe('Socio no inscrito en la sesión', () => {
    const insertoReservacion = (client) =>
      client.query.mock.calls.some(([sql]) => /INSERT INTO reservaciones/.test(sql));

    it('lo inscribe y registra la asistencia con 201 cuando hay cupo', async () => {
      validarQrFirmado.mockReturnValue({ type: 'socio', socio_id: 5 });

      const client = makeMockClient(
        undefined, // BEGIN
        { rows: [] }, // reservaciones → no inscrito
        { rows: [{ cupo_maximo: 10, inscritos: '3', hora_inicio: '08:00', hora_fin: '09:00' }] }, // sesión
        { rows: [] }, // INSERT reservaciones
        { rows: [] }, // asistencia duplicado → vacío
        { rows: [{ asistencia_id: 43 }] }, // INSERT asistencia
        { rows: [{ nombre: 'Ana García López' }] }, // SELECT nombre socio
        undefined // COMMIT
      );
      pool.connect = jest.fn().mockResolvedValue(client);

      const req = mockReq(1, { codigo_qr: 'valid_qr_string' });
      const res = mockRes();

      await asistenciaQrController.registrarAsistenciaQr(req, res);

      expect(res.status).toHaveBeenCalledWith(201);
      expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ asistencia_id: 43, tipo_participante: 'socio' }));
      expect(insertoReservacion(client)).toBe(true);
      expect(client.release).toHaveBeenCalled();
    });

    it('responde 400 y no lo inscribe cuando la clase está llena', async () => {
      validarQrFirmado.mockReturnValue({ type: 'socio', socio_id: 5 });

      const client = makeMockClient(
        undefined, // BEGIN
        { rows: [] }, // reservaciones → no inscrito
        { rows: [{ cupo_maximo: 10, inscritos: '10', hora_inicio: '08:00', hora_fin: '09:00' }] }, // sesión llena
        undefined // ROLLBACK
      );
      pool.connect = jest.fn().mockResolvedValue(client);

      const req = mockReq(1, { codigo_qr: 'valid_qr_string' });
      const res = mockRes();

      await asistenciaQrController.registrarAsistenciaQr(req, res);

      expect(res.status).toHaveBeenCalledWith(400);
      expect(res.json).toHaveBeenCalledWith({ error: 'La clase está llena, no se puede inscribir' });
      expect(insertoReservacion(client)).toBe(false);
      expect(client.release).toHaveBeenCalled();
    });
  });

  // ── 3. Socio inscrito exitoso → 201 ─────────────────────────────────────────
  describe('Socio inscrito — registro exitoso', () => {
    it('responde 201 con los datos de asistencia', async () => {
      validarQrFirmado.mockReturnValue({ type: 'socio', socio_id: 5 });

      const client = makeMockClient(
        undefined, // BEGIN
        { rows: [{ inscripcion_id: 10 }] }, // inscripciones_clases → confirmada
        { rows: [] }, // asistencia duplicado → vacío
        { rows: [{ asistencia_id: 42 }] }, // INSERT asistencia
        { rows: [{ nombre: 'Ana García López' }] }, // SELECT nombre socio
        undefined // COMMIT
      );
      pool.connect = jest.fn().mockResolvedValue(client);

      const req = mockReq(1, { codigo_qr: 'valid_qr_string' });
      const res = mockRes();

      await asistenciaQrController.registrarAsistenciaQr(req, res);

      expect(res.status).toHaveBeenCalledWith(201);
      expect(res.json).toHaveBeenCalledWith({
        asistencia_id: 42,
        nombre: 'Ana García López',
        tipo_participante: 'socio',
        sesion_id: 1,
        presente: true
      });
      expect(client.release).toHaveBeenCalled();
    });
  });

  // ── 4. Visita exitosa sin inscripción previa → 201 ───────────────────────────
  describe('Visita — registro exitoso sin inscripción', () => {
    it('responde 201 sin validar inscripción', async () => {
      const expiraFuturo = new Date(Date.now() + 3_600_000).toISOString();
      validarQrFirmado.mockReturnValue({
        type: 'visita',
        visita_id: 7,
        expira_en: expiraFuturo
      });

      const client = makeMockClient(
        undefined, // BEGIN
        { rows: [] }, // asistencia duplicado → vacío
        { rows: [{ nombre_completo: 'Carlos Visita' }] }, // SELECT visita
        { rows: [{ asistencia_id: 99 }] }, // INSERT asistencia
        undefined // COMMIT
      );
      pool.connect = jest.fn().mockResolvedValue(client);

      const req = mockReq(1, { codigo_qr: 'valid_qr_visita' });
      const res = mockRes();

      await asistenciaQrController.registrarAsistenciaQr(req, res);

      expect(res.status).toHaveBeenCalledWith(201);
      expect(res.json).toHaveBeenCalledWith({
        asistencia_id: 99,
        nombre: 'Carlos Visita',
        tipo_participante: 'visita',
        sesion_id: 1,
        presente: true
      });

      // Verificar que NO se consultó inscripciones_clases
      const calls = client.query.mock.calls.map((c) => c[0]);
      const consultaInscripcion = calls.some((q) => typeof q === 'string' && q.includes('inscripciones_clases'));
      expect(consultaInscripcion).toBe(false);
    });
  });

  // ── 5. Asistencia duplicada el mismo día → 409 ───────────────────────────────
  describe('Asistencia duplicada', () => {
    it('responde 409 para socio con asistencia ya registrada hoy', async () => {
      validarQrFirmado.mockReturnValue({ type: 'socio', socio_id: 5 });

      const client = makeMockClient(
        undefined, // BEGIN
        { rows: [{ inscripcion_id: 10 }] }, // inscripciones_clases → confirmada
        { rows: [{ asistencia_id: 20 }] }, // asistencia duplicado → existe
        undefined // ROLLBACK
      );
      pool.connect = jest.fn().mockResolvedValue(client);

      const req = mockReq(1, { codigo_qr: 'valid_qr_string' });
      const res = mockRes();

      await asistenciaQrController.registrarAsistenciaQr(req, res);

      expect(res.status).toHaveBeenCalledWith(409);
      expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ error: 'Asistencia ya registrada hoy' }));
    });

    it('responde 409 para visita con asistencia ya registrada hoy', async () => {
      const expiraFuturo = new Date(Date.now() + 3_600_000).toISOString();
      validarQrFirmado.mockReturnValue({
        type: 'visita',
        visita_id: 7,
        expira_en: expiraFuturo
      });

      const client = makeMockClient(
        undefined, // BEGIN
        { rows: [{ asistencia_id: 55 }] }, // asistencia duplicado → existe
        undefined // ROLLBACK
      );
      pool.connect = jest.fn().mockResolvedValue(client);

      const req = mockReq(1, { codigo_qr: 'valid_qr_visita' });
      const res = mockRes();

      await asistenciaQrController.registrarAsistenciaQr(req, res);

      expect(res.status).toHaveBeenCalledWith(409);
      expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ error: 'Asistencia ya registrada hoy' }));
    });
  });
});
