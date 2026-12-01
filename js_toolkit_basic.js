// ==========================================
// [1] 시계
// ==========================================
function renderClockBody(w, body) {
  body.innerHTML = `
    <div class="tk-clock-wrap">
      <div class="tk-clock-time" id="clk_time_${w.id}">
        <span id="clk_hm_${w.id}">00:00</span><span class="tk-clock-sec" id="clk_s_${w.id}">:00</span>
      </div>
      <div class="tk-clock-date" id="clk_date_${w.id}"></div>
    </div>
  `;
  updateClockWidgets();
}

function updateClockWidgets() {
  const now = new Date();
  const h = String(now.getHours()).padStart(2, '0');
  const m = String(now.getMinutes()).padStart(2, '0');
  const s = String(now.getSeconds()).padStart(2, '0');
  const days = ['일', '월', '화', '수', '목', '금', '토'];
  const dateStr = `${now.getFullYear()}년 ${now.getMonth() + 1}월 ${now.getDate()}일 (${days[now.getDay()]})`;

  toolkitState.widgets.filter(w => w.type === 'clock').forEach(w => {
    const hmEl = document.getElementById('clk_hm_' + w.id);
    const sEl = document.getElementById('clk_s_' + w.id);
    const dEl = document.getElementById('clk_date_' + w.id);
    if (hmEl) hmEl.innerText = `${h}:${m}`;
    if (sEl) sEl.innerText = `:${s}`;
    if (dEl) dEl.innerText = dateStr;
  });
}

// ==========================================
// [2] 타이머 & 스톱워치 (초/게이지 분리 + 설정 서랍)
// ==========================================
function formatSecDisplay(ms) {
  const totalSec = Math.ceil(Math.max(0, ms) / 1000);
  const mm = String(Math.floor(totalSec / 60)).padStart(2, '0');
  const ss = String(totalSec % 60).padStart(2, '0');
  return `${mm}:${ss}`;
}

function formatMsDisplay(ms) {
  const safeMs = Math.max(0, Math.floor(ms));
  const totalSec = Math.floor(safeMs / 1000);
  const mm = String(Math.floor(totalSec / 60)).padStart(2, '0');
  const ss = String(totalSec % 60).padStart(2, '0');
  const cs = String(Math.floor((safeMs % 1000) / 10)).padStart(2, '0');
  return `${mm}:${ss}<span class="tk-timer-ms">.${cs}</span>`;
}

function getTimerBarState(remainMs, totalSec) {
  const totalMs = Math.max(1000, (Number(totalSec) || 300) * 1000);
  const pct = Math.max(0, Math.min(100, (remainMs / totalMs) * 100));
  const color = remainMs <= 10000 ? '#EF4444' : (remainMs <= 30000 ? '#F59E0B' : '#2563EB');
  return { pct, color };
}

let tkAudioCtx = null;

function getTimerAudioCtx() {
  const AudioCtor = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtor) return null;
  if (!tkAudioCtx) tkAudioCtx = new AudioCtor();
  if (tkAudioCtx.state === 'suspended') {
    tkAudioCtx.resume().catch(() => {});
  }
  return tkAudioCtx;
}

