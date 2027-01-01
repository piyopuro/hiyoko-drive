import {
  npcMaster,
  NPCState,
  NPCDirection,
  NPCAction,
  NPCBehaviorType,
  NPCFleeConfig,
  NPCEatConfig,
  NPCDragConfig,
  NPCWalkArea,
  NPCRecoverConfig,
} from "../constants/npcMaster";
import {
  getRandomNumber,
  clamp,
} from "../utils/math";
import {
  MapGrid,
  terrainMaster,
  getTerrainAt,
  findNearestWalkableCell,
  getNearestPointInCell,
  findWalkablePath,
} from "../constants/mapGrid";
import {
  drawShadow,
  worldToScreen,
} from "../utils/draw";
import { State } from "../constants/vehicleMaster";
import {
  tryStartNPCBoarding,
  updateNPCBoarding,
  updateNPCRidingBus,
  updateNPCExitingBus,
} from "../vehicle/busAction";

//======================================
//ひよこを作る係
//======================================
export function createNPC(type, startX, startY) {
  const master = npcMaster[type];

  if (!master) {
    return null;
  }

  const x = startX ??
    getRandomNumber(
      NPCWalkArea.LEFT,
      NPCWalkArea.RIGHT
    );
  const y = startY ??
    getRandomNumber(
      NPCWalkArea.TOP,
      NPCWalkArea.BOTTOM
    );

  return {
    id: crypto.randomUUID(),

    type,
    position: { x, y, },
    target: { x, y, },

    path: [],
    pathIndex: 0,
    recoverTarget: null,

    direction: NPCDirection.FRONT,
    state: NPCState.IDLE,

    behavior: {
      type: NPCBehaviorType.WANDER,
      vehicleId: null,
      foodId: null,

      isWaitingForArrival: false,
      rideCount: 0,
      rideTargetCount: 0,

      busSeatIndex: null,

      exitAt: 0,
      canBoardAfter: 0,
    },

    frame: 0,
    animationFrameIndex: 0,
    animationTimer: 0,

    action: {
      type: null,
      startTime: 0,
      duration: 0,
    },


    drag: {
      isDragging: false,
      offsetX: 0,
      offsetY: 0,

      liftOffsetY: 0,

      velocityX: 0,
      velocityY: 0,
      lastMoveTime: 0,
      wobbleStartTime: 0,
      releaseVelocityX: 0,
      releaseVelocityY: 0,

      releaseFallDuration: 0,
      releaseFallElapsed: 0,
    },

    waitUntil:
      performance.now() +
      getRandomNumber(
        master.waitTime.min,
        master.waitTime.max
      ),

  };
}


//======================================
//ひよこを摘まむ係
//======================================
export function startNPCDrag(npc, worldX, worldY, now, soundManager) {

  const master = npcMaster[npc.type];

  npc.drag.isDragging = true;
  npc.drag.offsetX = 0;
  npc.drag.offsetY =
    master.drawHeight +
    NPCDragConfig.LIFT_OFFSET_Y;

  npc.drag.liftOffsetY =
    NPCDragConfig.LIFT_OFFSET_Y;

  npc.position.x =
    worldX + npc.drag.offsetX;

  npc.position.y =
    worldY + npc.drag.offsetY;

  npc.drag.velocityX = 0;
  npc.drag.velocityY = 0;
  npc.drag.lastMoveTime = now;
  npc.drag.wobbleStartTime = now;
  npc.drag.releaseVelocityX = 0;
  npc.drag.releaseVelocityY = 0;

  //摘まんでいる間は普段の行動を止める
  npc.state = NPCState.IDLE;
  npc.behavior.type = NPCBehaviorType.WANDER;
  npc.target.x = npc.position.x;
  npc.target.y = npc.position.y;
  npc.action.type = null;
  npc.frame = 0;

  soundManager.play("hiyokotsumami");  //ぴょい

}

