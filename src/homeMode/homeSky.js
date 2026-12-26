
//=============== 空を作る部署===============

//===========================================
// 空の情報を作る係
//===========================================
export function createSkyState() {
  // 月の位置を基準に星を生成
  const moon = {
    x: 1350,
    y: 440,
    size: 300,
    expressionFrame: 0,
    previousExpressionFrame: 0,

    expressionOpacity: 1,
    isExpressionChanging: false,

    phaseFrame: 0,
    isPhaseEventActive: false,

    animationTime: 0,
    swayY: 0,
    swayRotation: 0,
  };

  // 星を6個生成
  const stars = createInitialStars(moon);

  const skyState = {
    mode: "night",
    eventActive: false,

    day: {
      clouds: [],
      cloudEffects: [],

      // 雨イベント
      rainEventActive: false,
      cloudyOpacity: 0,
      cloudyFadeTime: 0,

      raindrops: [],
      rainAmount: 0,
      rainPhase: "none",

      rainbowOpacity: 0,
      rainbowTime: 0,
      rainbowSparkles: [],

      sun: {
        x: 1350,
        y: 440,
        size: 360,

        expressionFrame: 0,
        rotation: 0,

        // タップアニメーション
        isAnimating: false,
        animationTime: 0,
        animationFrame: 0,
      },
    },

    night: {
      stars,
      shootingStars: [],
      moon,
    },
  };

  createInitialClouds(skyState.day);

  return skyState;
}

//===========================================
// 星を初期配置する係
//===========================================
function createInitialStars(moon) {

  const stars = [];

  const STAR_COUNT = 6;
  const STAR_GAP = 35;
  const MOON_GAP = 40;

  // 星を1個ずつ配置
  for (let i = 0; i < STAR_COUNT; i++) {

    let star = null;

    // 配置場所を最大500回探す
    for (let attempt = 0; attempt < 500; attempt++) {

      const scale = 0.7 + Math.random() * 0.6;
      const size = 130 * scale;

      // ぷくっとアニメーション時の最大サイズを考慮
      const radius = size * 1.25 / 2;

      const candidate = {
        x: 200 + Math.random() * 1520,
        y: 200 + Math.random() * 1040,
        size,
      };

      let isAvailable = true;

      //--------------------------
      // 月との重なりをチェック
      //--------------------------
      const moonDistance = Math.hypot(
        candidate.x - moon.x,
        candidate.y - moon.y
      );

      if (
        moonDistance <
        radius + moon.size / 2 + MOON_GAP
      ) {
        isAvailable = false;
      }

      //--------------------------
      // 既存の星との重なりをチェック
      //--------------------------
      for (const other of stars) {

        const otherRadius = other.size * 1.25 / 2;

        const distance = Math.hypot(
          candidate.x - other.x,
          candidate.y - other.y
        );

        if (
          distance <
          radius + otherRadius + STAR_GAP
        ) {
          isAvailable = false;
          break;
        }
      }

      //--------------------------
      // 配置可能なら星を確定
      //--------------------------
      if (isAvailable) {

        star = {
          ...candidate,

          animationTime: Math.random() * 3,
          animationSpeed: 1,
          currentScale: 1,

          rotation: Math.random() * Math.PI * 2,
          rotationSpeed: 0,
          isRotating: false,
        };

        break;
      }
    }

    // 配置できた星だけ追加
    if (star) {
      stars.push(star);
    }
  }

  return stars;
}

//===========================================
// 雲を作る係
//===========================================

//初期雲配置
function createInitialClouds(dayState) {
  for (let i = 0; i < 4; i++) {

    createCloud(dayState, {
      x: i * 480,
      y: 250 + Math.random() * 500,
    });
  }
}

function createCloud(
  dayState,
  {
    x = 1920,
    y = 400,
    type = "normal",
  } = {}
) {

  const isLarge = type === "large";
  const scale = isLarge
    ? 1.3
    : 0.7 + Math.random() * 0.6;

  const cloud = {
    x,
    y,

    scale,
    speed: 25,

    // 雨イベント用ウェイト
    weight: isLarge ? 2 : 1,

    // ポップ演出
    isPopping: false,
    popScale: 1,
    popTime: 0,
    popType: null,

    // 分裂移動
    isSplitting: false,
    splitTime: 0,
    splitDuration: 0,
    splitStartX: 0,
    splitStartY: 0,
    splitOffsetX: 0,
    splitOffsetY: 0,
    splitDirection: 0,
    splitDistance: 0,

    // 巨大化
    growthTime: 0,
    growthStartScale: 0,
    growthTargetScale: 0,
  };

  dayState.clouds.push(cloud);

  return cloud;
}

