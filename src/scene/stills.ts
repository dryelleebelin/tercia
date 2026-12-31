/**
 * As imagens prontas de cada momento, e onde elas ficam na tela.
 *
 * Cada arquivo traz só o relógio, recortado e com fundo transparente. A página o põe no mesmo lugar
 * e tamanho em que a cena o desenharia, em qualquer tela, e a troca de um pelo outro não aparece.
 */
import type { DialId } from "@/domain/dial/dials";
import { MOMENTS, type MomentId } from "./moments";
import { poseAt, type Layout, type Pose } from "./poses";
import boxes from "./stills.json";

/** Hora fotografada: 10:08:42. */
export const STILL_TIME = 10 * 3600 + 8 * 60 + 42;

/** Em pé, a pulseira é outra e as camadas se separam menos. A tela baixa usa as fotos deitadas. */
export type StillFormat = "wide" | "tall";
export const STILL_FORMATS = ["wide", "tall"] as const satisfies readonly StillFormat[];

/** Larguras dos arquivos, em pixels. */
export const STILL_WIDTHS: Readonly<Record<StillFormat, readonly [number, number]>> = {
  wide: [800, 1600],
  tall: [500, 1000],
};

export function stillFormat(layout: Layout): StillFormat {
  return layout === "tall" ? "tall" : "wide";
}

/** Recorte em volta do centro do relógio, em unidades da cena, com o y para baixo. */
export interface StillBox {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
}

export function stillPath(
  format: StillFormat,
  moment: MomentId,
  dial: DialId,
  width: number,
): string {
  return `/relogio/${format}-${moment}-${dial}-${width}.webp`;
}

const round = (value: number) => Math.round(value * 1000) / 1000;

/** `units` unidades da cena, em medidas do contêiner. A câmera recua até caber o que a pose pede. */
function length(units: number, pose: Pose, unit: "cq" | "v"): string {
  const byWidth = round((units * 50) / pose.halfWidth);
  const byHeight = round((units * 50) / pose.halfHeight);
  // Com sinal negativo, o menor em tamanho é o maior dos dois.
  return `${units < 0 ? "max" : "min"}(${byWidth}${unit}w, ${byHeight}${unit}h)`;
}

export function stillPlacement(pose: Pose, box: StillBox) {
  return {
    left: `calc(${round(50 + pose.x * 50)}cqw + ${length(box.left, pose, "cq")})`,
    top: `calc(${round(50 - pose.y * 50)}cqh + ${length(box.top, pose, "cq")})`,
    width: length(box.width, pose, "cq"),
  };
}

/** O atributo `sizes`, que não aceita medidas de contêiner. A cena ocupa a tela inteira. */
export function stillSizes(pose: Pose, box: StillBox): string {
  return length(box.width, pose, "v");
}

export function imageSize(box: StillBox, width: number) {
  return { width, height: Math.round((width * box.height) / box.width) };
}

/** As mesmas condições de `layoutFor`, em CSS. A deitada comum é o que sobra. */
export const LAYOUT_MEDIA = {
  tall: "(orientation: portrait), (width < 820px) and (height >= 600px)",
  short: "(orientation: landscape) and (height < 600px)",
} as const satisfies Partial<Record<Layout, string>>;

function atMoment(layout: Layout, moment: MomentId) {
  const { at } = MOMENTS.find(({ id }) => id === moment) ?? MOMENTS[0];
  return { pose: poseAt(at, layout), box: boxes[stillFormat(layout)][moment] satisfies StillBox };
}

/** O que cada `source` da imagem precisa dizer, do caso mais específico para o geral. */
export function stillSources(moment: MomentId, dial: DialId) {
  return (["tall", "short", "wide"] as const).map((layout) => {
    const format = stillFormat(layout);
    const { pose, box } = atMoment(layout, moment);
    const [small, large] = STILL_WIDTHS[format];
    return {
      media: layout === "wide" ? undefined : LAYOUT_MEDIA[layout],
      src: stillPath(format, moment, dial, small),
      srcset: [small, large]
        .map((width) => `${stillPath(format, moment, dial, width)} ${width}w`)
        .join(", "),
      sizes: stillSizes(pose, box),
      ...imageSize(box, small),
    };
  });
}

/** O CSS que põe a imagem de cada momento no lugar do relógio, em qualquer tela. */
export function stillStyles(selector: (moment: MomentId) => string): string {
  const rules = (layout: Layout) =>
    MOMENTS.map(({ id }) => {
      const { pose, box } = atMoment(layout, id);
      const { left, top, width } = stillPlacement(pose, box);
      return `${selector(id)}{left:${left};top:${top};width:${width}}`;
    }).join("");
  return `${rules("wide")}@media ${LAYOUT_MEDIA.short}{${rules("short")}}@media ${LAYOUT_MEDIA.tall}{${rules("tall")}}`;
}
