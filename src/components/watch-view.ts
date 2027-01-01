/**
 * O relógio na página: a imagem pronta do momento ou a cena 3D.
 *
 * Começa na imagem. A cena entra por cima dela quando o primeiro quadro está pronto. Se o aparelho
 * não tem WebGL, pede economia de dados ou não chega a 30 quadros por segundo, a imagem fica.
 */
import type { DialId } from "@/domain/dial/dials";
import { FrameMeter } from "@/scene/frame-meter";
import { momentAt } from "@/scene/moments";
import type { WatchScene } from "@/scene/scene";
import { stillSources, type StillId } from "@/scene/stills";

/** `loading` ainda não decidiu. `images` é definitivo, a não ser que o contexto volte. */
export type ViewMode = "loading" | "scene" | "images";

export interface WatchView {
  setProgress(progress: number): void;
  setDial(dial: DialId): void;
  setPaused(paused: boolean): void;
  setTime(read: () => number): void;
  resize(width: number, height: number): void;
}

interface ViewOptions {
  readonly dial?: DialId;
  /** Texto gravado no rotor. Com ele, o relógio aparece de costas e não segue a história. */
  readonly engraving?: string;
}

const FADE = 350;

export function createWatchView(
  root: HTMLElement,
  onMode: (mode: ViewMode) => void,
  { dial: firstDial = "salmao", engraving }: ViewOptions = {},
): WatchView {
  const canvas = root.querySelector("canvas");
  const stills = root.querySelector<HTMLElement>("[data-stills]");
  if (!canvas || !stills) throw new Error("Falta o canvas ou a imagem do relógio.");

  const meter = new FrameMeter();
  let scene: WatchScene | undefined;
  /** Muda se o contexto se perde no meio da montagem. A cena que ficou para trás é descartada. */
  let attempt = 0;
  let mode: ViewMode = "loading";
  let progress = 0;
  let dial = firstDial;
  let paused = false;
  let read = () => 0;
  let size = { width: 1, height: 1 };
  let wanted = `${stillId()} ${dial}`;

  function enter(next: ViewMode) {
    mode = next;
    onMode(mode);
  }

  function stillId(): StillId {
    return engraving === undefined ? momentAt(progress) : "costas";
  }

  async function startScene() {
    const mine = ++attempt;
    try {
      const { createWatchScene } = await import("@/scene/scene");
      // Sem a fonte carregada, o canvas gravaria com outra.
      if (engraving !== undefined) await document.fonts.load('600 100px "Saira"', engraving);
      const created = await createWatchScene(canvas as HTMLCanvasElement, { onFrame });
      if (mine !== attempt) {
        created.dispose();
        return;
      }
      scene = created;
      created.setDial(dial);
      created.setTime(read);
      created.setPaused(paused);
      created.resize(size.width, size.height);
      created.setProgress(progress);
      if (engraving !== undefined) created.setEngraving(engraving);
      await created.drawn;
      if (scene !== created) return;
      canvas?.setAttribute("data-shown", "");
      // A imagem fica embaixo até a cena terminar de aparecer. Assim o fundo não pisca.
      await new Promise((done) => setTimeout(done, paused ? 0 : FADE));
      if (scene !== created) return;
      if (stills) stills.hidden = true;
      canvas?.setAttribute("data-ready", "");
      enter("scene");
    } catch {
      stopScene();
    }
  }

  function stopScene() {
    scene?.dispose();
    scene = undefined;
    canvas?.removeAttribute("data-shown");
    canvas?.removeAttribute("data-ready");
    if (stills) stills.hidden = false;
    enter("images");
    showStill();
  }

  function onFrame(now: number | undefined) {
    if (now === undefined) meter.pause();
    else if (forced() !== "3d" && meter.add(now) === "slow") stopScene();
  }

  /** Troca a imagem quando muda o momento ou a cor. A nova só entra depois de carregada. */
  function showStill() {
    if (mode === "scene" || !stills) return;
    const id = stillId();
    const key = `${id} ${dial}`;
    if (key === wanted) return;
    wanted = key;

    const picture = document.createElement("picture");
    picture.dataset.still = id;
    const image = document.createElement("img");
    for (const { media, src, srcset, sizes, width, height } of stillSources(id, dial)) {
      const target = media ? document.createElement("source") : image;
      if (target instanceof HTMLSourceElement) target.media = media ?? "";
      else Object.assign(target, { width, height, alt: "", src });
      target.sizes = sizes;
      target.srcset = srcset;
      picture.append(target);
    }
    const show = () => {
      if (wanted !== key) return;
      picture.dataset.entering = "";
      const before = [...stills.children] as HTMLElement[];
      stills.append(picture);
      // Lê o estilo para a transição partir do transparente.
      void getComputedStyle(picture).opacity;
      delete picture.dataset.entering;
      for (const old of before) {
        old.dataset.entering = "";
        setTimeout(() => old.remove(), paused ? 0 : FADE);
      }
    };
    image.decode().then(show, show);
  }

  canvas.addEventListener("webglcontextlost", (event) => {
    event.preventDefault();
    attempt++;
    stopScene();
  });
  canvas.addEventListener("webglcontextrestored", () => {
    if (meter.verdict !== "slow") void startScene();
  });
  document.addEventListener("visibilitychange", () => meter.pause());

  onMode(mode);
  afterFirstPaint(() => {
    if (canRun3d()) void startScene();
    else enter("images");
  });

  return {
    setProgress(value) {
      progress = value;
      scene?.setProgress(value);
      showStill();
    },
    setDial(value) {
      dial = value;
      scene?.setDial(value);
      showStill();
    },
    setPaused(value) {
      paused = value;
      scene?.setPaused(value);
    },
    setTime(value) {
      read = value;
      scene?.setTime(value);
    },
    resize(width, height) {
      size = { width, height };
      scene?.resize(width, height);
    },
  };
}

/** Para ver e testar cada versão: `?cena=3d` ou `?cena=imagens`. */
function forced(): string | null {
  return new URLSearchParams(location.search).get("cena");
}

function canRun3d(): boolean {
  const choice = forced();
  if (choice === "imagens") return false;
  if (choice === "3d") return webgl() !== null;
  // Sem placa de vídeo, o processador desenharia a poucos quadros por segundo e travaria a página.
  const context = webgl({ failIfMajorPerformanceCaveat: true });
  if (!context || isSoftware(context)) return false;
  const { connection } = navigator as Navigator & { connection?: { saveData?: boolean } };
  return !connection?.saveData && !matchMedia("(prefers-reduced-data: reduce)").matches;
}

function webgl(attributes?: WebGLContextAttributes): WebGL2RenderingContext | null {
  return document.createElement("canvas").getContext("webgl2", attributes);
}

/**
 * Alguns navegadores concedem o contexto por software sem avisar. O nome de quem desenha entrega.
 *
 * O Firefox já diz o nome em `RENDERER` e avisa no console quando alguém usa a extensão. Os outros
 * respondem só "WebKit WebGL" e precisam dela.
 */
function isSoftware(context: WebGL2RenderingContext): boolean {
  let renderer = String(context.getParameter(context.RENDERER));
  if (renderer === "WebKit WebGL") {
    const info = context.getExtension("WEBGL_debug_renderer_info");
    if (info) renderer = String(context.getParameter(info.UNMASKED_RENDERER_WEBGL));
  }
  return /swiftshader|llvmpipe|softpipe|software|basic render/i.test(renderer);
}

/** Espera a primeira pintura para a cena não disputar com o texto e a imagem. */
function afterFirstPaint(run: () => void): void {
  requestAnimationFrame(() => setTimeout(run, 0));
}
