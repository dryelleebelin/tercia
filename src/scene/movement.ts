/** Monta as peças do mecanismo em grupos que giram pelo calibre. */
import { Group, Mesh } from "three";
import { arborAngle, balanceAngle, leverAngle } from "@/domain/calibre/angles";
import { ARBORS, BALANCE, ESCAPEMENT, type Point } from "@/domain/calibre/calibre";
import { balance, lever, plateParts, rotorParts, trainParts } from "./geometry/movement";
import type { Materials } from "./materials";

export interface Movement {
  readonly train: Group;
  readonly balance: Group;
  readonly plate: Group;
  readonly rotor: Group;
  setTime(seconds: number): void;
}

/** Quanto a espiral abre e fecha quando o balanço gira um radiano. */
const BREATH = 0.03;

export function buildMovement(materials: Materials): Movement {
  const arbors = trainParts().map(({ arbor, brass, steel }) => {
    const group = groupAt(ARBORS[arbor].position);
    if (brass) group.add(new Mesh(brass, materials.brass));
    return { arbor, group: group.add(new Mesh(steel, materials.brushedSteel)) };
  });

  const leverParts = lever();
  const leverGroup = groupAt(ESCAPEMENT.palletPivot).add(
    new Mesh(leverParts.steel, materials.brushedSteel),
    new Mesh(leverParts.ruby, materials.ruby),
  );

  const balanceParts = balance();
  const balanceGroup = groupAt(BALANCE.position).add(
    new Mesh(balanceParts.brass, materials.brass),
    new Mesh(balanceParts.steel, materials.brushedSteel),
    new Mesh(balanceParts.ruby, materials.ruby),
  );
  const hairspring = new Mesh(balanceParts.hairspring, materials.blueSteel);
  hairspring.position.set(BALANCE.position.x, BALANCE.position.y, 0);

  const plate = plateParts();
  const rotor = rotorParts();
  return {
    train: new Group().add(...arbors.map(({ group }) => group), leverGroup),
    balance: new Group().add(balanceGroup, hairspring),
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
      leverGroup.rotation.z = leverAngle(seconds);
      const swing = balanceAngle(seconds);
      balanceGroup.rotation.z = swing;
      const breath = 1 + swing * BREATH;
      hairspring.scale.set(breath, breath, 1);
    },
  };
}

function groupAt({ x, y }: Point): Group {
  const group = new Group();
  group.position.set(x, y, 0);
  return group;
}
