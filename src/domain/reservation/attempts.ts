/** Limite de tentativas de reserva por endereço de rede. */
export const MAX_ATTEMPTS = 10;
const WINDOW = 10 * 60 * 1000;
const RETENTION = 60 * 60 * 1000;

/** Tentativas a partir daqui contam para o limite. */
export function countsSince(now: Date): Date {
  return new Date(now.getTime() - WINDOW);
}

/** Tentativas anteriores a isto precisam ser apagadas. */
export function forgetsBefore(now: Date): Date {
  return new Date(now.getTime() - RETENTION);
}

/** Segundos até poder tentar de novo, ou nada se ainda pode. Recebe as tentativas já feitas. */
export function retryAfter(attempts: readonly Date[], now: Date): number | undefined {
  const since = countsSince(now).getTime();
  const counted = attempts
    .map((date) => date.getTime())
    .filter((time) => time > since)
    .sort((a, b) => b - a);
  const blocking = counted[MAX_ATTEMPTS - 1];
  return blocking === undefined ? undefined : Math.ceil((blocking - since) / 1000);
}
