/**
 * Lugar das etiquetas das sete camadas. Cada uma fica acima ou abaixo do relógio, ligada à peça por
 * uma linha vertical, e nunca cobre peça, texto nem outra etiqueta. Se não couber, fica escondida.
 */
import type { LayerId } from "./layers";
import type { Outline } from "./projection";

export const LABELS = [
  { id: "crystal", text: "Vidro de safira" },
  { id: "hands", text: "Ponteiros" },
  { id: "dial", text: "Mostrador" },
  { id: "train", text: "Engrenagens" },
  { id: "balance", text: "Balanço" },
  { id: "plate", text: "Platina" },
  { id: "rotor", text: "Rotor" },
] as const satisfies readonly { id: LayerId; text: string }[];

export type LabelId = (typeof LABELS)[number]["id"];

export interface Rect {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

export interface PlacedLabel {
  readonly id: LabelId;
  readonly box: Rect;
  /** Linha vertical que sai da etiqueta e termina na peça. */
  readonly line: { readonly x: number; readonly from: number; readonly to: number };
}

interface Request {
  readonly outlines: Readonly<Record<LayerId, Outline>>;
  readonly sizes: Readonly<Record<LabelId, { readonly width: number; readonly height: number }>>;
  /** As que não se aplicam à vista, porque outra peça encobre a camada inteira. */
  readonly hidden: readonly LabelId[];
  /** Textos, cabeçalho e controles. */
  readonly obstacles: readonly Rect[];
  readonly width: number;
  readonly height: number;
}

/** Espaço livre em volta de cada etiqueta. */
const GAP = 8;
/** Distância mínima entre duas linhas. */
const LINE_GAP = 12;
const EDGE = 12;
const ROWS = 6;
/** Quanto pesa, por pixel, a linha passar por cima de outra peça. */
const CROSSING_COST = 2.5;
/** Quantas vezes cada etiqueta pode procurar um lugar melhor depois que todas têm o seu. */
const PASSES = 3;

type Side = "above" | "below";

interface Candidate extends PlacedLabel {
  readonly cost: number;
}

export function placeLabels(request: Request): PlacedLabel[] {
  const candidates = new Map(LABELS.map(({ id }) => [id, candidatesFor(id, request)]));
  const ids = LABELS.map(({ id }) => id).filter((id) => !request.hidden.includes(id));
  // Quem escolhe primeiro muda o resultado. Tenta começar por cada uma, nos dois sentidos.
  const attempts = [ids, ids.toReversed()].flatMap((list) =>
    list.map((_, i) => arrange([...list.slice(i), ...list.slice(0, i)], candidates)),
  );
  const best = attempts.reduce((a, b) =>
    b.length > a.length || (b.length === a.length && totalCost(b) < totalCost(a)) ? b : a,
  );
  return best.map(({ id, box, line }) => ({ id, box, line }));
}

function totalCost(labels: readonly Candidate[]): number {
  return labels.reduce((sum, { cost }) => sum + cost, 0);
}

function arrange(
  order: readonly LabelId[],
  candidates: ReadonlyMap<LabelId, readonly Candidate[]>,
): Candidate[] {
  const placed = new Map<LabelId, Candidate>();
  for (let pass = 0; pass < PASSES; pass++) {
    for (const id of order) {
      placed.delete(id);
      const others = [...placed.values()];
      const best = candidates.get(id)?.find((option) => others.every((o) => fit(option, o)));
      if (best) placed.set(id, best);
    }
  }
  return [...placed.values()];
}

/** Todos os lugares livres de peça e de texto para uma etiqueta, do melhor para o pior. */
function candidatesFor(id: LabelId, request: Request): Candidate[] {
  const { outlines, sizes, obstacles, width, height } = request;
  const size = sizes[id];
  const all = Object.values(outlines);
  const others = Object.entries(outlines)
    .filter(([layer]) => layer !== id)
    .map(([, outline]) => outline);
  const options: Candidate[] = [];

  // Meia-lua: em cima dela não há peça para a linha tocar.
  const sides: readonly Side[] = id === "rotor" ? ["below"] : ["above", "below"];
  for (const side of sides) {
    for (const x of anchors(outlines[id])) {
      const to = edgeAt(outlines[id], x, x, side);
      if (to === undefined) continue;
      for (const align of [0, 1, 0.5]) {
        const left = x - size.width * align;
        if (left < EDGE || left + size.width > width - EDGE) continue;
        const wall = furthest(all, left - GAP, left + size.width + GAP, side) ?? to;
        for (let row = 0; row < ROWS; row++) {
          const step = GAP + row * (size.height + GAP);
          const y = side === "above" ? wall - step - size.height : wall + step;
          const box = { x: left, y, ...size };
          if (y < EDGE || y + size.height > height - EDGE) break;
          const line = { x, from: side === "above" ? y + size.height : y, to };
          if (obstacles.some((o) => near(box, o, GAP) || near(lineRect(line), o, 2))) continue;
          const reach = furthest(others, x, x, side) ?? to;
          const crossing = Math.max(0, side === "above" ? to - reach : reach - to);
          const length = Math.abs(line.from - to);
          options.push({ id, box, line, cost: length + crossing * CROSSING_COST + align });
        }
      }
    }
  }
  return options.sort((a, b) => a.cost - b.cost);
}

/** Pontos da peça, da esquerda para a direita, onde a linha pode terminar. */
function anchors(outline: Outline): number[] {
  const xs = outline.map(({ x }) => x);
  const left = Math.min(...xs);
  const right = Math.max(...xs);
  const steps = 14;
  return Array.from({ length: steps - 1 }, (_, i) => left + ((right - left) * (i + 1)) / steps);
}

/** Borda de cima ou de baixo de um contorno convexo no trecho entre `from` e `to`. */
function edgeAt(outline: Outline, from: number, to: number, side: Side): number | undefined {
  const heights: number[] = [];
  outline.forEach((a, i) => {
    const b = outline[(i + 1) % outline.length] ?? a;
    const [start, end] = a.x < b.x ? [a, b] : [b, a];
    if (end.x < from || start.x > to) return;
    for (const x of [Math.max(from, start.x), Math.min(to, end.x)]) {
      const t = end.x === start.x ? 0 : (x - start.x) / (end.x - start.x);
      heights.push(start.y + (end.y - start.y) * t);
    }
  });
  if (heights.length === 0) return undefined;
  return side === "above" ? Math.min(...heights) : Math.max(...heights);
}

function furthest(
  outlines: readonly Outline[],
  from: number,
  to: number,
  side: Side,
): number | undefined {
  const edges = outlines
    .map((outline) => edgeAt(outline, from, to, side))
    .filter((edge) => edge !== undefined);
  if (edges.length === 0) return undefined;
  return side === "above" ? Math.min(...edges) : Math.max(...edges);
}

function lineRect({ x, from, to }: PlacedLabel["line"]): Rect {
  return { x, y: Math.min(from, to), width: 0, height: Math.abs(to - from) };
}

function near(a: Rect, b: Rect, gap: number): boolean {
  return (
    a.x < b.x + b.width + gap &&
    b.x < a.x + a.width + gap &&
    a.y < b.y + b.height + gap &&
    b.y < a.y + a.height + gap
  );
}

function fit(a: PlacedLabel, b: PlacedLabel): boolean {
  return (
    !near(a.box, b.box, GAP) &&
    !near(lineRect(a.line), b.box, GAP / 2) &&
    !near(lineRect(b.line), a.box, GAP / 2) &&
    !near(lineRect(a.line), lineRect(b.line), LINE_GAP)
  );
}