//===========================================
// 雲を分裂させる係
//===========================================
function startCloudSplit(dayState, cloud) {

  // 元の雲の位置と大きさを保存
  const x = cloud.x;
  const y = cloud.y;
  const scale = cloud.scale;
  const weight = cloud.weight;

  // 元の雲を削除
  const index = dayState.clouds.indexOf(cloud);

  if (index !== -1) {
    dayState.clouds.splice(index, 1);
  }

  const randomDirection = Math.random() < 0.5 ? 1 : -1;
  const distance = 80 + Math.random() * 250;

  // 2つの雲を生成
  for (let i = 0; i < 2; i++) {

    const cloudDirection = i === 0 ? 1 : -1;

    const newCloud = createCloud(dayState, {
      x,
      y,
    });

    // 元の雲の大きさと重さを引き継ぐ
    newCloud.scale = scale;
    newCloud.weight = weight;

    // 分裂移動を開始
    newCloud.isSplitting = true;
    newCloud.splitTime = 0;
    newCloud.splitDuration = 0.8;
    newCloud.splitStartX = x;
    newCloud.splitStartY = y;
    newCloud.splitOffsetX = 0;
    newCloud.splitOffsetY = 0;

    newCloud.splitDirection = cloudDirection;
    newCloud.randomDirection = randomDirection;
    newCloud.splitDistance = distance;

    // 分裂中のポップ
    newCloud.isPopping = true;
    newCloud.popType = "split";
    newCloud.popTime = 0;
    newCloud.popScale = 1;
  }
  checkRainEvent(dayState);
}
//===========================================
// 分裂した雲を動かす係
//===========================================
function updateCloudSplit(dayState, deltaTime) {

  for (const cloud of dayState.clouds) {

    if (!cloud.isSplitting) continue;

    cloud.splitTime += deltaTime;

    // 進行度（0～1）
    const progress = Math.min(
      cloud.splitTime / cloud.splitDuration,
      1
    );

    // Ease Out：終点に向かって減速
    const eased = 1 - Math.pow(1 - progress, 3);

    // 今回の分裂移動量
    const targetOffsetX =
      cloud.splitDirection * cloud.splitDistance * eased;
    const targetOffsetY =
      cloud.splitDirection * cloud.randomDirection * cloud.splitDistance / 2 * eased;

    // 前回からの差分を加算
    const moveX = targetOffsetX - cloud.splitOffsetX;
    const moveY = targetOffsetY - cloud.splitOffsetY;

    cloud.x += moveX;
    cloud.y += moveY;
    cloud.splitOffsetX = targetOffsetX;
    cloud.splitOffsetY = targetOffsetY;

    // 終了
    if (progress >= 1) {
      cloud.isSplitting = false;
      cloud.isPopping = false;
      cloud.popType = null;
      cloud.popTime = 0;
      cloud.popScale = 1;
    }
  }
}

//===========================================
// 雲を巨大化させる係
//===========================================
function startCloudGrowth(cloud) {
  cloud.growthStartScale = cloud.scale;
  cloud.growthTargetScale = cloud.scale * 1.5;
  cloud.growthTime = 0;
  cloud.isPopping = true;
  cloud.popType = "growth";
}

//===========================================
// 巨大化した雲を動かす係
//===========================================
function updateCloudGrowth(dayState, deltaTime) {

  for (const cloud of dayState.clouds) {

    if (!cloud.isPopping) continue;
    if (cloud.popType !== "growth") continue;

    cloud.growthTime += deltaTime;

    const time = cloud.growthTime;

    // アニメーション時間
    const growDuration = 0.35;
    const returnDuration = 0.25;

    // 特大ポップの倍率
    const overshootScale = cloud.growthTargetScale * 1.1;

    //--------------------------
    // ① 巨大化＋特大ポップ
    //--------------------------

    if (time < growDuration) {

      const progress = time / growDuration;

      // Ease Out
      const eased = 1 - Math.pow(1 - progress, 3);

      cloud.scale =
        cloud.growthStartScale +
        (overshootScale - cloud.growthStartScale) * eased;
    }

    //--------------------------
    // ② 目標サイズに戻る
    //--------------------------

    else if (time < growDuration + returnDuration) {

      const progress =
        (time - growDuration) / returnDuration;

      // Ease Out
      const eased = 1 - Math.pow(1 - progress, 3);

      cloud.scale =
        overshootScale +
        (cloud.growthTargetScale - overshootScale) * eased;
    }

    //--------------------------
    // ③ アニメーション終了
    //--------------------------

    else {

      cloud.scale = cloud.growthTargetScale;

      // 雨イベント用ウェイトも大型雲に変更
      cloud.weight = 2;

      cloud.isPopping = false;
      cloud.popTime = 0;
      cloud.popType = null;
      cloud.growthTime = 0;
      checkRainEvent(dayState);
    }
  }
}


//===========================================
// 雲タップエフェクトを作る係
//===========================================
function createCloudEffects(dayState, cloud) {

  // エフェクトの発生位置
  const baseAngles = [
    -Math.PI / 2, // 上
    0,            // 右
    Math.PI / 2,  // 下
    Math.PI,      // 左
  ];

  // 雲の大きさ
  const radiusX = 500 * cloud.scale / 2;
  const radiusY = 300 * cloud.scale / 2;

  for (const baseAngle of baseAngles) {

    // 基準角度から±25度の範囲でランダム
    const randomAngle = baseAngle + (Math.random() - 0.5) * (Math.PI / 180 * 50);

    // 楕円の輪郭位置
    const offsetX = Math.cos(randomAngle) * radiusX * 0.84;
    const offsetY = Math.sin(randomAngle) * radiusY * 0.84;

    dayState.cloudEffects.push({

      // 初期位置
      x: cloud.x + offsetX,
      y: cloud.y + offsetY,

      // 飛ぶ方向
      vx: Math.cos(randomAngle),
      vy: Math.sin(randomAngle),

      // アニメーション
      elapsed: 0,
      duration: 0.8,

      size: 100,
      currentSize: 0,
      opacity: 1,
    });
  }
}

