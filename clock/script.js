/* =========================================================
   Kitty Clock｜貓咪時鐘  — 互動邏輯
   ---------------------------------------------------------
   1. 時鐘：requestAnimationFrame 每一格畫面更新，秒針平滑掃動
   2. 尾巴鐘擺＋眼睛同步左右看（經典貓咪鐘的招牌動作）
   3. 滑鼠移動時，眼睛改成盯著游標（Math.atan2 算角度）
   4. 隨機眨眼
   5. 摸頭（在頭上來回撫摸或點擊）→ 呼嚕聲、愛心、^ ^ 眼
   6. 點鼻子 → 喵一聲、搖頭
   7. 點肚子時鐘 → 說出現在時間
   8. 整點報時：幾點就喵幾聲
   9. 窗外天色、太陽月亮位置跟著真實時間走；深夜貓咪睡覺
  10. 音效全部用 Web Audio API 即時合成，不需要任何音效檔
   ---------------------------------------------------------
   測試用：網址加 ?t=23:30 可以假裝現在是 23:30（看夜晚模式）
   ========================================================= */

/* ---------- 0. 小工具 ---------- */
const $ = (sel) => document.querySelector(sel);
const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
const lerp = (a, b, t) => a + (b - a) * t;
const rand = (min, max) => Math.random() * (max - min) + min;
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

const cat = $('#cat');
const stage = $('#stage');
const head = $('#head');
const handH = $('#hand-h');
const handM = $('#hand-m');
const handS = $('#hand-s');
const tail = $('#tail');
const pupilL = $('#pupil-l');
const pupilR = $('#pupil-r');
const bubble = $('#bubble');

/* ---------- 1. 時間來源（支援 ?t=HH:MM 測試） ---------- */
let timeOffset = 0;
const tParam = new URLSearchParams(location.search).get('t');
if (tParam && /^\d{1,2}:\d{2}$/.test(tParam)) {
  const [hh, mm] = tParam.split(':').map(Number);
  const fake = new Date();
  fake.setHours(hh, mm, 0, 0);
  timeOffset = fake - Date.now();
}
const getNow = () => new Date(Date.now() + timeOffset);

/* ---------- 2. 產生 60 個刻度（用迴圈畫，不用手寫 60 行） ---------- */
const SVG_NS = 'http://www.w3.org/2000/svg';
const ticks = $('#ticks');
for (let i = 0; i < 60; i++) {
  const major = i % 5 === 0;
  if (major && i % 15 === 0) continue;            // 12、3、6、9 的位置放數字，不畫刻度
  const line = document.createElementNS(SVG_NS, 'line');
  line.setAttribute('x1', 200);
  line.setAttribute('x2', 200);
  line.setAttribute('y1', 357);
  line.setAttribute('y2', major ? 367 : 362);
  line.setAttribute('stroke-width', major ? 3 : 1.5);
  line.setAttribute('transform', `rotate(${i * 6} 200 425)`);
  if (major) line.classList.add('major');
  ticks.append(line);
}

/* ---------- 3. 星星（隨機灑在窗戶天空） ---------- */
const stars = $('#stars');
for (let i = 0; i < 26; i++) {
  const s = document.createElement('i');
  s.style.left = rand(5, 95) + '%';
  s.style.top = rand(3, 60) + '%';
  s.style.animationDelay = rand(0, 3) + 's';
  s.style.scale = rand(.5, 1.3);
  stars.append(s);
}

/* =========================================================
   4. 音效：Web Audio API 合成
   ========================================================= */
let audioCtx = null;
let master = null;
let soundOn = true;

// 瀏覽器規定：使用者「點過」頁面之後才能出聲，所以第一次互動時才建立
function ensureAudio() {
  if (!audioCtx) {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    master = audioCtx.createGain();
    master.gain.value = 0.55;
    master.connect(audioCtx.destination);
  }
  if (audioCtx.state === 'suspended') audioCtx.resume();
}
const canPlay = () => soundOn && audioCtx && audioCtx.state === 'running';

