const TOOLKIT_STORAGE_KEY = 'learning_explorer_toolkit_v1';
const FIREBASE_BASE_URL = 'https://learning-explorer-default-rtdb.firebaseio.com/gameData';
const FIREBASE_CONFIG_URL = FIREBASE_BASE_URL + '/system/config.json';

let tkStudents = [];
let tkSkins = [];

// 채도를 낮춘 교실 전자칠판 눈 피로 저감형 스튜디오 배경 팔레트 (기존 키 100% 유지)
const TOOLKIT_THEMES = {
  slate:    { name: '모던 슬레이트', bg: 'radial-gradient(circle at 18% 12%, #1E293B 0%, #0F172A 60%, #090E1A 100%)', text: '#F8FAFC' },
  indigo:   { name: '미드나잇 네이비', bg: 'radial-gradient(circle at 20% 15%, #1E2547 0%, #11162B 65%, #0A0D1A 100%)', text: '#F8FAFC' },
  chalk:    { name: '칠판 그린', bg: 'radial-gradient(circle at 20% 15%, #1A4032 0%, #102B22 65%, #0A1D17 100%)', text: '#F8FAFC' },
  lavender: { name: '소프트 스톤', bg: 'linear-gradient(160deg, #F5F4F8 0%, #E8E6F0 100%)', text: '#1E293B' },
  cream:    { name: '웜 페이퍼', bg: 'linear-gradient(160deg, #F9F7F2 0%, #ECE7DD 100%)', text: '#1E293B' },
  sky:      { name: '클리어 스카이', bg: 'linear-gradient(160deg, #F1F6FA 0%, #E2ECF5 100%)', text: '#1E293B' }
};

const DEFAULT_FAVORITES = ['clock', 'timer', 'memo', 'pick', 'seat'];
const FONT_SCALE_MAP = { 1: 0.95, 2: 1.1, 3: 1.25, 4: 1.45, 5: 1.65 };
const GRID_PRESETS = {
  large:  { label: '큼 (6×4)',    cols: 6,  rows: 4 },
  medium: { label: '보통 (8×5)',  cols: 8,  rows: 5 },
  fine:   { label: '세밀 (12×6)', cols: 12, rows: 6 }
};

const TOOLKIT_TOOLS = [
  { type: 'clock',     label: '시계',     multi: false, cat: 'basic' },
  { type: 'timetable', label: '시간표',   multi: false, cat: 'basic' },
  { type: 'memo',      label: '메모',     multi: true,  cat: 'basic' },
  { type: 'timer',     label: '타이머',   multi: false, cat: 'basic' },
  { type: 'dday',      label: '디데이',   multi: false, cat: 'basic' },
  { type: 'checklist', label: '체크',     multi: false, cat: 'basic' },
  { type: 'dice',      label: '주사위',   multi: false, cat: 'basic' },
  { type: 'qr',        label: 'QR코드',   multi: true,  cat: 'basic' },
  { type: 'board',     label: '판서',     multi: true,  cat: 'basic' },
  { type: 'pick',      label: '뽑기',     multi: false, cat: 'class' },
  { type: 'race',      label: '핀볼',     multi: false, cat: 'class' },
  { type: 'wheel',     label: '돌림판',   multi: false, cat: 'class' },
  { type: 'seat',      label: '자리배치', multi: false, cat: 'class' },
  { type: 'plaza',     label: '길드광장', multi: false, cat: 'class' }
];