//===========================================
// 雲タップエフェクトを動かす係
//===========================================
function updateCloudEffects(dayState, deltaTime) {

  const effects = dayState.cloudEffects;

  for (const effect of effects) {

    // 経過時間
    effect.elapsed += deltaTime;

    // 進行度（0～1）
    const progress = Math.min(
      effect.elapsed / effect.duration,
      1
    );

    //--------------------------
    // 外側へ移動
    //--------------------------

    const moveDistance = 90 * deltaTime;

    effect.x += effect.vx * moveDistance;
    effect.y += effect.vy * moveDistance;

    //--------------------------
    // 拡大
    //--------------------------

    // 最初の0.12秒で目標サイズまで拡大
    const scaleProgress = Math.min(
      effect.elapsed / 0.12,
      1
    );

    effect.currentSize = effect.size * scaleProgress;

    //--------------------------
    // フェードアウト
    //--------------------------

    effect.opacity = 1 - progress;
  }

  // 寿命が終わったエフェクトを削除
  dayState.cloudEffects =
    effects.filter(
      (effect) => effect.elapsed < effect.duration
    );
}

//===========================================
// 雲タップエフェクトを描く係
//===========================================
function drawCloudEffects(ctx, dayState, homeImages) {

  const effectImage = homeImages.cloudEffect.image;

  for (const effect of dayState.cloudEffects) {

    const size = effect.currentSize;

    ctx.save();
    ctx.globalAlpha = effect.opacity;
    ctx.drawImage(
      effectImage,
      effect.x - size / 2,
      effect.y - size / 2,
      size,
      size
    );
    ctx.restore();
  }
}


//===========================================
// 雲もくっ係
//===========================================
function updateCloudPop(dayState, deltaTime) {

  for (const cloud of dayState.clouds) {
    if (!cloud.isPopping) continue;

    // 通常ポップ以外はまだ処理しない
    if (cloud.popType === "split") continue;
    if (cloud.popType === "growth") continue;


    cloud.popTime += deltaTime;

    const time = cloud.popTime;

    // 最初の0.1秒で122%まで拡大
    if (time < 0.2) {
      const progress = time / 0.2;
      cloud.popScale = 1 + 0.22 * progress;
    }

    // その後0.28秒で100%に戻る
    else if (time < 0.48) {
      const progress = (time - 0.2) / 0.28;
      cloud.popScale = 1.22 - 0.22 * progress;
    }

    // アニメーション終了
    else {
      cloud.popScale = 1;
      cloud.isPopping = false;
      cloud.popTime = 0;
      cloud.popType = null;
    }
  }
}

//===========================================
// 雨イベント開始係
//===========================================
function startRainEvent(dayState) {

  dayState.rainEventActive = true;

  dayState.cloudyOpacity = 0;
  dayState.cloudyFadeTime = 0;

  dayState.rainAmount = 0;
  dayState.rainPhase = "none";
  dayState.raindrops = [];
}

//===========================================
// 曇り背景をフェードさせる係
//===========================================
function updateCloudyBackground(dayState, deltaTime) {

  if (!dayState.rainEventActive) return;
  if (dayState.rainPhase !== "none") return;
  if (dayState.cloudyOpacity >= 1) return;

  // フェード時間を加算
  dayState.cloudyFadeTime += deltaTime;

  const duration = 1;   //1秒
  const progress = Math.min(
    dayState.cloudyFadeTime / duration,
    1
  );

  dayState.cloudyOpacity = progress;

  // フェード完了
  if (progress >= 1) {
    dayState.cloudyOpacity = 1;
    dayState.clouds = [];    // 雲をこっそり全削除！
    dayState.rainPhase = "increase";
  }
}

//===========================================
// 雨粒を作る係
//===========================================
function createRain(dayState) {

  // 80%でrain01、20%でrain02
  const imageType = Math.random() < 0.8
    ? "rain01"
    : "rain02";

  const isRain01 = imageType === "rain01";

  dayState.raindrops.push({

    // 画像の種類
    imageType,

    // 初期位置
    x: Math.random() * 1920,
    y: -100 - Math.random() * 200,

    // 落下速度
    speed: isRain01
      ? 700 + Math.random() * 300
      : 450 + Math.random() * 250,

    // 大きさ
    scale: 0.8 + Math.random() * 0.5,

    opacity: 1,
    isFadingOut: false,
  });
}

//===========================================
// 雨の量を調整する係
//===========================================
function updateRainAmount(dayState, deltaTime) {

  // 雨の最大量
  const maxAmount = 100;

  // 増加・減少速度
  const changeSpeed = 25;
  console.log(dayState.rainAmount, dayState.rainPhase);

  if (dayState.rainPhase === "increase") {

    dayState.rainAmount += changeSpeed * deltaTime;

    if (dayState.rainAmount >= maxAmount) {
      dayState.rainAmount = maxAmount;
      dayState.rainPhase = "decrease";
    }
  }

  else if (dayState.rainPhase === "decrease") {

    dayState.rainAmount -= changeSpeed * deltaTime;

    if (dayState.rainAmount <= 0) {
      dayState.rainAmount = 0;
    }
  }
}

