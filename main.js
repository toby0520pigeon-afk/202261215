import * as THREE from 'three';

// ==========================================
// 1. 取得網頁 DOM 元素與全域狀態設定
// ==========================================
const container = document.getElementById('canvas-container');
const promptBox = document.getElementById('prompt-box');
const clearBanner = document.getElementById('clear-banner');
const fadeOverlay = document.getElementById('fade-overlay');
const gameFrame = document.getElementById('game-frame');

// 遊戲狀態機：'roam'(自由探索), 'entering'(開門進店過場), 'playing'(玩p5遊戲中), 'exiting'(破關跑出慶祝)
let gameState = 'roam';

// 碰撞箱陣列（用來存放房子與樹的邊界，防止主角穿牆）
const obstacles = [];

// 鍵盤與觸控按鍵狀態紀錄
const keys = {
  forward: false,
  backward: false,
  left: false,
  right: false
};

// 過場動畫計時器與狀態變數
let doorAngle = 0;          // 門目前的旋轉角度
let exitAnimTimer = 0;      // 出店慶祝動畫的計時器
let bannerTimeout = null;   // 過關橫幅自動隱藏計時器

// ==========================================
// 2. 初始化 Three.js 場景、相機與渲染器
// ==========================================
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x87ceeb); // 晴朗的天空藍
scene.fog = new THREE.Fog(0x87ceeb, 25, 65);  // 加上淡淡的遠景霧氣增加立體感

const camera = new THREE.PerspectiveCamera(
  60,
  window.innerWidth / window.innerHeight,
  0.1,
  1000
);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true; // 開啟陰影讓畫面更真實
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
container.appendChild(renderer.domElement);

// ==========================================
// 3. 設定燈光（環境光 + 太陽光平行光）
// ==========================================
const ambientLight = new THREE.AmbientLight(0xffffff, 0.65);
scene.add(ambientLight);

const dirLight = new THREE.DirectionalLight(0xfff5e4, 0.9);
dirLight.position.set(15, 28, 18);
dirLight.castShadow = true;
dirLight.shadow.mapSize.width = 2048;
dirLight.shadow.mapSize.height = 2048;
dirLight.shadow.camera.near = 1;
dirLight.shadow.camera.far = 70;
const d = 24;
dirLight.shadow.camera.left = -d;
dirLight.shadow.camera.right = d;
dirLight.shadow.camera.top = d;
dirLight.shadow.camera.bottom = -d;
scene.add(dirLight);

// ==========================================
// 4. 建造 40x40 草地與交錯的柏油道路
// ==========================================
// 40x40 綠色草地
const groundGeo = new THREE.PlaneGeometry(40, 40);
const groundMat = new THREE.MeshStandardMaterial({ color: 0x4caf50, roughness: 0.8 });
const ground = new THREE.Mesh(groundGeo, groundMat);
ground.rotation.x = -Math.PI / 2; // 平面預設是直立的，轉 90 度變地板
ground.receiveShadow = true;
scene.add(ground);

// 建立十字與外環道路（稍微高出草地 0.02 避免畫面閃爍）
const roadMat = new THREE.MeshStandardMaterial({ color: 0x374151, roughness: 0.9 });
const stripeMat = new THREE.MeshBasicMaterial({ color: 0xfef08a }); // 道路黃色虛線

function createRoad(width, depth, x, z, isHorizontal) {
  const road = new THREE.Mesh(new THREE.BoxGeometry(width, 0.04, depth), roadMat);
  road.position.set(x, 0.02, z);
  road.receiveShadow = true;
  scene.add(road);

  // 加上道路中央的黃色標線
  const count = Math.floor((isHorizontal ? width : depth) / 2.5);
  for (let i = -count / 2; i <= count / 2; i++) {
    const stripeGeo = isHorizontal
      ? new THREE.BoxGeometry(1.0, 0.05, 0.15)
      : new THREE.BoxGeometry(0.15, 0.05, 1.0);
    const stripe = new THREE.Mesh(stripeGeo, stripeMat);
    stripe.position.set(
      isHorizontal ? x + i * 2.5 : x,
      0.025,
      isHorizontal ? z : z + i * 2.5
    );
    scene.add(stripe);
  }
}

