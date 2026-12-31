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
import { dialBack, dialRings, hand, hourFrames, inkMarks } from "./geometry/face";
import { pin } from "./geometry/shapes";
import type { Materials } from "./materials";
import type { Layout } from "./poses";

/** Altura de cada camada com a caixa fechada. */
const Z = { crystal: 0.35, bezel: 0.3, dial: 0.1, hands: 0.2 } as const;

export interface Watch {
  readonly root: Group;
  setLayout(layout: Layout): void;
  /** Põe todas as peças móveis na posição da hora, em segundos desde a meia-noite. */
  setTime(seconds: number): void;
}

export function buildWatch(materials: Materials): Watch {
  const root = new Group();
  const layer = (z: number) => {
    const group = new Group();
    group.position.z = z;
    root.add(group);
    return group;
  };

  const caseLayer = layer(0);
  caseLayer.add(
    new Mesh(caseMiddle(), materials.polishedSteel),
    new Mesh(crown(), materials.brushedSteel),
  );
  const straps = { wide: strapFor("wide", materials), tall: strapFor("tall", materials) };
  caseLayer.add(straps.wide, straps.tall);
  layer(Z.bezel).add(new Mesh(bezel(), materials.polishedSteel));
  layer(Z.crystal).add(new Mesh(crystal(), materials.crystal));

  const dial = new Mesh(new CircleGeometry(DIAL_RADIUS, 128), materials.dial);
  dial.receiveShadow = true;
  layer(Z.dial).add(
    dial,
    new Mesh(dialBack(), materials.brushedSteel),
    new Mesh(dialRings(), materials.brushedSteel),
    instances(hourFrames(), materials.polishedSteel),
    instances(inkMarks(), materials.ink),
  );

  const hands = layer(Z.hands);
  const hour = castsShadow(hand(0.92, 0.056, 0.105, 0.03), materials.ink, -0.015);
  const minute = castsShadow(hand(1.4, 0.043, 0.09, 0.03), materials.ink, 0.03);
  const seconds = castsShadow(hand(0.36, 0.014, 0.045, 0.02), materials.seconds, -0.07);
  seconds.position.x = ARBORS.seconds.position.x;
  seconds.position.y = ARBORS.seconds.position.y;
  hands.add(
    hour,
    minute,
    seconds,
    new Mesh(pin(0.052, 0.05, 0, 0, 0.055), materials.polishedSteel),
  );

  return {
    root,
    setLayout(layout) {
      straps.wide.visible = layout === "wide";
      straps.tall.visible = layout === "tall";
    },
    setTime(time) {
      hour.rotation.z = arborAngle("hour", time);
      minute.rotation.z = arborAngle("center", time);
      seconds.rotation.z = arborAngle("seconds", time);
    },
  };
}

function strapFor(layout: Layout, materials: Materials): Group {
  const bend = STRAP_BEND[layout];
  return new Group().add(
    new Mesh(strap(bend), materials.leather),
    new Mesh(stitches(bend), materials.thread),
  );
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
