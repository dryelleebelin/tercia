/**
 * Palco para fotografar a cena sem a página em volta. Só os scripts abrem este arquivo: ele não
 * entra no site.
 */
import { DIALS, type DialId } from "../../src/domain/dial/dials";
import { createWatchScene } from "../../src/scene/scene";

export interface Shot {
  readonly progress: number;
  readonly dial: DialId;
  /** Segundos desde a meia-noite. */
  readonly seconds: number;
}

declare global {
  interface Window {
    pose: (shot: Shot) => Promise<void>;
  }
}

const canvas = document.querySelector("canvas");
if (!canvas) throw new Error("O palco precisa de um canvas.");

const scene = createWatchScene(canvas);
scene.setPaused(true);

window.pose = async ({ progress, dial, seconds }) => {
  document.body.style.background = DIALS[dial].background;
  scene.resize(innerWidth, innerHeight);
  scene.setTime(() => seconds);
  scene.setDial(dial);
  scene.setProgress(progress);
  await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
};
