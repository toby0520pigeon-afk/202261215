---
title: 程式設計與實習（一）：小鎮電玩店（三小時實作）　作業筆記

---


# 程式設計與實習（一）：小鎮電玩店（三小時實作）　作業筆記

:::info
🌐 **作品網站（可直接執行）**：https://toby0520pigeon-afk.github.io/202261215/
📦 **程式碼壓縮檔下載**：https://toby0520pigeon-afk.github.io/202261215/%E7%B9%B3%E4%BA%A4/%E5%B0%8F%E9%8E%AE%E9%9B%BB%E7%8E%A9%E5%BA%97_20261215/%E5%B0%8F%E9%8E%AE%E9%9B%BB%E7%8E%A9%E5%BA%97_20261215_%E7%A8%8B%E5%BC%8F%E7%A2%BC.zip
💻 **GitHub 原始碼**：https://github.com/toby0520pigeon-afk/202261215
📝 **HackMD 筆記**：https://hackmd.io/@pigeonpin/ryaqmNAxXl
:::

## 詢問AI_1

> 需求卡｜結果：成功｜2026/12/15 09:57:36

:::success
```tex!
【角色】你是熟悉 three.js 和網頁遊戲的程式老師，請用大一同學聽得懂的話說明你做了什麼
【本專案需求書】
1. 用 three.js 做一塊 3D 小鎮街區：有道路、至少 3 棟房子和一些樹，其中一棟是「電玩店」，招牌要看得出是電玩店。
2. 主角可以在小鎮裡走動，走路時手腳會擺動，相機跟在主角後面；主角不能穿過房子，也不能走出小鎮。
3. 主角靠近電玩店門口時，畫面提示可以開門；開門時門要真的轉開，主角再走進去。
4. 進到店裡後，畫面換成 game 資料夾的 p5.js 電動玩具遊戲（角色闖關測驗）。
5. 在遊戲裡答完三位關主的題目、走到遊戲最右邊的「出口」，就回到 three.js 小鎮。
6. 回到小鎮時，主角從電玩店的門跑出來，畫面上顯示闖關完成和得分。
7. 手機上也能玩：要有方向按鈕和開門按鈕。
8. 每段程式都有中文註解，最後放上 GitHub Pages。
【目標】依照本專案需求書，做出一個 3D 小鎮網頁：主角可以走進電玩店玩 p5.js 遊戲，闖關完成後從店裡跑出來
【使用對象】大一同學與老師，用電腦（鍵盤）和手機（觸控）試玩
【內容】40×40 草地、多條道路交錯、4 棟顏色不同的房子（方塊加四角錐屋頂）、8 棵樹；電玩店是深紫色大房子，屋頂招牌用 CanvasTexture 寫「GAME 電玩店」（霓虹粉紅字）；主角用方塊身體、球形頭、圓柱手腳組成，戴紅色帽子；遊戲在 game/index.html
【版面】網頁全螢幕；相機在主角後上方跟隨；提示文字在畫面下方中央；遊戲用全螢幕 iframe 蓋在 3D 畫面上；過關橫幅在畫面上方中央；手機時左下角放 ↑↓←→ 按鈕、右下角放圓形「E」按鈕，提示文字改放畫面上方
【互動】方向鍵或 WASD 走路和轉彎，碰到房子停住；走到電玩店門口 2 公尺內顯示「按 E 開門」；
按 E：門繞著門邊轉開 → 主角自動走進門裡、畫面變黑 → 顯示 game/index.html（載入後讓遊戲取得鍵盤焦點）；
遊戲走到出口時會送出 postMessage 訊息 { type: "game-cleared", score }：收到後關掉遊戲，主角從門裡往外跑、跳一下舉起雙手，上方跳出「闖關完成！得分 n / 3」，然後門關上、可以繼續走
【限制】three.js 用 lib/three.module.js（在 index.html 用 importmap 設定 "three"），不要用 CDN，也不要載入外部模型、圖片或字型；3D 物件全部用 three.js 內建幾何組合；game 資料夾不要修改；請給我完整的檔案內容並註明檔名，每一段程式都加中文註解
【驗收條件】
1. 當我開啟網頁，應該看到小鎮、電玩店招牌和主角
2. 當我按住 ↑，應該看到主角往前走、手腳擺動，撞到房子會停住
3. 當我走到電玩店門口按 E，應該看到門轉開、主角走進去，接著出現 p5.js 遊戲
4. 當我在遊戲裡答完題、走到出口，應該看到回到小鎮、主角從門裡跑出來，上方顯示得分
5. 當我用 F12 切換成手機模式，應該看到方向按鈕和 E 按鈕可以用

【回覆方式】
請提供修改後「完整」的檔案內容（不要只給片段），並註明檔名；最後用繁體中文三行以內說明你改了什麼。
```
:::