// 交錯的道路網
createRoad(40, 4.5, 0, 0, true);    // 東西向中央大道
createRoad(4.5, 40, 0, 0, false);   // 南北向中央大道
createRoad(40, 3.2, 0, -12, true);  // 北側橫街
createRoad(3.2, 40, -12, 0, false); // 西側縱街

// ==========================================
// 5. 建造 3 棟一般民宅（方塊身體 + 四角錐屋頂）
// ==========================================
function createNormalHouse(x, z, width, height, depth, wallColor, roofColor, rotY = 0) {
  const houseGroup = new THREE.Group();
  houseGroup.position.set(x, 0, z);
  houseGroup.rotation.y = rotY;

  // 房子主體（方塊）
  const bodyGeo = new THREE.BoxGeometry(width, height, depth);
  const bodyMat = new THREE.MeshStandardMaterial({ color: wallColor });
  const body = new THREE.Mesh(bodyGeo, bodyMat);
  body.position.y = height / 2;
  body.castShadow = true;
  body.receiveShadow = true;
  houseGroup.add(body);

  // 四角錐屋頂（用 4 邊形的 ConeGeometry 旋轉 45 度對齊方塊）
  const roofRadius = Math.max(width, depth) * 0.78;
  const roofHeight = height * 0.65;
  const roofGeo = new THREE.ConeGeometry(roofRadius, roofHeight, 4);
  const roofMat = new THREE.MeshStandardMaterial({ color: roofColor });
  const roof = new THREE.Mesh(roofGeo, roofMat);
  roof.position.y = height + roofHeight / 2;
  roof.rotation.y = Math.PI / 4;
  roof.castShadow = true;
  houseGroup.add(roof);

  // 裝飾用大門與窗戶
  const doorMesh = new THREE.Mesh(
    new THREE.BoxGeometry(1.1, 2.0, 0.15),
    new THREE.MeshStandardMaterial({ color: 0x5c3a21 })
  );
  doorMesh.position.set(0, 1.0, depth / 2 + 0.05);
  houseGroup.add(doorMesh);

  const winMat = new THREE.MeshStandardMaterial({ color: 0xbae6fd, emissive: 0x1e3a8a, emissiveIntensity: 0.3 });
  const win1 = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.9, 0.15), winMat);
  win1.position.set(-width * 0.28, height * 0.55, depth / 2 + 0.05);
  const win2 = win1.clone();
  win2.position.x = width * 0.28;
  houseGroup.add(win1, win2);

  scene.add(houseGroup);

  // 加入碰撞箱（考慮旋轉後的寬深）
  const isRotated = Math.abs(Math.sin(rotY)) > 0.5;
  const colW = isRotated ? depth : width;
  const colD = isRotated ? width : depth;
  obstacles.push({
    minX: x - colW / 2,
    maxX: x + colW / 2,
    minZ: z - colD / 2,
    maxZ: z + colD / 2
  });
}

// 放置 3 棟不同顏色與位置的民宅（第 4 棟是下方的電玩店）
createNormalHouse(-7.5, -6.5, 4.5, 3.6, 4.2, 0xfef3c7, 0xdc2626, 0);          // 鵝黃牆 + 紅屋頂
createNormalHouse(-7.5, 7.5, 5.0, 4.0, 4.5, 0xdbeafe, 0x2563eb, Math.PI / 2); // 淺藍牆 + 藍屋頂
createNormalHouse(8.5, 7.5, 4.8, 3.8, 4.8, 0xfce7f3, 0xd97706, -Math.PI / 2); // 粉白牆 + 橘屋頂

