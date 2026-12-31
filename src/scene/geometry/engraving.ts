import {
  CanvasTexture,
  Mesh,
  MeshStandardMaterial,
  PlaneGeometry,
  SRGBColorSpace,
  type Texture,
} from "three";
import { ENGRAVING, ENGRAVING_Z, glyphPlacements } from "../engraving";

const PIXELS = 620;
const [WIDTH, HEIGHT] = [3.3, 1.65];

/** A chapa transparente com o texto, voltada para as costas do relógio. */
export function engravingPlate(): { mesh: Mesh; write(text: string): void; dispose(): void } {
  const canvas = document.createElement("canvas");
  canvas.width = WIDTH * PIXELS;
  canvas.height = HEIGHT * PIXELS;
  const texture: Texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  const material = new MeshStandardMaterial({
    map: texture,
    transparent: true,
    metalness: 0,
    roughness: 0.9,
    depthWrite: false,
  });
  const geometry = new PlaneGeometry(WIDTH, HEIGHT).translate(0, -HEIGHT / 2, 0).rotateY(Math.PI);
  const mesh = new Mesh(geometry, material);
  mesh.position.z = ENGRAVING_Z;
  mesh.visible = false;

  return {
    mesh,
    write(text) {
      const context = canvas.getContext("2d");
      if (!context) return;
      context.clearRect(0, 0, canvas.width, canvas.height);
      // As maiúsculas da Saira ocupam cerca de 70% do tamanho da fonte.
      context.font = `600 ${(ENGRAVING.size / 0.7) * PIXELS}px "Saira", sans-serif`;
      context.textAlign = "center";
      const letters = [...text];
      const spacing = 0.012;
      const widths = letters.map((letter) => context.measureText(letter).width / PIXELS + spacing);
      glyphPlacements(widths).forEach(({ angle }, i) => {
        const letter = letters[i] ?? "";
        context.save();
        context.translate(canvas.width / 2, 0);
        context.rotate(-angle);
        const baseline = ENGRAVING.radius * PIXELS;
        // A borda de baixo do corte pega luz, e o fundo fica escuro.
        context.fillStyle = "rgb(255 236 190 / 0.85)";
        context.fillText(letter, 0, baseline + 5);
        context.fillStyle = "#140b02";
        context.fillText(letter, 0, baseline);
        context.restore();
      });
      mesh.visible = text !== "";
      texture.needsUpdate = true;
    },
    dispose() {
      geometry.dispose();
      material.dispose();
      texture.dispose();
    },
  };
}
