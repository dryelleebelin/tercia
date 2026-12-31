/**
 * Segundos desde a meia-noite no relógio local da pessoa.
 *
 * Lê a hora de parede em vez de somar milissegundos: assim, no dia em que o horário de verão muda,
 * os ponteiros vão para a hora certa.
 */
export function secondsOfDay(date: Date): number {
  return (
    date.getHours() * 3600 +
    date.getMinutes() * 60 +
    date.getSeconds() +
    date.getMilliseconds() / 1000
  );
}
