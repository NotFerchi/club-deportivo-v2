'use strict';

jest.mock('../config/database', () => ({ query: jest.fn() }));

const { normalizarIp } = require('../utils/auditLogger');

describe('normalizarIp', () => {
  it('quita el prefijo ::ffff: de una IPv4 mapeada (socket dual-stack, p. ej. Windows)', () => {
    expect(normalizarIp('::ffff:127.0.0.1')).toBe('127.0.0.1');
    expect(normalizarIp('::FFFF:10.0.0.5')).toBe('10.0.0.5');
  });

  it('deja igual una IPv4 simple (socket solo IPv4, p. ej. Linux)', () => {
    expect(normalizarIp('127.0.0.1')).toBe('127.0.0.1');
  });

  it('deja igual una IPv6 real y los valores vacíos', () => {
    expect(normalizarIp('::1')).toBe('::1');
    expect(normalizarIp('2001:db8::ffff:1')).toBe('2001:db8::ffff:1');
    expect(normalizarIp(null)).toBeNull();
    expect(normalizarIp(undefined)).toBeUndefined();
  });
});
