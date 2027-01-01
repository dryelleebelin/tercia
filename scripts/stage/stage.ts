/**
 * Palco para fotografar a cena sem a página em volta. Só os scripts abrem este arquivo: ele não
 * entra no site.
 */
import { DIALS, type DialId } from "../../src/domain/dial/dials";
import { createWatchScene } from "../../src/scene/scene";

export interface Shot {
  /** Avanço da história. Sem ele, o relógio aparece de costas, com o rotor sem gravação. */
  readonly progress?: number;
  readonly dial: DialId;
  /** Segundos desde a meia-noite. */
  readonly seconds: number;
  /** Sem o fundo do mostrador, para a foto servir em cima da página. */
  readonly transparent?: boolean;
}

declare global {
  interface Window {
    pose: (shot: Shot) => Promise<void>;
  }
}

const canvas = document.querySelector("canvas");
if (!canvas) throw new Error("O palco precisa de um canvas.");

const overscan = Number(new URLSearchParams(location.search).get("overscan"));
const scene = await createWatchScene(canvas, { overscan });
scene.setPaused(true);

window.pose = async ({ progress, dial, seconds, transparent = false }) => {
  document.body.style.background = transparent ? "none" : DIALS[dial].background;
  scene.resize(innerWidth - 2 * overscan, innerHeight - 2 * overscan);
  scene.setTime(() => seconds);
  scene.setDial(dial);
  if (progress === undefined) scene.setEngraving("");
  else scene.setProgress(progress);
  await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
};