//===========================================
// 雨を降らせる係
//===========================================
function updateRain(dayState, deltaTime) {
  const raindrops = dayState.raindrops;
  const targetCount = Math.floor(dayState.rainAmount);

  // 目標数より少ない場合は生成
  while (raindrops.length < targetCount) {
    createRain(dayState);
  }

  // 目標数より多い場合は、余分な雨粒をフェードアウト
  const excessCount = raindrops.length - targetCount;

  let fadingCount = raindrops.filter(
    rain => rain.isFadingOut
  ).length;

  if (excessCount > fadingCount) {

    let newFadeCount = excessCount - fadingCount;

    for (const rain of raindrops) {

      if (rain.isFadingOut) continue;

      rain.isFadingOut = true;

      if (--newFadeCount === 0) break;
    }
  }


  // 雨粒を落下させる
  for (const rain of raindrops) {

    rain.y += rain.speed * deltaTime;

    // フェードアウト
    if (rain.isFadingOut) {
      rain.opacity -= deltaTime / 0.5;
    }

    // 画面下に出たら上から再登場
    if (!rain.isFadingOut && rain.y > 1540) {
      rain.y = -100 - Math.random() * 200;
      rain.x = Math.random() * 1920;
    }
  }

  // 完全に透明になった雨粒を削除
  dayState.raindrops = raindrops.filter(
    rain => rain.opacity > 0
  );

  // 雨量が0になり、雨粒もすべて消えたらEndへ
  if (
    dayState.rainAmount <= 0 &&
    dayState.raindrops.length === 0
  ) {
    dayState.rainPhase = "rainEnd";
  }
}


//===========================================
// 虹をかける係
//===========================================
function startRainbow(dayState) {
  dayState.rainPhase = "rainbow";
  dayState.rainbowOpacity = 0;
  dayState.rainbowTime = 0;
}

//===========================================
// 虹を描画する係
//===========================================
function drawRainbow(ctx, dayState) {

  if (dayState.rainbowOpacity <= 0) return;

  const colors = [
    "#FF5555", // 赤
    "#FFAA44", // オレンジ
    "#FFFF66", // 黄色
    "#66DD88", // 緑
    "#55BBFF", // 青
    "#AA77FF", // 紫
  ];

  const centerX = 960;
  const centerY = 1650;

  const lineWidth = 48;
  const radiusStart = 1120;
  const radiusGap = 48;

  ctx.save();
  ctx.globalAlpha = dayState.rainbowOpacity * 0.6;
  ctx.lineWidth = lineWidth;
  ctx.lineCap = "butt";

  colors.forEach((color, i) => {

    const radius = radiusStart - i * radiusGap;

    // ぼかし部分
    ctx.beginPath();
    ctx.strokeStyle = color;
    ctx.lineWidth = lineWidth + 40;
    ctx.globalAlpha = dayState.rainbowOpacity * 0.12;

    ctx.arc(
      centerX,
      centerY,
      radius,
      Math.PI * 1.25,
      Math.PI * 1.75
    );

    ctx.stroke();

    //ぼかし2
    ctx.beginPath();
    ctx.strokeStyle = color;
    ctx.lineWidth = lineWidth + 20;
    ctx.globalAlpha = dayState.rainbowOpacity * 0.2;

    ctx.arc(
      centerX,
      centerY,
      radius,
      Math.PI * 1.25,
      Math.PI * 1.75
    );

    ctx.stroke();

    //本体
    ctx.beginPath();
    ctx.strokeStyle = color;
    ctx.lineWidth = lineWidth;
    ctx.globalAlpha = dayState.rainbowOpacity * 0.6;

    ctx.arc(
      centerX,
      centerY,
      radius,
      Math.PI * 1.25,
      Math.PI * 1.75
    );

    ctx.stroke();
  });

  ctx.restore();
}


//===========================================
// 虹のキラキラを作る係
//===========================================
function createRainbowSparkles(dayState) {

  const positions = [
    { x: 450, y: 650 },
    { x: 650, y: 400 },
    { x: 850, y: 550 },
    { x: 1050, y: 350 },
    { x: 1250, y: 550 },
    { x: 1450, y: 650 },
  ];

  dayState.rainbowSparkles = positions.map((pos) => ({

    x: pos.x,
    y: pos.y,

    // 表示タイミングをずらす
    delay: Math.random() * 2,

    // アニメーション時間
    duration: 1.5,

    elapsed: 0,

    scale: 0,
  }));
}

//===========================================
// 虹のキラキラを動かす係
//===========================================
function updateRainbowSparkles(dayState, deltaTime) {

  for (const sparkle of dayState.rainbowSparkles) {

    // 表示開始まで待機
    if (sparkle.delay > 0) {
      sparkle.delay -= deltaTime;
      continue;
    }

    // 経過時間
    sparkle.elapsed += deltaTime;

    const progress = Math.min(
      sparkle.elapsed / sparkle.duration,
      1
    );

    // 0 → 100% → 0
    sparkle.scale = Math.sin(progress * Math.PI);
  }

  // アニメーション終了したものを削除
  dayState.rainbowSparkles =
    dayState.rainbowSparkles.filter(
      (sparkle) => sparkle.elapsed < sparkle.duration
    );
}

//===========================================
// 虹のキラキラを描く係
//===========================================
function drawRainbowSparkles(ctx, dayState, homeImages) {

  const image = homeImages.tEffect01.image;

  for (const sparkle of dayState.rainbowSparkles) {

    const size = 100 * sparkle.scale;

    if (size <= 0) continue;

    ctx.drawImage(
      image,
      sparkle.x - size / 2,
      sparkle.y - size / 2,
      size,
      size
    );
  }
}