// ==========================================
// 6. 建造第 4 棟核心建築：「電玩店」與霓虹招牌
// ==========================================
const arcadePos = new THREE.Vector3(8.5, 0, -6.8); // 電玩店位置（門口朝向 +Z 方向，面對中央大道）
const arcadeW = 6.4;
const arcadeH = 4.6;
const arcadeD = 5.6;

const arcadeGroup = new THREE.Group();
arcadeGroup.position.copy(arcadePos);
scene.add(arcadeGroup);

// 深紫色大樓主體
const arcadeBody = new THREE.Mesh(
  new THREE.BoxGeometry(arcadeW, arcadeH, arcadeD),
  new THREE.MeshStandardMaterial({ color: 0x2e1065, roughness: 0.4 }) // 深紫色
);
arcadeBody.position.y = arcadeH / 2;
arcadeBody.castShadow = true;
arcadeBody.receiveShadow = true;
arcadeGroup.add(arcadeBody);

// 四角錐屋頂（紫羅蘭色）
const arcadeRoof = new THREE.Mesh(
  new THREE.ConeGeometry(Math.max(arcadeW, arcadeD) * 0.76, 2.4, 4),
  new THREE.MeshStandardMaterial({ color: 0x4c1d95 })
);
arcadeRoof.position.y = arcadeH + 1.2;
arcadeRoof.rotation.y = Math.PI / 4;
arcadeRoof.castShadow = true;
arcadeGroup.add(arcadeRoof);

// 門框與黑色門洞（當門轉開時，會看到深邃的店內入口）
const doorW = 1.6;
const doorH = 2.4;
const doorZ = arcadeD / 2 + 0.02;

// 門後方的深色室內背景
const interiorHole = new THREE.Mesh(
  new THREE.PlaneGeometry(doorW, doorH),
  new THREE.MeshBasicMaterial({ color: 0x090d16 })
);
interiorHole.position.set(0, doorH / 2, doorZ);
arcadeGroup.add(interiorHole);

// 發光霓虹門框
const frameMat = new THREE.MeshBasicMaterial({ color: 0x00f5d4 });
const leftFrame = new THREE.Mesh(new THREE.BoxGeometry(0.15, doorH + 0.15, 0.2), frameMat);
leftFrame.position.set(-doorW / 2 - 0.07, doorH / 2, doorZ + 0.05);
const rightFrame = leftFrame.clone();
rightFrame.position.x = doorW / 2 + 0.07;
const topFrame = new THREE.Mesh(new THREE.BoxGeometry(doorW + 0.3, 0.15, 0.2), frameMat);
topFrame.position.set(0, doorH + 0.07, doorZ + 0.05);
arcadeGroup.add(leftFrame, rightFrame, topFrame);

// 【會繞著門邊轉開的門】：利用 Pivot 群組把旋轉軸心移到門的左側邊緣
const doorPivot = new THREE.Group();
doorPivot.position.set(-doorW / 2, 0, doorZ + 0.06); // 軸心放在門框左邊
arcadeGroup.add(doorPivot);

const doorPanel = new THREE.Mesh(
  new THREE.BoxGeometry(doorW, doorH, 0.12),
  new THREE.MeshStandardMaterial({ color: 0x701a75, metalness: 0.3, roughness: 0.2 })
);
// 門板往右偏移一半寬度，這樣 doorPivot 旋轉時，門就會像真實門鉸鏈一樣繞著左邊轉開
doorPanel.position.set(doorW / 2, doorH / 2, 0);
doorPivot.add(doorPanel);

// 門把手
const handleMesh = new THREE.Mesh(
  new THREE.SphereGeometry(0.1, 12, 12),
  new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.8 })
);
handleMesh.position.set(doorW - 0.25, doorH / 2, 0.1);
doorPanel.add(handleMesh);

