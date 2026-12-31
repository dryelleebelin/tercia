import {
  DirectionalLight,
  InstancedMesh,
  Mesh,
  NeutralToneMapping,
  PCFShadowMap,
  PMREMGenerator,
  PerspectiveCamera,
  Scene,
  WebGLRenderer,
} from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { DIALS, type DialId } from "@/domain/dial/dials";
import { createMaterials, createTints } from "./materials";
import { FOV, cameraDistance, layoutFor, poseAt } from "./poses";
import { buildWatch } from "./watch";

const MAX_PIXEL_RATIO = 1.75;
/** Direção do sol, a partir do relógio. */
const SUN = { x: -3, y: 5, z: 8 } as const;
/**
 * Luz de contorno, só com a caixa aberta. Fica atrás e de lado, no ponto que as chapas viradas de
 * lado refletem para a câmera. Sem ela, a platina e o rotor saem quase pretos.
 */
const KICKER = { x: 8.9, y: 2, z: -4.4 } as const;
const KICKER_INTENSITY = 1.1;

export interface WatchScene {
  /** Avanço da história, de 0 a 1. */
  setProgress(progress: number): void;
  setDial(dial: DialId): void;
  /** Recebe o relógio que a cena consulta a cada quadro, em segundos desde a meia-noite. */
  setTime(readSeconds: () => number): void;
  /** Pausada, a cena só desenha quando algo muda, e muda sem transição. */
  setPaused(paused: boolean): void;
  resize(width: number, height: number): void;
  dispose(): void;
}

export function createWatchScene(canvas: HTMLCanvasElement): WatchScene {
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, MAX_PIXEL_RATIO));
  renderer.toneMapping = NeutralToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;

  const scene = new Scene();
  const camera = new PerspectiveCamera(FOV, 1, 0.1, 200);
  const environment = createEnvironment(renderer);
  scene.environment = environment.texture;
  scene.environmentIntensity = 1.05;

  const materials = createMaterials();
  const tints = createTints(materials);
  const watch = buildWatch(materials);
  const sun = createSun();
  const kicker = new DirectionalLight("#ffffff", 0);
  scene.add(watch.root, sun, sun.target, kicker, kicker.target);

  let size = { width: 1, height: 1 };
  let target = 0;
  let progress = 0;
  let paused = false;
  let onScreen = true;
  let stale = true;
  let last = 0;
  let frame = 0;
  let readSeconds = () => 0;
  const pointer = { x: 0, y: 0 };

  function place() {
    const aspect = size.width / size.height;
    const layout = layoutFor(size.width, size.height);
    const pose = poseAt(progress, layout);
    const distance = cameraDistance(pose, aspect);
    const halfHeight = distance * Math.tan((FOV * Math.PI) / 360);
    watch.setSeparation(pose.separation, pose.turn, layout);
    const { root } = watch;
    root.position.set(pose.x * halfHeight * aspect, pose.y * halfHeight, 0);
    root.rotation.set(pose.pitch + pointer.y * 0.12, pose.yaw + pointer.x * 0.16, pose.roll);
    camera.position.z = distance;
    sun.target.position.copy(root.position);
    sun.position.copy(root.position).add(SUN);
    kicker.position.set(KICKER.x * (2 * pose.turn - 1), KICKER.y, KICKER.z).add(root.position);
    kicker.target.position.copy(root.position);
    kicker.intensity = KICKER_INTENSITY * pose.separation;
  }

  function draw(now: number) {
    frame = 0;
    const elapsed = Math.min(0.05, (now - last) / 1000);
    last = now;
    progress = paused ? target : approach(progress, target, elapsed * 7);
    const tinting = tints.step(paused ? 1 : Math.min(1, elapsed * 6));
    stale = false;
    place();
    watch.setTime(readSeconds());
    renderer.render(scene, camera);
    if (!paused || tinting) schedule();
  }

  function schedule() {
    if (frame === 0 && onScreen && !document.hidden && (!paused || stale))
      frame = requestAnimationFrame(draw);
  }

  function change() {
    stale = true;
    schedule();
  }

  function onPointerMove(event: PointerEvent) {
    if (paused || event.pointerType === "touch") return;
    pointer.x = event.clientX / innerWidth - 0.5;
    pointer.y = event.clientY / innerHeight - 0.5;
  }

  const visibility = new IntersectionObserver(([entry]) => {
    onScreen = entry?.isIntersecting ?? true;
    schedule();
  });
  visibility.observe(canvas);
  document.addEventListener("visibilitychange", schedule);
  addEventListener("pointermove", onPointerMove, { passive: true });

  return {
    setProgress(value) {
      target = Math.min(1, Math.max(0, value));
      change();
    },
    setDial(dial) {
      tints.aim(DIALS[dial]);
      change();
    },
    setTime(read) {
      readSeconds = read;
      change();
    },
    setPaused(value) {
      paused = value;
      if (paused) pointer.x = pointer.y = 0;
      change();
    },
    resize(width, height) {
      size = { width: Math.max(1, width), height: Math.max(1, height) };
      renderer.setSize(size.width, size.height, false);
      camera.aspect = size.width / size.height;
      camera.updateProjectionMatrix();
      change();
    },
    dispose() {
      cancelAnimationFrame(frame);
      onScreen = false;
      visibility.disconnect();
      document.removeEventListener("visibilitychange", schedule);
      removeEventListener("pointermove", onPointerMove);
      scene.traverse((object) => {
        if (object instanceof Mesh) object.geometry.dispose();
        if (object instanceof InstancedMesh) object.dispose();
      });
      materials.stripedSteel.map?.dispose();
      for (const material of Object.values(materials)) material.dispose();
      environment.dispose();
      sun.dispose();
      kicker.dispose();
      renderer.dispose();
    },
  };
}

function approach(from: number, to: number, amount: number): number {
  const next = from + (to - from) * Math.min(1, amount);
  return Math.abs(to - next) < 1e-5 ? to : next;
}

function createEnvironment(renderer: WebGLRenderer) {
  const generator = new PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  // Sem desfoque: com ele, o three deixa níveis da textura vazios e o Firefox reclama no console.
  const target = generator.fromScene(room);
  room.dispose();
  generator.dispose();
  return target;
}

function createSun(): DirectionalLight {
  const sun = new DirectionalLight("#ffffff", 2.2);
  sun.castShadow = true;
  const { shadow } = sun;
  shadow.mapSize.set(1024, 1024);
  shadow.radius = 4;
  shadow.bias = -0.0005;
  Object.assign(shadow.camera, {
    left: -1.9,
    right: 1.9,
    top: 1.9,
    bottom: -1.9,
    near: 1,
    far: 20,
  });
  return sun;
}