const TK_SVG = (d, size = 18) =>
  `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;

const TK_ICONS = {
  clock:      TK_SVG('<circle cx="12" cy="12" r="9"/><polyline points="12 7 12 12 15 14"/>'),
  memo:       TK_SVG('<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><polyline points="14 3 14 9 20 9"/>'),
  timer:      TK_SVG('<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2 2"/><path d="M9 2h6"/><path d="M12 2v3"/>'),
  dday:       TK_SVG('<rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/>'),
  checklist:  TK_SVG('<polyline points="9 11 12 14 22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/>'),
  dice:       TK_SVG('<rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="8.5" cy="8.5" r="1" fill="currentColor"/><circle cx="15.5" cy="8.5" r="1" fill="currentColor"/><circle cx="12" cy="12" r="1" fill="currentColor"/><circle cx="8.5" cy="15.5" r="1" fill="currentColor"/><circle cx="15.5" cy="15.5" r="1" fill="currentColor"/>'),
  qr:         TK_SVG('<rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><path d="M14 14h3v3h-3z"/><path d="M17 17h4v4h-4z"/>'),
  board:      TK_SVG('<rect x="3" y="4" width="18" height="13" rx="2"/><line x1="8" y1="21" x2="16" y2="21"/><line x1="12" y1="17" x2="12" y2="21"/>'),
  pick:       TK_SVG('<path d="M12 3l2.5 5 5.5.8-4 3.9.9 5.5-4.9-2.6-4.9 2.6.9-5.5-4-3.9 5.5-.8z"/>'),
  race:       TK_SVG('<circle cx="7" cy="17" r="3"/><circle cx="17" cy="7" r="3"/><path d="M7 14V6h7"/>'),
  wheel:      TK_SVG('<circle cx="12" cy="12" r="9"/><line x1="12" y1="3" x2="12" y2="21"/><line x1="3" y1="12" x2="21" y2="12"/><circle cx="12" cy="12" r="2"/>'),
  seat:       TK_SVG('<rect x="4" y="4" width="6" height="6" rx="1"/><rect x="14" y="4" width="6" height="6" rx="1"/><rect x="4" y="14" width="6" height="6" rx="1"/><rect x="14" y="14" width="6" height="6" rx="1"/>'),
  plaza:      TK_SVG('<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>'),
  grid:       TK_SVG('<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>'),
  settings:   TK_SVG('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>'),
  fullscreen: TK_SVG('<polyline points="15 3 21 3 21 9"/><polyline points="9 21 3 21 3 15"/><line x1="21" y1="3" x2="14" y2="10"/><line x1="3" y1="21" x2="10" y2="14"/>'),
  pin:        TK_SVG('<path d="M12 17v5"/><path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z"/>', 14),
  maximize:   TK_SVG('<rect x="4" y="4" width="16" height="16" rx="2"/>', 14),
  restore:    TK_SVG('<rect x="7" y="7" width="13" height="13" rx="2"/><path d="M4 15V6a2 2 0 0 1 2-2h9"/>', 14),
  close:      TK_SVG('<line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>', 15),
  resize:     TK_SVG('<polyline points="15 3 21 3 21 9"/><polyline points="9 21 3 21 3 15"/><line x1="21" y1="3" x2="14" y2="10"/><line x1="3" y1="21" x2="10" y2="14"/>', 14),
  arrange:    TK_SVG('<rect x="3" y="3" width="8" height="10" rx="1.5"/><rect x="13" y="3" width="8" height="6" rx="1.5"/><rect x="13" y="11" width="8" height="10" rx="1.5"/><rect x="3" y="15" width="8" height="6" rx="1.5"/>'),
  dockHide:   TK_SVG('<polyline points="6 9 12 15 18 9"/>'),
  timetable:  TK_SVG('<rect x="3" y="4" width="18" height="16" rx="2"/><line x1="3" y1="9" x2="21" y2="9"/><line x1="9" y1="4" x2="9" y2="20"/><line x1="3" y1="14.5" x2="21" y2="14.5"/>')
};

let dockExpanded = false;
let customBgDataUrl = '';
let dockAutoHiddenByMax = false;
let dockPrevHiddenBeforeMax = false;
let gridResizeTimer = null;

let toolkitState = {
  topZ: 10,
  settings: {
    fontScale: 3,
    theme: 'slate',
    uiTheme: 'light',
    dockPosition: 'bottom',
    favorites: [...DEFAULT_FAVORITES],
    expandRows: 2,
    showAvatar: true,
    soundEnabled: true,
    gridSnap: true,
    gridPreset: 'fine',
    bgOverlay: 25,
    hasCustomBg: false
  },
  savedData: {},
  savedLayout: {},
  seatSlots: [],
  widgets: []
};

const timerRuntime = {};
let clockInterval = null;

// ==========================================
// 1. 인증 및 초기화
// ==========================================
window.addEventListener('DOMContentLoaded', () => {
  initToolkitAuth();
});

async function initToolkitAuth() {
  const openedByTeacher = Boolean(window.opener && window.opener.isTeacherMode === true);
  if (openedByTeacher) {
    sessionStorage.setItem('toolkit_authed', 'true');
  }

  if (sessionStorage.getItem('toolkit_authed') === 'true') {
    startToolkit();
    return;
  }

  // URL 직접 접속 시 교사 PIN 입력 요구
  document.getElementById('tkPinGate').style.display = 'flex';
  const input = document.getElementById('tkPinInput');
  input.focus();
  input.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') verifyToolkitPin();
  });
}

async function verifyToolkitPin() {
  const input = document.getElementById('tkPinInput').value.trim();
  const errEl = document.getElementById('tkPinErr');
  errEl.innerText = '';

  try {
    const res = await fetch(FIREBASE_CONFIG_URL, { cache: 'no-store' });
    const cfg = await res.json();
    const correctPin = String((cfg && cfg.teacher_PIN) || '').trim().replace(/^!/, '');
    if (!/^\d{6}$/.test(correctPin)) {
      errEl.innerText = '시스템에 교사 PIN이 설정되지 않았습니다.';
      return;
    }
    if (input === correctPin) {
      sessionStorage.setItem('toolkit_authed', 'true');
      document.getElementById('tkPinGate').style.display = 'none';
      startToolkit();
    } else {
      errEl.innerText = 'PIN 번호가 일치하지 않습니다.';
    }
  } catch (e) {
    errEl.innerText = '인증 확인 중 통신 오류가 발생했습니다.';
  }
}

async function startToolkit() {
  loadToolkitState();
  if (toolkitState.settings.hasCustomBg) {
    customBgDataUrl = await loadCustomBgFromDb().catch(() => '');
  }
  applyToolkitSettings();
  renderDock();
  renderAllWidgets();

  const desktop = document.getElementById('tkDesktop');
  if (desktop && !desktop._boundCloseExpand) {
    desktop._boundCloseExpand = true;
    desktop.addEventListener('pointerdown', (e) => {
      if (dockExpanded && !e.target.closest('.tk-window')) {
        dockExpanded = false;
        renderDock();
      }
    });
  }

  const scheduleGridReflow = () => {
    reflowGridWidgets(false);
    clearTimeout(gridResizeTimer);
    gridResizeTimer = setTimeout(() => reflowGridWidgets(true), 120);
  };
  window.addEventListener('resize', scheduleGridReflow);
  document.addEventListener('fullscreenchange', () => {
    renderDock();
    scheduleGridReflow();
  });
  reflowGridWidgets(false);

  if (clockInterval) clearInterval(clockInterval);
  clockInterval = setInterval(updateClockWidgets, 1000);

  await loadToolkitStudents();
  toolkitState.widgets.forEach(w => {
    if (['pick', 'race', 'wheel', 'seat'].includes(w.type)) {
      renderWidgetBody(w);
    }
  });
}

async function loadToolkitStudents() {
  try {
    const [stRes, skRes] = await Promise.all([
      fetch(FIREBASE_BASE_URL + '/students.json', { cache: 'no-store' }),
      fetch(FIREBASE_BASE_URL + '/skins.json', { cache: 'no-store' })
    ]);
    const stData = await stRes.json();
    const skData = await skRes.json();

    tkSkins = skData ? (Array.isArray(skData) ? skData : Object.values(skData)).filter(Boolean) : [];

    const uniqueMap = {};
    if (stData) {
      if (Array.isArray(stData)) {
        stData.forEach(s => { if (s && s.name) uniqueMap[String(s.name).trim()] = s; });
      } else {
        Object.entries(stData).forEach(([key, s]) => {
          if (!s || !s.name) return;
          const sName = String(s.name).trim();
          if (String(key).trim() === sName || !uniqueMap[sName]) {
            uniqueMap[sName] = s;
          }
        });
      }
    }
    tkStudents = Object.values(uniqueMap).sort((a, b) => (Number(a.sheet_order) || 999) - (Number(b.sheet_order) || 999));
  } catch (e) {
    console.error('툴킷 학생/스킨 데이터 로드 실패:', e);
  }
}

function getStudentAvatarUrl(student) {
  const skinId = (student && student.equipped_skin) || 'HD001';
  const skinObj = tkSkins.find(x => x && String(x.skin_id) === String(skinId));
  return (skinObj && skinObj.skin_url) ? skinObj.skin_url : 'https://drive.google.com/thumbnail?id=1uoFPxFfpUaxE3eZCbrVU8oEvQLyQTg9b&sz=w200';
}

function openToolkitBgDb() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open('learning_explorer_toolkit_bg_db', 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains('wallpapers')) {
        req.result.createObjectStore('wallpapers');
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function saveCustomBgToDb(dataUrl) {
  const db = await openToolkitBgDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('wallpapers', 'readwrite');
    tx.objectStore('wallpapers').put(dataUrl, 'custom_bg');
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

async function loadCustomBgFromDb() {
  const db = await openToolkitBgDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('wallpapers', 'readonly');
    const req = tx.objectStore('wallpapers').get('custom_bg');
    req.onsuccess = () => resolve(req.result || '');
    req.onerror = () => reject(req.error);
  });
}

async function deleteCustomBgFromDb() {
  const db = await openToolkitBgDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('wallpapers', 'readwrite');
    tx.objectStore('wallpapers').delete('custom_bg');
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

function applyToolkitSettings() {
  const settings = toolkitState.settings || {};
  const scale = FONT_SCALE_MAP[settings.fontScale] || 1.25;
  document.documentElement.style.setProperty('--tk-font-scale', scale);

  const theme = TOOLKIT_THEMES[settings.theme] || TOOLKIT_THEMES.slate;
  document.body.style.background = theme.bg;
  const isLightTheme = !settings.hasCustomBg && ['lavender', 'cream', 'sky'].includes(settings.theme);
  document.body.setAttribute('data-theme-tone', isLightTheme ? 'light' : 'dark');
  document.body.setAttribute('data-ui-theme', settings.uiTheme === 'dark' ? 'dark' : 'light');

  const bgLayer = document.getElementById('tkBgLayer');
  const bgOverlay = document.getElementById('tkBgOverlay');
  if (bgLayer && bgOverlay) {
    if (settings.hasCustomBg && customBgDataUrl) {
      bgLayer.style.backgroundImage = `url("${customBgDataUrl}")`;
      bgLayer.style.backgroundSize = 'cover';
      bgLayer.style.backgroundPosition = 'center center';
      bgLayer.style.backgroundRepeat = 'no-repeat';
      bgLayer.style.display = 'block';
      const alpha = Math.min(0.7, Math.max(0, (Number(settings.bgOverlay ?? 25) || 0) / 100));
      bgOverlay.style.background = `rgba(15, 23, 42, ${alpha})`;
      bgOverlay.style.display = 'block';
    } else {
      bgLayer.style.backgroundImage = '';
      bgLayer.style.display = 'none';
      bgOverlay.style.display = 'none';
    }
  }

  const dockWrap = document.getElementById('tkDockWrap');
  const dockToggle = document.getElementById('tkDockToggle');
  const hidden = Boolean(toolkitState.dockHidden);
  const pos = ['bottom', 'left', 'right'].includes(settings.dockPosition) ? settings.dockPosition : 'bottom';
  const rows = Number(settings.expandRows) === 1 ? 1 : 2;

  if (dockWrap) {
    dockWrap.setAttribute('data-pos', pos);
    dockWrap.setAttribute('data-rows', String(rows));
    dockWrap.setAttribute('data-expanded', dockExpanded ? 'true' : 'false');
    dockWrap.classList.toggle('collapsed', hidden);
  }
  if (dockToggle) {
    dockToggle.innerText = hidden ? '메뉴 열기' : '메뉴 숨기기';
  }
}

function renderDock() {
  const settings = toolkitState.settings || {};
  const favs = Array.isArray(settings.favorites) && settings.favorites.length > 0
    ? settings.favorites
    : DEFAULT_FAVORITES;

  const visibleTools = dockExpanded
    ? TOOLKIT_TOOLS
    : TOOLKIT_TOOLS.filter(t => favs.includes(t.type));

  const grid = document.getElementById('tkDockGrid');
  const actions = document.getElementById('tkDockActions');
  if (!grid || !actions) return;

  grid.innerHTML = visibleTools.map(t => {
    const clickFn = t.type === 'memo'
      ? 'createMemoWidget()'
      : (t.type === 'board'
        ? 'createBoardWidget()'
        : (t.type === 'qr' ? 'createQrWidget()' : `toggleWidget('${t.type}')`));
    return `
      <button class="tk-tool-btn" data-type="${t.type}" data-cat="${t.cat || 'basic'}" onclick="${clickFn}" title="${t.label}">
        ${t.multi ? '<span class="tk-plus">+</span>' : ''}
        <span class="tk-tool-ico">${TK_ICONS[t.icon || t.type] || ''}</span>
        <span>${t.label}</span>
      </button>
    `;
  }).join('');

  const isFs = Boolean(document.fullscreenElement);
  actions.innerHTML = `
    <button class="tk-tool-btn util ${dockExpanded ? 'on' : ''}" onclick="toggleDockExpand()" title="${dockExpanded ? '즐겨찾기만 보기' : '전체 도구 보기'}">
      <span class="tk-tool-ico">${TK_ICONS.grid}</span>
      <span>${dockExpanded ? '접기' : '전체'}</span>
    </button>
    <button class="tk-tool-btn util" onclick="autoArrangeWidgets()" title="열린 위젯 자동 정렬">
      <span class="tk-tool-ico">${TK_ICONS.arrange}</span>
      <span>정렬</span>
    </button>
    <button class="tk-tool-btn util" onclick="openSettingsModal()" title="툴킷 설정">
      <span class="tk-tool-ico">${TK_ICONS.settings}</span>
      <span>설정</span>
    </button>
    <button class="tk-tool-btn util ${isFs ? 'on' : ''}" onclick="toggleToolkitFullscreen()" title="전체화면 전환">
      <span class="tk-tool-ico">${TK_ICONS.fullscreen}</span>
      <span>${isFs ? '창모드' : '전체화면'}</span>
    </button>
    <button class="tk-tool-btn util" onclick="toggleToolkitDock()" title="메뉴바 숨기기">
      <span class="tk-tool-ico">${TK_ICONS.dockHide}</span>
      <span>숨김</span>
    </button>
  `;

  applyToolkitSettings();
  syncDockActiveState();
}

function autoArrangeWidgets() {
  const list = toolkitState.widgets.filter(w => !w.maximized);
  if (list.length === 0) return;

  const count = list.length;
  const cols = count === 1 ? 1 : (count <= 4 ? 2 : 3);
  const rows = Math.ceil(count / cols);

  if (isToolkitGridSnapOn()) {
    const g = getGridMetrics();
    const colBounds = Array.from({ length: cols + 1 }, (_, i) => Math.round((i * g.cols) / cols));
    const rowBounds = Array.from({ length: rows + 1 }, (_, i) => Math.round((i * g.rows) / rows));

    list.forEach((w, idx) => {
      const r = Math.floor(idx / cols);
      const c = idx % cols;
      const isLastOdd = (idx === count - 1) && (count % cols !== 0);
      const col = colBounds[c];
      const colEnd = isLastOdd ? g.cols : colBounds[c + 1];
      const row = rowBounds[r];
      const rowEnd = rowBounds[r + 1];
      const grid = {
        col: col,
        row: row,
        spanC: Math.max(1, colEnd - col),
        spanR: Math.max(1, rowEnd - row)
      };
      const px = gridToPixelRect(grid);
      w.grid = grid;
      w.x = px.x;
      w.y = px.y;
      w.w = px.w;
      w.h = px.h;
    });
  } else {
    const pos = (toolkitState.settings && toolkitState.settings.dockPosition) || 'bottom';
    const hidden = Boolean(toolkitState.dockHidden);
    const pad = 16;
    const gap = 14;
    const leftSafe = (!hidden && pos === 'left') ? 106 : pad;
    const rightSafe = (!hidden && pos === 'right') ? 106 : pad;
    const bottomSafe = (!hidden && pos === 'bottom') ? 100 : pad;

    const areaW = Math.max(320, window.innerWidth - leftSafe - rightSafe);
    const areaH = Math.max(240, window.innerHeight - pad - bottomSafe);
    const cellW = Math.floor((areaW - gap * (cols - 1)) / cols);
    const cellH = Math.floor((areaH - gap * (rows - 1)) / rows);

    list.forEach((w, idx) => {
      const r = Math.floor(idx / cols);
      const c = idx % cols;
      const isLastOdd = (idx === count - 1) && (count % cols !== 0);
      const spanCols = isLastOdd ? (cols - c) : 1;
      w.grid = null;
      w.x = leftSafe + c * (cellW + gap);
      w.y = pad + r * (cellH + gap);
      w.w = cellW * spanCols + gap * (spanCols - 1);
      w.h = cellH;
    });
  }

  saveToolkitState();
  renderAllWidgets();
}

function toggleDockExpand() {
  dockExpanded = !dockExpanded;
  renderDock();
}

function toggleToolkitFullscreen() {
  if (!document.fullscreenElement) {
    document.documentElement.requestFullscreen().catch(err => {
      console.warn('전체화면 전환 실패:', err);
    });
  } else {
    document.exitFullscreen().catch(() => {});
  }
}

function toggleToolkitDock() {
  toolkitState.dockHidden = !toolkitState.dockHidden;
  applyToolkitSettings();
  saveToolkitState();
}

// ==========================================
// 2. 상태 저장 / 불러오기 / 초기화
// ==========================================
function normalizeToolkitSettings(raw) {
  const s = Object.assign({
    fontScale: 3,
    theme: 'slate',
    uiTheme: 'light',
    dockPosition: 'bottom',
    favorites: [...DEFAULT_FAVORITES],
    expandRows: 2,
    showAvatar: true,
    soundEnabled: true,
    gridSnap: true,
    gridPreset: 'fine',
    bgOverlay: 25,
    hasCustomBg: false
  }, raw || {});
  s.showAvatar = s.showAvatar !== false;
  s.soundEnabled = s.soundEnabled !== false;
  s.gridSnap = s.gridSnap !== false;
  if (!GRID_PRESETS[s.gridPreset]) s.gridPreset = 'fine';
  if (!['light', 'dark'].includes(s.uiTheme)) s.uiTheme = 'light';

  const validTypes = TOOLKIT_TOOLS.map(t => t.type);
  s.favorites = (Array.isArray(s.favorites) ? s.favorites : DEFAULT_FAVORITES)
    .filter((t, idx, arr) => validTypes.includes(t) && arr.indexOf(t) === idx)
    .slice(0, 8);
  if (s.favorites.length === 0) s.favorites = ['clock'];
  if (!['bottom', 'left', 'right'].includes(s.dockPosition)) s.dockPosition = 'bottom';
  s.expandRows = Number(s.expandRows) === 1 ? 1 : 2;
  return s;
}

function loadToolkitState() {
  try {
    const saved = JSON.parse(localStorage.getItem(TOOLKIT_STORAGE_KEY) || 'null');
    if (saved && Array.isArray(saved.widgets)) {
      toolkitState = saved;
      toolkitState.settings = normalizeToolkitSettings(saved.settings);
      if (!toolkitState.savedData) toolkitState.savedData = {};
      if (!toolkitState.savedLayout) toolkitState.savedLayout = {};
      if (!Array.isArray(toolkitState.seatSlots)) toolkitState.seatSlots = [];
      toolkitState.widgets.forEach(w => {
        if (w.type === 'pick' && w.title === '랜덤 뽑기') w.title = '뽑기';
      });
      return;
    }
  } catch (e) {
    console.error('툴킷 상태 로드 실패:', e);
  }

  const defaultScale = FONT_SCALE_MAP[3] || 1.25;
  toolkitState = {
    topZ: 12,
    settings: normalizeToolkitSettings(),
    savedData: {},
    savedLayout: {},
    seatSlots: [],
    widgets: [
      { id: 'clock', type: 'clock', title: '디지털 시계', x: 24, y: 24, w: Math.round(340 * defaultScale), h: Math.round(170 * defaultScale), z: 10, data: {} },
      { id: 'memo_1', type: 'memo', title: '메모', x: 24, y: Math.round(24 + 170 * defaultScale + 16), w: Math.round(340 * defaultScale), h: Math.round(240 * defaultScale), z: 11, data: { text: '', color: '#FEF3C7', fontSize: 22 } }
    ]
  };
  saveToolkitState();
}

function saveToolkitState() {
  localStorage.setItem(TOOLKIT_STORAGE_KEY, JSON.stringify(toolkitState));
}

function resetToolkitLayout() {
  Object.keys(timerRuntime).forEach(id => {
    if (typeof stopTimerAlarms === 'function') stopTimerAlarms(id);
    clearInterval(timerRuntime[id].interval);
    delete timerRuntime[id];
  });

  const curSettings = normalizeToolkitSettings(toolkitState.settings);
  const curSavedData = toolkitState.savedData || {};
  const curSeatSlots = toolkitState.seatSlots || [];

  toolkitState.widgets.forEach(w => {
    if (w.type !== 'memo' && w.type !== 'board' && w.type !== 'qr') {
      curSavedData[w.type] = JSON.parse(JSON.stringify(w.data || {}));
    }
  });

  let nextDockHidden = Boolean(toolkitState.dockHidden);
  if (dockAutoHiddenByMax) {
    nextDockHidden = dockPrevHiddenBeforeMax;
    dockAutoHiddenByMax = false;
  }

  const scale = FONT_SCALE_MAP[curSettings.fontScale] || 1.25;
  const clkH = Math.round(170 * scale);
  let defaultWidgets = [
    { id: 'clock', type: 'clock', title: '디지털 시계', x: 24, y: 24, w: Math.round(340 * scale), h: clkH, z: 10, grid: null, data: {} },
    { id: 'memo_1', type: 'memo', title: '메모', x: 24, y: 24 + clkH + 16, w: Math.round(340 * scale), h: Math.round(240 * scale), z: 11, grid: null, data: { text: '', color: '#FEF3C7', fontSize: 22 } }
  ];

  if (curSettings.gridSnap !== false) {
    toolkitState.settings = curSettings;
    const g = getGridMetrics();
    const spanC = Math.max(2, Math.round(g.cols / 3));
    const clkSpanR = Math.max(1, Math.round(g.rows / 3));
    const memoSpanR = Math.max(2, Math.min(g.rows - clkSpanR, g.rows - clkSpanR - (g.rows >= 6 ? 1 : 0)));
    const clkGrid = { col: 0, row: 0, spanC: spanC, spanR: clkSpanR };
    const memoGrid = { col: 0, row: clkSpanR, spanC: spanC, spanR: memoSpanR };
    const clkPx = gridToPixelRect(clkGrid);
    const memoPx = gridToPixelRect(memoGrid);
    defaultWidgets = [
      { id: 'clock', type: 'clock', title: '디지털 시계', x: clkPx.x, y: clkPx.y, w: clkPx.w, h: clkPx.h, z: 10, grid: clkGrid, data: {} },
      { id: 'memo_1', type: 'memo', title: '메모', x: memoPx.x, y: memoPx.y, w: memoPx.w, h: memoPx.h, z: 11, grid: memoGrid, data: { text: '', color: '#FEF3C7', fontSize: 22 } }
    ];
  }

  toolkitState = {
    topZ: 12,
    dockHidden: nextDockHidden,
    settings: curSettings,
    savedData: curSavedData,
    savedLayout: {},
    seatSlots: curSeatSlots,
    widgets: defaultWidgets
  };
  saveToolkitState();
  applyToolkitSettings();
  renderAllWidgets();
}

// ==========================================
// 3. 위젯 생성 / 닫기 / 포커스 / 도크 동기화
// ==========================================
function toggleWidget(type) {
  const existing = toolkitState.widgets.find(w => w.type === type);
  if (existing) {
    bringToFront(existing.id);
    return;
  }

  const defaults = {
    clock:     { title: '디지털 시계', w: 340, h: 170, data: {} },
    timetable: { title: '시간표', w: 310, h: 460, data: { showDetail: false, periodCount: 6, bellTimes: null, days: null } },
    timer:     { title: '타이머 / 스톱워치', w: 340, h: 260, data: { mode: 'timer', totalSec: 300 } },
    dday:      { title: '디데이', w: 260, h: 190, data: { label: '종업식', targetDate: new Date().toISOString().slice(0, 10) } },
    checklist: { title: '체크리스트', w: 300, h: 320, data: { items: [] } },
    dice:      { title: '주사위', w: 240, h: 260, data: { count: 1, values: [1] } },
    qr:        { title: 'QR 코드', w: 270, h: 320, data: { url: getDefaultGameUrl() } },
    pick:      { title: '뽑기', w: 620, h: 460, data: { mode: 'home', noDup: true, excluded: [], picked: [], lastWinner: '', showFilter: false, capsuleOrder: [], capsuleOpened: [], capsuleShuffled: false } },
    race:      { title: '핀볼 레이스', w: 660, h: 540, data: { excluded: [], weights: {}, targetRank: '1', winner: '', results: [], showFilter: false } },
    wheel:     { title: '돌림판', w: 380, h: 430, data: { itemsText: '발표 1\n발표 2\n보너스!\n한 번 더!', angle: 0, winner: '', showEdit: false } },
    seat:      { title: '자리 바꾸기', w: 660, h: 480, data: { layoutMode: 'group', groupCount: 3, lineCount: 5, rowCount: 6, revealMode: 'instant', seats: [], activeSeats: [], lockedIdx: [] } },
    plaza:     { title: '길드 광장 (출석)', w: 720, h: 460, data: {} }
  };

  const cfg = defaults[type];
  if (!cfg) return;

  const scale = FONT_SCALE_MAP[(toolkitState.settings && toolkitState.settings.fontScale) || 3] || 1.25;
  const offset = (toolkitState.widgets.length % 6) * 28;
  const savedLayout = (toolkitState.savedLayout && toolkitState.savedLayout[type]) || null;
  const savedData = (toolkitState.savedData && toolkitState.savedData[type]) || null;

  const savedGrid = (savedLayout && savedLayout.grid && isToolkitGridSnapOn())
    ? Object.assign({}, savedLayout.grid)
    : null;
  const initRect = savedGrid
    ? gridToPixelRect(savedGrid)
    : {
        x: savedLayout ? savedLayout.x : (40 + offset),
        y: savedLayout ? savedLayout.y : (40 + offset),
        w: savedLayout ? savedLayout.w : Math.round(cfg.w * scale),
        h: savedLayout ? savedLayout.h : Math.round(cfg.h * scale)
      };

  toolkitState.topZ += 1;
  toolkitState.widgets.push({
    id: type,
    type: type,
    title: cfg.title,
    x: initRect.x,
    y: initRect.y,
    w: initRect.w,
    h: initRect.h,
    z: toolkitState.topZ,
    grid: savedGrid,
    data: savedData ? JSON.parse(JSON.stringify(savedData)) : cfg.data
  });

  saveToolkitState();
  renderAllWidgets();
}

function createMemoWidget() {
  const scale = FONT_SCALE_MAP[(toolkitState.settings && toolkitState.settings.fontScale) || 3] || 1.25;
  const offset = (toolkitState.widgets.length % 6) * 26;
  const memoId = 'memo_' + Date.now();
  toolkitState.topZ += 1;
  toolkitState.widgets.push({
    id: memoId,
    type: 'memo',
    title: '메모',
    x: 60 + offset,
    y: 60 + offset,
    w: Math.round(320 * scale),
    h: Math.round(240 * scale),
    z: toolkitState.topZ,
    data: { text: '', color: '#FEF3C7', fontSize: 22 }
  });
  saveToolkitState();
  renderAllWidgets();
}

function createBoardWidget() {
  const scale = FONT_SCALE_MAP[(toolkitState.settings && toolkitState.settings.fontScale) || 3] || 1.25;
  const offset = (toolkitState.widgets.length % 6) * 26;
  const boardId = 'board_' + Date.now();
  toolkitState.topZ += 1;
  toolkitState.widgets.push({
    id: boardId,
    type: 'board',
    title: '칠판 판서',
    x: 80 + offset,
    y: 40 + offset,
    w: Math.round(540 * scale),
    h: Math.round(380 * scale),
    z: toolkitState.topZ,
    data: { html: '', fontSize: 60 }
  });
  saveToolkitState();
  renderAllWidgets();
}

function createQrWidget() {
  const scale = FONT_SCALE_MAP[(toolkitState.settings && toolkitState.settings.fontScale) || 3] || 1.25;
  const offset = (toolkitState.widgets.length % 6) * 26;
  const qrId = 'qr_' + Date.now();
  toolkitState.topZ += 1;
  toolkitState.widgets.push({
    id: qrId,
    type: 'qr',
    title: 'QR 코드',
    x: 70 + offset,
    y: 50 + offset,
    w: Math.round(280 * scale),
    h: Math.round(330 * scale),
    z: toolkitState.topZ,
    data: { url: getDefaultGameUrl(), label: '배움 원정대 접속' }
  });
  saveToolkitState();
  renderAllWidgets();
}

function closeWidget(id) {
  if (timerRuntime[id]) {
    if (typeof stopTimerAlarms === 'function') stopTimerAlarms(id);
    clearInterval(timerRuntime[id].interval);
    delete timerRuntime[id];
  }
  if (typeof stopPinballRace === 'function') {
    stopPinballRace(id);
  }
  if (typeof stopToolkitPlaza === 'function') {
    stopToolkitPlaza(id);
  }
  const hadMax = toolkitState.widgets.some(w => w.maximized);
  const target = toolkitState.widgets.find(w => w.id === id);
  if (target && target.type !== 'memo' && target.type !== 'board' && target.type !== 'qr') {
    if (!toolkitState.savedData) toolkitState.savedData = {};
    if (!toolkitState.savedLayout) toolkitState.savedLayout = {};
    toolkitState.savedData[target.type] = JSON.parse(JSON.stringify(target.data || {}));
    toolkitState.savedLayout[target.type] = {
      x: target.x,
      y: target.y,
      w: target.w,
      h: target.h,
      grid: target.grid ? Object.assign({}, target.grid) : null
    };
  }
  toolkitState.widgets = toolkitState.widgets.filter(w => w.id !== id);
  syncDockWithMaximize(hadMax);
  saveToolkitState();
  renderAllWidgets();
}

function getEffectiveZ(w) {
  if (w.maximized) {
    return 9500;
  }
  if (w.pinned) {
    return 8500 + (Number(w.z) % 400);
  }
  return Math.min(8400, Number(w.z) || 10);
}

function syncActiveWindowState() {
  let topId = null;
  let maxZ = -1;
  toolkitState.widgets.forEach(w => {
    if (w.maximized) return;
    const z = getEffectiveZ(w);
    if (z >= maxZ) {
      maxZ = z;
      topId = w.id;
    }
  });
  toolkitState.widgets.forEach(w => {
    const el = document.getElementById('win_' + w.id);
    if (el) el.classList.toggle('is-active', !w.maximized && w.id === topId);
  });
}

function bringToFront(id) {
  const w = toolkitState.widgets.find(x => x.id === id);
  if (!w) return;
  toolkitState.topZ += 1;
  if (toolkitState.topZ > 8400) toolkitState.topZ = 100;
  w.z = toolkitState.topZ;
  const el = document.getElementById('win_' + id);
  if (el) el.style.zIndex = getEffectiveZ(w);
  syncActiveWindowState();
  saveToolkitState();
}

function togglePinWidget(id) {
  const w = toolkitState.widgets.find(x => x.id === id);
  if (!w) return;
  w.pinned = !w.pinned;
  saveToolkitState();
  renderAllWidgets();
}

function syncDockWithMaximize(hadMax) {
  const hasMax = toolkitState.widgets.some(x => x.maximized);
  if (!hadMax && hasMax) {
    // 최대화 진입: 원래 숨김 상태를 기억하고 열려 있던 독만 자동 숨김
    dockPrevHiddenBeforeMax = Boolean(toolkitState.dockHidden);
    if (!toolkitState.dockHidden) {
      toolkitState.dockHidden = true;
      dockAutoHiddenByMax = true;
    } else {
      dockAutoHiddenByMax = false;
    }
    applyToolkitSettings();
  } else if (hadMax && !hasMax) {
    // 모든 최대화 해제/닫기: 자동으로 숨겼던 경우에만 원래 상태로 복귀
    if (dockAutoHiddenByMax) {
      toolkitState.dockHidden = dockPrevHiddenBeforeMax;
      dockAutoHiddenByMax = false;
      applyToolkitSettings();
    }
  }
}

function toggleMaximizeWidget(id) {
  const w = toolkitState.widgets.find(x => x.id === id);
  if (!w) return;
  const hadMax = toolkitState.widgets.some(x => x.maximized);
  w.maximized = !w.maximized;
  syncDockWithMaximize(hadMax);
  saveToolkitState();
  renderAllWidgets();
}

function syncDockActiveState() {
  const openTypes = new Set(toolkitState.widgets.map(w => w.type));
  document.querySelectorAll('.tk-tool-btn').forEach(btn => {
    const t = btn.getAttribute('data-type');
    btn.classList.toggle('active', openTypes.has(t));
  });
}

// ==========================================
// 4. 위젯 렌더링 및 드래그·리사이즈
// ==========================================
function renderAllWidgets() {
  const desktop = document.getElementById('tkDesktop');
  desktop.innerHTML = '';

  toolkitState.widgets.forEach(w => {
    // 모든 위젯 창 프레임을 전역 라이트/다크 위젯 테마에 일괄 연동
    const isDarkWin = false;
    const win = document.createElement('div');
    win.className = 'tk-window' + (w.maximized ? ' maximized' : '') + (isDarkWin ? ' is-dark' : '');
    win.id = 'win_' + w.id;

    if (w.maximized) {
      win.style.left = '0px';
      win.style.top = '0px';
      win.style.width = '100%';
      win.style.height = '100%';
    } else {
      win.style.left = w.x + 'px';
      win.style.top = w.y + 'px';
      win.style.width = w.w + 'px';
      win.style.height = w.h + 'px';
    }
    win.style.zIndex = getEffectiveZ(w);

    win.innerHTML = `
      <div class="tk-win-header">
        <span class="tk-win-title">${w.title}</span>
        <div class="tk-win-actions">
          <span class="tk-win-extra" id="hdr_extra_${w.id}" style="display:inline-flex; align-items:center; gap:3px;"></span>
          <button class="tk-win-icon-btn ${w.pinned ? 'active' : ''}" onclick="togglePinWidget('${w.id}')" title="항상 위 고정">
            ${TK_ICONS.pin}
          </button>
          <button class="tk-win-icon-btn ${w.maximized ? 'active' : ''}" onclick="toggleMaximizeWidget('${w.id}')" title="${w.maximized ? '원래 크기' : '최대화'}">
            ${w.maximized ? TK_ICONS.restore : TK_ICONS.maximize}
          </button>
          <button class="tk-win-icon-btn close" onclick="closeWidget('${w.id}')" title="닫기">
            ${TK_ICONS.close}
          </button>
        </div>
      </div>
      <div class="tk-win-body" id="body_${w.id}"></div>
      ${w.maximized ? '' : `
        <div class="tk-resize-corner nw" data-dir="nw" title="크기 조절"></div>
        <div class="tk-resize-corner ne" data-dir="ne" title="크기 조절"></div>
        <div class="tk-resize-corner sw" data-dir="sw" title="크기 조절"></div>
        <div class="tk-resize-corner se" data-dir="se" title="크기 조절"></div>
      `}
    `;

    win.addEventListener('pointerdown', () => bringToFront(w.id));
    attachDragAndResize(win, w);
    desktop.appendChild(win);
    renderWidgetBody(w);
  });

  syncDockActiveState();
  syncActiveWindowState();
}

function isToolkitGridSnapOn() {
  return !(toolkitState.settings && toolkitState.settings.gridSnap === false);
}

function getGridMetrics() {
  const settings = toolkitState.settings || {};
  const preset = GRID_PRESETS[settings.gridPreset] || GRID_PRESETS.fine;
  const pos = ['bottom', 'left', 'right'].includes(settings.dockPosition) ? settings.dockPosition : 'bottom';
  const pad = 16;
  const gap = 10;
  // 즐겨찾기 1줄 독 영역 + 16px 균형 간격(하단 100px, 좌·우 106px) 상시 확보
  const left = pos === 'left' ? 106 : pad;
  const right = pos === 'right' ? 106 : pad;
  const bottom = pos === 'bottom' ? 100 : pad;
  const top = pad;

  const areaW = Math.max(320, window.innerWidth - left - right);
  const areaH = Math.max(240, window.innerHeight - top - bottom);
  const cellW = (areaW - gap * (preset.cols - 1)) / preset.cols;
  const cellH = (areaH - gap * (preset.rows - 1)) / preset.rows;

  return { cols: preset.cols, rows: preset.rows, left, top, areaW, areaH, gap, cellW, cellH };
}

function gridToPixelRect(grid) {
  const g = getGridMetrics();
  const spanC = Math.min(g.cols, Math.max(1, Math.round(Number(grid.spanC) || 1)));
  const spanR = Math.min(g.rows, Math.max(1, Math.round(Number(grid.spanR) || 1)));
  const col = Math.min(g.cols - spanC, Math.max(0, Math.round(Number(grid.col) || 0)));
  const row = Math.min(g.rows - spanR, Math.max(0, Math.round(Number(grid.row) || 0)));

  // 창을 작게 줄여도 최소 규격(210x150)과 안전 영역 이탈을 방어 (원본 grid 칸 수는 보존)
  const rawW = Math.round(spanC * g.cellW + (spanC - 1) * g.gap);
  const rawH = Math.round(spanR * g.cellH + (spanR - 1) * g.gap);
  const w = Math.min(Math.max(210, g.areaW), Math.max(210, rawW));
  const h = Math.min(Math.max(150, g.areaH), Math.max(150, rawH));
  const rawX = Math.round(g.left + col * (g.cellW + g.gap));
  const rawY = Math.round(g.top + row * (g.cellH + g.gap));

  return {
    x: Math.max(g.left, Math.min(Math.max(g.left, g.left + g.areaW - w), rawX)),
    y: Math.max(g.top, Math.min(Math.max(g.top, g.top + g.areaH - h), rawY)),
    w: w,
    h: h
  };
}

function snapRectToGrid(x, y, w, h) {
  const g = getGridMetrics();
  // 12x6 등 작은 격자에서도 위젯 최소 크기(210x150) 미만으로 줄어들지 않도록 방어
  const minCols = Math.max(1, Math.min(g.cols, Math.ceil((210 + g.gap) / (g.cellW + g.gap))));
  const minRows = Math.max(1, Math.min(g.rows, Math.ceil((150 + g.gap) / (g.cellH + g.gap))));

  const spanC = Math.min(g.cols, Math.max(minCols, Math.round((w + g.gap) / (g.cellW + g.gap))));
  const spanR = Math.min(g.rows, Math.max(minRows, Math.round((h + g.gap) / (g.cellH + g.gap))));
  const col = Math.min(g.cols - spanC, Math.max(0, Math.round((x - g.left) / (g.cellW + g.gap))));
  const row = Math.min(g.rows - spanR, Math.max(0, Math.round((y - g.top) / (g.cellH + g.gap))));

  const grid = { col, row, spanC, spanR };
  const px = gridToPixelRect(grid);
  return { x: px.x, y: px.y, w: px.w, h: px.h, grid: grid };
}

function reflowGridWidgets(rerenderCanvas = true) {
  if (!isToolkitGridSnapOn()) return;
  let changed = false;
  toolkitState.widgets.forEach(w => {
    if (w.maximized || !w.grid) return;
    const px = gridToPixelRect(w.grid);
    if (w.x !== px.x || w.y !== px.y || w.w !== px.w || w.h !== px.h) {
      w.x = px.x;
      w.y = px.y;
      w.w = px.w;
      w.h = px.h;
      changed = true;
    }
    const win = document.getElementById('win_' + w.id);
    if (win) {
      win.style.left = w.x + 'px';
      win.style.top = w.y + 'px';
      win.style.width = w.w + 'px';
      win.style.height = w.h + 'px';
    }
    positionWidgetExternalPanel(w);
    if (rerenderCanvas && ['wheel', 'race', 'dice'].includes(w.type)) {
      renderWidgetBody(w);
    } else if (!rerenderCanvas && w.type === 'race' && typeof syncPinballViewport === 'function') {
      syncPinballViewport(w);
    }
  });
  if (changed) saveToolkitState();
}

function resnapAllWidgetsToGrid() {
  if (!isToolkitGridSnapOn()) return;
  toolkitState.widgets.forEach(w => {
    if (w.maximized || !w.grid) return;
    const snapped = snapRectToGrid(w.x, w.y, w.w, w.h);
    w.x = snapped.x;
    w.y = snapped.y;
    w.w = snapped.w;
    w.h = snapped.h;
    w.grid = snapped.grid;
  });
  saveToolkitState();
  renderAllWidgets();
}

function showGridGuide(rect) {
  const ov = document.getElementById('tkGridOverlay');
  const gh = document.getElementById('tkGridGhost');
  const g = getGridMetrics();
  if (ov) {
    ov.style.left = g.left + 'px';
    ov.style.top = g.top + 'px';
    ov.style.width = g.areaW + 'px';
    ov.style.height = g.areaH + 'px';
    ov.style.gap = g.gap + 'px';
    ov.style.gridTemplateColumns = `repeat(${g.cols}, 1fr)`;
    ov.style.gridTemplateRows = `repeat(${g.rows}, 1fr)`;
    const total = g.cols * g.rows;
    if (ov.childElementCount !== total) {
      ov.innerHTML = Array.from({ length: total }, () => '<div class="tk-grid-cell"></div>').join('');
    }
    ov.classList.add('show');
  }
  if (gh && rect) {
    gh.style.left = rect.x + 'px';
    gh.style.top = rect.y + 'px';
    gh.style.width = rect.w + 'px';
    gh.style.height = rect.h + 'px';
    gh.classList.add('show');
  }
}

function hideGridGuide() {
  const ov = document.getElementById('tkGridOverlay');
  const gh = document.getElementById('tkGridGhost');
  if (ov) ov.classList.remove('show');
  if (gh) gh.classList.remove('show');
}

function attachDragAndResize(win, w) {
  const header = win.querySelector('.tk-win-header');
  const resizeCorners = win.querySelectorAll('.tk-resize-corner');

  header.addEventListener('pointerdown', (e) => {
    if (w.maximized) return;
    if (e.target.closest('button, input, select, textarea')) return;
    e.preventDefault();
    const startX = e.clientX;
    const startY = e.clientY;
    const origX = w.x;
    const origY = w.y;
    let pendingGridRect = null;

    const onMove = (ev) => {
      const maxX = Math.max(0, window.innerWidth - 100);
      const maxY = Math.max(0, window.innerHeight - 60);
      let nx = Math.min(maxX, Math.max(0, origX + (ev.clientX - startX)));
      let ny = Math.min(maxY, Math.max(0, origY + (ev.clientY - startY)));
      let snapped = false;

      if (isToolkitGridSnapOn() && !ev.shiftKey) {
        pendingGridRect = snapRectToGrid(nx, ny, w.w, w.h);
        showGridGuide(pendingGridRect);
      } else {
        pendingGridRect = null;
        hideGridGuide();
        // 그리드 OFF 시 기존 12px 가장자리·위젯 자석 스냅 유지
        if (!ev.shiftKey) {
          const SNAP = 12;
          const GAP = 14;
          const EDGE = 16;
          const targetsX = [EDGE, window.innerWidth - EDGE - w.w];
          const targetsY = [EDGE, window.innerHeight - EDGE - w.h];

          toolkitState.widgets.forEach(o => {
            if (o.id === w.id || o.maximized) return;
            targetsX.push(o.x, o.x + o.w + GAP, o.x - w.w - GAP, o.x + o.w - w.w);
            targetsY.push(o.y, o.y + o.h + GAP, o.y - w.h - GAP, o.y + o.h - w.h);
          });

          for (const tx of targetsX) {
            if (Math.abs(nx - tx) <= SNAP) { nx = tx; snapped = true; break; }
          }
          for (const ty of targetsY) {
            if (Math.abs(ny - ty) <= SNAP) { ny = ty; snapped = true; break; }
          }
        }
      }

      w.x = Math.min(maxX, Math.max(0, Math.round(nx)));
      w.y = Math.min(maxY, Math.max(0, Math.round(ny)));
      win.style.left = w.x + 'px';
      win.style.top = w.y + 'px';
      win.classList.toggle('snapping', snapped);
      positionWidgetExternalPanel(w);
    };

    const onUp = () => {
      win.classList.remove('snapping');
      hideGridGuide();
      if (pendingGridRect) {
        const sizeChanged = w.w !== pendingGridRect.w || w.h !== pendingGridRect.h;
        w.x = pendingGridRect.x;
        w.y = pendingGridRect.y;
        w.w = pendingGridRect.w;
        w.h = pendingGridRect.h;
        w.grid = pendingGridRect.grid;
        win.style.left = w.x + 'px';
        win.style.top = w.y + 'px';
        win.style.width = w.w + 'px';
        win.style.height = w.h + 'px';
        positionWidgetExternalPanel(w);
        if (sizeChanged && ['wheel', 'race', 'dice'].includes(w.type)) {
          renderWidgetBody(w);
        }
      } else {
        w.grid = null;
      }
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      saveToolkitState();
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  });

  resizeCorners.forEach(corner => {
    corner.addEventListener('pointerdown', (e) => {
      if (w.maximized) return;
      e.preventDefault();
      e.stopPropagation();
      const dir = corner.dataset.dir || 'se';
      const startX = e.clientX;
      const startY = e.clientY;
      const origX = w.x;
      const origY = w.y;
      const origW = w.w;
      const origH = w.h;
      const minW = 210;
      const minH = 150;
      let pendingGridRect = null;
      corner.classList.add('dragging');

      const onMove = (ev) => {
        const dx = ev.clientX - startX;
        const dy = ev.clientY - startY;
        let nx = origX;
        let ny = origY;
        let nw = origW;
        let nh = origH;

        if (dir.includes('e')) {
          nw = Math.max(minW, Math.min(window.innerWidth - origX, origW + dx));
        }
        if (dir.includes('w')) {
          const rightEdge = origX + origW;
          nx = Math.max(0, Math.min(rightEdge - minW, origX + dx));
          nw = rightEdge - nx;
        }
        if (dir.includes('s')) {
          nh = Math.max(minH, Math.min(window.innerHeight - origY, origH + dy));
        }
        if (dir.includes('n')) {
          const bottomEdge = origY + origH;
          ny = Math.max(0, Math.min(bottomEdge - minH, origY + dy));
          nh = bottomEdge - ny;
        }

        w.x = Math.round(nx);
        w.y = Math.round(ny);
        w.w = Math.round(nw);
        w.h = Math.round(nh);
        win.style.left = w.x + 'px';
        win.style.top = w.y + 'px';
        win.style.width = w.w + 'px';
        win.style.height = w.h + 'px';

        if (isToolkitGridSnapOn() && !ev.shiftKey) {
          pendingGridRect = snapRectToGrid(w.x, w.y, w.w, w.h);
          showGridGuide(pendingGridRect);
        } else {
          pendingGridRect = null;
          hideGridGuide();
        }

        if (w.type === 'dice' && !w._rolling) {
          renderWidgetBody(w);
        }
        if (w.type === 'race' && typeof syncPinballViewport === 'function') {
          syncPinballViewport(w);
        }
        positionWidgetExternalPanel(w);
      };

      const onUp = () => {
        corner.classList.remove('dragging');
        hideGridGuide();
        if (pendingGridRect) {
          w.x = pendingGridRect.x;
          w.y = pendingGridRect.y;
          w.w = pendingGridRect.w;
          w.h = pendingGridRect.h;
          w.grid = pendingGridRect.grid;
          win.style.left = w.x + 'px';
          win.style.top = w.y + 'px';
          win.style.width = w.w + 'px';
          win.style.height = w.h + 'px';
          positionWidgetExternalPanel(w);
        } else {
          w.grid = null;
        }
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        if (['wheel', 'race', 'dice'].includes(w.type)) renderWidgetBody(w);
        saveToolkitState();
      };

      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
    });
  });
}

function positionWidgetExternalPanel(w) {
  const panel = document.getElementById('tkExt_' + w.id);
  if (!panel) return;
  const defW = Number(panel.dataset.defW) || 320;
  const defH = Number(panel.dataset.defH) || 380;
  const panelW = Math.max(240, Number(w.data.extW) || defW);
  const panelH = Math.max(240, Number(w.data.extH) || defH);
  panel.style.width = panelW + 'px';
  panel.style.height = panelH + 'px';

  if (w.maximized) {
    panel.style.left = Math.max(12, window.innerWidth - panelW - 18) + 'px';
    panel.style.top = '54px';
    return;
  }
  const rightPos = w.x + w.w + 12;
  const left = (rightPos + panelW <= window.innerWidth - 10)
    ? rightPos
    : Math.max(10, w.x - panelW - 12);
  const top = Math.min(window.innerHeight - panelH - 12, Math.max(12, w.y));
  panel.style.left = left + 'px';
  panel.style.top = top + 'px';
}

function syncWidgetExternalPanel(w, opts) {
  const old = document.getElementById('tkExt_' + w.id);
  if (old) old.remove();
  if (!opts || !opts.open) return;

  const desktop = document.getElementById('tkDesktop');
  if (!desktop) return;

  const resizeIcon = (typeof TK_ICONS !== 'undefined' && TK_ICONS.resize) ? TK_ICONS.resize : '';
  const panel = document.createElement('div');
  panel.id = 'tkExt_' + w.id;
  panel.className = 'tk-ext-panel';
  panel.dataset.defW = String(opts.defaultW || 320);
  panel.dataset.defH = String(opts.defaultH || 380);
  panel.addEventListener('pointerdown', e => e.stopPropagation());

  panel.innerHTML = `
    <div class="tk-ext-head">
      <span>${escapeTkHtml(opts.title || '설정')}</span>
      <button class="tk-win-close" onclick="${opts.onCloseCode}">&times;</button>
    </div>
    <div class="tk-ext-body">
      ${opts.html}
    </div>
    <div class="tk-resize-handle" title="설정창 크기 조절">${resizeIcon}</div>
  `;
  desktop.appendChild(panel);

  const handle = panel.querySelector('.tk-resize-handle');
  if (handle) {
    handle.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      const startX = e.clientX;
      const startY = e.clientY;
      const origW = panel.offsetWidth;
      const origH = panel.offsetHeight;

      const onMove = (ev) => {
        w.data.extW = Math.min(window.innerWidth - 40, Math.max(240, origW + (ev.clientX - startX)));
        w.data.extH = Math.min(window.innerHeight - 40, Math.max(240, origH + (ev.clientY - startY)));
        panel.style.width = w.data.extW + 'px';
        panel.style.height = w.data.extH + 'px';
      };
      const onUp = () => {
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        saveToolkitState();
      };
      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
    });
  }

  if (typeof opts.onMount === 'function') {
    opts.onMount(panel);
  }
  positionWidgetExternalPanel(w);
}

function renderWidgetBody(w) {
  const body = document.getElementById('body_' + w.id);
  if (!body) return;

  if (w.type === 'clock') renderClockBody(w, body);
  else if (w.type === 'timetable') renderTimetableBody(w, body);
  else if (w.type === 'timer') renderTimerBody(w, body);
  else if (w.type === 'memo') renderMemoBody(w, body);
  else if (w.type === 'dday') renderDdayBody(w, body);
  else if (w.type === 'checklist') renderChecklistBody(w, body);
  else if (w.type === 'dice') renderDiceBody(w, body);
  else if (w.type === 'qr') renderQrBody(w, body);
  else if (w.type === 'board') renderBoardBody(w, body);
  else if (w.type === 'pick') renderPickBody(w, body);
  else if (w.type === 'race') renderRaceBody(w, body);
  else if (w.type === 'wheel') renderWheelBody(w, body);
  else if (w.type === 'seat') renderSeatBody(w, body);
  else if (w.type === 'plaza') renderPlazaWidgetBody(w, body);
}

// 기본 위젯 구현부는 js_toolkit_basic.js로 분리됨

// ==========================================
// 6. 기본 설정 모달 (독 위치 · 줄 수 · 즐겨찾기 · 글자 크기 · 배경)
// ==========================================
function openSettingsModal() {
  renderSettingsModal();
  document.getElementById('tkSettingsModal').style.display = 'flex';
}

function closeSettingsModal() {
  document.getElementById('tkSettingsModal').style.display = 'none';
}

function renderSettingsModal() {
  const settings = normalizeToolkitSettings(toolkitState.settings);
  toolkitState.settings = settings;

  const posMap = [
    { key: 'bottom', label: '하단' },
    { key: 'left',   label: '좌측' },
    { key: 'right',  label: '우측' }
  ];
  document.getElementById('tkDockPosBtns').innerHTML = posMap.map(p =>
    `<button class="tk-seg-btn ${settings.dockPosition === p.key ? 'active' : ''}" onclick="setDockPosition('${p.key}')">${p.label}</button>`
  ).join('');

  document.getElementById('tkExpandRowBtns').innerHTML = [1, 2].map(r =>
    `<button class="tk-seg-btn ${settings.expandRows === r ? 'active' : ''}" onclick="setDockExpandRows(${r})">${r}줄로 펼치기</button>`
  ).join('');

  const favs = settings.favorites || [];
  document.getElementById('tkFavCount').innerText = `${favs.length} / 8`;
  document.getElementById('tkFavBtns').innerHTML = TOOLKIT_TOOLS.map(t => {
    const isFav = favs.includes(t.type);
    return `<button class="tk-fav-chip ${isFav ? 'active' : ''}" onclick="toggleFavoriteTool('${t.type}')">${t.label}</button>`;
  }).join('');

  const uiThemeEl = document.getElementById('tkUiThemeBtns');
  if (uiThemeEl) {
    const isDark = settings.uiTheme === 'dark';
    uiThemeEl.innerHTML = `
      <button class="tk-seg-btn ${!isDark ? 'active' : ''}" onclick="setToolkitUiTheme('light')">라이트 (화이트)</button>
      <button class="tk-seg-btn ${isDark ? 'active' : ''}" onclick="setToolkitUiTheme('dark')">다크 (슬레이트)</button>
    `;
  }

  const avEl = document.getElementById('tkAvatarModeBtns');
  if (avEl) {
    const avOn = settings.showAvatar !== false;
    avEl.innerHTML = `
      <button class="tk-seg-btn ${avOn ? 'active' : ''}" onclick="setShowAvatar(true)">ON (아바타·칭호 + 이름)</button>
      <button class="tk-seg-btn ${!avOn ? 'active' : ''}" onclick="setShowAvatar(false)">OFF (이름만 크게)</button>
    `;
  }

  const sndEl = document.getElementById('tkSoundModeBtns');
  if (sndEl) {
    const sndOn = settings.soundEnabled !== false;
    sndEl.innerHTML = `
      <button class="tk-seg-btn ${sndOn ? 'active' : ''}" onclick="setToolkitSound(true)">ON (효과음 켜기)</button>
      <button class="tk-seg-btn ${!sndOn ? 'active' : ''}" onclick="setToolkitSound(false)">OFF (무음)</button>
    `;
  }

  const gridSnapEl = document.getElementById('tkGridSnapBtns');
  const gridPresetEl = document.getElementById('tkGridPresetBtns');
  const gridOn = settings.gridSnap !== false;
  if (gridSnapEl) {
    gridSnapEl.innerHTML = `
      <button class="tk-seg-btn ${gridOn ? 'active' : ''}" onclick="setToolkitGridSnap(true)">ON (격자에 맞추기)</button>
      <button class="tk-seg-btn ${!gridOn ? 'active' : ''}" onclick="setToolkitGridSnap(false)">OFF (자유 배치)</button>
    `;
  }
  if (gridPresetEl) {
    gridPresetEl.style.display = gridOn ? 'flex' : 'none';
    gridPresetEl.innerHTML = Object.entries(GRID_PRESETS).map(([key, p]) =>
      `<button class="tk-seg-btn ${settings.gridPreset === key ? 'active' : ''}" onclick="setToolkitGridPreset('${key}')">${p.label}</button>`
    ).join('');
  }

  let fHtml = '';
  for (let lv = 1; lv <= 5; lv++) {
    const active = Number(settings.fontScale) === lv;
    fHtml += `<button class="tk-seg-btn ${active ? 'active' : ''}" onclick="setFontScale(${lv})">${lv}단계</button>`;
  }
  document.getElementById('tkFontScaleBtns').innerHTML = fHtml;

  document.getElementById('tkThemeBtns').innerHTML = Object.entries(TOOLKIT_THEMES).map(([key, t]) => {
    const active = !settings.hasCustomBg && settings.theme === key ? 'active' : '';
    return `<button class="tk-theme-btn ${active}" style="background:${t.bg}; color:${t.text};" onclick="setToolkitTheme('${key}')">${t.name}</button>`;
  }).join('');

  const clearBtn = document.getElementById('tkBgClearBtn');
  const ovRow = document.getElementById('tkBgOverlayRow');
  const ovRange = document.getElementById('tkBgOverlayRange');
  const ovVal = document.getElementById('tkBgOverlayVal');
  const hasImg = Boolean(settings.hasCustomBg && customBgDataUrl);

  if (clearBtn) clearBtn.style.display = hasImg ? 'inline-block' : 'none';
  if (ovRow) ovRow.style.display = hasImg ? 'flex' : 'none';
  if (ovRange && ovVal) {
    const pct = Number(settings.bgOverlay ?? 25) || 0;
    ovRange.value = pct;
    ovVal.innerText = pct + '%';
  }
}

function setDockPosition(pos) {
  toolkitState.settings.dockPosition = pos;
  saveToolkitState();
  renderDock();
  reflowGridWidgets(true);
  renderSettingsModal();
}

function setDockExpandRows(rows) {
  toolkitState.settings.expandRows = rows;
  saveToolkitState();
  renderDock();
  renderSettingsModal();
}

function toggleFavoriteTool(type) {
  const favs = toolkitState.settings.favorites || [];
  const idx = favs.indexOf(type);
  if (idx > -1) {
    if (favs.length <= 1) return;
    favs.splice(idx, 1);
  } else {
    if (favs.length >= 8) {
      const cntEl = document.getElementById('tkFavCount');
      if (cntEl) {
        cntEl.innerText = '최대 8개까지 선택 가능';
        cntEl.style.color = '#DC2626';
        setTimeout(() => { renderSettingsModal(); }, 1200);
      }
      return;
    }
    favs.push(type);
  }
  toolkitState.settings.favorites = favs;
  saveToolkitState();
  renderDock();
  renderSettingsModal();
}

function setShowAvatar(show) {
  toolkitState.settings.showAvatar = Boolean(show);
  saveToolkitState();
  renderSettingsModal();
  toolkitState.widgets.forEach(w => {
    if (w.type === 'pick') renderWidgetBody(w);
  });
}

function isToolkitSoundOn() {
  return !(toolkitState.settings && toolkitState.settings.soundEnabled === false);
}

function setToolkitSound(on) {
  toolkitState.settings.soundEnabled = Boolean(on);
  saveToolkitState();
  renderSettingsModal();
  if (on) playToolkitSfx('pop');
}

function setToolkitGridSnap(on) {
  toolkitState.settings.gridSnap = Boolean(on);
  saveToolkitState();
  renderSettingsModal();
}

function setToolkitGridPreset(presetKey) {
  if (!GRID_PRESETS[presetKey]) return;
  toolkitState.settings.gridPreset = presetKey;
  saveToolkitState();
  resnapAllWidgetsToGrid();
  renderSettingsModal();
}

function playToolkitSfx(kind) {
  if (!isToolkitSoundOn()) return;
  try {
    const ctx = typeof getTimerAudioCtx === 'function' ? getTimerAudioCtx() : null;
    if (!ctx) return;
    const now = ctx.currentTime;

    const note = (freq, offset, dur, wave = 'sine', peak = 0.2, endFreq = null) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = wave;
      osc.frequency.setValueAtTime(freq, now + offset);
      if (endFreq) {
        osc.frequency.exponentialRampToValueAtTime(endFreq, now + offset + dur);
      }
      gain.gain.setValueAtTime(0.001, now + offset);
      gain.gain.exponentialRampToValueAtTime(peak, now + offset + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.001, now + offset + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + offset);
      osc.stop(now + offset + dur + 0.02);
    };

    if (kind === 'tick') {
      note(920, 0, 0.045, 'triangle', 0.14, 620);
    } else if (kind === 'pop') {
      note(520, 0, 0.08, 'sine', 0.18, 780);
    } else if (kind === 'countdown') {
      note(660, 0, 0.14, 'triangle', 0.22);
    } else if (kind === 'shuffle') {
      [0, 0.09, 0.18, 0.27, 0.36].forEach((t, i) => {
        note(440 + i * 55, t, 0.06, 'triangle', 0.13);
      });
    } else if (kind === 'fanfare') {
      // 밝은 4음 상승 팡파레 (C5 - E5 - G5 - C6)
      note(523.25, 0.00, 0.14, 'triangle', 0.22);
      note(659.25, 0.10, 0.14, 'triangle', 0.22);
      note(783.99, 0.20, 0.16, 'triangle', 0.24);
      note(1046.50, 0.31, 0.45, 'triangle', 0.26);
      note(523.25, 0.31, 0.42, 'sine', 0.14);
    }
  } catch (e) {
    console.warn('효과음 재생 불가:', e);
  }
}

function setFontScale(level) {
  if (!toolkitState.settings) toolkitState.settings = {};
  const prevLevel = Number(toolkitState.settings.fontScale) || 3;
  const prevScale = FONT_SCALE_MAP[prevLevel] || 1.25;
  const nextScale = FONT_SCALE_MAP[level] || 1.25;
  const ratio = nextScale / prevScale;

  toolkitState.widgets.forEach(w => {
    w.w = Math.max(210, Math.round(w.w * ratio));
    w.h = Math.max(150, Math.round(w.h * ratio));
  });

  toolkitState.settings.fontScale = level;
  applyToolkitSettings();
  saveToolkitState();
  renderAllWidgets();
  renderSettingsModal();
}

function setToolkitUiTheme(mode) {
  toolkitState.settings.uiTheme = mode === 'dark' ? 'dark' : 'light';
  applyToolkitSettings();
  saveToolkitState();
  renderSettingsModal();
}

function setToolkitTheme(themeKey) {
  toolkitState.settings.theme = themeKey;
  toolkitState.settings.hasCustomBg = false;
  applyToolkitSettings();
  saveToolkitState();
  renderSettingsModal();
}

function handleBgFileUpload(input) {
  const file = input && input.files && input.files[0];
  if (!file || !file.type.startsWith('image/')) return;

  const reader = new FileReader();
  reader.onload = () => {
    const img = new Image();
    img.onload = async () => {
      const maxW = 1920;
      const maxH = 1080;
      let w = img.width;
      let h = img.height;
      const ratio = Math.min(1, maxW / w, maxH / h);
      w = Math.round(w * ratio);
      h = Math.round(h * ratio);

      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0, w, h);

      const compressed = canvas.toDataURL('image/jpeg', 0.85);
      try {
        await saveCustomBgToDb(compressed);
        customBgDataUrl = compressed;
        toolkitState.settings.hasCustomBg = true;
        applyToolkitSettings();
        saveToolkitState();
        renderSettingsModal();
      } catch (e) {
        console.error('로컬 배경 저장 실패:', e);
      }
      input.value = '';
    };
    img.src = reader.result;
  };
  reader.readAsDataURL(file);
}

function previewBgOverlay(val) {
  const pct = Number(val) || 0;
  const valEl = document.getElementById('tkBgOverlayVal');
  const ov = document.getElementById('tkBgOverlay');
  if (valEl) valEl.innerText = pct + '%';
  if (ov) ov.style.background = `rgba(15, 23, 42, ${pct / 100})`;
}

function saveBgOverlay(val) {
  toolkitState.settings.bgOverlay = Number(val) || 0;
  applyToolkitSettings();
  saveToolkitState();
}

async function removeCustomBg() {
  await deleteCustomBgFromDb().catch(() => {});
  customBgDataUrl = '';
  toolkitState.settings.hasCustomBg = false;
  applyToolkitSettings();
  saveToolkitState();
  renderSettingsModal();
}

// 명단 연동 및 학급 활동 위젯 구현부는 js_toolkit_class.js로 분리됨

function escapeTkHtml(value) {
  return String(value == null ? '' : value).replace(/[&<>"']/g, ch => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[ch]));
}