function renderTimerBody(w, body) {
  if (!timerRuntime[w.id]) {
    timerRuntime[w.id] = {
      running: false,
      ended: false,
      remainMs: (Number(w.data.totalSec) || 300) * 1000,
      elapsedMs: 0,
      lastTick: 0,
      interval: null,
      warnTriggered: false,
      warnLoop: null,
      warnStop: null,
      endLoop: null,
      endStop: null
    };
  }
  const rt = timerRuntime[w.id];
  const isTimer = w.data.mode !== 'stopwatch';
  const curTotal = Number(w.data.totalSec) || 300;
  const curMin = Math.floor(curTotal / 60);
  const curSec = curTotal % 60;

  const warnOn = Boolean(w.data.warnEnabled);
  const warnBefore = Math.max(1, Number(w.data.warnBeforeSec ?? 10) || 10);
  const warnDur = Math.max(1, Number(w.data.warnDurationSec ?? 3) || 3);
  const endOn = w.data.endEnabled !== false;
  const endDur = Math.max(1, Number(w.data.endDurationSec ?? 3) || 3);
  const endSound = w.data.endSound || 'chime';

  const bar = getTimerBarState(rt.remainMs, curTotal);
  const gearIcon = (typeof TK_ICONS !== 'undefined' && TK_ICONS.settings) ? TK_ICONS.settings : '설정';
  const hdrExtra = document.getElementById('hdr_extra_' + w.id);
  if (hdrExtra) {
    hdrExtra.innerHTML = isTimer ? `
      <button class="tk-win-icon-btn ${w.data.showSettings ? 'active' : ''}" onclick="toggleTimerSettings('${w.id}')" title="시간 및 알람 설정">
        ${gearIcon}
      </button>
    ` : '';
  }

  body.innerHTML = `
    <div class="tk-timer-wrap">
      <div class="tk-timer-top">
        <div class="tk-timer-tabs">
          <button class="tk-timer-tab ${isTimer ? 'active' : ''}" onclick="switchTimerMode('${w.id}', 'timer')">타이머</button>
          <button class="tk-timer-tab ${!isTimer ? 'active' : ''}" onclick="switchTimerMode('${w.id}', 'stopwatch')">스톱워치</button>
        </div>
      </div>
      <div id="tm_disp_${w.id}" class="tk-timer-display ${rt.ended ? 'ended' : ''}">
        <span id="tm_txt_${w.id}">${isTimer ? formatSecDisplay(rt.remainMs) : formatMsDisplay(rt.elapsedMs)}</span>
        ${isTimer ? `
          <div class="tk-timer-progress">
            <div id="tm_bar_${w.id}" class="tk-timer-progress-bar" style="width:${bar.pct}%; background:${bar.color};"></div>
          </div>
        ` : ''}
      </div>
      <div class="tk-action-bar" style="padding-top:2px; padding-bottom:4px;">
        <button class="tk-pill-btn ${rt.running ? 'warn' : 'accent'}" onclick="toggleTimerRun('${w.id}')">${rt.running ? '일시정지' : '시작'}</button>
        <button class="tk-pill-btn soft" onclick="resetTimer('${w.id}')">초기화</button>
      </div>
    </div>
  `;

  if (typeof syncWidgetExternalPanel === 'function') {
    const extHtml = `
      <div style="display:flex; flex-direction:column; gap:8px;">
        <div style="font-size:0.8em; font-weight:700; color:#475569;">시간 설정</div>
        <div class="tk-btn-row" style="align-items:center;">
          <input id="tm_min_${w.id}" type="number" min="0" max="99" value="${curMin}"
            style="width:54px; padding:5px; text-align:center; font-weight:700; font-size:0.86em;">
          <span style="font-size:0.8em; font-weight:700;">분</span>
          <input id="tm_sec_${w.id}" type="number" min="0" max="59" value="${curSec}"
            style="width:54px; padding:5px; text-align:center; font-weight:700; font-size:0.86em;">
          <span style="font-size:0.8em; font-weight:700;">초</span>
          <button class="tk-mini-btn primary" onclick="applyCustomTimer('${w.id}')">적용</button>
        </div>
        <div class="tk-btn-row">
          <button class="tk-mini-btn" onclick="setTimerPreset('${w.id}', 60)">1분</button>
          <button class="tk-mini-btn" onclick="setTimerPreset('${w.id}', 180)">3분</button>
          <button class="tk-mini-btn" onclick="setTimerPreset('${w.id}', 300)">5분</button>
          <button class="tk-mini-btn" onclick="setTimerPreset('${w.id}', 600)">10분</button>
        </div>
      </div>
      <div style="border-top:1px solid #E2E8F0; padding-top:10px; display:flex; flex-direction:column; gap:8px;">
        <div style="display:flex; justify-content:space-between; align-items:center;">
          <span style="font-size:0.8em; font-weight:700; color:#475569;">경고 알람</span>
          <button class="tk-mini-btn ${warnOn ? 'warn' : ''}" onclick="toggleTimerAlarm('${w.id}', 'warn')">${warnOn ? 'ON' : 'OFF'}</button>
        </div>
        <div style="display:flex; align-items:center; gap:5px; font-size:0.8em;">
          <span>종료</span>
          <input type="number" min="1" max="300" value="${warnBefore}" onchange="updateTimerAlarmVal('${w.id}', 'warnBeforeSec', this.value, 1, 300)"
            style="width:52px; padding:4px; text-align:center; font-weight:700;">
          <span>초 전부터</span>
          <input type="number" min="1" max="30" value="${warnDur}" onchange="updateTimerAlarmVal('${w.id}', 'warnDurationSec', this.value, 1, 30)"
            style="width:44px; padding:4px; text-align:center; font-weight:700;">
          <span>초간</span>
        </div>
      </div>
      <div style="border-top:1px solid #E2E8F0; padding-top:10px; display:flex; flex-direction:column; gap:8px;">
        <div style="display:flex; justify-content:space-between; align-items:center;">
          <span style="font-size:0.8em; font-weight:700; color:#475569;">종료 알람</span>
          <button class="tk-mini-btn ${endOn ? 'primary' : ''}" onclick="toggleTimerAlarm('${w.id}', 'end')">${endOn ? 'ON' : 'OFF'}</button>
        </div>
        <div style="display:flex; align-items:center; gap:6px; font-size:0.8em; flex-wrap:wrap;">
          <input type="number" min="1" max="30" value="${endDur}" onchange="updateTimerAlarmVal('${w.id}', 'endDurationSec', this.value, 1, 30)"
            style="width:46px; padding:4px; text-align:center; font-weight:700;">
          <span>초간</span>
          <select class="tk-board-select" style="flex:1;" onchange="updateTimerSound('${w.id}', this.value)">
            <option value="chime" ${endSound === 'chime' ? 'selected' : ''}>차임벨</option>
            <option value="dingdong" ${endSound === 'dingdong' ? 'selected' : ''}>딩동댕</option>
            <option value="beep" ${endSound === 'beep' ? 'selected' : ''}>전자비프</option>
            <option value="cuckoo" ${endSound === 'cuckoo' ? 'selected' : ''}>뻐꾹시계</option>
          </select>
          <button class="tk-mini-btn" onclick="previewTimerSound('${w.id}')">듣기</button>
        </div>
      </div>
    `;
    syncWidgetExternalPanel(w, {
      open: Boolean(isTimer && w.data.showSettings),
      title: '타이머 설정',
      onCloseCode: `toggleTimerSettings('${w.id}')`,
      defaultW: 310,
      defaultH: 330,
      html: extHtml
    });
  }
}

function toggleTimerSettings(id) {
  const w = toolkitState.widgets.find(x => x.id === id);
  if (!w) return;
  w.data.showSettings = !w.data.showSettings;
  renderWidgetBody(w);
}

function toggleTimerAlarm(id, kind) {
  const w = toolkitState.widgets.find(x => x.id === id);
  if (!w) return;
  if (kind === 'warn') {
    w.data.warnEnabled = !Boolean(w.data.warnEnabled);
  } else {
    w.data.endEnabled = !(w.data.endEnabled !== false);
  }
  saveToolkitState();
  renderWidgetBody(w);
}

function updateTimerAlarmVal(id, key, rawVal, minV, maxV) {
  const w = toolkitState.widgets.find(x => x.id === id);
  if (!w) return;
  const num = Math.min(maxV, Math.max(minV, Math.round(Number(rawVal) || minV)));
  w.data[key] = num;
  saveToolkitState();
}

function updateTimerSound(id, sound) {
  const w = toolkitState.widgets.find(x => x.id === id);
  if (!w) return;
  w.data.endSound = sound;
  saveToolkitState();
}