/* 喵：鋸齒波（像聲帶）→ 兩個帶通濾波器（像嘴型 i → a → o） */
function meow({ pitch = 1, dur = 0.6, vol = 1 } = {}) {
  if (!canPlay()) return;
  const t = audioCtx.currentTime;
  const f0 = 520 * pitch;

  const osc = audioCtx.createOscillator();
  osc.type = 'sawtooth';
  osc.frequency.setValueAtTime(f0 * 0.8, t);
  osc.frequency.linearRampToValueAtTime(f0 * 1.3, t + dur * 0.35);
  osc.frequency.linearRampToValueAtTime(f0 * 0.75, t + dur);

  // 顫音：讓聲音有點抖，比較像活的
  const vib = audioCtx.createOscillator();
  const vibGain = audioCtx.createGain();
  vib.frequency.value = 6.5;
  vibGain.gain.value = f0 * 0.025;
  vib.connect(vibGain).connect(osc.frequency);

  // 兩個「共振峰」：嘴巴從 i 張到 a，再收成 o
  const f1 = audioCtx.createBiquadFilter();
  f1.type = 'bandpass'; f1.Q.value = 5;
  f1.frequency.setValueAtTime(400, t);
  f1.frequency.linearRampToValueAtTime(950, t + dur * 0.4);
  f1.frequency.linearRampToValueAtTime(500, t + dur);

  const f2 = audioCtx.createBiquadFilter();
  f2.type = 'bandpass'; f2.Q.value = 7;
  f2.frequency.setValueAtTime(2400, t);
  f2.frequency.linearRampToValueAtTime(1600, t + dur * 0.45);
  f2.frequency.linearRampToValueAtTime(950, t + dur);
  const f2Gain = audioCtx.createGain();
  f2Gain.gain.value = 0.6;

  // 音量包絡：快速出聲，慢慢收尾
  const env = audioCtx.createGain();
  env.gain.setValueAtTime(0.0001, t);
  env.gain.exponentialRampToValueAtTime(0.9 * vol, t + 0.06);
  env.gain.setValueAtTime(0.8 * vol, t + dur * 0.6);
  env.gain.exponentialRampToValueAtTime(0.0001, t + dur);

  osc.connect(f1).connect(env);
  osc.connect(f2).connect(f2Gain).connect(env);
  env.connect(master);

  osc.start(t); vib.start(t);
  osc.stop(t + dur + 0.05); vib.stop(t + dur + 0.05);
}

