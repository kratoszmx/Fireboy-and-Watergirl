import Phaser from "phaser";
import "./styles.css";

const WORLD_WIDTH = 800;
const WORLD_HEIGHT = 600;
const SPEED = 190;
const JUMP = -420;

type ElementKind = "fire" | "water";
type HazardKind = "fire" | "water" | "acid";

type SolidImage = Phaser.Physics.Arcade.Image & {
  body: Phaser.Physics.Arcade.StaticBody;
};

type SolidRect = Phaser.GameObjects.Rectangle & {
  body: Phaser.Physics.Arcade.StaticBody;
};

type PlayerState = {
  kind: ElementKind;
  sprite: Phaser.Physics.Arcade.Sprite;
  keys: {
    left: Phaser.Input.Keyboard.Key;
    right: Phaser.Input.Keyboard.Key;
    jump: Phaser.Input.Keyboard.Key;
  };
  touch: {
    left: boolean;
    right: boolean;
    jump: boolean;
  };
  marker: Phaser.GameObjects.Arc;
  tag: Phaser.GameObjects.Text;
  collected: number;
  atDoor: boolean;
  jumpHeld: boolean;
};

type PlatformDef = {
  x: number;
  y: number;
  scaleX: number;
  scaleY?: number;
};

type HazardDef = {
  x: number;
  y: number;
  width: number;
  kind: HazardKind;
};

type GemDef = {
  x: number;
  y: number;
  kind: ElementKind;
};

type LevelDef = {
  title: string;
  fireStart: [number, number];
  waterStart: [number, number];
  fireDoor: [number, number];
  waterDoor: [number, number];
  platforms: PlatformDef[];
  hazards: HazardDef[];
  gems: GemDef[];
  gates?: { x: number; y: number; height: number; plate: [number, number] }[];
  bombs?: { x: number; y: number; vx: number }[];
};

const LEVELS: LevelDef[] = [
  {
    title: "Forest Steps",
    fireStart: [72, 506],
    waterStart: [128, 506],
    fireDoor: [365, 88],
    waterDoor: [435, 88],
    platforms: [
      { x: 400, y: 584, scaleX: 2 },
      { x: 400, y: 455, scaleX: 0.78 },
      { x: 154, y: 372, scaleX: 0.55 },
      { x: 646, y: 372, scaleX: 0.55 },
      { x: 400, y: 286, scaleX: 0.7 },
      { x: 235, y: 185, scaleX: 0.45 },
      { x: 565, y: 185, scaleX: 0.45 },
      { x: 400, y: 124, scaleX: 0.42 },
    ],
    hazards: [
      { x: 220, y: 552, width: 150, kind: "fire" },
      { x: 580, y: 552, width: 150, kind: "water" },
      { x: 400, y: 552, width: 110, kind: "acid" },
      { x: 155, y: 341, width: 94, kind: "water" },
      { x: 645, y: 341, width: 94, kind: "fire" },
    ],
    gems: [
      { x: 230, y: 416, kind: "fire" },
      { x: 570, y: 416, kind: "water" },
      { x: 236, y: 146, kind: "water" },
      { x: 566, y: 146, kind: "fire" },
    ],
  },
  {
    title: "Hold the Gate",
    fireStart: [88, 506],
    waterStart: [146, 506],
    fireDoor: [676, 334],
    waterDoor: [734, 334],
    platforms: [
      { x: 400, y: 584, scaleX: 2 },
      { x: 190, y: 454, scaleX: 0.6 },
      { x: 610, y: 454, scaleX: 0.6 },
      { x: 400, y: 342, scaleX: 0.62 },
      { x: 650, y: 374, scaleX: 0.64 },
      { x: 140, y: 260, scaleX: 0.45 },
      { x: 400, y: 210, scaleX: 0.48 },
      { x: 660, y: 160, scaleX: 0.5 },
    ],
    hazards: [
      { x: 262, y: 552, width: 160, kind: "water" },
      { x: 540, y: 552, width: 160, kind: "fire" },
      { x: 400, y: 552, width: 72, kind: "acid" },
      { x: 400, y: 313, width: 92, kind: "acid" },
    ],
    gems: [
      { x: 190, y: 414, kind: "water" },
      { x: 612, y: 414, kind: "fire" },
      { x: 140, y: 222, kind: "fire" },
      { x: 400, y: 172, kind: "water" },
    ],
    gates: [{ x: 402, y: 506, height: 122, plate: [120, 552] }],
  },
  {
    title: "Two Routes",
    fireStart: [74, 506],
    waterStart: [132, 506],
    fireDoor: [104, 98],
    waterDoor: [696, 98],
    platforms: [
      { x: 400, y: 584, scaleX: 2 },
      { x: 160, y: 464, scaleX: 0.5 },
      { x: 640, y: 464, scaleX: 0.5 },
      { x: 400, y: 418, scaleX: 0.45 },
      { x: 120, y: 330, scaleX: 0.45 },
      { x: 680, y: 330, scaleX: 0.45 },
      { x: 400, y: 276, scaleX: 0.56 },
      { x: 132, y: 160, scaleX: 0.48 },
      { x: 668, y: 160, scaleX: 0.48 },
    ],
    hazards: [
      { x: 225, y: 552, width: 150, kind: "fire" },
      { x: 575, y: 552, width: 150, kind: "water" },
      { x: 400, y: 552, width: 112, kind: "acid" },
      { x: 120, y: 300, width: 92, kind: "water" },
      { x: 680, y: 300, width: 92, kind: "fire" },
    ],
    gems: [
      { x: 160, y: 426, kind: "fire" },
      { x: 640, y: 426, kind: "water" },
      { x: 400, y: 238, kind: "fire" },
      { x: 400, y: 238, kind: "water" },
      { x: 132, y: 122, kind: "water" },
      { x: 668, y: 122, kind: "fire" },
    ],
    bombs: [
      { x: 385, y: 382, vx: 145 },
      { x: 416, y: 240, vx: -125 },
    ],
  },
];