function previewTimerSound(id) {
  const w = toolkitState.widgets.find(x => x.id === id);
  if (!w) return;
  playAlarmTone(w.data.endSound || 'chime');
}

function applyCustomTimer(id) {
  const m = Math.max(0, Number(document.getElementById('tm_min_' + id)?.value) || 0);
  const s = Math.max(0, Math.min(59, Number(document.getElementById('tm_sec_' + id)?.value) || 0));
  const total = Math.max(1, m * 60 + s);
  setTimerPreset(id, total);
}

function switchTimerMode(id, mode) {
  const w = toolkitState.widgets.find(x => x.id === id);
  if (!w) return;
  stopTimerAlarms(id);
  clearInterval(timerRuntime[id].interval);
  timerRuntime[id].running = false;
  timerRuntime[id].ended = false;
  w.data.mode = mode;
  w.data.showSettings = false;
  saveToolkitState();
  renderWidgetBody(w);
}

function setTimerPreset(id, sec) {
  const w = toolkitState.widgets.find(x => x.id === id);
  if (!w) return;
  stopTimerAlarms(id);
  clearInterval(timerRuntime[id].interval);
  timerRuntime[id].running = false;
  timerRuntime[id].ended = false;
  timerRuntime[id].remainMs = sec * 1000;
  w.data.totalSec = sec;
  saveToolkitState();
  renderWidgetBody(w);
}

function toggleTimerRun(id) {
  const w = toolkitState.widgets.find(x => x.id === id);
  const rt = timerRuntime[id];
  if (!w || !rt) return;

  if (rt.running) {
    clearInterval(rt.interval);
    stopTimerAlarms(id);
    rt.running = false;
    renderWidgetBody(w);
    return;
  }

  stopTimerAlarms(id);
  rt.ended = false;
  rt.running = true;
  rt.lastTick = Date.now();
  w.data.showSettings = false;

  const warnBeforeSec = Math.max(1, Number(w.data.warnBeforeSec ?? 10) || 10);
  const warnOn = Boolean(w.data.warnEnabled);
  rt.warnTriggered = !(warnOn && rt.remainMs > warnBeforeSec * 1000);

  rt.interval = setInterval(() => {
    const now = Date.now();
    const delta = now - rt.lastTick;
    rt.lastTick = now;

    const isTimer = w.data.mode !== 'stopwatch';
    if (isTimer) {
      rt.remainMs = Math.max(0, rt.remainMs - delta);

      if (!rt.warnTriggered && rt.remainMs > 0 && rt.remainMs <= warnBeforeSec * 1000) {
        rt.warnTriggered = true;
        const warnDur = Math.max(1, Number(w.data.warnDurationSec ?? 3) || 3);
        startTimerAlarmLoop(id, 'warn', warnDur);
      }

      if (rt.remainMs <= 0) {
        clearInterval(rt.interval);
        rt.running = false;
        rt.ended = true;
        stopTimerAlarms(id, 'warn');
        if (w.data.endEnabled !== false) {
          const endDur = Math.max(1, Number(w.data.endDurationSec ?? 3) || 3);
          startTimerAlarmLoop(id, w.data.endSound || 'chime', endDur);
        }
      }
    } else {
      rt.elapsedMs += delta;
    }

    const disp = document.getElementById('tm_disp_' + id);
    const txt = document.getElementById('tm_txt_' + id);
    const barEl = document.getElementById('tm_bar_' + id);

    if (txt) {
      txt.innerHTML = isTimer ? formatSecDisplay(rt.remainMs) : formatMsDisplay(rt.elapsedMs);
    }
    if (disp) {
      disp.classList.toggle('ended', rt.ended);
    }
    if (isTimer && barEl) {
      const bar = getTimerBarState(rt.remainMs, w.data.totalSec);
      barEl.style.width = bar.pct + '%';
      barEl.style.background = bar.color;
    }
    if (rt.ended) renderWidgetBody(w);
  }, 50);

  renderWidgetBody(w);
}

function resetTimer(id) {
  const w = toolkitState.widgets.find(x => x.id === id);
  const rt = timerRuntime[id];
  if (!w || !rt) return;
  stopTimerAlarms(id);
  clearInterval(rt.interval);
  rt.running = false;
  rt.ended = false;
  rt.warnTriggered = false;
  rt.remainMs = (Number(w.data.totalSec) || 300) * 1000;
  rt.elapsedMs = 0;
  renderWidgetBody(w);
}

function stopTimerAlarms(id, kind = 'all') {
  const rt = timerRuntime[id];
  if (!rt) return;
  if (kind === 'all' || kind === 'warn') {
    clearInterval(rt.warnLoop);
    clearTimeout(rt.warnStop);
    rt.warnLoop = null;
    rt.warnStop = null;
  }
  if (kind === 'all' || kind === 'end') {
    clearInterval(rt.endLoop);
    clearTimeout(rt.endStop);
    rt.endLoop = null;
    rt.endStop = null;
  }
}

function startTimerAlarmLoop(id, toneType, durationSec) {
  const rt = timerRuntime[id];
  if (!rt) return;
  const kind = toneType === 'warn' ? 'warn' : 'end';
  stopTimerAlarms(id, kind);

  const dur = Math.max(1, Math.min(30, Number(durationSec) || 3));
  playAlarmTone(toneType);
  if (dur <= 1) return;

  const loopId = setInterval(() => playAlarmTone(toneType), 1000);
  const stopId = setTimeout(() => {
    clearInterval(loopId);
    if (kind === 'warn') rt.warnLoop = null;
    else rt.endLoop = null;
  }, dur * 1000 - 150);

  if (kind === 'warn') {
    rt.warnLoop = loopId;
    rt.warnStop = stopId;
  } else {
    rt.endLoop = loopId;
    rt.endStop = stopId;
  }
}

