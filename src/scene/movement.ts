/** Monta as peças do mecanismo em grupos que giram pelo calibre. */
import { Group, Mesh } from "three";
import { arborAngle, balanceAngle, leverAngle } from "@/domain/calibre/angles";
import { ARBORS, BALANCE, ESCAPEMENT, type ArborId, type Point } from "@/domain/calibre/calibre";
import {
  balance,
  blurredParts,
  escapeWheel,
  lever,
  plateParts,
  rotorParts,
  trainParts,
} from "./geometry/movement";
import { breathe } from "./breathe";
import type { Materials } from "./materials";

export interface Movement {
  readonly train: Group;
  readonly balance: Group;
  readonly plate: Group;
  readonly rotor: Group;
  setTime(seconds: number): void;
  /** Troca a roda de escape e o balanço por discos borrados, quando o tempo corre depressa. */
  setBlurred(blurred: boolean): void;
}

/** Quanto a espiral abre e fecha quando o balanço gira um radiano. */
const BREATH = 0.03;

export async function buildMovement(materials: Materials): Promise<Movement> {
  const arbors: { arbor: ArborId; group: Group }[] = [];
  for (const { arbor, brass, steel } of trainParts()) {
    const group = groupAt(ARBORS[arbor].position);
    if (brass) group.add(new Mesh(brass, materials.brass));
    arbors.push({ arbor, group: group.add(new Mesh(steel, materials.brushedSteel)) });
    await breathe();
  }

  const leverParts = lever();
  const leverGroup = groupAt(ESCAPEMENT.palletPivot).add(
    new Mesh(leverParts.steel, materials.brushedSteel),
    new Mesh(leverParts.ruby, materials.ruby),
  );

  await breathe();
  const balanceParts = balance();
  const balanceGroup = groupAt(BALANCE.position).add(
    new Mesh(balanceParts.brass, materials.brass),
    new Mesh(balanceParts.steel, materials.brushedSteel),
    new Mesh(balanceParts.ruby, materials.ruby),
  );
  const hairspring = new Mesh(balanceParts.hairspring, materials.blueSteel);
  hairspring.position.set(BALANCE.position.x, BALANCE.position.y, 0);

  await breathe();
  const escape = groupAt(ARBORS.escape.position).add(
    new Mesh(escapeWheel(), materials.brushedSteel),
  );
  const blurred = blurredParts();
  const escapeBlur = groupAt(ARBORS.escape.position).add(
    new Mesh(blurred.escape.rim, materials.brushedSteel),
    new Mesh(blurred.escape.veil, materials.steelVeil),
  );
  const balanceBlur = groupAt(BALANCE.position).add(
    new Mesh(blurred.balance.rim, materials.brass),
    new Mesh(blurred.balance.veil, materials.brassVeil),
  );
  escapeBlur.visible = balanceBlur.visible = false;
  let isBlurred = false;

  await breathe();
  const plate = plateParts();
  await breathe();
  const rotor = rotorParts();
  return {
    train: new Group().add(...arbors.map(({ group }) => group), leverGroup, escape, escapeBlur),
    balance: new Group().add(balanceGroup, balanceBlur, hairspring),
    plate: new Group().add(
      new Mesh(plate.striped, materials.stripedSteel),
      new Mesh(plate.steel, materials.brushedSteel),
      new Mesh(plate.blue, materials.blueSteel),
      new Mesh(plate.slots, materials.ink),
      new Mesh(plate.ruby, materials.ruby),
    ),
    rotor: new Group().add(
      new Mesh(rotor.brass, materials.brass),
      new Mesh(rotor.striped, materials.stripedSteel),
      new Mesh(rotor.steel, materials.polishedSteel),
    ),
    setTime(seconds) {
      for (const { arbor, group } of arbors) group.rotation.z = arborAngle(arbor, seconds);
      escape.rotation.z = arborAngle("escape", seconds);
      // Borradas, a âncora e a espiral ficam no meio do curso.
      leverGroup.rotation.z = isBlurred ? 0 : leverAngle(seconds);
      const swing = isBlurred ? 0 : balanceAngle(seconds);
      balanceGroup.rotation.z = swing;
      const breath = 1 + swing * BREATH;
      hairspring.scale.set(breath, breath, 1);
    },
    setBlurred(value) {
      isBlurred = value;
      escape.visible = balanceGroup.visible = !value;
      escapeBlur.visible = balanceBlur.visible = value;
    },
  };
}

function groupAt({ x, y }: Point): Group {
  const group = new Group();
  group.position.set(x, y, 0);
  return group;
}
