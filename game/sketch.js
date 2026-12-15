// 角色闖關測驗（原本的版本）＋出口：給 three.js 小鎮使用
// 三位關主都答完後，世界最右邊出現「出口」，主角走到出口就通知外層網頁回到 3D 小鎮：
//   window.parent.postMessage({ type: 'game-cleared', score: 分數 }, '*')
// 單獨開啟這個網頁時（沒有外層網頁），走到出口會出現原本的結算畫面。
// ===== 素材與常數 =====
const FRAME_W = 160, FRAME_H = 200;      // 精靈圖每一格的大小
let imgStop, imgWalk, imgGuard;          // 主角站立、走路、關主精靈圖
let bgImgs = [];                         // 三張背景
let table;                               // 題庫 CSV
let sndCorrect, sndWrong;                // 答對、答錯音效

// ===== 遊戲狀態 =====
let heroX = 0;                           // 主角在「世界」中的 x（以畫面像素計）
let facing = 1;                          // 1 面向右，-1 面向左
let walking = false;                     // 這一格是否在走路
let cameraX = 0;                         // 鏡頭在世界中的位置
let guards = [];                         // 三位關主
let activeGuard = null;                  // 目前擋路出題的關主
let score = 0;                           // 得分
let effects = [];                        // 煙火、閃電特效
let gameOver = false;                    // 是否出現結算畫面
let optionRects = [];                    // 四個選項按鈕的位置（點擊判斷用）
let againRect = null;                    // 「再玩一次」按鈕位置
let exitOpen = false;                    // 三題都答完，出口打開
let leaving = false;                     // 已經走進出口（只通知一次）

function preload() {
  imgStop = loadImage('assets/images/hero_stop.png');
  imgWalk = loadImage('assets/images/hero_walk.png');
  imgGuard = loadImage('assets/images/guard.png');
  for (let i = 1; i <= 3; i++) bgImgs.push(loadImage(`assets/images/bg_${i}.png`));
  table = loadTable('data/questions.csv', 'csv', 'header');
}

function setup() {
  createCanvas(windowWidth, windowHeight);
  sndCorrect = new Audio('assets/sounds/correct.wav');
  sndWrong = new Audio('assets/sounds/wrong.wav');
  resetGame();
}

// ===== 尺寸換算（全部跟畫布大小走） =====
function bgW() { return 1280 * height / 720; }          // 一張背景縮放後的寬
function worldW() { return bgW() * 3; }                  // 整個世界寬
function groundY() { return height * 0.86; }             // 地面高度
function heroH() { return min(height / 4, width * 0.3); } // 主角高度（手機直立時不超過寬度 30%）
function U() { return min(width, height); }              // 字的大小基準
function heroW() { return heroH() * FRAME_W / FRAME_H; } // 主角寬度

// 抽題、擺關主、主角回起點
function resetGame() {
  let rows = table.getRows().map(r => ({
    q: r.getString(0), opts: [r.getString(1), r.getString(2), r.getString(3), r.getString(4)],
    ans: 'ABCD'.indexOf(r.getString(5).trim().toUpperCase())
  }));
  shuffle(rows, true);
  guards = [0.25, 0.55, 0.85].map((p, i) => ({ ratio: p, q: rows[i], done: false, result: null }));
  heroX = width / 4; cameraX = 0; score = 0; effects = []; activeGuard = null; gameOver = false;
  exitOpen = false; leaving = false;
}

function draw() {
  let dir = inputDir();                     // 鍵盤或觸控按鈕的方向
  walking = dir !== 0 && !gameOver;
  if (walking) { facing = dir; moveHero(dir); }
  checkGuard();
  updateCamera();

  drawBackground();
  drawGuards();
  drawHero();
  drawEffects();
  drawExit();
  drawHUD();
  checkExit();
  if (activeGuard && !gameOver) drawQuestion();
  drawTouchButtons();
  if (gameOver) drawEnd();
}

// ===== 移動與鏡頭 =====
function inputDir() {
  let d = 0;
  if (keyIsDown(LEFT_ARROW)) d -= 1;
  if (keyIsDown(RIGHT_ARROW)) d += 1;
  let t = touchDir();
  return d !== 0 ? d : t;
}

// ===== 出口：世界最右邊的發光門 =====
function exitX() { return worldW() - heroW() * 1.2; }        // 出口在世界中的位置

