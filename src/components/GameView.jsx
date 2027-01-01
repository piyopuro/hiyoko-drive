import { useState, useEffect, useRef } from "react";
import { VERSION } from "../version";
import SoundManager from "../SoundManager";

//おうちモード
import HomeMode from "./HomeMode";

//ゲーム内共通
import { clamp } from "../game/utils/math";
import {
  drawShadow,
  drawRectShadow,
  worldToScreen,
  screenToWorld,
} from "../game/utils/draw";

//世界とカメラの情報
import {
  Map,
  Screen,
} from "../game/constants/mapConfig";
import {
  getTerrainAt,
  findRoadPath,
} from "../game/constants/mapGrid.js";

//道路関係者
import { roadMap } from "../game/constants/roadConfig";
import { drawRoads } from "../game/road/road";


//車基本ステータス
import {
  Direction,
  Frame,
  State,
  vehicleMaster,
} from "../game/constants/vehicleMaster";

//車メニュー関係者
import {
  getVehicleMenuTabRect,
  toggleVehicleMenu,
  updateVehicleMenu,
  getVehicleMenuVehicles,
  drawVehicleMenuTab,
  drawVehicleMenu,
} from "../game/vehicleMenu";

//ごはんメニュー関係者
import {
  getFoodMenuPanelRect,
  isTapFoodMenuTag,
  toggleFoodMenu,
  updateFoodMenu,
  drawFoodMenu,
  drawFoodMenuTab,
  getTappedMenuFood,
  startFoodDrop,
  updateFoodDrops,
  drawFoodDrops,
  drawFoodObject,
} from "../game/others/feeding";


//ひよこカー関係者
import {
  TrafficCar,
  TrafficCarMode,
  createTrafficCar,
  drawTrafficCar,
  updateTrafficCar,
  getTappedTrafficCar,
  updateLoadedTrafficCars,
  updateCarCarrierUpperDeckCars,
} from "../game/trafficCar/trafficCar";

//NPC関係者
import {
  NPCBehaviorType,
  NPCDragConfig,
  npcMaster,
} from "../game/constants/npcMaster";
import {
  createNPC,
  startNPCJump,
  startNPCDrag,
  updateNPCDrag,
  endNPCDrag,
  drawNPC,
  updateNPCs,
} from "../game/npc/npc";
//おうち関係者
import {
  HiyokoHouse,
  createHiyokoHouse,
  updateHiyokoHouseDoor,
  drawHiyokoHouse,
  isPointInsideHiyokoHouse,
  startHiyokoHousePounce,
  updateHiyokoHouseEntry,
  drawHiyokoHouseEntryButtons,
  handleHiyokoHouseEntryTap,
  startHiyokoHouseEvent,
  finishHiyokoHouseEvent,
  startHiyokoHouseEnter
} from "../game/others/hiyokoHouse";

//エフェクト関係者
import {
  Effect,
  createTapSparkles,
  createHiyokoHouseSparkles,
  createStarSparkles,
  updateVisualEffects,
  drawVisualEffects,
} from "../game/effects/effect";
//トランジション関係者
import {
  updateTransition,
  drawTransition,
  drawLoadingScreen,
  showLoadingScreen,
  hideLoadingScreen,
  startStarTransitionIn,
  startStarTransitionOut,
} from "../game/effects/transition";

//電車関係者
import { Railway } from "../game/constants/railwayConfig";
import {
  drawRailways,
  drawCrossing,
  drawTrain,
  drawTrainPassengers,
  getCrossingRect,
  getTrainRect,
  getTappedTrainCarIndex,
  startTrain,
  createTrainPassenger,
  updateCrossing,
  updateTrain
} from "../game/railway/railway";


//車アクション関係者
import {
  getFireFightHiyokoPosition,
  drawFireFightHiyoko,
  drawFireFightHiyokoShadow,
  drawFireFightWater,
  updateFireFightAction,
} from "../game/vehicle/fireEngineAction";

import {
  PoliceCarAction,
  updatePoliceCarAction,
} from "../game/vehicle/policeCarAction";

import {
  CarAction,
  updateCarAction,
} from "../game/vehicle/carAction";

import {
  CarCarrierState,
  CarCarrierEvent,
  CarCarrierConfig,
  startCarCarrierLoading,
  finishCarCarrierLoading,
  startCarCarrierUnloading,
  finishCarCarrierUnloading,
  tryLoadTrafficCar,
  drawCarCarrierRamp,
  updateCarCarrierUnloading,
  drawCarCarrierLowerDeck,
} from "../game/vehicle/carCarrierAction.js";

//その他
//シャボン玉関係者
import {
  BubbleGame,
  createMapBubble,
  drawMapBubble,
  startBubbleGame,
  updateBubbles,
  drawBubbles,
} from "../game/others/bubbleGame";
//たまご関係者
import {
  EggGame,
  createRandomMapEgg,
  drawMapEgg,
  updateMapEggs,
  isMapEggHit,
  createEggGame,
  drawEggEvent,
  isEggEventPanelHit,
  isEggHit,
  crackEgg,
  updateEggEffectParticles,
  finishEggEvent,
} from "../game/others/eggGame";
//インク池関係者
import {
  createRandomColorPuddles,
  drawColorPuddle,
  updateColorPuddleCollision,
  updateInkSplashes,
  drawInkSplashes,
} from "../game/others/colorPuddle";