// 【屋頂招牌：使用 CanvasTexture 動態繪製霓虹粉紅字「GAME 電玩店」】
function createArcadeSignTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 160;
  const ctx = canvas.getContext('2d');

  // 深黑紫底色
  ctx.fillStyle = '#120726';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // 霓虹外框
  ctx.strokeStyle = '#ff007f';
  ctx.lineWidth = 10;
  ctx.strokeRect(8, 8, canvas.width - 16, canvas.height - 16);

  // 霓虹粉紅發光文字
  ctx.font = 'bold 54px "Microsoft JhengHei", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = '#ff007f';
  ctx.shadowBlur = 22;
  ctx.fillStyle = '#ff66b2';
  ctx.fillText('GAME 電玩店', canvas.width / 2, canvas.height / 2);

  // 再疊一層亮白核心讓霓虹感更強
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#ffe6f2';
  ctx.fillText('GAME 電玩店', canvas.width / 2, canvas.height / 2);

  const texture = new THREE.CanvasTexture(canvas);
  return texture;
}

const signGeo = new THREE.BoxGeometry(5.2, 1.5, 0.3);
const signTexture = createArcadeSignTexture();
// 招牌正面貼上字，其餘五面用深紫色材質
const signDarkMat = new THREE.MeshStandardMaterial({ color: 0x1e1b4b });
const signFrontMat = new THREE.MeshBasicMaterial({ map: signTexture });
const signMaterials = [
  signDarkMat, signDarkMat, signDarkMat, signDarkMat,
  signFrontMat, // +Z 正面
  signDarkMat
];
const signBoard = new THREE.Mesh(signGeo, signMaterials);
signBoard.position.set(0, arcadeH + 0.85, arcadeD / 2 + 0.1);
arcadeGroup.add(signBoard);

// 加入電玩店碰撞箱
obstacles.push({
  minX: arcadePos.x - arcadeW / 2,
  maxX: arcadePos.x + arcadeW / 2,
  minZ: arcadePos.z - arcadeD / 2,
  maxZ: arcadePos.z + arcadeD / 2
});

// 計算電玩店門口的世界座標（用來判斷主角是否靠近門口）
const arcadeDoorWorldPos = new THREE.Vector3(
  arcadePos.x,
  0,
  arcadePos.z + arcadeD / 2
);

// ==========================================
// 7. 建造 8 棵小鎮樹木（圓柱樹幹 + 圓錐樹冠）
// ==========================================
function createTree(x, z) {
  const treeGroup = new THREE.Group();
  treeGroup.position.set(x, 0, z);

  // 棕色樹幹
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.28, 0.38, 1.8, 10),
    new THREE.MeshStandardMaterial({ color: 0x78350f })
  );
  trunk.position.y = 0.9;
  trunk.castShadow = true;
  treeGroup.add(trunk);

  // 兩層翠綠樹冠
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x15803d });
  const leavesBottom = new THREE.Mesh(new THREE.ConeGeometry(1.4, 2.2, 10), leafMat);
  leavesBottom.position.y = 2.4;
  leavesBottom.castShadow = true;

  const leavesTop = new THREE.Mesh(new THREE.ConeGeometry(1.0, 1.8, 10), leafMat);
  leavesTop.position.y = 3.5;
  leavesTop.castShadow = true;

  treeGroup.add(leavesBottom, leavesTop);
  scene.add(treeGroup);

  // 樹幹碰撞箱
  obstacles.push({
    minX: x - 0.55,
    maxX: x + 0.55,
    minZ: z - 0.55,
    maxZ: z + 0.55
  });
}

// 8 棵樹的座標分布在小鎮各個草地區域
const treeLocations = [
  [-16, -16], [-3.5, -16], [15.5, -16],
  [-16, -4],  [15.5, -3.5],
  [-16, 14],  [-3.8, 14],  [15, 14.5]
];
treeLocations.forEach(([tx, tz]) => createTree(tx, tz));