function playAlarmTone(toneType) {
  try {
    const ctx = getTimerAudioCtx();
    if (!ctx) return;
    const now = ctx.currentTime;

    const scheduleNote = (freq, startOffset, dur, wave = 'sine', peak = 0.25) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = wave;
      osc.frequency.setValueAtTime(freq, now + startOffset);
      gain.gain.setValueAtTime(0.001, now + startOffset);
      gain.gain.exponentialRampToValueAtTime(peak, now + startOffset + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + startOffset + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + startOffset);
      osc.stop(now + startOffset + dur + 0.02);
    };

    if (toneType === 'warn') {
      scheduleNote(660, 0, 0.1, 'triangle', 0.2);
      scheduleNote(880, 0.12, 0.12, 'triangle', 0.2);
    } else if (toneType === 'cuckoo') {
      const playGlide = (startFreq, endFreq, startOffset, dur, peak) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(startFreq, now + startOffset);
        osc.frequency.exponentialRampToValueAtTime(endFreq, now + startOffset + dur);
        gain.gain.setValueAtTime(0.001, now + startOffset);
        gain.gain.exponentialRampToValueAtTime(peak, now + startOffset + 0.018);
        gain.gain.exponentialRampToValueAtTime(0.001, now + startOffset + dur);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + startOffset);
        osc.stop(now + startOffset + dur + 0.02);
      };
      playGlide(685, 710, 0, 0.11, 0.28);
      playGlide(587.33, 555, 0.15, 0.21, 0.3);
    } else if (toneType === 'dingdong') {
      scheduleNote(523.25, 0, 0.22, 'sine', 0.28);
      scheduleNote(659.25, 0.2, 0.22, 'sine', 0.28);
      scheduleNote(783.99, 0.4, 0.36, 'sine', 0.3);
    } else if (toneType === 'beep') {
      scheduleNote(880, 0, 0.14, 'square', 0.12);
      scheduleNote(880, 0.2, 0.14, 'square', 0.12);
    } else {
      scheduleNote(1046.5, 0, 0.35, 'sine', 0.26);
      scheduleNote(1318.5, 0.18, 0.55, 'sine', 0.24);
    }
  } catch (e) {
    console.warn('알림음 재생 불가:', e);
  }
}

// ==========================================
// [3] 포스트잇 메모 (모던 파스텔 팔레트 + 글자 크기 드롭다운)
// ==========================================
function renderMemoBody(w, body) {
  const colors = ['#FEF9C3', '#DCFCE7', '#E0F2FE', '#FCE7F3', '#FFFFFF'];
  const bg = w.data.color || '#FEF9C3';
  const fontSize = Number(w.data.fontSize) || 22;
  body.style.background = bg;

  // 기존 저장 색상(#FEF3C7)도 첫 번째 노란색과 자연스럽게 매칭해 선택 링 표시
  const activeBg = String(bg).toUpperCase();
  const dots = colors.map(c => {
    const isActive = activeBg === c || (c === '#FEF9C3' && activeBg === '#FEF3C7');
    return `<span class="tk-color-dot ${isActive ? 'active' : ''}" style="background:${c};" onclick="changeMemoColor('${w.id}', '${c}')"></span>`;
  }).join('');

  const sizeList = [12, 14, 16, 18, 20, 22, 24, 28, 32, 36, 42, 48];
  const sizeOpts = sizeList.map(sz =>
    `<option value="${sz}" ${fontSize === sz ? 'selected' : ''}>${sz}px</option>`
  ).join('');

  body.innerHTML = `
    <div class="tk-memo-toolbar">
      <div style="display:flex; gap:6px; align-items:center;">${dots}</div>
      <select class="tk-board-select" onchange="setMemoFontSize('${w.id}', Number(this.value))">
        ${sizeOpts}
      </select>
    </div>
    <textarea id="memo_txt_${w.id}" class="tk-memo-area" style="font-size:${fontSize}px;" placeholder="여기에 메모를 입력하세요..."></textarea>
  `;

  const ta = document.getElementById('memo_txt_' + w.id);
  ta.value = w.data.text || '';
  ta.addEventListener('input', () => {
    w.data.text = ta.value;
    saveToolkitState();
  });
}

function changeMemoColor(id, color) {
  const w = toolkitState.widgets.find(x => x.id === id);
  if (!w) return;
  w.data.color = color;
  saveToolkitState();
  renderWidgetBody(w);
}

function setMemoFontSize(id, sizePx) {
  const w = toolkitState.widgets.find(x => x.id === id);
  if (!w) return;
  w.data.fontSize = sizePx;
  saveToolkitState();
  renderWidgetBody(w);
}

// ==========================================
// [4] 디데이 (수업 화면 / 설정 분리)
// ==========================================
function renderDdayBody(w, body) {
  const dText = calcDdayText(w.data.targetDate);
  const gearIcon = (typeof TK_ICONS !== 'undefined' && TK_ICONS.settings) ? TK_ICONS.settings : '설정';
  const hdrExtra = document.getElementById('hdr_extra_' + w.id);
  if (hdrExtra) {
    hdrExtra.innerHTML = `
      <button class="tk-win-icon-btn ${w.data.showSettings ? 'active' : ''}" onclick="toggleDdaySettings('${w.id}')" title="일정 설정">
        ${gearIcon}
      </button>
    `;
  }

  body.innerHTML = `
    <div class="tk-dday-wrap">
      <div class="tk-dday-stage">
        <div class="tk-dday-num">${dText}</div>
        <div class="tk-dday-label">${escapeTkHtml(w.data.label || '일정을 설정하세요')}</div>
        <div class="tk-dday-date">${escapeTkHtml(w.data.targetDate || '')}</div>
      </div>
    </div>
  `;

  if (typeof syncWidgetExternalPanel === 'function') {
    syncWidgetExternalPanel(w, {
      open: Boolean(w.data.showSettings),
      title: '디데이 설정',
      onCloseCode: `toggleDdaySettings('${w.id}')`,
      defaultW: 280,
      defaultH: 260,
      html: `
        <div style="display:flex; flex-direction:column; gap:8px;">
          <label style="font-size:0.8em; font-weight:700; color:#475569;">일정 제목</label>
          <input id="dd_lbl_${w.id}" type="text" placeholder="일정 제목"
            style="width:100%; padding:8px 10px; font-weight:700; font-size:0.86em;">
          <label style="font-size:0.8em; font-weight:700; color:#475569;">목표 날짜</label>
          <input id="dd_dt_${w.id}" type="date" style="width:100%; padding:7px 10px; font-size:0.86em;">
          <button class="tk-mini-btn primary" style="margin-top:6px; padding:8px;" onclick="saveDdaySettings('${w.id}')">적용</button>
        </div>
      `,
      onMount: () => {
        const lbl = document.getElementById('dd_lbl_' + w.id);
        const dt = document.getElementById('dd_dt_' + w.id);
        if (lbl) lbl.value = w.data.label || '';
        if (dt) dt.value = w.data.targetDate || '';
      }
    });
  }
}

