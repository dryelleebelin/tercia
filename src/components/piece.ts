/** A página de uma reserva: o relógio de costas, a hora local do prazo e o cancelamento. */
import { cancelReservation } from "@/islands/api";
import type { DialId } from "@/domain/dial/dials";
import { STILL_TIME } from "@/scene/stills";
import { paused } from "./state";
import { createWatchView } from "./watch-view";

export function startPiece(root: HTMLElement): void {
  const { name = "", code = "", dialId } = root.dataset;
  const stage = root.querySelector<HTMLElement>("[data-watch]");
  if (stage) {
    const view = createWatchView(stage, (mode) => (root.dataset.view = mode), {
      dial: dialId as DialId,
      engraving: name,
    });
    // De costas não se vê a hora. O mecanismo segue o relógio da pessoa a partir da imagem.
    const opened = performance.now();
    view.setTime(() => STILL_TIME + (performance.now() - opened) / 1000);
    paused.subscribe((value) => {
      document.documentElement.dataset.motion = value ? "paused" : "running";
      view.setPaused(value);
    });
    new ResizeObserver(() => view.resize(stage.clientWidth, stage.clientHeight)).observe(stage);
  }

  const time = root.querySelector<HTMLTimeElement>("[data-time]");
  if (time) {
    time.textContent = new Date(time.dateTime).toLocaleString("pt-BR", {
      day: "numeric",
      month: "long",
      hour: "2-digit",
      minute: "2-digit",
    });
  }

  const button = root.querySelector<HTMLButtonElement>("[data-cancel]");
  const notice = root.querySelector<HTMLElement>("[data-notice]");
  const state = root.querySelector<HTMLElement>("[data-state]");
  const back = root.querySelector<HTMLAnchorElement>("[data-back]");
  let busy = false;
  if (button) button.disabled = false;
  button?.addEventListener("click", () => {
    if (busy) return;
    busy = true;
    button.textContent = "Cancelando…";
    void cancelReservation(code).then((answer) => {
      busy = false;
      button.textContent = "Cancelar reserva";
      const gone = answer.ok || ["expired", "not_found"].includes(answer.error.error);
      if (notice) {
        notice.textContent = answer.ok
          ? `Reserva cancelada. ${name} voltou para a série.`
          : answer.error.message;
      }
      if (!gone) return;
      state?.remove();
      if (back) back.textContent = "Escolher um número";
      // O botão some. O foco vai para o próximo passo.
      back?.focus();
      button.remove();
    });
  });
}
