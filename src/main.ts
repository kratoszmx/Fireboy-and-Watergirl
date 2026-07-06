import "./styles.css";

type TempleId = "forest" | "light" | "ice" | "crystal";

type RufflePlayerElement = HTMLElement & {
  ruffle: () => {
    load: (options: { url: string; base?: string; allowScriptAccess?: boolean }) => Promise<void> | void;
  };
};

declare global {
  interface Window {
    RufflePlayer?: {
      config?: Record<string, unknown>;
      newest?: () => {
        createPlayer: () => RufflePlayerElement;
      };
    };
  }
}

const TEMPLES: Array<{ id: TempleId; name: string; levels: string; tone: string; detail: string }> = [
  {
    id: "forest",
    name: "Forest Temple",
    levels: "32 levels",
    tone: "#4d8d35",
    detail: "Original forest puzzles, fire, water, green goo, diamonds, doors.",
  },
  {
    id: "light",
    name: "Light Temple",
    levels: "41 levels",
    tone: "#d7a629",
    detail: "Mirrors and beams with the same two-player controls.",
  },
  {
    id: "ice",
    name: "Ice Temple",
    levels: "41 levels",
    tone: "#58b7d0",
    detail: "Slippery surfaces, ice physics, and temple timing.",
  },
  {
    id: "crystal",
    name: "Crystal Temple",
    levels: "4 levels",
    tone: "#8664c5",
    detail: "Portal-focused late-game temple.",
  },
];

const app = document.querySelector<HTMLDivElement>("#game");
if (!app) throw new Error("#game root missing");

window.RufflePlayer = window.RufflePlayer || {};
window.RufflePlayer.config = {
  autoplay: "on",
  unmuteOverlay: "hidden",
  splashScreen: false,
  contextMenu: "off",
  showSwfDownload: false,
  warnOnUnsupportedContent: false,
  letterbox: "fullscreen",
  scale: "showAll",
  quality: "high",
  wmode: "direct",
  logLevel: "error",
};

app.innerHTML = `
  <section class="shell" aria-label="Fireboy and Watergirl original SWF launcher">
    <header class="topbar">
      <div>
        <div class="brand">Fireboy & Watergirl</div>
        <div class="subline">Ruffle + original SWF runtime</div>
      </div>
      <div class="controls-copy">Fireboy: Arrow Keys · Watergirl: W A D</div>
    </header>
    <main class="layout">
      <aside class="temple-panel" aria-label="Temple selection">
        <div class="panel-title">Temples</div>
        <div class="temple-list">
          ${TEMPLES.map(
            (temple) => `
              <button class="temple-button" data-temple="${temple.id}" style="--tone:${temple.tone}">
                <span class="temple-name">${temple.name}</span>
                <span class="temple-levels">${temple.levels}</span>
                <span class="temple-detail">${temple.detail}</span>
              </button>
            `,
          ).join("")}
        </div>
      </aside>
      <section class="player-shell">
        <div class="player-toolbar">
          <button id="back-to-select" class="tool-button" type="button">Temples</button>
          <div id="current-title" class="current-title">Forest Temple</div>
          <button id="reload-game" class="tool-button" type="button">Reload</button>
        </div>
        <div id="ruffle-stage" class="ruffle-stage" tabindex="0" aria-label="Game stage"></div>
        <div class="hintbar">
          Click inside the game once if keyboard input is not captured. The original menu is inside the Flash game.
        </div>
      </section>
    </main>
  </section>
`;

const stage = document.querySelector<HTMLDivElement>("#ruffle-stage")!;
const title = document.querySelector<HTMLDivElement>("#current-title")!;
const backButton = document.querySelector<HTMLButtonElement>("#back-to-select")!;
const reloadButton = document.querySelector<HTMLButtonElement>("#reload-game")!;
let activeTemple: TempleId = "forest";
let player: RufflePlayerElement | null = null;

for (const button of document.querySelectorAll<HTMLButtonElement>(".temple-button")) {
  button.addEventListener("click", () => {
    const temple = button.dataset.temple as TempleId;
    loadTemple(temple);
  });
}

backButton.addEventListener("click", () => {
  document.querySelector<HTMLElement>(".temple-panel")?.scrollIntoView({ behavior: "smooth", block: "start" });
});

reloadButton.addEventListener("click", () => {
  loadTemple(activeTemple);
});

async function loadTemple(temple: TempleId) {
  activeTemple = temple;
  const data = TEMPLES.find((item) => item.id === temple)!;
  title.textContent = data.name;
  for (const button of document.querySelectorAll<HTMLButtonElement>(".temple-button")) {
    button.classList.toggle("active", button.dataset.temple === temple);
  }

  stage.replaceChildren();
  stage.classList.add("loading");
  stage.textContent = `Loading ${data.name}...`;

  const ruffle = await waitForRuffle();
  player = ruffle.createPlayer();
  player.classList.add("ruffle-player");
  stage.replaceChildren(player);
  stage.classList.remove("loading");

  await player.ruffle().load({
    url: `/temple/${temple}/game.swf`,
    base: `/temple/${temple}/`,
    allowScriptAccess: false,
  });

  queueMicrotask(() => {
    stage.focus();
    player?.focus?.();
  });
}

type RuffleRuntime = {
  createPlayer: () => RufflePlayerElement;
};

function waitForRuffle() {
  return new Promise<RuffleRuntime>((resolve, reject) => {
    const startedAt = performance.now();
    const tick = () => {
      if (window.RufflePlayer?.newest) {
        resolve(window.RufflePlayer.newest());
        return;
      }
      if (performance.now() - startedAt > 10_000) {
        reject(new Error("Ruffle did not load"));
        return;
      }
      window.setTimeout(tick, 50);
    };
    tick();
  });
}

loadTemple("forest").catch((error) => {
  stage.classList.remove("loading");
  stage.textContent = `Failed to load Ruffle: ${error instanceof Error ? error.message : String(error)}`;
});