// ==========================================
// 8. 建造可愛主角（方塊身體、球形頭、圓柱手腳、紅帽子）
// ==========================================
const player = new THREE.Group();
// 主角初始位置站在中央十字路口附近，面向電玩店方向
player.position.set(2, 0, 2);
player.rotation.y = Math.PI; // 面向 -Z 方向（看得到電玩店）
scene.add(player);

// 身體（藍色方塊）
const torso = new THREE.Mesh(
  new THREE.BoxGeometry(0.75, 0.95, 0.45),
  new THREE.MeshStandardMaterial({ color: 0x2563eb })
);
torso.position.y = 1.15;
torso.castShadow = true;
player.add(torso);

// 頭部（膚色球體）
const head = new THREE.Mesh(
  new THREE.SphereGeometry(0.4, 20, 20),
  new THREE.MeshStandardMaterial({ color: 0xfde68a })
);
head.position.y = 2.02;
head.castShadow = true;
player.add(head);

// 眼睛（讓同學分得出來主角的正面與背面）
const eyeMat = new THREE.MeshBasicMaterial({ color: 0x111827 });
const leftEye = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 8), eyeMat);
leftEye.position.set(-0.14, 2.06, 0.36);
const rightEye = leftEye.clone();
rightEye.position.x = 0.14;
player.add(leftEye, rightEye);

// 紅色帽子（圓柱帽冠 + 扁圓柱帽簷）
const hatMat = new THREE.MeshStandardMaterial({ color: 0xdc2626 });
const hatCrown = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.41, 0.28, 16), hatMat);
hatCrown.position.y = 2.38;
hatCrown.castShadow = true;

const hatBrim = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.52, 0.06, 16), hatMat);
hatBrim.position.set(0, 2.26, 0.08);
hatBrim.castShadow = true;
player.add(hatCrown, hatBrim);

// 建立手腳關節群組（把旋轉軸心放在肩膀與大腿根部，擺動才自然）
const limbMat = new THREE.MeshStandardMaterial({ color: 0xfde68a });
const pantsMat = new THREE.MeshStandardMaterial({ color: 0x1e293b });

function createLimb(radius, length, mat, offsetY) {
  const pivot = new THREE.Group();
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, length, 12), mat);
  mesh.position.y = offsetY;
  mesh.castShadow = true;
  pivot.add(mesh);
  return pivot;
}

// 左手與右手
const leftArmPivot = createLimb(0.12, 0.72, limbMat, -0.32);
leftArmPivot.position.set(-0.52, 1.55, 0);
player.add(leftArmPivot);

const rightArmPivot = createLimb(0.12, 0.72, limbMat, -0.32);
rightArmPivot.position.set(0.52, 1.55, 0);
player.add(rightArmPivot);

// 左腳與右腳
const leftLegPivot = createLimb(0.14, 0.72, pantsMat, -0.36);
leftLegPivot.position.set(-0.22, 0.72, 0);
player.add(leftLegPivot);

const rightLegPivot = createLimb(0.14, 0.72, pantsMat, -0.36);
rightLegPivot.position.set(0.22, 0.72, 0);
player.add(rightLegPivot);

// ==========================================
// 9. 鍵盤與手機觸控事件綁定
// ==========================================
window.addEventListener('keydown', (e) => {
  const code = e.code;
  if (code === 'ArrowUp' || code === 'KeyW') keys.forward = true;
  if (code === 'ArrowDown' || code === 'KeyS') keys.backward = true;
  if (code === 'ArrowLeft' || code === 'KeyA') keys.left = true;
  if (code === 'ArrowRight' || code === 'KeyD') keys.right = true;

  // 按下 E 鍵嘗試開門
  if (code === 'KeyE') {
    tryEnterArcade();
  }
});

window.addEventListener('keyup', (e) => {
  const code = e.code;
  if (code === 'ArrowUp' || code === 'KeyW') keys.forward = false;
  if (code === 'ArrowDown' || code === 'KeyS') keys.backward = false;
  if (code === 'ArrowLeft' || code === 'KeyA') keys.left = false;
  if (code === 'ArrowRight' || code === 'KeyD') keys.right = false;
});

