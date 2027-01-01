import {
  BoxGeometry,
  CircleGeometry,
  Group,
  InstancedMesh,
  Mesh,
  type BufferGeometry,
  type Material,
  type Matrix4,
} from "three";
import { arborAngle } from "@/domain/calibre/angles";
import { ARBORS } from "@/domain/calibre/calibre";
import {
  DIAL_RADIUS,
  STRAP_BEND,
  bezel,
  caseMiddle,
  crown,
  crystal,
  stitches,
  strap,
} from "./geometry/case";
import { breathe } from "./breathe";
import { engravingPlate } from "./geometry/engraving";
import { dialBack, dialRings, hand, hourFrames, inkMarks } from "./geometry/face";
import { pin } from "./geometry/shapes";
import { LAYER_IDS, LAYER_Z, layerOffset, type LayerId } from "./layers";
import type { Materials } from "./materials";
import { buildMovement } from "./movement";
import type { Layout } from "./poses";

/** Quanto cada metade da pulseira corre para fora da tela quando a caixa abre. */
const STRAP_TRAVEL = 9;
/** Parte da abertura em que a pulseira já saiu. */
const STRAP_GONE = 0.45;
const CRYSTAL_OPACITY = 0.2;
const HIDDEN_WHEN_CLOSED = ["crystal", "train", "balance", "plate", "rotor"] as const;

export interface Watch {
  readonly root: Group;
  /** Abre a caixa, de 0 (fechada) a 1 (camadas separadas). */
  setSeparation(amount: number, turn: number, layout: Layout): void;
  /** Põe todas as peças móveis na posição da hora, em segundos desde a meia-noite. */
  setTime(seconds: number): void;
  /** Mostra como borrão o que se move depressa demais para o olho. */
  setBlurred(blurred: boolean): void;
  /** Giro do rotor, em radianos, a partir do repouso. */
  setRotor(angle: number): void;
  /** Grava um texto na massa do rotor. */
  engrave(text: string): void;
  dispose(): void;
}

export async function buildWatch(materials: Materials): Promise<Watch> {
  const root = new Group();
  const movement = await buildMovement(materials);
  await breathe();
  // Só a página da reserva grava. Na história, a chapa nem é criada.
  let engraving: ReturnType<typeof engravingPlate> | undefined;
  const layers: Record<LayerId, Group> = {
    crystal: new Group(),
    bezel: new Group(),
    hands: new Group(),
    dial: new Group(),
    case: new Group(),
    train: movement.train,
    balance: movement.balance,
    plate: movement.plate,
    rotor: movement.rotor,
  };
  root.add(...LAYER_IDS.map((id) => layers[id]));

  layers.case.add(
    new Mesh(caseMiddle(), materials.polishedSteel),
    new Mesh(crown(), materials.brushedSteel),
  );
  const straps = { wide: strapFor("wide", materials), tall: strapFor("tall", materials) };
  layers.case.add(straps.wide, straps.tall);
  await breathe();
  layers.bezel.add(new Mesh(bezel(), materials.polishedSteel));
  layers.crystal.add(new Mesh(crystal(), materials.crystal));

  const dial = new Mesh(new CircleGeometry(DIAL_RADIUS, 128), materials.dial);
  dial.receiveShadow = true;
  layers.dial.add(
    dial,
    new Mesh(dialBack(), materials.brushedSteel),
    new Mesh(dialRings(), materials.brushedSteel),
    instances(hourFrames(), materials.polishedSteel),
    instances(inkMarks(), materials.ink),
  );

  await breathe();
  const hour = castsShadow(hand(0.92, 0.056, 0.105, 0.03), materials.ink, -0.015);
  const minute = castsShadow(hand(1.4, 0.043, 0.09, 0.03), materials.ink, 0.03);
  const seconds = castsShadow(hand(0.36, 0.014, 0.045, 0.02), materials.seconds, -0.07);
  seconds.position.x = ARBORS.seconds.position.x;
  seconds.position.y = ARBORS.seconds.position.y;
  layers.hands.add(
    hour,
    minute,
    seconds,
    new Mesh(pin(0.052, 0.05, 0, 0, 0.055), materials.polishedSteel),
  );

  return {
    root,
    setSeparation(amount, turn, layout) {
      for (const id of LAYER_IDS) {
        layers[id].position.z = LAYER_Z[id] + layerOffset(id, amount, turn, layout);
      }
      const away = Math.min(1, amount / STRAP_GONE);
      for (const [id, halves] of Object.entries(straps)) {
        halves.visible = (id === "tall") === (layout === "tall") && away < 1;
        halves.children.forEach((half, i) => {
          half.position.y = (i === 0 ? 1 : -1) * away * away * STRAP_TRAVEL;
        });
      }
      materials.crystal.opacity = CRYSTAL_OPACITY * amount;
      // Com a caixa fechada, o mostrador cobre o mecanismo inteiro para quem olha de frente.
      for (const id of HIDDEN_WHEN_CLOSED) layers[id].visible = amount > 0 || turn > 0;
    },
    setTime(time) {
      hour.rotation.z = arborAngle("hour", time);
      minute.rotation.z = arborAngle("center", time);
      seconds.rotation.z = arborAngle("seconds", time);
      movement.setTime(time);
    },
    setBlurred: movement.setBlurred,
    setRotor(angle) {
      movement.rotor.rotation.z = angle;
    },
    engrave(text) {
      if (!engraving) {
        engraving = engravingPlate();
        movement.rotor.add(engraving.mesh);
      }
      engraving.write(text);
    },
    dispose() {
      engraving?.dispose();
    },
  };
}

function strapFor(layout: keyof typeof STRAP_BEND, materials: Materials): Group {
  const bend = STRAP_BEND[layout];
  const leather = strap(bend);
  const thread = stitches(bend);
  const half = (turn: number) => {
    const group = new Group().add(
      new Mesh(leather, materials.leather),
      new Mesh(thread, materials.thread),
    );
    group.rotation.z = turn;
    return group;
  };
  return new Group().add(half(0), half(Math.PI));
}

function castsShadow(geometry: BufferGeometry, material: Material, z: number): Mesh {
  const mesh = new Mesh(geometry, material);
  mesh.position.z = z;
  mesh.castShadow = true;
  return mesh;
}

function instances(matrices: readonly Matrix4[], material: Material): InstancedMesh {
  const mesh = new InstancedMesh(new BoxGeometry(1, 1, 1), material, matrices.length);
  matrices.forEach((matrix, i) => mesh.setMatrixAt(i, matrix));
  return mesh;
}