function drawExit() {
  if (!exitOpen) return;
  let x = exitX() - cameraX, w = heroW() * 1.1, h = heroH() * 1.25, y = groundY() - h;
  let glow = 150 + sin(millis() / 200) * 100;                // 一閃一閃
  noStroke(); fill(80, 255, 160, glow * 0.5); rect(x - w / 2 - 10, y - 10, w + 20, h + 10, 20);
  fill(20, 40, 60); stroke(120, 255, 190); strokeWeight(U() * 0.008);
  rect(x - w / 2, y, w, h, 14, 14, 0, 0);                    // 門洞（綠色發光邊框）
  noStroke();
  for (let i = 0; i < 6; i++) {                              // 門裡往上飄的光點
    let t = (millis() / 900 + i / 6) % 1;
    fill(120, 255, 190, 255 * (1 - t)); circle(x + sin(i * 2.3) * w * 0.3, y + h * (1 - t), U() * 0.015);
  }
  fill(120, 255, 190); textAlign(CENTER, CENTER); textSize(U() * 0.04);
  text('出口', x, y - U() * 0.04);
  // 畫面上方提示
  fill(0, 150); rect(width / 2 - U() * 0.38, U() * 0.02, U() * 0.76, U() * 0.07, 10);
  fill(255); textSize(U() * 0.035);
  text(`答完了！得分 ${score} / 3，往右走到出口回到小鎮 ▶`, width / 2, U() * 0.055);
}

function checkExit() {
  if (!exitOpen || leaving || gameOver) return;
  if (heroX >= exitX() - heroW() * 0.3) {                    // 主角走到出口
    leaving = true;
    if (window.parent !== window) window.parent.postMessage({ type: 'game-cleared', score }, '*');
    else gameOver = true;                                    // 單獨開啟：顯示原本的結算畫面
  }
}

function moveHero(dir) {
  let next = heroX + dir * width * 0.005;    // 速度用畫布寬度的比例
  next = constrain(next, heroW() / 2, worldW() - heroW() / 2);
  // 前方有還沒過的關主：不能穿過去
  for (let g of guards) {
    if (g.done) continue;
    let gx = g.ratio * worldW();
    if (dir > 0 && heroX < gx && next > gx - heroW()) next = min(next, gx - heroW());
  }
  heroX = next;
}

function updateCamera() {
  cameraX = constrain(heroX - width / 2, 0, max(0, worldW() - width)); // 主角在中間時由背景捲動
}

function checkGuard() {
  activeGuard = null;
  for (let g of guards) {
    if (!g.done && abs(g.ratio * worldW() - heroX) <= heroW() + 1) activeGuard = g;
  }
}

// ===== 繪圖 =====
function drawBackground() {
  for (let i = 0; i < 3; i++) image(bgImgs[i], i * bgW() - cameraX, 0, bgW() + 1, height);
}

function frameOf(n) { return floor(millis() / 100) % n; } // 每 0.1 秒換一格

function drawSprite(img, n, x, flip) {
  let f = frameOf(n);
  push();
  translate(x, groundY() - heroH());
  if (flip) { translate(heroW(), 0); scale(-1, 1); }
  image(img, 0, 0, heroW(), heroH(), f * FRAME_W, 0, FRAME_W, FRAME_H);
  pop();
}

function drawHero() {
  let sx = heroX - cameraX - heroW() / 2;
  if (walking) drawSprite(imgWalk, 6, sx, facing < 0);
  else drawSprite(imgStop, 4, sx, facing < 0);
}

function drawGuards() {
  for (let g of guards) {
    if (g.done) continue;
    drawSprite(imgGuard, 4, g.ratio * worldW() - cameraX - heroW() / 2, false);
  }
}

function drawHUD() {
  noStroke(); fill(0, 120); rect(10, 10, U() * 0.3, U() * 0.07, 10);
  fill(255); textSize(U() * 0.04); textAlign(LEFT, CENTER);
  text(`得分 ${score} / 3`, 22, 10 + U() * 0.035);
}

function drawQuestion() {
  let q = activeGuard.q, w = width * (width < height ? 0.92 : 0.7), h = height * 0.42, x = (width - w) / 2, y = height * 0.05;
  noStroke(); fill(255, 230, 80, 220); rect(x, y, w, h, 18);
  fill(40); textAlign(CENTER, TOP); textSize(U() * 0.045);
  text(q.q, x + 20, y + 16, w - 40);
  optionRects = [];
  let bw = (w - 60) / 2, bh = h * 0.22;
  for (let i = 0; i < 4; i++) {
    let bx = x + 20 + (i % 2) * (bw + 20), by = y + h * 0.36 + floor(i / 2) * (bh + 12);
    let over = mouseX > bx && mouseX < bx + bw && mouseY > by && mouseY < by + bh;
    fill(over ? 255 : 250, over ? 250 : 245, over ? 200 : 235); stroke(120, 90, 0); strokeWeight(2);
    rect(bx, by, bw, bh, 10);
    noStroke(); fill(40); textAlign(CENTER, CENTER); textSize(U() * 0.038);
    text(`${i + 1}. ${q.opts[i]}`, bx + bw / 2, by + bh / 2);
    optionRects.push([bx, by, bw, bh]);
  }
}