//===========================================
// 雨イベント終了係
//===========================================
function endRainEvent(dayState) {
  dayState.rainEventActive = false;

  // 雨関連の状態を初期化
  dayState.rainAmount = 0;
  dayState.raindrops = [];

  // 曇り背景を消す
  dayState.cloudyOpacity = 0;
  dayState.cloudyFadeTime = 0;

  // フェーズを初期状態に戻す
  dayState.rainPhase = "none";

  // 初期の雲を再配置
  dayState.clouds = [];
  createInitialClouds(dayState);
}


//===========================================
// 雨イベント進行係
//===========================================
function updateRainEvent(dayState, deltaTime, soundManager) {

  switch (dayState.rainPhase) {

    //---曇り空---
    case "none":

      updateCloudyBackground(dayState, deltaTime);

      if (dayState.rainPhase === "increase") {
        soundManager.play("rain");
      }

      break;

    //---雨量増加・減少---
    case "increase":
    case "decrease":

      updateRainAmount(dayState, deltaTime);
      updateRain(dayState, deltaTime);

      break;

    case "rainEnd":

      dayState.cloudyOpacity -= deltaTime / 1;

      if (dayState.cloudyOpacity <= 0) {
        dayState.cloudyOpacity = 0;
        dayState.rainbowTime = 0;
        dayState.rainPhase = "rainbow";
        createRainbowSparkles(dayState);
        soundManager.play("rainbow");
      }
      break;


    //---虹---
    case "rainbow":

      dayState.rainbowTime += deltaTime;

      const fadeTime = 0.7;
      const displayTime = 3;

      updateRainbowSparkles(dayState, deltaTime);

      //フェードイン
      if (dayState.rainbowTime < fadeTime) {

        dayState.rainbowOpacity =
          dayState.rainbowTime / fadeTime;
      }

      // 表示キープ
      else if (
        dayState.rainbowTime < fadeTime + displayTime
      ) {
        dayState.rainbowOpacity = 1;
      }

      // フェードアウト
      else {

        dayState.rainbowOpacity =
          1 - (
            (dayState.rainbowTime - fadeTime - displayTime)
            / fadeTime
          );

        if (dayState.rainbowOpacity <= 0) {
          dayState.rainbowOpacity = 0;
          dayState.rainPhase = "rainbowComplete";
        }
      }

      break;


    //---雨イベント終了---
    case "rainbowComplete":

      endRainEvent(dayState);
      break;
  }
}

//===========================================
// 太陽タップアニメーション開始係
//===========================================
function startSunAnimation(dayState) {

  const sun = dayState.sun;

  // アニメーション中は再タップを受け付けない
  if (sun.isAnimating) return;

  sun.isAnimating = true;
  sun.animationTime = 0;
  sun.animationFrame = 0;
}

//===========================================
// 流れ星を作る係
//===========================================
function createShootingStar(nightState) {
  const startX = Math.random() * 1920;
  const endX = Math.random() * 1920;

  nightState.shootingStars.push({
    // 始点
    startX,
    startY: 0,

    // 終点
    endX,
    endY: 1000,

    // 現在位置
    x: startX,
    y: 0,

    // アニメーション時間
    elapsed: 0,
    duration: 2,

    // 回転
    rotation: 0,
    rotationSpeed: (Math.random() < 0.5 ? -1 : 1) * (Math.PI * 0.3),

    // 大きさ
    size: 50,

    // 透明度
    opacity: 0,
  });
}


//----------------入力------------------------

//===========================================
// 雲のタップ判定係
//===========================================
function hitTestClouds(dayState, x, y) {

  const clouds = dayState.clouds;

  // 手前に描画されている雲から判定
  for (let i = clouds.length - 1; i >= 0; i--) {

    const cloud = clouds[i];

    const width = 500 * cloud.scale;
    const height = 300 * cloud.scale;

    // 雲の左端・右端・上端・下端
    const left = cloud.x - width / 2;
    const right = cloud.x + width / 2;
    const top = cloud.y - height / 2;
    const bottom = cloud.y + height / 2;

    // タップ位置が雲の範囲内？
    if (
      x >= left &&
      x <= right &&
      y >= top &&
      y <= bottom
    ) {
      return cloud;
    }
  }

  // どの雲にも当たらなかった
  return null;
}

//===========================================
// 雲タップ分岐係
//===========================================
function handleCloudTap(dayState, cloud, soundManager) {
  if (cloud.isPopping) return;

  soundManager.play("cloud");

  // 共通エフェクトを発生
  createCloudEffects(dayState, cloud);

  // 3パターンの抽選
  const random = Math.random();

  if (random < 0.1) {
    cloud.popType = "normal";    // 通常ポップ
    // ポップ演出開始
    cloud.isPopping = true;
    cloud.popTime = 0;
    cloud.popScale = 1;
  }
  else if (random < 0.92) {
    cloud.popType = "split";    // 分裂
    startCloudSplit(dayState, cloud);
    return;
  }
  else {
    if (cloud.weight === 2) {    //既に大きい場合は通常ポップ
      cloud.popType = "normal";
      cloud.isPopping = true;
      cloud.popTime = 0;
      cloud.popScale = 1;
      return;
    }
    startCloudGrowth(cloud);    // 巨大化
    return;
  }
}


