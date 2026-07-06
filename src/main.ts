import "./styles.css";

type TempleId = "forest" | "light" | "ice" | "crystal";
type PlayMode = "local" | "host" | "guest";
type TouchActor = "fire" | "water";
type TouchKey = "left" | "right" | "up" | "down";
type TouchRoute = "inject" | "remote";

type CustomRufflePlayer = {
  load: (options: { url: string; base?: string; containerId?: string }) => Promise<void> | void;
  remove: () => void;
  addEventListener: (name: string, fn: () => void) => void;
  simulate_key_down?: (code: string) => void;
  simulate_key_up?: (code: string) => void;
};

type RuffleRuntime = {
  createPlayer: () => CustomRufflePlayer;
};

type SignalMessage =
  | { kind: "offer"; sdp: RTCSessionDescriptionInit }
  | { kind: "answer"; sdp: RTCSessionDescriptionInit }
  | { kind: "ice"; candidate: RTCIceCandidateInit };

type ServerMessage =
  | { type: "created"; roomId: string }
  | { type: "joined"; roomId: string }
  | { type: "peer-joined" }
  | { type: "peer-left" }
  | { type: "start-game"; temple: TempleId }
  | { type: "stream-request" }
  | { type: "key"; code: string; pressed: boolean }
  | { type: "signal"; signal: SignalMessage }
  | { type: "error"; message: string };

declare global {
  interface Window {
    RufflePlayer?: {
      newest?: () => RuffleRuntime;
    };
    __WFWT_DEBUG__?: {
      getMode: () => PlayMode;
      getRoomId: () => string | null;
      hasInputInjection: () => boolean;
      getPeerState: () => string | null;
    };
  }
}

const TEMPLES: Array<{ id: TempleId; name: string; levels: string; tone: string; detail: string }> = [
  {
    id: "forest",
    name: "Forest Temple",
    levels: "32 levels",
    tone: "#4d8d35",
    detail: "Fire, water, green goo, diamonds, doors.",
  },
  {
    id: "light",
    name: "Light Temple",
    levels: "41 levels",
    tone: "#d7a629",
    detail: "Mirrors, beams, switches, paired timing.",
  },
  {
    id: "ice",
    name: "Ice Temple",
    levels: "41 levels",
    tone: "#58b7d0",
    detail: "Slippery movement and split-path puzzles.",
  },
  {
    id: "crystal",
    name: "Crystal Temple",
    levels: "4 levels",
    tone: "#8664c5",
    detail: "Portals and late-game coordination.",
  },
];

const HOST_KEY_MAP: Record<string, string> = {
  KeyA: "ArrowLeft",
  KeyD: "ArrowRight",
  KeyW: "ArrowUp",
  KeyS: "ArrowDown",
};

const FIRE_TOUCH_KEY_MAP: Record<TouchKey, string> = {
  left: "ArrowLeft",
  right: "ArrowRight",
  up: "ArrowUp",
  down: "ArrowDown",
};

const WATER_TOUCH_KEY_MAP: Record<TouchKey, string> = {
  left: "KeyA",
  right: "KeyD",
  up: "KeyW",
  down: "KeyS",
};

const GUEST_KEY_ALLOWLIST = new Set(["KeyA", "KeyD", "KeyW", "KeyS"]);
const BASE_GAME_WIDTH = 645;
const BASE_GAME_HEIGHT = 516;
const MIN_GAME_SCALE = 0.35;
const MAX_GAME_SCALE = 2;

const touchPadMarkup = (actor: TouchActor, label: string) => `
  <div id="${actor}-touch-pad" class="touch-pad" data-actor="${actor}">
    <div class="touch-label">${label}</div>
    <div class="dpad" aria-label="${label} direction buttons">
      <button class="dpad-button dpad-up" type="button" data-actor="${actor}" data-touch-key="up" aria-label="${label} up">
        <span aria-hidden="true">&uarr;</span>
      </button>
      <button class="dpad-button dpad-left" type="button" data-actor="${actor}" data-touch-key="left" aria-label="${label} left">
        <span aria-hidden="true">&larr;</span>
      </button>
      <button class="dpad-button dpad-down" type="button" data-actor="${actor}" data-touch-key="down" aria-label="${label} down">
        <span aria-hidden="true">&darr;</span>
      </button>
      <button class="dpad-button dpad-right" type="button" data-actor="${actor}" data-touch-key="right" aria-label="${label} right">
        <span aria-hidden="true">&rarr;</span>
      </button>
    </div>
  </div>
`;

