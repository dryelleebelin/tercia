import type { Page } from "@playwright/test";

/**
 * Fixa a data que a página lê, e mais nada. Chamada de novo, muda a data da página aberta.
 *
 * O `page.clock` do Playwright também troca o `requestAnimationFrame` por um temporizador. Sem placa
 * de vídeo, a cena passa a desenhar sem esperar o quadro anterior, e a fila chega a dezenas de segundos.
 */
export async function fixDate(page: Page, time: string): Promise<void> {
  const now = new Date(time).getTime();
  await page.addInitScript(install, now);
  await page.evaluate(install, now);
}

/** Roda dentro da página. */
function install(now: number): void {
  const page = window as Window & { fixedNow?: number };
  const installed = page.fixedNow !== undefined;
  page.fixedNow = now;
  if (installed) return;
  globalThis.Date = new Proxy(Date, {
    construct: (target, args, self) =>
      Reflect.construct(target, args.length > 0 ? args : [page.fixedNow], self) as Date,
    get: (target, key) =>
      key === "now" ? () => page.fixedNow : (Reflect.get(target, key) as unknown),
  });
}