// 綁定手機虛擬按鈕的觸控與滑鼠按壓事件
function bindTouchButton(btnId, keyName) {
  const btn = document.getElementById(btnId);
  const press = (e) => {
    e.preventDefault();
    keys[keyName] = true;
    btn.classList.add('pressed');
  };
  const release = (e) => {
    e.preventDefault();
    keys[keyName] = false;
    btn.classList.remove('pressed');
  };
  btn.addEventListener('touchstart', press, { passive: false });
  btn.addEventListener('touchend', release);
  btn.addEventListener('mousedown', press);
  btn.addEventListener('mouseup', release);
  btn.addEventListener('mouseleave', release);
}

bindTouchButton('btn-up', 'forward');
bindTouchButton('btn-down', 'backward');
bindTouchButton('btn-left', 'left');
bindTouchButton('btn-right', 'right');

// 綁定手機右下角「E」開門按鈕
const btnAction = document.getElementById('btn-action');
const triggerAction = (e) => {
  e.preventDefault();
  tryEnterArcade();
};
btnAction.addEventListener('touchstart', triggerAction, { passive: false });
btnAction.addEventListener('click', triggerAction);

// ==========================================
// 10. 碰撞偵測與小鎮邊界限制
// ==========================================
function canMoveTo(nextX, nextZ) {
  const playerRadius = 0.45; // 主角碰撞半徑
  const worldLimit = 19.2;   // 40x40 草地的安全邊界（保留 0.8 公尺不掉出邊緣）

  // 1. 檢查是否超出小鎮邊界
  if (
    nextX < -worldLimit || nextX > worldLimit ||
    nextZ < -worldLimit || nextZ > worldLimit
  ) {
    return false;
  }

  // 2. 檢查是否撞到任何一棟房子或樹木（AABB 矩形碰撞檢測）
  for (const box of obstacles) {
    if (
      nextX + playerRadius > box.minX &&
      nextX - playerRadius < box.maxX &&
      nextZ + playerRadius > box.minZ &&
      nextZ - playerRadius < box.maxZ
    ) {
      return false; // 撞到了，不允許移動
    }
  }

  return true;
}

// ==========================================
// 11. 電玩店開門進店、玩遊戲、破關出店流程
// ==========================================
// 檢查主角距離電玩店門口是否在 2 公尺內
function isNearArcadeDoor() {
  const dist = player.position.distanceTo(arcadeDoorWorldPos);
  return dist <= 2.2;
}

// 觸發開門進店過場
function tryEnterArcade() {
  if (gameState !== 'roam') return;
  if (!isNearArcadeDoor()) return;

  // 進入過場狀態，清除按鍵狀態並隱藏提示文字
  gameState = 'entering';
  keys.forward = keys.backward = keys.left = keys.right = false;
  promptBox.classList.add('hidden');

  // 對齊門口正前方並面朝門內（-Z 方向）
  player.position.set(arcadeDoorWorldPos.x, 0, arcadeDoorWorldPos.z + 1.3);
  player.rotation.y = Math.PI;
}

// 啟動全螢幕 p5.js 遊戲 iframe
function launchP5Game() {
  gameState = 'playing';
  gameFrame.src = 'game/index.html';
  gameFrame.style.display = 'block';

  // 等 iframe 載入完成後，自動把鍵盤焦點交給遊戲，玩家不用再點一下滑鼠就能按方向鍵
  gameFrame.onload = () => {
    gameFrame.focus();
    if (gameFrame.contentWindow) {
      gameFrame.contentWindow.focus();
    }
  };
}

// 監聽來自 game/index.html 的破關 postMessage 訊息
window.addEventListener('message', (event) => {
  const data = event.data;
  // 確認收到 { type: "game-cleared", score }
  if (data && data.type === 'game-cleared') {
    const score = data.score ?? 0;
    handleGameCleared(score);
  }
});

