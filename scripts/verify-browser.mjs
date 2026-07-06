import { existsSync } from "node:fs";
import { mkdir } from "node:fs/promises";
import { homedir } from "node:os";
import path from "node:path";
import { chromium } from "playwright-core";

const url = process.env.GAME_URL ?? "http://127.0.0.1:5173/";
const artifactDir = process.env.VERIFY_ARTIFACT_DIR ?? "/Users/zmx/tmp/wfwt-game-verify";
const executablePath =
  process.env.CHROMIUM_PATH ??
  path.join(
    homedir(),
    "Library/Caches/ms-playwright/chromium-1223/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing",
  );

if (!existsSync(executablePath)) {
  throw new Error(`Chromium executable not found: ${executablePath}`);
}

await mkdir(artifactDir, { recursive: true });

const browser = await chromium.launch({ executablePath, headless: true });

try {
  const desktop = await verifyViewport("desktop", { width: 1280, height: 720 }, async (page) => {
    const before = await canvasFingerprint(page);
    await page.keyboard.down("ArrowRight");
    await page.waitForTimeout(650);
    await page.keyboard.up("ArrowRight");
    const after = await canvasFingerprint(page);
    return { inputDelta: Math.abs(after.hash - before.hash) };
  });

  const mobile = await verifyViewport("mobile", { width: 390, height: 844 }, async (page) => {
    const before = await canvasFingerprint(page);
    const point = await page.evaluate(() => {
      const canvas = document.querySelector("canvas");
      if (!(canvas instanceof HTMLCanvasElement)) {
        throw new Error("canvas missing");
      }
      const rect = canvas.getBoundingClientRect();
      return {
        x: rect.left + (1198 / 1280) * rect.width,
        y: rect.top + (636 / 720) * rect.height,
      };
    });
    await page.mouse.move(point.x, point.y);
    await page.mouse.down();
    await page.waitForTimeout(650);
    await page.mouse.up();
    const after = await canvasFingerprint(page);
    return { inputDelta: Math.abs(after.hash - before.hash) };
  });

  console.log(
    JSON.stringify(
      {
        url,
        screenshots: {
          desktop: path.join(artifactDir, "desktop.png"),
          mobile: path.join(artifactDir, "mobile.png"),
        },
        results: { desktop, mobile },
      },
      null,
      2,
    ),
  );
} finally {
  await browser.close();
}

async function verifyViewport(name, viewport, interaction) {
  const context = await browser.newContext({
    viewport,
    deviceScaleFactor: name === "mobile" ? 3 : 1,
    isMobile: name === "mobile",
    hasTouch: name === "mobile",
  });
  const page = await context.newPage();
  page.on("pageerror", (error) => {
    throw error;
  });
  await page.goto(url, { waitUntil: "networkidle" });
  await page.waitForSelector("canvas");
  await page.waitForTimeout(800);

  const stats = await canvasStats(page);
  if (stats.uniqueColors < 30 || stats.nonTransparentRatio < 0.95) {
    throw new Error(`${name} canvas looks blank: ${JSON.stringify(stats)}`);
  }

  const interactionResult = await interaction(page);
  const minInputDelta = name === "mobile" ? 5_000 : 10_000;
  if (interactionResult.inputDelta < minInputDelta) {
    throw new Error(`${name} input did not visibly change the canvas: ${JSON.stringify(interactionResult)}`);
  }

  const screenshot = path.join(artifactDir, `${name}.png`);
  await page.screenshot({ path: screenshot, fullPage: true });
  await context.close();
  return { ...stats, ...interactionResult };
}

async function canvasStats(page) {
  return page.evaluate(() => {
    const canvas = document.querySelector("canvas");
    if (!(canvas instanceof HTMLCanvasElement)) {
      throw new Error("canvas missing");
    }
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) {
      throw new Error("2d canvas context missing");
    }
    const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    const colors = new Set();
    let nonTransparent = 0;
    let samples = 0;
    for (let i = 0; i < data.length; i += 4 * 16) {
      samples += 1;
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      const a = data[i + 3];
      if (a > 12) {
        nonTransparent += 1;
      }
      colors.add(`${r},${g},${b},${a}`);
    }
    return {
      width: canvas.width,
      height: canvas.height,
      uniqueColors: colors.size,
      nonTransparentRatio: nonTransparent / samples,
    };
  });
}

async function canvasFingerprint(page) {
  return page.evaluate(() => {
    const canvas = document.querySelector("canvas");
    if (!(canvas instanceof HTMLCanvasElement)) {
      throw new Error("canvas missing");
    }
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) {
      throw new Error("2d canvas context missing");
    }
    const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    let hash = 0;
    for (let i = 0; i < data.length; i += 4 * 24) {
      hash = (hash + data[i] * 3 + data[i + 1] * 5 + data[i + 2] * 7 + data[i + 3] * 11) % 1_000_000_007;
    }
    return { hash };
  });
}
