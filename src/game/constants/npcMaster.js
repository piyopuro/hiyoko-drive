import { Map } from "./mapConfig";

//========ひよこたち========

export const NPCState = {
  IDLE: "idle",
  WALK: "walk",
};

export const NPCDirection = {
  FRONT: "front",
  BACK: "back",
  RIGHT: "right",
  LEFT: "left",
};

export const NPCAction = {
  JUMP_DURATION: 500,
  LANDING_DURATION: 230,
  JUMP_HEIGHT: 85,
};

export const NPCBehaviorType = {
  WANDER: "wander",
  FLEE: "flee",
  BOARD_BUS: "boardBus",
  RIDE_BUS: "rideBus",
  EXIT_BUS: "exitBus",
  RECOVER: "recover",
  FOOD_APPROACH: "foodApproach",
  FOOD_EAT: "foodEat",
  FOOD_HAPPY: "foodHappy",
};

export const NPCDragConfig = {
  HOLD_TIME: 150,
  HIT_RADIUS_PADDING: 14,
  LIFT_OFFSET_Y: 24,
  WOBBLE_ANGLE: 0.08,
  WOBBLE_SPEED: 0.012,
  RELEASE_VELOCITY_MULTIPLIER: 1.0,
  RELEASE_FRICTION: 0.82,
  RELEASE_STOP_SPEED: 8,
  RELEASE_LANDING_DURATION: 230,
  MAX_RELEASE_SPEED: 1600,
};

export const NPCFleeConfig = {
  AVOID_DISTANCE: 200,       //この距離までバスが来たら逃げる
  FLEE_DISTANCE: 300,        //どれくらい先まで逃げるか
  FLEE_SPEED_MULTIPLIER: 3, //普段の何倍で走るか
};

export const NPCEatConfig = {
  FOOD_DETECTION_RADIUS: 720,
  FOOD_APPROACH_SPEED_MULTIPLIER: 3,
};

export const NPCRecoverConfig = {
  SPEED: 200,
};

export const NPCWalkArea = {
  LEFT: 100,
  RIGHT: Map.WIDTH - 100,
  TOP: 120,
  BOTTOM: Map.HEIGHT - 120,
};


//ひよこたちの基本情報
export const npcMaster = {
  hiyoko: {
    imageKey: "npcHiyoko01",

    frameWidth: 64,
    frameHeight: 64,

    drawWidth: 64,
    drawHeight: 64,

    speed: 75,//75

    animationInterval: 180,

    walkFrames: [1, 0, 2, 0],

    directionRows: {
      right: 0,
      left: 1,
      front: 2,
      back: 3,
    },

    waitTime: {
      min: 1000,
      max: 3000,
    },

    shadow: {
      offsetY: 0,
      width: 18,
      height: 6,
    },
  },

  /*
  実装予定

  rareHiyoko: {
    imageKey: "npcRareHiyoko01",

    frameWidth: 64,
    frameHeight: 64,

    drawWidth: 64,
    drawHeight: 64,

    speed: 90,

    animationInterval: 160,

    walkFrames: [1, 0, 2, 0],

    directionRows: {
      front: 0,
      back: 1,
      right: 2,
      left: 3,
    },

    waitTime: {
      min: 800,
      max: 2000,
    },
  },
  */
};

