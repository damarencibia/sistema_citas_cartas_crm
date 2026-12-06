/**
 * Utilidades del QR de cierre de cita.
 *
 * El QR que muestra el cliente codifica únicamente el token opaco de la
 * cita (`bookings.qr_token`), con el prefijo `NEXO-BOOKING:` para que el
 * escáner distinga estos códigos de cualquier otro QR. No incluye datos
 * personales (nombre, email o teléfono).
 */

export const QR_PAYLOAD_PREFIX = 'NEXO-BOOKING:';

/** Token válido: hex generado en servidor (24 bytes = 48 caracteres). */
const TOKEN_PATTERN = /^[a-f0-9]{32,64}$/i;

export function isQrToken(value: string): boolean {
  return TOKEN_PATTERN.test(value.trim());
}

/** Arma el texto que se codifica en la imagen QR de una cita. */
export function buildQrPayload(token: string): string {
  return `${QR_PAYLOAD_PREFIX}${token.trim()}`;
}

/**
 * Extrae el token desde el texto escaneado (o pegado en el ingreso manual).
 *
 * Acepta:
 * - El payload completo `NEXO-BOOKING:<token>` (lo que trae el QR).
 * - El token "pelado", para el ingreso manual cuando no hay cámara.
 *
 * Devuelve null si el texto no corresponde a un QR de cita válido.
 */
export function parseQrPayload(text: string | null | undefined): string | null {
  if (!text) return null;
  const trimmed = text.trim();
  if (!trimmed) return null;

  const token = trimmed.startsWith(QR_PAYLOAD_PREFIX)
    ? trimmed.slice(QR_PAYLOAD_PREFIX.length).trim()
    : trimmed;

  return isQrToken(token) ? token.toLowerCase() : null;
}
