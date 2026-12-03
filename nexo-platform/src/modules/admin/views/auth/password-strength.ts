export type PasswordStrengthKey = 'weak' | 'fair' | 'good' | 'strong';

/**
 * Puntuación visual (0–4) de la contraseña. No bloquea el envío:
 * la validación real sigue siendo la longitud mínima y la coincidencia.
 */
export function getPasswordScore(password: string): number {
  if (!password) return 0;

  let score = 0;
  if (password.length >= 8) score += 1;
  if (password.length >= 12) score += 1;
  if (/[a-z]/.test(password) && /[A-Z]/.test(password)) score += 1;
  if (/\d/.test(password) && /[^A-Za-z0-9]/.test(password)) score += 1;

  return Math.min(score, 4);
}

export function getPasswordStrengthKey(score: number): PasswordStrengthKey {
  if (score <= 1) return 'weak';
  if (score === 2) return 'fair';
  if (score === 3) return 'good';
  return 'strong';
}
