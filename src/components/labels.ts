/** Mostra as etiquetas das camadas nos lugares calculados em `scene/labels`. */
import { LABELS, placeLabels, type LabelId, type Rect } from "@/scene/labels";
import { MOMENTS, presence, type MomentId } from "@/scene/moments";
import { layoutFor, poseAt } from "@/scene/poses";
import { layerOutlines } from "@/scene/projection";

/** Momentos com etiquetas e as que saem em cada um. De costas, o mostrador encobre os ponteiros. */
const HIDDEN: Partial<Record<MomentId, readonly LabelId[]>> = { camadas: [], balanco: ["hands"] };

export interface Labels {
  show(moment: MomentId, progress: number): void;
  /** Refaz a conta na próxima vez, porque um tamanho ou um texto mudou. */
  refresh(): void;
}

export function createLabels(stage: HTMLElement): Labels {
  const items = LABELS.map(({ id }) => {
    const element = stage.querySelector<HTMLElement>(`[data-label="${id}"]`);
    const text = element?.querySelector("span");
    const line = element?.querySelector("i");
    if (!element || !text || !line) throw new Error(`Falta a etiqueta ${id}.`);
    return { id, element, text, line };
  });
  let placedFor: MomentId | undefined;

  function place(moment: MomentId) {
    const { clientWidth: width, clientHeight: height } = stage;
    const at = MOMENTS.find(({ id }) => id === moment)?.at ?? 0;
    const placed = placeLabels({
      outlines: layerOutlines(poseAt(at, layoutFor(width, height)), width, height),
      sizes: Object.fromEntries(
        items.map(({ id, text }) => [id, { width: text.offsetWidth, height: text.offsetHeight }]),
      ) as Record<LabelId, { width: number; height: number }>,
      hidden: HIDDEN[moment] ?? [],
      obstacles: obstaclesIn(stage, moment),
      width,
      height,
    });
    for (const { id, element, text, line } of items) {
      const spot = placed.find((label) => label.id === id);
      element.toggleAttribute("data-fits", !!spot);
      if (!spot) continue;
      const top = Math.min(spot.line.from, spot.line.to);
      text.style.transform = `translate(${spot.box.x}px, ${spot.box.y}px)`;
      line.style.transform = `translate(${spot.line.x}px, ${top}px)`;
      line.style.height = `${Math.abs(spot.line.to - spot.line.from)}px`;
    }
  }

  return {
    show(moment, progress) {
      // Só com o relógio parado na pose: as etiquetas não correm atrás das peças.
      const visible = moment in HIDDEN && presence(moment, progress) === 1;
      if (visible && placedFor !== moment) {
        place(moment);
        placedFor = moment;
      }
      for (const { element } of items) {
        element.toggleAttribute("data-shown", visible && element.hasAttribute("data-fits"));
      }
    },
    refresh() {
      placedFor = undefined;
    },
  };
}

/** O que as etiquetas não podem cobrir: o texto do momento e os controles. */
function obstaclesIn(stage: HTMLElement, moment: MomentId): Rect[] {
  const origin = stage.getBoundingClientRect();
  return [...stage.querySelectorAll(`[data-moment="${moment}"], header > *`)].map((element) => {
    const { x, y, width, height } = element.getBoundingClientRect();
    return { x: x - origin.x, y: y - origin.y, width, height };
  });
}
