import Phaser from "phaser";
import "./styles.css";

const WORLD_WIDTH = 1280;
const WORLD_HEIGHT = 720;
const PLAYER_SPEED = 250;
const JUMP_VELOCITY = -535;

type ElementKind = "fire" | "water";
type HazardKind = "lava" | "water" | "acid";

type SolidRect = Phaser.GameObjects.Rectangle & {
  body: Phaser.Physics.Arcade.StaticBody;
};

type HazardRect = SolidRect & {
  getData(key: "hazard"): HazardKind;
};

type TouchFlags = {
  left: boolean;
  right: boolean;
  jump: boolean;
};

type PlayerState = {
  kind: ElementKind;
  label: string;
  sprite: Phaser.Physics.Arcade.Sprite;
  touch: TouchFlags;
  spawn: Phaser.Math.Vector2;
  jumpHeld: boolean;
  gems: number;
};

class ForestTempleScene extends Phaser.Scene {
  private solids!: Phaser.Physics.Arcade.StaticGroup;
  private hazards!: Phaser.Physics.Arcade.StaticGroup;
  private gems!: Phaser.Physics.Arcade.StaticGroup;
  private fire!: PlayerState;
  private water!: PlayerState;
  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys;
  private waterKeys!: Record<"left" | "right" | "jump", Phaser.Input.Keyboard.Key>;
  private restartKey!: Phaser.Input.Keyboard.Key;
  private fireDoor!: Phaser.Types.Physics.Arcade.ImageWithStaticBody;
  private waterDoor!: Phaser.Types.Physics.Arcade.ImageWithStaticBody;
  private gate!: SolidRect;
  private gatePlate!: SolidRect;
  private scoreText!: Phaser.GameObjects.Text;
  private statusText!: Phaser.GameObjects.Text;
  private finished = false;
  private startedAt = 0;
  private totalFireGems = 0;
  private totalWaterGems = 0;

  constructor() {
    super("forest-temple");
  }