const app = document.querySelector<HTMLDivElement>("#game");
if (!app) throw new Error("#game root missing");

app.innerHTML = `
  <section class="shell" aria-label="Fireboy and Watergirl online launcher">
    <header class="topbar">
      <div>
        <div class="brand">Fireboy & Watergirl</div>
        <div id="status-line" class="subline">Local play ready</div>
      </div>
      <div class="controls-copy">Local: Arrows + W A D · Online: W A D each · Touch supported</div>
    </header>
    <main class="layout">
      <aside class="side-panel" aria-label="Game setup">
        <details id="online-details" class="online-panel">
          <summary>Online co-op</summary>
          <div class="mode-grid">
            <button id="local-mode" class="primary-button" type="button">Local</button>
            <button id="create-room" class="primary-button accent" type="button">Host Online</button>
          </div>
          <form id="join-form" class="join-row">
            <input id="room-input" class="room-input" maxlength="6" autocomplete="off" placeholder="Room code" />
            <button class="primary-button" type="submit">Join</button>
          </form>
          <div id="room-panel" class="room-panel" hidden>
            <div class="room-label">Room</div>
            <button id="room-code-copy" class="room-code" type="button"></button>
            <input id="room-link" class="room-link" readonly />
          </div>
        </details>
        <div class="panel-title">Temples</div>
        <div class="temple-list">
          ${TEMPLES.map(
            (temple) => `
              <button class="temple-button" data-temple="${temple.id}" style="--tone:${temple.tone}" type="button">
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
          <div class="zoom-controls" aria-label="Game zoom">
            <button id="zoom-out" class="tool-button zoom-button" type="button" title="Zoom out">-</button>
            <button id="zoom-fit" class="tool-button zoom-readout" type="button" title="Fit to screen">100%</button>
            <button id="zoom-in" class="tool-button zoom-button" type="button" title="Zoom in">+</button>
          </div>
          <div id="current-title" class="current-title">Forest Temple</div>
          <button id="reload-game" class="tool-button" type="button">Reload</button>
        </div>
        <div id="game-viewport" class="game-viewport" aria-label="Game viewport">
          <div class="game-frame">
            <div id="game-canvas" class="game-stage" tabindex="0" aria-label="Game stage"></div>
          </div>
        </div>
        <div id="hintbar" class="hintbar">Click the game once if keys are not captured.</div>
        <div id="touch-controls" class="touch-controls" aria-label="Touch direction controls">
          ${touchPadMarkup("fire", "Fireboy")}
          ${touchPadMarkup("water", "Watergirl")}
        </div>
      </section>
    </main>
  </section>
