/**
 * Mostra de perto o ponto em que duas peças se tocam, com as mesmas geometrias da cena. Serve para
 * conferir o encaixe a olho. O teste que prova o encaixe está em `calibre/outline.test.ts`.
 */
import {
  DirectionalLight,
  NeutralToneMapping,
  PMREMGenerator,
  PerspectiveCamera,
  Scene,
  WebGLRenderer,
} from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import {
  ARBORS,
  ESCAPEMENT,
  GEARS,
  MESHES,
  pitchRadius,
  type GearId,
  type Point,
} from "../../src/domain/calibre/calibre";
import { createMaterials } from "../../src/scene/materials";
import { buildMovement } from "../../src/scene/movement";

declare global {
  interface Window {
    /** `target` é a roda motora de um par ou `escapement`. `span` é a altura vista, na cena. */
    closeup: (target: string, seconds: number, span: number) => void;
  }
}

const canvas = document.querySelector("canvas");
if (!canvas) throw new Error("O palco precisa de um canvas.");

const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true });
renderer.setPixelRatio(devicePixelRatio);
renderer.setSize(innerWidth, innerHeight, false);
renderer.toneMapping = NeutralToneMapping;
const scene = new Scene();
scene.environmentIntensity = 0.55;
scene.environment = new PMREMGenerator(renderer).fromScene(new RoomEnvironment()).texture;
const sun = new DirectionalLight("#ffffff", 2.2);
sun.position.set(-6, 5, 3);
const movement = await buildMovement(createMaterials());
scene.add(sun, movement.train, movement.balance);
const camera = new PerspectiveCamera(12, innerWidth / innerHeight, 0.1, 50);

function contactOf(target: string): Point & { z: number } {
  if (target === "escapement") {
    const { palletPivot, z } = ESCAPEMENT;
    const { x, y } = ARBORS.escape.position;
    return { x: (x + palletPivot.x) / 2, y: (y + palletPivot.y) / 2, z };
  }
  const mesh = MESHES.find(({ driver }) => driver === target);
  if (!mesh) throw new Error(`Par desconhecido: ${target}`);
  const driver: GearId = mesh.driver;
  const a = ARBORS[GEARS[driver].arbor].position;
  const b = ARBORS[GEARS[mesh.driven].arbor].position;
  const k = pitchRadius(driver) / (pitchRadius(driver) + pitchRadius(mesh.driven));
  return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, z: GEARS[driver].z };
}

window.closeup = (target, seconds, span) => {
  const { x, y, z } = contactOf(target);
  const distance = span / 2 / Math.tan((camera.fov * Math.PI) / 360);
  movement.balance.visible = target === "escapement";
  movement.setTime(seconds);
  camera.position.set(x, y - distance * 0.1, z + distance);
  camera.lookAt(x, y, z);
  renderer.render(scene, camera);
};
