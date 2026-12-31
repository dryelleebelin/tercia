/** Move o desenho do calibre com a hora e acende a roda escolhida e as vizinhas. */
import type { GearId } from "@/domain/calibre/calibre";
import { secondsOfDay } from "@/domain/calibre/time";
import { balanceTurn, escapement, escapeTurn, gearTurn, gears, leverTurn } from "@/drawing/calibre";
import { paused } from "./state";

interface Moving {
  readonly element: SVGElement;
  readonly at: string;
  readonly turn: (seconds: number) => number;
}

export function startCalibre(root: HTMLElement): void {
  const parts = movingParts(root);
  const legend = root.querySelector<HTMLElement>("[data-legend]");
  const buttons = [...root.querySelectorAll<HTMLButtonElement>("[data-wheel]")];
  const hint = legend?.textContent ?? "";
  let chosen: string | undefined;
  let visible = false;
  let frame = 0;

  function draw() {
    frame = 0;
    const seconds = secondsOfDay(new Date());
    for (const { element, at, turn } of parts) {
      element.setAttribute("transform", `${at} rotate(${turn(seconds).toFixed(2)})`);
    }
    schedule();
  }

  function schedule() {
    if (frame === 0 && visible && !paused.value) frame = requestAnimationFrame(draw);
  }

  function light(wheel: string | undefined) {
    const button = buttons.find(({ dataset }) => dataset.wheel === wheel);
    const near = button?.dataset.near?.split(" ") ?? [];
    const mark = (element: HTMLElement | SVGElement, id: string | undefined) => {
      if (id !== undefined && id === wheel) element.dataset.lit = "self";
      else if (id !== undefined && near.includes(id)) element.dataset.lit = "near";
      else delete element.dataset.lit;
    };
    for (const part of root.querySelectorAll<SVGElement>("[data-arbor]")) {
      mark(part, part.dataset.arbor);
    }
    for (const row of root.querySelectorAll<HTMLElement>("[data-row]")) mark(row, row.dataset.row);
    if (legend) legend.textContent = button?.dataset.caption ?? hint;
  }

  function choose(wheel: string | undefined) {
    chosen = wheel;
    for (const button of buttons) {
      button.setAttribute("aria-pressed", String(button.dataset.wheel === wheel));
    }
    light(wheel);
  }

  const wheelAt = ({ target }: Event) =>
    target instanceof Element
      ? (target.closest<HTMLElement | SVGElement>("[data-arbor]")?.dataset.arbor ??
        target.closest<HTMLElement>("[data-row]")?.dataset.row)
      : undefined;

  // Passar o mouse ou focar acende por um instante. Tocar ou clicar deixa acesa.
  root.addEventListener("pointerover", (event) => {
    if (event.pointerType === "mouse") light(wheelAt(event) ?? chosen);
  });
  root.addEventListener("pointerleave", () => light(chosen));
  root.addEventListener("focusin", (event) => light(wheelAt(event) ?? chosen));
  root.addEventListener("focusout", () => light(chosen));
  root.addEventListener("click", (event) => {
    const wheel = wheelAt(event);
    if (wheel) choose(wheel === chosen ? undefined : wheel);
  });

  new IntersectionObserver(([entry]) => {
    visible = entry?.isIntersecting ?? false;
    schedule();
  }).observe(root);
  paused.subscribe(schedule);
}

function movingParts(root: HTMLElement): Moving[] {
  const part = (
    selector: string,
    { x, y }: { x: number; y: number },
    turn: Moving["turn"],
  ): Moving => {
    const element = root.querySelector<SVGElement>(selector);
    if (!element) throw new Error(`Falta ${selector} no desenho do calibre.`);
    return { element, at: `translate(${x} ${y})`, turn };
  };
  return [
    ...gears.map((gear) =>
      part(`[data-gear="${gear.id satisfies GearId}"]`, gear, (s) => gearTurn(gear.id, s)),
    ),
    part("[data-escape]", escapement.wheel, escapeTurn),
    part("[data-lever]", escapement.lever, leverTurn),
    part("[data-balance]", escapement.balance, balanceTurn),
  ];
}
