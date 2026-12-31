/**
 * Fotografa a cena nos cinco momentos e de costas, nas quatro cores, em pé e deitada, em duas larguras.
 *
 * Grava os arquivos em `public/relogio` e o recorte de cada um em `src/scene/stills.json`. Rode de
 * novo sempre que a cena, as poses ou as cores mudarem: `npm run images`.
 */
import { mkdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { chromium } from "@playwright/test";
import sharp, { type Region } from "sharp";
import { createServer } from "vite";
import type * as Dials from "../src/domain/dial/dials";
import type * as Moments from "../src/scene/moments";
import type * as Poses from "../src/scene/poses";
import type * as Stills from "../src/scene/stills";
import { drawShareImage } from "./share.ts";

const root = path.resolve(import.meta.dirname, "..");
/** Enquadramento de cada formato e o quanto a foto passa dele, em pixels. */
const FRAMES = {
  wide: { width: 1440, height: 900 },
  tall: { width: 780, height: 1600 },
} as const;
const OVERSCAN = 300;
const DENSITY = 1.75;
const MARGIN = 2;

const server = await createServer({
  root,
  configFile: false,
  logLevel: "error",
  resolve: { alias: { "@": path.join(root, "src") } },
  server: { port: 0 },
  cacheDir: path.join(root, "node_modules/.vite-stage"),
});
await server.listen();
const base = server.resolvedUrls?.local[0];
if (!base) throw new Error("O palco não abriu.");

const load = <T>(file: string) => server.ssrLoadModule(file) as Promise<T>;
const { MOMENTS } = await load<typeof Moments>("/src/scene/moments.ts");
const { DIAL_IDS, DIALS } = await load<typeof Dials>("/src/domain/dial/dials.ts");
const { cameraDistance, FOV } = await load<typeof Poses>("/src/scene/poses.ts");
const { STILL_FORMATS, STILL_IDS, STILL_TIME, STILL_WIDTHS, imageSize, stillPath, stillPose } =
  await load<typeof Stills>("/src/scene/stills.ts");

const browser = await chromium.launch(
  process.platform === "win32"
    ? { args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] }
    : {},
);

const output = path.join(root, "public/relogio");
await rm(output, { recursive: true, force: true });
await mkdir(output, { recursive: true });

const boxes: Record<string, Record<string, object>> = {};
let bytes = 0;

for (const format of STILL_FORMATS) {
  const { width, height } = FRAMES[format];
  const page = await browser.newPage({
    viewport: { width: width + 2 * OVERSCAN, height: height + 2 * OVERSCAN },
    deviceScaleFactor: DENSITY,
  });
  await page.goto(`${base}scripts/stage/index.html?overscan=${OVERSCAN}`);
  await page.waitForFunction(() => "pose" in window);
  boxes[format] = {};

  // A vista de costas fica por último: a cena não volta dela.
  for (const id of STILL_IDS) {
    const progress = MOMENTS.find((moment) => moment.id === id)?.at;
    const pose = stillPose(id, format);
    const halfHeight = cameraDistance(pose, width / height) * Math.tan((FOV * Math.PI) / 360);
    const unit = height / 2 / halfHeight;
    /** Centro do relógio na foto, em pixels CSS. */
    const center = {
      x: OVERSCAN + (width / 2) * (1 + pose.x),
      y: OVERSCAN + (height / 2) * (1 - pose.y),
    };
    let crop: Region | undefined;

    for (const dial of DIAL_IDS) {
      await page.evaluate((shot) => window.pose(shot), {
        ...(progress === undefined ? {} : { progress }),
        dial,
        seconds: STILL_TIME,
        transparent: true,
      });
      const photo = await page.screenshot({ omitBackground: true });
      // O recorte é o mesmo nas quatro cores: a peça não muda de tamanho.
      crop ??= await findCrop(photo);
      const box = {
        left: round((crop.left / DENSITY - center.x) / unit),
        top: round((crop.top / DENSITY - center.y) / unit),
        width: round(crop.width / DENSITY / unit),
        height: round(crop.height / DENSITY / unit),
      };
      boxes[format][id] = box;

      for (const target of STILL_WIDTHS[format]) {
        const info = await sharp(photo)
          .extract(crop)
          .resize({ ...imageSize(box, target), fit: "fill" })
          .webp({ quality: 82, alphaQuality: 90, effort: 6 })
          .toFile(path.join(root, "public", stillPath(format, id, dial, target)));
        bytes += info.size;
      }
    }
  }
  await page.close();
}

await drawShareImage(browser, root, DIALS.salmao);
await browser.close();
await server.close();
await writeFile(path.join(root, "src/scene/stills.json"), `${JSON.stringify(boxes, null, 2)}\n`);
console.log(`Imagens prontas em public/relogio: ${(bytes / 1024 / 1024).toFixed(1)} MB.`);

async function findCrop(photo: Buffer): Promise<Region> {
  const { info } = await sharp(photo)
    .trim({ threshold: 1, margin: MARGIN })
    .toBuffer({ resolveWithObject: true });
  return {
    left: -(info.trimOffsetLeft ?? 0),
    top: -(info.trimOffsetTop ?? 0),
    width: info.width,
    height: info.height,
  };
}

function round(value: number): number {
  return Math.round(value * 10_000) / 10_000;
}