function toggleDdaySettings(id) {
  const w = toolkitState.widgets.find(x => x.id === id);
  if (!w) return;
  w.data.showSettings = !w.data.showSettings;
  renderWidgetBody(w);
}

function saveDdaySettings(id) {
  const w = toolkitState.widgets.find(x => x.id === id);
  if (!w) return;
  const lbl = document.getElementById('dd_lbl_' + id);
  const dt = document.getElementById('dd_dt_' + id);
  if (lbl) w.data.label = lbl.value.trim();
  if (dt) w.data.targetDate = dt.value;
  w.data.showSettings = false;
  saveToolkitState();
  renderWidgetBody(w);
}

function calcDdayText(dateStr) {
  if (!dateStr) return 'D-?';
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const parts = dateStr.split('-').map(Number);
  const target = new Date(parts[0], parts[1] - 1, parts[2]);
  const diff = Math.round((target - today) / (1000 * 60 * 60 * 24));
  if (diff === 0) return 'D-DAY';
  return diff > 0 ? `D-${diff}` : `D+${Math.abs(diff)}`;
}

// ==========================================
// [5] 체크리스트 (커스텀 원형 체크 버튼)
// ==========================================
function renderChecklistBody(w, body) {
  const items = w.data.items || [];
  const doneCount = items.filter(x => x && x.done).length;
  const checkSvg = '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>';

  const rows = items.map((item, idx) => `
    <div class="tk-check-item ${item.done ? 'done' : ''}">
      <button class="tk-check-box ${item.done ? 'checked' : ''}" onclick="toggleCheckItem('${w.id}', ${idx})" aria-label="완료 표시">
        ${item.done ? checkSvg : ''}
      </button>
      <span style="flex:1; word-break:keep-all; cursor:pointer;" onclick="toggleCheckItem('${w.id}', ${idx})">${escapeTkHtml(item.text)}</span>
      <button class="tk-win-icon-btn close" style="width:26px; height:26px;" onclick="removeCheckItem('${w.id}', ${idx})" title="삭제">&times;</button>
    </div>
  `).join('');

  const hdrExtra = document.getElementById('hdr_extra_' + w.id);
  if (hdrExtra) {
    hdrExtra.innerHTML = `<span class="tk-win-badge">${doneCount} / ${items.length}</span>`;
  }

  body.innerHTML = `
    <div class="tk-check-list">${rows || '<div style="color:#94A3B8; text-align:center; padding-top:24px; font-size:0.85em;">아래에 할 일을 추가해 보세요.</div>'}</div>
    <div class="tk-check-footer">
      <input id="chk_in_${w.id}" type="text" placeholder="할 일 입력 후 엔터"
        style="flex:1; min-width:0; padding:6px 10px; font-size:0.82em;">
      <button class="tk-mini-btn primary" onclick="addCheckItem('${w.id}')">추가</button>
    </div>
  `;

  const input = document.getElementById('chk_in_' + w.id);
  input.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') addCheckItem(w.id);
  });
}

function addCheckItem(id) {
  const w = toolkitState.widgets.find(x => x.id === id);
  const input = document.getElementById('chk_in_' + id);
  if (!w || !input) return;
  const text = input.value.trim();
  if (!text) return;
  w.data.items = w.data.items || [];
  w.data.items.push({ text, done: false });
  saveToolkitState();
  renderWidgetBody(w);
}

function toggleCheckItem(id, idx) {
  const w = toolkitState.widgets.find(x => x.id === id);
  if (!w || !w.data.items || !w.data.items[idx]) return;
  w.data.items[idx].done = !w.data.items[idx].done;
  saveToolkitState();
  renderWidgetBody(w);
}

function removeCheckItem(id, idx) {
  const w = toolkitState.widgets.find(x => x.id === id);
  if (!w || !w.data.items) return;
  w.data.items.splice(idx, 1);
  saveToolkitState();
  renderWidgetBody(w);
}

// ==========================================
// [6] 3D 정육면체 주사위 (최대 10개 + 3축 구르기)
// ==========================================
const CUBE_FACE_ROT = {
  1: { x: 0,   y: 0 },
  2: { x: 0,   y: -90 },
  3: { x: -90, y: 0 },
  4: { x: 90,  y: 0 },
  5: { x: 0,   y: 90 },
  6: { x: 0,   y: 180 }
};

const DICE_PIP_SLOTS = {
  1: [5],
  2: [1, 9],
  3: [1, 5, 9],
  4: [1, 3, 7, 9],
  5: [1, 3, 5, 7, 9],
  6: [1, 3, 4, 6, 7, 9]
};

function renderDiceFacePips(num, sizePx) {
  const active = DICE_PIP_SLOTS[num] || [5];
  const pipSize = num === 1
    ? Math.max(8, Math.round(sizePx * 0.28))
    : Math.max(5, Math.round(sizePx * 0.165));

  let cells = '';
  for (let pos = 1; pos <= 9; pos++) {
    if (active.includes(pos)) {
      cells += `<span class="tk-pip ${num === 1 ? 'red' : ''}" style="width:${pipSize}px; height:${pipSize}px;"></span>`;
    } else {
      cells += '<span></span>';
    }
  }
  return cells;
}