// ===== 作答與特效 =====
function answer(i) {
  if (!activeGuard || gameOver) return;
  let g = activeGuard, gx = g.ratio * worldW();
  g.done = true;
  if (i === g.q.ans) {
    score++; play(sndCorrect);
    let ps = [];
    for (let k = 0; k < 80; k++) {
      let a = random(TWO_PI), s = random(1, 6) * height / 600;
      ps.push({ x: 0, y: 0, vx: cos(a) * s, vy: sin(a) * s, c: color(random(150, 255), random(80, 255), random(80, 255)) });
    }
    effects.push({ type: 'fire', wx: gx, wy: groundY() - heroH() * 1.3, start: millis(), ps });
  } else {
    play(sndWrong);
    let pts = [], yy = 0;
    while (yy < groundY()) { pts.push([random(-25, 25), yy]); yy += random(30, 60); }
    pts.push([0, groundY()]);
    effects.push({ type: 'bolt', wx: gx, start: millis(), pts });
  }
  activeGuard = null;
  if (guards.every(g => g.done)) setTimeout(() => exitOpen = true, 1200); // 答完：1.2 秒後出口打開
}

function play(a) { a.currentTime = 0; a.play().catch(() => {}); }

function drawEffects() {
  effects = effects.filter(e => millis() - e.start < (e.type === 'fire' ? 1500 : 1000));
  for (let e of effects) {
    let t = millis() - e.start;
    if (e.type === 'fire') {
      let alpha = map(t, 0, 1500, 255, 0);
      noStroke();
      for (let p of e.ps) {
        p.x += p.vx; p.y += p.vy; p.vy += 0.03;
        fill(red(p.c), green(p.c), blue(p.c), alpha);
        circle(e.wx - cameraX + p.x, e.wy + p.y, height * 0.012);
      }
    } else {
      if (t < 150) { noStroke(); fill(255, 220); rect(0, 0, width, height); } // 閃白光
      stroke(255, 240, 60); strokeWeight(height * 0.008); noFill();
      beginShape(); for (let p of e.pts) vertex(e.wx - cameraX + p[0], p[1]); endShape();
    }
  }
}

function drawEnd() {
  noStroke(); fill(0, 170); rect(0, 0, width, height);
  fill(255); textAlign(CENTER, CENTER); textSize(U() * 0.08);
  text(`得分 ${score} / 3`, width / 2, height * 0.35);
  textSize(U() * 0.045);
  text(score === 3 ? '全部答對，太厲害了！' : score >= 2 ? '很棒，再挑戰一次拿滿分！' : '別灰心，再試一次！', width / 2, height * 0.47);
  let bw = U() * 0.45, bh = U() * 0.1;
  againRect = [width / 2 - bw / 2, height * 0.58, bw, bh];
  fill(255, 200, 60); rect(...againRect, 12);
  fill(40); text('再玩一次', width / 2, height * 0.58 + bh / 2);
}

// ===== 觸控按鈕 =====
function btnPos() { let r = height * 0.12; return { r, l: [r * 0.8, height - r * 0.8], rgt: [r * 2.1, height - r * 0.8] }; }

function drawTouchButtons() {
  let b = btnPos();
  noStroke(); fill(255, 110);
  circle(...b.l, b.r); circle(...b.rgt, b.r);
  fill(40); textAlign(CENTER, CENTER); textSize(b.r * 0.45);
  text('◀', ...b.l); text('▶', ...b.rgt);
}

function touchDir() {
  let b = btnPos(), pts = touches.length ? touches : (mouseIsPressed ? [{ x: mouseX, y: mouseY }] : []);
  for (let p of pts) {
    if (dist(p.x, p.y, ...b.l) < b.r / 2) return -1;
    if (dist(p.x, p.y, ...b.rgt) < b.r / 2) return 1;
  }
  return 0;
}

// ===== 滑鼠、觸控、鍵盤 =====
function pressAt(x, y) {
  if (gameOver && againRect) {
    let [ax, ay, aw, ah] = againRect;
    if (x > ax && x < ax + aw && y > ay && y < ay + ah) resetGame();
    return;
  }
  if (!activeGuard) return;
  optionRects.forEach(([bx, by, bw, bh], i) => { if (x > bx && x < bx + bw && y > by && y < by + bh) answer(i); });
}

function mousePressed() { pressAt(mouseX, mouseY); }
function touchStarted() { if (touches.length) pressAt(touches[0].x, touches[0].y); return false; }
function keyPressed() {
  if (key >= '1' && key <= '4') answer(int(key) - 1);
  if (keyCode === LEFT_ARROW || keyCode === RIGHT_ARROW) return false; // 不讓網頁捲動
}

function windowResized() {
  let r = heroX / worldW();          // 記住主角在世界的比例
  resizeCanvas(windowWidth, windowHeight);
  heroX = r * worldW();
}