//===========================================
// 太陽のタップ判定係
//===========================================
function hitTestSun(dayState, x, y) {
  const sun = dayState.sun;

  const left = sun.x - sun.size / 2;
  const right = sun.x + sun.size / 2;
  const top = sun.y - sun.size / 2;
  const bottom = sun.y + sun.size / 2;

  if (
    x >= left &&
    x <= right &&
    y >= top &&
    y <= bottom
  ) {
    return sun;
  }
  return null;
}


//===========================================
// 昼の空タップ処理係
//===========================================
function handleDayTap(dayState, x, y, soundManager) {

  const cloud = hitTestClouds(dayState, x, y);
  const sun = hitTestSun(dayState, x, y);

  if (cloud) {
    handleCloudTap(dayState, cloud, soundManager);
    return;
  }
  else if (sun) {
    changeSunExpression(dayState);
    startSunAnimation(dayState);
    soundManager.play("sun");
    return;
  }
}


//===========================================
// 夜の空タップ処理係
//===========================================
function handleNightTap(nightState, x, y, soundManager) {

  //===========================================
  // ① 月のタップ判定
  //===========================================

  const moon = nightState.moon;
  const moonDx = x - moon.x;
  const moonDy = y - moon.y;
  const moonDistance = Math.sqrt(moonDx * moonDx + moonDy * moonDy);

  if (moonDistance <= moon.size / 2) {

    //-----------------------------------------
    // 満ち欠けイベント中
    //-----------------------------------------
    if (moon.isPhaseEventActive) {
      // 最後のフレームまで進んでいたらイベント終了
      if (moon.phaseFrame >= 4) {
        moon.isPhaseEventActive = false;
        soundManager.play("moon01");
        moon.phaseFrame = 0;
      }

      // 次の満ち欠けフレームへ
      else {
        moon.phaseFrame++;
        soundManager.play(`moonPhase0${moon.phaseFrame + 1}`);
      }
    }

    //-----------------------------------------
    // 通常時
    //-----------------------------------------
    else {
      // 25%の確率で満ち欠けイベント開始
      if (Math.random() < 0.20) {
        moon.isPhaseEventActive = true;
        moon.phaseFrame = 0;
        soundManager.play("moonPhase01");
      }

      // それ以外は表情変更
      else {
        const expressionFrames = [0, 1, 2, 3, 4];

        // 現在の表情を候補から除外
        const candidates = expressionFrames.filter(
          (frame) => frame !== moon.expressionFrame
        );

        // 違う表情をランダムに選ぶ
        const randomIndex = Math.floor(
          Math.random() * candidates.length
        );

        moon.previousExpressionFrame = moon.expressionFrame;
        moon.expressionFrame = candidates[randomIndex];

        // ディゾルブ開始
        moon.expressionOpacity = 0;
        moon.isExpressionChanging = true;

        // 表情変化音（3種類からランダム）
        const soundNumber = Math.floor(Math.random() * 3) + 1;
        soundManager.play(`moon0${soundNumber}`);
      }
    }

    return;
  }


  //===========================================
  // ② 星のタップ判定
  //===========================================
  const stars = nightState.stars;

  for (const star of stars) {
    // 星の見た目の大きさに合わせて判定
    const hitSize = star.size * star.currentScale;
    const dx = x - star.x;
    const dy = y - star.y;

    // 円形のタップ判定
    const distance = Math.sqrt(dx * dx + dy * dy);

    if (distance <= hitSize / 2) {

      // 星タップ音
      const soundNumber = Math.floor(Math.random() * 3) + 1;
      soundManager.play(`star0${soundNumber}`);

      star.isRotating = true;
      const direction = Math.random() < 0.5 ? -1 : 1;

      // 初速：1秒に約2回転
      star.rotationSpeed = direction * Math.PI * 2 * 2;


      // 10%の確率で流れ星を発生
      if (Math.random() < 0.25) {
        createShootingStar(nightState);
        soundManager.play("shootingStar");
      }

      return;
    }
  }
}


//===========================================
// 空イベント入力振り分け係
//===========================================
export function handleSkyTap(skyState, x, y, soundManager) {
  // 空イベント中でなければ受け付けない
  if (!skyState.eventActive) return false;


  // 昼モード
  if (skyState.mode === "day") {
    handleDayTap(skyState.day, x, y, soundManager);
    return;
  }

  // 夜モード
  if (skyState.mode === "night") {
    handleNightTap(skyState.night, x, y, soundManager);
    return;
  }

  return false;
}



//-----------アップデート君たち--------------

//===========================================
// 太陽を動かす係
//===========================================
function updateSun(dayState, deltaTime) {
  const sun = dayState.sun;

  //通常時
  sun.rotation += 0.05 * deltaTime;

  //アニメーション時
  if (!sun.isAnimating) return;

  sun.animationTime += deltaTime;

  // 1フレームの表示時間
  const frameDuration = 0.1;

  // 太陽本体：4フレーム
  sun.animationFrame = Math.min(
    Math.floor(sun.animationTime / frameDuration),
    3
  );

  // アニメーション終了
  if (sun.animationTime >= frameDuration * 4) {

    sun.isAnimating = false;
    sun.animationTime = 0;
    sun.animationFrame = 0;
  }
}

//===========================================
// 太陽の表情を変える係
//===========================================
function changeSunExpression(dayState) {
  const sun = dayState.sun;

  if (sun.expressionFrame >= 2) {
    sun.expressionFrame = 0;
  }
  else {
    sun.expressionFrame++;

  }
}