function buildCubeHtml(val, sizePx, spinOffset, idx) {
  const half = sizePx / 2;
  const rot = CUBE_FACE_ROT[val] || { x: 0, y: 0 };
  const rx = rot.x + (spinOffset * 360);
  const ry = rot.y + (spinOffset * 360);
  const persp = Math.max(420, sizePx * 6);

  return `
    <div class="tk-dice-scene" id="dscene_${idx}" style="width:${sizePx}px; height:${sizePx}px; perspective:${persp}px;">
      <div class="tk-cube" style="transform: rotateX(${rx}deg) rotateY(${ry}deg);">
        <div class="tk-cube-face" style="transform: translateZ(${half}px);">${renderDiceFacePips(1, sizePx)}</div>
        <div class="tk-cube-face" style="transform: rotateY(90deg) translateZ(${half}px);">${renderDiceFacePips(2, sizePx)}</div>
        <div class="tk-cube-face" style="transform: rotateX(90deg) translateZ(${half}px);">${renderDiceFacePips(3, sizePx)}</div>
        <div class="tk-cube-face" style="transform: rotateX(-90deg) translateZ(${half}px);">${renderDiceFacePips(4, sizePx)}</div>
        <div class="tk-cube-face" style="transform: rotateY(-90deg) translateZ(${half}px);">${renderDiceFacePips(5, sizePx)}</div>
        <div class="tk-cube-face" style="transform: rotateY(180deg) translateZ(${half}px);">${renderDiceFacePips(6, sizePx)}</div>
      </div>
    </div>
  `;
}

function computeDiceLayout(count, availW, availH) {
  const safeW = Math.max(80, availW);
  const safeH = Math.max(60, availH);

  let bestCols = 1;
  let bestSize = 22;
  let bestWaste = Infinity;

  for (let cols = 1; cols <= count; cols++) {
    const rows = Math.ceil(count / cols);
    const wUnits = cols + (cols - 1) * 0.48 + 0.56;
    const hUnits = rows + (rows - 1) * 0.48 + 0.56;
    const size = Math.min(150, Math.floor(Math.min(safeW / wUnits, safeH / hUnits)));
    const waste = (cols * rows) - count;

    if (size > bestSize || (size === bestSize && waste < bestWaste)) {
      bestSize = size;
      bestCols = cols;
      bestWaste = waste;
    }
  }

  const sizePx = Math.max(22, bestSize);
  const gapPx = Math.max(12, Math.round(sizePx * 0.48));
  return { cols: bestCols, sizePx, gapPx };
}

function renderDiceBody(w, body) {
  const count = Math.min(10, Math.max(1, Number(w.data.count) || 1));
  const values = Array.isArray(w.data.values) ? w.data.values.slice(0, count) : Array(count).fill(1);
  while (values.length < count) values.push(1);
  const spins = Number(w._spins) || 0;
  const totalSum = values.reduce((a, b) => a + Number(b || 0), 0);

  let opts = '';
  for (let n = 1; n <= 10; n++) {
    opts += `<option value="${n}" ${count === n ? 'selected' : ''}>${n}개</option>`;
  }

  body.innerHTML = `
    <div class="tk-dice-wrap">
      <div class="tk-toolbar">
        <select class="tk-board-select" onchange="setDiceCount('${w.id}', Number(this.value))">
          ${opts}
        </select>
        <span class="tk-toolbar-meta" style="background:var(--tk-surface-muted); padding:3px 10px; border-radius:999px;">합계 <b id="dsum_${w.id}" style="color:var(--tk-text);">${totalSum}</b></span>
      </div>
      <div id="dice_grid_${w.id}" class="tk-dice-grid" style="flex:1; min-height:0; padding:8px 12px; display:flex; flex-direction:column; align-items:center; justify-content:center; flex-wrap:nowrap; overflow:hidden; cursor:pointer;" onclick="rollDice('${w.id}')" title="클릭하여 굴리기"></div>
      <div class="tk-action-bar">
        <button class="tk-pill-btn" onclick="rollDice('${w.id}')">던지기</button>
      </div>
    </div>
  `;

  const gridEl = document.getElementById('dice_grid_' + w.id);
  if (!gridEl) return;

  const availW = (gridEl.clientWidth || (w.w - 40)) - 20;
  const availH = (gridEl.clientHeight || (w.h - 160)) - 42;
  const layout = computeDiceLayout(count, availW, availH);

  gridEl.style.gap = layout.gapPx + 'px';

  let rowsHtml = '';
  for (let i = 0; i < count; i += layout.cols) {
    const slice = values.slice(i, i + layout.cols);
    const rowItems = slice.map((v, idx) => buildCubeHtml(v, layout.sizePx, spins, `${w.id}_${i + idx}`)).join('');
    rowsHtml += `<div style="display:flex; justify-content:center; align-items:center; gap:${layout.gapPx}px;">${rowItems}</div>`;
  }
  gridEl.innerHTML = rowsHtml;
}

function setDiceCount(id, count) {
  const w = toolkitState.widgets.find(x => x.id === id);
  if (!w) return;
  const safeCount = Math.min(10, Math.max(1, Number(count) || 1));
  w.data.count = safeCount;
  w.data.values = Array(safeCount).fill(1);
  saveToolkitState();
  renderWidgetBody(w);
}