export function updateNPCDrag(npc, worldX, worldY, now) {
  if (!npc.drag.isDragging) {
    return;
  }

  const previousTime = npc.drag.lastMoveTime;
  const elapsed = Math.max(now - previousTime, 1);

  const nextX = clamp(
    worldX + npc.drag.offsetX,
    NPCWalkArea.LEFT,
    NPCWalkArea.RIGHT
  );
  const nextY = clamp(
    worldY + npc.drag.offsetY,
    NPCWalkArea.TOP,
    NPCWalkArea.BOTTOM
  );

  const deltaX = nextX - npc.position.x;
  const deltaY = nextY - npc.position.y;

  npc.position.x = nextX;
  npc.position.y = nextY;

  const velocityScale = 1000 / elapsed;
  npc.drag.velocityX = clamp(
    deltaX * velocityScale,
    -NPCDragConfig.MAX_RELEASE_SPEED,
    NPCDragConfig.MAX_RELEASE_SPEED
  );
  npc.drag.velocityY = clamp(
    deltaY * velocityScale,
    -NPCDragConfig.MAX_RELEASE_SPEED,
    NPCDragConfig.MAX_RELEASE_SPEED
  );
  npc.drag.lastMoveTime = now;
}

export function endNPCDrag(npc) {
  if (!npc.drag.isDragging) {
    return;
  }

  npc.drag.isDragging = false;
  npc.drag.releaseVelocityX =
    npc.drag.velocityX *
    NPCDragConfig.RELEASE_VELOCITY_MULTIPLIER;
  npc.drag.releaseVelocityY =
    npc.drag.velocityY *
    NPCDragConfig.RELEASE_VELOCITY_MULTIPLIER;

  //初速から着地までの時間を計算するよ。  
  const initialSpeed = Math.hypot(
    npc.drag.releaseVelocityX,
    npc.drag.releaseVelocityY
  );

  if (initialSpeed > NPCDragConfig.RELEASE_STOP_SPEED) {
    const stopFrames =
      Math.log(
        NPCDragConfig.RELEASE_STOP_SPEED / initialSpeed
      ) /
      Math.log(NPCDragConfig.RELEASE_FRICTION);

    npc.drag.releaseFallDuration =
      stopFrames / 60;
  } else {
    npc.drag.releaseFallDuration = 0;
  }

  npc.drag.releaseFallElapsed = 0;
}


//============================================
//ひよこぽい係
//============================================
export function updateNPCDragRelease(npc, deltaTime) {
  const vx = npc.drag.releaseVelocityX;
  const vy = npc.drag.releaseVelocityY;

  npc.drag.releaseFallElapsed += deltaTime;

  const fallProgress = clamp(
    npc.drag.releaseFallElapsed /
    npc.drag.releaseFallDuration,
    0,
    1
  );

  npc.drag.liftOffsetY =
    NPCDragConfig.LIFT_OFFSET_Y * (1 - fallProgress);

  if (
    Math.hypot(vx, vy) <
    NPCDragConfig.RELEASE_STOP_SPEED
  ) {
    npc.drag.releaseVelocityX = 0;
    npc.drag.releaseVelocityY = 0;
    npc.drag.liftOffsetY = 0;

    npc.action = {

      type: "dragLanding",
      startTime: performance.now(),
      duration: NPCDragConfig.RELEASE_LANDING_DURATION,
    };
    return false;
  }

  const moveScale = deltaTime;

  npc.position.x = clamp(
    npc.position.x + vx * moveScale,
    NPCWalkArea.LEFT,
    NPCWalkArea.RIGHT
  );
  npc.position.y = clamp(
    npc.position.y + vy * moveScale,
    NPCWalkArea.TOP,
    NPCWalkArea.BOTTOM
  );

  npc.drag.releaseVelocityX *= NPCDragConfig.RELEASE_FRICTION;
  npc.drag.releaseVelocityY *= NPCDragConfig.RELEASE_FRICTION;

  return true;
}