/* 呼嚕：低沉雜訊，每秒顫動約 25 次 */
let purring = false;
function purr(dur = 2.2) {
  if (!canPlay() || purring) return;
  purring = true;
  const t = audioCtx.currentTime;

  // 做一段白雜訊
  const len = Math.floor(audioCtx.sampleRate * dur);
  const buf = audioCtx.createBuffer(1, len, audioCtx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  const noise = audioCtx.createBufferSource();
  noise.buffer = buf;

  const lp = audioCtx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 320;

  // 顫動：用 25Hz 的震盪器控制音量
  const am = audioCtx.createGain();
  am.gain.value = 0.5;
  const lfo = audioCtx.createOscillator();
  lfo.frequency.value = 25;
  const lfoGain = audioCtx.createGain();
  lfoGain.gain.value = 0.5;
  lfo.connect(lfoGain).connect(am.gain);

  const env = audioCtx.createGain();
  env.gain.setValueAtTime(0.0001, t);
  env.gain.exponentialRampToValueAtTime(1.6, t + 0.35);
  env.gain.setValueAtTime(1.6, t + dur - 0.6);
  env.gain.exponentialRampToValueAtTime(0.0001, t + dur);

  noise.connect(lp).connect(am).connect(env).connect(master);
  noise.start(t); lfo.start(t);
  noise.stop(t + dur); lfo.stop(t + dur);
  noise.onended = () => { purring = false; };
}

/* 音效開關 */
const soundBtn = $('#sound-btn');
soundBtn.addEventListener('click', () => {
  ensureAudio();
  soundOn = !soundOn;
  soundBtn.setAttribute('aria-pressed', soundOn);
  if (soundOn) meow({ pitch: 1.2, dur: 0.35, vol: 0.6 });
});
// 任何第一次點擊、按鍵，都順便解鎖音效
['pointerdown', 'keydown'].forEach((type) =>
  addEventListener(type, ensureAudio, { once: true })
);

/* =========================================================
   5. 表情、泡泡、粒子
   ========================================================= */
// 在 <svg> 上加一個 class，過幾毫秒自動拿掉（重複觸發會重新計時）
const timers = {};
function flash(cls, ms) {
  clearTimeout(timers[cls]);
  cat.classList.remove(cls);
  void cat.getBoundingClientRect();   // 強迫瀏覽器重新計算，動畫才能重播
  cat.classList.add(cls);
  timers[cls] = setTimeout(() => cat.classList.remove(cls), ms);
}

let bubbleTimer;
function say(text, ms = 3200) {
  bubble.textContent = text;
  bubble.classList.add('show');
  clearTimeout(bubbleTimer);
  bubbleTimer = setTimeout(() => bubble.classList.remove('show'), ms);
}

// 在貓頭附近產生飄浮粒子（愛心、Zzz）
function spawn(text, { cls = '', dx = 0, size = 22 } = {}) {
  const box = head.getBoundingClientRect();
  const base = stage.getBoundingClientRect();
  const p = document.createElement('span');
  p.className = 'particle ' + cls;
  p.textContent = text;
  const xPos = cls === 'zzz' ? rand(0.75, 0.9) : rand(0.3, 0.7);   // Zzz 從右上角冒出
  p.style.left = box.left - base.left + box.width * xPos + 'px';
  p.style.top = box.top - base.top + box.height * 0.15 + 'px';
  p.style.fontSize = size + 'px';
  p.style.setProperty('--dx', dx + 'px');
  p.style.setProperty('--rot', rand(-25, 25) + 'deg');
  p.style.setProperty('--dur', rand(1.2, 1.8) + 's');
  stage.append(p);
  p.addEventListener('animationend', () => p.remove());
}

/* =========================================================
   6. 摸摸計數（存在 localStorage，每天歸零）
   ========================================================= */
const todayKey = () => getNow().toLocaleDateString('sv');   // 例如 2026-11-30
let petData = { date: todayKey(), count: 0 };
try {
  const saved = JSON.parse(localStorage.getItem('kitty-clock'));
  if (saved && saved.date === todayKey()) petData = saved;
} catch (e) { /* 無痕模式等情況存不了，就算了 */ }
const petCountEl = $('#pet-count');
petCountEl.textContent = petData.count;

function addPet() {
  if (petData.date !== todayKey()) petData = { date: todayKey(), count: 0 };
  petData.count++;
  petCountEl.textContent = petData.count;
  try { localStorage.setItem('kitty-clock', JSON.stringify(petData)); } catch (e) {}
}

/* =========================================================
   7. 互動動作
   ========================================================= */
let awakeUntil = 0;           // 深夜被吵醒的時間點
let lastPet = 0;

function pet() {
  const now = performance.now();
  if (now - lastPet < 900) return;     // 避免連續觸發太多次
  lastPet = now;
  addPet();
  flash('is-happy', 2600);
  flash('do-nuzzle', 1500);
  purr();
  const n = reduceMotion ? 2 : 5;
  for (let i = 0; i < n; i++) {
    setTimeout(() => spawn(['💗', '💕', '♥'][i % 3], { dx: rand(-60, 60), size: rand(16, 28) }), i * 120);
  }
  const lines = isSleeping()
    ? ['呼嚕…呼嚕…（睡夢中）', 'zZ…好舒服…']
    : ['呼嚕呼嚕～', '再摸一下嘛～', '喵～最喜歡你了', '那邊！對就是那邊！'];
  if (Math.random() < 0.6) say(lines[Math.floor(Math.random() * lines.length)], 2200);
}

function boop() {
  if (isSleeping()) {
    awakeUntil = Date.now() + 15000;   // 被吵醒 15 秒
    say('喵…？誰吵我睡覺…', 2600);
    meow({ pitch: 0.8, dur: 0.8, vol: 0.7 });
  } else {
    const lines = ['喵！', '哈啾！', '鼻子不要按啦！', '喵嗚？'];
    say(lines[Math.floor(Math.random() * lines.length)], 1600);
    meow({ pitch: rand(1.05, 1.3), dur: 0.45 });
  }
  flash('do-shake', 500);
  updateSleep();
}

function periodOf(h) {
  if (h < 5) return '凌晨';
  if (h < 11) return '早上';
  if (h < 13) return '中午';
  if (h < 18) return '下午';
  return '晚上';
}

function tellTime() {
  const d = getNow();
  const h = d.getHours();
  const m = d.getMinutes();
  const h12 = h % 12 || 12;
  const minText = m === 0 ? '整' : ` ${m} 分`;
  say(`現在是${periodOf(h)} ${h12} 點${minText}喵～`, 3400);
  meow({ pitch: 1.15, dur: 0.4, vol: 0.7 });
  flash('do-bob', 700);
}

// 報時：幾點就喵幾聲
let chiming = false;
function chime(h = getNow().getHours()) {
  if (chiming) return;
  chiming = true;
  const n = h % 12 || 12;
  say(`🔔 ${periodOf(h)} ${n} 點囉！`, n * 650 + 1200);
  for (let i = 0; i < n; i++) {
    setTimeout(() => {
      meow({ pitch: rand(0.95, 1.1), dur: 0.5, vol: 0.8 });
      flash('do-bob', 600);
    }, i * 650);
  }
  setTimeout(() => { chiming = false; }, n * 650);
}

/* ---------- 綁定事件 ---------- */
// 撫摸偵測：在頭上「來回移動」累積距離，夠多就算摸了一次
let rubDistance = 0;
head.addEventListener('pointermove', (e) => {
  if (e.pointerType !== 'mouse') return;
  rubDistance += Math.abs(e.movementX) + Math.abs(e.movementY);
  if (rubDistance > 500) { rubDistance = 0; pet(); }
});
head.addEventListener('pointerleave', () => { rubDistance = 0; });
head.addEventListener('click', pet);
$('#nose').addEventListener('click', (e) => { e.stopPropagation(); boop(); });
$('#clock').addEventListener('click', tellTime);

// 鍵盤也能操作（Tab 移到元素上，按 Enter 或空白鍵）
[[head, pet], [$('#nose'), boop], [$('#clock'), tellTime]].forEach(([el, fn]) => {
  el.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); fn(); }
  });
});