function playDiceRollSound(count = 1) {
  try {
    const ctx = getTimerAudioCtx();
    if (!ctx) return;

    const bufLen = Math.floor(ctx.sampleRate * 0.04);
    const noiseBuf = ctx.createBuffer(1, bufLen, ctx.sampleRate);
    const chData = noiseBuf.getChannelData(0);
    for (let i = 0; i < bufLen; i++) {
      chData[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufLen * 0.25));
    }

    const now = ctx.currentTime;
    const baseOffsets = [0.02, 0.14, 0.25, 0.35, 0.44, 0.51, 0.57, 0.62];
    const extraCount = Math.min(5, Math.max(0, count - 1));
    const offsets = baseOffsets.slice();
    for (let e = 0; e < extraCount; e++) {
      offsets.push(0.06 + e * 0.085 + Math.random() * 0.03);
    }
    offsets.sort((a, b) => a - b);

    offsets.forEach((offset, idx) => {
      const progress = idx / Math.max(1, offsets.length - 1);
      const vol = (0.34 - progress * 0.2) * (0.85 + Math.random() * 0.3);
      const t = now + offset;

      const noise = ctx.createBufferSource();
      noise.buffer = noiseBuf;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1400 + Math.random() * 1400, t);
      filter.Q.setValueAtTime(2.5, t);
      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(vol * 0.9, t);
      nGain.gain.exponentialRampToValueAtTime(0.001, t + 0.035);
      noise.connect(filter);
      filter.connect(nGain);
      nGain.connect(ctx.destination);
      noise.start(t);

      const osc = ctx.createOscillator();
      const oGain = ctx.createGain();
      const baseFreq = 780 + Math.random() * 480 + progress * 220;
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(baseFreq, t);
      osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.42, t + 0.028);
      oGain.gain.setValueAtTime(vol * 0.42, t);
      oGain.gain.exponentialRampToValueAtTime(0.001, t + 0.03);
      osc.connect(oGain);
      oGain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.032);
    });
  } catch (e) {
    console.warn('주사위 효과음 재생 불가:', e);
  }
}

function rollDice(id) {
  const w = toolkitState.widgets.find(x => x.id === id);
  if (!w || w._rolling) return;
  w._rolling = true;
  const count = Math.min(10, Math.max(1, Number(w.data.count) || 1));
  w._spins = (Number(w._spins) || 0) + 2;
  w.data.values = Array.from({ length: count }, () => Math.floor(Math.random() * 6) + 1);
  playDiceRollSound(count);

  const cubes = document.querySelectorAll(`#body_${id} .tk-cube`);
  const scenes = document.querySelectorAll(`#body_${id} .tk-dice-scene`);
  cubes.forEach((cube, idx) => {
    const val = w.data.values[idx];
    const rot = CUBE_FACE_ROT[val] || { x: 0, y: 0 };
    const rx = rot.x + (w._spins * 360) + (idx % 2 === 0 ? 0 : 360);
    const ry = rot.y + (w._spins * 360) + (idx % 2 === 1 ? 0 : 360);
    cube.style.transform = `rotateX(${rx}deg) rotateY(${ry}deg)`;
  });
  scenes.forEach(sc => {
    sc.classList.remove('bouncing');
    void sc.offsetWidth;
    sc.classList.add('bouncing');
  });

  setTimeout(() => {
    w._rolling = false;
    const sumEl = document.getElementById('dsum_' + id);
    if (sumEl) {
      sumEl.innerText = w.data.values.reduce((a, b) => a + Number(b || 0), 0);
    }
    saveToolkitState();
  }, 740);
}

// ==========================================
// [7] QR 코드 (수업 화면 / 설정 분리)
// ==========================================
function getDefaultGameUrl() {
  if (window.opener && window.opener.location) {
    return window.opener.location.href.split('?')[0];
  }
  return window.location.href.replace(/toolkit\.html.*$/, 'index.html');
}