//========================================================
//   ひよこぷらぷら係
//========================================================
export function getNPCDragTransform(npc, now) {

  //ひよこつままれ中
  if (npc.drag.isDragging) {
    const elapsed = now - npc.drag.wobbleStartTime;
    const wobble = Math.sin(
      elapsed * NPCDragConfig.WOBBLE_SPEED
    );

    return {
      offsetY: -npc.drag.liftOffsetY,
      rotation: wobble * NPCDragConfig.WOBBLE_ANGLE,
      scaleY: 1,
    };
  }

  //ひよこが投げられ中
  if (
    npc.drag.releaseFallDuration > 0 &&
    npc.drag.releaseFallElapsed <
    npc.drag.releaseFallDuration
  ) {
    return {
      offsetY: -npc.drag.liftOffsetY,
      rotation: 0,
      scaleY: 1,
    };
  }

  //ひよこ着地
  if (npc.action.type === "dragLanding") {
    const elapsed = now - npc.action.startTime;
    const progress = Math.min(
      elapsed / npc.action.duration,
      1
    );

    if (progress < 0.35) {
      const t = progress / 0.35;
      return {
        offsetY: 0,
        rotation: 0,
        scaleY: 1 + (0.55 - 1) * t,
      };
    }
    const t =
      (progress - 0.35) / (1 - 0.35);

    return {
      offsetY: 0,
      rotation: 0,
      scaleY: 0.55 + (1 - 0.55) * t,
    };
  }

  return {
    offsetY: 0,
    rotation: 0,
    scaleY: 1,
  };
}


//======================================
//ひよこがジャンプ中かチェックする係
//======================================
export function isNPCJumping(npc) {
  return npc.action.type === "jump";
}

//======================================
//ひよこジャンプ開始係
//======================================
export function startNPCJump(npc, now) {
  npc.action = {
    type: "jump",
    startTime: now,

    duration:
      NPCAction.JUMP_DURATION +
      NPCAction.LANDING_DURATION,
  };
  npc.frame = 0;    //ジャンプ中は立ち姿のコマにする
}


//========================================
//ジャンプ中にひよこを変形させる係
//=======================================~
export function getNPCJumpTransform(npc, now) {
  if (!isNPCJumping(npc)) {
    return {
      offsetY: 0,
      scaleY: 1,
    };
  }

  const elapsed =
    now - npc.action.startTime;

  //ジャンプ中
  if (elapsed < NPCAction.JUMP_DURATION) {
    const jumpProgress =
      elapsed / NPCAction.JUMP_DURATION;

    const offsetY =
      -Math.sin(jumpProgress * Math.PI) *
      NPCAction.JUMP_HEIGHT;

    let scaleY = 1;

    if (jumpProgress < 0.15) {
      //跳ぶ前に潰れる
      const t =
        jumpProgress / 0.15;

      scaleY =
        1 + (0.5 - 1) * t;

    } else if (jumpProgress < 0.35) {
      //潰れた状態から伸びる
      const t =
        (jumpProgress - 0.15) /
        (0.35 - 0.15);

      scaleY =
        0.5 + (1.18 - 0.5) * t;

    } else if (jumpProgress < 0.5) {
      //頂点で100％へ戻る
      const t =
        (jumpProgress - 0.35) /
        (0.5 - 0.35);

      scaleY =
        1.18 + (1 - 1.18) * t;
    }

    return {
      offsetY,
      scaleY,
    };
  }

  //着地後
  const landingElapsed =
    elapsed - NPCAction.JUMP_DURATION;

  const landingProgress =
    Math.min(
      landingElapsed /
      NPCAction.LANDING_DURATION,
      1
    );

  let scaleY;

  if (landingProgress < 0.35) {
    //地面に着いてから潰れる
    const t =
      landingProgress / 0.35;

    scaleY =
      1 + (0.5 - 1) * t;
  } else {
    //潰れたところから元へ戻る
    const t =
      (landingProgress - 0.35) /
      (1 - 0.35);

    scaleY =
      0.5 + (1 - 0.5) * t;
  }

  return {
    offsetY: 0,
    scaleY,
  };
}