## 詢問後_程式碼_1
::::spoiler 按下顯示_程式碼_1
:::info
（這次沒有修改程式檔）
:::
::::

![貼圖_1]()

---

## 詢問AI_2

> 求助（三句話問題描述）｜結果：成功｜2026/12/15 10:32:20

:::success
```tex!
【接續修改】延續上一次的程式，這次只修改下面的內容，其他已完成的功能保持不變。
【問題描述】驗收「當我用 F12 切換成手機模式，應該看到方向按鈕和 E 按鈕可以用」沒有通過：按下F12之後只跳出程式檢查頁面
【目前的程式】（index.html）
'''
<!DOCTYPE html>
<html lang="zh-Hant">
<head>
  <meta charset="UTF-8" />
  <!-- 禁止手機雙指縮放，避免玩遊戲按按鈕時畫面亂跳 -->
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <title>3D 奇幻小鎮 - 電玩店大冒險</title>
  <link rel="stylesheet" href="style.css" />

  <!-- 設定 importmap，讓 main.js 可以直接用 import * as THREE from 'three' 載入本地的 three.js -->
  <script type="importmap">
    {
      "imports": {
        "three": "./lib/three.module.js"
      }
    }
  </script>
</head>
<body>
  <!-- 3D 遊戲畫布容器 -->
  <div id="canvas-container"></div>

  <!-- 畫面提示文字（例如：按 E 開門） -->
  <div id="prompt-box" class="hidden">按 E 開門</div>

  <!-- 過關得分橫幅（破關出來時顯示） -->
  <div id="clear-banner" class="hidden">闖關完成！得分 0 / 3</div>

  <!-- 進店與出店的黑色轉場遮罩 -->
  <div id="fade-overlay"></div>

  <!-- 覆蓋在最上層的全螢幕 p5.js 遊戲視窗 -->
  <iframe id="game-frame" src="" title="電玩店闖關遊戲"></iframe>

  <!-- 手機與平板專用的觸控操作介面 -->
  <div id="mobile-controls">
    <!-- 左下角方向鍵區 -->
    <div class="dpad">
      <button id="btn-up" class="ctrl-btn" aria-label="前進">↑</button>
      <div class="dpad-middle">
        <button id="btn-left" class="ctrl-btn" aria-label="左轉">←</button>
        <button id="btn-down" class="ctrl-btn" aria-label="後退">↓</button>
        <button id="btn-right" class="ctrl-btn" aria-label="右轉">→</button>
      </div>
    </div>

    <!-- 右下角互動開門鍵 -->
    <button id="btn-action" class="ctrl-btn action-btn" aria-label="開門">E</button>
  </div>

  <!-- 載入主程式（使用 ES Module 模式） -->
  <script type="module" src="main.js"></script>
</body>
</html>
'''

【回覆方式】
請先用白話說明可能的原因，再修正；提供修改後「完整」的檔案內容（不要只給片段），並註明檔名；最後用繁體中文三行以內說明問題出在哪裡、你改了什麼。
```
:::

## 詢問後_程式碼_2
::::spoiler 按下顯示_程式碼_2
:::info
（這次沒有修改程式檔）
:::
::::

![貼圖_2]()

---


## 作業檢核清單

> 完成 1 / 8 項（打包時間：2026/12/15 11:27:16）

- [x] 有詢問 AI 的筆記紀錄（2 段）
- [ ] 驗收條件全部通過（4 / 5）
- [ ] 筆記有網頁截圖（0 張）
- [ ] 反思三題都寫了（0 / 3）
- [ ] GitHub Pages 網址打得開，電腦和手機都能玩　*自行勾選*
- [ ] 程式每一段都有中文註解　*自行勾選*
- [ ] 筆記裡有每一次詢問 AI 的提示和截圖　*自行勾選*
- [ ] 繳交資料夾已上傳到學校作業區　*自行勾選*
