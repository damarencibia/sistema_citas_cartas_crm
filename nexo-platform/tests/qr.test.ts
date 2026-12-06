import { describe, it, expect } from 'vitest';
import {
  buildQrPayload,
  isQrToken,
  parseQrPayload,
  QR_PAYLOAD_PREFIX,
} from '@/modules/appointments/utils/qr';

const TOKEN = 'a1b2c3d4e5f60718293a4b5c6d7e8f90a1b2c3d4e5f60718';

describe('buildQrPayload', () => {
  it('arma el payload con el prefijo de la app', () => {
    expect(buildQrPayload(TOKEN)).toBe(`${QR_PAYLOAD_PREFIX}${TOKEN}`);
  });

  it('recorta espacios del token', () => {
    expect(buildQrPayload(`  ${TOKEN}  `)).toBe(`${QR_PAYLOAD_PREFIX}${TOKEN}`);
  });
});

describe('parseQrPayload', () => {
  it('extrae el token del payload escaneado', () => {
    expect(parseQrPayload(buildQrPayload(TOKEN))).toBe(TOKEN);
  });

  it('acepta el token pelado (ingreso manual)', () => {
    expect(parseQrPayload(TOKEN)).toBe(TOKEN);
  });

  it('normaliza el token a minúsculas', () => {
    expect(parseQrPayload(TOKEN.toUpperCase())).toBe(TOKEN);
  });

  it('rechaza textos que no son QR de cita', () => {
    expect(parseQrPayload('https://example.com/cita')).toBeNull();
    expect(parseQrPayload('NEXO-BOOKING:')).toBeNull();
    expect(parseQrPayload('NEXO-BOOKING:no-es-hex')).toBeNull();
    expect(parseQrPayload('abc123')).toBeNull();
    expect(parseQrPayload('')).toBeNull();
    expect(parseQrPayload('   ')).toBeNull();
    expect(parseQrPayload(null)).toBeNull();
    expect(parseQrPayload(undefined)).toBeNull();
  });
});

describe('isQrToken', () => {
  it('valida tokens hex de 32 a 64 caracteres', () => {
    expect(isQrToken(TOKEN)).toBe(true);
    expect(isQrToken('a'.repeat(32))).toBe(true);
    expect(isQrToken('a'.repeat(31))).toBe(false);
    expect(isQrToken('a'.repeat(65))).toBe(false);
    expect(isQrToken('g'.repeat(48))).toBe(false);
  });
});