//=======================================
//ひよこを1羽描く係
//=======================================
export function drawNPC(ctx, npc, now, image, camera) {
  const master = npcMaster[npc.type];
  if (!master) {
    return;
  }

  const isInsideBus =
    npc.behavior.type === NPCBehaviorType.RIDE_BUS ||
    npc.behavior.type === NPCBehaviorType.EXIT_BUS;

  const screenPosition = worldToScreen(
    npc.position.x,
    npc.position.y,
    camera
  );


  if (!isInsideBus) {
    drawShadow(
      ctx,
      screenPosition.x,
      screenPosition.y,
      master.shadow.width,
      master.shadow.height
    );
  }

  if (!image) {
    return;
  }

  const row = master.directionRows[npc.direction];
  const sx = npc.frame * master.frameWidth;
  const sy = row * master.frameHeight;

  const jumpTransform = getNPCJumpTransform(npc, now);
  const dragTransform = getNPCDragTransform(npc, now);

  ctx.save();

  //NPCの足元へ移動
  ctx.translate(
    screenPosition.x,
    screenPosition.y +
    jumpTransform.offsetY +
    dragTransform.offsetY
  );

  //ドラッグ中は頭基準でぷらぷら
  if (npc.drag.isDragging) {
    ctx.translate(0, -master.drawHeight);
    ctx.rotate(dragTransform.rotation);
    ctx.translate(0, master.drawHeight);
  } else {
    ctx.rotate(dragTransform.rotation);
  }


  //足元を基準に縦方向へ変形
  ctx.scale(
    1,
    jumpTransform.scaleY *
    dragTransform.scaleY
  );

  ctx.drawImage(
    image,

    sx,
    sy,
    master.frameWidth,
    master.frameHeight,

    -master.drawWidth / 2,
    -master.drawHeight,

    master.drawWidth,
    master.drawHeight
  );

  ctx.restore();
}

//===================================
//全てのひよこたちを描く係
//===================================
export function drawNPCs(ctx, npcs, now, getImage, camera) {
  for (const npc of npcs) {
    const master = npcMaster[npc.type];
    if (!master) {
      continue;
    }

    const image = getImage(master.imageKey);

    drawNPC(ctx, npc, now, image, camera);
  }
}


//===================================
//ひよこの向きを決める係
//===================================
export function updateNPCDirection(npc, dx, dy) {
  if (Math.abs(dx) > Math.abs(dy)) {
    npc.direction =
      dx >= 0
        ? NPCDirection.RIGHT
        : NPCDirection.LEFT;
  } else {
    npc.direction =
      dy >= 0
        ? NPCDirection.FRONT
        : NPCDirection.BACK;
  }
}


//===================================
//ひよこの歩き方指導係
//===================================
export function updateNPCAnimation(npc, master, deltaTime) {
  npc.animationTimer += deltaTime * 1000;

  if (npc.animationTimer < master.animationInterval) {
    return;
  }

  npc.animationTimer -= master.animationInterval;

  const currentIndex =
    master.walkFrames.indexOf(npc.frame);

  npc.animationFrameIndex =
    (npc.animationFrameIndex + 1) %
    master.walkFrames.length;

  npc.frame =
    master.walkFrames[npc.animationFrameIndex];
}

//============================================
// ひよこが食べ物を探す係
//============================================