// 下方按鈕：用 data-action 決定要做什麼
const actions = { pet, boop, tell: tellTime, chime: () => chime() };
$('#actions').addEventListener('click', (e) => {
  const btn = e.target.closest('button');
  if (btn) actions[btn.dataset.action]();
});

/* =========================================================
   8. 眼睛：平常跟著尾巴左右看；滑鼠動的時候盯著滑鼠
   ========================================================= */
let pointer = null;           // 最後的滑鼠位置
let lastMove = -1e9;          // 最後一次移動的時間
addEventListener('pointermove', (e) => {
  pointer = { x: e.clientX, y: e.clientY };
  lastMove = performance.now();
});

const eyes = [
  { el: pupilL, cx: 155, cy: 168, x: 0, y: 0 },
  { el: pupilR, cx: 245, cy: 168, x: 0, y: 0 },
];

// 把 SVG 座標換成螢幕座標（貓會跟著視窗縮放）
function svgToScreen(x, y) {
  const pt = new DOMPoint(x, y).matrixTransform(cat.getScreenCTM());
  return { x: pt.x, y: pt.y };
}

function updateEyes(sync) {
  const tracking = pointer && performance.now() - lastMove < 2500;
  const scale = cat.getScreenCTM().a;          // 1 個 SVG 單位 = 幾個螢幕像素
  for (const eye of eyes) {
    let tx = sync, ty = 0;                     // 預設：跟著尾巴左右看
    if (tracking) {
      const c = svgToScreen(eye.cx, eye.cy);
      const dx = pointer.x - c.x;
      const dy = pointer.y - c.y;
      const angle = Math.atan2(dy, dx);        // 眼睛 → 滑鼠 的方向角度
      const dist = clamp(Math.hypot(dx, dy) / scale / 8, 0, 13);  // 離越遠看越偏，最多 13
      tx = Math.cos(angle) * dist;
      ty = Math.sin(angle) * dist * 0.8;
    }
    // 慢慢靠近目標，看起來比較滑順
    eye.x = lerp(eye.x, tx, 0.18);
    eye.y = lerp(eye.y, ty, 0.18);
    eye.el.setAttribute('transform', `translate(${eye.x.toFixed(2)} ${eye.y.toFixed(2)})`);
  }
}