//ゲームの中身を描いてるところだよ。
function GameView() {


  //========画面管理人たち========

  const [screenSize, setScreenSize] = useState({
    width: window.innerWidth,
    height: window.innerHeight
  });
  //画面拡縮率計算君
  const scale = Math.min(
    screenSize.width / 1920,
    screenSize.height / 1440
  );
  const canvasRef = useRef(null);
  const ctxRef = useRef(null);



  //========ゲーム状態管理人たち========

  //現在のモード管理人
  const [isHomeMode, setIsHomeMode] = useState(false);  //　false：通常マップ　true：おうちモード
  const isHomeModeRef = useRef(false);

  useEffect(() => {
    isHomeModeRef.current = isHomeMode;
  }, [isHomeMode]);

  const transitionImageRef = useRef("loading01");
  const [isHomeLoading, setIsHomeLoading] = useState(false);


  //========のりものの状態管理人たち========

  //のりものたちの状態の記録係
  const [vehicles, setVehicles] = useState([
    {
      id: 1,

      type: "bus",
      skin: "yellow",

      position: {
        x: Map.WIDTH / 2,
        y: Map.HEIGHT / 2,
      },

      target: {
        x: 5000,
        y: 2000,
      },

      // 道路に沿って移動するときの経路
      roadPath: null,
      // 次に目指す経路の地点番号
      roadPathIndex: 0,

      direction: Direction.RIGHT,
      frame: Frame.IDLE,
      state: State.STOP,

      transform: {
        scaleX: 1,
        scaleY: 1,
      },

      effect: {
        type: null, //発進ぽよん→start 停止ぽよん→stop
        startTime: 0,
        duration: 0,
      },
    },
  ]);

  const vehiclesRef = useRef(vehicles); //車の情報

  //ひよこカー管理人
  const trafficCarsRef = useRef(null);

  if (!trafficCarsRef.current) {
    trafficCarsRef.current = [
      createTrafficCar("hiyokoCar01", 10, 2),
      createTrafficCar("hiyokoCar01", 13, 10),
      createTrafficCar("hiyokoCar02", 19, 8),
      createTrafficCar("hiyokoCar03", 21, 14),];
  }



  //========ひよこの状態管理人たち========

  //ひよこ管理人
  const npcsRef = useRef(null);

  if (!npcsRef.current) {
    npcsRef.current = [
      createNPC("hiyoko", 500, 540),
      createNPC("hiyoko", 3600, 2000),
      createNPC("hiyoko", 2200, 1300),
      createNPC("hiyoko", 2800, 1800),
      createNPC("hiyoko", 3000, 1440),
    ].filter(Boolean);
  }

  //ひよこ長押し・摘まみ操作の管理人
  const npcPointerRef = useRef({
    npc: null,
    pointerId: null,
    timerId: null,
    isDragging: false,
    startX: 0,
    startY: 0,
    lastX: 0,
    lastY: 0,
  });

  //ひよこカーつまみの管理人
  const trafficCarPointerRef = useRef({
    car: null,
    pointerId: null,
    timerId: null,
    isDragging: false,

    startX: 0,
    startY: 0,
    lastX: 0,
    lastY: 0,

    grabOffsetX: 0,
    grabOffsetY: 0,
  });

  const imagesRef = useRef({});


  // ======== オブジェクト管理人たち ========

  //インク池ランダム座標管理人
  const colorPuddlesRef = useRef(null);
  if (colorPuddlesRef.current === null) {
    colorPuddlesRef.current = createRandomColorPuddles();
  }
  //インクとびちり管理人
  const inkSplashesRef = useRef([]);

  //シャボン玉管理人
  const bubbleGameRef = useRef({
    mapBubble: null,
    bubbles: [],
    respawnTime: null,
  });

  //たまご管理人
  const eggGameRef = useRef(
    createEggGame()
  );

  //おうち管理人
  const hiyokoHouseRef = useRef(null);
  if (hiyokoHouseRef.current === null) {
    hiyokoHouseRef.current = createHiyokoHouse();
  }

  //いろんなエフェクト管理人
  const visualEffectsRef = useRef([]);



  //========電車========
  //車両管理人
  const railwayRef = useRef({
    crossing: {
      isRinging: false,

      frame: 0, //通常時0、警報1と2

      lastFrameTime: 0,
    },

    train: {
      isRunning: false,
      isWaiting: false,

      //右向きなら1、左向きなら-1
      direction: 1,

      x: 0,
      y: 0,

      startTime: 0,
    },
  });

  //乗客管理人
  const trainPassengersRef = useRef([]);


  //========メニュー管理人たち========
  const vehicleMenuRef = useRef({
    isOpen: false,

    startTime: 0,
    startProgress: 0,
    targetProgress: 0,

    progress: 0,  //閉じてる？開いてる？
  });

  const vehicleSelectEffectRef = useRef({
    type: null,
    startTime: 0,
  });

  const foodMenuRef = useRef({
    isOpen: false,
    startTime: 0,
    startProgress: 0,
    targetProgress: 0,
    progress: 0,
  });

  // ごはん管理人
  const foodDropRef = useRef({
    animations: [],
    foods: [],
  });

  //========入力・出力の管理人たち========

  //ポインター（指）管理人
  const activePointerIdRef = useRef(null);
  // ひよこを摘まんでいる間、カメラを動かす指管理人
  const secondaryPointerIdRef = useRef(null);
  //無視する指管理人
  const ignoredPointerIdsRef = useRef(new Set());

  //カメラ座標管理人
  const cameraRef = useRef({
    x: 1920,
    y: 912,
    scale: 1,
  });

  //カメラ移動管理人
  const cameraDragRef = useRef({
    isDragging: false,
    wasDragging: false,

    startX: 0,
    startY: 0,
    lastX: 0,
    lastY: 0,

    velocityX: 0,
    velocityY: 0,

    edgeX: 0,   //-1 → 左端、 0 → 端ではない、+1 → 右端
    edgeY: 0,   //-1 → 上端、 0 → 端ではない、+1 → 下端

    edgePushX: 0,
    edgePushY: 0,
  });
  //カメラ移動管理人②
  const secondaryCameraDragRef = useRef({
    lastX: 0,
    lastY: 0,
    isDragging: false,
  });
  // 車が停止したあとのカメラ中央寄せ管理人
  const vehicleCameraRef = useRef({
    isCentering: false,
  });
  //ズーム管理
  const cameraZoomRef = useRef({
    active: false,
    startTime: 0,
    duration: 500,
    startScale: 1,
    targetScale: 1,

    // カメラ移動用
    startX: 0,
    startY: 0,
    targetX: 0,
    targetY: 0,

    moveCamera: false,
    onComplete: null, //ズーム完了通知用
  });

  // ======== システムマネージャーさんたち ========
  //音響担当
  const soundManagerRef = useRef(null);
  if (!soundManagerRef.current) {
    soundManagerRef.current = new SoundManager();
  }

  // AudioContextを必要なときに再開
  function activateAudioIfNeeded() {

    const audioContext = soundManagerRef.current.getAudioContext();

    if (audioContext.state === "running") {
      return;
    }

    // 毎回、現在の状態を見て再開を試みる
    soundManagerRef.current.resume();
  }

  //アニメーション担当
  const animationTimerRef = useRef(0);



  //======== デバッグ情報管理人たち ========

  const fpsDataRef = useRef({
    lastReportTime: performance.now(),
    previousFrameTime: null,
    frames: 0,
    maxFrameGap: 0,
    droppedFrames: 0,
  });
  const fpsDisplayRef = useRef(null);


  /*
  // デバッグ表示
  const debugDisplayRef = useRef(null);
  const debugLogsRef = useRef([]);

  // デバッグログ記録
  function addDebugLog(message) {
    const time = new Date().toLocaleTimeString(
      "ja-JP",
      {
        hour12: false,
        fractionalSecondDigits: 3,
      }
    );

    debugLogsRef.current.push(
      `${time}  ${message}`
    );

    // 最新8件だけ残す
    if (debugLogsRef.current.length > 24) {
      debugLogsRef.current.shift();
    }

    // 画面に反映
    if (debugDisplayRef.current) {
      debugDisplayRef.current.textContent =
        debugLogsRef.current.join("\n");
    }
  }
  */


  ////////////////////////////////////////////////////////////////////////
  //
  //                    ココから職人たち
  //
  ////////////////////////////////////////////////////////////////////////

  //ランダム再生係
  function playRandomSound(soundNames) {
    const soundName =
      soundNames[Math.floor(Math.random() * soundNames.length)];

    soundManagerRef.current.play(soundName);
  }


  //===============================
  //          当たり判定
  //===============================
  //付箋とかおさわりチェック係
  function isPointInsideRect(x, y, rect) {
    return (
      x >= rect.x &&
      x <= rect.x + rect.width &&
      y >= rect.y &&
      y <= rect.y + rect.height
    );
  }

  //車おさわりチェック係
  function getVehicleRect(vehicle) {
    const master = vehicleMaster[vehicle.type];

    const width =
      master.width * Math.abs(vehicle.transform.scaleX);

    const height =
      master.height * Math.abs(vehicle.transform.scaleY);

    return {
      x: vehicle.position.x - width / 2,
      y: vehicle.position.y - height / 2,
      width,
      height,
    };
  }

  //シャボン玉おさわりチェック係
  function isPointInsideBubble(x, y, bubble) {
    const hitDiameter =
      bubble.size *
      (BubbleGame.HIT_SIZE / BubbleGame.IMAGE_SIZE);

    const radius =
      hitDiameter / 2;

    const dx = x - bubble.x;
    const dy = y - bubble.y;

    return (
      dx * dx + dy * dy <=
      radius * radius
    );
  }

  //ちちゃいんままタップ判定係
  function getTappedMapBubble(x, y) {
    const bubble =
      bubbleGameRef.current.mapBubble;

    if (!bubble) {
      return false;
    }

    return isPointInsideBubble(
      x,
      y,
      {
        ...bubble,
        size: BubbleGame.MAP_BUBBLE_SIZE,
      }
    );
  }

  //おおきいんままタップ判定係
  function getTappedBubble(x, y) {
    for (
      let i =
        bubbleGameRef.current.bubbles.length - 1;
      i >= 0;
      i--
    ) {
      const bubble =
        bubbleGameRef.current.bubbles[i];

      if (bubble.state !== "floating") {
        continue;
      }

      if (isPointInsideBubble(x, y, bubble)) {
        return bubble;
      }
    }

    return null;
  }

  //タップしたひよこを探す係
  function getTappedNPC(x, y) {
    //後ろから調べると、手前に描かれたNPCが優先される
    for (
      let i = npcsRef.current.length - 1;
      i >= 0;
      i--
    ) {
      const npc = npcsRef.current[i];
      const master = npcMaster[npc.type];

      if (!master) {
        continue;
      }

      //バスに乗っているひよこは触れない
      if (npc.behavior.type === NPCBehaviorType.RIDE_BUS) {
        continue;
      }

      //ひよこおさわり判定。見た目より少し大きめにして誤タップを減らす
      const centerX = npc.position.x;
      const centerY = npc.position.y - master.drawHeight / 2;
      const radius =
        Math.max(master.drawWidth, master.drawHeight) / 2 +
        NPCDragConfig.HIT_RADIUS_PADDING;

      const dx = x - centerX;
      const dy = y - centerY;

      if (dx * dx + dy * dy <= radius * radius) {
        return npc;
      }
    }

    return null;
  }


  //===============================
  //            車本部
  //===============================
  //のりものの位置情報更新係
  function updatePosition(vehicle, master, dx, dy, distance, deltaTime) {

    // カーキャリアは荷下ろし中に移動しない
    if (
      vehicle.type === "carCarrier" &&
      vehicle.carrierEvent === CarCarrierEvent.UNLOADING
    ) {
      return;
    }


    if (vehicle.state === State.STOP) return;

    const vx = dx / distance;
    const vy = dy / distance;
    const moveDistance = master.speed * deltaTime;

    //目的地に着いたらこれ
    if (distance <= moveDistance) {

      vehicle.position = {
        x: vehicle.target.x,
        y: vehicle.target.y,
      };

      // 道路経路が残っている場合は次の地点へ
      if (
        vehicle.roadPath &&
        vehicle.roadPathIndex < vehicle.roadPath.length
      ) {
        const nextPoint = vehicle.roadPath[vehicle.roadPathIndex];

        vehicle.target = {
          x: nextPoint.x,
          y: nextPoint.y,
        };

        vehicle.roadPathIndex++;
        return;
      }



      // 最後の地点に到着したら停止
      vehicle.roadPath = null;
      vehicle.roadPathIndex = 0;
      vehicle.state = State.STOP;  //バスの状態は止まってるよ。
      vehicle.frame = Frame.IDLE;  //バスのアニメーションは待機モード

      startEffect(vehicle, "stop"); //停止のぽよん

      return;
    }

    vehicle.position = {
      x: vehicle.position.x + vx * moveDistance,
      y: vehicle.position.y + vy * moveDistance,
    };
  }

  //方向更新係
  function updateDirection(vehicle, dx, dy) {

    if (dx === 0 && dy === 0) {
      return;
    }

    if (Math.abs(dx) > Math.abs(dy)) {
      vehicle.direction =
        dx >= 0
          ? Direction.RIGHT
          : Direction.LEFT;
    } else {
      vehicle.direction =
        dy >= 0
          ? Direction.FRONT
          : Direction.BACK;
    }
  }

  //走行アニメーション係
  function updateAnimation(vehicle, animationTimerRef, deltaTime) {

    if (vehicle.state === State.STOP) {
      vehicle.frame = Frame.IDLE;
      return;
    }

    //アニメーションタイマーだよ。120msごとにアニメーションフレームを変えてね。
    animationTimerRef.current += deltaTime * 1000;

    if (animationTimerRef.current >= 120) {

      vehicle.frame =
        vehicle.frame === Frame.IDLE
          ? Frame.MOVE
          : Frame.IDLE;

      animationTimerRef.current -= 120;
    }
  }


  //ぽよん開始合図係
  function startEffect(vehicle, type) {
    vehicle.effect = {
      type,
      startTime: performance.now(),
      duration: Effect.DURATION,
    };

    //開始直後は通常サイズ
    vehicle.transform.scaleX = 1;
    vehicle.transform.scaleY = 1;
  }

  //ぽよん係
  function updateEffect(vehicle, now) {

    const effect = vehicle.effect;

    //ぽよん中ですか？
    if (effect.type === null) return;

    const elapsed = now - effect.startTime;       //経過時間（ミリ秒）
    const t = Math.min(elapsed / effect.duration, 1);   //ぽよん進捗
    const amount = 4 * t * (1 - t);     //放物線0～1

    if (effect.type === "start") {
      vehicle.transform.scaleX = 1 + amount * Effect.AMOUNT;
      vehicle.transform.scaleY = 1 - amount * Effect.AMOUNT;
    }
    if (effect.type === "stop") {
      vehicle.transform.scaleX = 1 - amount * Effect.AMOUNT;
      vehicle.transform.scaleY = 1 + amount * Effect.AMOUNT;
    }

    //ぽよん終了
    if (t >= 1) {
      vehicle.transform.scaleX = 1;
      vehicle.transform.scaleY = 1;
      effect.type = null;
    }

    return;

  }


  //のりもの監督
  function updateVehicle(now, deltaTime) {
    setVehicles((prevVehicles) => {
      const newVehicles = [...prevVehicles];

      const vehicle = {
        ...newVehicles[0],
        position: { ...newVehicles[0].position },
        target: { ...newVehicles[0].target },
        transform: { ...newVehicles[0].transform },
        effect: { ...newVehicles[0].effect },
        isInColorPuddle:
          newVehicles[0].isInColorPuddle ?? false,

        actionState: newVehicles[0].actionState
          ? {
            ...newVehicles[0].actionState,

            hiyoko: newVehicles[0].actionState.hiyoko
              ? { ...newVehicles[0].actionState.hiyoko }
              : undefined,
          }
          : undefined,
      };

      const master = vehicleMaster[vehicle.type];

      const dx = vehicle.target.x - vehicle.position.x;
      const dy = vehicle.target.y - vehicle.position.y;
      const distance = Math.hypot(dx, dy);

      updateDirection(vehicle, dx, dy);
      updateAnimation(vehicle, animationTimerRef, deltaTime);

      // 位置更新前の車の状態を記録
      const wasMoving = vehicle.state === State.MOVE;
      updatePosition(vehicle, master, dx, dy, distance, deltaTime);

      // カーキャリアが移動した後に、積載車の位置を更新
      if (vehicle.type === "carCarrier") {
        updateLoadedTrafficCars(vehicle);
      }


      // 走行中から停止に変わった瞬間、中央寄せを開始
      if (wasMoving && vehicle.state === State.STOP) {
        vehicleCameraRef.current.isCentering = true;
      }

      updateColorPuddleCollision(
        vehicle,
        colorPuddlesRef.current,
        now,
        inkSplashesRef.current,
        soundManagerRef.current
      );
      updateInkSplashes(inkSplashesRef.current, deltaTime, now);
      updateEffect(vehicle, now);
      updateFireFightAction(vehicle, now, soundManagerRef.current);
      updatePoliceCarAction(vehicle, now);
      updateCarAction(vehicle, now);

      newVehicles[0] = vehicle;
      return newVehicles;
    });
  }

  //車種変更係
  function changeVehicleType(newType) {
    vehicleSelectEffectRef.current = {
      type: newType,
      startTime: performance.now(),
    };


    setVehicles((prevVehicles) => {
      const newVehicles = [...prevVehicles];

      const vehicle = {
        ...newVehicles[0],
        position: { ...newVehicles[0].position },
        target: { ...newVehicles[0].target },
        transform: { ...newVehicles[0].transform },
        effect: { ...newVehicles[0].effect },
      };

      const master = vehicleMaster[newType];

      vehicle.type = newType;
      vehicle.skin = master.defaultSkin;

      if (newType === "carCarrier") {
        vehicle.carrierState = CarCarrierState.EMPTY;
        vehicle.carrierEvent = CarCarrierEvent.NONE;
        vehicle.loadedCars = [];
      }

      if (master.initialActionState) {
        vehicle.actionState = { ...master.initialActionState };
      } else {
        delete vehicle.actionState;
      }

      vehicle.position = {
        x: Map.WIDTH / 2,
        y: Map.HEIGHT / 2,
      };

      vehicle.target = {
        x: 5000, y: 2000,
      };
      vehicle.roadPath = null;
      vehicle.roadPathIndex = 0;

      vehicle.state = State.STOP;
      vehicle.frame = Frame.IDLE;
      vehicle.effect.type = null;
      vehicle.transform.scaleX = 1;
      vehicle.transform.scaleY = 1;

      newVehicles[0] = vehicle;
      return newVehicles;
    });
  }

  //=================================
  //　　　ひよこハウスイベント
  //=================================
  // おうちイベントボタンのアニメーション更新係
  function updateHouseEntryButtons(deltaTime) {
    const house = hiyokoHouseRef.current.entry;

    if (!house.buttonsVisible) return;
    if (!house.pressedButton) return;

    house.buttonTimer += deltaTime;

    if (house.buttonTimer >= 0.08) {
      house.buttonTimer = 0;

      if (house.pressedButton === "enter") {
        house.enterFrame++;

        if (house.enterFrame >= 4) {
          house.enterFrame = 0;
          house.pressedButton = null;
        }
      }

      if (house.pressedButton === "cancel") {
        house.cancelFrame = 1;
        house.pressedButton = null;
      }
    }
  }

  // おうちイベントボタン描画
  function drawHouseEntryButtons(ctx) {
    const house = hiyokoHouseRef.current.entry;

    if (!house.buttonsVisible) return;

    const enterImage = imagesRef.current.houseInButton;
    const cancelImage = imagesRef.current.houseCancelButton;

    const enter = HOUSE_ENTRY_BUTTON_CONFIG.enter;
    const cancel = HOUSE_ENTRY_BUTTON_CONFIG.cancel;

    // 入るボタン
    if (enterImage) {
      ctx.drawImage(
        enterImage,
        house.enterFrame * 192,
        0,
        192,
        192,
        enter.x,
        enter.y,
        enter.width,
        enter.height
      );
    }

    // キャンセルボタン
    if (cancelImage) {
      ctx.drawImage(
        cancelImage,
        house.cancelFrame * 192,
        0,
        192,
        192,
        cancel.x,
        cancel.y,
        cancel.width,
        cancel.height
      );
    }
  }

  //=================================
  //　　　       入力
  //=================================

  //指、置いた。
  function handlePointerDown(event) {

    //おうちモード中は無効
    if (isHomeModeRef.current) return;
    // おうちイベント中はマップ操作禁止
    if (hiyokoHouseRef.current.entry.active) return;

    // AudioContextを必要な場合だけ再開
    activateAudioIfNeeded();

    // メニュー表示中は、下のマップ操作を一切開始しない
    const menu = vehicleMenuRef.current;
    const menuIsVisible = menu.isOpen || menu.progress > 0;
    if (menuIsVisible) {
      return;
    }

    // たまごイベント中はマップ操作をしない
    if (eggGameRef.current.event.active) {
      return;
    }

    // すでに別の指が操作中の場合
    if (activePointerIdRef.current !== null) {
      const npcPointer = npcPointerRef.current;

      // ひよこを摘まんでいる間だけ、2本目の指を許可
      if (
        npcPointer.npc &&
        npcPointer.isDragging &&
        npcPointer.pointerId === activePointerIdRef.current &&
        secondaryPointerIdRef.current === null
      ) {
        const x = event.nativeEvent.offsetX / scale;
        const y = event.nativeEvent.offsetY / scale;

        // 2本目の指をカメラ操作用として登録
        secondaryPointerIdRef.current = event.pointerId;

        secondaryCameraDragRef.current = {
          lastX: x,
          lastY: y,
          isDragging: false,
        };

        // 指がキャンバスの外へ動いても追跡できるようにする
        try {
          event.currentTarget.setPointerCapture(event.pointerId);
        } catch (error) {
          // キャプチャできなかった場合
        }

        return;
      }

      // それ以外の2本目以降の指は無視
      ignoredPointerIdsRef.current.add(event.pointerId);
      return;
    }

    // 最初に触れた指を操作担当にする
    activePointerIdRef.current = event.pointerId;


    const x = event.nativeEvent.offsetX / scale;
    const y = event.nativeEvent.offsetY / scale;

    const worldPosition = screenToWorld(
      x,
      y,
      cameraRef.current
    );

    // ごはんメニュー表示中
    const foodMenu = foodMenuRef.current;
    const foodMenuVisible = foodMenu.isOpen || foodMenu.progress > 0;
    if (foodMenuVisible) {
      const panelRect = getFoodMenuPanelRect(foodMenu);
      // パネル内部からの操作はメニュー専用
      if (isPointInsideRect(x, y, panelRect)) {
        // カメラ操作の担当から外す
        activePointerIdRef.current = null;

        // カメラドラッグ状態も初期化
        cameraDragRef.current = {
          isDragging: false,
          startX: x,
          startY: y,
          lastX: x,
          lastY: y,
          velocityX: 0,
          velocityY: 0,
          wasDragging: false,
          edgePushX: 0,
          edgePushY: 0,
        };

        return;
      }
    }

    //ひよこを触っているか判定
    const npc = getTappedNPC(
      worldPosition.x,
      worldPosition.y
    );

    //ひよこつまみ、まずは長押し待ち
    if (npc) {
      const npcPointer = npcPointerRef.current;

      npcPointer.npc = npc;
      npcPointer.pointerId = event.pointerId;
      npcPointer.isDragging = false;

      if (npcPointer.timerId !== null) {
        clearTimeout(npcPointer.timerId);
      }

      npcPointer.timerId = setTimeout(() => {
        const current = npcPointerRef.current;

        if (
          current.npc !== npc ||
          current.pointerId !== event.pointerId
        ) {
          return;
        }

        const movedDistance = Math.hypot(
          current.lastX - current.startX,
          current.lastY - current.startY
        );

        if (movedDistance > 20) {
          return;
        }

        const currentX = current.lastX ?? x;
        const currentY = current.lastY ?? y;
        const currentWorld = screenToWorld(
          currentX,
          currentY,
          cameraRef.current
        );

        startNPCDrag(
          npc,
          currentWorld.x,
          currentWorld.y,
          performance.now(),
          soundManagerRef.current,
        );

        current.isDragging = true;
        cameraDragRef.current.wasDragging = true;
      }, NPCDragConfig.HOLD_TIME);

      npcPointer.startX = x;
      npcPointer.startY = y;
      npcPointer.lastX = x;
      npcPointer.lastY = y;

      //カメラは動かさない
      cameraDragRef.current = {
        isDragging: false,
        startX: x,
        startY: y,
        lastX: x,
        lastY: y,
        velocityX: 0,
        velocityY: 0,
        wasDragging: false,
        edgePushX: 0,
        edgePushY: 0,
      };

      try {
        event.currentTarget.setPointerCapture(event.pointerId);
      } catch {
        // Pointer Capture非対応時はそのまま続行
      }

      return;
    }

    // ひよこカーを触ったかな？
    const tappedTrafficCar = getTappedTrafficCar(
      worldPosition.x,
      worldPosition.y,
      trafficCarsRef.current
    );

    //ひよこカーつまみ
    if (
      tappedTrafficCar &&
      tappedTrafficCar.mode === TrafficCarMode.CARRIER_WAITING
    ) {
      const pointer = trafficCarPointerRef.current;

      pointer.car = tappedTrafficCar;
      pointer.pointerId = event.pointerId;
      pointer.isDragging = false;

      pointer.startX = x;
      pointer.startY = y;
      pointer.lastX = x;
      pointer.lastY = y;

      if (pointer.timerId !== null) {
        clearTimeout(pointer.timerId);
      }

      pointer.timerId = setTimeout(() => {
        const current = trafficCarPointerRef.current;

        if (
          current.car !== tappedTrafficCar ||
          current.pointerId !== event.pointerId
        ) {
          return;
        }

        const movedDistance = Math.hypot(
          current.lastX - current.startX,
          current.lastY - current.startY
        );

        if (movedDistance > 20) {
          return;
        }

        const currentWorld = screenToWorld(
          current.lastX,
          current.lastY,
          cameraRef.current
        );

        // つまんだ位置を維持する
        current.grabOffsetX =
          tappedTrafficCar.x - currentWorld.x;

        current.grabOffsetY =
          tappedTrafficCar.y - currentWorld.y;

        // つまみ開始！
        tappedTrafficCar.isPickedUp = true;
        tappedTrafficCar.tapAnimation = false;
        tappedTrafficCar.tapAnimationFrame = 0;
        tappedTrafficCar.frame = 0;

        const now = performance.now();

        // ぽよん！
        tappedTrafficCar.poyonStart = now;

        // 効果音
        soundManagerRef.current.play("carTsumami");

        current.isDragging = true;
        cameraDragRef.current.wasDragging = true;
      }, NPCDragConfig.HOLD_TIME);

      // カメラ操作の初期化
      cameraDragRef.current = {
        isDragging: false,
        startX: x,
        startY: y,
        lastX: x,
        lastY: y,
        velocityX: 0,
        velocityY: 0,
        wasDragging: false,
        edgePushX: 0,
        edgePushY: 0,
      };

      try {
        event.currentTarget.setPointerCapture(
          event.pointerId
        );
      } catch {
        // Pointer Capture非対応時はそのまま続行
      }

      return;
    }



    cameraDragRef.current = {
      isDragging: false,

      startX: x,
      startY: y,

      lastX: x,
      lastY: y,

      velocityX: 0,   //リセット！
      velocityY: 0,

      edgePushX: 0,
      edgePushY: 0,
    };

    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // Pointer Capture非対応時はそのまま続行
    }
  }

  //指、動かした。
  function handlePointerMove(event) {
    //おうちモード中は無効
    if (isHomeModeRef.current) return;
    // おうちイベント中はマップ操作禁止
    if (hiyokoHouseRef.current.entry.active) return;

    //ひよこつまみ中 2本目の指でカメラを動かす
    if (event.pointerId === secondaryPointerIdRef.current) {
      const x = event.nativeEvent.offsetX / scale;
      const y = event.nativeEvent.offsetY / scale;

      const drag = secondaryCameraDragRef.current;

      const deltaX = x - drag.lastX;
      const deltaY = y - drag.lastY;

      if (deltaX !== 0 || deltaY !== 0) {
        // 指の移動に合わせてカメラを動かす
        moveCamera(-deltaX, -deltaY);

        drag.isDragging = true;
        cameraDragRef.current.wasDragging = true;

        // カメラが動いても、ひよこを1本目の指の下に保つ
        const npcPointer = npcPointerRef.current;

        if (npcPointer.npc && npcPointer.isDragging) {
          const worldPosition = screenToWorld(
            npcPointer.lastX,
            npcPointer.lastY,
            cameraRef.current
          );

          updateNPCDrag(
            npcPointer.npc,
            worldPosition.x,
            worldPosition.y,
            performance.now()
          );
        }
      }

      drag.lastX = x;
      drag.lastY = y;

      return;
    }


    // 無視対象の指
    if (ignoredPointerIdsRef.current.has(event.pointerId)) {
      return;
    }
    // 操作担当以外の指は無視
    if (activePointerIdRef.current !== event.pointerId) {
      return;
    }

    const x = event.nativeEvent.offsetX / scale;
    const y = event.nativeEvent.offsetY / scale;

    //メニューが見えているかな？マップ固定
    const menu = vehicleMenuRef.current;
    const menuIsVisible = menu.isOpen || menu.progress > 0;
    if (menuIsVisible) {
      cameraDragRef.current = {
        isDragging: false,
        startX: x,
        startY: y,
        lastX: x,
        lastY: y,
        velocityX: 0,
        velocityY: 0,
        edgePushX: 0,
        edgePushY: 0,
      };

      return;
    }


    const npcPointer = npcPointerRef.current;

    //ひよこの長押し待ち／摘まみ中
    if (
      npcPointer.npc &&
      npcPointer.pointerId === event.pointerId
    ) {
      const moveDistance = Math.hypot(
        x - npcPointer.startX,
        y - npcPointer.startY
      );

      npcPointer.lastX = x;
      npcPointer.lastY = y;

      if (npcPointer.isDragging) {
        const worldPosition = screenToWorld(
          x,
          y,
          cameraRef.current
        );

        updateNPCDrag(
          npcPointer.npc,
          worldPosition.x,
          worldPosition.y,
          performance.now()
        );

        // 画面端スクロール用：指の位置を記録
        const edgeSize = 220;
        const fastEdgeSize = 170;
        const superFastEdgeSize = 100;
        const canvas = canvasRef.current;

        if (canvas) {
          // 左右
          if (x < superFastEdgeSize) {
            cameraDragRef.current.edgePushX = -3;
          } else if (x < fastEdgeSize) {
            cameraDragRef.current.edgePushX = -2;
          } else if (x < edgeSize) {
            cameraDragRef.current.edgePushX = -1;
          } else if (x > canvas.width - superFastEdgeSize) {
            cameraDragRef.current.edgePushX = 3;
          } else if (x > canvas.width - fastEdgeSize) {
            cameraDragRef.current.edgePushX = 2;
          } else if (x > canvas.width - edgeSize) {
            cameraDragRef.current.edgePushX = 1;
          } else {
            cameraDragRef.current.edgePushX = 0;
          }

          // 上下
          if (y < superFastEdgeSize) {
            cameraDragRef.current.edgePushY = -3;
          } else if (y < fastEdgeSize) {
            cameraDragRef.current.edgePushY = -2;
          } else if (y < edgeSize) {
            cameraDragRef.current.edgePushY = -1;
          } else if (y > canvas.height - superFastEdgeSize) {
            cameraDragRef.current.edgePushY = 3;
          } else if (y > canvas.height - fastEdgeSize) {
            cameraDragRef.current.edgePushY = 2;
          } else if (y > canvas.height - edgeSize) {
            cameraDragRef.current.edgePushY = 1;
          } else {
            cameraDragRef.current.edgePushY = 0;
          }
        }
        /*画面端(edgeSize)に入ったらその方向を記録。
        左端 → edgePushX = -1
        右端 → edgePushX = 1
        上端 → edgePushY = -1
        下端 → edgePushY = 1
        端から離れた → 0
        */
        return;
      }

      //長押し成立前に動かしたら、通常のカメラドラッグへ戻す
      if (moveDistance > 20) {
        if (npcPointer.timerId !== null) {
          clearTimeout(npcPointer.timerId);
        }

        npcPointer.npc = null;
        npcPointer.pointerId = null;
        npcPointer.timerId = null;

        cameraDragRef.current = {
          ...cameraDragRef.current,
          startX: x,
          startY: y,
          lastX: x,
          lastY: y,
          isDragging: true,
          wasDragging: true,
          velocityX: 0,
          velocityY: 0,
        };

        return;
      }

      return;
    }

    // ひよこカーの長押し待ち・つまみ中
    const carPointer = trafficCarPointerRef.current;

    if (
      carPointer.car &&
      carPointer.pointerId === event.pointerId
    ) {
      const moveDistance = Math.hypot(
        x - carPointer.startX,
        y - carPointer.startY
      );

      carPointer.lastX = x;
      carPointer.lastY = y;

      // すでにつまんでいる
      if (carPointer.isDragging) {
        const worldPosition = screenToWorld(
          x,
          y,
          cameraRef.current
        );

        carPointer.car.x =
          worldPosition.x + carPointer.grabOffsetX;

        carPointer.car.y =
          worldPosition.y + carPointer.grabOffsetY;

        return;
      }

      // 長押し成立前に動かしたら、カメラ操作に戻す
      if (moveDistance > 20) {
        if (carPointer.timerId !== null) {
          clearTimeout(carPointer.timerId);
        }

        trafficCarPointerRef.current = {
          car: null,
          pointerId: null,
          timerId: null,
          isDragging: false,
          startX: 0,
          startY: 0,
          lastX: 0,
          lastY: 0,
          grabOffsetX: 0,
          grabOffsetY: 0,
        };

        cameraDragRef.current = {
          ...cameraDragRef.current,
          startX: x,
          startY: y,
          lastX: x,
          lastY: y,
          isDragging: true,
          wasDragging: true,
          velocityX: 0,
          velocityY: 0,
        };

        return;
      }

      return;
    }

    const drag = cameraDragRef.current;
    if (!event.buttons) {
      return;
    }
    if (drag.startX == null || drag.startY == null) {
      return;
    }

    const deltaX = x - drag.lastX;
    const deltaY = y - drag.lastY;

    //動かした距離
    const distance = Math.hypot(
      x - drag.startX,
      y - drag.startY
    );

    //動かした距離が短い時はたっぷ判定、一定以上動いたらドラッグ開始
    if (!drag.isDragging) {
      if (distance < 20) {
        drag.lastX = x;
        drag.lastY = y;

        //まだドラッグしていないので、慣性も発生させない
        drag.velocityX = 0;
        drag.velocityY = 0;

        return;
      }

      // 手動でカメラを動かすなら、車の中央寄せを解除
      vehicleCameraRef.current.isCentering = false;

      drag.isDragging = true;
      drag.wasDragging = true;
    }

    //最後にどれくらい動いたか覚える
    drag.velocityX = deltaX;
    drag.velocityY = deltaY;


    //カメラをドラッグした分だけ動かす
    moveCamera(
      -deltaX,
      -deltaY
    );

    drag.lastX = x;
    drag.lastY = y;
  }

  //指、離した。（キャンセル含む）
  function handlePointerUp(event) {

    //おうちモード中は無効
    if (isHomeModeRef.current) return;
    // おうちイベント中はマップ操作禁止
    if (hiyokoHouseRef.current.entry.active) return;

    //ひよこつまみ中、2本目の指を離した場合
    if (event.pointerId === secondaryPointerIdRef.current) {
      const drag = secondaryCameraDragRef.current;

      if (drag.isDragging) {
        cameraDragRef.current.wasDragging = true;
      }

      secondaryPointerIdRef.current = null;

      secondaryCameraDragRef.current = {
        lastX: 0,
        lastY: 0,
        isDragging: false,
      };

      try {
        event.currentTarget.releasePointerCapture(event.pointerId);
      } catch (error) {
        // すでにキャプチャが解除されている場合など
      }

      return;
    }

    // 2本目以降の指なら何もしない
    if (
      ignoredPointerIdsRef.current.has(event.pointerId)
    ) {
      ignoredPointerIdsRef.current.delete(event.pointerId);
      return;
    }

    // 操作担当の指ではないなら何もしない
    if (
      activePointerIdRef.current !== event.pointerId
    ) {
      return;
    }

    // ひよこカーの操作終了
    const carPointer = trafficCarPointerRef.current;

    if (carPointer.car && carPointer.pointerId === event.pointerId) {
      const car = carPointer.car;

      if (carPointer.timerId !== null) {
        clearTimeout(carPointer.timerId);
      }

      if (carPointer.isDragging) {
        // つまみ終了
        car.isPickedUp = false;

        // 積載に成功したか確認
        const carrier = vehiclesRef.current?.find(
          (vehicle) => vehicle.type === "carCarrier"
        );

        if (carrier) {
          const loaded = tryLoadTrafficCar(carrier, car);

          if (loaded) {
            // 積載位置と向きを反映
            updateLoadedTrafficCars(carrier);
            soundManagerRef.current.play("carNoseru");
            // 星のキラキラエフェクト
            createStarSparkles(
              car.x,
              car.y,
              performance.now(),
              visualEffectsRef.current
            );
            if (
              carrier.loadedCars.length >=
              CarCarrierConfig.MAX_LOADED_CARS
            ) {
              finishCarCarrierLoading(
                carrier,
                trafficCarsRef.current
              );

              restoreCarCarrierZoom(performance.now());
            }

          }
        }

        cameraDragRef.current.wasDragging = true;

      } else {
        // 短いタップだった場合は従来のアニメーション
        car.tapAnimation = true;
        car.tapAnimationStart = performance.now();
        car.tapAnimationFrame = 0;
        car.poyonStart = performance.now();

        car.frame = TrafficCar.TAP_FRAMES[0];

        soundManagerRef.current.play(car.soundType);

        createTapSparkles(
          car.x,
          car.y,
          performance.now(),
          visualEffectsRef.current
        );
      }

      trafficCarPointerRef.current = {
        car: null,
        pointerId: null,
        timerId: null,
        isDragging: false,
        startX: 0,
        startY: 0,
        lastX: 0,
        lastY: 0,
        grabOffsetX: 0,
        grabOffsetY: 0,
      };

      activePointerIdRef.current = null;
      ignoredPointerIdsRef.current.clear();

      try {
        event.currentTarget.releasePointerCapture(
          event.pointerId
        );
      } catch {
        // すでに解除されている場合
      }

      return;
    }

    const npcPointer = npcPointerRef.current;

    // この指が操作担当なら、操作終了時に解放する
    const isActivePointer =
      activePointerIdRef.current === event.pointerId;

    //ひよこを摘まんでいる指かどうか確認
    if (npcPointer.npc && npcPointer.pointerId === event.pointerId) {
      //タイマー初期化
      if (npcPointer.timerId !== null) {
        clearTimeout(npcPointer.timerId);
      }

      if (npcPointer.isDragging) {

        // 指を離した位置をワールド座標に変換
        const x = event.nativeEvent.offsetX / scale;
        const y = event.nativeEvent.offsetY / scale;
        const worldPosition = screenToWorld(x, y, cameraRef.current);

        // お家の中で離したか確認
        const isInsideHouse = isPointInsideHiyokoHouse(
          worldPosition.x,
          worldPosition.y,
          hiyokoHouseRef.current
        );

        //お家の中なら
        if (isInsideHouse) {
          // ひよこお片付け成功！       
          const now = performance.now();
          //おかたづけ
          npcsRef.current = npcsRef.current.filter(
            (item) => item !== npcPointer.npc
          );

          //あたらしいいのち
          eggGameRef.current.mapEggs.push(
            createRandomMapEgg(
              eggGameRef.current.mapEggs,
              imagesRef.current.egg01
            )
          );
          //ぽよん
          startHiyokoHousePounce(hiyokoHouseRef.current, now);
          // お家にひよこを1羽追加
          hiyokoHouseRef.current.hiyokoCount++;
          //おうちの見た目変更
          hiyokoHouseRef.current.frame =
            Math.floor(Math.random() * 7) + 1;
          //きらきらエフェクト
          createHiyokoHouseSparkles(
            hiyokoHouseRef.current.position.x,
            hiyokoHouseRef.current.position.y,
            now,
            visualEffectsRef.current
          );
          //♪きらりん
          soundManagerRef.current.play("kirari");

        } else {
          // 通常のひよこつまみ終了
          endNPCDrag(npcPointer.npc);
          cameraDragRef.current.wasDragging = true;
        }
      }

      npcPointer.npc = null;
      npcPointer.pointerId = null;
      npcPointer.timerId = null;
      npcPointer.isDragging = false;

      // 2本目の指が残っていたら解除
      if (secondaryPointerIdRef.current !== null) {
        try {
          event.currentTarget.releasePointerCapture(secondaryPointerIdRef.current);
        } catch {
          // すでに解除されている場合
        }
      }
      secondaryPointerIdRef.current = null;
      secondaryCameraDragRef.current = {
        lastX: 0,
        lastY: 0,
        isDragging: false,
      };
      activePointerIdRef.current = null;  //操作している指情報を消去
      ignoredPointerIdsRef.current.clear();   //無視している指情報を消去

      try {
        event.currentTarget.releasePointerCapture(event.pointerId);
      } catch {
        // Pointer Capture非対応時はそのまま続行
      }
      return;
    }

    // 通常のカメラ操作終了
    cameraDragRef.current.isDragging = false;

    try {
      event.currentTarget.releasePointerCapture(event.pointerId);
    } catch {
      // Pointer Capture非対応時はそのまま続行
    }

    activePointerIdRef.current = null;
    ignoredPointerIdsRef.current.clear();

  }

  //タップ
  async function handleClick(event) {

    // おうちモード中は無効
    if (isHomeModeRef.current) return;

    //座標チェック（スクリーン座標）

    const native = event.nativeEvent;

    const x = native.offsetX / scale;
    const y = native.offsetY / scale;

    const house = hiyokoHouseRef.current;

    // おうちイベント中は専用ボタンだけ受け付ける
    if (house.entry.active) {
      const pressedButton = handleHiyokoHouseEntryTap(
        house,
        x,
        y
      );

      const entry = house.entry;

      if (pressedButton === "enter") {
        entry.pressedButton = "enter";
        entry.enterAnimation = "pressed";
        entry.enterFrame = 0;
        entry.buttonTimer = 0;
        soundManagerRef.current.play("uiButtonTap");
      }

      if (pressedButton === "cancel") {
        entry.pressedButton = "cancel";
        entry.cancelFrame = 1;
        entry.cancelTimer = 0;
        soundManagerRef.current.play("uiButtonTap");
      }
      /*
          //ひよこのおうちを触ったかな？
          if (
            isPointInsideHiyokoHouse(
              worldPosition.x,
              worldPosition.y,
              hiyokoHouseRef.current
            )
          ) {
            startHiyokoHouseEvent(
              house,
              cameraRef.current,
              now,
              startCameraMoveZoom,
              soundManagerRef.current
            );
      
            return;
          }*/
      // ボタン以外はマップ操作×
      return;
    }

    //2本目以降の指の操作を無効
    if (
      ignoredPointerIdsRef.current.has(event.pointerId)
    ) {
      ignoredPointerIdsRef.current.delete(event.pointerId);
      return;
    }

    //直前の操作がドラッグならクリックしない
    if (cameraDragRef.current.wasDragging) {
      cameraDragRef.current.wasDragging = false;
      return;
    }

    //世界座標を取得
    const worldPosition = screenToWorld(
      x,
      y,
      cameraRef.current
    );

    const now = performance.now();


    //たまごイベント中？
    const eggEvent = eggGameRef.current.event;
    if (eggEvent.active) {

      //たまごの割れ具合をチェック
      if (eggEvent.eggFrame === 4) {

        //イベント完了処理
        //たまご座標取得
        const eggX = eggEvent.eggX;
        const eggY = eggEvent.eggY;

        //条件に合うたまごは残す
        eggGameRef.current.mapEggs =
          eggGameRef.current.mapEggs.filter(
            (egg) =>
              egg.x !== eggGameRef.current.event.eggX ||
              egg.y !== eggGameRef.current.event.eggY
          );

        const newNPC = createNPC("hiyoko", eggX, eggY);
        if (newNPC) {
          npcsRef.current.push(newNPC);
        }

        createStarSparkles(
          eggX,
          eggY - 50,    //たまご座標は足元基準なので　-50で中心へ
          now,
          visualEffectsRef.current
        );

        soundManagerRef.current.play("hiyokoNoru"); //♪ぴよ
        finishEggEvent(eggEvent);

        return;
      }

      const isPanelHit = isEggEventPanelHit(
        x,
        y,
        Screen.WIDTH,
        Screen.HEIGHT
      );

      //UIの外を触った？
      if (!isPanelHit) {
        eggEvent.active = false;
        eggEvent.startTime = null;

        return;
      }

      //いべんとたまごをタップした？
      const isEggTapped = isEggHit(
        x,
        y,
        Screen.WIDTH,
        Screen.HEIGHT
      );

      if (!isEggTapped) {
        return;
      }

      crackEgg(
        eggEvent,
        x,
        y,
        now,
        eggEvent.effectParticles,
        imagesRef.current.eggEventEffect01,
        Screen.WIDTH / 2,
        Screen.HEIGHT / 2
      );

      if (eggEvent.eggFrame > 0 && eggEvent.eggFrame < 4) {
        //♪ﾊﾟｷｯ
        soundManagerRef.current.play("eggCrack");
      } else {
        soundManagerRef.current.play("hiyokoUmareta01");
        soundManagerRef.current.play("hiyokoUmareta02");
      }

      return;


    }

    // カーキャリアの荷下ろし中は操作を受け付けない
    const isCarrierUnloading = vehiclesRef.current.some(
      (vehicle) =>
        vehicle.type === "carCarrier" &&
        vehicle.carrierEvent === CarCarrierEvent.UNLOADING
    );

    if (isCarrierUnloading) {
      return;
    }

    //=================================
    // ごはんメニューの開閉
    //=================================
    const foodMenu = foodMenuRef.current;
    const foodMenuVisible = foodMenu.isOpen || foodMenu.progress > 0;

    // ごはん付箋をタップしたら開閉
    if (isTapFoodMenuTag(x, y, foodMenu)) {
      soundManagerRef.current.play("menuOpen01");

      // 車メニューと同時に開かないようにする
      const vehicleMenu = vehicleMenuRef.current;
      if (!foodMenu.isOpen && (vehicleMenu.isOpen || vehicleMenu.progress > 0)) {
        toggleVehicleMenu(now, vehicleMenu);
      }

      toggleFoodMenu(now, foodMenu);
      return;
    }

    // ごはんメニューが開いている
    if (foodMenuVisible) {
      const panelRect = getFoodMenuPanelRect(foodMenu);

      // 食べ物をタップした？
      const tappedFood = getTappedMenuFood(
        x,
        y,
        foodMenu
      );

      if (tappedFood) {

        // マップ中央のワールド座標を取得
        const targetWorld = screenToWorld(
          Screen.WIDTH / 2,
          Screen.HEIGHT / 2,
          cameraRef.current
        );

        // 食べ物を飛ばす
        startFoodDrop(
          tappedFood.food,
          tappedFood.x,
          tappedFood.y,
          targetWorld,
          now,
          foodDropRef.current
        );

        soundManagerRef.current.play("select01");

        return;
      }

      // パネル内なら何もしない
      if (isPointInsideRect(x, y, panelRect)) {
        return;
      }

      // パネル外なら閉じる
      toggleFoodMenu(now, foodMenu);
      return;
    }


    //付箋おさわりチェック
    const tabRect = getVehicleMenuTabRect(vehicleMenuRef.current);

    if (isPointInsideRect(x, y, tabRect)) {   //触ってたらメニューをだして！車は動かさないよ。
      soundManagerRef.current.play("menuOpen01");      //メニュー音
      toggleVehicleMenu(now, vehicleMenuRef.current);
      return;
    }

    //メニュー見えてるかな？
    const menu = vehicleMenuRef.current;
    const menuIsVisible = menu.isOpen || menu.progress > 0;

    if (menuIsVisible) {
      const menuVehicles = getVehicleMenuVehicles(vehicleMenuRef.current);

      for (const menuVehicle of menuVehicles) {
        const master = vehicleMaster[menuVehicle.type];

        //おくるま選択用当たり判定をご用意。
        const vehicleRect = {
          x: menuVehicle.x - master.width / 2,
          y: menuVehicle.y - master.height / 2,
          width: master.width,
          height: master.height,
        };

        if (isPointInsideRect(x, y, vehicleRect)) {
          //車を触っていたら車を切り替えて離脱！
          soundManagerRef.current.play("select01");     //ぷにっ
          changeVehicleType(menuVehicle.type);
          return;
        }
      }

      return; //メニューが見えてたら車を動かす前に離脱！

    }


    //マップのたまごを触ったかな？
    const mapEgg = eggGameRef.current.mapEggs.find(
      (egg) =>
        isMapEggHit(
          worldPosition.x,
          worldPosition.y,
          egg,
          imagesRef.current.egg01
        )
    );

    if (mapEgg) {
      eggGameRef.current.event.active = true;
      eggGameRef.current.event.startTime = performance.now();
      eggGameRef.current.event.eggX = mapEgg.x;
      eggGameRef.current.event.eggY = mapEgg.y;
      eggGameRef.current.event.rotation = EggGame.EVENT_APPEAR_START_ROTATION;
      eggGameRef.current.event.offsetY = EggGame.EVENT_APPEAR_START_OFFSET_Y;
      eggGameRef.current.event.eggDropStartTime = null;
      eggGameRef.current.event.eggFrame = 0;

      soundManagerRef.current.play("eggEventStart");
      soundManagerRef.current.play("eggSet");

      console.log("卵イベント開始！");
      return;
    }

    //ひよこのおうちを触ったかな？
    if (
      isPointInsideHiyokoHouse(
        worldPosition.x,
        worldPosition.y,
        hiyokoHouseRef.current
      )
    ) {
      startHiyokoHouseEvent(
        house,
        cameraRef.current,
        now,
        startCameraMoveZoom,
        soundManagerRef.current
      );

      return;
    }

    //遊び中のシャボン玉を触ったかな？
    const tappedBubble =
      getTappedBubble(x, y);

    if (tappedBubble) {
      tappedBubble.state = "popping";
      tappedBubble.popStartTime = now;

      playRandomSound([
        "bubblePop01",
        "bubblePop02",
        "bubblePop03",
      ]);


      return;
    }

    //マップの小さいシャボン玉を触ったかな？
    if (getTappedMapBubble(worldPosition.x, worldPosition.y)) {
      startBubbleGame(now, bubbleGameRef.current);
      soundManagerRef.current.play("bubble");
      return;
    }


    //ひよこを触ったかな？
    const tappedNPC = getTappedNPC(worldPosition.x, worldPosition.y);
    if (tappedNPC) {
      startNPCJump(tappedNPC, now);
      soundManagerRef.current.play(
        "hiyokoJump"
      );
      return;
    }

    //走っている電車を触ったかな？
    const train = railwayRef.current.train;
    if (train.isRunning) {
      const trainRect = getTrainRect(railwayRef.current.train);
      if (
        isPointInsideRect(
          worldPosition.x,
          worldPosition.y,
          trainRect
        )
      ) {

        const carIndex = getTappedTrainCarIndex(
          worldPosition.x,
          railwayRef.current.train
        ); //車両チェック
        //乗客いるかどうかチェック
        const { isNewPassenger } =
          createTrainPassenger(
            carIndex,
            now,
            trainPassengersRef.current
          );

        if (isNewPassenger) {
          soundManagerRef.current.play("trainHorn01");
        } else {
          soundManagerRef.current.play("passengerAppear01");
        }

        createTapSparkles(
          worldPosition.x,
          worldPosition.y,
          now,
          visualEffectsRef.current);  //きらきら～
        return;

      }
    }

    const crossingRect = getCrossingRect();
    if (
      isPointInsideRect(
        worldPosition.x,
        worldPosition.y,
        crossingRect
      )) {

      //電車出発準備！
      startTrain(
        now,
        railwayRef.current.train,
        railwayRef.current.crossing,
        trainPassengersRef.current,
        soundManagerRef.current
      );
      return;
    }

    //ひよこカーを触ったかな？
    const tappedTrafficCar = getTappedTrafficCar(worldPosition.x, worldPosition.y, trafficCarsRef.current);

    if (tappedTrafficCar) {
      tappedTrafficCar.tapAnimation = true;
      tappedTrafficCar.tapAnimationStart = now;
      tappedTrafficCar.tapAnimationFrame = 0;
      tappedTrafficCar.poyonStart = now;
      soundManagerRef.current.play(tappedTrafficCar.soundType);

      createTapSparkles(
        worldPosition.x,
        worldPosition.y,
        now,
        visualEffectsRef.current
      );

      return;
    }

    //今いる車を触ったかな？
    const vehicle = vehiclesRef.current[0];
    const vehicleRect = getVehicleRect(vehicle);

    if (
      isPointInsideRect(
        worldPosition.x,
        worldPosition.y,
        vehicleRect
      )
    ) {

      //消防車？
      if (vehicle.type === "fireEngine") {
        const isActionRunning =
          vehicle.actionState?.hiyoko?.jumpStartTime != null;

        if (isActionRunning) {
          const hiyokoPosition =
            getFireFightHiyokoPosition(vehicle, now);

          if (hiyokoPosition) {
            createTapSparkles(
              hiyokoPosition.x,
              hiyokoPosition.y,
              now,
              visualEffectsRef.current
            );
          }

          return;
        }

        if (!isActionRunning) {
          setVehicles((prevVehicles) => {
            const newVehicles = [...prevVehicles];

            const vehicle = {
              ...newVehicles[0],

              actionState: {
                ...newVehicles[0].actionState,

                hiyoko: {
                  ...newVehicles[0].actionState.hiyoko,
                },
              },
            };

            vehicle.actionState.hoseRemoved = false;
            vehicle.actionState.hiyoko.visible = true;
            vehicle.actionState.hiyoko.jumpStartTime = now;

            vehicle.actionState.hiyoko.lastWalkSoundTime = null;
            vehicle.actionState.hiyoko.soundPlayed = {
              hose: false,
              spray: false,
              returnJump: false,
            };

            soundManagerRef.current.play("hiyokoNoru");

            newVehicles[0] = vehicle;
            return newVehicles;
          });
        }
        return;
      }

      //消防車以外の共通キラキラ
      createTapSparkles(
        worldPosition.x,
        worldPosition.y,
        now,
        visualEffectsRef.current
      );

      //君はパトカー？
      if (vehicle.type === "policeCar") {
        const isActionRunning =
          vehicle.actionState?.startTime != null;

        if (!isActionRunning) {
          setVehicles((prevVehicles) => {
            const newVehicles = [...prevVehicles];

            const vehicle = {
              ...newVehicles[0],

              actionState: {
                ...newVehicles[0].actionState,
                startTime: now,
              },
            };

            newVehicles[0] = vehicle;

            return newVehicles;
          });

          soundManagerRef.current.play("policeCarAction01");
        }

        return;
      }


      //君は乗用車？
      if (vehicle.type === "car") {
        const isActionRunning =
          vehicle.actionState?.startTime != null;

        if (!isActionRunning) {
          setVehicles((prevVehicles) => {
            const newVehicles = [...prevVehicles];

            const vehicle = {
              ...newVehicles[0],

              actionState: {
                ...newVehicles[0].actionState,
                startTime: now,
              },
            };

            newVehicles[0] = vehicle;

            return newVehicles;
          });

          soundManagerRef.current.play("car01");
        }

        return;
      }

      // 君はカーキャリア？
      if (vehicle.type === "carCarrier") {

        // イベント中なら新しいイベントを開始しない
        if (vehicle.carrierEvent !== CarCarrierEvent.NONE) {
          return;
        }

        // 空なら積載、積載済みなら荷下ろし
        if (vehicle.carrierState === CarCarrierState.EMPTY) {
          soundManagerRef.current.play("carCarrier02");
          soundManagerRef.current.play("car03");
          startCarCarrierLoading(vehicle, trafficCarsRef.current);
          // カーキャリアを画面中央に寄せる
          const camera = cameraRef.current;

          const targetX =
            vehicle.position.x - Screen.WIDTH / 2;
          const targetY =
            vehicle.position.y - Screen.HEIGHT / 2;

          moveCamera(
            targetX - camera.x,
            targetY - camera.y
          );

        } else if (vehicle.carrierState === CarCarrierState.LOADED) {
          const started = startCarCarrierUnloading(vehicle, trafficCarsRef.current);

          // 荷下ろし開始に成功したら、走行と車メニューを停止
          if (started) {
            // カーキャリアをその場で停止
            vehicle.state = State.STOP;
            vehicle.target.x = vehicle.position.x;
            vehicle.target.y = vehicle.position.y;

            // 車メニューが開いていたら閉じる
            const menu = vehicleMenuRef.current;
            if (menu.isOpen || menu.progress > 0) {
              toggleVehicleMenu(now, menu);
            }
          }

          //カメラ中央寄せを解除
          vehicleCameraRef.current.isCentering = false;
          // カーキャリアを画面中央ちょっと横に寄せる
          const directionSign = vehicle.direction === Direction.RIGHT ? -1 : 1;
          const camera = cameraRef.current;
          const targetX =
            vehicle.position.x - Screen.WIDTH / 2 + 150 * directionSign;
          const targetY =
            vehicle.position.y - Screen.HEIGHT / 2;

          moveCamera(
            targetX - camera.x,
            targetY - camera.y
          );

          // 荷下ろし開始に成功したときだけアニメーション音を鳴らす
          if (started) {
            soundManagerRef.current.play("carCarrier03");
          }
        }



        // カメラズーム開始
        const zoom = cameraZoomRef.current;
        zoom.active = true;
        zoom.startTime = now;
        zoom.duration = 500;
        zoom.startScale = cameraRef.current.scale;
        zoom.targetScale = 2;

        return;
      }

    }

    //アクション中は移動しないよ！
    const fireFightActionRunning =
      vehicle.type === "fireEngine" &&
      vehicle.actionState?.hiyoko?.jumpStartTime != null;

    if (fireFightActionRunning) {
      return;
    }

    // 車が動き始めたら、カメラ中央寄せを解除
    vehicleCameraRef.current.isCentering = false;

    // カーキャリア積載イベント中にマップをタップしたら終了
    if (
      vehicle.type === "carCarrier" &&
      vehicle.carrierEvent === CarCarrierEvent.LOADING
    ) {
      finishCarCarrierLoading(
        vehicle,
        trafficCarsRef.current
      );

      restoreCarCarrierZoom(now);
    }

    setVehicles((prevVehicles) => {
      const newVehicles = [...prevVehicles]; //newVehicle君に今の値をこぴ
      const vehicle = { ...newVehicles[0] };  //vehicle君（計算係）にそのセットの中のバスのやつ渡してあげて。


      // 現在地と移動先が道路上か調べる
      const startTerrain = getTerrainAt(
        vehicle.position.x,
        vehicle.position.y
      );
      const targetTerrain = getTerrainAt(
        worldPosition.x,
        worldPosition.y
      );

      const isRoad = (terrain) => terrain === "road" || terrain === "crosswalk";

      // 前回の経路をリセット
      vehicle.roadPath = null;
      vehicle.roadPathIndex = 0;

      // 両方が道路上なら、道路に沿った経路を探す
      if (isRoad(startTerrain) && isRoad(targetTerrain)) {
        const path = findRoadPath(
          vehicle.position.x,
          vehicle.position.y,
          worldPosition.x,
          worldPosition.y
        );

        if (path) {
          vehicle.roadPath = path;
          // 経路の先頭は現在地なので、次の地点から目指す
          vehicle.roadPathIndex = 1;

          vehicle.target = {
            x: path[1]?.x ?? path[0].x,
            y: path[1]?.y ?? path[0].y,
          };
        } else {
          // 経路がなければ従来どおり目的地へ
          vehicle.target = {
            x: worldPosition.x,
            y: worldPosition.y,
          };
        }
      } else {
        // 道路上同士でなければ従来どおり移動
        vehicle.target = {
          x: worldPosition.x,
          y: worldPosition.y,
        };
      }

      //バスを移動状態にするよ！
      vehicle.state = State.MOVE;
      //ぽよん準備
      startEffect(vehicle, "start");

      newVehicles[0] = vehicle; //newVehicles君に計算した値を渡してあげて。
      return newVehicles;   //計算し終わった新しいやつ持ってって。
    });

    //音鳴らしちゃうよ。
    const master = vehicleMaster[vehicle.type];
    soundManagerRef.current.play(master.actionSound);
  }


  //=================================
  //　　　       描画
  //=================================


  //くるまの描画Yを決める係
  function getVehicleDrawY(vehicle) {
    const master = vehicleMaster[vehicle.type];

    return (
      vehicle.position.y +
      master.height / 2
    );
  }
  //電車の描画Yを決める係
  function getTrainDrawY(train) {
    return (
      train.y +
      Railway.TRAIN_HEIGHT / 2
    );
  }
  //踏切の描画Yを決める係
  function getCrossingDrawY(crossing) {
    return (
      Railway.CROSSING_Y +
      Railway.CROSSING_HEIGHT / 2
    );
  }

  //お家の描画Yを決める係
  function getHiyokoHouseDrawY(house) {
    return (
      house.position.y +
      HiyokoHouse.HEIGHT / 2
    );
  }

  //のりもの描画係
  function drawVehicle(ctx, vehicle, now) {
    const master = vehicleMaster[vehicle.type];
    const shadow = master.shadow;

    const imageName = master.skins[vehicle.skin]; //何色？
    const image = imagesRef.current[imageName];

    const frameWidth = master.width;
    const frameHeight = master.height;

    let frame = vehicle.frame;

    //★ポンプ車用
    if (vehicle.type === "fireEngine" && vehicle.actionState?.hoseRemoved) {
      frame = master.hoseRemovedFrame;
    }
    //★パトカー用
    if (
      vehicle.type === "policeCar" &&
      vehicle.actionState?.startTime != null
    ) {
      const elapsed =
        now - vehicle.actionState.startTime;

      const frameIndex = Math.floor(
        elapsed / PoliceCarAction.FRAME_INTERVAL
      );

      const totalFrames =
        PoliceCarAction.frames.length *
        PoliceCarAction.LOOP_COUNT;

      if (frameIndex < totalFrames) {
        frame =
          PoliceCarAction.frames[
          frameIndex % PoliceCarAction.frames.length
          ];
      }
    }
    //★乗用車用
    if (
      vehicle.type === "car" &&
      vehicle.actionState?.startTime != null
    ) {
      const elapsed =
        now - vehicle.actionState.startTime;

      const frameIndex = Math.floor(
        elapsed / CarAction.FRAME_INTERVAL
      );

      const totalFrames =
        CarAction.frames.length *
        CarAction.LOOP_COUNT;

      if (frameIndex < totalFrames) {
        frame =
          CarAction.frames[
          frameIndex % CarAction.frames.length
          ];
      }
    }
    //★カーキャリア用（荷下ろし）
    if (
      vehicle.type === "carCarrier" &&
      vehicle.carrierEvent === CarCarrierEvent.UNLOADING
    ) {
      if (
        vehicle.unloadingPhase === "rampOpening" ||
        vehicle.unloadingPhase === "carsUnloading"
      ) {
        frame = 2;
      }
      if (
        vehicle.unloadingPhase === "upperDeckLowering" ||
        vehicle.unloadingPhase === "upperCarsUnloading"
      ) {
        frame = 3;
      }
    }

    const sx = frame * frameWidth;       //アニメーション用の場所指定してるよ。
    const sy = vehicle.direction * frameHeight;  //どこ向いてるかな？？によって切り取る場所を変えるよ。

    //カメラ座標に変換
    const screenPosition = worldToScreen(
      vehicle.position.x,
      vehicle.position.y,
      cameraRef.current
    );

    const drawWidth = frameWidth * vehicle.transform.scaleX;
    const drawHeight = frameHeight * vehicle.transform.scaleY;


    // カーキャリアのスロープ
    if (vehicle.type === "carCarrier") {
      drawCarCarrierRamp(
        ctx,
        vehicle,
        now,
        imagesRef.current.carCarrierParts01,
        cameraRef.current
      );
    }
    // カーキャリア上段下降用パーツ
    drawCarCarrierLowerDeck(
      ctx,
      vehicle,
      imagesRef.current.carCarrierParts02,
      cameraRef.current
    );

    // 影の大きさを向きによって切り替える
    const isHorizontal =
      vehicle.direction === Direction.RIGHT ||
      vehicle.direction === Direction.LEFT;

    const shadowSize =
      isHorizontal && shadow.horizontal
        ? shadow.horizontal
        : shadow;

    // 影
    drawRectShadow(
      ctx,
      screenPosition.x,
      screenPosition.y + shadow.offsetY,
      shadowSize.width,
      shadowSize.height,
      20
    );

    ctx.drawImage(
      image,

      sx,
      sy,
      frameWidth,
      frameHeight,

      screenPosition.x - drawWidth / 2,
      screenPosition.y - drawHeight / 2,
      drawWidth,
      drawHeight,
    );
  }


  //描画本部

  function draw(ctx, now) {

    //一回画面をきれいにする。
    ctx.clearRect(0, 0, 1920, 1440);

    // おうちモード中はトランジションだけ描画
    if (isHomeModeRef.current) {
      const loadingImage = imagesRef.current[transitionImageRef.current];
      drawTransition(
        ctx,
        loadingImage,
        imagesRef.current.transitionMaskStar
      );

      drawLoadingScreen(ctx, loadingImage);

      return;
    }

    const background = imagesRef.current.background02;

    // ワールド部分のズーム開始
    const camera = cameraRef.current;
    const scale = camera.scale ?? 1;

    // 画面中央を基準にズーム
    ctx.save();
    ctx.translate(
      Screen.WIDTH / 2,
      Screen.HEIGHT / 2
    );
    ctx.scale(scale, scale);
    ctx.translate(
      -Screen.WIDTH / 2,
      -Screen.HEIGHT / 2
    );

    //背景描いてる部署
    ctx.drawImage(
      background,
      -camera.x,
      -camera.y
    );

    //道路描画係
    drawRoads(
      ctx,
      roadMap,
      imagesRef.current,
      cameraRef.current
    );

    //線路描画係
    drawRailways(
      ctx,
      imagesRef.current.railway01,
      cameraRef.current
    );

    //インク池描画係
    for (const puddle of colorPuddlesRef.current) {
      drawColorPuddle(
        ctx,
        puddle,
        imagesRef.current[puddle.imageName],
        cameraRef.current
      );
    }

    //しゃぼんだま配置
    drawMapBubble(
      ctx,
      bubbleGameRef.current,
      imagesRef.current.bubble,
      cameraRef.current
    );


    //------------ここからYソート対象----------------

    const drawGroups = [];

    //NPCを1つずつ描画グループに登録
    for (const npc of npcsRef.current) {
      const isDragging =
        npcPointerRef.current.npc === npc &&
        npcPointerRef.current.isDragging;

      drawGroups.push({
        type: "npc",
        drawY: isDragging
          ? Number.POSITIVE_INFINITY
          : npc.position.y,
        object: npc,
      });
    }

    //動かすのりものを描画グループに登録
    const vehicle = vehiclesRef.current[0];
    drawGroups.push({
      type: "vehicle",
      drawY: getVehicleDrawY(vehicle),
      object: vehicle,
    });

    //電車を描画グループに登録
    const train = railwayRef.current.train;
    drawGroups.push({
      type: "train",
      drawY: getTrainDrawY(train),
      object: train,
    });

    //踏切を描画グループに登録
    const crossing = railwayRef.current.crossing;
    drawGroups.push({
      type: "crossing",
      drawY: getCrossingDrawY(crossing),
      object: crossing,
    });

    //おうち登録
    const hiyokoHouse = hiyokoHouseRef.current;
    drawGroups.push({
      type: "hiyokoHouse",
      drawY: getHiyokoHouseDrawY(hiyokoHouse),
      object: hiyokoHouse,
    });

    //まっぷたまごを描画グループに登録
    for (const egg of eggGameRef.current.mapEggs) {
      drawGroups.push({
        type: "egg",
        drawY: egg.y,
        object: egg,
      });
    }

    //ごはんを描画グループに登録
    for (const food of foodDropRef.current.foods) {
      drawGroups.push({
        type: "food",
        drawY: food.y,
        object: food,
      });
    }

    //ひよこカーを描画グループに登録
    trafficCarsRef.current.forEach((car) => {
      let drawY = car.y;

      // カーキャリアが後ろ向きで、ひよこカーを載せている場合
      if (
        vehicle.type === "carCarrier" &&
        vehicle.direction === Direction.BACK &&
        car.mode === TrafficCarMode.CARRIER_LOADED
      ) {
        // カーキャリアより手前に描画する
        drawY = Math.max(
          car.y,
          getVehicleDrawY(vehicle) + 1
        );
      }

      drawGroups.push({
        type: "trafficCar",
        object: car,
        drawY,
      });
    });

    //------------------登録ここまで------------------------------

    //★描画Yが小さい順に並べる
    drawGroups.sort(
      (a, b) => a.drawY - b.drawY
    );

    //Y座標順に描画
    for (const group of drawGroups) {

      switch (group.type) {

        case "npc":
          const master = npcMaster[group.object.type];
          if (!master) {
            break;
          }

          const image = imagesRef.current[master.imageKey];
          drawNPC(
            ctx,
            group.object,
            now,
            image,
            cameraRef.current
          );
          break;

        case "vehicle":
          drawVehicle(
            ctx,
            group.object,
            now
          );

          if (group.object.type === "fireEngine") {
            drawFireFightHiyokoShadow(
              ctx,
              group.object,
              now,
              cameraRef.current
            );
            drawFireFightHiyoko(
              ctx,
              group.object,
              now,
              imagesRef.current.fireFightAction01,
              cameraRef.current
            );
            drawFireFightWater(
              ctx,
              group.object,
              now,
              imagesRef.current.fireFightAction02,
              cameraRef.current
            );
          }
          break;

        case "train":
          drawTrain(
            ctx,
            imagesRef.current.train01,
            group.object,
            cameraRef.current
          );
          drawTrainPassengers(
            ctx,
            now,
            group.object,
            trainPassengersRef.current,
            (imageKey) => imagesRef.current[imageKey],
            cameraRef.current
          );
          break;

        case "crossing":
          drawCrossing(
            ctx,
            imagesRef.current.crossing01,
            group.object,
            cameraRef.current
          );
          break;

        case "hiyokoHouse":
          drawHiyokoHouse(
            ctx,
            imagesRef.current.hiyokoHouse01,
            imagesRef.current.hiyokoHouseDoor01,
            group.object,
            cameraRef.current,
            now
          );
          break;

        case "egg":
          drawMapEgg(
            ctx,
            imagesRef.current.egg01,
            group.object,
            cameraRef.current
          );
          break;

        case "food":
          drawFoodObject(
            ctx,
            group.object,
            imagesRef.current,
            cameraRef.current
          );
          break;

        case "trafficCar":
          drawTrafficCar(
            ctx,
            group.object,
            imagesRef.current[group.object.type],
            cameraRef.current
          );
          break;

      }
    }

    //----------------  ↑↑  Y基準ソートここまで  ↑↑  ------------------------


    //----------------  ↓↓  前面固定  ↓↓  ------------------------------

    //インク飛沫描画係
    drawInkSplashes(
      ctx,
      inkSplashesRef.current,
      cameraRef.current
    );
    //タップエフェクト描画係
    drawVisualEffects(
      ctx,
      now,
      visualEffectsRef.current,
      imagesRef.current.tEffect01,
      cameraRef.current,
      {
        starEffect01: imagesRef.current.starEffect01,
        starEffect02: imagesRef.current.starEffect02,
        starEffect03: imagesRef.current.starEffect03,
      }
    );

    // ワールド部分のズーム終了
    ctx.restore();

    //しゃぼんだま描画係
    drawBubbles(
      ctx,
      now,
      bubbleGameRef.current,
      imagesRef.current.bubble,
      imagesRef.current.bubblePop
    );


    //メニュー描画係
    drawVehicleMenu(
      ctx,
      now,
      vehicleMenuRef.current,
      imagesRef.current,
      vehiclesRef.current,
      vehicleSelectEffectRef.current
    );

    // 荷下ろし中・おうちイベント中は車メニューのタブを隠す
    const isCarrierUnloading = vehiclesRef.current.some(
      (vehicle) =>
        vehicle.type === "carCarrier" &&
        vehicle.carrierEvent === CarCarrierEvent.UNLOADING
    );

    if (!isCarrierUnloading &&
      !hiyokoHouseRef.current.entry.active
    ) {
      drawVehicleMenuTab(
        ctx,
        vehicleMenuRef.current,
        imagesRef.current.menuTag01
      );
    }
    //ごはんメニュー描画（背景→付箋の順）
    drawFoodMenu(
      ctx,
      foodMenuRef.current,
      imagesRef.current
    );
    drawFoodMenuTab(
      ctx,
      foodMenuRef.current,
      imagesRef.current.menuTag_f01
    );
    drawFoodDrops(
      ctx,
      foodDropRef.current,
      imagesRef.current
    );

    //たまごイベント
    drawEggEvent(
      ctx,
      imagesRef.current.eggEvent01,
      imagesRef.current.eggEvent02,
      imagesRef.current.eggEventEffect02,
      eggGameRef.current.event,
      Screen.WIDTH,
      Screen.HEIGHT,
      now
    );

    // おうちイベントボタン
    drawHiyokoHouseEntryButtons(
      ctx,
      imagesRef.current,
      hiyokoHouseRef.current
    );

    //通常マップ時のトランジション
    const loadingImage = imagesRef.current[transitionImageRef.current];
    drawTransition(
      ctx,
      loadingImage,
      imagesRef.current.transitionMaskStar
    );

    drawLoadingScreen(ctx, loadingImage);
  }



  //===============================
  //          カメラ本部
  //===============================

  //カメラを移動する係
  function moveCamera(dx, dy) {
    const camera = cameraRef.current;
    const drag = cameraDragRef.current;

    const nextX = camera.x + dx;
    const nextY = camera.y + dy;

    //マップの端にぶつかったかチェック
    if (nextX < 0) {
      drag.edgeX = -1;
    } else if (
      nextX > Map.WIDTH - Screen.WIDTH
    ) {
      drag.edgeX = 1;
    } else {
      drag.edgeX = 0;
    }

    if (nextY < 0) {
      drag.edgeY = -1;
    } else if (
      nextY > Map.HEIGHT - Screen.HEIGHT
    ) {
      drag.edgeY = 1;
    } else {
      drag.edgeY = 0;
    }

    camera.x = nextX;
    camera.y = nextY;

    // ズーム倍率に応じたカメラ移動範囲
    const scale = camera.scale ?? 1;

    const halfWidth = Screen.WIDTH / 2;
    const halfHeight = Screen.HEIGHT / 2;

    const minX = halfWidth * (1 / scale - 1);
    const maxX =
      Map.WIDTH - halfWidth * (1 + 1 / scale);

    const minY = halfHeight * (1 / scale - 1);
    const maxY =
      Map.HEIGHT - halfHeight * (1 + 1 / scale);

    // マップ外が見えない範囲に制限
    camera.x = clamp(camera.x, minX, maxX);
    camera.y = clamp(camera.y, minY, maxY);
  }

  //カメラの慣性を動かす係
  function updateCameraInertia() {
    const drag = cameraDragRef.current;

    if (drag.isDragging) {
      return;
    }

    if (
      drag.velocityX === 0 &&
      drag.velocityY === 0
    ) {
      return;
    }

    moveCamera(
      -drag.velocityX,
      -drag.velocityY
    );

    //減速係数
    const friction = 0.9;
    //だんだんゆっくり
    drag.velocityX *= friction;
    drag.velocityY *= friction;

    //十分小さくなったら完全停止
    if (
      Math.abs(drag.velocityX) < 0.1 &&
      Math.abs(drag.velocityY) < 0.1
    ) {
      drag.velocityX = 0;
      drag.velocityY = 0;
    }
  }

  // カメラをズームさせる係
  function updateCameraZoom(now) {
    const zoom = cameraZoomRef.current;

    if (!zoom.active) {
      return;
    }

    const elapsed = now - zoom.startTime;
    const progress = Math.min(
      elapsed / zoom.duration,
      1
    );

    // なめらかに加速・減速
    const easedProgress =
      progress * progress * (3 - 2 * progress);

    cameraRef.current.scale =
      zoom.startScale +
      (zoom.targetScale - zoom.startScale) *
      easedProgress;

    // カメラ位置も移動する場合
    if (zoom.moveCamera) {
      cameraRef.current.x = zoom.startX + (zoom.targetX - zoom.startX) * easedProgress;
      cameraRef.current.y = zoom.startY + (zoom.targetY - zoom.startY) * easedProgress;
    }

    if (progress >= 1) {
      cameraRef.current.scale = zoom.targetScale;

      if (zoom.moveCamera) {
        cameraRef.current.x = zoom.targetX;
        cameraRef.current.y = zoom.targetY;
      }

      zoom.active = false;
      zoom.moveCamera = false;

      // 完了通知を取得して、一度だけ実行
      const onComplete = zoom.onComplete;
      zoom.onComplete = null;

      onComplete?.();
    }
  }


  // 指定座標を中心にズームする係
  function startCameraMoveZoom(
    now,
    targetX,  //ワールド座標
    targetY,
    targetScale,
    duration = 800,
    onComplete = null
  ) {
    const camera = cameraRef.current;
    const zoom = cameraZoomRef.current;

    // 慣性移動を停止
    cameraDragRef.current.velocityX = 0;
    cameraDragRef.current.velocityY = 0;

    // 車の中央寄せを停止
    vehicleCameraRef.current.isCentering = false;

    // ズーム開始
    zoom.active = true;
    zoom.startTime = now;
    zoom.duration = duration;

    zoom.startScale = camera.scale;
    zoom.targetScale = targetScale;

    // カメラ移動
    zoom.startX = camera.x;
    zoom.startY = camera.y;

    zoom.targetX = targetX - Screen.WIDTH / 2;
    zoom.targetY = targetY - Screen.HEIGHT / 2;

    zoom.moveCamera = true;
    // ズーム完了時に呼び出す処理を保存
    zoom.onComplete = onComplete;
  }


  //カメラのズームを戻す係
  function restoreCarCarrierZoom(now) {
    const zoom = cameraZoomRef.current;

    zoom.active = true;
    zoom.startTime = now;
    zoom.duration = 500;
    zoom.startScale = cameraRef.current.scale;
    zoom.targetScale = 1;
    zoom.moveCamera = false;
    zoom.onComplete = null;
  }

  //=================================
  //　　　    現場監督
  //=================================
  function update(now, deltaTime) {

    updateTransition(deltaTime);

    if (!isHomeModeRef.current) {

      //たまごイベント中？
      const eggEvent = eggGameRef.current.event;
      if (eggEvent.active) {
        eggEvent.effectParticles =
          updateEggEffectParticles(now, deltaTime, eggEvent.effectParticles);
      }
      //通常時
      else {

        // おうちイベント中以外はカメラを通常更新
        if (!hiyokoHouseRef.current.entry.active) {
          updateCameraInertia();
        }

        if (
          !hiyokoHouseRef.current.entry.active &&
          vehicleCameraRef.current.isCentering
        ) {

          const vehicle = vehiclesRef.current[0];

          if (vehicle && vehicle.state === State.STOP) {
            const camera = cameraRef.current;

            // 車を画面中央に置くためのカメラ座標
            const targetX = vehicle.position.x - Screen.WIDTH / 2;
            const targetY = vehicle.position.y - Screen.HEIGHT / 2;

            // 現在位置との差
            const dx = targetX - camera.x;
            const dy = targetY - camera.y;

            // 十分近づいたら終了
            if (Math.abs(dx) < 1 && Math.abs(dy) < 1) {
              moveCamera(dx, dy);
              vehicleCameraRef.current.isCentering = false;
            } else {
              // ゆっくり中央へ移動
              const followSpeed = 3;

              moveCamera(
                dx * followSpeed * deltaTime,
                dy * followSpeed * deltaTime
              );
            }
          } else {
            vehicleCameraRef.current.isCentering = false;
          }
        }

        // ひよこを摘まんでいる間の端スクロール
        const npcPointer = npcPointerRef.current;
        const drag = cameraDragRef.current;

        if (npcPointer.npc && npcPointer.isDragging && (
          [-3, -2, -1, 1, 2, 3].includes(drag.edgePushX) ||
          [-3, -2, -1, 1, 2, 3].includes(drag.edgePushY))
        ) {
          // 端スクロールの速度（1秒あたりの移動量）
          const edgeScrollSpeed = 100;

          // 指がある端の方向へカメラを移動
          moveCamera(
            drag.edgePushX * edgeScrollSpeed * deltaTime,
            drag.edgePushY * edgeScrollSpeed * deltaTime
          );

          // 移動後のカメラに合わせて、ひよこの位置を更新
          const worldPosition = screenToWorld(
            npcPointer.lastX,
            npcPointer.lastY,
            cameraRef.current
          );

          updateNPCDrag(
            npcPointer.npc,
            worldPosition.x,
            worldPosition.y,
            now
          );
        }

        updateVehicle(now, deltaTime);
        // カーキャリアの荷下ろしイベント
        vehiclesRef.current.forEach((vehicle) => {
          if (vehicle.type !== "carCarrier") {
            return;
          }

          // 更新前のイベント状態を記録
          const wasUnloading = vehicle.carrierEvent === CarCarrierEvent.UNLOADING;

          updateCarCarrierUnloading(vehicle, now, soundManagerRef.current);
          updateCarCarrierUpperDeckCars(vehicle);

          // 荷下ろしイベントが終了した瞬間にズームを戻す
          const finishedUnloading =
            wasUnloading &&
            vehicle.carrierEvent === CarCarrierEvent.NONE;

          if (finishedUnloading) {
            restoreCarCarrierZoom(now);
          }
        });


        updateNPCs(
          npcsRef.current,
          vehiclesRef.current,
          foodDropRef.current.foods,
          now,
          deltaTime,
          soundManagerRef.current
        );

        trafficCarsRef.current.forEach((car) => {
          updateTrafficCar(car, now, deltaTime, soundManagerRef.current);
        });

        updateHiyokoHouseDoor(
          hiyokoHouseRef.current,
          now,
          soundManagerRef.current
        );
        updateVehicleMenu(now, vehicleMenuRef.current);

        updateFoodMenu(now, foodMenuRef.current);
        updateFoodDrops(now, foodDropRef.current);

        updateCrossing(now, railwayRef.current.crossing);
        updateTrain(
          now,
          deltaTime,
          railwayRef.current.train,
          railwayRef.current.crossing,
          soundManagerRef.current,
          trainPassengersRef.current
        );

        visualEffectsRef.current = updateVisualEffects(
          now,
          deltaTime,
          visualEffectsRef.current
        );

        updateBubbles(now, deltaTime, bubbleGameRef.current);
        updateMapEggs(eggGameRef.current.mapEggs, now);
      }

      updateCameraZoom(now);

      // おうち入室イベント更新
      const houseEntryResult = updateHiyokoHouseEntry(
        hiyokoHouseRef.current,
        deltaTime
      );
      if (houseEntryResult === "enter") {
        startHiyokoHouseEnter(
          hiyokoHouseRef.current,
          () => {
            // 星形トランジション開始
            transitionImageRef.current = "loading01";
            startStarTransitionIn(() => {
              showLoadingScreen();
              isHomeModeRef.current = true;
              setIsHomeMode(true);
              finishHiyokoHouseEvent(
                hiyokoHouseRef.current,
                now,
                startCameraMoveZoom
              );
            });
          }
        );
      }
      if (houseEntryResult === "cancel") {
        finishHiyokoHouseEvent(
          hiyokoHouseRef.current,
          now,
          startCameraMoveZoom
        );
      }

    }

    const ctx = ctxRef.current;
    if (ctx) {
      draw(ctx, now);
    }
  }




  //画像読み込み所
  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");

    ctxRef.current = ctx;

    //画像はここから。
    const imageNames = [
      "background02",
      "loading01", "loading02",

      "road_horizontal", "road_vertical",
      "road_t_01", "road_t_02", "road_t_03", "road_t_04",
      "road_corner_01", "road_corner_02", "road_corner_03", "road_corner_04",
      "road_cross", "road_crosswalk01", "road_crosswalk02",

      "bus01", "bus02", "bus03", "bus04",
      "bus05", "bus06", "bus07", "bus08",

      "ambulance01",
      "fireEngine01", "fireFightAction01", "fireFightAction02",
      "policeCar01",

      "car01", "car02", "car03", "car04", "car05", "car06", "car07", "car08",

      "carCarrier01", "carCarrierParts01", "carCarrierParts02",

      "hiyokoCar01", "hiyokoCar02", "hiyokoCar03",

      "train01",
      "crossing01",

      "tEffect01",
      "starEffect01", "starEffect02", "starEffect03",
      "effectHeart",


      "tHiyoko", "tCat01", "tCat02", "tCat03",

      "puddle_01", "puddle_02", "puddle_03", "puddle_04",
      "puddle_05", "puddle_06", "puddle_07", "puddle_08",

      "npcHiyoko01","npcHiyoko01eat",
      "hiyokoHouse01", "hiyokoHouseDoor01",

      "menuBackground01",
      "menuTag01",
      "selectAnimation01",

      "railway01",
      "bubble", "bubblePop",

      "egg01",
      "eggEvent01", "eggEvent02",
      "eggEventEffect01", "eggEventEffect02",

      "menuBackground_f01", "menuTag_f01",
      "f_onigiri01", "f_cookie", "f_corn", "f_fish",

      "houseInButton", "houseCancelButton",

    ];

    //読み込み進捗君。全部揃ったら描いてくれる。
    let loaded = 0;

    function imageLoaded() {
      loaded++;
      if (loaded === imageNames.length) {
        createMapBubble(bubbleGameRef.current);

        eggGameRef.current.mapEggs.push(
          createRandomMapEgg(
            eggGameRef.current.mapEggs,
            imagesRef.current.egg01
          )
        );

        draw(ctx, performance.now());
      }
    }

    //読み込んでお名前をつける係
    imageNames.forEach((name) => {
      const image = new Image();

      image.onload = imageLoaded;
      image.src = `${import.meta.env.BASE_URL}images/${name}.webp`;
      imagesRef.current[name] = image;
      image.onerror = () => {
        console.error("画像読み込み失敗:", image.src);
      };
    });

    // スターワイプ用マスク画像
    const transitionMask = new Image();

    transitionMask.src = `${import.meta.env.BASE_URL}images/transitionMask_star.png`;
    transitionMask.onload = () => {
      imagesRef.current.transitionMaskStar = transitionMask;
    };
    transitionMask.onerror = () => {
      console.error("マスク画像の読み込み失敗:", transitionMask.src);
    };

  }, []);

  //音読み込み部署
  useEffect(() => {
    const soundManager = soundManagerRef.current;

    // 開発環境限定の健康診断コマンド
    if (import.meta.env.DEV) {

      window.__hiyokoSoundHealth = () => {

        const report = soundManager.getHealthStatus();

        console.group("🐥 SoundManager 健康診断");

        console.log("AudioContext:", report.audioContext);

        console.log("登録音声:", report.registered);

        console.log("読み込み完了:", report.ready);

        console.log("読み込み中:", report.loading);

        console.log("読み込み失敗:", report.failed);

        console.log("再生待ち:", report.pendingSounds);

        console.table(report.items);

        console.groupEnd();

        return report;
      };
    }

    const soundNames = [
      "select01",
      "menuOpen01",
      "inkPuddle01",
      "uiButtonTap",

      "busHorn", "ambulanceSiren",
      "fireEngineSiren", "fireFightAction01", "fireFightAction02",
      "policeCarSiren", "policeCarAction01",
      "car01",

      "carCarrier01", "carCarrier02", "carCarrier03",
      "carTsumami", "carNoseru", "car02", "car03",

      "hiyokoCar01", "hiyokoCar02", "hiyokoCar03",
      "train01", "crossing", "trainHorn01", "passengerAppear01",

      "hiyokoJump", "hiyokoWalk01",
      "hiyokoNoru", "hiyokotsumami",

      "hiyokoUmareta01", "hiyokoUmareta02", "eggEventStart", "eggCrack", "eggSet",

      "kirari", "doorKnock", "doorOpen", "doorClose",

      "bubble", "bubblePop01", "bubblePop02", "bubblePop03",
    ];

    // 音声名の重複チェック
    if (import.meta.env.DEV) {
      const duplicates = soundNames.filter(
        (name, index) => soundNames.indexOf(name) !== index
      );

      if (duplicates.length > 0) {
        console.warn(
          "⚠️ 音声名が重複しています:",
          [...new Set(duplicates)]
        );
      }
    }

    Promise.all(soundNames.map((name) => soundManager.load(name, `${import.meta.env.BASE_URL}sounds/${name}.mp3`)))
      .then(() => {
        console.log("効果音の読み込み完了");
      })
      .catch((error) => {
        console.error("効果音の読み込みに失敗しました", error);
      });
    return () => {

      if (import.meta.env.DEV) {
        delete window.__hiyokoSoundHealth;
      }

    };
  }, []);


  //ウインドウサイズ監視君。変更があったらゲーム画面の大きさを変えてくれるところ。
  useEffect(() => {
    function handleResize() {
      setScreenSize({
        width: window.innerWidth,
        height: window.innerHeight,
      });
    }

    window.addEventListener("resize", handleResize);

    return () => {
      window.removeEventListener("resize", handleResize);
    };
  }, []);

  //車情報をRefに同期
  useEffect(() => {
    vehiclesRef.current = vehicles;
  }, [vehicles]);

  useEffect(() => {
    if (!ctxRef.current) return;

    draw(ctxRef.current, performance.now());

  }, [vehicles]);

  useEffect(() => {
    let animationFrameId;
    let previousTime = null;
    let isRunning = true;

    function gameLoop(now) {
      if (!isRunning) {
        return;
      }

      //=============FPSチェック===============
      const fpsData = fpsDataRef.current;
      fpsData.frames++;
      if (fpsData.previousFrameTime !== null) {
        const frameGap = now - fpsData.previousFrameTime;

        if (frameGap > fpsData.maxFrameGap) {
          fpsData.maxFrameGap = frameGap;
        }

        // 60fpsなら約16.7msごとに呼ばれる
        const missedFrames =
          Math.max(0, Math.round(frameGap / 16.67) - 1);

        fpsData.droppedFrames += missedFrames;
      }
      fpsData.previousFrameTime = now;

      const deltaTime =
        previousTime === null
          ? 0
          : (now - previousTime) / 1000;
      previousTime = now;

      update(now, deltaTime);

      if (now - fpsData.lastReportTime >= 1000) {
        if (fpsDisplayRef.current) {
          fpsDisplayRef.current.textContent =
            `FPS: ${fpsData.frames}` +
            ` / 最大間隔: ${fpsData.maxFrameGap.toFixed(1)}ms` +
            ` / 落ち: ${fpsData.droppedFrames}`;
        }

        fpsData.frames = 0;
        fpsData.maxFrameGap = 0;
        fpsData.droppedFrames = 0;
        fpsData.lastReportTime = now;
      }

      //==============ここまで===================

      animationFrameId = requestAnimationFrame(gameLoop);
    }

    animationFrameId = requestAnimationFrame(gameLoop);

    return () => {
      cancelAnimationFrame(animationFrameId);
    };
  }, []);


  //今まで計算したやつ、ここで出てくるよ～。
  return (
    <div className="viewport">

      <div className="gameArea">

        {isHomeMode && (
          <HomeMode

            onExit={() => {
              // loading02を使う
              transitionImageRef.current = "loading02";

              // ① おうちを星形で覆う
              startStarTransitionIn(() => {

                // ② 通常マップへ切り替える
                showLoadingScreen();

                isHomeModeRef.current = false;
                setIsHomeMode(false);

                // ③ 星形の穴を開いてマップを見せる
                startStarTransitionOut(() => {
                  hideLoadingScreen();

                  // 次の入室に備えて戻す
                  transitionImageRef.current = "loading01";
                });
              });
            }}
            onReady={() => {
              // おうちモードの準備完了
              startStarTransitionOut(() => {
                hideLoadingScreen();
                setIsHomeLoading(false);
              });
            }}
            scale={scale}
            soundManager={soundManagerRef.current}
          />
        )}

        <canvas
          className="gameCanvas"
          ref={canvasRef}
          width={1920}
          height={1440}
          style={{
            pointerEvents: isHomeMode ? "none" : "auto",
            width: `${1920 * scale}px`,
            height: `${1440 * scale}px`
          }}
          onClick={handleClick}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
        />

        <div
          ref={fpsDisplayRef}
          className="fps"
        >
          FPS: --
        </div>

        {/*
        <div
          ref={debugDisplayRef}
          className="debugDisplay"
        >
          DEBUG WAITING...
        </div>
        */}

        <div className="version">
          Ver {VERSION}
        </div>
      </div>

      <div className="copyright">
        効果音素材：OtoLogic様、Notzan ACT様、フリー効果音素材 くらげ工匠様
      </div>

    </div>
  );

}

export default GameView;