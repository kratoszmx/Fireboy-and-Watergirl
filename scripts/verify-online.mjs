import { existsSync } from "node:fs";
import { mkdir } from "node:fs/promises";
import { homedir } from "node:os";
import path from "node:path";
import { chromium } from "playwright-core";

const url = process.env.GAME_URL ?? "http://127.0.0.1:3000/";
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

const browser = await chromium.launch({
  executablePath,
  headless: true,
  args: ["--autoplay-policy=no-user-gesture-required"],
});

const logs = [];

try {
  const hostContext = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const guestContext = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const host = await hostContext.newPage();
  const guest = await guestContext.newPage();

  for (const [name, page] of [
    ["host", host],
    ["guest", guest],
  ]) {
    page.on("console", (message) => {
      const text = message.text();
      if (
        message.type() === "error" &&
        !text.includes("cpmstar.com") &&
        !text.includes("adviewas3.swf") &&
        !text.includes("Failed to load resource: net::ERR_FAILED") &&
        !text.includes("Failed to load resource: net::ERR_CONNECTION_CLOSED")
      ) {
        logs.push(`${name}:${message.type()}:${text}`);
      }
    });
    page.on("pageerror", (error) => logs.push(`${name}:pageerror:${error.message}`));
  }

  const hostUrl = new URL(url);
  hostUrl.searchParams.set("_verify_online", `host-${Date.now()}`);
  await host.goto(hostUrl.toString(), { waitUntil: "domcontentloaded" });
  await host.waitForFunction(() => window.__WFWT_DEBUG__?.hasInputInjection?.() === true, null, {
    timeout: 45_000,
  });
  await host.click("#online-details summary");
  await host.waitForSelector("#create-room", { state: "visible", timeout: 5_000 });
  await host.click("#create-room");
  await host.waitForFunction(
    () => window.__WFWT_DEBUG__?.getMode?.() === "host" && !!window.__WFWT_DEBUG__?.getRoomId?.(),
    null,
    { timeout: 15_000 },
  );
  const roomId = await host.evaluate(() => window.__WFWT_DEBUG__.getRoomId());
  await host.waitForSelector("#game-canvas canvas", { timeout: 15_000 });

  const guestUrl = new URL(url);
  guestUrl.searchParams.set("room", roomId);
  guestUrl.searchParams.set("_verify_online", `guest-${Date.now()}`);
  await guest.goto(guestUrl.toString(), { waitUntil: "domcontentloaded" });
  await guest.waitForFunction(() => window.__WFWT_DEBUG__?.getMode?.() === "guest", null, {
    timeout: 15_000,
  });
  await guest.waitForSelector("#remote-video", { timeout: 15_000 });
  await guest.waitForFunction(
    () => {
      const video = document.querySelector("#remote-video");
      return video && video.srcObject && video.readyState >= 2;
    },
    null,
    { timeout: 60_000 },
  );
  await guest.waitForFunction(() => window.__WFWT_DEBUG__?.getPeerState?.() === "connected", null, {
    timeout: 30_000,
  });
  await host.waitForFunction(() => window.__WFWT_DEBUG__?.getPeerState?.() === "connected", null, {
    timeout: 30_000,
  });

  await guest.keyboard.down("KeyD");
  await guest.waitForTimeout(200);
  await guest.keyboard.up("KeyD");

  const state = {
    url,
    roomId,
    host: await host.evaluate(() => ({
      mode: window.__WFWT_DEBUG__.getMode(),
      roomId: window.__WFWT_DEBUG__.getRoomId(),
      peerState: window.__WFWT_DEBUG__.getPeerState(),
      injection: window.__WFWT_DEBUG__.hasInputInjection(),
      touch: {
        fireHidden: document.querySelector("#fire-touch-pad")?.hidden ?? null,
        waterHidden: document.querySelector("#water-touch-pad")?.hidden ?? null,
      },
    })),
    guest: await guest.evaluate(() => {
      const video = document.querySelector("#remote-video");
      return {
        mode: window.__WFWT_DEBUG__.getMode(),
        roomId: window.__WFWT_DEBUG__.getRoomId(),
        peerState: window.__WFWT_DEBUG__.getPeerState(),
        videoReadyState: video?.readyState ?? null,
        videoWidth: video?.videoWidth ?? null,
        videoHeight: video?.videoHeight ?? null,
        touch: {
          fireHidden: document.querySelector("#fire-touch-pad")?.hidden ?? null,
          waterHidden: document.querySelector("#water-touch-pad")?.hidden ?? null,
        },
      };
    }),
    screenshots: {
      host: path.join(artifactDir, "online-host.png"),
      guest: path.join(artifactDir, "online-guest.png"),
    },
    logs,
  };

  if (logs.length > 0) {
    throw new Error(`Online browser errors: ${logs.join(" | ")}`);
  }
  if (state.host.touch.fireHidden || !state.host.touch.waterHidden) {
    throw new Error(`Host touch controls wrong: ${JSON.stringify(state.host.touch)}`);
  }
  if (!state.guest.touch.fireHidden || state.guest.touch.waterHidden) {
    throw new Error(`Guest touch controls wrong: ${JSON.stringify(state.guest.touch)}`);
  }

  await host.screenshot({ path: state.screenshots.host, fullPage: true });
  await guest.screenshot({ path: state.screenshots.guest, fullPage: true });
  console.log(JSON.stringify(state, null, 2));

  await hostContext.close();
  await guestContext.close();
} finally {
  await browser.close();
}