export function findNearbyFood(npc, foods) {

  let nearestFood = null;
  let nearestDistance = Infinity;

  for (const food of foods) {

    const dx = food.x - npc.position.x;
    const dy = food.y - npc.position.y;

    const distance = Math.hypot(dx, dy);

    // 誘引範囲外なら対象外
    if (distance > NPCEatConfig.FOOD_DETECTION_RADIUS) {
      continue;
    }

    // 一番近い食べ物を選ぶ
    if (distance < nearestDistance) {

      nearestDistance = distance;
      nearestFood = food;

    }
  }

  return nearestFood;
}

//============================================
// ひよこがごはんへ向かう係
//============================================

export function startNPCFoodApproach(npc, food) {

  npc.behavior.type = NPCBehaviorType.FOOD_APPROACH;
  npc.behavior.foodId = food.id;

  // 目的地を食べ物の位置に設定
  npc.target.x = food.x;
  npc.target.y = food.y;

  // 通常歩行の経路は使わない
  npc.path = [];
  npc.pathIndex = 0;

  npc.state = NPCState.WALK;

  npc.animationTimer = 0;
  npc.animationFrameIndex = 0;

  const master = npcMaster[npc.type];
  npc.frame = master.walkFrames[0];
}

//===================================
//ひよこの次の行き先を決める係
//===================================
export function chooseNextNPCTarget(npc) {
  const master = npcMaster[npc.type];

  const targetX = getRandomNumber(
    NPCWalkArea.LEFT,
    NPCWalkArea.RIGHT
  );
  const targetY = getRandomNumber(
    NPCWalkArea.TOP,
    NPCWalkArea.BOTTOM
  );

  const path = findWalkablePath(
    npc.position.x,
    npc.position.y,
    targetX,
    targetY
  );

  //歩ける経路が見つからなかった
  if (!path) {
    return;
  }

  npc.target.x = targetX;
  npc.target.y = targetY;

  npc.path = path;
  npc.pathIndex = 0;

  npc.state = NPCState.WALK;
  npc.animationTimer = 0;
  npc.animationFrameIndex = 0;
  npc.frame = master.walkFrames[0];
}


//===================================
//「ひよこ逃げて！」係
//===================================
export function tryStartNPCFlee(npc, now, vehicle) {
  if (!vehicle) {
    return;
  }

  //今回は走っている車だけ避ける
  if (vehicle.state !== State.MOVE) {
    return;
  }

  //すでに逃走中なら、今の逃げ先を維持
  if (
    npc.behavior.type === NPCBehaviorType.FLEE &&
    now < npc.behavior.until
  ) {
    return;
  }

  //ひよこの方向はどっちだ？
  let dx = npc.position.x - vehicle.position.x;
  let dy = npc.position.y - vehicle.position.y;
  let distance = Math.hypot(dx, dy);

  //まだ遠ければ逃げない
  if (
    distance >=
    NPCFleeConfig.AVOID_DISTANCE
  ) {
    return;
  }

  //完全に同じ位置だった場合の安全策
  if (distance === 0) {
    const angle = Math.random() * Math.PI * 2;

    dx = Math.cos(angle);
    dy = Math.sin(angle);
    distance = 1;
  }

  //バスと反対方向を求める
  const awayX = dx / distance;
  const awayY = dy / distance;

  npc.target.x = clamp(
    npc.position.x + awayX * NPCFleeConfig.FLEE_DISTANCE,

    NPCWalkArea.LEFT,
    NPCWalkArea.RIGHT
  );

  npc.target.y = clamp(
    npc.position.y + awayY * NPCFleeConfig.FLEE_DISTANCE,

    NPCWalkArea.TOP,
    NPCWalkArea.BOTTOM
  );

  npc.behavior.type = NPCBehaviorType.FLEE;
  npc.state = NPCState.WALK;

  npc.animationTimer = 0;
  npc.animationFrameIndex = 0;

  const master =
    npcMaster[npc.type];

  npc.frame =
    master.walkFrames[0];
}


