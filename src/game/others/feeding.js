//============================================
//　★ NPCひよこ　ごはんシステム ★
//============================================

//============================================
// 食べ物メニューの設定
//============================================

const FOOD_ITEMS = [
  {
    id: "onigiri",
    imageKey: "f_onigiri01",
  },
  {
    id: "cookie",
    imageKey: "f_cookie",
  },
  {
    id: "corn",
    imageKey: "f_corn",
  },
];

// 食べ物の表示サイズ
const FOOD_SIZE = 192;

// 食べ物の表示位置
const FOOD_POSITIONS = [
  { x: 850, y: 165 },
  { x: 1050, y: 165 },
  { x: 1250, y: 165 },
];


//メニュー情報
const FoodMenu = {

  TAB_WIDTH: 175,
  TAB_HEIGHT: 221,
  TAB_X: 55,
  TAB_OVERHANG: 140, // 閉じたときに画面内へ見せる高さ

  PANEL_WIDTH: 1903,
  PANEL_HEIGHT: 339,

  // パネル上端と付箋の重なり量
  TAB_PANEL_OVERLAP: 70,

  OPEN_DURATION: 300,

}


//============================================
//   メニュー
//============================================


// パネルの表示位置を取得
export function getFoodMenuPanelRect(menu) {
  const x = (1920 - FoodMenu.PANEL_WIDTH) / 2;
  const y = 1440 - FoodMenu.PANEL_HEIGHT * menu.progress + 30;

  return {
    x,
    y,
    width: FoodMenu.PANEL_WIDTH,
    height: FoodMenu.PANEL_HEIGHT,
  };
}

// 付箋の表示位置を取得
export function getFoodMenuTabRect(menu) {
  const closedY = 1440 - FoodMenu.TAB_OVERHANG;
  const openedY = 1440 - FoodMenu.PANEL_HEIGHT - FoodMenu.TAB_OVERHANG + 30;
  const y = closedY + (openedY - closedY) * menu.progress;

  return {
    x: FoodMenu.TAB_X,
    y,
    width: FoodMenu.TAB_WIDTH,
    height: FoodMenu.TAB_HEIGHT,
  };
}


// メニュー開閉係
export function toggleFoodMenu(now, menu) {
  menu.startTime = now;
  menu.startProgress = menu.progress;
  menu.targetProgress = menu.isOpen ? 0 : 1;
  menu.isOpen = !menu.isOpen;
}

// メニューアニメーション更新係
export function updateFoodMenu(now, menu) {
  if (menu.progress === menu.targetProgress) return;

  const elapsed = now - menu.startTime;
  const t = Math.min(elapsed / FoodMenu.OPEN_DURATION, 1);
  const easedT = 1 - Math.pow(1 - t, 3); // easeOutCubic

  menu.progress =
    menu.startProgress + (menu.targetProgress - menu.startProgress) * easedT;

  if (t === 1) {
    menu.progress = menu.targetProgress;
  }
}


// 付箋のタップ判定用
export function isTapFoodMenuTag(x, y, menu) {
  const rect = getFoodMenuTabRect(menu);
  return (
    x >= rect.x &&
    x <= rect.x + rect.width &&
    y >= rect.y &&
    y <= rect.y + rect.height
  );
}

//メニュー内ごはんを準備する係
export function setMenuFood() {
  return [];
}

// メニュー背景の描画係
export function drawFoodMenu(ctx, menu, images) {
  if (menu.progress <= 0) return;

  const background = images.menuBackground_f01;
  if (!background) return;

  const rect = getFoodMenuPanelRect(menu);
  ctx.drawImage(
    background,
    rect.x,
    rect.y,
    rect.width,
    rect.height
  );

  // 食べ物を描画
  FOOD_ITEMS.forEach((food, index) => {

    const image = images[food.imageKey];
    if (!image) return;

    const position = FOOD_POSITIONS[index];

    const x = rect.x + position.x - FOOD_SIZE / 2;
    const y = rect.y + position.y - FOOD_SIZE / 2;

    ctx.drawImage(
      image,
      0, 0, 192, 192,
      x, y,
      FOOD_SIZE, FOOD_SIZE
    );

  });
}

// ごはんメニュー付箋の描画係
export function drawFoodMenuTab(ctx, menu, menuTag) {
  if (!menuTag) return;

  const rect = getFoodMenuTabRect(menu);
  ctx.drawImage(
    menuTag,
    rect.x,
    rect.y,
    rect.width,
    rect.height
  );
}
