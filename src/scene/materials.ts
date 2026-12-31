import {
  Color,
  DataTexture,
  DoubleSide,
  LinearFilter,
  LinearMipmapLinearFilter,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  NoBlending,
  RepeatWrapping,
  SRGBColorSpace,
  ShadowMaterial,
} from "three";
import type { Dial } from "@/domain/dial/dials";

export type Materials = ReturnType<typeof createMaterials>;

/** Listras polidas de Genebra: faixas que clareiam no meio. Repetem a cada unidade da textura. */
function stripes(): DataTexture {
  const width = 64;
  const pixels = new Uint8Array(width * 4);
  for (let i = 0; i < width; i++) {
    const t = (i + 0.5) / width;
    const light = 119 + 136 * (1 - Math.abs(2 * t - 1));
    pixels.set([light, light, light, 255], i * 4);
  }
  const texture = new DataTexture(pixels, width, 1);
  texture.colorSpace = SRGBColorSpace;
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = 8;
  // As coordenadas da chapa são as da cena.
  texture.repeat.set(4.8, 1);
  texture.needsUpdate = true;
  return texture;
}

/** Peça rápida demais para o olho: translúcida e sem esconder o que está atrás. */
function veil(color: string, opacity: number): MeshStandardMaterial {
  return new MeshStandardMaterial({
    color,
    metalness: 0.6,
    roughness: 0.6,
    transparent: true,
    opacity,
    depthWrite: false,
  });
}

export function createMaterials() {
  return {
    polishedSteel: new MeshPhysicalMaterial({
      color: "#d9dce0",
      metalness: 1,
      roughness: 0.16,
      clearcoat: 0.4,
    }),
    brushedSteel: new MeshStandardMaterial({ color: "#c9ccd1", metalness: 1, roughness: 0.42 }),
    brass: new MeshStandardMaterial({ color: "#e6b25a", metalness: 1, roughness: 0.28 }),
    blueSteel: new MeshStandardMaterial({ color: "#1c3fc4", metalness: 0.9, roughness: 0.25 }),
    ruby: new MeshPhysicalMaterial({ color: "#e0134f", roughness: 0.1, clearcoat: 1 }),
    stripedSteel: new MeshStandardMaterial({
      color: "#cfd3da",
      metalness: 1,
      roughness: 0.34,
      map: stripes(),
    }),
    steelVeil: veil("#c9ccd1", 0.4),
    brassVeil: veil("#e6b25a", 0.3),
    leather: new MeshStandardMaterial({ roughness: 0.75 }),
    thread: new MeshStandardMaterial({ roughness: 0.9 }),
    ink: new MeshStandardMaterial({ metalness: 0.7, roughness: 0.3 }),
    // Sem luz nem mapa de tons: o contraste medido na cor é o que chega à tela.
    seconds: new MeshBasicMaterial({ toneMapped: false }),
    /**
     * O mostrador é um recorte. Ele grava transparência no canvas, e o que se vê é o fundo da
     * própria página: as duas cores são a mesma por construção, inclusive durante a troca. Só a
     * sombra dos ponteiros aparece, em preto translúcido. Para isso, `NoBlending` precisa de cor
     * preta, porque o canvas espera a cor já multiplicada pela transparência.
     */
    dial: new ShadowMaterial({
      color: "#000000",
      opacity: 0.26,
      blending: NoBlending,
      toneMapped: false,
    }),
    crystal: new MeshPhysicalMaterial({
      color: "#ffffff",
      transparent: true,
      opacity: 0,
      roughness: 0,
      clearcoat: 1,
      side: DoubleSide,
      depthWrite: false,
    }),
  };
}

interface Tint {
  readonly color: Color;
  readonly target: Color;
}

/** As partes que acompanham a cor escolhida. */
export function createTints(materials: Materials) {
  const tint = (material: { color: Color }): Tint => ({
    color: material.color,
    target: new Color(),
  });
  const leather = tint(materials.leather);
  const thread = tint(materials.thread);
  const ink = tint(materials.ink);
  const seconds = tint(materials.seconds);
  const all = [leather, thread, ink, seconds];

  return {
    aim(dial: Dial) {
      // A luz ambiente clareia o couro. Escurecer a base devolve a cor da tinta.
      leather.target.set(dial.ink).multiplyScalar(0.7);
      ink.target.set(dial.ink);
      thread.target.set(dial.ink).lerp(new Color(dial.background), 0.45);
      seconds.target.set(dial.seconds);
    },
    /** Aproxima as cores do destino. Devolve se ainda falta caminho. */
    step(amount: number): boolean {
      let moving = false;
      for (const { color, target } of all) {
        color.lerp(target, amount);
        const left =
          Math.abs(color.r - target.r) +
          Math.abs(color.g - target.g) +
          Math.abs(color.b - target.b);
        if (left < 0.002) color.copy(target);
        else moving = true;
      }
      return moving;
    },
  };
}