// 收到破關訊息後的處理：關閉 iframe、黑屏淡出、主角從店裡跑出來慶祝
function handleGameCleared(score) {
  // 1. 關閉 p5.js 遊戲視窗
  gameFrame.style.display = 'none';
  gameFrame.src = '';

  // 2. 設定過關橫幅文字
  clearBanner.textContent = `闖關完成！得分 ${score} / 3`;

  // 3. 把主角放在門內準備往外跑，門保持開啟狀態
  player.position.set(arcadeDoorWorldPos.x, 0, arcadeDoorWorldPos.z - 0.6);
  player.rotation.y = 0; // 面朝門外（+Z 方向）
  doorAngle = -Math.PI * 0.55;
  doorPivot.rotation.y = doorAngle;

  // 4. 切換到破關出店動畫狀態，並淡出黑屏遮罩
  gameState = 'exiting';
  exitAnimTimer = 0;
  fadeOverlay.classList.remove('active');
}

// ==========================================
// 12. 動畫主迴圈（每幀更新狀態、人物動作與相機）
// ==========================================
const clock = new THREE.Clock();

function animate() {
  requestAnimationFrame(animate);

  const dt = Math.min(clock.getDelta(), 0.05); // 限制最大時間差避免切分頁暴衝
  const elapsedTime = clock.getElapsedTime();

  // --- 狀態 A：自由在小鎮走動 ---
  if (gameState === 'roam') {
    const moveSpeed = 6.5;
    const turnSpeed = 2.6;
    let isMoving = false;

    // 左右轉彎
    if (keys.left) player.rotation.y += turnSpeed * dt;
    if (keys.right) player.rotation.y -= turnSpeed * dt;

    // 前進與後退
    let moveDir = 0;
    if (keys.forward) moveDir += 1;
    if (keys.backward) moveDir -= 0.7;

    if (moveDir !== 0) {
      isMoving = true;
      const forwardX = Math.sin(player.rotation.y);
      const forwardZ = Math.cos(player.rotation.y);

      const stepX = forwardX * moveDir * moveSpeed * dt;
      const stepZ = forwardZ * moveDir * moveSpeed * dt;

      // 分開檢查 X 與 Z 軸碰撞，這樣擦撞牆壁時可以順暢滑行不會卡死
      if (canMoveTo(player.position.x + stepX, player.position.z)) {
        player.position.x += stepX;
      }
      if (canMoveTo(player.position.x, player.position.z + stepZ)) {
        player.position.z += stepZ;
      }
    }

    // 手腳擺動動畫
    if (isMoving) {
      const swing = Math.sin(elapsedTime * 12) * 0.65;
      leftArmPivot.rotation.x = swing;
      rightArmPivot.rotation.x = -swing;
      leftLegPivot.rotation.x = -swing;
      rightLegPivot.rotation.x = swing;
      // 走路時身體微微上下起伏
      player.position.y = Math.abs(Math.sin(elapsedTime * 12)) * 0.08;
    } else {
      // 停下來時手腳平滑歸位
      leftArmPivot.rotation.x *= 0.8;
      rightArmPivot.rotation.x *= 0.8;
      leftLegPivot.rotation.x *= 0.8;
      rightLegPivot.rotation.x *= 0.8;
      player.position.y = 0;
    }

    // 判斷是否靠近電玩店門口（2 公尺內顯示「按 E 開門」）
    if (isNearArcadeDoor()) {
      promptBox.classList.remove('hidden');
    } else {
      promptBox.classList.add('hidden');
    }
  }

  // --- 狀態 B：開門並自動走進電玩店 ---
  else if (gameState === 'entering') {
    // 1. 門繞著門邊往內轉開（目標角度 -100 度）
    const targetDoorAngle = -Math.PI * 0.55;
    if (doorAngle > targetDoorAngle) {
      doorAngle -= 2.4 * dt;
      doorPivot.rotation.y = Math.max(doorAngle, targetDoorAngle);
    } else {
      // 2. 門開好後，主角自動往前走進店裡
      player.position.z -= 3.2 * dt;
      const swing = Math.sin(elapsedTime * 14) * 0.65;
      leftArmPivot.rotation.x = swing;
      rightArmPivot.rotation.x = -swing;
      leftLegPivot.rotation.x = -swing;
      rightLegPivot.rotation.x = swing;

      // 走進門檻後畫面開始變黑
      if (player.position.z < arcadeDoorWorldPos.z + 0.2) {
        fadeOverlay.classList.add('active');
      }

      // 完全走進店內後啟動 p5.js 遊戲
      if (player.position.z < arcadeDoorWorldPos.z - 0.8) {
        launchP5Game();
      }
    }
  }

  // --- 狀態 C：破關後從店裡往外跑、跳躍舉手慶祝、關門 ---
  else if (gameState === 'exiting') {
    exitAnimTimer += dt;

    // 階段 1（0 ~ 0.8 秒）：主角快速往門外跑出來
    if (exitAnimTimer < 0.8) {
      player.position.z += 3.8 * dt;
      const swing = Math.sin(elapsedTime * 16) * 0.75;
      leftArmPivot.rotation.x = swing;
      rightArmPivot.rotation.x = -swing;
      leftLegPivot.rotation.x = -swing;
      rightLegPivot.rotation.x = swing;
    }
    // 階段 2（0.8 ~ 1.8 秒）：跳起來並高舉雙手歡呼，同時顯示過關橫幅
    else if (exitAnimTimer < 1.8) {
      const jumpProgress = (exitAnimTimer - 0.8) / 1.0; // 0 到 1
      // 用正弦波做出拋物線跳躍高度
      player.position.y = Math.sin(jumpProgress * Math.PI) * 1.1;

      // 高舉雙手（繞 X 軸往上轉）
      leftArmPivot.rotation.x = -Math.PI * 0.85;
      rightArmPivot.rotation.x = -Math.PI * 0.85;
      leftLegPivot.rotation.x = 0;
      rightLegPivot.rotation.x = 0;

      // 顯示上方過關得分橫幅
      if (clearBanner.classList.contains('hidden')) {
        clearBanner.classList.remove('hidden');
        if (bannerTimeout) clearTimeout(bannerTimeout);
        bannerTimeout = setTimeout(() => {
          clearBanner.classList.add('hidden');
        }, 5000); // 橫幅顯示 5 秒後自動淡出
      }

      // 門慢慢關上
      if (doorAngle < 0) {
        doorAngle = Math.min(0, doorAngle + 2.2 * dt);
        doorPivot.rotation.y = doorAngle;
      }
    }
    // 階段 3（1.8 秒後）：落地歸位，恢復自由操作
    else {
      player.position.y = 0;
      leftArmPivot.rotation.x = 0;
      rightArmPivot.rotation.x = 0;
      doorPivot.rotation.y = 0;
      doorAngle = 0;
      gameState = 'roam';
    }
  }

  // ==========================================
  // 13. 第三人稱跟隨相機（在主角後上方平滑跟隨）
  // ==========================================
  // 計算主角背後的理想相機位置
  const camDistance = 6.8;
  const camHeight = 4.2;
  const idealOffset = new THREE.Vector3(
    -Math.sin(player.rotation.y) * camDistance,
    camHeight,
    -Math.cos(player.rotation.y) * camDistance
  );
  const idealCamPos = player.position.clone().add(idealOffset);

  // 使用 lerp 線性插值讓相機移動滑順不生硬
  camera.position.lerp(idealCamPos, 0.12);

  // 相機注視主角胸口上方一點的位置
  const lookTarget = player.position.clone().add(new THREE.Vector3(0, 1.5, 0));
  camera.lookAt(lookTarget);

  renderer.render(scene, camera);
}

// 視窗大小改變時自動調整畫面比例
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// 啟動 3D 遊戲主迴圈
animate();