/* 隨機眨眼 */
function scheduleBlink() {
  setTimeout(() => {
    if (!isSleeping()) {
      flash('is-blink', 140);
      if (Math.random() < 0.25) setTimeout(() => flash('is-blink', 140), 260); // 偶爾連眨兩下
    }
    scheduleBlink();
  }, rand(2500, 6500));
}
scheduleBlink();

/* =========================================================
   9. 天色：依時間在幾個關鍵色之間漸變
   ========================================================= */
// [小時, 天空上, 天空下, 牆亮, 牆暗, 夜晚程度]
const SKY = [
  [0,    '#0b1026', '#1d2350', '#2a2838', '#1b1a26', 1],
  [4.5,  '#141a3d', '#3a335e', '#2d2a3c', '#1d1b28', 1],
  [6,    '#4d6aa8', '#f4a88a', '#e9d9c8', '#cdb9a4', .35],
  [8,    '#6fb7ff', '#cdeaff', '#f3e9dc', '#e6d8c6', 0],
  [16,   '#5aa6f0', '#bfe0ff', '#f3e9dc', '#e6d8c6', 0],
  [17.8, '#3e5590', '#f59e6b', '#ecd6bf', '#d6b99c', .3],
  [19,   '#1f2556', '#6b4a7a', '#3a3446', '#27242f', .85],
  [21,   '#0f1533', '#1d2350', '#2c2a3a', '#1c1b27', 1],
  [24,   '#0b1026', '#1d2350', '#2a2838', '#1b1a26', 1],
];
const hexToRgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const mixHex = (a, b, t) => {
  const [r, g, bl] = hexToRgb(a).map((v, i) => Math.round(lerp(v, hexToRgb(b)[i], t)));
  return `rgb(${r} ${g} ${bl})`;
};

const root = document.documentElement.style;
const sun = $('#sun');
const moon = $('#moon');

