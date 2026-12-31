/** Liga a rolagem à cena, aos textos e às etiquetas. */
import { secondsOfDay } from "@/domain/calibre/time";
import { WatchClock, type Speed } from "@/domain/calibre/watch-clock";
import { MOMENTS, momentAt, presence, snap, type MomentId } from "@/scene/moments";
import { STILL_TIME } from "@/scene/stills";
import { createLabels } from "./labels";
import { dial, paused } from "./state";
import { createWatchView, type ViewMode } from "./watch-view";

/** Fração do caminho que a cena anda por segundo em direção à rolagem. */
const DAMPING = 7;
const SETTLED = 1e-5;
/** Momentos em que o tempo pode correr. Fora deles, o relógio volta à hora da pessoa. */
const FAST_TIME: readonly MomentId[] = ["camadas", "balanco"];

function find<T extends HTMLElement>(root: ParentNode, selector: string): T {
  const element = root.querySelector<T>(selector);
  if (!element) throw new Error(`Falta ${selector} na história.`);
  return element;
}

export function startStory(root: HTMLElement): void {
  const stage = find(root, "[data-stage]");
  const pauseButton = find<HTMLButtonElement>(root, "[data-pause]");
  const pauseLabel = find(root, "[data-pause-label]");
  const speeds = find(root, "[data-speeds]");
  const localButton = find<HTMLButtonElement>(root, "[data-local]");
  const pausedNote = find(root, "[data-paused-note]");
  const texts = MOMENTS.map(({ id }) => ({ id, element: find(root, `[data-moment="${id}"]`) }));
  const links = MOMENTS.map(({ id }) => ({ id, element: find(root, `[data-jump="${id}"]`) }));

  const clock = new WatchClock(
    () => secondsOfDay(new Date()),
    () => performance.now() / 1000,
  );
  const labels = createLabels(stage);
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  const view = createWatchView(find(root, "[data-watch]"), onMode);
  let progress = target();
  let current: MomentId | undefined;
  let frame = 0;
  let last = 0;

  function target(): number {
    const range = root.offsetHeight - stage.clientHeight;
    const scrolled = -root.getBoundingClientRect().top;
    const value = range > 0 ? Math.min(1, Math.max(0, scrolled / range)) : 0;
    return paused.value ? snap(value) : value;
  }

  function step(now: number) {
    frame = 0;
    const elapsed = Math.min(0.05, (now - last) / 1000);
    last = now;
    const goal = target();
    const next = paused.value
      ? goal
      : progress + (goal - progress) * Math.min(1, elapsed * DAMPING);
    progress = Math.abs(goal - next) < SETTLED ? goal : next;
    show();
    if (progress !== goal) follow();
  }

  function follow() {
    if (frame === 0) frame = requestAnimationFrame(step);
  }

  function show() {
    for (const { id, element } of texts) {
      element.style.opacity = String(presence(id, progress));
    }
    const moment = momentAt(progress);
    if (moment !== current) enter(moment);
    labels.show(moment, progress);
    view.setProgress(progress);
  }

  function enter(moment: MomentId) {
    current = moment;
    root.dataset.current = moment;
    for (const { id, element } of texts) element.toggleAttribute("data-current", id === moment);
    for (const { id, element } of links) {
      if (id === moment) element.setAttribute("aria-current", "true");
      else element.removeAttribute("aria-current");
    }
    if (!FAST_TIME.includes(moment) && root.dataset.view === "scene") returnToLocal();
  }

  function showTime() {
    for (const input of speeds.querySelectorAll("input")) {
      input.checked = Number(input.value) === clock.speed;
    }
    localButton.hidden = clock.isLocal;
    speeds.hidden = paused.value;
    pausedNote.hidden = !paused.value || !clock.isLocal;
    labels.refresh();
  }

  function returnToLocal() {
    if (clock.isLocal) return;
    clock.returnToLocal();
    showTime();
    localButton.hidden = true;
  }

  function onMode(mode: ViewMode) {
    root.dataset.view = mode;
    // A cena entra com os ponteiros da imagem, e daí eles andam até a hora da pessoa.
    if (mode === "loading") clock.showAt(STILL_TIME);
    else returnToLocal();
    labels.refresh();
  }

  function showPaused(value: boolean) {
    document.documentElement.dataset.motion = value ? "paused" : "running";
    pauseLabel.textContent = value ? "Retomar movimento" : "Pausar movimento";
    clock.setPaused(value);
    view.setPaused(value);
    showTime();
    follow();
  }

  addEventListener("scroll", follow, { passive: true });
  new ResizeObserver(() => {
    view.resize(stage.clientWidth, stage.clientHeight);
    labels.refresh();
    follow();
  }).observe(stage);
  void document.fonts.ready.then(() => {
    labels.refresh();
    follow();
  });

  pauseButton.addEventListener("click", () => paused.set(!paused.value));
  calm.addEventListener("change", () => paused.set(calm.matches));
  speeds.addEventListener("change", (event) => {
    if (!(event.target instanceof HTMLInputElement)) return;
    clock.setSpeed(Number(event.target.value) as Speed);
    showTime();
    follow();
  });
  localButton.addEventListener("click", () => {
    returnToLocal();
    // O botão some. O foco vai para o controle que faz sentido, em vez de se perder.
    if (paused.value) pauseButton.focus();
    else speeds.querySelector<HTMLInputElement>("input:checked")?.focus();
    follow();
  });

  // Quem navega pelo teclado e chega a um controle escondido é levado até o momento dele.
  for (const { id, element } of texts) {
    element.addEventListener("focusin", () => {
      if (presence(id, target()) < 1) document.getElementById(id)?.scrollIntoView();
    });
  }

  view.setTime(() => clock.read());
  view.resize(stage.clientWidth, stage.clientHeight);
  paused.subscribe(showPaused);
  dial.subscribe((id) => view.setDial(id));
  show();
}