class FireWaterScene extends Phaser.Scene {
  private levelIndex = 0;
  private platforms!: Phaser.Physics.Arcade.StaticGroup;
  private hazards!: Phaser.Physics.Arcade.StaticGroup;
  private gems!: Phaser.Physics.Arcade.StaticGroup;
  private doors!: Phaser.Physics.Arcade.StaticGroup;
  private plates!: Phaser.Physics.Arcade.StaticGroup;
  private gates: SolidRect[] = [];
  private bombs!: Phaser.Physics.Arcade.Group;
  private fire!: PlayerState;
  private water!: PlayerState;
  private hud!: Phaser.GameObjects.Text;
  private banner!: Phaser.GameObjects.Text;
  private restartKey!: Phaser.Input.Keyboard.Key;
  private nextKey!: Phaser.Input.Keyboard.Key;
  private totalFireGems = 0;
  private totalWaterGems = 0;
  private finished = false;

  constructor() {
    super("fire-water");
  }

  preload() {
    this.load.image("sky", "/assets/sky.png");
    this.load.image("ground", "/assets/platform.png");
    this.load.image("star", "/assets/star.png");
    this.load.image("bomb", "/assets/bomb.png");
    this.load.image("door", "/assets/door.png");
    this.load.image("dangerFire", "/assets/danger1.png");
    this.load.image("dangerWater", "/assets/danger2.png");
    this.load.spritesheet("dude", "/assets/dude.png", { frameWidth: 32, frameHeight: 48 });
    this.load.spritesheet("partner", "/assets/p2.png", { frameWidth: 32, frameHeight: 48 });
  }

