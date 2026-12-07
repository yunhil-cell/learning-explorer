// ==========================================
// [1] 시계 (디지털 · 아날로그 SVG · 가로형 자동 전환 · 6종 내부 색상 프리셋)
// ==========================================
const CLOCK_COLOR_PRESETS = [
  { key: 'auto',  label: '기본 테마', bg: 'var(--tk-surface)', color: 'var(--tk-text)' },
  { key: 'navy',  label: '네이비',    bg: '#0F172A', color: '#F8FAFC' },
  { key: 'chalk', label: '칠판 그린', bg: '#102B22', color: '#F8FAFC' },
  { key: 'cream', label: '웜 크림',   bg: '#FEF3C7', color: '#1E293B' },
  { key: 'sky',   label: '스카이',    bg: '#DBEAFE', color: '#0F172A' },
  { key: 'mint',  label: '민트',      bg: '#D1FAE5', color: '#064E3B' }
];

function buildAnalogClockSvg(id, showSec) {
  let ticks = '';
  for (let i = 0; i < 60; i++) {
    const angle = i * 6;
    const isMajor = i % 5 === 0;
    const y1 = isMajor ? 13 : 14;
    const y2 = isMajor ? 23 : 19;
    ticks += `<line x1="100" y1="${y1}" x2="100" y2="${y2}" stroke="${isMajor ? 'var(--clk-text, var(--tk-text))' : 'var(--clk-muted, var(--tk-text-muted))'}" stroke-width="${isMajor ? 2.5 : 1.1}" stroke-linecap="round" transform="rotate(${angle} 100 100)"/>`;
  }

  let nums = '';
  for (let n = 1; n <= 12; n++) {
    const rad = (n * 30 * Math.PI) / 180;
    const x = (100 + Math.sin(rad) * 66).toFixed(2);
    const y = (100 - Math.cos(rad) * 66).toFixed(2);
    nums += `<text x="${x}" y="${y}" text-anchor="middle" dominant-baseline="central" font-size="15.5" font-weight="700" fill="var(--clk-text, var(--tk-text))">${n}</text>`;
  }

  return `
    <svg class="tk-clock-analog" viewBox="0 0 200 200" aria-label="아날로그 시계">
      <circle cx="100" cy="100" r="94" fill="var(--clk-face-bg, var(--tk-surface-sub))" stroke="var(--clk-face-border, var(--tk-border-strong))" stroke-width="3"/>
      ${ticks}
      ${nums}
      <line id="clk_h_${id}" x1="100" y1="108" x2="100" y2="54" stroke="var(--clk-text, var(--tk-text))" stroke-width="5.6" stroke-linecap="round"/>
      <line id="clk_m_${id}" x1="100" y1="110" x2="100" y2="33" stroke="var(--clk-text, var(--tk-text))" stroke-width="3.6" stroke-linecap="round"/>
      ${showSec ? `<line id="clk_sh_${id}" x1="100" y1="116" x2="100" y2="25" stroke="#EF4444" stroke-width="1.8" stroke-linecap="round"/>` : ''}
      <circle cx="100" cy="100" r="5.5" fill="var(--clk-text, var(--tk-text))"/>
      <circle cx="100" cy="100" r="2.2" fill="${showSec ? '#EF4444' : 'var(--clk-face-bg, var(--tk-surface))'}"/>
    </svg>
  `;
}

function renderClockBody(w, body) {
  if (!w.data) w.data = {};
  const isAnalog = w.data.clockType === 'analog';
  const is12h = w.data.hourFormat === '12';
  const showSec = w.data.showSeconds !== false;
  const datePos = w.data.datePos === 'right' ? 'right' : 'left';
  const colorTheme = CLOCK_COLOR_PRESETS.some(p => p.key === w.data.colorTheme) ? w.data.colorTheme : 'auto';

  const gearIcon = (typeof TK_ICONS !== 'undefined' && TK_ICONS.settings) ? TK_ICONS.settings : '설정';
  const hdrExtra = document.getElementById('hdr_extra_' + w.id);
  if (hdrExtra) {
    hdrExtra.innerHTML = `
      <button class="tk-win-icon-btn ${w.data.showSettings ? 'active' : ''}" onclick="toggleClockSettings('${w.id}')" title="시계 설정">
        ${gearIcon}
      </button>
    `;
  }

  body.innerHTML = `
    <div class="tk-clock-wrap" data-date-pos="${datePos}" data-clk-theme="${colorTheme}">
      <div class="tk-clock-main">
        ${isAnalog
          ? buildAnalogClockSvg(w.id, showSec)
          : `
            <div class="tk-clock-time ${is12h ? 'is-12h' : ''}" id="clk_time_${w.id}">
              ${is12h ? `<span class="tk-clock-ampm" id="clk_ampm_${w.id}">오전</span>` : ''}
              <span id="clk_hm_${w.id}">00:00</span>${showSec ? `<span class="tk-clock-sec" id="clk_s_${w.id}">:00</span>` : ''}
            </div>
          `
        }
      </div>
      <div class="tk-clock-date" id="clk_date_${w.id}">
        <span class="tk-clock-date-md" id="clk_md_${w.id}"></span>
        <span class="tk-clock-date-day" id="clk_day_${w.id}"></span>
      </div>
    </div>
  `;

  if (typeof syncWidgetExternalPanel === 'function') {
    const swatchHtml = CLOCK_COLOR_PRESETS.map(p => `
      <button class="tk-clk-swatch ${colorTheme === p.key ? 'active' : ''}"
        style="background:${p.bg}; color:${p.color};"
        onclick="setClockOption('${w.id}', 'colorTheme', '${p.key}')">${p.label}</button>
    `).join('');

    syncWidgetExternalPanel(w, {
      open: Boolean(w.data.showSettings),
      title: '시계 설정',
      onCloseCode: `toggleClockSettings('${w.id}')`,
      defaultW: 360,
      defaultH: 545,
      html: `
        <div class="tk-ext-sec">
          <div class="tk-ext-label">시계 유형</div>
          <div class="tk-seg-group">
            <button class="tk-seg-btn ${!isAnalog ? 'active' : ''}" onclick="setClockOption('${w.id}', 'clockType', 'digital')">디지털</button>
            <button class="tk-seg-btn ${isAnalog ? 'active' : ''}" onclick="setClockOption('${w.id}', 'clockType', 'analog')">아날로그</button>
          </div>
        </div>
        <div class="tk-ext-sec" style="${isAnalog ? 'opacity:0.55;' : ''}">
          <div class="tk-ext-label">시간 표기 (디지털)</div>
          <div class="tk-seg-group">
            <button class="tk-seg-btn ${!is12h ? 'active' : ''}" onclick="setClockOption('${w.id}', 'hourFormat', '24')">24시간제</button>
            <button class="tk-seg-btn ${is12h ? 'active' : ''}" onclick="setClockOption('${w.id}', 'hourFormat', '12')">12시간 (오전/오후)</button>
          </div>
        </div>
        <div class="tk-ext-sec">
          <div class="tk-ext-label">초 표시</div>
          <div class="tk-seg-group">
            <button class="tk-seg-btn ${showSec ? 'active' : ''}" onclick="setClockOption('${w.id}', 'showSeconds', true)">ON</button>
            <button class="tk-seg-btn ${!showSec ? 'active' : ''}" onclick="setClockOption('${w.id}', 'showSeconds', false)">OFF</button>
          </div>
        </div>
        <div class="tk-ext-sec">
          <div class="tk-ext-label">가로형 창 날짜 위치</div>
          <div class="tk-seg-group">
            <button class="tk-seg-btn ${datePos === 'left' ? 'active' : ''}" onclick="setClockOption('${w.id}', 'datePos', 'left')">왼쪽</button>
            <button class="tk-seg-btn ${datePos === 'right' ? 'active' : ''}" onclick="setClockOption('${w.id}', 'datePos', 'right')">오른쪽</button>
          </div>
        </div>
        <div class="tk-ext-sec">
          <div class="tk-ext-label">시계 내부 색상</div>
          <div class="tk-clk-swatch-grid">${swatchHtml}</div>
        </div>
      `
    });
  }

  updateClockWidgets();
}

function toggleClockSettings(id) {
  const w = toolkitState.widgets.find(x => x.id === id);
  if (!w) return;
  if (!w.data) w.data = {};
  w.data.showSettings = !w.data.showSettings;
  renderWidgetBody(w);
}

function setClockOption(id, key, val) {
  const w = toolkitState.widgets.find(x => x.id === id);
  if (!w) return;
  if (!w.data) w.data = {};
  w.data[key] = val;
  saveToolkitState();
  renderWidgetBody(w);
}