//===========================================
// 雲の合計ポイントを数える係
//===========================================
function getCloudTotalWeight(dayState) {

  let totalWeight = 0;

  for (const cloud of dayState.clouds) {
    totalWeight += cloud.weight;
  }

  return totalWeight;
}

//===========================================
// 雨イベント開始を判定する係
//===========================================
function checkRainEvent(dayState) {

  // すでに雨イベント中なら何もしない
  if (dayState.rainEventActive) return;

  // 雲の合計ポイント
  const totalWeight = getCloudTotalWeight(dayState);

  if (totalWeight >= 20) {
    startRainEvent(dayState);
  }
}

//===========================================
// 雲を動かす係
//===========================================
function updateClouds(dayState, deltaTime) {

  const clouds = dayState.clouds;

  for (const cloud of clouds) {

    cloud.x -= cloud.speed * deltaTime;

    // 画面外へ出たら右側へ戻す
    if (cloud.x < -cloud.scale * 500 / 2) {
      cloud.x = 1920 + cloud.scale * 500 / 2;
    }
  }
}


//===========================================
// 星を動かす係
//===========================================
function updateStars(nightState, deltaTime) {
  const stars = nightState.stars;

  for (const star of stars) {
    //--------------------------
    // ぷくっとアニメーション
    //--------------------------
    star.animationTime += deltaTime * star.animationSpeed;
    // ぷくっとする周期（秒）
    const cycle = 3;
    const progress = (star.animationTime % cycle) / cycle;

    const puff = Math.sin(progress * Math.PI * 2);
    star.currentScale = 1 + Math.max(0, puff) * 0.25;

    //----------------------
    // 回転アニメーション
    //----------------------
    if (star.isRotating) {
      star.rotation += star.rotationSpeed * deltaTime;

      // 徐々に減速
      star.rotationSpeed *= Math.exp(-2.2 * deltaTime);

      // 十分に遅くなったら停止
      if (Math.abs(star.rotationSpeed) < 0.04) {
        star.rotationSpeed = 0;
        star.isRotating = false;
      }
    }
  }
}

//===========================================
// 流れ星を動かす係
//===========================================
function updateShootingStars(nightState, deltaTime) {
  const shootingStars = nightState.shootingStars;

  for (const star of shootingStars) {
    // 経過時間を進める
    star.elapsed += deltaTime;

    // 進み具合（0〜1）
    const progress = Math.min(
      star.elapsed / star.duration,
      1
    );

    // 始点から終点へ移動
    star.x = star.startX + (star.endX - star.startX) * progress;
    star.y = star.startY + (star.endY - star.startY) * progress;

    // 回転
    star.rotation += star.rotationSpeed * deltaTime;

    //-------------------------
    // フェードイン
    //-------------------------
    const fadeIn = Math.min(progress / 0.2, 1);

    //-------------------------
    // フェードアウト
    //-------------------------
    const fadeOut = Math.min(
      (1 - progress) / 0.25,
      1
    );

    // 透明度を決定
    star.opacity = Math.min(fadeIn, fadeOut);
  }

  // 移動が終わった流れ星を削除
  nightState.shootingStars =
    shootingStars.filter(
      (star) => star.elapsed < star.duration
    );
}

//===========================================
// 月を動かす係
//===========================================
function updateMoon(nightState, deltaTime) {
  const moon = nightState.moon;

  // アニメーション時間を進める
  moon.animationTime += deltaTime;

  // 上下にゆっくり揺れる（周期：約6秒）
  moon.swayY = Math.sin(moon.animationTime * (Math.PI * 2 / 6)) * 8;

  // ゆっくり傾く（周期：約8秒）
  // 0.025ラジアン ≒ 約1.4度
  moon.swayRotation = Math.sin(moon.animationTime * (Math.PI * 2 / 8)) * 0.050;

  // 表情ディゾルブ
  if (moon.isExpressionChanging) {

    const dissolveSpeed = 2.5;

    moon.expressionOpacity += deltaTime * dissolveSpeed;

    if (moon.expressionOpacity >= 1) {
      moon.expressionOpacity = 1;
      moon.isExpressionChanging = false;
    }
  }

}

//===========================================
// 空を更新する係
//===========================================
export function updateSky(skyState, now, deltaTime, soundManager) {
  // 昼の空
  updateSun(skyState.day, deltaTime);
  updateClouds(skyState.day, deltaTime);
  updateCloudEffects(skyState.day, deltaTime);
  updateCloudPop(skyState.day, deltaTime);
  updateCloudSplit(skyState.day, deltaTime);
  updateCloudGrowth(skyState.day, deltaTime);
  updateRainEvent(skyState.day, deltaTime, soundManager);

  // 夜の空
  updateStars(skyState.night, deltaTime);
  updateShootingStars(skyState.night, deltaTime);
  updateMoon(skyState.night, deltaTime);
}