//=================================
//　　　   ひよこたち監督
//=================================
export function updateNPCs(
  npcs, vehicles, foods, now, deltaTime, soundManager) {
  for (const npc of npcs) {
    const master = npcMaster[npc.type];

    if (!master) {
      continue;
    }

    //摘まんでいる間は通常のNPC処理を止める
    if (npc.drag.isDragging) {
      npc.frame = 0;
      continue;
    }

    //慣性移動が終わったら、着地のぽよんを再生
    if (npc.action.type === "dragLanding") {
      const elapsed = now - npc.action.startTime;

      if (elapsed >= npc.action.duration) {
        npc.action.type = null;
        npc.waitUntil = now + 120;
      } else {
        npc.frame = 0;
        continue;
      }
    }

    //摘まんで離した直後は少しだけ慣性で滑る
    if (
      npc.drag.releaseVelocityX !== 0 ||
      npc.drag.releaseVelocityY !== 0
    ) {
      updateNPCDragRelease(npc, deltaTime);
      npc.frame = 0;

      if (
        npc.drag.releaseVelocityX === 0 &&
        npc.drag.releaseVelocityY === 0
      ) {
        npc.waitUntil = now + 120;
      }

      continue;
    }


    //ジャンプ中
    if (isNPCJumping(npc)) {
      const elapsed =
        now - npc.action.startTime;

      if (elapsed >= npc.action.duration) {
        npc.action.type = null;

        //歩行中なら歩行アニメーションを再開
        if (npc.state === NPCState.WALK) {
          npc.animationTimer = 0;
          npc.animationFrameIndex = 0;
          npc.frame = master.walkFrames[0];
        } else {
          npc.frame = 0;
        }
      } else {
        //ジャンプ中はその場に止まる
        npc.frame = 0;
        continue;
      }
    }

    const vehicle = vehicles[0];

    // -----------行動別の処理--------------


    switch (npc.behavior.type) {

      //=================================
      // 通常
      //=================================
      case NPCBehaviorType.WANDER: {

        //歩けない場所にいたら復帰モードへ
        const terrain = getTerrainAt(npc.position.x, npc.position.y);

        if (terrain !== null && !terrainMaster[terrain]?.canHiyokoWalk) {
          const cell = findNearestWalkableCell(
            npc.position.x,
            npc.position.y
          );

          if (cell) {
            npc.recoverTarget = getNearestPointInCell(
              npc.position.x,
              npc.position.y,
              cell.x,
              cell.y
            );

            npc.behavior.type = NPCBehaviorType.RECOVER;
            npc.state = NPCState.WALK;
            npc.path = [];
            npc.pathIndex = 0;
            break;
          }
        }

        //走っている車が近くにいるか確認
        tryStartNPCFlee(npc, now, vehicle);

        //逃走が始まったらこのフレームの通常処理は終了
        if (npc.behavior.type !== NPCBehaviorType.WANDER) {
          break;
        }


        //バスを探す
        tryStartNPCBoarding(npc, vehicle, now);

        //バス乗車が始まったらこのフレームの通常処理は終了
        if (npc.behavior.type !== NPCBehaviorType.WANDER) {
          break;
        }

        // ごはんを探知する
        const nearbyFood = findNearbyFood(npc, foods);

        if (nearbyFood) {
          startNPCFoodApproach(npc, nearbyFood);
          break;
        }

        //待機中
        if (npc.state === NPCState.IDLE) {
          npc.frame = 0;

          if (now >= npc.waitUntil) {
            chooseNextNPCTarget(npc);
          }
          break;
        }


        //通常歩行
        const path = npc.path;

        //経路がない場合は待機
        if (!path || path.length === 0) {
          npc.state = NPCState.IDLE;
          npc.frame = 0;
          npc.waitUntil = now + 300;
          break;
        }

        //経路を歩き終わった
        if (npc.pathIndex >= path.length) {
          npc.state = NPCState.IDLE;
          npc.frame = 0;

          npc.waitUntil =
            now +
            getRandomNumber(
              master.waitTime.min,
              master.waitTime.max
            );

          break;
        }

        //今向かっているマス
        const currentNode = path[npc.pathIndex];
        const targetX = (currentNode.x + 0.5) * MapGrid.TILE_SIZE;
        const targetY = (currentNode.y + 0.5) * MapGrid.TILE_SIZE;

        const dx = targetX - npc.position.x;
        const dy = targetY - npc.position.y;

        const distance = Math.hypot(dx, dy);

        updateNPCDirection(npc, dx, dy);

        //現在のマスに到着
        if (distance < 2) {
          npc.position.x = targetX;
          npc.position.y = targetY;

          npc.pathIndex++;

          break;
        }

        const moveDistance = master.speed * deltaTime;
        if (moveDistance >= distance) {
          npc.position.x = targetX;
          npc.position.y = targetY;

          npc.pathIndex++;
        } else {
          npc.position.x += (dx / distance) * moveDistance;
          npc.position.y += (dy / distance) * moveDistance;
        }

        updateNPCAnimation(npc, master, deltaTime);

        break;
      }

      //=================================
      // 歩ける場所へ復帰
      //=================================
      case NPCBehaviorType.RECOVER: {
        const target = npc.recoverTarget;

        if (!target) {
          npc.behavior.type = NPCBehaviorType.WANDER;
          npc.state = NPCState.IDLE;
          npc.frame = 0;
          break;
        }

        //歩ける地形に入ったら復帰完了！
        const terrain = getTerrainAt(npc.position.x, npc.position.y);

        if (terrain !== null && terrainMaster[terrain]?.canHiyokoWalk) {
          npc.behavior.type = NPCBehaviorType.WANDER;
          npc.recoverTarget = null;
          npc.path = [];
          npc.pathIndex = 0;
          npc.state = NPCState.IDLE;
          npc.frame = 0;
          npc.waitUntil = now + 300;
          break;
        }

        const dx = target.x - npc.position.x;
        const dy = target.y - npc.position.y;
        const distance = Math.hypot(dx, dy);

        updateNPCDirection(npc, dx, dy);

        //目標地点に到達
        if (distance < 2) {
          npc.position.x = target.x;
          npc.position.y = target.y;

          //次のフレームで地形を再確認する
          break;
        }

        //復帰専用の高速移動
        const moveDistance = NPCRecoverConfig.SPEED * deltaTime;

        if (moveDistance >= distance) {
          npc.position.x = target.x;
          npc.position.y = target.y;
        } else {
          npc.position.x += (dx / distance) * moveDistance;
          npc.position.y += (dy / distance) * moveDistance;
        }

        updateNPCAnimation(npc, master, deltaTime);
        break;

      }

      //=================================
      // ごはんへ向かう
      //=================================
      case NPCBehaviorType.FOOD_APPROACH: {

        // 目的の食べ物を探す
        const food = foods.find(
          (item) => item.id === npc.behavior.foodId
        );

        // 食べ物がなくなっていたら通常行動へ
        if (!food) {
          npc.behavior.type = NPCBehaviorType.WANDER;
          npc.behavior.foodId = null;
          npc.state = NPCState.IDLE;
          npc.frame = 0;
          npc.waitUntil = now + 300;
          break;
        }

        // 車が近くに来たら逃げる
        tryStartNPCFlee(npc, now, vehicle);

        if (npc.behavior.type === NPCBehaviorType.FLEE) {
          break;
        }

        // 食べ物までの距離
        const dx = food.x - npc.position.x;
        const dy = food.y - npc.position.y;
        const distance = Math.hypot(dx, dy);

        updateNPCDirection(npc, dx, dy);

        // 可食範囲に到着
        if (distance <= food.eatingRadius) {
          npc.state = NPCState.IDLE;
          npc.frame = 0;
          break;
        }

        // ごはんへ向かって走る
        const moveDistance =
          master.speed *
          NPCEatConfig.FOOD_APPROACH_SPEED_MULTIPLIER *
          deltaTime;

        if (moveDistance >= distance) {
          npc.position.x = food.x;
          npc.position.y = food.y;
        } else {
          npc.position.x += (dx / distance) * moveDistance;
          npc.position.y += (dy / distance) * moveDistance;
        }

        updateNPCAnimation(npc, master, deltaTime);

        break;
      }


      //=================================
      // 逃走
      //=================================
      case NPCBehaviorType.FLEE: {
        const dx = npc.target.x - npc.position.x;
        const dy = npc.target.y - npc.position.y;
        const distance = Math.hypot(dx, dy);

        updateNPCDirection(npc, dx, dy);

        //逃走先に到着
        if (distance < 2) {
          npc.position.x = npc.target.x;
          npc.position.y = npc.target.y;

          // ごはんへ向かっている途中だった？
          if (npc.behavior.foodId) {

            const food = foods.find(
              (item) => item.id === npc.behavior.foodId
            );

            if (food) {
              npc.behavior.type = NPCBehaviorType.FOOD_APPROACH;
              npc.state = NPCState.WALK;

              npc.animationTimer = 0;
              npc.animationFrameIndex = 0;
              npc.frame = master.walkFrames[0];

              break;
            }
          }

          // 通常行動へ戻る
          npc.behavior.type = NPCBehaviorType.WANDER;
          npc.behavior.foodId = null;
          npc.state = NPCState.IDLE;
          npc.frame = 0;
           npc.waitUntil =
            now +
            getRandomNumber(
              300,
              700
            );

          break;
        }

        const moveDistance = master.speed * NPCFleeConfig.FLEE_SPEED_MULTIPLIER * deltaTime;
        if (moveDistance >= distance) {
          npc.position.x = npc.target.x;
          npc.position.y = npc.target.y;

          npc.behavior.type = NPCBehaviorType.WANDER;
          npc.state = NPCState.IDLE;
          npc.frame = 0;

          npc.waitUntil =
            now +
            getRandomNumber(
              300,
              700
            );

        } else {
          npc.position.x += (dx / distance) * moveDistance;
          npc.position.y += (dy / distance) * moveDistance;

          updateNPCAnimation(
            npc,
            master,
            deltaTime
          );
        }
        break;
      }

      //=================================
      // バスに乗るところ
      //=================================
      case NPCBehaviorType.BOARD_BUS: {


        //バスに乗ってたらbreak
        const boarded =
          updateNPCBoarding(
            npc,
            vehicle,
            now,
            soundManager,
            npcs
          );
        if (boarded) {
          break;
        }

        //バスのドアへ向かう
        const dx = npc.target.x - npc.position.x;
        const dy = npc.target.y - npc.position.y;
        const distance = Math.hypot(dx, dy);

        if (distance > 0) {
          updateNPCDirection(npc, dx, dy);

          const moveDistance = master.speed * deltaTime;

          if (moveDistance >= distance) {
            npc.position.x = npc.target.x;
            npc.position.y = npc.target.y;
          } else {
            npc.position.x += (dx / distance) * moveDistance;
            npc.position.y += (dy / distance) * moveDistance;
          }

          updateNPCAnimation(npc, master, deltaTime);
        }

        break;
      }

      //=================================
      // バスに乗っている
      //=================================
      case NPCBehaviorType.RIDE_BUS: {

        updateNPCRidingBus(npc, vehicle, now);
        break;

      }

      //=================================
      // バスから降りる
      //=================================
      case NPCBehaviorType.EXIT_BUS: {

        const exitedBus = updateNPCExitingBus(
          npc,
          vehicle,
          now,
          soundManager
        );

        if (exitedBus) {
          startNPCJump(npc, now);
        }
        break;
      }
    }
  }
}