function renderQrBody(w, body) {
  const url = w.data.url || getDefaultGameUrl();
  const label = w.data.label !== undefined ? w.data.label : '배움 원정대 접속';
  const curW = w.maximized ? window.innerWidth : w.w;
  const curH = w.maximized ? window.innerHeight : w.h;
  const size = Math.max(90, Math.min(curW - 48, curH - 96));
  const gearIcon = (typeof TK_ICONS !== 'undefined' && TK_ICONS.settings) ? TK_ICONS.settings : '설정';
  const hdrExtra = document.getElementById('hdr_extra_' + w.id);
  if (hdrExtra) {
    hdrExtra.innerHTML = `
      <button class="tk-win-icon-btn ${w.data.showSettings ? 'active' : ''}" onclick="toggleQrSettings('${w.id}')" title="QR 주소 설정">
        ${gearIcon}
      </button>
    `;
  }

  body.innerHTML = `
    <div style="width:100%; height:100%; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:8px; padding:12px; background:var(--tk-surface-sub);">
      <div id="qr_box_${w.id}" class="tk-qr-frame"></div>
      ${label ? `<div style="font-size:0.8em; font-weight:700; color:var(--tk-text); max-width:100%; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${escapeTkHtml(label)}</div>` : ''}
    </div>
  `;

  const box = document.getElementById('qr_box_' + w.id);
  if (box && typeof QRCode !== 'undefined') {
    new QRCode(box, { text: url, width: size, height: size });
  } else if (box) {
    box.innerHTML = '<div style="font-size:0.8em; color:#EF4444;">QR 라이브러리를 불러오지 못했습니다.</div>';
  }

  if (typeof syncWidgetExternalPanel === 'function') {
    syncWidgetExternalPanel(w, {
      open: Boolean(w.data.showSettings),
      title: 'QR 코드 설정',
      onCloseCode: `toggleQrSettings('${w.id}')`,
      defaultW: 300,
      defaultH: 260,
      html: `
        <div style="display:flex; flex-direction:column; gap:8px;">
          <label style="font-size:0.8em; font-weight:700; color:#475569;">안내 제목</label>
          <input id="qr_lbl_${w.id}" type="text" placeholder="안내 제목 (예: 설문 참여)"
            style="width:100%; padding:7px 10px; font-size:0.85em; font-weight:700;">
          <label style="font-size:0.8em; font-weight:700; color:#475569;">공유할 URL</label>
          <input id="qr_in_${w.id}" type="text" placeholder="https://..."
            style="width:100%; padding:7px 10px; font-size:0.82em;">
          <button class="tk-mini-btn primary" style="margin-top:6px; padding:8px;" onclick="updateQrUrl('${w.id}')">생성</button>
        </div>
      `,
      onMount: () => {
        const lbl = document.getElementById('qr_lbl_' + w.id);
        const inp = document.getElementById('qr_in_' + w.id);
        if (lbl) lbl.value = label;
        if (inp) inp.value = url;
      }
    });
  }
}

function toggleQrSettings(id) {
  const w = toolkitState.widgets.find(x => x.id === id);
  if (!w) return;
  w.data.showSettings = !w.data.showSettings;
  renderWidgetBody(w);
}

function updateQrUrl(id) {
  const w = toolkitState.widgets.find(x => x.id === id);
  const input = document.getElementById('qr_in_' + id);
  const lbl = document.getElementById('qr_lbl_' + id);
  if (!w || !input) return;
  w.data.url = input.value.trim() || getDefaultGameUrl();
  if (lbl) w.data.label = lbl.value.trim();
  w.data.showSettings = false;
  saveToolkitState();
  renderWidgetBody(w);
}

// ==========================================
// [8] 판서/문서 에디터 (글자크기·글자색·형광펜 드롭다운 + 고정폭 공백 2칸=한글 1칸)
// ==========================================
function renderBoardBody(w, body) {
  const fontSize = Number(w.data.fontSize) || 60;
  const isChalk = w.data.bgMode === 'chalk';

  const sizeList = [20, 24, 28, 32, 36, 42, 48, 60, 72, 84, 96];
  const sizeOpts = sizeList.map(sz =>
    `<option value="${sz}" ${fontSize === sz ? 'selected' : ''}>${sz}px</option>`
  ).join('');

  body.innerHTML = `
    <div class="tk-board-wrap ${isChalk ? 'chalk-mode' : ''}">
      <div class="tk-board-toolbar">
        <select class="tk-board-select" title="글자 크기" onchange="applyBoardFontSize('${w.id}', Number(this.value))">
          ${sizeOpts}
        </select>
        <select class="tk-board-select" title="글자 색상" onchange="if(this.value){ execBoardCmd('${w.id}', 'foreColor', this.value); this.value=''; }">
          <option value="">글자색</option>
          <option value="#1E293B">검정</option>
          <option value="#FFFFFF">흰색</option>
          <option value="#DC2626">빨강</option>
          <option value="#EA580C">주황</option>
          <option value="#CA8A04">노랑</option>
          <option value="#16A34A">초록</option>
          <option value="#2563EB">파랑</option>
          <option value="#7C3AED">보라</option>
        </select>
        <select class="tk-board-select" title="형광펜" onchange="if(this.value){ execBoardCmd('${w.id}', 'hiliteColor', this.value); this.value=''; }">
          <option value="">형광펜</option>
          <option value="#FEF08A">노랑 형광</option>
          <option value="#BBF7D0">연두 형광</option>
          <option value="#BAE6FD">하늘 형광</option>
          <option value="#FBCFE8">분홍 형광</option>
          <option value="transparent">형광펜 없음</option>
        </select>
        <button class="tk-board-btn" onmousedown="event.preventDefault(); execBoardCmd('${w.id}', 'bold')"><b>굵게</b></button>
        <button class="tk-board-btn" onmousedown="event.preventDefault(); execBoardCmd('${w.id}', 'underline')"><u>밑줄</u></button>
        <button class="tk-board-btn" onclick="toggleBoardBg('${w.id}')">${isChalk ? '화이트' : '칠판'}</button>
        <button class="tk-board-btn" onclick="clearBoardContent('${w.id}')">지우기</button>
      </div>
      <div id="board_ed_${w.id}" class="tk-board-editor" contenteditable="true" style="font-size:${fontSize}px;"></div>
    </div>
  `;

  const ed = document.getElementById('board_ed_' + w.id);
  ed.innerHTML = w.data.html || '';

  ed.addEventListener('input', () => {
    w.data.html = ed.innerHTML;
    saveToolkitState();
  });

  // Tab 키 입력 시 공백 2칸 삽입 (고정폭 줄맞춤 지원)
  ed.addEventListener('keydown', (e) => {
    if (e.key === 'Tab') {
      e.preventDefault();
      document.execCommand('insertText', false, '  ');
    }
  });
}

function execBoardCmd(id, cmd, val = null) {
  const ed = document.getElementById('board_ed_' + id);
  const w = toolkitState.widgets.find(x => x.id === id);
  if (!ed || !w) return;
  ed.focus();
  document.execCommand(cmd, false, val);
  w.data.html = ed.innerHTML;
  saveToolkitState();
}

function applyBoardFontSize(id, sizePx) {
  const ed = document.getElementById('board_ed_' + id);
  const w = toolkitState.widgets.find(x => x.id === id);
  if (!ed || !w) return;

  const sel = window.getSelection();
  // 드래그 선택된 텍스트가 있으면 해당 영역만 px 적용, 없으면 에디터 기본 크기 변경
  if (sel && sel.rangeCount > 0 && !sel.isCollapsed && ed.contains(sel.anchorNode)) {
    const range = sel.getRangeAt(0);
    const span = document.createElement('span');
    span.style.fontSize = sizePx + 'px';
    try {
      range.surroundContents(span);
    } catch (e) {
      span.appendChild(range.extractContents());
      range.insertNode(span);
    }
    w.data.html = ed.innerHTML;
    saveToolkitState();
  } else {
    w.data.fontSize = sizePx;
    saveToolkitState();
    renderWidgetBody(w);
  }
}

function toggleBoardBg(id) {
  const w = toolkitState.widgets.find(x => x.id === id);
  if (!w) return;
  w.data.bgMode = w.data.bgMode === 'chalk' ? 'white' : 'chalk';
  saveToolkitState();
  renderWidgetBody(w);
}

function clearBoardContent(id) {
  const w = toolkitState.widgets.find(x => x.id === id);
  if (!w) return;
  w.data.html = '';
  saveToolkitState();
  renderWidgetBody(w);
}