  create() {
    this.finished = false;
    this.totalFireGems = 0;
    this.totalWaterGems = 0;
    this.startedAt = this.time.now;
    this.physics.world.setBounds(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
    this.cameras.main.setBackgroundColor("#13251f");

    this.createTextures();
    this.drawBackground();

    this.solids = this.physics.add.staticGroup();
    this.hazards = this.physics.add.staticGroup();
    this.gems = this.physics.add.staticGroup();

    this.createLevel();
    this.createPlayers();
    this.createInputs();
    this.createTouchControls();
    this.createHud();
    this.createCollisions();
  }

  update() {
    if (Phaser.Input.Keyboard.JustDown(this.restartKey)) {
      this.scene.restart();
      return;
    }

    if (this.finished) {
      return;
    }

    this.updatePlayer(this.fire);
    this.updatePlayer(this.water);
    this.updateGate();
    this.updateHud();
    this.checkExit();
  }

  private createTextures() {
    this.createHeroTexture("hero-fire", "#ff7445", "#ffd55a", "fire");
    this.createHeroTexture("hero-water", "#50c9ff", "#d9fbff", "water");
    this.createGemTexture("gem-fire", "#ff5a32", "#ffe29a");
    this.createGemTexture("gem-water", "#48bfff", "#def8ff");
    this.createDoorTexture("door-fire", "#b23b2b", "#ffb25b");
    this.createDoorTexture("door-water", "#1f73ba", "#94e7ff");
  }

  private createHeroTexture(key: string, bodyColor: string, accentColor: string, kind: ElementKind) {
    if (this.textures.exists(key)) {
      return;
    }

    const texture = this.textures.createCanvas(key, 56, 68)!;
    const ctx = texture.getContext();
    ctx.clearRect(0, 0, 56, 68);
    ctx.shadowColor = "rgba(0, 0, 0, 0.35)";
    ctx.shadowBlur = 8;
    ctx.shadowOffsetY = 4;
    ctx.fillStyle = bodyColor;
    this.roundRect(ctx, 11, 15, 34, 44, 15);
    ctx.fill();

    ctx.shadowColor = "transparent";
    ctx.fillStyle = accentColor;
    if (kind === "fire") {
      ctx.beginPath();
      ctx.moveTo(28, 4);
      ctx.bezierCurveTo(41, 17, 38, 27, 28, 31);
      ctx.bezierCurveTo(18, 27, 18, 17, 28, 4);
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.moveTo(28, 3);
      ctx.bezierCurveTo(42, 19, 36, 33, 28, 33);
      ctx.bezierCurveTo(20, 33, 14, 19, 28, 3);
      ctx.fill();
    }

    ctx.fillStyle = "#10201b";
    ctx.beginPath();
    ctx.arc(22, 34, 3, 0, Math.PI * 2);
    ctx.arc(34, 34, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#10201b";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(28, 42, 7, 0.1, Math.PI - 0.1);
    ctx.stroke();

    ctx.strokeStyle = "rgba(255, 255, 255, 0.45)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(19, 24);
    ctx.lineTo(17, 52);
    ctx.stroke();
    texture.refresh();
  }

  private createGemTexture(key: string, fill: string, shine: string) {
    if (this.textures.exists(key)) {
      return;
    }

    const texture = this.textures.createCanvas(key, 34, 34)!;
    const ctx = texture.getContext();
    ctx.clearRect(0, 0, 34, 34);
    ctx.shadowColor = "rgba(0, 0, 0, 0.35)";
    ctx.shadowBlur = 6;
    ctx.shadowOffsetY = 3;
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.moveTo(17, 2);
    ctx.lineTo(31, 17);
    ctx.lineTo(17, 32);
    ctx.lineTo(3, 17);
    ctx.closePath();
    ctx.fill();
    ctx.shadowColor = "transparent";
    ctx.fillStyle = shine;
    ctx.beginPath();
    ctx.moveTo(17, 6);
    ctx.lineTo(24, 16);
    ctx.lineTo(17, 22);
    ctx.lineTo(10, 16);
    ctx.closePath();
    ctx.fill();
    texture.refresh();
  }

  private createDoorTexture(key: string, frame: string, glow: string) {
    if (this.textures.exists(key)) {
      return;
    }

    const texture = this.textures.createCanvas(key, 72, 104)!;
    const ctx = texture.getContext();
    ctx.clearRect(0, 0, 72, 104);
    ctx.fillStyle = "rgba(0, 0, 0, 0.28)";
    this.roundRect(ctx, 8, 8, 56, 92, 28);
    ctx.fill();
    ctx.fillStyle = frame;
    this.roundRect(ctx, 12, 4, 48, 92, 24);
    ctx.fill();
    ctx.fillStyle = glow;
    this.roundRect(ctx, 21, 18, 30, 64, 15);
    ctx.fill();
    ctx.fillStyle = "rgba(255, 255, 255, 0.5)";
    this.roundRect(ctx, 28, 24, 9, 42, 5);
    ctx.fill();
    texture.refresh();
  }

  private roundRect(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    width: number,
    height: number,
    radius: number,
  ) {
    const r = Math.min(radius, width / 2, height / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + width, y, x + width, y + height, r);
    ctx.arcTo(x + width, y + height, x, y + height, r);
    ctx.arcTo(x, y + height, x, y, r);
    ctx.arcTo(x, y, x + width, y, r);
    ctx.closePath();
  }

  private drawBackground() {
    const g = this.add.graphics();
    g.fillGradientStyle(0x0d1f1a, 0x0d1f1a, 0x213d32, 0x213d32, 1);
    g.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

    g.fillStyle(0x0a1714, 0.34);
    for (let i = 0; i < 9; i += 1) {
      const x = i * 160 + 20;
      g.fillRect(x, 95 + (i % 3) * 24, 24, 530);
      g.fillCircle(x + 12, 96 + (i % 3) * 24, 42);
    }

    g.lineStyle(5, 0x2f6a45, 0.45);
    for (let i = 0; i < 8; i += 1) {
      const x = 110 + i * 145;
      g.beginPath();
      g.moveTo(x, 0);
      g.lineTo(x - 28, 120);
      g.lineTo(x + 18, 245);
      g.lineTo(x + 34, 328);
      g.lineTo(x - 15, 410);
      g.strokePath();
    }

    g.fillStyle(0x294634, 0.38);
    for (let i = 0; i < 28; i += 1) {
      const x = 40 + i * 48;
      const y = 620 + (i % 5) * 9;
      g.fillTriangle(x, y, x + 18, y - 42, x + 36, y);
    }
  }

  private createLevel() {
    this.createSolid(WORLD_WIDTH / 2, 690, WORLD_WIDTH, 60, 0x28342f);
    this.createSolid(128, 596, 256, 24);
    this.createSolid(420, 548, 265, 24);
    this.createSolid(850, 548, 270, 24);
    this.createSolid(1140, 596, 260, 24);
    this.createSolid(245, 456, 260, 24);
    this.createSolid(610, 452, 245, 24);
    this.createSolid(1010, 456, 260, 24);
    this.createSolid(150, 340, 250, 24);
    this.createSolid(535, 336, 230, 24);
    this.createSolid(900, 336, 250, 24);
    this.createSolid(390, 226, 240, 24);
    this.createSolid(720, 226, 260, 24);
    this.createSolid(1040, 226, 260, 24);

    this.gate = this.createSolid(636, 630, 34, 84, 0x6c786e);
    this.gatePlate = this.createPlate(238, 660, 94, 14);

    this.createHazard(352, 660, 170, 24, "lava");
    this.createHazard(924, 660, 170, 24, "water");
    this.createHazard(638, 660, 112, 24, "acid");
    this.createHazard(612, 432, 92, 18, "water");
    this.createHazard(1008, 436, 92, 18, "lava");
    this.createHazard(535, 316, 78, 18, "acid");

    this.createGem(306, 505, "fire");
    this.createGem(448, 496, "water");
    this.createGem(150, 404, "water");
    this.createGem(244, 404, "fire");
    this.createGem(888, 504, "fire");
    this.createGem(1024, 404, "water");
    this.createGem(1038, 174, "fire");
    this.createGem(400, 174, "water");
    this.createGem(720, 174, "fire");
    this.createGem(760, 174, "water");

    this.addDoor(678, 156, "fire");
    this.addDoor(762, 156, "water");

  }

  private createPlayers() {
    this.fire = this.createPlayer("fire", "火", 300, 620);
    this.water = this.createPlayer("water", "水", 238, 620);
  }

  private createPlayer(kind: ElementKind, label: string, x: number, y: number): PlayerState {
    const sprite = this.physics.add.sprite(x, y, `hero-${kind}`);
    sprite.setCollideWorldBounds(true);
    sprite.setDragX(1800);
    sprite.setMaxVelocity(PLAYER_SPEED, 900);
    sprite.body.setSize(34, 54);
    sprite.body.setOffset(11, 10);
    return {
      kind,
      label,
      sprite,
      touch: { left: false, right: false, jump: false },
      spawn: new Phaser.Math.Vector2(x, y),
      jumpHeld: false,
      gems: 0,
    };
  }

  private createInputs() {
    this.cursors = this.input.keyboard!.createCursorKeys();
    this.waterKeys = {
      left: this.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.A),
      right: this.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.D),
      jump: this.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.W),
    };
    this.restartKey = this.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.R);
    this.input.addPointer(5);
  }

  private createTouchControls() {
    const showTouchControls =
      this.sys.game.device.input.touch ||
      navigator.maxTouchPoints > 0 ||
      window.matchMedia("(pointer: coarse)").matches;
    if (!showTouchControls) {
      return;
    }

    this.addControlButton(82, 636, "←", 0x4fc3ff, this.water.touch, "left");
    this.addControlButton(178, 636, "→", 0x4fc3ff, this.water.touch, "right");
    this.addControlButton(130, 550, "↑", 0x4fc3ff, this.water.touch, "jump");

    this.addControlButton(1102, 636, "←", 0xff8a42, this.fire.touch, "left");
    this.addControlButton(1198, 636, "→", 0xff8a42, this.fire.touch, "right");
    this.addControlButton(1150, 550, "↑", 0xff8a42, this.fire.touch, "jump");
  }

  private addControlButton(
    x: number,
    y: number,
    label: string,
    color: number,
    target: TouchFlags,
    key: keyof TouchFlags,
  ) {
    const ring = this.add.circle(x, y, 36, color, 0.18).setStrokeStyle(3, color, 0.55);
    const text = this.add
      .text(x, y - 2, label, {
        color: "#f5fff9",
        fontSize: "30px",
        fontStyle: "800",
        fontFamily: "Inter, system-ui, sans-serif",
      })
      .setOrigin(0.5);
    const zone = this.add.zone(x, y, 84, 84).setInteractive({ useHandCursor: false });
    zone.on("pointerdown", () => {
      target[key] = true;
      ring.setFillStyle(color, 0.34);
    });
    const release = () => {
      target[key] = false;
      ring.setFillStyle(color, 0.18);
    };
    zone.on("pointerup", release);
    zone.on("pointerout", release);
    zone.on("pointerupoutside", release);
    ring.setDepth(20);
    text.setDepth(21);
    zone.setDepth(22);
  }

  private createHud() {
    this.scoreText = this.add.text(24, 18, "", {
      color: "#f1fff6",
      fontSize: "18px",
      fontStyle: "700",
      fontFamily: "Inter, system-ui, sans-serif",
      lineSpacing: 5,
    });
    this.scoreText.setDepth(30);

    this.statusText = this.add
      .text(WORLD_WIDTH / 2, 58, "火: 方向鍵    水: WASD    R: 重開", {
        color: "#dceee4",
        fontSize: "22px",
        fontStyle: "800",
        fontFamily: "Inter, system-ui, sans-serif",
        align: "center",
      })
      .setOrigin(0.5);
    this.statusText.setDepth(30);
    this.updateHud();
  }

  private createCollisions() {
    this.physics.add.collider(this.fire.sprite, this.solids);
    this.physics.add.collider(this.water.sprite, this.solids);
    this.physics.add.overlap(this.fire.sprite, this.hazards, (_player, hazard) =>
      this.handleHazard(this.fire, hazard as HazardRect),
    );
    this.physics.add.overlap(this.water.sprite, this.hazards, (_player, hazard) =>
      this.handleHazard(this.water, hazard as HazardRect),
    );
    this.physics.add.overlap(this.fire.sprite, this.gems, (_player, gem) =>
      this.handleGem(this.fire, gem as Phaser.Physics.Arcade.Sprite),
    );
    this.physics.add.overlap(this.water.sprite, this.gems, (_player, gem) =>
      this.handleGem(this.water, gem as Phaser.Physics.Arcade.Sprite),
    );
  }

  private createSolid(x: number, y: number, width: number, height: number, color = 0x455244) {
    const rect = this.add.rectangle(x, y, width, height, color).setStrokeStyle(2, 0x7a8c74, 0.48);
    this.physics.add.existing(rect, true);
    const body = rect.body as Phaser.Physics.Arcade.StaticBody;
    body.setSize(width, height);
    body.updateFromGameObject();
    this.solids?.add(rect);
    return rect as SolidRect;
  }

  private createPlate(x: number, y: number, width: number, height: number) {
    const plate = this.add
      .rectangle(x, y, width, height, 0xd6b04f, 0.9)
      .setStrokeStyle(2, 0xffdf75, 0.9);
    this.physics.add.existing(plate, true);
    const body = plate.body as Phaser.Physics.Arcade.StaticBody;
    body.setSize(width, height + 28);
    body.updateFromGameObject();
    return plate as SolidRect;
  }

  private createHazard(x: number, y: number, width: number, height: number, kind: HazardKind) {
    const color = kind === "lava" ? 0xff5a32 : kind === "water" ? 0x32b9ff : 0x66df5a;
    const rect = this.add
      .rectangle(x, y, width, height, color, 0.82)
      .setStrokeStyle(2, 0xffffff, 0.28)
      .setData("hazard", kind);
    this.physics.add.existing(rect, true);
    const body = rect.body as Phaser.Physics.Arcade.StaticBody;
    body.setSize(width, height + 12);
    body.updateFromGameObject();
    this.hazards.add(rect);

    const shine = this.add.graphics();
    shine.lineStyle(3, 0xffffff, 0.24);
    shine.beginPath();
    shine.moveTo(x - width / 2 + 8, y - 5);
    for (let i = 0; i < width - 12; i += 22) {
      shine.lineTo(x - width / 2 + i + 14, y + (i % 44 === 0 ? 2 : -5));
    }
    shine.strokePath();
  }

  private createGem(x: number, y: number, kind: ElementKind) {
    const gem = this.gems.create(x, y, `gem-${kind}`) as Phaser.Physics.Arcade.Sprite;
    gem.setData("kind", kind);
    gem.setDepth(8);
    gem.setCircle(15);
    gem.refreshBody();
    if (kind === "fire") {
      this.totalFireGems += 1;
    } else {
      this.totalWaterGems += 1;
    }
  }

  private addDoor(x: number, y: number, kind: ElementKind) {
    const door = this.physics.add.staticImage(x, y, `door-${kind}`);
    door.setSize(46, 76);
    door.refreshBody();
    door.setDepth(6);
    if (kind === "fire") {
      this.fireDoor = door;
    } else {
      this.waterDoor = door;
    }
  }

  private updatePlayer(player: PlayerState) {
    const body = player.sprite.body as Phaser.Physics.Arcade.Body;
    const keyboardLeft = player.kind === "fire" ? this.cursors.left.isDown : this.waterKeys.left.isDown;
    const keyboardRight = player.kind === "fire" ? this.cursors.right.isDown : this.waterKeys.right.isDown;
    const keyboardJump = player.kind === "fire" ? this.cursors.up.isDown : this.waterKeys.jump.isDown;
    const left = keyboardLeft || player.touch.left;
    const right = keyboardRight || player.touch.right;
    const jump = keyboardJump || player.touch.jump;

    if (left && !right) {
      player.sprite.setVelocityX(-PLAYER_SPEED);
      player.sprite.setFlipX(true);
    } else if (right && !left) {
      player.sprite.setVelocityX(PLAYER_SPEED);
      player.sprite.setFlipX(false);
    } else {
      player.sprite.setVelocityX(0);
    }

    const onFloor = body.blocked.down || body.touching.down;
    if (jump && onFloor && !player.jumpHeld) {
      player.sprite.setVelocityY(JUMP_VELOCITY);
    }
    player.jumpHeld = jump;
  }

  private updateGate() {
    const pressed =
      this.physics.overlap(this.fire.sprite, this.gatePlate) ||
      this.physics.overlap(this.water.sprite, this.gatePlate);
    this.gatePlate.setFillStyle(pressed ? 0xffdf75 : 0xd6b04f, pressed ? 1 : 0.9);
    this.gate.setVisible(!pressed);
    this.gate.body.enable = !pressed;
  }

  private updateHud() {
    const seconds = Math.max(0, Math.floor((this.time.now - this.startedAt) / 1000));
    this.scoreText.setText(
      [
        `時間 ${seconds}s`,
        `火鑽 ${this.fire?.gems ?? 0}/${this.totalFireGems}`,
        `水鑽 ${this.water?.gems ?? 0}/${this.totalWaterGems}`,
      ].join("\n"),
    );
  }

  private checkExit() {
    const fireReady = this.physics.overlap(this.fire.sprite, this.fireDoor);
    const waterReady = this.physics.overlap(this.water.sprite, this.waterDoor);
    if (fireReady && waterReady) {
      const seconds = Math.max(0, Math.floor((this.time.now - this.startedAt) / 1000));
      this.finish(`通關  ${seconds}s  火鑽 ${this.fire.gems}/${this.totalFireGems}  水鑽 ${this.water.gems}/${this.totalWaterGems}`);
    }
  }

  private handleHazard(player: PlayerState, hazard: HazardRect) {
    const kind = hazard.getData("hazard");
    const safe = (player.kind === "fire" && kind === "lava") || (player.kind === "water" && kind === "water");
    if (!safe) {
      const hazardName = kind === "acid" ? "綠毒池" : kind === "lava" ? "熔岩" : "水池";
      this.finish(`${player.label}碰到${hazardName}，按 R 重開`);
    }
  }

  private handleGem(player: PlayerState, gem: Phaser.Physics.Arcade.Sprite) {
    const kind = gem.getData("kind") as ElementKind;
    if (kind !== player.kind || !gem.active) {
      return;
    }
    gem.disableBody(true, true);
    player.gems += 1;
    this.updateHud();
  }

  private finish(message: string) {
    if (this.finished) {
      return;
    }

    this.finished = true;
    this.physics.pause();
    const panel = this.add.rectangle(WORLD_WIDTH / 2, WORLD_HEIGHT / 2, 610, 170, 0x0f1d18, 0.88);
    panel.setStrokeStyle(3, 0xdceee4, 0.55);
    panel.setDepth(40);
    this.add
      .text(WORLD_WIDTH / 2, WORLD_HEIGHT / 2 - 22, message, {
        color: "#f7fff9",
        fontSize: "30px",
        fontStyle: "900",
        fontFamily: "Inter, system-ui, sans-serif",
        align: "center",
      })
      .setOrigin(0.5)
      .setDepth(41);
    this.add
      .text(WORLD_WIDTH / 2, WORLD_HEIGHT / 2 + 42, "點擊或按 R 重新開始", {
        color: "#cbe5d1",
        fontSize: "20px",
        fontStyle: "800",
        fontFamily: "Inter, system-ui, sans-serif",
      })
      .setOrigin(0.5)
      .setDepth(41);
    this.input.once("pointerdown", () => this.scene.restart());
  }
}

const config: Phaser.Types.Core.GameConfig = {
  type: Phaser.CANVAS,
  parent: "game",
  width: WORLD_WIDTH,
  height: WORLD_HEIGHT,
  backgroundColor: "#13251f",
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
    width: WORLD_WIDTH,
    height: WORLD_HEIGHT,
  },
  physics: {
    default: "arcade",
    arcade: {
      gravity: { x: 0, y: 1080 },
      debug: false,
    },
  },
  scene: ForestTempleScene,
};

new Phaser.Game(config);