`;

const statusLine = document.querySelector<HTMLDivElement>("#status-line")!;
const title = document.querySelector<HTMLDivElement>("#current-title")!;
const gameViewport = document.querySelector<HTMLDivElement>("#game-viewport")!;
const gameCanvas = document.querySelector<HTMLDivElement>("#game-canvas")!;
const hintbar = document.querySelector<HTMLDivElement>("#hintbar")!;
const localButton = document.querySelector<HTMLButtonElement>("#local-mode")!;
const createRoomButton = document.querySelector<HTMLButtonElement>("#create-room")!;
const joinForm = document.querySelector<HTMLFormElement>("#join-form")!;
const roomInput = document.querySelector<HTMLInputElement>("#room-input")!;
const onlineDetails = document.querySelector<HTMLDetailsElement>("#online-details")!;
const roomPanel = document.querySelector<HTMLDivElement>("#room-panel")!;
const roomCodeButton = document.querySelector<HTMLButtonElement>("#room-code-copy")!;
const roomLinkInput = document.querySelector<HTMLInputElement>("#room-link")!;
const backButton = document.querySelector<HTMLButtonElement>("#back-to-select")!;
const reloadButton = document.querySelector<HTMLButtonElement>("#reload-game")!;
const zoomOutButton = document.querySelector<HTMLButtonElement>("#zoom-out")!;
const zoomFitButton = document.querySelector<HTMLButtonElement>("#zoom-fit")!;
const zoomInButton = document.querySelector<HTMLButtonElement>("#zoom-in")!;
const touchControls = document.querySelector<HTMLDivElement>("#touch-controls")!;
const fireTouchPad = document.querySelector<HTMLDivElement>("#fire-touch-pad")!;
const waterTouchPad = document.querySelector<HTMLDivElement>("#water-touch-pad")!;

let activeTemple: TempleId = "forest";
let mode: PlayMode = "local";
let player: CustomRufflePlayer | null = null;
let ruffleRuntimePromise: Promise<void> | null = null;

let socket: WebSocket | null = null;
let roomId: string | null = null;
let peer: RTCPeerConnection | null = null;
let pendingIce: RTCIceCandidateInit[] = [];
let stopProxyLoop: (() => void) | null = null;
let guestStreamRetryTimer: number | null = null;
let manualZoom = 1;

const hostHeldKeys = new Set<string>();
const guestHeldKeys = new Set<string>();
const activeTouchInputs = new Map<string, { route: TouchRoute; code: string }>();

window.__WFWT_DEBUG__ = {
  getMode: () => mode,
  getRoomId: () => roomId,
  hasInputInjection: () =>
    typeof player?.simulate_key_down === "function" && typeof player?.simulate_key_up === "function",
  getPeerState: () => peer?.connectionState ?? null,
};

for (const button of document.querySelectorAll<HTMLButtonElement>(".temple-button")) {
  button.addEventListener("click", () => {
    const temple = button.dataset.temple as TempleId;
    if (mode === "guest") {
      setStatus("Guest is waiting for the host to choose a temple");
      return;
    }
    if (mode === "host") {
      startHostGame(temple).catch(reportError);
      return;
    }
    loadLocalTemple(temple).catch(reportError);
  });
}

localButton.addEventListener("click", () => {
  switchToLocal().catch(reportError);
});

createRoomButton.addEventListener("click", () => {
  createOnlineRoom().catch(reportError);
});

joinForm.addEventListener("submit", (event) => {
  event.preventDefault();
  joinOnlineRoom(roomInput.value).catch(reportError);
});

roomCodeButton.addEventListener("click", () => {
  if (!roomId) return;
  navigator.clipboard?.writeText(roomLinkInput.value).catch(() => undefined);
  setStatus(`Room ${roomId} link copied`);
});

backButton.addEventListener("click", () => {
  document.querySelector<HTMLElement>(".side-panel")?.scrollIntoView({ behavior: "smooth", block: "start" });
});

reloadButton.addEventListener("click", () => {
  if (mode === "guest") {
    if (roomId) requestGuestStreamWithRetry();
    return;
  }
  if (mode === "host") {
    startHostGame(activeTemple).catch(reportError);
    return;
  }
  loadLocalTemple(activeTemple).catch(reportError);
});

zoomOutButton.addEventListener("click", () => {
  setManualZoom(manualZoom / 1.15);
});

zoomFitButton.addEventListener("click", () => {
  setManualZoom(1);
});

zoomInButton.addEventListener("click", () => {
  setManualZoom(manualZoom * 1.15);
});

gameViewport.addEventListener(
  "wheel",
  (event) => {
    if (!event.ctrlKey && !event.metaKey) return;
    event.preventDefault();
    setManualZoom(manualZoom * (event.deltaY < 0 ? 1.08 : 1 / 1.08));
  },
  { passive: false },
);

if (window.ResizeObserver) {
  new ResizeObserver(handleViewportChange).observe(gameViewport);
}
window.addEventListener("resize", handleViewportChange);
window.visualViewport?.addEventListener("resize", handleViewportChange);

window.addEventListener("keydown", handleHostWasd, true);
window.addEventListener("keyup", handleHostWasd, true);
window.addEventListener("keydown", handleGuestWasd, true);
window.addEventListener("keyup", handleGuestWasd, true);
bindTouchControls();
updateTouchControls();

async function switchToLocal() {
  releaseAllTouchInputs();
  closeOnline();
  mode = "local";
  onlineDetails.open = false;
  setStatus("Local play ready");
  setHint("Local controls: Fireboy uses arrow keys, Watergirl uses W A D.");
  updateRoomPanel();
  updateTouchControls();
  await loadLocalTemple(activeTemple);
}

async function createOnlineRoom() {
  releaseAllTouchInputs();
  onlineDetails.open = true;
  await ensureSocket();
  mode = "host";
  updateTouchControls();
  setStatus("Creating online room...");
  send({ type: "create" });
}

async function joinOnlineRoom(rawRoomId: string) {
  const code = normalizeRoom(rawRoomId);
  if (!code) {
    setStatus("Enter a room code first");
    return;
  }
  await ensureSocket();
  releaseAllTouchInputs();
  mode = "guest";
  onlineDetails.open = true;
  roomId = code;
  updateRoomPanel();
  updateTouchControls();
  showGuestWaiting();
  setStatus(`Joining room ${code}...`);
  send({ type: "join", roomId: code });
}

async function loadLocalTemple(temple: TempleId) {
  releaseAllTouchInputs();
  mode = "local";
  stopGuestStreamRetry();
  activeTemple = temple;
  hangUp();
  setActiveTemple(temple);
  setTitle(`${templeName(temple)} · Local`);
  setStatus("Local play ready");
  setHint("Local controls: Fireboy uses arrow keys, Watergirl uses W A D.");
  updateTouchControls();
  await loadRuffleGame(temple);
}

async function startHostGame(temple: TempleId) {
  stopGuestStreamRetry();
  if (!roomId) {
    await createOnlineRoom();
    return;
  }
  releaseAllTouchInputs();
  mode = "host";
  activeTemple = temple;
  hangUp();
  setActiveTemple(temple);
  setTitle(`${templeName(temple)} · Host`);
  setStatus(`Hosting room ${roomId}`);
  setHint("Host uses W A D for Fireboy. Guest uses W A D for Watergirl.");
  updateTouchControls();
  await loadRuffleGame(temple);
  send({ type: "start-game", temple });
}

async function startGuestGame(temple: TempleId) {
  releaseAllTouchInputs();
  mode = "guest";
  activeTemple = temple;
  hangUp();
  setActiveTemple(temple);
  setTitle(`${templeName(temple)} · Guest`);
  showGuestWaiting();
  setStatus(`Connected to room ${roomId}`);
  setHint("Guest uses W A D for Watergirl.");
  updateTouchControls();
  requestGuestStreamWithRetry();
}

async function loadRuffleGame(temple: TempleId) {
  destroyPlayer();
  updateGameScale();
  gameCanvas.classList.remove("guest-stage");
  gameCanvas.classList.add("loading");
  gameCanvas.textContent = `Loading ${templeName(temple)}...`;

  await ensureRuffleRuntime();
  const ruffle = await waitForRuffle();
  player = ruffle.createPlayer();
  player.addEventListener("loadedmetadata", () => {
    gameCanvas.classList.remove("loading");
  });
  await player.load({
    url: `/temple/${temple}/game.swf`,
    base: `/temple/${temple}/`,
    containerId: "game-canvas",
  });
  gameCanvas.classList.remove("loading");
  await waitForCanvas();
  updateGameScale();
  queueMicrotask(() => gameCanvas.focus());
}

function destroyPlayer() {
  if (player) {
    try {
      player.remove();
    } catch {
      // Ruffle teardown can throw if the WASM handle has already been freed.
    }
  }
  player = null;
  gameCanvas.replaceChildren();
}

function showGuestWaiting() {
  destroyPlayer();
  gameCanvas.classList.add("guest-stage");
  gameCanvas.classList.remove("loading");
  gameCanvas.innerHTML = `
    <div class="guest-wrap">
      <video id="remote-video" class="remote-video" autoplay playsinline muted></video>
      <div id="guest-waiting" class="guest-waiting">Waiting for host stream...</div>
    </div>
  `;
}

async function ensureRuffleRuntime() {
  if (window.RufflePlayer?.newest) return;
  if (!ruffleRuntimePromise) {
    ruffleRuntimePromise = new Promise<void>((resolve, reject) => {
      const script = document.createElement("script");
      script.type = "module";
      script.src = "/ruffle-custom/ruffle-player.js";
      script.onload = () => resolve();
      script.onerror = () => reject(new Error("Custom Ruffle runtime failed to load"));
      document.head.appendChild(script);
    });
  }
  await ruffleRuntimePromise;
}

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

function waitForCanvas() {
  return new Promise<HTMLCanvasElement>((resolve, reject) => {
    const startedAt = performance.now();
    const tick = () => {
      const canvas = gameCanvas.querySelector("canvas");
      if (canvas instanceof HTMLCanvasElement && canvas.width > 0 && canvas.height > 0) {
        resolve(canvas);
        return;
      }
      if (performance.now() - startedAt > 10_000) {
        reject(new Error("Ruffle canvas did not appear"));
        return;
      }
      window.setTimeout(tick, 50);
    };
    tick();
  });
}

async function ensureSocket() {
  if (socket?.readyState === WebSocket.OPEN) return;
  if (socket && socket.readyState === WebSocket.CONNECTING) {
    await waitForSocketOpen(socket);
    return;
  }

  socket = new WebSocket(wsUrl());
  socket.addEventListener("message", (event) => {
    try {
      handleServerMessage(JSON.parse(String(event.data)) as ServerMessage);
    } catch (error) {
      console.error("Bad server message", error);
    }
  });
  socket.addEventListener("close", () => {
    if (mode !== "local") setStatus("Online connection closed");
  });
  socket.addEventListener("error", () => {
    setStatus("Online server is not reachable");
  });
  await waitForSocketOpen(socket);
}

function waitForSocketOpen(target: WebSocket) {
  return new Promise<void>((resolve, reject) => {
    if (target.readyState === WebSocket.OPEN) {
      resolve();
      return;
    }
    const timeout = window.setTimeout(() => reject(new Error("WebSocket connection timed out")), 10_000);
    target.addEventListener(
      "open",
      () => {
        window.clearTimeout(timeout);
        resolve();
      },
      { once: true },
    );
    target.addEventListener(
      "error",
      () => {
        window.clearTimeout(timeout);
        reject(new Error("WebSocket connection failed"));
      },
      { once: true },
    );
  });
}

function handleServerMessage(message: ServerMessage) {
  switch (message.type) {
    case "created":
      roomId = message.roomId;
      mode = "host";
      updateRoomPanel();
      setStatus(`Hosting room ${roomId}`);
      startHostGame(activeTemple).catch(reportError);
      break;
    case "joined":
      roomId = message.roomId;
      mode = "guest";
      updateRoomPanel();
      setStatus(`Joined room ${roomId}`);
      showGuestWaiting();
      break;
    case "peer-joined":
      setStatus(`Guest joined room ${roomId}`);
      break;
    case "peer-left":
      setStatus("The other player left");
      hangUp();
      break;
    case "start-game":
      startGuestGame(message.temple).catch(reportError);
      break;
    case "stream-request":
      startHostStreaming().catch(reportError);
      break;
    case "key":
      if (mode === "host") injectKey(message.code, message.pressed);
      break;
    case "signal":
      handleSignal(message.signal).catch(reportError);
      break;
    case "error":
      setStatus(message.message);
      break;
  }
}

function send(message: Record<string, unknown>) {
  if (!socket || socket.readyState !== WebSocket.OPEN) return;
  socket.send(JSON.stringify(message));
}

function closeOnline() {
  releaseAllTouchInputs();
  stopGuestStreamRetry();
  if (socket?.readyState === WebSocket.OPEN) {
    send({ type: "leave" });
    socket.close();
  }
  socket = null;
  roomId = null;
  hangUp();
  hostHeldKeys.clear();
  guestHeldKeys.clear();
  updateRoomPanel();
  updateTouchControls();
}

async function startHostStreaming() {
  if (mode !== "host") return;
  const sourceCanvas = await waitForCanvas();
  hangUp();
  peer = createPeer();

  const proxyCanvas = document.createElement("canvas");
  const context = proxyCanvas.getContext("2d", { alpha: false });
  if (!context) throw new Error("Could not create proxy canvas");

  let running = true;
  const draw = () => {
    if (!running) return;
    const width = Math.max(1, sourceCanvas.width);
    const height = Math.max(1, sourceCanvas.height);
    if (proxyCanvas.width !== width || proxyCanvas.height !== height) {
      proxyCanvas.width = width;
      proxyCanvas.height = height;
    }
    try {
      context.drawImage(sourceCanvas, 0, 0, width, height);
    } catch (error) {
      console.warn("Proxy canvas copy failed", error);
    }
    requestAnimationFrame(draw);
  };
  draw();

  const stream = proxyCanvas.captureStream(30);
  stopProxyLoop = () => {
    running = false;
    for (const track of stream.getTracks()) track.stop();
  };
  for (const track of stream.getTracks()) peer.addTrack(track, stream);

  const offer = await peer.createOffer();
  await peer.setLocalDescription(offer);
  send({ type: "signal", signal: { kind: "offer", sdp: offer } });
  setStatus(`Streaming room ${roomId}`);
}

async function handleSignal(signal: SignalMessage) {
  if (signal.kind === "offer") {
    if (mode !== "guest") return;
    hangUp();
    peer = createPeer();
    peer.ontrack = (event) => {
      const [stream] = event.streams;
      const video = document.querySelector<HTMLVideoElement>("#remote-video");
      const waiting = document.querySelector<HTMLDivElement>("#guest-waiting");
      if (!video || !stream) return;
      video.srcObject = stream;
      video.play().catch(() => undefined);
      if (waiting) waiting.textContent = "Stream connected";
      stopGuestStreamRetry();
    };
    await peer.setRemoteDescription(new RTCSessionDescription(signal.sdp));
    await flushPendingIce();
    const answer = await peer.createAnswer();
    await peer.setLocalDescription(answer);
    send({ type: "signal", signal: { kind: "answer", sdp: answer } });
    return;
  }

  if (signal.kind === "answer") {
    if (!peer || mode !== "host") return;
    await peer.setRemoteDescription(new RTCSessionDescription(signal.sdp));
    await flushPendingIce();
    return;
  }

  if (signal.kind === "ice") {
    await addIceCandidate(signal.candidate);
  }
}

function createPeer() {
  pendingIce = [];
  const pc = new RTCPeerConnection({
    iceServers: [{ urls: "stun:stun.l.google.com:19302" }],
  });
  pc.onicecandidate = (event) => {
    if (event.candidate) {
      send({ type: "signal", signal: { kind: "ice", candidate: event.candidate.toJSON() } });
    }
  };
  pc.onconnectionstatechange = () => {
    if (!peer) return;
    const state = peer.connectionState;
    if (state === "connected") setStatus(`Online stream connected in room ${roomId}`);
    if (state === "failed" || state === "disconnected") setStatus(`Online stream ${state}`);
  };
  return pc;
}

async function addIceCandidate(candidate: RTCIceCandidateInit) {
  if (!peer || !peer.remoteDescription) {
    pendingIce.push(candidate);
    return;
  }
  await peer.addIceCandidate(new RTCIceCandidate(candidate));
}

async function flushPendingIce() {
  if (!peer || !peer.remoteDescription) return;
  const queue = pendingIce;
  pendingIce = [];
  for (const candidate of queue) {
    await peer.addIceCandidate(new RTCIceCandidate(candidate));
  }
}

function hangUp() {
  stopGuestStreamRetry();
  if (stopProxyLoop) {
    stopProxyLoop();
    stopProxyLoop = null;
  }
  if (peer) {
    peer.close();
    peer = null;
  }
  pendingIce = [];
}

function requestGuestStreamWithRetry() {
  stopGuestStreamRetry();
  const request = () => {
    if (mode !== "guest" || !roomId) {
      stopGuestStreamRetry();
      return;
    }
    const video = document.querySelector<HTMLVideoElement>("#remote-video");
    if (peer?.connectionState === "connected" || video?.srcObject) {
      stopGuestStreamRetry();
      return;
    }
    send({ type: "stream-request" });
  };
  request();
  guestStreamRetryTimer = window.setInterval(request, 3_000);
}

function stopGuestStreamRetry() {
  if (guestStreamRetryTimer !== null) {
    window.clearInterval(guestStreamRetryTimer);
    guestStreamRetryTimer = null;
  }
}

function handleHostWasd(event: KeyboardEvent) {
  if (mode !== "host") return;
  const mappedCode = HOST_KEY_MAP[event.code];
  if (!mappedCode) return;
  event.preventDefault();
  event.stopImmediatePropagation();
  const pressed = event.type === "keydown";
  if (pressed && hostHeldKeys.has(event.code)) return;
  if (!pressed && !hostHeldKeys.has(event.code)) return;
  if (pressed) hostHeldKeys.add(event.code);
  else hostHeldKeys.delete(event.code);
  injectKey(mappedCode, pressed);
}

function handleGuestWasd(event: KeyboardEvent) {
  if (mode !== "guest") return;
  if (!GUEST_KEY_ALLOWLIST.has(event.code)) return;
  event.preventDefault();
  event.stopImmediatePropagation();
  const pressed = event.type === "keydown";
  if (pressed && guestHeldKeys.has(event.code)) return;
  if (!pressed && !guestHeldKeys.has(event.code)) return;
  if (pressed) guestHeldKeys.add(event.code);
  else guestHeldKeys.delete(event.code);
  send({ type: "key", code: event.code, pressed });
}

function injectKey(code: string, pressed: boolean) {
  const method = pressed ? player?.simulate_key_down : player?.simulate_key_up;
  if (typeof method !== "function") {
    setStatus("Remote input API is unavailable");
    return;
  }
  method.call(player, code);
}

function bindTouchControls() {
  for (const button of document.querySelectorAll<HTMLButtonElement>(".dpad-button")) {
    button.addEventListener("contextmenu", (event) => event.preventDefault());
    button.addEventListener("pointerdown", (event) => {
      event.preventDefault();
      try {
        if (typeof button.setPointerCapture === "function" && !button.hasPointerCapture(event.pointerId)) {
          button.setPointerCapture(event.pointerId);
        }
      } catch {
        // Some mobile browsers reject pointer capture for synthetic or interrupted touches.
      }
      setTouchInput(button, true);
    });
    for (const eventName of ["pointerup", "pointercancel", "lostpointercapture"]) {
      button.addEventListener(eventName, (event) => {
        event.preventDefault();
        setTouchInput(button, false);
      });
    }
  }
}

function setTouchInput(button: HTMLButtonElement, pressed: boolean) {
  const actor = button.dataset.actor as TouchActor | undefined;
  const key = button.dataset.touchKey as TouchKey | undefined;
  if (!actor || !key) return;
  const inputId = `${actor}:${key}`;

  if (pressed) {
    if (activeTouchInputs.has(inputId)) return;
    const route = touchRoute(actor);
    if (!route) return;
    const code = actor === "fire" ? FIRE_TOUCH_KEY_MAP[key] : WATER_TOUCH_KEY_MAP[key];
    activeTouchInputs.set(inputId, { route, code });
    button.classList.add("pressed");
    dispatchTouchInput(route, code, true);
    gameCanvas.focus();
    return;
  }

  const active = activeTouchInputs.get(inputId);
  if (!active) return;
  activeTouchInputs.delete(inputId);
  button.classList.remove("pressed");
  dispatchTouchInput(active.route, active.code, false);
}

function touchRoute(actor: TouchActor): TouchRoute | null {
  if (actor === "fire" && mode !== "guest") return "inject";
  if (actor === "water" && mode === "local") return "inject";
  if (actor === "water" && mode === "guest") return "remote";
  return null;
}

function dispatchTouchInput(route: TouchRoute, code: string, pressed: boolean) {
  if (route === "remote") {
    send({ type: "key", code, pressed });
    return;
  }
  injectKey(code, pressed);
}

function releaseAllTouchInputs() {
  for (const [inputId, active] of activeTouchInputs) {
    dispatchTouchInput(active.route, active.code, false);
    const [actor, key] = inputId.split(":");
    document
      .querySelector<HTMLButtonElement>(`.dpad-button[data-actor="${actor}"][data-touch-key="${key}"]`)
      ?.classList.remove("pressed");
  }
  activeTouchInputs.clear();
}

function updateTouchControls() {
  touchControls.dataset.mode = mode;
  touchControls.classList.toggle("available", hasTouchControls());
  fireTouchPad.hidden = mode === "guest";
  waterTouchPad.hidden = mode === "host";
}

function hasTouchControls() {
  return (
    window.matchMedia("(pointer: coarse)").matches ||
    navigator.maxTouchPoints > 0 ||
    /Android|iPad|iPhone|Mobile/i.test(navigator.userAgent) ||
    window.innerWidth <= 1100
  );
}

function handleViewportChange() {
  updateGameScale();
  updateTouchControls();
}

function updateRoomPanel() {
  if (!roomId) {
    roomPanel.hidden = true;
    roomCodeButton.textContent = "";
    roomLinkInput.value = "";
    return;
  }
  roomPanel.hidden = false;
  onlineDetails.open = true;
  roomCodeButton.textContent = roomId;
  roomInput.value = roomId;
  const link = new URL(window.location.href);
  link.searchParams.set("room", roomId);
  roomLinkInput.value = link.toString();
}

function setActiveTemple(temple: TempleId) {
  for (const button of document.querySelectorAll<HTMLButtonElement>(".temple-button")) {
    button.classList.toggle("active", button.dataset.temple === temple);
  }
}

function setTitle(value: string) {
  title.textContent = value;
}

function setStatus(value: string) {
  statusLine.textContent = value;
}

function setHint(value: string) {
  hintbar.textContent = value;
}

function setManualZoom(value: number) {
  manualZoom = clamp(value, 0.6, 3);
  updateGameScale();
  gameCanvas.focus();
}

function updateGameScale() {
  const fitScale = Math.min(
    1,
    gameViewport.clientWidth / BASE_GAME_WIDTH,
    gameViewport.clientHeight / BASE_GAME_HEIGHT,
  );
  const scale = clamp(fitScale * manualZoom, MIN_GAME_SCALE, MAX_GAME_SCALE);
  gameViewport.style.setProperty("--game-scale", scale.toFixed(4));
  gameViewport.style.setProperty("--game-frame-width", `${Math.ceil(BASE_GAME_WIDTH * scale)}px`);
  gameViewport.style.setProperty("--game-frame-height", `${Math.ceil(BASE_GAME_HEIGHT * scale)}px`);
  zoomFitButton.textContent = `${Math.round(scale * 100)}%`;
}

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value));
}

function reportError(error: unknown) {
  const message = error instanceof Error ? error.message : String(error);
  console.error(error);
  setStatus(message);
  gameCanvas.classList.remove("loading");
}

function templeName(temple: TempleId) {
  return TEMPLES.find((item) => item.id === temple)?.name ?? temple;
}

function normalizeRoom(value: string) {
  return value.trim().toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6);
}

function wsUrl() {
  const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
  return `${protocol}//${window.location.host}/ws`;
}

const initialRoom = new URLSearchParams(window.location.search).get("room");
if (initialRoom) {
  roomInput.value = normalizeRoom(initialRoom);
  joinOnlineRoom(roomInput.value).catch(reportError);
} else {
  loadLocalTemple("forest").catch(reportError);
}