  create() {
    this.physics.world.setBounds(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
    this.restartKey = this.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.R);
    this.nextKey = this.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.N);
    this.createAnimations();
    this.createLevel(0);
  }

  update() {
    if (Phaser.Input.Keyboard.JustDown(this.restartKey)) {
      this.createLevel(this.levelIndex);
      return;
    }

    if (Phaser.Input.Keyboard.JustDown(this.nextKey)) {
      this.createLevel((this.levelIndex + 1) % LEVELS.length);
      return;
    }

    if (this.finished) return;
    this.movePlayer(this.fire);
    this.movePlayer(this.water);
    this.updateGates();
    this.updateHud();
    this.checkDoors();
  }

  private createLevel(levelIndex: number) {
    this.children.removeAll(true);
    this.physics.resume();
    this.physics.world.colliders.destroy();
    this.gates = [];
    this.finished = false;
    this.levelIndex = levelIndex;
    this.totalFireGems = 0;
    this.totalWaterGems = 0;

    const level = LEVELS[levelIndex];
    this.add.image(WORLD_WIDTH / 2, WORLD_HEIGHT / 2, "sky").setDisplaySize(WORLD_WIDTH, WORLD_HEIGHT);

    this.platforms = this.physics.add.staticGroup();
    this.hazards = this.physics.add.staticGroup();
    this.gems = this.physics.add.staticGroup();
    this.doors = this.physics.add.staticGroup();
    this.plates = this.physics.add.staticGroup();
    this.bombs = this.physics.add.group({ collideWorldBounds: true, bounceX: 1, bounceY: 1 });

    for (const platform of level.platforms) this.addPlatform(platform);
    for (const hazard of level.hazards) this.addHazard(hazard);
    for (const gem of level.gems) this.addGem(gem);
    this.addDoor(level.fireDoor, "fire");
    this.addDoor(level.waterDoor, "water");
    for (const gate of level.gates ?? []) this.addGate(gate);
    for (const bomb of level.bombs ?? []) this.addBomb(bomb);

    this.fire = this.addPlayer("fire", "dude", level.fireStart, {
      left: Phaser.Input.Keyboard.KeyCodes.LEFT,
      right: Phaser.Input.Keyboard.KeyCodes.RIGHT,
      jump: Phaser.Input.Keyboard.KeyCodes.UP,
    });
    this.water = this.addPlayer("water", "partner", level.waterStart, {
      left: Phaser.Input.Keyboard.KeyCodes.A,
      right: Phaser.Input.Keyboard.KeyCodes.D,
      jump: Phaser.Input.Keyboard.KeyCodes.W,
    });

    this.physics.add.collider(this.fire.sprite, this.platforms);
    this.physics.add.collider(this.water.sprite, this.platforms);
    this.physics.add.collider(this.bombs, this.platforms);
    this.physics.add.collider(this.fire.sprite, this.bombs, () => this.fail("火人被機關撞到"));
    this.physics.add.collider(this.water.sprite, this.bombs, () => this.fail("水人被機關撞到"));
    this.physics.add.overlap(this.fire.sprite, this.hazards, (_player, hazard) =>
      this.hitHazard(this.fire, hazard as Phaser.Physics.Arcade.Image | SolidRect),
    );
    this.physics.add.overlap(this.water.sprite, this.hazards, (_player, hazard) =>
      this.hitHazard(this.water, hazard as Phaser.Physics.Arcade.Image | SolidRect),
    );
    this.physics.add.overlap(this.fire.sprite, this.gems, (_player, gem) =>
      this.collectGem(this.fire, gem as Phaser.Physics.Arcade.Image),
    );
    this.physics.add.overlap(this.water.sprite, this.gems, (_player, gem) =>
      this.collectGem(this.water, gem as Phaser.Physics.Arcade.Image),
    );
    this.physics.add.overlap(this.fire.sprite, this.doors, (_player, door) =>
      this.markDoor(this.fire, door as Phaser.Physics.Arcade.Image),
    );
    this.physics.add.overlap(this.water.sprite, this.doors, (_player, door) =>
      this.markDoor(this.water, door as Phaser.Physics.Arcade.Image),
    );

    this.createTouchControls();
    this.createHud(level);
  }

  private createAnimations() {
    if (this.anims.exists("left")) return;
    this.anims.create({
      key: "left",
      frames: this.anims.generateFrameNumbers("dude", { start: 0, end: 3 }),
      frameRate: 10,
      repeat: -1,
    });
    this.anims.create({ key: "turn", frames: [{ key: "dude", frame: 4 }], frameRate: 1 });
    this.anims.create({
      key: "right",
      frames: this.anims.generateFrameNumbers("dude", { start: 5, end: 8 }),
      frameRate: 10,
      repeat: -1,
    });
  }

  private addPlatform(def: PlatformDef) {
    const platform = this.platforms.create(def.x, def.y, "ground") as SolidImage;
    platform.setScale(def.scaleX, def.scaleY ?? 1);
    platform.refreshBody();
  }

  private addHazard(def: HazardDef) {
    if (def.kind === "acid") {
      const rect = this.add.rectangle(def.x, def.y, def.width, 22, 0x56d23d, 0.95).setStrokeStyle(2, 0xd8ff88);
      rect.setData("kind", "acid");
      this.physics.add.existing(rect, true);
      const body = rect.body as Phaser.Physics.Arcade.StaticBody;
      body.setSize(def.width, 26);
      body.updateFromGameObject();
      this.hazards.add(rect);
      return;
    }

    const key = def.kind === "fire" ? "dangerFire" : "dangerWater";
    const img = this.hazards.create(def.x, def.y, key) as SolidImage;
    img.setData("kind", def.kind);
    img.setDisplaySize(def.width, 24);
    img.refreshBody();
  }

  private addGem(def: GemDef) {
    const gem = this.gems.create(def.x, def.y, "star") as SolidImage;
    gem.setData("kind", def.kind);
    gem.setTint(def.kind === "fire" ? 0xff5733 : 0x30c7ff);
    gem.setScale(1.1);
    gem.refreshBody();
    if (def.kind === "fire") this.totalFireGems += 1;
    else this.totalWaterGems += 1;
  }

  private addDoor(position: [number, number], kind: ElementKind) {
    const door = this.doors.create(position[0], position[1], "door") as SolidImage;
    door.setData("kind", kind);
    door.setTint(kind === "fire" ? 0xff4f2f : 0x2fbfff);
    door.setScale(1.6, 2.2);
    door.refreshBody();
    this.add
      .text(position[0], position[1] + 56, kind === "fire" ? "火門" : "水門", {
        color: kind === "fire" ? "#8f1800" : "#004c8f",
        fontFamily: "Inter, system-ui, sans-serif",
        fontSize: "15px",
        fontStyle: "900",
        backgroundColor: "rgba(255,255,255,0.55)",
        padding: { x: 5, y: 2 },
      })
      .setOrigin(0.5);
  }

  private addGate(def: NonNullable<LevelDef["gates"]>[number]) {
    const plate = this.add.rectangle(def.plate[0], def.plate[1], 78, 14, 0xf8d24d).setStrokeStyle(2, 0x7b5c11);
    this.physics.add.existing(plate, true);
    const plateBody = plate.body as Phaser.Physics.Arcade.StaticBody;
    plateBody.setSize(88, 28);
    plateBody.updateFromGameObject();
    this.plates.add(plate);

    const gate = this.add.rectangle(def.x, def.y, 30, def.height, 0x3a2b17).setStrokeStyle(2, 0xf8d24d);
    this.physics.add.existing(gate, true);
    const gateBody = gate.body as Phaser.Physics.Arcade.StaticBody;
    gateBody.setSize(30, def.height);
    gateBody.updateFromGameObject();
    this.platforms.add(gate);
    this.gates.push(gate as SolidRect);
  }

  private addBomb(def: NonNullable<LevelDef["bombs"]>[number]) {
    const bomb = this.bombs.create(def.x, def.y, "bomb") as Phaser.Physics.Arcade.Image;
    bomb.setScale(1.5);
    bomb.setVelocity(def.vx, 0);
    bomb.setBounce(1, 1);
    bomb.setCollideWorldBounds(true);
  }

  private addPlayer(
    kind: ElementKind,
    texture: string,
    start: [number, number],
    keyCodes: { left: number; right: number; jump: number },
  ): PlayerState {
    const sprite = this.physics.add.sprite(start[0], start[1], texture);
    const color = kind === "fire" ? 0xff4f2f : 0x2fbfff;
    const label = kind === "fire" ? "火" : "水";
    const marker = this.add.circle(start[0], start[1] + 18, 19, color, 0.28).setStrokeStyle(3, color, 0.85).setDepth(3);
    const tag = this.add
      .text(start[0], start[1] - 33, label, {
        color: "#ffffff",
        fontFamily: "Inter, system-ui, sans-serif",
        fontSize: "15px",
        fontStyle: "900",
        backgroundColor: Phaser.Display.Color.IntegerToColor(color).rgba,
        padding: { x: 5, y: 2 },
      })
      .setOrigin(0.5)
      .setDepth(6);
    sprite.setTint(color);
    sprite.setDepth(5);
    sprite.setBounce(0.08);
    sprite.setCollideWorldBounds(true);
    sprite.body.setSize(22, 40);
    sprite.body.setOffset(5, 8);
    return {
      kind,
      sprite,
      keys: {
        left: this.input.keyboard!.addKey(keyCodes.left),
        right: this.input.keyboard!.addKey(keyCodes.right),
        jump: this.input.keyboard!.addKey(keyCodes.jump),
      },
      touch: { left: false, right: false, jump: false },
      marker,
      tag,
      collected: 0,
      atDoor: false,
      jumpHeld: false,
    };
  }

  private createHud(level: LevelDef) {
    this.hud = this.add.text(12, 12, "", {
      color: "#081620",
      fontFamily: "Inter, system-ui, sans-serif",
      fontSize: "18px",
      fontStyle: "800",
      backgroundColor: "rgba(255,255,255,0.45)",
      padding: { x: 8, y: 6 },
    });
    this.banner = this.add
      .text(WORLD_WIDTH / 2, 20, `第 ${this.levelIndex + 1} 關 ${level.title}   火: 方向鍵   水: WASD   R 重開   N 下一關`, {
        color: "#082131",
        fontFamily: "Inter, system-ui, sans-serif",
        fontSize: "17px",
        fontStyle: "900",
        backgroundColor: "rgba(255,255,255,0.48)",
        padding: { x: 10, y: 6 },
      })
      .setOrigin(0.5, 0);
    this.updateHud();
  }

  private createTouchControls() {
    const showTouch =
      this.sys.game.device.input.touch ||
      navigator.maxTouchPoints > 0 ||
      window.matchMedia("(pointer: coarse)").matches;
    if (!showTouch) return;

    this.addTouchButton(58, 530, "←", 0x30c7ff, this.water.touch, "left");
    this.addTouchButton(136, 530, "→", 0x30c7ff, this.water.touch, "right");
    this.addTouchButton(96, 462, "↑", 0x30c7ff, this.water.touch, "jump");
    this.addTouchButton(664, 530, "←", 0xff6b37, this.fire.touch, "left");
    this.addTouchButton(742, 530, "→", 0xff6b37, this.fire.touch, "right");
    this.addTouchButton(704, 462, "↑", 0xff6b37, this.fire.touch, "jump");
  }

  private addTouchButton(
    x: number,
    y: number,
    label: string,
    color: number,
    target: PlayerState["touch"],
    key: keyof PlayerState["touch"],
  ) {
    const ring = this.add.circle(x, y, 30, color, 0.22).setStrokeStyle(3, color, 0.75).setDepth(20);
    const text = this.add
      .text(x, y - 2, label, {
        color: "#ffffff",
        fontFamily: "Inter, system-ui, sans-serif",
        fontSize: "28px",
        fontStyle: "900",
      })
      .setOrigin(0.5)
      .setDepth(21);
    const zone = this.add.zone(x, y, 76, 76).setInteractive().setDepth(22);
    const press = () => {
      target[key] = true;
      ring.setFillStyle(color, 0.4);
    };
    const release = () => {
      target[key] = false;
      ring.setFillStyle(color, 0.22);
    };
    zone.on("pointerdown", press);
    zone.on("pointerup", release);
    zone.on("pointerout", release);
    zone.on("pointerupoutside", release);
    text.setInteractive().on("pointerdown", press);
  }

  private movePlayer(player: PlayerState) {
    const left = player.keys.left.isDown || player.touch.left;
    const right = player.keys.right.isDown || player.touch.right;
    const jump = player.keys.jump.isDown || player.touch.jump;
    const body = player.sprite.body as Phaser.Physics.Arcade.Body;
    player.marker.setPosition(player.sprite.x, player.sprite.y + 18);
    player.tag.setPosition(player.sprite.x, player.sprite.y - 33);

    if (left && !right) {
      player.sprite.setVelocityX(-SPEED);
      player.sprite.anims.play("left", true);
    } else if (right && !left) {
      player.sprite.setVelocityX(SPEED);
      player.sprite.anims.play("right", true);
    } else {
      player.sprite.setVelocityX(0);
      player.sprite.anims.play("turn", true);
    }

    if (jump && !player.jumpHeld && (body.blocked.down || body.touching.down)) {
      player.sprite.setVelocityY(JUMP);
    }
    player.jumpHeld = jump;
  }

  private hitHazard(player: PlayerState, object: Phaser.Physics.Arcade.Image | SolidRect) {
    const kind = object.getData("kind") as HazardKind;
    if ((player.kind === "fire" && kind === "fire") || (player.kind === "water" && kind === "water")) {
      return;
    }
    const name = player.kind === "fire" ? "火人" : "水人";
    const hazard = kind === "acid" ? "綠色毒池" : kind === "fire" ? "火池" : "水池";
    this.fail(`${name}碰到${hazard}`);
  }

  private collectGem(player: PlayerState, gem: Phaser.Physics.Arcade.Image) {
    if (!gem.active || gem.getData("kind") !== player.kind) return;
    gem.disableBody(true, true);
    player.collected += 1;
    this.updateHud();
  }

  private markDoor(player: PlayerState, door: Phaser.Physics.Arcade.Image) {
    if (door.getData("kind") === player.kind) {
      player.atDoor = true;
    }
  }

  private updateGates() {
    if (this.gates.length === 0) return;
    const pressed = this.physics.overlap(this.fire.sprite, this.plates) || this.physics.overlap(this.water.sprite, this.plates);
    for (const gate of this.gates) {
      gate.setVisible(!pressed);
      gate.body.enable = !pressed;
    }
  }

  private updateHud() {
    if (!this.hud) return;
    this.hud.setText([
      `第 ${this.levelIndex + 1}/${LEVELS.length} 關`,
      `火星 ${this.fire?.collected ?? 0}/${this.totalFireGems}`,
      `水星 ${this.water?.collected ?? 0}/${this.totalWaterGems}`,
    ]);
  }

  private checkDoors() {
    this.fire.atDoor = this.physics.overlap(this.fire.sprite, this.doors.children.entries[0] as Phaser.Physics.Arcade.Image);
    this.water.atDoor = this.physics.overlap(this.water.sprite, this.doors.children.entries[1] as Phaser.Physics.Arcade.Image);
    if (this.fire.atDoor && this.water.atDoor) {
      this.finish();
    }
  }

  private finish() {
    this.finished = true;
    const next = this.levelIndex + 1 < LEVELS.length ? "點擊或按 N 進下一關" : "已通過全部關卡，點擊重玩";
    this.showPanel(`通關：${LEVELS[this.levelIndex].title}`, next, () => {
      this.createLevel((this.levelIndex + 1) % LEVELS.length);
    });
  }

  private fail(message: string) {
    this.finished = true;
    this.physics.pause();
    this.showPanel(`${message}`, "點擊或按 R 重開", () => this.createLevel(this.levelIndex));
  }

  private showPanel(title: string, subtitle: string, onClick: () => void) {
    this.add.rectangle(WORLD_WIDTH / 2, WORLD_HEIGHT / 2, 500, 150, 0xffffff, 0.86).setStrokeStyle(4, 0x1f3440).setDepth(30);
    this.add
      .text(WORLD_WIDTH / 2, WORLD_HEIGHT / 2 - 24, title, {
        color: "#102131",
        fontFamily: "Inter, system-ui, sans-serif",
        fontSize: "28px",
        fontStyle: "900",
      })
      .setOrigin(0.5)
      .setDepth(31);
    this.add
      .text(WORLD_WIDTH / 2, WORLD_HEIGHT / 2 + 34, subtitle, {
        color: "#244b5e",
        fontFamily: "Inter, system-ui, sans-serif",
        fontSize: "19px",
        fontStyle: "800",
      })
      .setOrigin(0.5)
      .setDepth(31);
    this.input.once("pointerdown", onClick);
  }
}

const config: Phaser.Types.Core.GameConfig = {
  type: Phaser.CANVAS,
  parent: "game",
  width: WORLD_WIDTH,
  height: WORLD_HEIGHT,
  backgroundColor: "#79cfeb",
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
    width: WORLD_WIDTH,
    height: WORLD_HEIGHT,
  },
  physics: {
    default: "arcade",
    arcade: {
      gravity: { x: 0, y: 950 },
      debug: false,
    },
  },
  scene: FireWaterScene,
};

new Phaser.Game(config);
