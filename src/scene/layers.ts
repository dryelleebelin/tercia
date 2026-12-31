/** As camadas do relógio: onde ficam com a caixa fechada e para onde vão quando ela abre. */
import type { Layout } from "./poses";

export type LayerId =
  "crystal" | "bezel" | "hands" | "dial" | "case" | "train" | "balance" | "plate" | "rotor";

/**
 * Altura da origem de cada camada. As do mecanismo ficam em zero porque as alturas do calibre já
 * são as da cena.
 */
export const LAYER_Z: Record<LayerId, number> = {
  crystal: 0.35,
  bezel: 0.3,
  hands: 0.2,
  dial: 0.1,
  case: 0,
  train: 0,
  balance: 0,
  plate: 0,
  rotor: 0,
};

export const LAYER_IDS = Object.keys(LAYER_Z) as LayerId[];

interface Travel {
  /** Quanto a camada anda, em unidades da cena, vista de frente e de costas. */
  readonly distance: number;
  readonly fromBehind: number;
  /** Que parte da abertura ela espera: as de fora saem primeiro e abrem caminho. */
  readonly wait: number;
}

const TRAVEL: Record<LayerId, Travel> = {
  crystal: { distance: 3.35, fromBehind: 3.1, wait: 0 },
  bezel: { distance: 2.75, fromBehind: 2.55, wait: 0.08 },
  hands: { distance: 2.25, fromBehind: 2.1, wait: 0.18 },
  dial: { distance: 1.75, fromBehind: 1.7, wait: 0.28 },
  train: { distance: 0.4, fromBehind: 0.25, wait: 0.36 },
  case: { distance: -0.95, fromBehind: 1.1, wait: 0.3 },
  balance: { distance: -0.25, fromBehind: -0.45, wait: 0.32 },
  plate: { distance: -1.55, fromBehind: -1.6, wait: 0.16 },
  rotor: { distance: -2.25, fromBehind: -2.6, wait: 0 },
};

/** Parte da abertura que cada camada leva para andar até o fim. */
const RIDE = 1 - Math.max(...Object.values(TRAVEL).map(({ wait }) => wait));

/** Em tela em pé, a pilha é mais curta para caber na largura. */
const REACH: Record<Layout, number> = { wide: 1, tall: 0.78, short: 1 };

/**
 * Deslocamento em z para uma abertura de 0 (fechada) a 1 (toda separada). `turn` vai de 0, de
 * frente, a 1, de costas. A caixa é um anel mais largo que o mecanismo e corre ao longo dele: fica
 * sempre do lado que não atrapalha a vista.
 */
export function layerOffset(layer: LayerId, amount: number, turn: number, layout: Layout): number {
  const { distance, fromBehind, wait } = TRAVEL[layer];
  const t = Math.min(1, Math.max(0, (amount - wait) / RIDE));
  return (distance + (fromBehind - distance) * turn) * REACH[layout] * t * t * (3 - 2 * t);
}