function updateClockWidgets() {
  const now = new Date();
  const rawH = now.getHours();
  const rawM = now.getMinutes();
  const rawS = now.getSeconds();
  const h24 = String(rawH).padStart(2, '0');
  const h12 = String(rawH % 12 || 12).padStart(2, '0');
  const ampm = rawH >= 12 ? '오후' : '오전';
  const m = String(rawM).padStart(2, '0');
  const s = String(rawS).padStart(2, '0');
  const days = ['일요일', '월요일', '화요일', '수요일', '목요일', '금요일', '토요일'];
  const mdStr = `${now.getMonth() + 1}월 ${now.getDate()}일`;
  const dayStr = days[now.getDay()];

  const secDeg = rawS * 6;
  const minDeg = rawM * 6 + rawS * 0.1;
  const hourDeg = (rawH % 12) * 30 + rawM * 0.5;

  toolkitState.widgets.filter(w => w.type === 'clock').forEach(w => {
    const d = w.data || {};
    const isAnalog = d.clockType === 'analog';
    const is12h = d.hourFormat === '12';

    if (isAnalog) {
      const hHand = document.getElementById('clk_h_' + w.id);
      const mHand = document.getElementById('clk_m_' + w.id);
      const sHand = document.getElementById('clk_sh_' + w.id);
      if (hHand) hHand.setAttribute('transform', `rotate(${hourDeg} 100 100)`);
      if (mHand) mHand.setAttribute('transform', `rotate(${minDeg} 100 100)`);
      if (sHand) sHand.setAttribute('transform', `rotate(${secDeg} 100 100)`);
    } else {
      const ampmEl = document.getElementById('clk_ampm_' + w.id);
      const hmEl = document.getElementById('clk_hm_' + w.id);
      const sEl = document.getElementById('clk_s_' + w.id);
      if (ampmEl) ampmEl.innerText = ampm;
      if (hmEl) hmEl.innerText = `${is12h ? h12 : h24}:${m}`;
      if (sEl) sEl.innerText = `:${s}`;
    }

    const mdEl = document.getElementById('clk_md_' + w.id);
    const dayEl = document.getElementById('clk_day_' + w.id);
    if (mdEl) mdEl.innerText = mdStr;
    if (dayEl) dayEl.innerText = isAnalog ? `${dayStr} · ${ampm}` : dayStr;
  });

  if (typeof updateTimetableLiveState === 'function') {
    updateTimetableLiveState();
  }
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
  const curTotal = Number(w.data.totalSec) || 0;
  const dispSec = Math.ceil(Math.max(0, rt.remainMs) / 1000);
  const dispMinStr = String(Math.floor(dispSec / 60)).padStart(2, '0');
  const dispSecStr = String(dispSec % 60).padStart(2, '0');

  const warnOn = Boolean(w.data.warnEnabled);
  const warnBefore = Math.max(1, Number(w.data.warnBeforeSec ?? 10) || 10);
  const warnDur = Math.max(1, Number(w.data.warnDurationSec ?? 3) || 3);
  const endOn = w.data.endEnabled !== false;
  const endDur = Math.max(1, Number(w.data.endDurationSec ?? 3) || 3);
  const endSound = w.data.endSound || 'chime';

  const bar = getTimerBarState(rt.remainMs, curTotal || 1);
  const timerStateCls = rt.ended
    ? 'ended'
    : (isTimer && rt.running && rt.remainMs > 0
      ? (rt.remainMs <= 10000 ? 'is-urgent' : (rt.remainMs <= 30000 ? 'is-warn' : ''))
      : '');
  const gearIcon = (typeof TK_ICONS !== 'undefined' && TK_ICONS.settings) ? TK_ICONS.settings : '설정';
  const hdrExtra = document.getElementById('hdr_extra_' + w.id);
  if (hdrExtra) {
    hdrExtra.innerHTML = isTimer ? `
      <button class="tk-win-icon-btn ${w.data.showSettings ? 'active' : ''}" onclick="toggleTimerSettings('${w.id}')" title="시간 및 알람 설정">
        ${gearIcon}
      </button>
    ` : '';
  }

  const upSvg = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="18 15 12 9 6 15"/></svg>';
  const downSvg = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"/></svg>';
  const checkSvg = '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>';

  const displayInnerHtml = (isTimer && !rt.running)
    ? `
      <div class="tk-tm-editor" title="숫자를 클릭해 직접 입력하거나 화살표로 조절하세요">
        <div class="tk-tm-col">
          <button class="tk-tm-step" onclick="stepTimerUnit('${w.id}', 'min', 1)" title="1분 증가">${upSvg}</button>
          <input id="tm_in_m_${w.id}" class="tk-tm-input" type="text" inputmode="numeric" maxlength="2" value="${dispMinStr}"
            onfocus="this.select()" onchange="commitDirectTimerInput('${w.id}')"
            onkeydown="if(event.key==='Enter'){this.blur();} else if(event.key==='ArrowUp'){event.preventDefault();stepTimerUnit('${w.id}','min',1);} else if(event.key==='ArrowDown'){event.preventDefault();stepTimerUnit('${w.id}','min',-1);}">
          <button class="tk-tm-step" onclick="stepTimerUnit('${w.id}', 'min', -1)" title="1분 감소">${downSvg}</button>
        </div>
        <span class="tk-tm-colon">:</span>
        <div class="tk-tm-col">
          <button class="tk-tm-step" onclick="stepTimerUnit('${w.id}', 'sec', 10)" title="10초 증가">${upSvg}</button>
          <input id="tm_in_s_${w.id}" class="tk-tm-input" type="text" inputmode="numeric" maxlength="2" value="${dispSecStr}"
            onfocus="this.select()" onchange="commitDirectTimerInput('${w.id}')"
            onkeydown="if(event.key==='Enter'){this.blur();} else if(event.key==='ArrowUp'){event.preventDefault();stepTimerUnit('${w.id}','sec',10);} else if(event.key==='ArrowDown'){event.preventDefault();stepTimerUnit('${w.id}','sec',-10);}">
          <button class="tk-tm-step" onclick="stepTimerUnit('${w.id}', 'sec', -10)" title="10초 감소">${downSvg}</button>
        </div>
      </div>
    `
    : `<span id="tm_txt_${w.id}">${isTimer ? formatSecDisplay(rt.remainMs) : formatMsDisplay(rt.elapsedMs)}</span>`;

  body.innerHTML = `
    <div class="tk-timer-wrap">
      <div class="tk-timer-top">
        <div class="tk-timer-tabs">
          <button class="tk-timer-tab ${isTimer ? 'active' : ''}" onclick="switchTimerMode('${w.id}', 'timer')">타이머</button>
          <button class="tk-timer-tab ${!isTimer ? 'active' : ''}" onclick="switchTimerMode('${w.id}', 'stopwatch')">스톱워치</button>
        </div>
      </div>
      <div id="tm_disp_${w.id}" class="tk-timer-display ${timerStateCls}">
        ${displayInnerHtml}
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
    const warnBeforeOpts = [5, 10, 15, 30, 60];
    if (!warnBeforeOpts.includes(warnBefore)) warnBeforeOpts.push(warnBefore);
    warnBeforeOpts.sort((a, b) => a - b);

    const durOpts = [1, 3, 5, 10];
    const warnDurList = durOpts.includes(warnDur) ? durOpts : [...durOpts, warnDur].sort((a, b) => a - b);
    const endDurList = durOpts.includes(endDur) ? durOpts : [...durOpts, endDur].sort((a, b) => a - b);

    const presets = [1, 2, 3, 5, 10, 15, 20, 30, 40];
    const presetHtml = presets.map(m =>
      `<button class="tk-tm-preset-btn ${curTotal === m * 60 ? 'active' : ''}" onclick="setTimerPreset('${w.id}', ${m * 60})">${m}분</button>`
    ).join('');

    const extHtml = `
      <div class="tk-ext-sec">
        <div class="tk-ext-label">알람 설정</div>
        <button class="tk-tm-toggle-row ${warnOn ? 'warn-on' : ''}" onclick="toggleTimerAlarm('${w.id}', 'warn')">
          <span class="tk-tm-toggle-left">
            <span class="tk-tm-check">${checkSvg}</span>
            <span>종료 경고음</span>
          </span>
          <span style="font-size:0.74em; font-weight:700; color:${warnOn ? '#B45309' : 'var(--tk-text-muted)'};">${warnOn ? `${warnBefore}초 전` : 'OFF'}</span>
        </button>
        <div class="tk-tm-sub-row ${warnOn ? '' : 'is-dim'}">
          <select class="tk-board-select" onchange="updateTimerAlarmVal('${w.id}', 'warnBeforeSec', this.value, 1, 300); renderWidgetBody(toolkitState.widgets.find(x=>x.id==='${w.id}'));">
            ${warnBeforeOpts.map(v => `<option value="${v}" ${warnBefore === v ? 'selected' : ''}>${v >= 60 ? `${v / 60}분 전` : `${v}초 전`}</option>`).join('')}
          </select>
          <select class="tk-board-select" onchange="updateTimerAlarmVal('${w.id}', 'warnDurationSec', this.value, 1, 30)">
            ${warnDurList.map(v => `<option value="${v}" ${warnDur === v ? 'selected' : ''}>${v}초 지속</option>`).join('')}
          </select>
        </div>
        <button class="tk-tm-toggle-row ${endOn ? 'on' : ''}" onclick="toggleTimerAlarm('${w.id}', 'end')">
          <span class="tk-tm-toggle-left">
            <span class="tk-tm-check">${checkSvg}</span>
            <span>종료음</span>
          </span>
          <span style="font-size:0.74em; font-weight:700; color:${endOn ? 'var(--tk-accent)' : 'var(--tk-text-muted)'};">${endOn ? 'ON' : 'OFF'}</span>
        </button>
        <div class="tk-tm-sub-row ${endOn ? '' : 'is-dim'}">
          <select class="tk-board-select" onchange="updateTimerSound('${w.id}', this.value)">
            <option value="chime" ${endSound === 'chime' ? 'selected' : ''}>차임벨</option>
            <option value="dingdong" ${endSound === 'dingdong' ? 'selected' : ''}>딩동댕</option>
            <option value="beep" ${endSound === 'beep' ? 'selected' : ''}>전자비프</option>
            <option value="cuckoo" ${endSound === 'cuckoo' ? 'selected' : ''}>뻐꾹시계</option>
          </select>
          <select class="tk-board-select" style="flex:0.8;" onchange="updateTimerAlarmVal('${w.id}', 'endDurationSec', this.value, 1, 30)">
            ${endDurList.map(v => `<option value="${v}" ${endDur === v ? 'selected' : ''}>${v}초</option>`).join('')}
          </select>
          <button class="tk-mini-btn" style="padding:5px 8px;" onclick="previewTimerSound('${w.id}')">듣기</button>
        </div>
      </div>
      <div class="tk-ext-sec">
        <div class="tk-ext-label">빠른 시간 설정</div>
        <div class="tk-tm-preset-grid">${presetHtml}</div>
      </div>
      <div class="tk-ext-sec">
        <div class="tk-ext-sec-head">
          <span class="tk-ext-label">시간 증감</span>
          <span style="font-size:0.7em; color:var(--tk-text-muted);">실행 중에도 가능</span>
        </div>
        <div class="tk-tm-delta-grid">
          <button class="tk-tm-delta-btn" onclick="adjustRunningTimer('${w.id}', 60)"><span class="tk-tm-delta-dot plus">+</span>1분</button>
          <button class="tk-tm-delta-btn" onclick="adjustRunningTimer('${w.id}', 300)"><span class="tk-tm-delta-dot plus">+</span>5분</button>
          <button class="tk-tm-delta-btn" onclick="adjustRunningTimer('${w.id}', 600)"><span class="tk-tm-delta-dot plus">+</span>10분</button>
          <button class="tk-tm-delta-btn" onclick="adjustRunningTimer('${w.id}', -60)"><span class="tk-tm-delta-dot minus">-</span>1분</button>
          <button class="tk-tm-delta-btn" onclick="adjustRunningTimer('${w.id}', -300)"><span class="tk-tm-delta-dot minus">-</span>5분</button>
          <button class="tk-tm-delta-btn" onclick="adjustRunningTimer('${w.id}', -600)"><span class="tk-tm-delta-dot minus">-</span>10분</button>
        </div>
      </div>
    `;
    syncWidgetExternalPanel(w, {
      open: Boolean(isTimer && w.data.showSettings),
      title: '타이머 설정',
      onCloseCode: `toggleTimerSettings('${w.id}')`,
      defaultW: 320,
      defaultH: 500,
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

function commitDirectTimerInput(id, silent = false) {
  const w = toolkitState.widgets.find(x => x.id === id);
  const rt = timerRuntime[id];
  const mEl = document.getElementById('tm_in_m_' + id);
  const sEl = document.getElementById('tm_in_s_' + id);
  if (!w || !rt || !mEl || !sEl || rt.running) return;

  const m = Math.min(99, Math.max(0, parseInt(String(mEl.value).replace(/\D/g, ''), 10) || 0));
  const s = Math.min(59, Math.max(0, parseInt(String(sEl.value).replace(/\D/g, ''), 10) || 0));
  const total = m * 60 + s;

  w.data.totalSec = total;
  rt.remainMs = total * 1000;
  rt.ended = false;
  saveToolkitState();
  if (!silent) renderWidgetBody(w);
}

function stepTimerUnit(id, unit, delta) {
  const w = toolkitState.widgets.find(x => x.id === id);
  const rt = timerRuntime[id];
  if (!w || !rt || rt.running) return;

  commitDirectTimerInput(id, true);
  const curTotal = Math.ceil(Math.max(0, rt.remainMs) / 1000);
  let m = Math.floor(curTotal / 60);
  let s = curTotal % 60;

  if (unit === 'min') {
    m = Math.min(99, Math.max(0, m + delta));
  } else {
    s = s + delta;
    if (s >= 60) s = 0;
    else if (s < 0) s = 50;
  }

  const total = m * 60 + s;
  stopTimerAlarms(id);
  w.data.totalSec = total;
  rt.remainMs = total * 1000;
  rt.ended = false;
  saveToolkitState();
  renderWidgetBody(w);
}

function adjustRunningTimer(id, deltaSec) {
  const w = toolkitState.widgets.find(x => x.id === id);
  const rt = timerRuntime[id];
  if (!w || !rt || w.data.mode === 'stopwatch') return;

  if (!rt.running) {
    commitDirectTimerInput(id, true);
    const curSec = Math.ceil(Math.max(0, rt.remainMs) / 1000);
    const nextSec = Math.min(5999, Math.max(0, curSec + deltaSec));
    stopTimerAlarms(id);
    w.data.totalSec = nextSec;
    rt.remainMs = nextSec * 1000;
    rt.ended = false;
    saveToolkitState();
    renderWidgetBody(w);
    return;
  }

  const nextMs = Math.min(5999 * 1000, Math.max(1000, rt.remainMs + deltaSec * 1000));
  rt.remainMs = nextMs;
  if (nextMs > (Number(w.data.totalSec) || 1) * 1000) {
    w.data.totalSec = Math.ceil(nextMs / 1000);
  }
  const warnBeforeSec = Math.max(1, Number(w.data.warnBeforeSec ?? 10) || 10);
  if (Boolean(w.data.warnEnabled) && rt.remainMs > warnBeforeSec * 1000) {
    rt.warnTriggered = false;
  }

  const txt = document.getElementById('tm_txt_' + id);
  const barEl = document.getElementById('tm_bar_' + id);
  const disp = document.getElementById('tm_disp_' + id);
  if (txt) txt.innerHTML = formatSecDisplay(rt.remainMs);
  if (barEl) {
    const bar = getTimerBarState(rt.remainMs, w.data.totalSec || 1);
    barEl.style.width = bar.pct + '%';
    barEl.style.background = bar.color;
  }
  if (disp) {
    const isUrgent = rt.remainMs <= 10000;
    const isWarn = rt.remainMs > 10000 && rt.remainMs <= 30000;
    disp.classList.toggle('is-urgent', isUrgent);
    disp.classList.toggle('is-warn', isWarn);
  }
  saveToolkitState();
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

  if (w.data.mode !== 'stopwatch') {
    commitDirectTimerInput(id, true);
    if (rt.remainMs <= 0) {
      if ((Number(w.data.totalSec) || 0) > 0) {
        rt.remainMs = Number(w.data.totalSec) * 1000;
      } else {
        return;
      }
    }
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
      const isUrgent = isTimer && rt.running && !rt.ended && rt.remainMs > 0 && rt.remainMs <= 10000;
      const isWarn = isTimer && rt.running && !rt.ended && rt.remainMs > 10000 && rt.remainMs <= 30000;
      disp.classList.toggle('ended', rt.ended);
      disp.classList.toggle('is-urgent', isUrgent);
      disp.classList.toggle('is-warn', isWarn);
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
      defaultW: 290,
      defaultH: 285,
      html: `
        <div class="tk-ext-sec">
          <label class="tk-ext-label" for="dd_lbl_${w.id}">일정 제목</label>
          <input id="dd_lbl_${w.id}" class="tk-ext-input" type="text" placeholder="일정 제목">
          <label class="tk-ext-label" for="dd_dt_${w.id}">목표 날짜</label>
          <input id="dd_dt_${w.id}" class="tk-ext-input" type="date">
          <div class="tk-ext-btn-row" style="margin-top:4px;">
            <button class="tk-mini-btn primary" onclick="saveDdaySettings('${w.id}')">적용</button>
          </div>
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
        <button class="tk-pill-btn tactile" onclick="rollDice('${w.id}')">던지기</button>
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
  if (typeof isToolkitSoundOn === 'function' && !isToolkitSoundOn()) return;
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
    <div style="width:100%; height:100%; display:flex; flex-direction:column; align-items:center; gap:8px; padding:10px 12px 12px; background:var(--tk-surface-sub); min-height:0;">
      ${label ? `<div style="flex-shrink:0; font-size:0.86em; font-weight:700; color:var(--tk-text); max-width:100%; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; text-align:center;">${escapeTkHtml(label)}</div>` : ''}
      <div class="tk-qr-stage">
        <div id="qr_box_${w.id}" class="tk-qr-frame"></div>
      </div>
    </div>
  `;

  const box = document.getElementById('qr_box_' + w.id);
  if (box && typeof QRCode !== 'undefined') {
    new QRCode(box, { text: url, width: 384, height: 384 });
  } else if (box) {
    box.innerHTML = '<div style="font-size:0.8em; color:#EF4444;">QR 라이브러리를 불러오지 못했습니다.</div>';
  }

  if (typeof syncWidgetExternalPanel === 'function') {
    syncWidgetExternalPanel(w, {
      open: Boolean(w.data.showSettings),
      title: 'QR 코드 설정',
      onCloseCode: `toggleQrSettings('${w.id}')`,
      defaultW: 310,
      defaultH: 285,
      html: `
        <div class="tk-ext-sec">
          <label class="tk-ext-label" for="qr_lbl_${w.id}">안내 제목</label>
          <input id="qr_lbl_${w.id}" class="tk-ext-input" type="text" placeholder="안내 제목 (예: 설문 참여)">
          <label class="tk-ext-label" for="qr_in_${w.id}">공유할 URL</label>
          <input id="qr_in_${w.id}" class="tk-ext-input" type="text" placeholder="https://...">
          <div class="tk-ext-btn-row" style="margin-top:4px;">
            <button class="tk-mini-btn primary" onclick="updateQrUrl('${w.id}')">생성</button>
          </div>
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
// [8] 판서/문서 에디터 (서식 툴바 + 외부 문서 스타일 설정창)
// ==========================================
function renderBoardBody(w, body) {
  if (!w.data) w.data = {};
  const fontSize = Number(w.data.fontSize) || 60;
  const bgMode = ['white', 'chalk', 'slate'].includes(w.data.bgMode) ? w.data.bgMode : 'white';
  const fontType = w.data.fontType === 'mono' ? 'mono' : 'sans';
  const lineHeight = [1.2, 1.35, 1.55, 1.8].includes(Number(w.data.lineHeight)) ? Number(w.data.lineHeight) : 1.35;
  const letterSpacing = ['-0.03em', '0em', '0.04em'].includes(w.data.letterSpacing) ? w.data.letterSpacing : '0em';
  const wordBreak = w.data.wordBreak === 'break-all' ? 'break-all' : 'keep-all';

  const gearIcon = (typeof TK_ICONS !== 'undefined' && TK_ICONS.settings) ? TK_ICONS.settings : '설정';
  const hdrExtra = document.getElementById('hdr_extra_' + w.id);
  if (hdrExtra) {
    hdrExtra.innerHTML = `
      <button class="tk-win-icon-btn ${w.data.showSettings ? 'active' : ''}" onclick="toggleBoardSettings('${w.id}')" title="문서 스타일 설정">
        ${gearIcon}
      </button>
    `;
  }

  const sizeList = [20, 24, 28, 32, 36, 42, 48, 60, 72, 84, 96];
  const sizeOpts = sizeList.map(sz =>
    `<option value="${sz}" ${fontSize === sz ? 'selected' : ''}>${sz}px</option>`
  ).join('');

  const bgCls = bgMode === 'chalk' ? 'chalk-mode' : (bgMode === 'slate' ? 'slate-mode' : '');
  const edCls = [
    'tk-board-editor',
    fontType === 'mono' ? 'is-mono' : '',
    wordBreak === 'break-all' ? 'is-break-all' : ''
  ].filter(Boolean).join(' ');

  body.innerHTML = `
    <div class="tk-board-wrap ${bgCls}">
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
        <button class="tk-board-btn" data-cmd="bold" onmousedown="event.preventDefault(); execBoardCmd('${w.id}', 'bold')" title="굵게 (Ctrl+B)"><b>B</b></button>
        <button class="tk-board-btn" data-cmd="underline" onmousedown="event.preventDefault(); execBoardCmd('${w.id}', 'underline')" title="밑줄 (Ctrl+U)"><u>U</u></button>
        <button class="tk-board-btn" data-cmd="strikeThrough" onmousedown="event.preventDefault(); execBoardCmd('${w.id}', 'strikeThrough')" title="취소선"><s>S</s></button>
        <button class="tk-board-btn" data-cmd="insertUnorderedList" onmousedown="event.preventDefault(); execBoardCmd('${w.id}', 'insertUnorderedList')" title="글머리 기호">• 목록</button>
        <button class="tk-board-btn" data-cmd="insertOrderedList" onmousedown="event.preventDefault(); execBoardCmd('${w.id}', 'insertOrderedList')" title="번호 매기기">1. 목록</button>
        <button class="tk-board-btn" onmousedown="event.preventDefault(); execBoardCmd('${w.id}', 'removeFormat')" title="선택 영역 서식 제거">서식제거</button>
        <button class="tk-board-btn" onclick="clearBoardContent('${w.id}')" title="전체 내용 지우기">지우기</button>
      </div>
      <div id="board_ed_${w.id}" class="${edCls}" contenteditable="true"
        style="font-size:${fontSize}px; --board-lh:${lineHeight}; --board-ls:${letterSpacing};"></div>
    </div>
  `;

  const ed = document.getElementById('board_ed_' + w.id);
  ed.innerHTML = w.data.html || '';

  ed.addEventListener('input', () => {
    w.data.html = ed.innerHTML;
    saveToolkitState();
    syncBoardToolbarState(w.id);
  });

  ['keyup', 'mouseup', 'focus'].forEach(evt => {
    ed.addEventListener(evt, () => syncBoardToolbarState(w.id));
  });

  if (!window._tkBoardSelBound) {
    window._tkBoardSelBound = true;
    document.addEventListener('selectionchange', () => {
      const active = document.activeElement;
      if (active && active.id && active.id.startsWith('board_ed_')) {
        syncBoardToolbarState(active.id.slice('board_ed_'.length));
      }
    });
  }

  // 외부 웹/한글에서 복사 시 엉뚱한 서식 유입을 막기 위해 순수 텍스트로 붙여넣기
  ed.addEventListener('paste', (e) => {
    e.preventDefault();
    const text = (e.clipboardData || window.clipboardData).getData('text/plain');
    document.execCommand('insertText', false, text);
  });

  // 목록 내부에서는 Tab/Shift+Tab 들여쓰기·내어쓰기, 일반 본문에서는 글꼴에 맞는 공백 삽입
  ed.addEventListener('keydown', (e) => {
    if (e.key === 'Tab') {
      e.preventDefault();
      const sel = window.getSelection();
      const anchor = sel && sel.anchorNode;
      const inList = anchor && (anchor.nodeType === 1 ? anchor : anchor.parentElement)?.closest('li');
      if (inList) {
        document.execCommand(e.shiftKey ? 'outdent' : 'indent');
      } else if (!e.shiftKey) {
        document.execCommand('insertText', false, fontType === 'mono' ? '  ' : '    ');
      }
      w.data.html = ed.innerHTML;
      saveToolkitState();
    }
  });

  if (typeof syncWidgetExternalPanel === 'function') {
    syncWidgetExternalPanel(w, {
      open: Boolean(w.data.showSettings),
      title: '판서 스타일 설정',
      onCloseCode: `toggleBoardSettings('${w.id}')`,
      defaultW: 310,
      defaultH: 485,
      html: `
        <div class="tk-ext-sec">
          <div class="tk-ext-label">글꼴</div>
          <div class="tk-seg-group">
            <button class="tk-seg-btn ${fontType === 'sans' ? 'active' : ''}" onclick="setBoardOption('${w.id}', 'fontType', 'sans')">일반 (네오)</button>
            <button class="tk-seg-btn ${fontType === 'mono' ? 'active' : ''}" onclick="setBoardOption('${w.id}', 'fontType', 'mono')">고정폭 (줄맞춤)</button>
          </div>
        </div>
        <div class="tk-ext-sec">
          <div class="tk-ext-label">줄간격</div>
          <div class="tk-seg-group">
            <button class="tk-seg-btn ${lineHeight === 1.2 ? 'active' : ''}" onclick="setBoardOption('${w.id}', 'lineHeight', 1.2)">좁게</button>
            <button class="tk-seg-btn ${lineHeight === 1.35 ? 'active' : ''}" onclick="setBoardOption('${w.id}', 'lineHeight', 1.35)">보통</button>
            <button class="tk-seg-btn ${lineHeight === 1.55 ? 'active' : ''}" onclick="setBoardOption('${w.id}', 'lineHeight', 1.55)">넓게</button>
            <button class="tk-seg-btn ${lineHeight === 1.8 ? 'active' : ''}" onclick="setBoardOption('${w.id}', 'lineHeight', 1.8)">매우넓게</button>
          </div>
        </div>
        <div class="tk-ext-sec">
          <div class="tk-ext-label">자간</div>
          <div class="tk-seg-group">
            <button class="tk-seg-btn ${letterSpacing === '-0.03em' ? 'active' : ''}" onclick="setBoardOption('${w.id}', 'letterSpacing', '-0.03em')">좁게</button>
            <button class="tk-seg-btn ${letterSpacing === '0em' ? 'active' : ''}" onclick="setBoardOption('${w.id}', 'letterSpacing', '0em')">보통</button>
            <button class="tk-seg-btn ${letterSpacing === '0.04em' ? 'active' : ''}" onclick="setBoardOption('${w.id}', 'letterSpacing', '0.04em')">넓게</button>
          </div>
        </div>
        <div class="tk-ext-sec">
          <div class="tk-ext-label">줄바꿈 방식</div>
          <div class="tk-seg-group">
            <button class="tk-seg-btn ${wordBreak === 'keep-all' ? 'active' : ''}" onclick="setBoardOption('${w.id}', 'wordBreak', 'keep-all')">단어 단위</button>
            <button class="tk-seg-btn ${wordBreak === 'break-all' ? 'active' : ''}" onclick="setBoardOption('${w.id}', 'wordBreak', 'break-all')">글자 단위</button>
          </div>
        </div>
        <div class="tk-ext-sec">
          <div class="tk-ext-label">판서 배경</div>
          <div class="tk-seg-group">
            <button class="tk-seg-btn ${bgMode === 'white' ? 'active' : ''}" onclick="setBoardOption('${w.id}', 'bgMode', 'white')">화이트</button>
            <button class="tk-seg-btn ${bgMode === 'chalk' ? 'active' : ''}" onclick="setBoardOption('${w.id}', 'bgMode', 'chalk')">칠판</button>
            <button class="tk-seg-btn ${bgMode === 'slate' ? 'active' : ''}" onclick="setBoardOption('${w.id}', 'bgMode', 'slate')">다크</button>
          </div>
        </div>
      `
    });
  }
}

function toggleBoardSettings(id) {
  const w = toolkitState.widgets.find(x => x.id === id);
  if (!w) return;
  if (!w.data) w.data = {};
  w.data.showSettings = !w.data.showSettings;
  renderWidgetBody(w);
}

function setBoardOption(id, key, val) {
  const w = toolkitState.widgets.find(x => x.id === id);
  if (!w) return;
  if (!w.data) w.data = {};
  w.data[key] = val;
  saveToolkitState();
  renderWidgetBody(w);
}

function syncBoardToolbarState(id) {
  const body = document.getElementById('body_' + id);
  if (!body) return;
  body.querySelectorAll('.tk-board-btn[data-cmd]').forEach(btn => {
    const cmd = btn.getAttribute('data-cmd');
    let isOn = false;
    try {
      isOn = document.queryCommandState(cmd);
    } catch (e) {
      isOn = false;
    }
    btn.classList.toggle('active', Boolean(isOn));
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
  syncBoardToolbarState(id);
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

function clearBoardContent(id) {
  const w = toolkitState.widgets.find(x => x.id === id);
  if (!w) return;
  w.data.html = '';
  saveToolkitState();
  renderWidgetBody(w);
}

// ==========================================
// [9] 요일별 시간표 (수동 편집 · .hwpx 업로드 · Ctrl+V 표 붙여넣기 · 시정표)
// ==========================================
const TT_DAYS = [
  { key: 'mon', label: '월', full: '월요일' },
  { key: 'tue', label: '화', full: '화요일' },
  { key: 'wed', label: '수', full: '수요일' },
  { key: 'thu', label: '목', full: '목요일' },
  { key: 'fri', label: '금', full: '금요일' }
];

// 기본 시정표: 1~4교시(10분 휴식), 점심(50분), 5~6교시 연속(휴식 없음, 14:20 종료)
const TT_PRESET_CONTINUOUS = [
  { start: '09:00', end: '09:40' },
  { start: '09:50', end: '10:30' },
  { start: '10:40', end: '11:20' },
  { start: '11:30', end: '12:10' },
  { start: '13:00', end: '13:40' },
  { start: '13:40', end: '14:20' },
  { start: '14:30', end: '15:10' }
];

const TT_PRESET_BREAK10 = [
  { start: '09:00', end: '09:40' },
  { start: '09:50', end: '10:30' },
  { start: '10:40', end: '11:20' },
  { start: '11:30', end: '12:10' },
  { start: '13:00', end: '13:40' },
  { start: '13:50', end: '14:30' },
  { start: '14:40', end: '15:20' }
];

let _ttLastMinuteKey = '';

function getTodayWeekdayKey() {
  const d = new Date().getDay();
  const map = { 1: 'mon', 2: 'tue', 3: 'wed', 4: 'thu', 5: 'fri' };
  return map[d] || 'mon';
}

function ensureTimetableData(w) {
  if (!w.data) w.data = {};
  const pCount = Math.min(7, Math.max(4, Number(w.data.periodCount) || 6));
  w.data.periodCount = pCount;
  if (!Array.isArray(w.data.bellTimes) || w.data.bellTimes.length < 7) {
    const base = Array.isArray(w.data.bellTimes) ? w.data.bellTimes : [];
    w.data.bellTimes = TT_PRESET_CONTINUOUS.map((def, idx) => ({
      start: (base[idx] && base[idx].start) || def.start,
      end: (base[idx] && base[idx].end) || def.end
    }));
  }
  if (!w.data.days || typeof w.data.days !== 'object') {
    w.data.days = {};
  }
  TT_DAYS.forEach(day => {
    if (!w.data.days[day.key] || typeof w.data.days[day.key] !== 'object') {
      w.data.days[day.key] = { event: '', supplies: '', periods: [] };
    }
    const dObj = w.data.days[day.key];
    if (!Array.isArray(dObj.periods)) dObj.periods = [];
    while (dObj.periods.length < 7) {
      dObj.periods.push({ subject: '', detail: '', page: '' });
    }
  });
}

function timeStrToMinutes(str) {
  const m = String(str || '').match(/^(\d{1,2}):(\d{2})$/);
  if (!m) return -1;
  return Number(m[1]) * 60 + Number(m[2]);
}

function getTimetableStatus(w, dayKey) {
  const now = new Date();
  const todayKey = getTodayWeekdayKey();
  const isWeekday = now.getDay() >= 1 && now.getDay() <= 5;
  if (!isWeekday || dayKey !== todayKey) {
    return { currentIdx: -1, nextIdx: -1 };
  }
  const nowMin = now.getHours() * 60 + now.getMinutes();
  const count = w.data.periodCount || 6;
  const periods = (w.data.days[dayKey] && w.data.days[dayKey].periods) || [];

  let currentIdx = -1;
  let nextIdx = -1;
  for (let i = 0; i < count; i++) {
    const subj = (periods[i] && periods[i].subject || '').trim();
    if (!subj) continue;
    const bt = w.data.bellTimes[i];
    if (!bt) continue;
    const st = timeStrToMinutes(bt.start);
    const en = timeStrToMinutes(bt.end);
    if (st < 0 || en < 0) continue;
    if (nowMin >= st && nowMin < en) {
      currentIdx = i;
      break;
    }
    if (nowMin < st && nextIdx === -1) {
      nextIdx = i;
    }
  }
  return { currentIdx, nextIdx: currentIdx === -1 ? nextIdx : -1 };
}

function updateTimetableLiveState() {
  const now = new Date();
  const key = `${now.getDay()}_${now.getHours()}_${now.getMinutes()}`;
  if (key === _ttLastMinuteKey) return;
  _ttLastMinuteKey = key;
  toolkitState.widgets.filter(w => w.type === 'timetable').forEach(w => {
    renderWidgetBody(w);
  });
}

function renderTimetableBody(w, body) {
  ensureTimetableData(w);
  const todayKey = getTodayWeekdayKey();
  const isWeekday = new Date().getDay() >= 1 && new Date().getDay() <= 5;
  if (!w._viewDay || !TT_DAYS.some(d => d.key === w._viewDay)) {
    w._viewDay = todayKey;
  }
  const dayKey = w._viewDay;
  const dayMeta = TT_DAYS.find(d => d.key === dayKey) || TT_DAYS[0];
  const dayData = w.data.days[dayKey];
  const showDetail = Boolean(w.data.showDetail);
  const showTime = Boolean(w.data.showTime);
  const pCount = w.data.periodCount || 6;
  const status = getTimetableStatus(w, dayKey);
  const isViewingToday = isWeekday && dayKey === todayKey;

  const gearIcon = (typeof TK_ICONS !== 'undefined' && TK_ICONS.settings) ? TK_ICONS.settings : '설정';
  const hdrExtra = document.getElementById('hdr_extra_' + w.id);
  if (hdrExtra) {
    hdrExtra.innerHTML = `
      <button class="tk-win-icon-btn ${w.data.showSettings ? 'active' : ''}" onclick="toggleTimetableSettings('${w.id}')" title="시간표 편집 및 불러오기">
        ${gearIcon}
      </button>
    `;
  }

  const visibleRows = [];
  for (let i = 0; i < pCount; i++) {
    const p = dayData.periods[i] || {};
    const subj = (p.subject || '').trim();
    if (!subj) continue;
    const bt = w.data.bellTimes[i] || { start: '', end: '' };
    const isCur = status.currentIdx === i;
    const isNext = status.nextIdx === i;
    const detailParts = [String(p.detail || '').trim(), String(p.page || '').trim()].filter(Boolean);

    visibleRows.push(`
      <div class="tk-tt-row ${showTime ? 'has-time' : ''} ${isCur ? 'is-current' : (isNext ? 'is-next' : '')}">
        <div class="tk-tt-period-col">
          <span class="tk-tt-period-num">${i + 1}교시</span>
          ${showTime ? `<span class="tk-tt-period-time">(${escapeTkHtml(bt.start)}~${escapeTkHtml(bt.end)})</span>` : ''}
        </div>
        <div class="tk-tt-main-col">
          <div class="tk-tt-subject">${escapeTkHtml(subj)}</div>
          ${showDetail && detailParts.length ? `<div class="tk-tt-detail">${escapeTkHtml(detailParts.join(' · '))}</div>` : ''}
        </div>
      </div>
    `);
  }

  const hasEvent = Boolean((dayData.event || '').trim());
  const hasSupplies = Boolean((dayData.supplies || '').trim());

  body.innerHTML = `
    <div class="tk-tt-wrap">
      <div class="tk-tt-daybar">
        <button class="tk-tt-nav-btn" onclick="stepTimetableDay('${w.id}', -1)" title="이전 요일">&lt;</button>
        <div class="tk-tt-day-title">
          <span>${dayMeta.full} 시간표</span>
          ${isViewingToday ? '<span class="tk-tt-today-pill">오늘</span>' : (isWeekday ? `<button class="tk-mini-btn" style="padding:2px 7px; font-size:0.72em;" onclick="jumpTimetableToday('${w.id}')">오늘</button>` : '')}
        </div>
        <button class="tk-tt-nav-btn" onclick="stepTimetableDay('${w.id}', 1)" title="다음 요일">&gt;</button>
      </div>
      <div class="tk-tt-list">
        ${visibleRows.length ? visibleRows.join('') : `
          <div class="tk-tt-empty">
            <div>${dayMeta.full} 시간표가 비어 있습니다.</div>
            <button class="tk-mini-btn primary" onclick="toggleTimetableSettings('${w.id}')">시간표 입력 / 불러오기</button>
          </div>
        `}
      </div>
      ${(hasEvent || hasSupplies) ? `
        <div class="tk-tt-footer">
          ${hasEvent ? `<div class="tk-tt-info-line"><span class="tk-tt-info-tag">행사</span><span>${escapeTkHtml(dayData.event)}</span></div>` : ''}
          ${hasSupplies ? `<div class="tk-tt-info-line"><span class="tk-tt-info-tag">준비물</span><span>${escapeTkHtml(dayData.supplies)}</span></div>` : ''}
        </div>
      ` : ''}
    </div>
  `;

  syncTimetableSettingsPanel(w);
}

function stepTimetableDay(id, delta) {
  const w = toolkitState.widgets.find(x => x.id === id);
  if (!w) return;
  const idx = Math.max(0, TT_DAYS.findIndex(d => d.key === w._viewDay));
  w._viewDay = TT_DAYS[(idx + delta + TT_DAYS.length) % TT_DAYS.length].key;
  renderWidgetBody(w);
}

function jumpTimetableToday(id) {
  const w = toolkitState.widgets.find(x => x.id === id);
  if (!w) return;
  w._viewDay = getTodayWeekdayKey();
  renderWidgetBody(w);
}

function toggleTimetableSettings(id) {
  const w = toolkitState.widgets.find(x => x.id === id);
  if (!w) return;
  w.data.showSettings = !w.data.showSettings;
  renderWidgetBody(w);
}

function setTimetableTab(id, tab) {
  const w = toolkitState.widgets.find(x => x.id === id);
  if (!w) return;
  w._ttTab = tab;
  renderWidgetBody(w);
}

function setTimetableEditDay(id, dayKey) {
  const w = toolkitState.widgets.find(x => x.id === id);
  if (!w) return;
  w._editDay = dayKey;
  w._viewDay = dayKey;
  renderWidgetBody(w);
}

function toggleTimetableDetail(id, on) {
  const w = toolkitState.widgets.find(x => x.id === id);
  if (!w) return;
  w.data.showDetail = Boolean(on);
  saveToolkitState();
  renderWidgetBody(w);
}

function toggleTimetableTime(id, on) {
  const w = toolkitState.widgets.find(x => x.id === id);
  if (!w) return;
  w.data.showTime = Boolean(on);
  saveToolkitState();
  renderWidgetBody(w);
}

function syncTimetableSettingsPanel(w) {
  if (typeof syncWidgetExternalPanel !== 'function') return;
  if (!w.data.showSettings) {
    syncWidgetExternalPanel(w, { open: false });
    return;
  }

  const tab = w._ttTab || 'edit';
  const editDay = w._editDay || w._viewDay || getTodayWeekdayKey();
  const pCount = w.data.periodCount || 6;
  const dObj = w.data.days[editDay];
  const showDetail = Boolean(w.data.showDetail);
  const showTime = Boolean(w.data.showTime);

  let tabContentHtml = '';

  if (tab === 'edit') {
    const dayBtns = TT_DAYS.map(d =>
      `<button class="tk-seg-btn ${editDay === d.key ? 'active' : ''}" onclick="setTimetableEditDay('${w.id}', '${d.key}')">${d.label}</button>`
    ).join('');

    const rowModeCls = showDetail ? '' : 'is-simple';
    let rowsHtml = '';
    for (let i = 0; i < pCount; i++) {
      const p = dObj.periods[i] || { subject: '', detail: '', page: '' };
      rowsHtml += `
        <div class="tk-tt-edit-row ${rowModeCls}">
          <span class="tk-tt-period-cell">${i + 1}교시</span>
          <input id="tt_sub_${w.id}_${i}" class="is-center" type="text" placeholder="과목 입력" value="${escapeTkHtml(p.subject || '')}">
          ${showDetail ? `
            <input id="tt_det_${w.id}_${i}" type="text" placeholder="(선택)" value="${escapeTkHtml(p.detail || '')}">
            <input id="tt_pg_${w.id}_${i}" class="is-center" type="text" placeholder="(선택)" value="${escapeTkHtml(p.page || '')}">
          ` : ''}
        </div>
      `;
    }

    tabContentHtml = `
      <div class="tk-ext-sec">
        <div class="tk-seg-group">${dayBtns}</div>
        <div class="tk-tt-table">
          <div class="tk-tt-edit-row is-head ${rowModeCls}">
            <span>교시</span><span>과목명</span>${showDetail ? '<span>학습 내용</span><span>쪽수</span>' : ''}
          </div>
          ${rowsHtml}
        </div>
        <div class="tk-tt-meta-inputs">
          <div class="tk-tt-meta-row">
            <span>행사</span>
            <input id="tt_evt_${w.id}" type="text" placeholder="(선택)" value="${escapeTkHtml(dObj.event || '')}">
          </div>
          <div class="tk-tt-meta-row">
            <span>준비물</span>
            <input id="tt_sup_${w.id}" type="text" placeholder="(선택)" value="${escapeTkHtml(dObj.supplies || '')}">
          </div>
        </div>
        <div class="tk-ext-btn-row">
          <button class="tk-mini-btn primary" style="flex:2;" onclick="saveTimetableDayEdit('${w.id}', '${editDay}')">저장 적용</button>
          <button class="tk-mini-btn danger" onclick="clearTimetableDay('${w.id}', '${editDay}')">요일 비우기</button>
        </div>
      </div>
      <div class="tk-ext-sec">
        <div class="tk-ext-sec-head">
          <span class="tk-ext-label">서버 백업 동기화</span>
          <span class="tk-ext-msg">${escapeTkHtml(w._ttMsg || '')}</span>
        </div>
        <div class="tk-ext-btn-row">
          <button class="tk-mini-btn primary" onclick="uploadTimetableToFirebase('${w.id}')">업로드</button>
          <button class="tk-mini-btn" onclick="downloadTimetableFromFirebase('${w.id}')">다운로드</button>
        </div>
      </div>
    `;
  } else if (tab === 'import') {
    tabContentHtml = `
      <div class="tk-ext-sec">
        <div class="tk-ext-label">1. 한글 파일(.hwpx) 직접 업로드</div>
        <input id="tt_hwpx_in_${w.id}" type="file" accept=".hwpx" style="display:none;" onchange="handleTimetableHwpxUpload('${w.id}', this)">
        <div class="tk-ext-btn-row">
          <button class="tk-mini-btn primary" onclick="document.getElementById('tt_hwpx_in_${w.id}').click()">주간학습안내 (.hwpx) 파일 선택</button>
        </div>
        <div class="tk-ext-help">
          최신 한글 저장 형식(.hwpx)을 브라우저에서 바로 분석해 월~금 시간표·학습내용·행사·준비물을 자동으로 채웁니다.
        </div>
      </div>
      <div class="tk-ext-sec">
        <div class="tk-ext-label">2. 구형 한글(.hwp) · 엑셀 표 붙여넣기</div>
        <div id="tt_paste_${w.id}" class="tk-tt-paste-box" contenteditable="true">
          여기를 클릭한 뒤<br>한글/엑셀에서 복사한 시간표 표를<br>Ctrl + V 로 붙여넣으세요
        </div>
        <div class="tk-ext-msg">${escapeTkHtml(w._ttMsg || '')}</div>
      </div>
    `;
  } else {
    const countOpts = [4, 5, 6, 7].map(n =>
      `<option value="${n}" ${pCount === n ? 'selected' : ''}>${n}교시까지</option>`
    ).join('');

    let bellRows = '';
    for (let i = 0; i < pCount; i++) {
      const bt = w.data.bellTimes[i] || TT_PRESET_CONTINUOUS[i];
      bellRows += `
        <div class="tk-tt-bell-row">
          <span>${i + 1}교시</span>
          <input id="tt_bs_${w.id}_${i}" type="time" value="${escapeTkHtml(bt.start)}">
          <span style="text-align:center;">~</span>
          <input id="tt_be_${w.id}_${i}" type="time" value="${escapeTkHtml(bt.end)}">
        </div>
      `;
    }

    tabContentHtml = `
      <div class="tk-ext-sec">
        <div class="tk-ext-sec-head">
          <span class="tk-ext-label">하루 최대 교시</span>
          <select class="tk-board-select" onchange="setTimetablePeriodCount('${w.id}', Number(this.value))">${countOpts}</select>
        </div>
        <div style="display:flex; flex-direction:column; gap:5px;">${bellRows}</div>
        <div class="tk-ext-btn-row">
          <button class="tk-mini-btn" onclick="applyTimetableBellPreset('${w.id}', 'cont')">5·6교시 연속</button>
          <button class="tk-mini-btn" onclick="applyTimetableBellPreset('${w.id}', 'break10')">10분 휴식</button>
        </div>
        <div class="tk-ext-btn-row">
          <button class="tk-mini-btn primary" onclick="saveTimetableBells('${w.id}')">시정표 저장</button>
        </div>
      </div>
    `;
  }

  syncWidgetExternalPanel(w, {
    open: true,
    title: '시간표 설정',
    onCloseCode: `toggleTimetableSettings('${w.id}')`,
    defaultW: 480,
    defaultH: 540,
    html: `
      <div style="display:flex; flex-direction:column; gap:6px; background:var(--tk-surface-sub); padding:8px 10px; border-radius:10px; border:1px solid var(--tk-border);">
        <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
          <span style="font-size:0.76em; font-weight:700; color:var(--tk-text-sub); white-space:nowrap;">화면 표시</span>
          <div class="tk-seg-group" style="padding:2px; flex-shrink:0;">
            <button class="tk-seg-btn ${!showDetail ? 'active' : ''}" style="padding:4px 10px; font-size:0.74em; white-space:nowrap;" onclick="toggleTimetableDetail('${w.id}', false)">과목만 크게</button>
            <button class="tk-seg-btn ${showDetail ? 'active' : ''}" style="padding:4px 10px; font-size:0.74em; white-space:nowrap;" onclick="toggleTimetableDetail('${w.id}', true)">내용 포함</button>
          </div>
        </div>
        <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
          <span style="font-size:0.76em; font-weight:700; color:var(--tk-text-sub); white-space:nowrap;">교시 시간</span>
          <div class="tk-seg-group" style="padding:2px; flex-shrink:0;">
            <button class="tk-seg-btn ${!showTime ? 'active' : ''}" style="padding:4px 10px; font-size:0.74em; white-space:nowrap;" onclick="toggleTimetableTime('${w.id}', false)">숨기기</button>
            <button class="tk-seg-btn ${showTime ? 'active' : ''}" style="padding:4px 10px; font-size:0.74em; white-space:nowrap;" onclick="toggleTimetableTime('${w.id}', true)">표시</button>
          </div>
        </div>
      </div>
      <div class="tk-seg-group">
        <button class="tk-seg-btn ${tab === 'edit' ? 'active' : ''}" style="font-size:0.76em; white-space:nowrap;" onclick="setTimetableTab('${w.id}', 'edit')">시간표 편집</button>
        <button class="tk-seg-btn ${tab === 'import' ? 'active' : ''}" style="font-size:0.76em; white-space:nowrap;" onclick="setTimetableTab('${w.id}', 'import')">한글 불러오기</button>
        <button class="tk-seg-btn ${tab === 'bell' ? 'active' : ''}" style="font-size:0.76em; white-space:nowrap;" onclick="setTimetableTab('${w.id}', 'bell')">시정표</button>
      </div>
      ${tabContentHtml}
    `,
    onMount: () => {
      const pasteBox = document.getElementById('tt_paste_' + w.id);
      if (pasteBox) {
        pasteBox.addEventListener('paste', (e) => {
          e.preventDefault();
          handleTimetablePaste(w.id, e);
        });
      }
    }
  });
}

function saveTimetableDayEdit(id, dayKey) {
  const w = toolkitState.widgets.find(x => x.id === id);
  if (!w) return;
  ensureTimetableData(w);
  const pCount = w.data.periodCount || 6;
  const dObj = w.data.days[dayKey];
  for (let i = 0; i < pCount; i++) {
    const prevP = dObj.periods[i] || { subject: '', detail: '', page: '' };
    const sEl = document.getElementById(`tt_sub_${id}_${i}`);
    const dEl = document.getElementById(`tt_det_${id}_${i}`);
    const pEl = document.getElementById(`tt_pg_${id}_${i}`);
    dObj.periods[i] = {
      subject: sEl ? sEl.value.trim() : '',
      detail: dEl ? dEl.value.trim() : (prevP.detail || ''),
      page: pEl ? pEl.value.trim() : (prevP.page || '')
    };
  }
  const evtEl = document.getElementById('tt_evt_' + id);
  const supEl = document.getElementById('tt_sup_' + id);
  dObj.event = evtEl ? evtEl.value.trim() : '';
  dObj.supplies = supEl ? supEl.value.trim() : '';
  w._ttMsg = '저장되었습니다.';
  saveToolkitState();
  renderWidgetBody(w);
}

function clearTimetableDay(id, dayKey) {
  const w = toolkitState.widgets.find(x => x.id === id);
  if (!w) return;
  ensureTimetableData(w);
  w.data.days[dayKey] = {
    event: '',
    supplies: '',
    periods: Array.from({ length: 7 }, () => ({ subject: '', detail: '', page: '' }))
  };
  w._ttMsg = '해당 요일을 비웠습니다.';
  saveToolkitState();
  renderWidgetBody(w);
}

function setTimetablePeriodCount(id, count) {
  const w = toolkitState.widgets.find(x => x.id === id);
  if (!w) return;
  w.data.periodCount = Math.min(7, Math.max(4, Number(count) || 6));
  saveToolkitState();
  renderWidgetBody(w);
}

function applyTimetableBellPreset(id, mode) {
  const w = toolkitState.widgets.find(x => x.id === id);
  if (!w) return;
  const src = mode === 'break10' ? TT_PRESET_BREAK10 : TT_PRESET_CONTINUOUS;
  w.data.bellTimes = src.map(x => ({ start: x.start, end: x.end }));
  saveToolkitState();
  renderWidgetBody(w);
}

function saveTimetableBells(id) {
  const w = toolkitState.widgets.find(x => x.id === id);
  if (!w) return;
  ensureTimetableData(w);
  const pCount = w.data.periodCount || 6;
  for (let i = 0; i < pCount; i++) {
    const sEl = document.getElementById(`tt_bs_${id}_${i}`);
    const eEl = document.getElementById(`tt_be_${id}_${i}`);
    if (sEl && sEl.value) w.data.bellTimes[i].start = sEl.value;
    if (eEl && eEl.value) w.data.bellTimes[i].end = eEl.value;
  }
  saveToolkitState();
  renderWidgetBody(w);
}

// ==========================================
// 주간학습안내 범용 파서 (.hwpx XML + Ctrl+V HTML 표)
// ==========================================
function normalizeSubjectText(raw) {
  const t = String(raw || '').replace(/\s+/g, ' ').trim();
  if (!t || /^[-·.]+$/.test(t)) return '';
  // '국 어', '실 과', '자 율' 처럼 한글 한 글자씩 띄워진 자간 공백 제거
  if (/^[가-힣](\s+[가-힣]){1,5}$/.test(t)) {
    return t.replace(/\s+/g, '');
  }
  return t;
}

function buildGridFromHtmlTable(tableEl) {
  const grid = [];
  const rows = Array.from(tableEl.rows || []);
  let cellUid = 1;
  rows.forEach((tr, rIdx) => {
    if (!grid[rIdx]) grid[rIdx] = [];
    let cIdx = 0;
    Array.from(tr.cells || []).forEach(td => {
      while (grid[rIdx][cIdx]) cIdx++;
      const rs = Math.max(1, Number(td.rowSpan) || 1);
      const cs = Math.max(1, Number(td.colSpan) || 1);
      const text = (td.innerText || td.textContent || '').replace(/\r/g, '').trim();
      const cellObj = { id: cellUid++, text };
      for (let r = 0; r < rs; r++) {
        if (!grid[rIdx + r]) grid[rIdx + r] = [];
        for (let c = 0; c < cs; c++) {
          grid[rIdx + r][cIdx + c] = cellObj;
        }
      }
      cIdx += cs;
    });
  });
  return grid;
}

function buildGridFromHwpxTable(tblEl) {
  const grid = [];
  const trs = Array.from(tblEl.children || []).filter(el => el.localName === 'tr');
  let cellUid = 1;
  trs.forEach((tr, rIdx) => {
    if (!grid[rIdx]) grid[rIdx] = [];
    let cIdx = 0;
    const tcs = Array.from(tr.children || []).filter(el => el.localName === 'tc');
    tcs.forEach(tc => {
      while (grid[rIdx][cIdx]) cIdx++;
      let cs = 1;
      let rs = 1;
      const spanEl = tc.getElementsByTagNameNS('*', 'cellSpan')[0];
      if (spanEl) {
        cs = Math.max(1, Number(spanEl.getAttribute('colSpan')) || 1);
        rs = Math.max(1, Number(spanEl.getAttribute('rowSpan')) || 1);
      }
      const pEls = Array.from(tc.getElementsByTagNameNS('*', 'p'));
      const lines = pEls.map(p => {
        const tEls = Array.from(p.getElementsByTagNameNS('*', 't'));
        return tEls.map(t => t.textContent || '').join('').trim();
      }).filter(Boolean);
      const cellObj = { id: cellUid++, text: lines.join('\n').trim() };
      for (let r = 0; r < rs; r++) {
        if (!grid[rIdx + r]) grid[rIdx + r] = [];
        for (let c = 0; c < cs; c++) {
          grid[rIdx + r][cIdx + c] = cellObj;
        }
      }
      cIdx += cs;
    });
  });
  return grid;
}

function parseTimetableGrid(grid) {
  if (!Array.isArray(grid) || grid.length === 0) return null;

  // 1) 월·화·수·목·금 헤더 행 탐색
  const dayNames = [
    { key: 'mon', re: /^월(\s|\(|$)/ },
    { key: 'tue', re: /^화(\s|\(|$)/ },
    { key: 'wed', re: /^수(\s|\(|$)/ },
    { key: 'thu', re: /^목(\s|\(|$)/ },
    { key: 'fri', re: /^금(\s|\(|$)/ }
  ];
  let headerRow = -1;
  let dayCols = {};
  for (let r = 0; r < Math.min(8, grid.length); r++) {
    const found = {};
    (grid[r] || []).forEach((cell, c) => {
      if (!cell || !cell.text) return;
      const clean = cell.text.replace(/\s+/g, ' ').trim();
      dayNames.forEach(dn => {
        if (found[dn.key] === undefined && dn.re.test(clean)) {
          found[dn.key] = c;
        }
      });
    });
    if (Object.keys(found).length >= 3) {
      headerRow = r;
      dayCols = found;
      break;
    }
  }
  if (headerRow === -1) return null;

  const result = {};
  TT_DAYS.forEach(d => {
    result[d.key] = {
      event: '',
      supplies: '',
      periods: Array.from({ length: 7 }, () => ({ subject: '', detail: '', page: '' }))
    };
  });

  // 2) 교시·행사·준비물 행 범위 수집
  const periodRanges = {};
  for (let r = headerRow + 1; r < grid.length; r++) {
    const label = ((grid[r] && grid[r][0] && grid[r][0].text) || '').replace(/\s+/g, '');
    if (!label) continue;

    if (label.includes('행사')) {
      TT_DAYS.forEach(d => {
        const c = dayCols[d.key];
        if (c === undefined) return;
        const txt = ((grid[r][c] && grid[r][c].text) || '').trim();
        if (txt && !/^[-·.]+$/.test(txt)) result[d.key].event = txt.replace(/\n+/g, ' ');
      });
      continue;
    }
    if (label.includes('준비물')) {
      TT_DAYS.forEach(d => {
        const c = dayCols[d.key];
        if (c === undefined) return;
        const txt = ((grid[r][c] && grid[r][c].text) || '').trim();
        if (txt && !/^[-·.]+$/.test(txt)) result[d.key].supplies = txt.replace(/\n+/g, ' ');
      });
      continue;
    }

    const pm = label.match(/^([1-7])교시?$/);
    if (pm) {
      const pIdx = Number(pm[1]) - 1;
      if (!periodRanges[pIdx]) periodRanges[pIdx] = { start: r, end: r };
      else periodRanges[pIdx].end = r;
    }
  }

  // 3) 요일 × 교시별 과목·내용·쪽수 추출 (연강 세로 병합 자동 상속)
  let totalParsed = 0;
  TT_DAYS.forEach(d => {
    const c = dayCols[d.key];
    if (c === undefined) return;
    let prevCellIds = new Set();

    for (let pIdx = 0; pIdx < 7; pIdx++) {
      const range = periodRanges[pIdx];
      if (!range) continue;

      const seenInPeriod = new Set();
      const cells = [];
      let inheritedFromPrev = false;

      for (let r = range.start; r <= range.end; r++) {
        const cell = grid[r] && grid[r][c];
        if (!cell) continue;
        if (prevCellIds.has(cell.id)) {
          inheritedFromPrev = true;
        }
        if (!seenInPeriod.has(cell.id)) {
          seenInPeriod.add(cell.id);
          cells.push(cell);
        }
      }

      const freshTexts = cells
        .filter(cell => !prevCellIds.has(cell.id))
        .map(cell => cell.text.replace(/\n+/g, ' ').replace(/\s+/g, ' ').trim())
        .filter(t => t && !/^[-·.]+$/.test(t));

      if (freshTexts.length === 0 && inheritedFromPrev && pIdx > 0) {
        const prevP = result[d.key].periods[pIdx - 1];
        if (prevP && prevP.subject) {
          result[d.key].periods[pIdx] = { subject: prevP.subject, detail: prevP.detail, page: prevP.page };
          totalParsed++;
        }
      } else if (freshTexts.length > 0) {
        // 1단 셀(과목+내용 통합) vs 3단 셀(과목 / 내용 / 쪽수) 모두 수용
        const subject = normalizeSubjectText(freshTexts[0]);
        let detail = '';
        let page = '';
        if (freshTexts.length === 2) {
          if (/쪽$|p\.?\s*\d/i.test(freshTexts[1])) page = freshTexts[1];
          else detail = freshTexts[1];
        } else if (freshTexts.length >= 3) {
          detail = freshTexts.slice(1, -1).join(' ');
          page = freshTexts[freshTexts.length - 1];
        }
        result[d.key].periods[pIdx] = { subject, detail, page };
        if (subject) totalParsed++;
      }

      prevCellIds = seenInPeriod;
    }
  });

  return totalParsed > 0 ? result : null;
}

async function handleTimetableHwpxUpload(id, input) {
  const w = toolkitState.widgets.find(x => x.id === id);
  const file = input && input.files && input.files[0];
  if (!w || !file) return;

  if (typeof JSZip === 'undefined') {
    w._ttMsg = 'JSZip 라이브러리 로드 실패';
    renderWidgetBody(w);
    return;
  }

  try {
    const zip = await JSZip.loadAsync(file);
    const sectionNames = Object.keys(zip.files)
      .filter(name => /^Contents\/section\d+\.xml$/i.test(name))
      .sort();

    let parsed = null;
    const parser = new DOMParser();
    for (const sName of sectionNames) {
      const xmlStr = await zip.files[sName].async('string');
      const xmlDoc = parser.parseFromString(xmlStr, 'application/xml');
      const tables = Array.from(xmlDoc.getElementsByTagNameNS('*', 'tbl'));
      for (const tbl of tables) {
        const grid = buildGridFromHwpxTable(tbl);
        const candidate = parseTimetableGrid(grid);
        if (candidate) {
          parsed = candidate;
          break;
        }
      }
      if (parsed) break;
    }

    if (!parsed) {
      w._ttMsg = '파일에서 월~금 시간표 표를 찾지 못했습니다.';
      renderWidgetBody(w);
      return;
    }

    ensureTimetableData(w);
    w.data.days = parsed;
    w._ttTab = 'edit';
    w._ttMsg = '주간학습안내 자동 인식 완료!';
    saveToolkitState();
    renderWidgetBody(w);
  } catch (e) {
    console.error('HWPX 파싱 실패:', e);
    w._ttMsg = 'HWPX 파일을 읽는 중 오류가 발생했습니다.';
    renderWidgetBody(w);
  } finally {
    input.value = '';
  }
}

function handleTimetablePaste(id, e) {
  const w = toolkitState.widgets.find(x => x.id === id);
  if (!w || !e.clipboardData) return;

  const html = e.clipboardData.getData('text/html') || '';
  let parsed = null;

  if (html) {
    const doc = new DOMParser().parseFromString(html, 'text/html');
    const tables = Array.from(doc.querySelectorAll('table'));
    for (const tbl of tables) {
      const grid = buildGridFromHtmlTable(tbl);
      const candidate = parseTimetableGrid(grid);
      if (candidate) {
        parsed = candidate;
        break;
      }
    }
  }

  if (!parsed) {
    w._ttMsg = '복사한 내용에서 월~금 시간표 표를 찾지 못했습니다.';
    renderWidgetBody(w);
    return;
  }

  ensureTimetableData(w);
  w.data.days = parsed;
  w._ttTab = 'edit';
  w._ttMsg = '표 붙여넣기 인식 완료!';
  saveToolkitState();
  renderWidgetBody(w);
}

async function uploadTimetableToFirebase(id) {
  const w = toolkitState.widgets.find(x => x.id === id);
  if (!w) return;
  ensureTimetableData(w);
  w._ttMsg = '업로드 중...';
  renderWidgetBody(w);

  const payload = {
    updatedAt: new Date().toISOString(),
    periodCount: w.data.periodCount,
    bellTimes: w.data.bellTimes,
    days: w.data.days
  };
  try {
    const res = await fetch(FIREBASE_BASE_URL + '/toolkit/timetableBackup.json', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    w._ttMsg = '서버 업로드 완료';
  } catch (e) {
    w._ttMsg = '업로드 실패';
    console.error('시간표 업로드 실패:', e);
  }
  renderWidgetBody(w);
}

async function downloadTimetableFromFirebase(id) {
  const w = toolkitState.widgets.find(x => x.id === id);
  if (!w) return;
  w._ttMsg = '다운로드 중...';
  renderWidgetBody(w);

  try {
    const res = await fetch(FIREBASE_BASE_URL + '/toolkit/timetableBackup.json', { cache: 'no-store' });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const remote = await res.json();
    if (!remote || !remote.days) {
      w._ttMsg = '서버 데이터 없음';
      renderWidgetBody(w);
      return;
    }
    w.data.periodCount = remote.periodCount || w.data.periodCount || 6;
    if (Array.isArray(remote.bellTimes)) w.data.bellTimes = remote.bellTimes;
    w.data.days = remote.days;
    ensureTimetableData(w);
    w._ttMsg = '서버 다운로드 완료';
    saveToolkitState();
  } catch (e) {
    w._ttMsg = '다운로드 실패';
    console.error('시간표 다운로드 실패:', e);
  }
  renderWidgetBody(w);
}