//===========================================
// 空を描く係
//===========================================
export function drawSky(ctx, skyState, homeImages) {
  ctx.clearRect(0, 0, 1920, 1440);

  // 昼夜に応じた背景画像を選択
  const skyImage =
    skyState.mode === "day"
      ? homeImages.skyDay.image
      : homeImages.skyNight.image;

  ctx.drawImage(
    skyImage,
    0,
    0,
    1920,
    1440
  );


  //===========================================
  // 昼モードの描画
  //===========================================
  if (skyState.mode === "day") {

    const day = skyState.day;

    //--------------------------
    // 太陽を描画
    //--------------------------
    const sun = day.sun;

    const sunImage = homeImages.sun01.image;
    const expressionImage = homeImages.sun02.image;

    ctx.save();
    ctx.translate(sun.x, sun.y);
    ctx.rotate(sun.rotation);
    ctx.drawImage(
      sunImage,
      sun.animationFrame * 540,
      0,
      540, 540,
      -sun.size / 2,
      -sun.size / 2,
      sun.size,
      sun.size
    );
    ctx.restore();

    //--------------------------
    // 太陽の表情を重ねる
    //--------------------------
    const expressionSize = sun.size * (200 / 540);

    ctx.drawImage(
      expressionImage,
      sun.expressionFrame * 200,
      0,
      200,
      200,
      sun.x - expressionSize / 2,
      sun.y - expressionSize / 2,
      expressionSize,
      expressionSize
    );

    //--------------------------
    // 雲を描画
    //--------------------------
    const cloudImage = homeImages.cloud01.image;

    for (const cloud of day.clouds) {
      const popScale = cloud.popScale ?? 1;

      const width = 500 * cloud.scale * popScale;
      const height = 300 * cloud.scale * popScale;

      ctx.drawImage(
        cloudImage,
        cloud.x - width / 2,
        cloud.y - height / 2,
        width,
        height
      );

    }
    drawCloudEffects(ctx, skyState.day, homeImages);


    //--------------------------
    // 曇り背景を前面に描画
    //--------------------------
    if (day.cloudyOpacity > 0) {
      ctx.save();
      ctx.globalAlpha = day.cloudyOpacity;
      ctx.drawImage(
        homeImages.skyCloudy.image,
        0,
        0,
        1920,
        1440
      );
      ctx.restore();
    }

    //--------------------------
    // 雨粒を描画
    //--------------------------
    for (const rain of day.raindrops) {

      const image = rain.imageType === "rain01"
        ? homeImages.rain01.image
        : homeImages.rain02.image;

      const width = image.width * rain.scale;
      const height = image.height * rain.scale;

      ctx.save();
      ctx.globalAlpha = rain.opacity;
      ctx.drawImage(
        image,
        rain.x,
        rain.y,
        width,
        height
      );
      ctx.restore();
    }

    //--------------------------
    // 虹を描画
    //--------------------------
    drawRainbow(ctx, day);

    // 虹のキラキラを描画
    drawRainbowSparkles(ctx, day, homeImages);
  }

  //===========================================
  // 夜モードの描画
  //===========================================
  if (skyState.mode === "night") {
    const night = skyState.night;


    //-----星描画-----
    const starImage = homeImages.star01.image;
    const starGlowImage = homeImages.starGlow.image;

    for (const star of night.stars) {
      const drawSize = star.size * star.currentScale;
      const glowSize = 200;

      ctx.save();

      ctx.translate(star.x, star.y);

      //光部分
      ctx.drawImage(
        starGlowImage,
        -glowSize / 2,
        -glowSize / 2,
        glowSize,
        glowSize
      );

      ctx.rotate(star.rotation);
      //★
      ctx.drawImage(
        starImage,
        -drawSize / 2,
        -drawSize / 2,
        drawSize,
        drawSize
      );
      ctx.restore();
    }

    //-----流れ星描画-----
    for (const star of night.shootingStars) {
      const drawSize = star.size;

      ctx.save();

      ctx.globalAlpha = star.opacity;
      ctx.translate(star.x, star.y);
      ctx.rotate(star.rotation);
      ctx.drawImage(
        starImage,
        -drawSize / 2,
        -drawSize / 2,
        drawSize,
        drawSize
      );

      ctx.restore();
    }


    //-----月描画-----
    const moon = night.moon;
    const moonImage = moon.isPhaseEventActive
      ? homeImages.moon02.image
      : homeImages.moon01.image;

    const frameWidth = 300;
    const frameHeight = 300;

    // 月の中心位置（上下の揺れを加える）
    const centerX = moon.x;
    const centerY = moon.y + moon.swayY;

    // 月の中心を軸に描画
    ctx.save();
    ctx.translate(centerX, centerY);
    ctx.rotate(moon.swayRotation);

    //================================
    // 通常表情：ディゾルブ描画
    //================================
    if (
      moon.isExpressionChanging &&
      !moon.isPhaseEventActive
    ) {

      // 切り替え前の表情
      ctx.globalAlpha = 1;

      ctx.drawImage(
        moonImage,

        moon.previousExpressionFrame * frameWidth,
        0,
        frameWidth,
        frameHeight,

        -moon.size / 2,
        -moon.size / 2,
        moon.size,
        moon.size
      );

      // 新しい表情
      ctx.globalAlpha = moon.expressionOpacity;

      ctx.drawImage(
        moonImage,

        moon.expressionFrame * frameWidth,
        0,
        frameWidth,
        frameHeight,

        -moon.size / 2,
        -moon.size / 2,
        moon.size,
        moon.size
      );

    } else {

      //================================
      // 通常描画（月相イベント含む）
      //================================
      const frame = moon.isPhaseEventActive
        ? moon.phaseFrame
        : moon.expressionFrame;

      ctx.globalAlpha = 1;

      ctx.drawImage(
        moonImage,

        frame * frameWidth,
        0,
        frameWidth,
        frameHeight,

        -moon.size / 2,
        -moon.size / 2,
        moon.size,
        moon.size
      );
    }

    ctx.restore();
  }
}