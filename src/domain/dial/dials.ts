/** As quatro cores. O CSS, a cena, as imagens e a reserva leem desta lista. */

export const DIAL_IDS = ["salmao", "ceu", "anis", "giz"] as const;
export type DialId = (typeof DIAL_IDS)[number];

export interface Dial {
  readonly name: string;
  /** Fundo da página e do mostrador. */
  readonly background: string;
  /** Texto, pulseira e ponteiros. */
  readonly ink: string;
  /** Ponteiro dos segundos. Cada fundo pede um tom para o contraste passar de 3:1. */
  readonly seconds: string;
}

export const DIALS: Readonly<Record<DialId, Dial>> = {
  salmao: { name: "Salmão", background: "#f2a08c", ink: "#33101a", seconds: "#a80a3a" },
  ceu: { name: "Céu", background: "#8fbdf0", ink: "#0c1a3d", seconds: "#b80c42" },
  anis: { name: "Anis", background: "#d3d95c", ink: "#232607", seconds: "#c40f46" },
  giz: { name: "Giz", background: "#eeece6", ink: "#1b1b1f", seconds: "#e0134f" },
};