function updateSky(d) {
  const hour = d.getHours() + d.getMinutes() / 60;
  let i = SKY.findIndex((k) => k[0] > hour) - 1;
  const a = SKY[i], b = SKY[i + 1];
  const t = (hour - a[0]) / (b[0] - a[0]);
  root.setProperty('--sky-top', mixHex(a[1], b[1], t));
  root.setProperty('--sky-bottom', mixHex(a[2], b[2], t));
  root.setProperty('--wall', mixHex(a[3], b[3], t));
  root.setProperty('--wall-shade', mixHex(a[4], b[4], t));
  const night = lerp(a[5], b[5], t);
  root.setProperty('--night', night.toFixed(3));
  root.setProperty('--ink', night > 0.5 ? '#ece6f5' : '#3a3340');
  document.body.classList.toggle('is-night', night > 0.5);
  cat.classList.toggle('is-dark', night > 0.5);

  // 太陽 6:00～18:00、月亮 18:00～隔天 6:00，沿著弧線從左走到右
  const place = (el, f) => {
    el.style.left = 12 + 76 * f + '%';
    el.style.top = 75 - 55 * Math.sin(Math.PI * f) + '%';
  };
  const dayF = (hour - 6) / 12;
  const nightF = ((hour + 6) % 24) / 12;      // 18 點 → 0，0 點 → 0.5，6 點 → 1
  sun.style.opacity = dayF >= 0 && dayF <= 1 ? 1 : 0;
  moon.style.opacity = dayF >= 0 && dayF <= 1 ? 0 : 1;
  if (dayF >= 0 && dayF <= 1) place(sun, dayF);
  else place(moon, clamp(nightF, 0, 1));
}

/* =========================================================
   10. 睡覺：23:00～06:00
   ========================================================= */
function isSleeping() {
  const h = getNow().getHours();
  return (h >= 23 || h < 6) && Date.now() > awakeUntil;
}
function updateSleep() {
  cat.classList.toggle('is-sleeping', isSleeping());
}
setInterval(() => {
  updateSleep();
  if (isSleeping() && !document.hidden) {
    spawn('Z', { cls: 'zzz', dx: rand(20, 60), size: rand(18, 30) });
  }
}, 1400);

/* =========================================================
   11. 主迴圈：每一格畫面（約每秒 60 次）
   ========================================================= */
const WEEK = ['日', '一', '二', '三', '四', '五', '六'];
const pad = (n) => String(n).padStart(2, '0');
let lastSecond = -1;
let lastChimeHour = -1;

function frame() {
  const d = getNow();
  const h = d.getHours(), m = d.getMinutes(), s = d.getSeconds(), ms = d.getMilliseconds();

  // 指針角度：把「下一級」的進度也算進來，指針才會連續移動
  const sec = s + ms / 1000;
  const min = m + sec / 60;
  const hr = (h % 12) + min / 60;
  handS.setAttribute('transform', `rotate(${sec * 6} 200 425)`);
  handM.setAttribute('transform', `rotate(${min * 6} 200 425)`);
  handH.setAttribute('transform', `rotate(${hr * 30} 200 425)`);

  // 尾巴：每 2 秒擺一個來回（左一下、右一下＝滴、答）
  const sleeping = cat.classList.contains('is-sleeping');
  const amp = (sleeping ? 5 : 15) * (reduceMotion ? 0.4 : 1);
  const phase = ((Date.now() % 2000) / 2000) * Math.PI * 2;
  const swing = Math.sin(phase);
  tail.setAttribute('transform', `rotate(${(amp * swing).toFixed(2)} 200 585)`);
  updateEyes(-10 * swing);

  // 每秒做一次的事
  if (s !== lastSecond) {
    lastSecond = s;
    $('#hm').textContent = `${pad(h)}:${pad(m)}`;
    $('#sec').textContent = `:${pad(s)}`;
    $('#date').textContent = `${d.getMonth() + 1} 月 ${d.getDate()} 日　星期${WEEK[d.getDay()]}`;
    updateSky(d);

    // 整點報時（睡覺時只冒泡泡，不吵人）
    if (m === 0 && s === 0 && lastChimeHour !== h) {
      lastChimeHour = h;
      if (isSleeping()) say(`zZ…${h % 12 || 12} 點了…（小聲）`, 2500);
      else chime(h);
    }
  }
  requestAnimationFrame(frame);
}

updateSleep();
frame();
