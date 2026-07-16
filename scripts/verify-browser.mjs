import { existsSync } from "node:fs";
import { mkdir } from "node:fs/promises";
import { homedir } from "node:os";
import path from "node:path";
import { chromium } from "playwright-core";

const url = process.env.GAME_URL ?? "http://127.0.0.1:5173/";
const artifactDir = process.env.VERIFY_ARTIFACT_DIR ?? "/Users/zmx/tmp/work/games/wfwt/verify";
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
const results = {};

try {
  results.desktop = await verifyViewport("desktop", { width: 1280, height: 720 });
  results.mobile = await verifyViewport("mobile", { width: 390, height: 844 });
  console.log(
    JSON.stringify(
      {
        url,
        screenshots: {
          desktop: path.join(artifactDir, "desktop.png"),
          mobile: path.join(artifactDir, "mobile.png"),
        },
        results,
      },
      null,
      2,
    ),
  );
} finally {
  await browser.close();
}

async function verifyViewport(name, viewport) {
  const context = await browser.newContext({
    viewport,
    deviceScaleFactor: name === "mobile" ? 3 : 1,
    isMobile: name === "mobile",
    hasTouch: name === "mobile",
  });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    const text = message.text();
    if (
      message.type() === "error" &&
      !text.includes("cpmstar.com") &&
      !text.includes("adviewas3.swf") &&
      !text.includes("Failed to load resource: net::ERR_FAILED") &&
      !text.includes("Failed to load resource: net::ERR_CONNECTION_CLOSED")
    ) {
      errors.push(text);
    }
  });
  page.on("requestfailed", (request) => {
    const failedUrl = request.url();
    const failureText = request.failure()?.errorText ?? "request failed";
    if (
      !failedUrl.includes("cpmstar.com") &&
      !failedUrl.includes("adviewas3.swf") &&
      !(failedUrl.includes("ruffle_web_bg.wasm") && failureText.includes("ERR_CONNECTION_CLOSED"))
    ) {
      errors.push(`${failedUrl}: ${failureText}`);
    }
  });

  const targetUrl = new URL(url);
  targetUrl.searchParams.set("_verify", `${name}-${Date.now()}`);
  await page.goto(targetUrl.toString(), { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => typeof window.RufflePlayer?.newest === "function", null, { timeout: 75_000 });
  await page.waitForFunction(
    () => {
      const canvas = document.querySelector("#game-canvas canvas");
      return (
        canvas instanceof HTMLCanvasElement &&
        canvas.width > 0 &&
        canvas.height > 0 &&
        window.__WFWT_DEBUG__?.hasInputInjection?.() === true
      );
    },
    null,
    { timeout: 75_000 },
  );
  await page.waitForTimeout(4_000);

  const state = await page.evaluate(() => {
    const stage = document.querySelector("#game-canvas");
    const canvas = document.querySelector("#game-canvas canvas");
    const touchControls = document.querySelector("#touch-controls");
    const fireTouchPad = document.querySelector("#fire-touch-pad");
    const waterTouchPad = document.querySelector("#water-touch-pad");
    const stageRect = stage?.getBoundingClientRect();
    const canvasRect = canvas?.getBoundingClientRect();
    return {
      title: document.querySelector("#current-title")?.textContent,
      ruffleReady: typeof window.RufflePlayer?.newest === "function",
      inputInjectionReady: window.__WFWT_DEBUG__?.hasInputInjection?.() ?? false,
      stage: stageRect ? { width: stageRect.width, height: stageRect.height } : null,
      canvas: canvasRect ? { width: canvasRect.width, height: canvasRect.height } : null,
      canvasPixels: canvas ? { width: canvas.width, height: canvas.height } : null,
      devicePixelRatio: window.devicePixelRatio,
      touchControls: touchControls
        ? {
            display: window.getComputedStyle(touchControls).display,
            fireHidden: fireTouchPad?.hidden ?? null,
            waterHidden: waterTouchPad?.hidden ?? null,
          }
        : null,
      activeTemple: document.querySelector(".temple-button.active .temple-name")?.textContent,
    };
  });

  if (
    !state.ruffleReady ||
    !state.inputInjectionReady ||
    !state.stage ||
    !state.canvas ||
    !state.canvasPixels ||
    !state.touchControls
  ) {
    throw new Error(`${name} Ruffle player missing: ${JSON.stringify(state)}`);
  }
  if (state.stage.width < 300 || state.stage.height < 240 || state.canvas.width < 300 || state.canvas.height < 240) {
    throw new Error(`${name} Ruffle player too small: ${JSON.stringify(state)}`);
  }
  if (
    state.canvasPixels.width < state.canvas.width * state.devicePixelRatio * 0.9 ||
    state.canvasPixels.height < state.canvas.height * state.devicePixelRatio * 0.9
  ) {
    throw new Error(`${name} Ruffle backing pixels too small: ${JSON.stringify(state)}`);
  }
  if (
    name === "mobile" &&
    (state.touchControls.display === "none" || state.touchControls.fireHidden || state.touchControls.waterHidden)
  ) {
    throw new Error(`${name} touch controls missing: ${JSON.stringify(state)}`);
  }
  if (errors.length > 0) {
    throw new Error(`${name} browser errors: ${errors.join(" | ")}`);
  }

  await page.screenshot({ path: path.join(artifactDir, `${name}.png`), fullPage: true });
  await context.close();
  return state;
}
