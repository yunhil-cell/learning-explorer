// ==========================================
// [9] 뽑기 (랜덤 뽑기 + 캡슐 뽑기 야바위)
// ==========================================
function clearPickTimers(w) {
  if (w && Array.isArray(w._pickTimers)) {
    w._pickTimers.forEach(t => clearTimeout(t));
    w._pickTimers = [];
  }
}

function isToolkitAvatarOn() {
  return !(toolkitState.settings && toolkitState.settings.showAvatar === false);
}

function renderPickWinnerOverlay(w, winnerName) {
  const stu = tkStudents.find(s => s.name === winnerName);
  if (!stu) return '';
  const showAv = isToolkitAvatarOn();
  const avatarUrl = showAv ? getStudentAvatarUrl(stu) : '';
  const titleText = (showAv && stu.equipped_title) ? stu.equipped_title : '';
  return `
    <div class="tk-pick-overlay">
      <div class="tk-pick-winner-box">
        ${titleText ? `<div style="font-size:0.78em; color:#D97706; font-weight:700;">${escapeTkHtml(titleText)}</div>` : ''}
        ${showAv ? `<img class="tk-pick-avatar" src="${escapeTkHtml(avatarUrl)}">` : ''}
        <div class="tk-pick-name" style="${showAv ? '' : 'font-size:clamp(30px, 9cqw, 52px); margin:12px 0;'}">${escapeTkHtml(stu.name)}</div>
        <button class="tk-pill-btn" style="margin-top:8px;" onclick="closePickWinner('${w.id}')">닫기</button>
      </div>
    </div>
  `;
}

function syncCapsuleOrder(w, activeList) {
  const activeNames = activeList.map(s => s.name);
  const cur = Array.isArray(w.data.capsuleOrder) ? w.data.capsuleOrder : [];
  let next = cur.filter(n => activeNames.includes(n));
  activeNames.forEach(n => {
    if (!next.includes(n)) next.push(n);
  });
  if (!w.data.capsuleShuffled) {
    next = activeNames.slice();
  }
  w.data.capsuleOrder = next;
  return next;
}

const TEAM_PALETTE = [
  { accent: '#E11D48', bg: '#FFE4E6' },
  { accent: '#D97706', bg: '#FEF3C7' },
  { accent: '#2563EB', bg: '#DBEAFE' },
  { accent: '#059669', bg: '#D1FAE5' },
  { accent: '#7C3AED', bg: '#EDE9FE' },
  { accent: '#0284C7', bg: '#E0F2FE' },
  { accent: '#EA580C', bg: '#FFEDD5' },
  { accent: '#0D9488', bg: '#CCFBF1' },
  { accent: '#DB2777', bg: '#FCE7F3' },
  { accent: '#475569', bg: '#E2E8F0' }
];

function renderPickBody(w, body) {
  const d = w.data;
  if (!['home', 'random', 'capsule', 'team'].includes(d.mode)) d.mode = 'home';

  const excluded = d.excluded || [];
  const activeList = tkStudents.filter(s => !excluded.includes(s.name));
  const chipsHtml = tkStudents.map(s => {
    const isEx = excluded.includes(s.name);
    return `<span class="tk-chip ${isEx ? 'excluded' : ''}" onclick="toggleExcludedStudent('${w.id}', '${escapeTkHtml(s.name)}')">${escapeTkHtml(s.name)}</span>`;
  }).join('');
  if (typeof syncWidgetExternalPanel === 'function') {
    syncWidgetExternalPanel(w, {
      open: Boolean(d.showFilter),
      title: '결석생 제외 / 복귀',
      onCloseCode: `toggleWidgetFilter('${w.id}')`,
      defaultW: 300,
      defaultH: 340,
      html: `<div class="tk-ext-sec"><div class="tk-ext-help">이름을 클릭해 참여 여부를 전환하세요.</div><div class="tk-chip-grid">${chipsHtml}</div></div>`
    });
  }
  const filterPanelHtml = '';

  // 1) 첫 화면: 뽑기 방식 선택
  if (d.mode === 'home') {
    const randIcon = (typeof TK_ICONS !== 'undefined' && TK_ICONS.pick) ? TK_ICONS.pick : '';
    const capIcon = '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><line x1="3" y1="12" x2="21" y2="12"/><circle cx="12" cy="12" r="2.5" fill="currentColor"/></svg>';
    const teamIcon = (typeof TK_ICONS !== 'undefined' && TK_ICONS.plaza) ? TK_ICONS.plaza : '';

    body.innerHTML = `
      <div style="width:100%; height:100%; display:flex; flex-direction:column;">
        <div class="tk-toolbar">
          <span class="tk-toolbar-meta">참여 인원 <b style="color:var(--tk-text);">${activeList.length}명</b></span>
          <button class="tk-mini-btn ${d.showFilter ? 'primary' : ''}" onclick="toggleWidgetFilter('${w.id}')">결석제외</button>
        </div>
        ${filterPanelHtml}
        <div class="tk-pick-home">
          <div class="tk-pick-home-inner">
            <div class="tk-pick-home-title">
              <strong>뽑기 방식을 선택하세요</strong>
              <span>결석생을 제외한 ${activeList.length}명의 학생이 참여합니다</span>
            </div>
            <div class="tk-pick-home-grid">
              <button class="tk-pick-mode-card" onclick="enterPickMode('${w.id}', 'random')">
                <div class="tk-pick-mode-icon">${randIcon}</div>
                <div style="font-size:1.08em; font-weight:700; color:var(--tk-text);">랜덤 뽑기</div>
                <div class="tk-pick-mode-desc" style="font-size:0.76em; color:var(--tk-text-muted); line-height:1.5;">카드를 순회하며 한 명씩<br>무작위로 뽑습니다</div>
                <span class="tk-pick-mode-cta">시작하기</span>
              </button>
              <button class="tk-pick-mode-card emerald" onclick="enterPickMode('${w.id}', 'capsule')">
                <div class="tk-pick-mode-icon">${capIcon}</div>
                <div style="font-size:1.08em; font-weight:700; color:var(--tk-text);">캡슐 뽑기</div>
                <div class="tk-pick-mode-desc" style="font-size:0.76em; color:var(--tk-text-muted); line-height:1.5;">캡슐로 가려 섞은 뒤<br>직접 눌러서 엽니다</div>
                <span class="tk-pick-mode-cta">시작하기</span>
              </button>
              <button class="tk-pick-mode-card violet" onclick="enterPickMode('${w.id}', 'team')">
                <div class="tk-pick-mode-icon">${teamIcon}</div>
                <div style="font-size:1.08em; font-weight:700; color:var(--tk-text);">팀 뽑기</div>
                <div class="tk-pick-mode-desc" style="font-size:0.76em; color:var(--tk-text-muted); line-height:1.5;">설정한 팀 수에 맞게<br>공평하게 팀을 나눕니다</div>
                <span class="tk-pick-mode-cta">시작하기</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    `;
    return;
  }

  const showAv = isToolkitAvatarOn();

  // 4) 팀 뽑기 모드 (세로형 모둠 카드 · 최대 2줄 · 순차 배정 연출)
  if (d.mode === 'team') {
    const teamCount = Math.min(10, Math.max(2, Number(d.teamCount) || 4));
    const activeNameSet = new Set(activeList.map(s => s.name));
    const rawGroups = Array.isArray(d.teamGroups) ? d.teamGroups : [];
    const isPicking = Boolean(w._teamPicking);
    const hasGroups = rawGroups.length === teamCount && (isPicking || rawGroups.some(g => Array.isArray(g) && g.length > 0));

    // 2~5팀은 1줄, 6~10팀은 최대 2줄로 균등 분할
    const teamRows = teamCount > 5 ? 2 : 1;
    const teamCols = Math.ceil(teamCount / teamRows);
    const maxMembers = Math.max(1, Math.ceil(activeList.length / teamCount));

    const teamOpts = [2, 3, 4, 5, 6, 7, 8, 9, 10].map(n =>
      `<option value="${n}" ${teamCount === n ? 'selected' : ''}>${n}모둠</option>`
    ).join('');

    let teamsHtml = '';
    if (!tkStudents.length) {
      teamsHtml = '<div class="tk-team-empty">학생 데이터 불러오는 중...</div>';
    } else if (!hasGroups) {
      teamsHtml = `<div class="tk-team-empty">${activeList.length}명을 ${teamCount}모둠으로 공평하게 나눕니다.<br>아래 [팀 구성하기] 버튼을 눌러주세요.</div>`;
    } else {
      teamsHtml = rawGroups.map((members, tIdx) => {
        const validMembers = (Array.isArray(members) ? members : []).filter(n => activeNameSet.has(n));
        const pal = TEAM_PALETTE[tIdx % TEAM_PALETTE.length];
        const memberHtml = validMembers.map((name, mIdx) => {
          const stu = activeList.find(s => s.name === name);
          if (!stu) return '';
          const isNew = w._lastAddedKey === `${tIdx}_${mIdx}`;
          return `
            <div class="tk-team-member ${isNew ? 'pop-in' : ''}">
              ${showAv ? `<img src="${escapeTkHtml(getStudentAvatarUrl(stu))}">` : ''}
              <span>${escapeTkHtml(stu.name)}</span>
            </div>
          `;
        }).join('');

        return `
          <div class="tk-team-col" style="--team-accent:${pal.accent}; --team-bg:${pal.bg};">
            <div class="tk-team-head">
              <span>모둠 ${tIdx + 1}</span>
              <span class="tk-team-count">${validMembers.length}명</span>
            </div>
            <div class="tk-team-members">${memberHtml}</div>
          </div>
        `;
      }).join('');
    }

    body.innerHTML = `
      <div style="width:100%; height:100%; display:flex; flex-direction:column; background:var(--tk-surface-sub);">
        <div class="tk-toolbar">
          <div class="tk-toolbar-group">
            <button class="tk-mini-btn" onclick="backToPickHome('${w.id}')" ${isPicking ? 'disabled' : ''}>돌아가기</button>
            <span class="tk-toolbar-meta">참여 <b style="color:var(--tk-text);">${activeList.length}명</b></span>
          </div>
          <div class="tk-toolbar-group">
            <select class="tk-board-select" onchange="setPickTeamCount('${w.id}', Number(this.value))" ${isPicking ? 'disabled' : ''} title="모둠 수 선택">
              ${teamOpts}
            </select>
            <button class="tk-mini-btn ${d.showFilter ? 'primary' : ''}" onclick="toggleWidgetFilter('${w.id}')" ${isPicking ? 'disabled' : ''}>결석제외</button>
            <button class="tk-mini-btn" onclick="resetPickHistory('${w.id}')">초기화</button>
          </div>
        </div>
        ${filterPanelHtml}
        <div class="tk-team-grid" style="--team-cols:${teamCols}; --team-rows:${teamRows}; --max-members:${maxMembers};">${teamsHtml}</div>
        <div class="tk-action-bar" style="background:var(--tk-surface); border-top:1px solid var(--tk-border);">
          <button class="tk-pill-btn accent tactile" onclick="runTeamPick('${w.id}')" ${activeList.length === 0 || isPicking ? 'disabled' : ''}>
            ${isPicking ? '팀 배정 중...' : (hasGroups ? '다시 섞기' : '팀 구성하기')}
          </button>
        </div>
      </div>
    `;
    return;
  }

  // 2) 랜덤 뽑기 모드
  if (d.mode === 'random') {
    const picked = Array.isArray(d.picked) ? d.picked : [];
    const remainCount = activeList.filter(s => !picked.includes(s.name)).length;

    const cardsHtml = activeList.map((stu, idx) => {
      const isPicked = picked.includes(stu.name);
      return `
        <div id="pk_card_${w.id}_${idx}" class="tk-pick-card ${isPicked ? 'picked' : ''} ${showAv ? '' : 'no-avatar'}">
          ${showAv ? `<img src="${escapeTkHtml(getStudentAvatarUrl(stu))}">` : ''}
          <div class="tk-pick-card-name">${escapeTkHtml(stu.name)}</div>
        </div>
      `;
    }).join('');

    body.innerHTML = `
      <div style="width:100%; height:100%; display:flex; flex-direction:column; position:relative; background:var(--tk-surface-sub);">
        <div class="tk-toolbar">
          <div class="tk-toolbar-group">
            <button class="tk-mini-btn" onclick="backToPickHome('${w.id}')" ${w._picking ? 'disabled' : ''}>돌아가기</button>
            <span class="tk-toolbar-meta">${remainCount} / ${activeList.length}</span>
          </div>
          <div class="tk-toolbar-group">
            <button class="tk-mini-btn ${d.showFilter ? 'primary' : ''}" onclick="toggleWidgetFilter('${w.id}')" ${w._picking ? 'disabled' : ''}>결석제외</button>
            <button class="tk-mini-btn" onclick="resetPickHistory('${w.id}')">초기화</button>
          </div>
        </div>
        ${filterPanelHtml}
        <div class="tk-pick-grid ${showAv ? '' : 'no-avatar'}" style="--pick-cols:${Math.min(8, Math.max(4, Math.ceil(Math.sqrt(Math.max(1, activeList.length) * 1.7))))}; --pick-rows:${Math.max(1, Math.ceil(Math.max(1, activeList.length) / Math.min(8, Math.max(4, Math.ceil(Math.sqrt(Math.max(1, activeList.length) * 1.7))))))};">${tkStudents.length ? cardsHtml : '<div style="grid-column:1/-1; text-align:center; color:#64748B; padding:24px;">학생 데이터 불러오는 중...</div>'}</div>
        <div class="tk-action-bar" style="background:var(--tk-surface); border-top:1px solid var(--tk-border);">
          <button class="tk-pill-btn accent tactile" onclick="runRandomPick('${w.id}')" ${remainCount === 0 || w._picking ? 'disabled' : ''}>
            ${remainCount === 0 ? '모두 뽑혔습니다' : (w._picking ? '뽑는 중...' : '뽑기')}
          </button>
        </div>
        ${d.lastWinner ? renderPickWinnerOverlay(w, d.lastWinner) : ''}
      </div>
    `;
    return;
  }

  // 3) 캡슐 뽑기 모드 (한 줄 최대 8명)
  const order = syncCapsuleOrder(w, activeList);
  const opened = Array.isArray(d.capsuleOpened) ? d.capsuleOpened : [];
  const isShuffled = Boolean(d.capsuleShuffled);
  const remainCap = order.filter(n => !opened.includes(n)).length;

  const capsHtml = order.map(name => {
    const stu = activeList.find(s => s.name === name);
    if (!stu) return '';
    const isOpen = opened.includes(name);
    const showFace = !isShuffled || isOpen;

    if (showFace) {
      return `
        <div class="tk-pick-card ${isOpen ? 'picked' : ''} ${showAv ? '' : 'no-avatar'}">
          ${showAv ? `<img src="${escapeTkHtml(getStudentAvatarUrl(stu))}">` : ''}
          <div class="tk-pick-card-name">${escapeTkHtml(stu.name)}</div>
        </div>
      `;
    }

    return `
      <div class="tk-capsule-card ${w._shuffling ? 'shuffling' : ''}">
        <button class="tk-capsule-cover" onclick="openCapsuleCard('${w.id}', '${escapeTkHtml(name)}')" ${w._shuffling ? 'disabled' : ''} title="눌러서 열기">
          <span class="tk-capsule-orb"><span class="tk-capsule-btn-dot"></span></span>
        </button>
      </div>
    `;
  }).join('');

  // 캡슐 뽑기: 1줄 최대 8명 규칙을 유지하며 세로 높이를 꽉 채우는 행/열 계산
  const capCols = Math.min(8, Math.max(1, order.length));
  const capRows = Math.max(1, Math.ceil(order.length / capCols));

  body.innerHTML = `
    <div style="width:100%; height:100%; display:flex; flex-direction:column; position:relative;">
      <div class="tk-toolbar">
        <div class="tk-toolbar-group">
          <button class="tk-mini-btn" onclick="backToPickHome('${w.id}')" ${w._shuffling ? 'disabled' : ''}>돌아가기</button>
          <span class="tk-toolbar-meta">남은 캡슐 <b style="color:var(--tk-text);">${remainCap} / ${order.length}</b></span>
        </div>
        <div class="tk-toolbar-group">
          <button class="tk-mini-btn ${d.showFilter ? 'primary' : ''}" onclick="toggleWidgetFilter('${w.id}')" ${w._shuffling ? 'disabled' : ''}>결석제외</button>
          <button class="tk-mini-btn" onclick="resetPickHistory('${w.id}')">초기화</button>
          <!-- 메인 실행 버튼(섞기)을 Primary로 통일 -->
          <button class="tk-mini-btn primary" onclick="shuffleCapsules('${w.id}')" ${w._shuffling || remainCap === 0 ? 'disabled' : ''}>${w._shuffling ? '섞는 중...' : '섞기'}</button>
        </div>
      </div>
      ${filterPanelHtml}
      <div class="tk-pick-grid ${showAv ? '' : 'no-avatar'}" style="--pick-cols:${capCols}; --pick-rows:${capRows};">${tkStudents.length ? capsHtml : '<div style="grid-column:1/-1; text-align:center; color:#64748B; padding:24px;">학생 데이터 불러오는 중...</div>'}</div>
      ${d.capsulePopup ? renderPickWinnerOverlay(w, d.capsulePopup) : ''}
    </div>
  `;
}

function enterPickMode(id, mode) {
  const w = toolkitState.widgets.find(x => x.id === id);
  if (!w) return;
  clearPickTimers(w);
  w._picking = false;
  w._shuffling = false;
  w._teamPicking = false;
  w._lastAddedKey = '';
  w.data.mode = mode;
  w.data.lastWinner = '';
  w.data.capsulePopup = '';
  saveToolkitState();
  renderWidgetBody(w);
}

function backToPickHome(id) {
  const w = toolkitState.widgets.find(x => x.id === id);
  if (!w) return;
  clearPickTimers(w);
  w._picking = false;
  w._shuffling = false;
  w._teamPicking = false;
  w._lastAddedKey = '';
  w.data.mode = 'home';
  w.data.lastWinner = '';
  w.data.capsulePopup = '';
  saveToolkitState();
  renderWidgetBody(w);
}

function toggleExcludedStudent(id, name) {
  const w = toolkitState.widgets.find(x => x.id === id);
  if (!w) return;
  w.data.excluded = w.data.excluded || [];
  const idx = w.data.excluded.indexOf(name);
  if (idx > -1) w.data.excluded.splice(idx, 1);
  else w.data.excluded.push(name);
  saveToolkitState();
  renderWidgetBody(w);
}

function toggleWidgetFilter(id) {
  const w = toolkitState.widgets.find(x => x.id === id);
  if (!w) return;
  w.data.showFilter = !w.data.showFilter;
  saveToolkitState();
  renderWidgetBody(w);
}

function closePickWinner(id) {
  const w = toolkitState.widgets.find(x => x.id === id);
  if (!w) return;
  w.data.lastWinner = '';
  w.data.capsulePopup = '';
  saveToolkitState();
  renderWidgetBody(w);
}

function resetPickHistory(id) {
  const w = toolkitState.widgets.find(x => x.id === id);
  if (!w) return;
  clearPickTimers(w);
  w._picking = false;
  w._shuffling = false;
  w._teamPicking = false;
  w._lastAddedKey = '';
  if (w.data.mode === 'capsule') {
    w.data.capsuleShuffled = false;
    w.data.capsuleOpened = [];
    w.data.capsuleOrder = [];
    w.data.capsulePopup = '';
  } else if (w.data.mode === 'team') {
    w.data.teamGroups = [];
  } else {
    w.data.picked = [];
    w.data.lastWinner = '';
  }
  saveToolkitState();
  renderWidgetBody(w);
}

function setPickTeamCount(id, count) {
  const w = toolkitState.widgets.find(x => x.id === id);
  if (!w) return;
  clearPickTimers(w);
  w._teamPicking = false;
  w._lastAddedKey = '';
  w.data.teamCount = Math.min(10, Math.max(2, Number(count) || 4));
  w.data.teamGroups = [];
  saveToolkitState();
  renderWidgetBody(w);
}

function runTeamPick(id) {
  const w = toolkitState.widgets.find(x => x.id === id);
  if (!w || w._teamPicking || tkStudents.length === 0) return;

  const excluded = w.data.excluded || [];
  const activeNames = tkStudents.filter(s => !excluded.includes(s.name)).map(s => s.name);
  if (activeNames.length === 0) return;

  const teamCount = Math.min(10, Math.max(2, Number(w.data.teamCount) || 4));
  const shuffled = activeNames.slice();
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }

  clearPickTimers(w);
  w._pickTimers = [];
  w._teamPicking = true;
  w._lastAddedKey = '';
  w.data.teamCount = teamCount;
  w.data.teamGroups = Array.from({ length: teamCount }, () => []);
  renderWidgetBody(w);

  // 인원수에 맞춰 전체 3~4초 내외로 1명씩 순차 배정
  const stepMs = Math.max(95, Math.min(190, Math.round(3800 / shuffled.length)));

  shuffled.forEach((name, idx) => {
    const tIdx = idx % teamCount;
    const isLast = idx === shuffled.length - 1;
    w._pickTimers.push(setTimeout(() => {
      const curW = toolkitState.widgets.find(x => x.id === id);
      if (!curW || !curW._teamPicking) return;

      curW.data.teamGroups[tIdx].push(name);
      curW._lastAddedKey = `${tIdx}_${curW.data.teamGroups[tIdx].length - 1}`;
      if (typeof playToolkitSfx === 'function') playToolkitSfx('pop');
      renderWidgetBody(curW);

      if (isLast) {
        curW._pickTimers.push(setTimeout(() => {
          const doneW = toolkitState.widgets.find(x => x.id === id);
          if (!doneW) return;
          doneW._teamPicking = false;
          doneW._lastAddedKey = '';
          if (typeof playToolkitSfx === 'function') playToolkitSfx('fanfare');
          saveToolkitState();
          renderWidgetBody(doneW);
        }, 280));
      }
    }, (idx + 1) * stepMs));
  });
}

function runRandomPick(id) {
  const w = toolkitState.widgets.find(x => x.id === id);
  if (!w || w._picking || tkStudents.length === 0) return;

  const excluded = w.data.excluded || [];
  const activeList = tkStudents.filter(s => !excluded.includes(s.name));
  const picked = Array.isArray(w.data.picked) ? w.data.picked : [];

  const unpickedIndices = [];
  activeList.forEach((stu, idx) => {
    if (!picked.includes(stu.name)) unpickedIndices.push(idx);
  });
  if (unpickedIndices.length === 0) return;

  clearPickTimers(w);
  w._picking = true;
  w._pickTimers = [];
  w.data.lastWinner = '';
  renderWidgetBody(w);

  const finalIdx = unpickedIndices[Math.floor(Math.random() * unpickedIndices.length)];

  if (unpickedIndices.length === 1) {
    const card = document.getElementById(`pk_card_${w.id}_${finalIdx}`);
    if (card) card.classList.add('scanning');
    w._pickTimers.push(setTimeout(() => {
      w.data.picked = picked.concat(activeList[finalIdx].name);
      w.data.lastWinner = activeList[finalIdx].name;
      w._picking = false;
      saveToolkitState();
      renderWidgetBody(w);
    }, 650));
    return;
  }

  const delays = [60, 60, 65, 70, 75, 85, 95, 110, 130, 155, 190, 230, 290, 360];
  let elapsed = 0;
  let prevIdx = -1;

  delays.forEach((stepDelay, step) => {
    elapsed += stepDelay;
    const isLast = step === delays.length - 1;
    w._pickTimers.push(setTimeout(() => {
      if (prevIdx > -1) {
        const oldCard = document.getElementById(`pk_card_${w.id}_${prevIdx}`);
        if (oldCard) oldCard.classList.remove('scanning');
      }
      let nextIdx;
      if (isLast) {
        nextIdx = finalIdx;
      } else {
        const choices = unpickedIndices.filter(i => i !== prevIdx);
        nextIdx = choices[Math.floor(Math.random() * choices.length)];
      }
      const nextCard = document.getElementById(`pk_card_${w.id}_${nextIdx}`);
      if (nextCard) {
        nextCard.classList.add('scanning');
        nextCard.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      }
      if (typeof playToolkitSfx === 'function') playToolkitSfx('tick');
      prevIdx = nextIdx;
    }, elapsed));
  });

  w._pickTimers.push(setTimeout(() => {
    w.data.picked = picked.concat(activeList[finalIdx].name);
    w.data.lastWinner = activeList[finalIdx].name;
    w._picking = false;
    if (typeof playToolkitSfx === 'function') playToolkitSfx('fanfare');
    saveToolkitState();
    renderWidgetBody(w);
  }, elapsed + 420));
}

function shuffleCapsules(id) {
  const w = toolkitState.widgets.find(x => x.id === id);
  if (!w || w._shuffling || tkStudents.length === 0) return;

  const excluded = w.data.excluded || [];
  const activeList = tkStudents.filter(s => !excluded.includes(s.name));
  const order = syncCapsuleOrder(w, activeList);
  const opened = Array.isArray(w.data.capsuleOpened) ? w.data.capsuleOpened : [];

  const freeSlots = [];
  const freeNames = [];
  order.forEach((name, idx) => {
    if (!opened.includes(name)) {
      freeSlots.push(idx);
      freeNames.push(name);
    }
  });
  if (freeNames.length === 0) return;

  for (let i = freeNames.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [freeNames[i], freeNames[j]] = [freeNames[j], freeNames[i]];
  }
  freeSlots.forEach((slotIdx, i) => {
    order[slotIdx] = freeNames[i];
  });

  clearPickTimers(w);
  w.data.capsuleOrder = order;
  w.data.capsuleShuffled = true;
  w.data.capsulePopup = '';
  w._shuffling = true;
  if (typeof playToolkitSfx === 'function') playToolkitSfx('shuffle');
  saveToolkitState();
  renderWidgetBody(w);

  w._pickTimers = [setTimeout(() => {
    w._shuffling = false;
    renderWidgetBody(w);
  }, 1150)];
}

function openCapsuleCard(id, name) {
  const w = toolkitState.widgets.find(x => x.id === id);
  if (!w || w._shuffling) return;
  w.data.capsuleOpened = Array.isArray(w.data.capsuleOpened) ? w.data.capsuleOpened : [];
  if (w.data.capsuleOpened.includes(name)) return;
  w.data.capsuleOpened.push(name);
  w.data.capsulePopup = name;
  if (typeof playToolkitSfx === 'function') playToolkitSfx('fanfare');
  saveToolkitState();
  renderWidgetBody(w);
}

// ==========================================
// [10] 지그재그 핀볼 레이스 (Matter.js 2D 물리 엔진 + 구슬 + 이름표)
// ==========================================
const pinballRuntime = {};
const PINBALL_COLORS = [
  '#EF4444', '#F97316', '#F59E0B', '#10B981', '#06B6D4', '#3B82F6', '#6366F1', '#8B5CF6',
  '#EC4899', '#F43F5E', '#84CC16', '#14B8A6', '#0EA5E9', '#A855F7', '#D946EF', '#FB7185'
];
const PINBALL_W = 720;
const PINBALL_H = 2600;
const PINBALL_FINISH_Y = 2470;
const PINBALL_R = 11;

function stopPinballRace(id) {
  const rt = pinballRuntime[id];
  if (!rt) return;
  if (rt.rafId) cancelAnimationFrame(rt.rafId);
  if (rt.engine && typeof Matter !== 'undefined') {
    Matter.World.clear(rt.engine.world, false);
    Matter.Engine.clear(rt.engine);
  }
  delete pinballRuntime[id];
}

function getPinballParticipants(w) {
  const excluded = w.data.excluded || [];
  const weights = w.data.weights || {};
  const list = [];
  let colorIdx = 0;

  tkStudents.forEach(s => {
    if (excluded.includes(s.name)) return;
    const count = Math.min(5, Math.max(1, Number(weights[s.name]) || 1));
    const color = PINBALL_COLORS[colorIdx % PINBALL_COLORS.length];
    colorIdx++;
    for (let k = 0; k < count; k++) {
      list.push({ name: s.name, color: color });
    }
  });
  return list;
}

function cycleStudentWeight(id, name, e) {
  if (e) e.stopPropagation();
  const w = toolkitState.widgets.find(x => x.id === id);
  if (!w || (pinballRuntime[id] && pinballRuntime[id].running)) return;
  if (!w.data.weights) w.data.weights = {};
  const cur = Number(w.data.weights[name]) || 1;
  w.data.weights[name] = cur >= 5 ? 1 : cur + 1;
  saveToolkitState();
  renderWidgetBody(w);
}

function setPinballTargetRank(id, rank) {
  const w = toolkitState.widgets.find(x => x.id === id);
  if (!w) return;
  w.data.targetRank = rank;
  saveToolkitState();
}

function renderRaceBody(w, body) {
  const rt = pinballRuntime[w.id];
  const isRunning = Boolean(rt && rt.running);
  const excluded = w.data.excluded || [];
  const weights = w.data.weights || {};
  const participants = getPinballParticipants(w);
  const targetRank = w.data.targetRank || '1';

  const chipsHtml = tkStudents.map(s => {
    const isEx = excluded.includes(s.name);
    const wt = Number(weights[s.name]) || 1;
    return `<span class="tk-chip ${isEx ? 'excluded' : ''}" onclick="toggleExcludedStudent('${w.id}', '${escapeTkHtml(s.name)}')">
      ${escapeTkHtml(s.name)}${!isEx ? `<span class="tk-weight-badge" onclick="cycleStudentWeight('${w.id}', '${escapeTkHtml(s.name)}', event)" title="클릭 시 구슬 개수 변경 (1~5개)">x${wt}</span>` : ''}
    </span>`;
  }).join('');

  const results = Array.isArray(w.data.results) ? w.data.results : [];
  const resultRows = Math.max(1, Math.ceil(results.length / 5));
  const winRankIdx = targetRank === 'last'
    ? results.length - 1
    : Math.min(results.length - 1, Math.max(0, (Number(targetRank) || 1) - 1));

  const resultItemsHtml = results.map((name, idx) => {
    const isTarget = idx === winRankIdx;
    return `<div class="tk-pinball-result-item ${isTarget ? 'target' : ''}">
      <span style="font-size:0.78em; color:${isTarget ? '#FBBF24' : '#94A3B8'}; font-weight:bold;">${idx + 1}위</span>
      <b>${escapeTkHtml(name)}</b>
    </div>`;
  }).join('');

  const initialHudRows = participants.map((p, idx) =>
    `<div class="tk-pinball-hud-item">${idx + 1}. <b>${escapeTkHtml(p.name)}</b></div>`
  ).join('');

  body.innerHTML = `
    <div style="width:100%; height:100%; display:flex; flex-direction:column;">
      <!-- 다크 창 헤더와 일체화된 상단 툴바 + 중복 내부 필터 패널 제거 -->
      <div class="tk-toolbar dark">
        <div class="tk-toolbar-group">
          <select class="tk-board-select" onchange="setPinballTargetRank('${w.id}', this.value)" ${isRunning ? 'disabled' : ''}>
            <option value="1" ${targetRank === '1' ? 'selected' : ''}>1등 당첨</option>
            <option value="2" ${targetRank === '2' ? 'selected' : ''}>2등 당첨</option>
            <option value="3" ${targetRank === '3' ? 'selected' : ''}>3등 당첨</option>
            <option value="last" ${targetRank === 'last' ? 'selected' : ''}>꼴찌 당첨</option>
          </select>
          <span class="tk-toolbar-meta">구슬 ${participants.length}개</span>
        </div>
        <div class="tk-toolbar-group">
          <button class="tk-mini-btn ${w.data.showFilter ? 'primary' : ''}" onclick="toggleWidgetFilter('${w.id}')" ${isRunning ? 'disabled' : ''}>참여/가중치</button>
          <button id="pb_spd_${w.id}" class="tk-mini-btn ${w._fast ? 'primary' : ''}" onclick="togglePinballSpeed('${w.id}')">2배속</button>
          <button class="tk-mini-btn" onclick="shakePinballMarbles('${w.id}')" ${!isRunning ? 'disabled' : ''}>흔들기</button>
          <button class="tk-mini-btn primary" onclick="startPinballRace('${w.id}')" ${isRunning ? 'disabled' : ''}>${isRunning ? '진행중...' : '출발'}</button>
          ${isRunning ? `<button class="tk-mini-btn danger" onclick="resetPinballView('${w.id}')">중단</button>` : ''}
        </div>
      </div>
      <div class="tk-pinball-body">
        <div id="pb_hud_${w.id}" class="tk-pinball-sidebar">
          <div><b>대기: ${participants.length}개</b></div>
          <div class="tk-pinball-hud-grid">${initialHudRows}</div>
        </div>
        <div class="tk-pinball-stage" id="pb_stage_${w.id}">
          <canvas id="pb_cv_${w.id}" class="tk-pinball-canvas"></canvas>
        </div>
        ${results.length > 0 && !isRunning ? `
          <div class="tk-pinball-winner">
            <div style="display:flex; justify-content:space-between; align-items:center; flex-shrink:0;">
              <span style="font-size:1.05em; color:#FBBF24; font-weight:bold;">최종 순위 (${targetRank === 'last' ? '꼴찌' : `${targetRank}등`} 당첨: ${escapeTkHtml(w.data.winner)})</span>
              <button class="tk-win-close" style="color:#CBD5E1; font-size:1.4em;" onclick="closePinballResult('${w.id}')">&times;</button>
            </div>
            <div class="tk-pinball-result-grid" style="--res-rows:${resultRows}; grid-template-rows:repeat(${resultRows}, minmax(0, 1fr));">${resultItemsHtml}</div>
          </div>
        ` : ''}
      </div>
    </div>
  `;

  if (typeof Matter === 'undefined') {
    const hud = document.getElementById('pb_hud_' + w.id);
    if (hud) hud.innerText = '물리 엔진(Matter.js) 로드 실패';
    return;
  }

  layoutPinballSidebar(w.id, participants.length);
  initPinballPreviewOrSync(w);
  if (typeof syncWidgetExternalPanel === 'function') {
    syncWidgetExternalPanel(w, {
      open: Boolean(w.data.showFilter && !isRunning),
      title: '핀볼 참여 / 구슬 개수',
      onCloseCode: `toggleWidgetFilter('${w.id}')`,
      defaultW: 320,
      defaultH: 380,
      html: `<div class="tk-ext-sec"><div class="tk-ext-help">이름 클릭: 결석 제외 · 파란 숫자 클릭: 구슬 개수(x1~x5)</div><div class="tk-chip-grid">${chipsHtml}</div></div>`
    });
  }
}

function layoutPinballSidebar(id, count) {
  const sidebar = document.getElementById('pb_hud_' + id);
  const grid = sidebar && sidebar.querySelector('.tk-pinball-hud-grid');
  if (!sidebar || !grid || !count) return;

  const cols = count > 40 ? Math.ceil(count / 20) : 2;
  const rows = Math.max(10, Math.min(20, Math.ceil(count / cols)));

  const availH = Math.max(160, sidebar.clientHeight - 36);
  const rowH = availH / rows;
  const parentW = sidebar.parentElement ? sidebar.parentElement.clientWidth : 660;
  const maxSideW = Math.max(200, Math.floor(parentW * 0.42));
  const maxFontByW = Math.floor(((maxSideW - 28) / cols) / 5.8);

  const fontPx = Math.min(30, maxFontByW, Math.max(10, Math.floor(rowH * 0.68)));
  const colW = Math.max(82, Math.round(fontPx * 5.8));
  const sideW = cols * colW + 28;

  grid.style.gridTemplateRows = `repeat(${rows}, 1fr)`;
  grid.style.gridTemplateColumns = `repeat(${cols}, minmax(0, 1fr))`;
  grid.style.height = availH + 'px';
  grid.style.fontSize = fontPx + 'px';
  sidebar.style.width = sideW + 'px';
  sidebar.style.minWidth = sideW + 'px';
}

function syncPinballViewport(w) {
  const rt = pinballRuntime[w.id];
  if (!rt) return;
  layoutPinballSidebar(w.id, rt.marbles ? rt.marbles.length : 0);
  const cv = document.getElementById('pb_cv_' + w.id);
  if (cv && !rt.running) {
    drawPinballFrame(cv, rt, w);
  }
}

function createZigzagPinballWorld(engine, participants) {
  const { Bodies, Body, Composite } = Matter;
  const world = engine.world;
  engine.gravity.y = 1.05;

  const staticBodies = [];
  const wallOpt = { isStatic: true, restitution: 0.45, friction: 0.005, renderColor: '#475569' };

  // 외벽 및 바닥 (터널링 방지용 120px 두꺼운 바깥 밀봉 벽, 내부 경계 x=12 / 708 동일 유지)
  staticBodies.push(Bodies.rectangle(-48, PINBALL_H / 2, 120, PINBALL_H + 240, wallOpt));
  staticBodies.push(Bodies.rectangle(PINBALL_W + 48, PINBALL_H / 2, 120, PINBALL_H + 240, wallOpt));
  staticBodies.push(Bodies.rectangle(PINBALL_W / 2, -48, PINBALL_W + 240, 120, wallOpt));
  staticBodies.push(Bodies.rectangle(PINBALL_W / 2, PINBALL_H + 36, PINBALL_W + 240, 120, wallOpt));

  // 상단 대기 호퍼 깔때기 (외벽 x=12, 708과 완전히 밀착) & 게이트
  staticBodies.push(Bodies.rectangle(135, 190, 320, 16, { ...wallOpt, angle: 0.46, renderColor: '#64748B' }));
  staticBodies.push(Bodies.rectangle(PINBALL_W - 135, 190, 320, 16, { ...wallOpt, angle: -0.46, renderColor: '#64748B' }));
  const gate = Bodies.rectangle(PINBALL_W / 2, 268, 200, 16, { isStatic: true, restitution: 0.2, renderColor: '#F59E0B', isGate: true });
  staticBodies.push(gate);

  // 지그재그 1단 (좌측 벽 밀착 -> 우측 140px 이상 통로)
  staticBodies.push(Bodies.rectangle(240, 445, 500, 16, { ...wallOpt, angle: 0.27, renderColor: '#38BDF8' }));
  // 지그재그 2단 (우측 벽 밀착 -> 좌측 140px 이상 통로)
  staticBodies.push(Bodies.rectangle(480, 690, 500, 16, { ...wallOpt, angle: -0.27, renderColor: '#38BDF8' }));

  // 3단: Plinko 핀 격자 (넉넉한 간격) + 고탄성 범퍼 2개
  for (let row = 0; row < 5; row++) {
    const py = 920 + row * 72;
    const cols = row % 2 === 0 ? 7 : 6;
    const startX = row % 2 === 0 ? 96 : 144;
    for (let c = 0; c < cols; c++) {
      staticBodies.push(Bodies.circle(startX + c * 88, py, 9, { isStatic: true, restitution: 0.9, friction: 0.005, renderColor: '#94A3B8' }));
    }
  }
  staticBodies.push(Bodies.circle(200, 1100, 22, { isStatic: true, restitution: 1.55, renderColor: '#F43F5E', isBumper: true }));
  staticBodies.push(Bodies.circle(520, 1100, 22, { isStatic: true, restitution: 1.55, renderColor: '#F43F5E', isBumper: true }));

  // 4단: 지그재그 교차 경사로 (벽 밀착 + 넓은 통로)
  staticBodies.push(Bodies.rectangle(235, 1410, 490, 16, { ...wallOpt, angle: 0.27, renderColor: '#34D399' }));
  staticBodies.push(Bodies.rectangle(485, 1660, 490, 16, { ...wallOpt, angle: -0.27, renderColor: '#34D399' }));
  staticBodies.push(Bodies.rectangle(235, 1910, 490, 16, { ...wallOpt, angle: 0.27, renderColor: '#34D399' }));

  // 4단 하단 고탄성 범퍼 2개
  staticBodies.push(Bodies.circle(580, 1480, 20, { isStatic: true, restitution: 1.55, renderColor: '#EC4899', isBumper: true }));
  staticBodies.push(Bodies.circle(140, 1730, 20, { isStatic: true, restitution: 1.55, renderColor: '#EC4899', isBumper: true }));

  // 5단: 최후의 깔때기 (외벽 밀착, 중앙 160px 넓은 통로) + 갈림길 핀
  staticBodies.push(Bodies.rectangle(135, 2230, 320, 16, { ...wallOpt, angle: 0.42, renderColor: '#A78BFA' }));
  staticBodies.push(Bodies.rectangle(PINBALL_W - 135, 2230, 320, 16, { ...wallOpt, angle: -0.42, renderColor: '#A78BFA' }));
  staticBodies.push(Bodies.circle(360, 2140, 16, { isStatic: true, restitution: 1.45, renderColor: '#F59E0B', isBumper: true }));
  staticBodies.push(Bodies.circle(275, 2415, 10, { isStatic: true, restitution: 0.95, renderColor: '#94A3B8' }));
  staticBodies.push(Bodies.circle(445, 2415, 10, { isStatic: true, restitution: 0.95, renderColor: '#94A3B8' }));

  // 회전 풍차 4개 (역전 변수)
  const windmills = [];
  const makeWindmill = (x, y, len, speed) => {
    const bar1 = Bodies.rectangle(x, y, len, 12, { isStatic: true, restitution: 0.95, renderColor: '#FBBF24' });
    const bar2 = Bodies.rectangle(x, y, 12, len, { isStatic: true, restitution: 0.95, renderColor: '#FBBF24' });
    const cross = Body.create({ parts: [bar1, bar2], isStatic: true, restitution: 0.95 });
    cross.spinSpeed = speed;
    cross.renderColor = '#FBBF24';
    windmills.push(cross);
    staticBodies.push(cross);
  };
  makeWindmill(360, 560, 125, 0.055);
  makeWindmill(360, 1270, 130, -0.065);
  makeWindmill(360, 1780, 125, 0.06);
  makeWindmill(360, 2030, 115, -0.07);
  // 결승선(y=2470) 직전 최후의 회전 풍차 (깔때기 출구 커버 및 끼임 방지 간격 확보)
  makeWindmill(360, 2340, 116, 0.08);

  // 좌우 왕복 무빙 블록 2개 (진로 교란 변수)
  const movers = [];
  const makeMover = (baseX, y, bw, amp, freq, phase) => {
    const mv = Bodies.rectangle(baseX, y, bw, 14, { isStatic: true, restitution: 1.1, renderColor: '#C084FC' });
    mv.baseX = baseX;
    mv.amp = amp;
    mv.freq = freq;
    mv.phase = phase;
    movers.push(mv);
    staticBodies.push(mv);
  };
  makeMover(360, 815, 110, 180, 0.038, 0);
  makeMover(360, 1535, 100, 170, 0.045, Math.PI / 2);

  // 상승 기류 존 2개 (들어온 구슬을 위로 튕겨 올리는 역전 영역)
  const updrafts = [
    { x: 185, y: 1230, w: 80, h: 120, forceY: -0.0042 },
    { x: 535, y: 2040, w: 80, h: 120, forceY: -0.0045 }
  ];

  Composite.add(world, staticBodies);

  // 구슬 생성 (r = 11)
  const shuffled = participants.slice();
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }

  const marbles = shuffled.map((p, i) => {
    const col = i % 11;
    const row = Math.floor(i / 11);
    const mx = 180 + col * 36 + (Math.random() * 10 - 5);
    const my = 48 + row * 28 + (Math.random() * 6 - 3);
    const m = Bodies.circle(mx, my, PINBALL_R, {
      restitution: 0.65,
      friction: 0.004,
      frictionAir: 0.002,
      density: 0.002
    });
    m.studentName = p.name;
    m.marbleColor = p.color;
    m.finished = false;
    return m;
  });

  Composite.add(world, marbles);
  return { gate, windmills, movers, updrafts, staticBodies, marbles };
}

function drawPinballFrame(cv, rt, w) {
  const stage = document.getElementById('pb_stage_' + w.id);
  if (!cv || !stage) return;

  const rect = stage.getBoundingClientRect();
  const cssW = Math.floor(rect.width);
  const cssH = Math.floor(rect.height);
  if (cssW <= 0 || cssH <= 0) return;

  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const targetW = Math.floor(cssW * dpr);
  const targetH = Math.floor(cssH * dpr);
  if (cv.width !== targetW || cv.height !== targetH) {
    cv.width = targetW;
    cv.height = targetH;
  }

  const ctx = cv.getContext('2d');
  const scale = cssW / PINBALL_W;
  const viewWorldH = cssH / scale;

  let targetCamY = 0;
  if (rt.running) {
    const activeMarbles = rt.marbles.filter(m => !m.finished);
    if (activeMarbles.length > 0) {
      const targetRank = w.data.targetRank || '1';
      activeMarbles.sort((a, b) => b.position.y - a.position.y);
      const focusMarble = targetRank === 'last'
        ? activeMarbles[activeMarbles.length - 1]
        : activeMarbles[0];
      targetCamY = focusMarble.position.y - (viewWorldH * 0.45);
    } else {
      targetCamY = PINBALL_H - viewWorldH;
    }
  }
  const maxCamY = Math.max(0, PINBALL_H - viewWorldH);
  targetCamY = Math.max(0, Math.min(maxCamY, targetCamY));
  rt.camY += (targetCamY - rt.camY) * 0.12;

  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, cv.width, cv.height);
  ctx.fillStyle = '#0F172A';
  ctx.fillRect(0, 0, cv.width, cv.height);

  ctx.save();
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.scale(scale, scale);
  ctx.translate(0, -rt.camY);

  // 상승 기류 존 그리기
  (rt.updrafts || []).forEach(u => {
    ctx.fillStyle = 'rgba(56, 189, 248, 0.16)';
    ctx.fillRect(u.x - u.w / 2, u.y - u.h / 2, u.w, u.h);
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
    ctx.lineWidth = 2;
    ctx.strokeRect(u.x - u.w / 2, u.y - u.h / 2, u.w, u.h);
    ctx.fillStyle = 'rgba(125, 211, 252, 0.85)';
    ctx.font = 'bold 16px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('▲▲', u.x, u.y - 12);
    ctx.fillText('▲▲', u.x, u.y + 18);
  });

  // 결승선 그리기
  const tileW = 24;
  for (let x = 12; x < PINBALL_W - 12; x += tileW) {
    ctx.fillStyle = (Math.floor((x - 12) / tileW) % 2 === 0) ? '#FFFFFF' : '#1E293B';
    ctx.fillRect(x, PINBALL_FINISH_Y, Math.min(tileW, PINBALL_W - 12 - x), 14);
    ctx.fillStyle = (Math.floor((x - 12) / tileW) % 2 === 0) ? '#1E293B' : '#FFFFFF';
    ctx.fillRect(x, PINBALL_FINISH_Y + 14, Math.min(tileW, PINBALL_W - 12 - x), 14);
  }

  // 정적 장애물(경사로·핀·풍차·무빙블록·게이트) 그리기
  rt.staticBodies.forEach(b => {
    if (b.isRemoved) return;
    const parts = b.parts.length > 1 ? b.parts.slice(1) : [b];
    ctx.fillStyle = b.renderColor || '#64748B';
    parts.forEach(part => {
      ctx.beginPath();
      part.vertices.forEach((v, idx) => {
        if (idx === 0) ctx.moveTo(v.x, v.y);
        else ctx.lineTo(v.x, v.y);
      });
      ctx.closePath();
      ctx.fill();
      if (b.isBumper) {
        ctx.strokeStyle = '#FECDD3';
        ctx.lineWidth = 3;
        ctx.stroke();
      }
    });
  });

  // 구슬(r=11) + 수평 이름표 그리기
  rt.marbles.forEach(m => {
    const { x, y } = m.position;
    const r = PINBALL_R;

    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = m.marbleColor;
    ctx.fill();
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(x - 3, y - 3, 3, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.fill();

    ctx.font = 'bold 12px NanumSquareNeo, sans-serif';
    const textW = ctx.measureText(m.studentName).width;
    const pad = 5;
    const boxW = textW + pad * 2;
    const boxH = 16;
    const bx = x - boxW / 2;
    const by = y - r - boxH - 2;

    ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
    ctx.fillRect(bx, by, boxW, boxH);
    ctx.strokeStyle = m.marbleColor;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(bx, by, boxW, boxH);

    ctx.fillStyle = '#0F172A';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(m.studentName, x, by + boxH / 2 + 1);
  });

  ctx.restore();
}

function initPinballPreviewOrSync(w) {
  if (pinballRuntime[w.id] && pinballRuntime[w.id].running) {
    return;
  }
  stopPinballRace(w.id);

  const participants = getPinballParticipants(w);
  const engine = Matter.Engine.create();
  const built = createZigzagPinballWorld(engine, participants);

  const rt = {
    engine: engine,
    gate: built.gate,
    windmills: built.windmills,
    movers: built.movers,
    updrafts: built.updrafts,
    staticBodies: built.staticBodies,
    marbles: built.marbles,
    finished: [],
    running: false,
    tick: 0,
    camY: 0,
    lastProgressTime: Date.now(),
    rafId: null
  };
  pinballRuntime[w.id] = rt;

  for (let i = 0; i < 45; i++) Matter.Engine.update(engine, 16);
  const cv = document.getElementById('pb_cv_' + w.id);
  drawPinballFrame(cv, rt, w);
  requestAnimationFrame(() => syncPinballViewport(w));
}

function startPinballRace(id) {
  const w = toolkitState.widgets.find(x => x.id === id);
  if (!w || typeof Matter === 'undefined') return;
  if (pinballRuntime[id] && pinballRuntime[id].running) return;

  const participants = getPinballParticipants(w);
  if (participants.length === 0) return;

  w.data.winner = '';
  w.data.results = [];
  w.data.showFilter = false;
  stopPinballRace(id);

  const engine = Matter.Engine.create();
  const built = createZigzagPinballWorld(engine, participants);
  Matter.World.remove(engine.world, built.gate);
  built.gate.isRemoved = true;

  // 출발 시 구슬마다 미세 랜덤 수평 속도 부여 (변수 증가)
  built.marbles.forEach(m => {
    Matter.Body.setVelocity(m, { x: (Math.random() - 0.5) * 4, y: Math.random() * 1.5 });
  });

  const rt = {
    engine: engine,
    gate: built.gate,
    windmills: built.windmills,
    movers: built.movers,
    updrafts: built.updrafts,
    staticBodies: built.staticBodies,
    marbles: built.marbles,
    finished: [],
    running: true,
    tick: 0,
    camY: 0,
    lastProgressTime: Date.now(),
    lastHudUpdate: 0,
    lastHudFinishedCount: -1,
    rafId: null
  };
  pinballRuntime[id] = rt;
  renderWidgetBody(w);

  const targetRank = w.data.targetRank || '1';
  const totalCount = rt.marbles.length;

  const loop = () => {
    const curRt = pinballRuntime[id];
    const curW = toolkitState.widgets.find(x => x.id === id);
    if (!curRt || !curRt.running || !curW) return;

    const steps = curW._fast ? 2 : 1;
    for (let s = 0; s < steps; s++) {
      curRt.tick++;
      curRt.windmills.forEach(wm => Matter.Body.rotate(wm, wm.spinSpeed));
      (curRt.movers || []).forEach(mv => {
        const nextX = mv.baseX + Math.sin(curRt.tick * mv.freq + mv.phase) * mv.amp;
        Matter.Body.setPosition(mv, { x: nextX, y: mv.position.y });
      });

      // 상승 기류 존 통과 구슬에 부양/교란 힘 적용
      curRt.marbles.forEach(m => {
        if (m.finished) return;
        (curRt.updrafts || []).forEach(u => {
          if (Math.abs(m.position.x - u.x) <= u.w / 2 && Math.abs(m.position.y - u.y) <= u.h / 2) {
            Matter.Body.applyForce(m, m.position, { x: (Math.random() - 0.5) * 0.0018, y: u.forceY });
          }
        });
      });

      Matter.Engine.update(curRt.engine, 1000 / 60);

      // 터널링 원천 차단: 최대 속도 제한 + 외벽 이탈 시 안쪽 강제 보정
      const maxSpd = 15;
      const minX = 12 + PINBALL_R;
      const maxX = PINBALL_W - 12 - PINBALL_R;
      curRt.marbles.forEach(m => {
        const vx = m.velocity.x;
        const vy = m.velocity.y;
        const spd = Math.hypot(vx, vy);
        if (spd > maxSpd) {
          const ratio = maxSpd / spd;
          Matter.Body.setVelocity(m, { x: vx * ratio, y: vy * ratio });
        }
        if (m.position.x < minX) {
          Matter.Body.setPosition(m, { x: minX, y: m.position.y });
          Matter.Body.setVelocity(m, { x: Math.abs(m.velocity.x) * 0.5, y: m.velocity.y });
        } else if (m.position.x > maxX) {
          Matter.Body.setPosition(m, { x: maxX, y: m.position.y });
          Matter.Body.setVelocity(m, { x: -Math.abs(m.velocity.x) * 0.5, y: m.velocity.y });
        }
        if (m.position.y < 12 + PINBALL_R) {
          Matter.Body.setPosition(m, { x: m.position.x, y: 12 + PINBALL_R });
          Matter.Body.setVelocity(m, { x: m.velocity.x, y: Math.abs(m.velocity.y) * 0.5 });
        }

        if (!m.finished && m.position.y >= PINBALL_FINISH_Y) {
          m.finished = true;
          curRt.finished.push(m.studentName);
          curRt.lastProgressTime = Date.now();
          if (curRt.finished.length <= 3 && typeof playToolkitSfx === 'function') {
            playToolkitSfx('pop');
          }
        }
      });
    }

    const activeMarbles = curRt.marbles.filter(m => !m.finished);
    const anyMoving = activeMarbles.some(m => (Math.abs(m.velocity.x) + Math.abs(m.velocity.y)) > 0.45);
    if (anyMoving) {
      curRt.lastProgressTime = Date.now();
    } else if (activeMarbles.length > 0 && Date.now() - curRt.lastProgressTime > 2500) {
      shakePinballMarbles(id);
      curRt.lastProgressTime = Date.now();
    }

    // 좌측 분리 사이드바에 실시간 전체 순위 갱신 (150ms 스로틀링 + 완주 발생 시 즉시 반영)
    const nowTs = Date.now();
    const finishedChanged = curRt.finished.length !== curRt.lastHudFinishedCount;
    if (finishedChanged || nowTs - curRt.lastHudUpdate >= 150) {
      curRt.lastHudUpdate = nowTs;
      curRt.lastHudFinishedCount = curRt.finished.length;
      const hud = document.getElementById('pb_hud_' + id);
      if (hud) {
        const activeSorted = activeMarbles.slice().sort((a, b) => b.position.y - a.position.y);
        const allRankItems = [
          ...curRt.finished.map(n => ({ name: n, done: true })),
          ...activeSorted.map(m => ({ name: m.studentName, done: false }))
        ];
        const rowsHtml = allRankItems.map((item, idx) =>
          `<div class="tk-pinball-hud-item ${item.done ? 'done' : ''}">${idx + 1}. <b>${escapeTkHtml(item.name)}</b></div>`
        ).join('');
        hud.innerHTML =
          `<div style="font-size:0.8em; color:#94A3B8; font-weight:700;">완주 ${curRt.finished.length} / ${totalCount}</div>` +
          `<div class="tk-pinball-hud-grid">${rowsHtml}</div>`;
        layoutPinballSidebar(id, totalCount);
      }
    }

    const cv = document.getElementById('pb_cv_' + id);
    drawPinballFrame(cv, curRt, curW);

    if (curRt.finished.length >= totalCount) {
      const pickIdx = targetRank === 'last'
        ? totalCount - 1
        : Math.min(totalCount - 1, Math.max(0, (Number(targetRank) || 1) - 1));
      curRt.running = false;
      curW.data.results = curRt.finished.slice();
      curW.data.winner = curRt.finished[pickIdx] || '';
      if (typeof playToolkitSfx === 'function') playToolkitSfx('fanfare');
      saveToolkitState();
      renderWidgetBody(curW);
      return;
    }

    curRt.rafId = requestAnimationFrame(loop);
  };

  rt.rafId = requestAnimationFrame(loop);
}

function closePinballResult(id) {
  const w = toolkitState.widgets.find(x => x.id === id);
  if (!w) return;
  w.data.results = [];
  w.data.winner = '';
  saveToolkitState();
  renderWidgetBody(w);
}

function togglePinballSpeed(id) {
  const w = toolkitState.widgets.find(x => x.id === id);
  if (!w) return;
  w._fast = !w._fast;
  const btn = document.getElementById('pb_spd_' + id);
  if (btn) btn.classList.toggle('primary', w._fast);
}

function shakePinballMarbles(id) {
  const rt = pinballRuntime[id];
  if (!rt || !rt.running || typeof Matter === 'undefined') return;
  rt.marbles.forEach(m => {
    if (!m.finished) {
      Matter.Body.applyForce(m, m.position, {
        x: (Math.random() - 0.5) * 0.028,
        y: -0.024 - Math.random() * 0.015
      });
    }
  });
}

function resetPinballView(id) {
  const w = toolkitState.widgets.find(x => x.id === id);
  stopPinballRace(id);
  if (w) renderWidgetBody(w);
}

// ==========================================
// [11] 돌림판 (모던 팔레트 + 우측 외부 편집 패널)
// ==========================================
const WHEEL_COLORS = ['#334155', '#2563EB', '#0D9488', '#D97706', '#E11D48', '#7C3AED', '#0284C7', '#059669'];

function getWheelPointerIndex(angleDeg, itemCount) {
  if (!itemCount) return -1;
  const sliceDeg = 360 / itemCount;
  const pointerAngle = (270 - (angleDeg % 360) + 360) % 360;
  return Math.floor(pointerAngle / sliceDeg) % itemCount;
}

function syncWheelEditPanel(w) {
  if (typeof syncWidgetExternalPanel !== 'function') return;
  syncWidgetExternalPanel(w, {
    open: Boolean(w.data.showEdit),
    title: '돌림판 항목 편집',
    onCloseCode: `toggleWheelEdit('${w.id}')`,
    defaultW: 320,
    defaultH: 430,
    html: `
      <div class="tk-ext-sec" style="flex:1; min-height:0;">
        <div class="tk-ext-label">항목 목록 (줄바꿈 구분)</div>
        <textarea id="whl_txt_${w.id}" class="tk-ext-textarea" placeholder="줄바꿈으로 항목 구분"></textarea>
        <div class="tk-ext-btn-row">
          <button class="tk-mini-btn" onclick="loadStudentsToWheel('${w.id}')">명단 불러오기</button>
          <button class="tk-mini-btn primary" onclick="saveWheelItems('${w.id}')">적용</button>
        </div>
      </div>
    `,
    onMount: () => {
      const ta = document.getElementById('whl_txt_' + w.id);
      if (ta) ta.value = w.data.itemsText || '';
    }
  });
}

function renderWheelBody(w, body) {
  const items = String(w.data.itemsText || '').split('\n').map(x => x.trim()).filter(Boolean);
  const curW = w.maximized ? window.innerWidth : w.w;
  const curH = w.maximized ? window.innerHeight : w.h;
  const size = Math.max(150, Math.min(curW - 44, curH - 190));
  const angle = Number(w.data.angle) || 0;
  const curIdx = getWheelPointerIndex(angle, items.length);
  const curLabel = curIdx >= 0 ? items[curIdx] : '-';
  const curColor = curIdx >= 0 ? WHEEL_COLORS[curIdx % WHEEL_COLORS.length] : '#334155';
  const canRemoveWinner = Boolean(w.data.winner && items.length > 1);

  body.innerHTML = `
    <div style="width:100%; height:100%; display:flex; flex-direction:column; background:var(--tk-surface);">
      <div class="tk-toolbar">
        <div class="tk-toolbar-group" style="flex:1;">
          <span class="tk-toolbar-meta" style="overflow:hidden; text-overflow:ellipsis;">${w.data.winner ? `당첨 <b style="color:var(--tk-text);">${escapeTkHtml(w.data.winner)}</b>` : `${items.length}개 항목`}</span>
          ${canRemoveWinner ? `<button class="tk-mini-btn danger" style="padding:3px 8px; font-size:0.72em;" onclick="removeWheelWinner('${w.id}')">제거</button>` : ''}
        </div>
        <div class="tk-toolbar-group" style="flex-shrink:0;">
          <button class="tk-mini-btn" onclick="loadStudentsToWheel('${w.id}')">명단</button>
          <button class="tk-mini-btn ${w.data.showEdit ? 'primary' : ''}" onclick="toggleWheelEdit('${w.id}')">항목편집</button>
        </div>
      </div>
      <div class="tk-wheel-stage">
        <div id="whl_live_${w.id}" class="tk-wheel-live" style="background:${curColor};">${escapeTkHtml(curLabel)}</div>
        <div class="tk-wheel-pointer" aria-hidden="true">
          <svg width="22" height="18" viewBox="0 0 22 18" fill="none">
            <path d="M11 17L2.2 2.4C1.7 1.6 2.3 0.6 3.2 0.6H18.8C19.7 0.6 20.3 1.6 19.8 2.4L11 17Z" fill="#EF4444" stroke="#FFFFFF" stroke-width="1.5"/>
          </svg>
        </div>
        <canvas id="whl_cv_${w.id}" class="tk-wheel-canvas" width="${size}" height="${size}" style="transform:rotate(${angle}deg);"></canvas>
      </div>
      <div class="tk-action-bar">
        <button class="tk-pill-btn accent tactile" onclick="spinWheel('${w.id}')">돌리기</button>
      </div>
    </div>
  `;

  drawWheelCanvas(w.id, items, size);
  syncWheelEditPanel(w);
}

function drawWheelCanvas(id, items, size) {
  const cv = document.getElementById('whl_cv_' + id);
  if (!cv) return;
  const ctx = cv.getContext('2d');
  const cx = size / 2;
  const cy = size / 2;
  const r = cx - 4;
  ctx.clearRect(0, 0, size, size);

  if (!items || items.length === 0) return;
  const slice = (Math.PI * 2) / items.length;

  items.forEach((label, i) => {
    const start = i * slice;
    const end = start + slice;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, r, start, end);
    ctx.closePath();
    ctx.fillStyle = WHEEL_COLORS[i % WHEEL_COLORS.length];
    ctx.fill();
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(start + slice / 2);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `bold ${Math.max(10, Math.min(16, Math.floor(r / (items.length > 14 ? 9 : 6))))}px NanumSquareNeo, sans-serif`;
    ctx.fillText(label.slice(0, 10), r - 10, 5);
    ctx.restore();
  });

  ctx.beginPath();
  ctx.arc(cx, cy, Math.max(10, Math.round(r * 0.11)), 0, Math.PI * 2);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.strokeStyle = '#E2E8F0';
  ctx.lineWidth = 2;
  ctx.stroke();
}

function toggleWheelEdit(id) {
  const w = toolkitState.widgets.find(x => x.id === id);
  if (!w) return;
  w.data.showEdit = !w.data.showEdit;
  saveToolkitState();
  renderWidgetBody(w);
}

function saveWheelItems(id) {
  const w = toolkitState.widgets.find(x => x.id === id);
  const ta = document.getElementById('whl_txt_' + id);
  if (!w || !ta) return;
  w.data.itemsText = ta.value;
  w.data.winner = '';
  w.data.winnerIdx = -1;
  w.data.showEdit = false;
  saveToolkitState();
  renderWidgetBody(w);
}

function loadStudentsToWheel(id) {
  const w = toolkitState.widgets.find(x => x.id === id);
  if (!w || tkStudents.length === 0) return;
  w.data.itemsText = tkStudents.map(s => s.name).join('\n');
  w.data.winner = '';
  w.data.winnerIdx = -1;
  saveToolkitState();
  renderWidgetBody(w);
}

function removeWheelWinner(id) {
  const w = toolkitState.widgets.find(x => x.id === id);
  if (!w || w._spinning) return;
  const items = String(w.data.itemsText || '').split('\n').map(x => x.trim()).filter(Boolean);
  if (items.length <= 1) return;

  let targetIdx = Number(w.data.winnerIdx);
  if (!Number.isInteger(targetIdx) || targetIdx < 0 || targetIdx >= items.length || items[targetIdx] !== w.data.winner) {
    targetIdx = items.indexOf(w.data.winner);
  }
  if (targetIdx > -1) items.splice(targetIdx, 1);

  w.data.itemsText = items.join('\n');
  w.data.winner = '';
  w.data.winnerIdx = -1;
  saveToolkitState();
  renderWidgetBody(w);
}

function spinWheel(id) {
  const w = toolkitState.widgets.find(x => x.id === id);
  if (!w || w._spinning) return;
  const items = String(w.data.itemsText || '').split('\n').map(x => x.trim()).filter(Boolean);
  if (items.length === 0) return;

  w._spinning = true;
  const extraDeg = 1440 + Math.floor(Math.random() * 1440);
  w.data.angle = (Number(w.data.angle) || 0) + extraDeg;

  const cv = document.getElementById('whl_cv_' + id);
  if (cv) cv.style.transform = `rotate(${w.data.angle}deg)`;

  let rafId = null;
  let lastTickIdx = -1;
  const trackPointer = () => {
    if (!w._spinning) return;
    const liveEl = document.getElementById('whl_live_' + id);
    const canvasEl = document.getElementById('whl_cv_' + id);
    if (liveEl && canvasEl) {
      const tr = getComputedStyle(canvasEl).transform;
      if (tr && tr !== 'none') {
        const vals = tr.split('(')[1].split(')')[0].split(',');
        const a = parseFloat(vals[0]);
        const b = parseFloat(vals[1]);
        const curDeg = (Math.atan2(b, a) * (180 / Math.PI) + 360) % 360;
        const idx = getWheelPointerIndex(curDeg, items.length);
        if (idx >= 0) {
          if (idx !== lastTickIdx) {
            if (lastTickIdx !== -1 && typeof playToolkitSfx === 'function') playToolkitSfx('tick');
            lastTickIdx = idx;
          }
          liveEl.innerText = items[idx];
          liveEl.style.background = WHEEL_COLORS[idx % WHEEL_COLORS.length];
        }
      }
    }
    rafId = requestAnimationFrame(trackPointer);
  };
  rafId = requestAnimationFrame(trackPointer);

  setTimeout(() => {
    cancelAnimationFrame(rafId);
    const winIdx = getWheelPointerIndex(w.data.angle, items.length);
    w.data.winner = items[winIdx];
    w.data.winnerIdx = winIdx;
    w._spinning = false;
    if (typeof playToolkitSfx === 'function') playToolkitSfx('fanfare');
    saveToolkitState();
    renderWidgetBody(w);
  }, 4050);
}

// ==========================================
// [12] 자리 바꾸기 (분단/일자 · 8줄 · 고정원 · 클릭/드래그 스왑 · 순차공개 · PNG · 슬롯)
// ==========================================
const seatRevealRuntime = {};
const seatUndoStacks = {};

function pushSeatHistory(w) {
  if (!w || !w.data) return;
  if (!seatUndoStacks[w.id]) seatUndoStacks[w.id] = [];
  const snap = JSON.parse(JSON.stringify({
    layoutMode: w.data.layoutMode,
    groupCount: w.data.groupCount,
    lineCount: w.data.lineCount,
    rowCount: w.data.rowCount,
    revealMode: w.data.revealMode,
    seats: w.data.seats || [],
    activeSeats: w.data.activeSeats || [],
    lockedIdx: w.data.lockedIdx || []
  }));
  seatUndoStacks[w.id].push(snap);
  if (seatUndoStacks[w.id].length > 15) {
    seatUndoStacks[w.id].shift();
  }
}

function undoSeatChange(id) {
  const w = toolkitState.widgets.find(x => x.id === id);
  const stack = seatUndoStacks[id];
  if (!w || !stack || stack.length === 0) return;
  clearSeatRevealTimer(id);
  const prev = stack.pop();
  w.data = Object.assign({}, w.data, prev);
  w._selectedSeatIdx = null;
  saveToolkitState();
  renderWidgetBody(w);
}

function getSeatDimensions(data) {
  const mode = data.layoutMode === 'line' ? 'line' : 'group';
  const groups = Math.min(4, Math.max(1, Number(data.groupCount) || 3));
  const lines = Math.min(8, Math.max(1, Number(data.lineCount) || 5));
  const rows = Math.min(8, Math.max(1, Number(data.rowCount) || 6));
  const cols = mode === 'group' ? groups * 2 : lines;
  return { mode, groups, lines, rows, cols, total: cols * rows };
}

function syncSeatData(w) {
  const d = w.data;
  if (!d.layoutMode) d.layoutMode = 'group';
  if (!d.groupCount) d.groupCount = 3;
  if (!d.lineCount) d.lineCount = 5;
  if (!d.rowCount) d.rowCount = Math.min(8, Math.max(4, Math.ceil((tkStudents.length || 24) / (d.layoutMode === 'group' ? d.groupCount * 2 : d.lineCount))));
  if (!d.revealMode) d.revealMode = 'instant';

  const dim = getSeatDimensions(d);
  const allNames = tkStudents.map(s => s.name);

  if (!Array.isArray(d.seats) || !Array.isArray(d.activeSeats)) {
    d.seats = Array(dim.total).fill('');
    d.activeSeats = Array(dim.total).fill(false);
    d.lockedIdx = [];
  }

  if (d.seats.length !== dim.total || d.activeSeats.length !== dim.total) {
    const nextSeats = Array(dim.total).fill('');
    const nextActive = Array(dim.total).fill(false);
    const nextLocked = [];

    for (let i = 0; i < dim.total; i++) {
      if (i < d.activeSeats.length) nextActive[i] = Boolean(d.activeSeats[i]);
      if (i < d.seats.length && d.seats[i] && allNames.includes(d.seats[i])) {
        nextSeats[i] = d.seats[i];
        nextActive[i] = true;
        if ((d.lockedIdx || []).includes(i)) nextLocked.push(i);
      }
    }

    const placedSet = new Set(nextSeats.filter(Boolean));
    const missing = allNames.filter(n => !placedSet.has(n));
    for (const mName of missing) {
      let target = nextActive.findIndex((act, idx) => act && !nextSeats[idx]);
      if (target === -1) target = nextSeats.findIndex(v => !v);
      if (target > -1) {
        nextSeats[target] = mName;
        nextActive[target] = true;
      }
    }

    d.seats = nextSeats;
    d.activeSeats = nextActive;
    d.lockedIdx = nextLocked;
  } else if (allNames.length > 0 && d.seats.filter(Boolean).length === 0) {
    for (let i = 0; i < Math.min(dim.total, allNames.length); i++) {
      d.seats[i] = allNames[i];
      d.activeSeats[i] = true;
    }
  } else {
    const validSet = new Set(allNames);
    for (let i = 0; i < d.seats.length; i++) {
      if (d.seats[i] && !validSet.has(d.seats[i])) {
        d.seats[i] = '';
      }
    }
    const placed = new Set(d.seats.filter(Boolean));
    allNames.filter(n => !placed.has(n)).forEach(n => {
      let target = d.activeSeats.findIndex((act, idx) => act && !d.seats[idx]);
      if (target === -1) target = d.seats.findIndex(v => !v);
      if (target > -1) {
        d.seats[target] = n;
        d.activeSeats[target] = true;
      }
    });
  }
}

function getSeatGridTemplate(dim) {
  const parts = [];
  if (dim.mode === 'group') {
    for (let g = 0; g < dim.groups; g++) {
      parts.push('1fr', '1fr');
      if (g < dim.groups - 1) parts.push('18px');
    }
  } else {
    for (let l = 0; l < dim.lines; l++) {
      parts.push('1fr');
      if (l < dim.lines - 1) parts.push('16px');
    }
  }
  return parts.join(' ');
}

function renderSeatBody(w, body) {
  syncSeatData(w);
  const d = w.data;
  const dim = getSeatDimensions(d);
  const locked = d.lockedIdx || [];
  const rt = seatRevealRuntime[w.id];
  const isRevealing = Boolean(rt && rt.active);

  const countOpts = d.layoutMode === 'group'
    ? [1, 2, 3, 4].map(n => `<option value="${n}" ${dim.groups === n ? 'selected' : ''}>${n}분단</option>`).join('')
    : [1, 2, 3, 4, 5, 6, 7, 8].map(n => `<option value="${n}" ${dim.lines === n ? 'selected' : ''}>${n}줄</option>`).join('');

  const rowOpts = [1, 2, 3, 4, 5, 6, 7, 8].map(n =>
    `<option value="${n}" ${dim.rows === n ? 'selected' : ''}>앞뒤 ${n}줄</option>`
  ).join('');

  const unplacedCount = Math.max(0, tkStudents.length - d.seats.filter(Boolean).length);
  const templateCols = getSeatGridTemplate(dim);

  let gridHtml = '';
  for (let r = 0; r < dim.rows; r++) {
    for (let c = 0; c < dim.cols; c++) {
      const idx = r * dim.cols + c;
      const isActive = Boolean(d.activeSeats[idx]);
      const name = d.seats[idx] || '';
      const isLocked = locked.includes(idx);
      const isSelected = w._selectedSeatIdx === idx;
      const isHidden = isRevealing && name && !isLocked && !rt.revealed.has(idx);

      if (!isActive) {
        gridHtml += `
          <div class="tk-seat-card inactive"
               onclick="activateSeatSlot('${w.id}', ${idx})"
               ondragover="handleSeatDragOver(event, this)"
               ondragleave="handleSeatDragLeave(this)"
               ondrop="handleSeatDrop(event, '${w.id}', ${idx})"
               title="클릭하거나 학생을 끌어와 책상 활성화">
            + 빈 자리
          </div>
        `;
      } else {
        const pinIcon = (typeof TK_ICONS !== 'undefined' && TK_ICONS.pin) ? TK_ICONS.pin : '';
        gridHtml += `
          <div class="tk-seat-card ${isSelected ? 'selected' : ''} ${isHidden ? 'concealed' : ''} ${isLocked ? 'is-locked' : ''}"
               draggable="${name && !isRevealing ? 'true' : 'false'}"
               ondragstart="handleSeatDragStart(event, '${w.id}', ${idx})"
               ondragover="handleSeatDragOver(event, this)"
               ondragleave="handleSeatDragLeave(this)"
               ondrop="handleSeatDrop(event, '${w.id}', ${idx})"
               onclick="handleSeatClick('${w.id}', ${idx})">
            ${!name && !isRevealing ? `<button class="tk-seat-deact-btn" onclick="event.stopPropagation(); deactivateSeatSlot('${w.id}', ${idx})" title="점선 빈 자리로 변경">&times;</button>` : ''}
            <button class="tk-seat-pin-dot ${isLocked ? 'locked' : ''}" onclick="event.stopPropagation(); toggleSeatLock('${w.id}', ${idx})" title="고정석 설정/해제">${pinIcon}</button>
            <b>${isHidden ? '?' : (name ? escapeTkHtml(name) : '<span style="color:#94A3B8; font-weight:normal; font-size:0.85em;">빈 책상</span>')}</b>
          </div>
        `;
      }

      if (dim.mode === 'group') {
        if (c % 2 === 1 && c < dim.cols - 1) gridHtml += '<div class="tk-seat-aisle"></div>';
      } else {
        if (c < dim.cols - 1) gridHtml += '<div class="tk-seat-aisle"></div>';
      }
    }
  }

  const undoStack = seatUndoStacks[w.id] || [];
  const slots = Array.isArray(toolkitState.seatSlots) ? toolkitState.seatSlots : [];
  const selectedSlot = w._selectedSlotName || (slots[0] ? slots[0].name : '');
  const slotOpts = slots.length > 0
    ? slots.map(sl => `<option value="${escapeTkHtml(sl.name)}" ${selectedSlot === sl.name ? 'selected' : ''}>${escapeTkHtml(sl.name)}</option>`).join('')
    : '<option value="">저장된 슬롯 없음</option>';

  const showSeatSet = Boolean(d.showSettings);
  body.innerHTML = `
    <div class="tk-seat-wrap">
      <div class="tk-toolbar">
        <span class="tk-toolbar-meta">
          ${dim.mode === 'group' ? `${dim.groups}분단` : `${dim.lines}줄`} · 앞뒤 ${dim.rows}줄 (${tkStudents.length}명)
        </span>
        <div class="tk-toolbar-group">
          <button class="tk-mini-btn" onclick="undoSeatChange('${w.id}')" ${undoStack.length === 0 || isRevealing ? 'disabled' : ''}>되돌리기(${undoStack.length})</button>
          <button class="tk-mini-btn primary" onclick="shuffleSeats('${w.id}')" ${isRevealing ? 'disabled' : ''}>${isRevealing ? '공개 중...' : '자리 섞기'}</button>
          <button class="tk-mini-btn ${showSeatSet ? 'primary' : ''}" onclick="toggleSeatSettings('${w.id}')" ${isRevealing ? 'disabled' : ''}>추가설정</button>
        </div>
      </div>
      ${unplacedCount > 0 ? `<div style="background:#FEE2E2; color:#B91C1C; font-size:0.78em; font-weight:bold; padding:4px 10px; text-align:center;">좌석 수가 부족해 ${unplacedCount}명이 배치되지 않았습니다. 분단/줄 수를 늘려주세요.</div>` : ''}
      <div class="tk-seat-board">
        <div class="tk-seat-front">칠판 / 교탁 (앞)</div>
        <div class="tk-seat-grid" style="grid-template-columns:${templateCols}; grid-template-rows:repeat(${dim.rows}, minmax(54px, 1fr));">
          ${tkStudents.length ? gridHtml : '<div style="grid-column:1/-1; text-align:center; color:#64748B; padding:24px;">학생 데이터 불러오는 중...</div>'}
        </div>
      </div>
      ${(rt && rt.countdown) ? `<div class="tk-seat-countdown">${rt.countdown}</div>` : ''}
      ${w._showSaveOverlay ? `
        <div class="tk-seat-overlay">
          <div class="tk-seat-overlay-box">
            <div style="font-weight:bold; color:#0F172A; font-size:1em;">자리 배치 슬롯 저장</div>
            <div style="font-size:0.8em; color:#64748B;">저장할 슬롯 이름을 입력하세요. (같은 이름 입력 시 덮어쓰기)</div>
            <input id="seat_save_name_${w.id}" type="text" value="${escapeTkHtml(w._selectedSlotName || '')}" placeholder="예: 11월 기본자리"
              style="width:100%; padding:8px 10px; border:1.5px solid #CBD5E1; border-radius:8px; font-weight:bold;">
            <div style="display:flex; gap:6px; justify-content:flex-end;">
              <button class="tk-mini-btn" onclick="closeSeatSaveOverlay('${w.id}')">취소</button>
              <button class="tk-mini-btn primary" onclick="confirmSaveSeatSlot('${w.id}')">확인</button>
            </div>
          </div>
        </div>
      ` : ''}
    </div>
  `;

  if (w._showSaveOverlay) {
    const inp = document.getElementById('seat_save_name_' + w.id);
    if (inp) {
      inp.focus();
      inp.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') confirmSaveSeatSlot(w.id);
      });
    }
  }

  if (typeof syncWidgetExternalPanel === 'function') {
    syncWidgetExternalPanel(w, {
      open: Boolean(showSeatSet && !isRevealing),
      title: '자리 배치 추가설정',
      onCloseCode: `toggleSeatSettings('${w.id}')`,
      defaultW: 340,
      defaultH: 470,
      html: `
        <div class="tk-ext-sec">
          <div class="tk-ext-label">배치 및 공개 설정</div>
          <div class="tk-ext-grid-2">
            <select class="tk-board-select" onchange="setSeatLayoutMode('${w.id}', this.value)">
              <option value="group" ${dim.mode === 'group' ? 'selected' : ''}>분단형</option>
              <option value="line" ${dim.mode === 'line' ? 'selected' : ''}>일자형</option>
            </select>
            <select class="tk-board-select" onchange="setSeatLayoutCount('${w.id}', Number(this.value))">${countOpts}</select>
            <select class="tk-board-select" onchange="setSeatRowCount('${w.id}', Number(this.value))">${rowOpts}</select>
            <select class="tk-board-select" onchange="setSeatRevealMode('${w.id}', this.value)">
              <option value="instant" ${d.revealMode === 'instant' ? 'selected' : ''}>즉시 공개</option>
              <option value="all" ${d.revealMode === 'all' ? 'selected' : ''}>한 번에(3·2·1)</option>
              <option value="seq" ${d.revealMode === 'seq' ? 'selected' : ''}>순차 공개(3·2·1)</option>
            </select>
          </div>
          <div class="tk-ext-btn-row">
            <button class="tk-mini-btn" onclick="exportSeatsToPng('${w.id}')">PNG 이미지 저장</button>
          </div>
        </div>
        <div class="tk-ext-sec">
          <div class="tk-ext-label">자리 배치 슬롯</div>
          <select id="seat_slot_sel_${w.id}" class="tk-board-select" style="width:100%; min-height:32px;" onchange="selectSeatSlotName('${w.id}', this.value)">${slotOpts}</select>
          <div class="tk-ext-btn-row">
            <button class="tk-mini-btn" onclick="loadSelectedSeatSlot('${w.id}')" ${slots.length === 0 ? 'disabled' : ''}>불러오기</button>
            <button class="tk-mini-btn primary" onclick="openSeatSaveOverlay('${w.id}')">저장</button>
            <button class="tk-mini-btn danger" onclick="deleteSelectedSeatSlot('${w.id}')" ${slots.length === 0 ? 'disabled' : ''}>삭제</button>
          </div>
        </div>
        <div class="tk-ext-sec">
          <div class="tk-ext-sec-head">
            <span class="tk-ext-label">서버 백업 동기화</span>
            <span id="seat_sync_msg_${w.id}" class="tk-ext-msg">${escapeTkHtml(w._syncMsg || '')}</span>
          </div>
          <div class="tk-ext-btn-row">
            <button class="tk-mini-btn primary" onclick="uploadSeatSlotsToFirebase('${w.id}')">업로드</button>
            <button class="tk-mini-btn" onclick="downloadSeatSlotsFromFirebase('${w.id}')">다운로드</button>
          </div>
        </div>
      `
    });
  }
}

function toggleSeatSettings(id) {
  const w = toolkitState.widgets.find(x => x.id === id);
  if (!w) return;
  w.data.showSettings = !w.data.showSettings;
  saveToolkitState();
  renderWidgetBody(w);
}

function clearSeatRevealTimer(id) {
  const rt = seatRevealRuntime[id];
  if (rt) {
    (rt.timers || []).forEach(t => clearTimeout(t));
    delete seatRevealRuntime[id];
  }
}

function setSeatLayoutMode(id, mode) {
  const w = toolkitState.widgets.find(x => x.id === id);
  if (!w) return;
  clearSeatRevealTimer(id);
  w._selectedSeatIdx = null;
  w.data.layoutMode = mode;
  saveToolkitState();
  renderWidgetBody(w);
}

function setSeatLayoutCount(id, val) {
  const w = toolkitState.widgets.find(x => x.id === id);
  if (!w) return;
  clearSeatRevealTimer(id);
  w._selectedSeatIdx = null;
  if (w.data.layoutMode === 'line') w.data.lineCount = val;
  else w.data.groupCount = val;
  saveToolkitState();
  renderWidgetBody(w);
}

function setSeatRowCount(id, rows) {
  const w = toolkitState.widgets.find(x => x.id === id);
  if (!w) return;
  clearSeatRevealTimer(id);
  w._selectedSeatIdx = null;
  w.data.rowCount = rows;
  saveToolkitState();
  renderWidgetBody(w);
}

function setSeatRevealMode(id, mode) {
  const w = toolkitState.widgets.find(x => x.id === id);
  if (!w) return;
  w.data.revealMode = mode;
  saveToolkitState();
}

function activateSeatSlot(id, idx) {
  const w = toolkitState.widgets.find(x => x.id === id);
  if (!w) return;
  w.data.activeSeats[idx] = true;
  saveToolkitState();
  renderWidgetBody(w);
}

function deactivateSeatSlot(id, idx) {
  const w = toolkitState.widgets.find(x => x.id === id);
  if (!w || w.data.seats[idx]) return;
  w.data.activeSeats[idx] = false;
  w.data.lockedIdx = (w.data.lockedIdx || []).filter(i => i !== idx);
  if (w._selectedSeatIdx === idx) w._selectedSeatIdx = null;
  saveToolkitState();
  renderWidgetBody(w);
}

function toggleSeatLock(id, idx) {
  const w = toolkitState.widgets.find(x => x.id === id);
  if (!w) return;
  w.data.lockedIdx = w.data.lockedIdx || [];
  const pos = w.data.lockedIdx.indexOf(idx);
  if (pos > -1) w.data.lockedIdx.splice(pos, 1);
  else w.data.lockedIdx.push(idx);
  saveToolkitState();
  renderWidgetBody(w);
}

function swapTwoSeats(w, idxA, idxB) {
  if (idxA === idxB) return;
  pushSeatHistory(w);
  w.data.activeSeats[idxA] = true;
  w.data.activeSeats[idxB] = true;
  const tmp = w.data.seats[idxA];
  w.data.seats[idxA] = w.data.seats[idxB];
  w.data.seats[idxB] = tmp;
  saveToolkitState();
}

function handleSeatClick(id, idx) {
  const w = toolkitState.widgets.find(x => x.id === id);
  if (!w || (seatRevealRuntime[id] && seatRevealRuntime[id].active)) return;

  if (w._selectedSeatIdx === undefined || w._selectedSeatIdx === null) {
    if (!w.data.seats[idx]) return;
    w._selectedSeatIdx = idx;
    renderWidgetBody(w);
    return;
  }

  if (w._selectedSeatIdx === idx) {
    w._selectedSeatIdx = null;
    renderWidgetBody(w);
    return;
  }

  swapTwoSeats(w, w._selectedSeatIdx, idx);
  w._selectedSeatIdx = null;
  renderWidgetBody(w);
}

function handleSeatDragStart(e, id, idx) {
  e.dataTransfer.setData('text/plain', JSON.stringify({ id, idx }));
}

function handleSeatDragOver(e, el) {
  e.preventDefault();
  el.classList.add('drag-over');
}

function handleSeatDragLeave(el) {
  el.classList.remove('drag-over');
}

function handleSeatDrop(e, targetWidgetId, targetIdx) {
  e.preventDefault();
  e.currentTarget.classList.remove('drag-over');
  try {
    const payload = JSON.parse(e.dataTransfer.getData('text/plain') || '{}');
    if (payload.id !== targetWidgetId) return;
    const w = toolkitState.widgets.find(x => x.id === targetWidgetId);
    if (!w || payload.idx === undefined) return;
    swapTwoSeats(w, payload.idx, targetIdx);
    w._selectedSeatIdx = null;
    renderWidgetBody(w);
  } catch (err) {
    console.error('드래그 자리 이동 오류:', err);
  }
}

function shuffleSeats(id) {
  const w = toolkitState.widgets.find(x => x.id === id);
  if (!w || tkStudents.length === 0) return;
  if (seatRevealRuntime[id] && seatRevealRuntime[id].active) return;

  syncSeatData(w);
  pushSeatHistory(w);
  const d = w.data;
  const lockedSet = new Set(d.lockedIdx || []);

  const fixedNames = new Set();
  lockedSet.forEach(idx => {
    if (d.seats[idx]) fixedNames.add(d.seats[idx]);
  });
  const freeStudents = tkStudents.map(s => s.name).filter(n => !fixedNames.has(n));

  let freeSlots = [];
  d.activeSeats.forEach((act, idx) => {
    if (act && !lockedSet.has(idx)) freeSlots.push(idx);
  });
  if (freeSlots.length < freeStudents.length) {
    for (let i = 0; i < d.activeSeats.length && freeSlots.length < freeStudents.length; i++) {
      if (!d.activeSeats[i] && !lockedSet.has(i)) {
        d.activeSeats[i] = true;
        freeSlots.push(i);
      }
    }
  }

  for (let i = freeStudents.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [freeStudents[i], freeStudents[j]] = [freeStudents[j], freeStudents[i]];
  }

  freeSlots.forEach((slotIdx, i) => {
    d.seats[slotIdx] = freeStudents[i] || '';
  });

  w._selectedSeatIdx = null;
  saveToolkitState();

  const revealMode = d.revealMode || 'instant';
  if (revealMode === 'instant') {
    renderWidgetBody(w);
    return;
  }

  const revealTargets = freeSlots.filter(idx => Boolean(d.seats[idx]));
  if (revealTargets.length === 0) {
    renderWidgetBody(w);
    return;
  }

  const rt = { active: true, countdown: 3, revealed: new Set(), timers: [] };
  seatRevealRuntime[id] = rt;
  if (typeof playToolkitSfx === 'function') playToolkitSfx('countdown');
  renderWidgetBody(w);

  rt.timers.push(setTimeout(() => {
    rt.countdown = 2;
    if (typeof playToolkitSfx === 'function') playToolkitSfx('countdown');
    renderWidgetBody(w);
  }, 750));
  rt.timers.push(setTimeout(() => {
    rt.countdown = 1;
    if (typeof playToolkitSfx === 'function') playToolkitSfx('countdown');
    renderWidgetBody(w);
  }, 1500));
  rt.timers.push(setTimeout(() => {
    rt.countdown = 0;
    if (revealMode === 'all') {
      rt.active = false;
      delete seatRevealRuntime[id];
      if (typeof playToolkitSfx === 'function') playToolkitSfx('fanfare');
      renderWidgetBody(w);
    } else {
      renderWidgetBody(w);
      revealTargets.forEach((slotIdx, step) => {
        rt.timers.push(setTimeout(() => {
          rt.revealed.add(slotIdx);
          if (step === revealTargets.length - 1) {
            rt.active = false;
            delete seatRevealRuntime[id];
            if (typeof playToolkitSfx === 'function') playToolkitSfx('fanfare');
          } else if (typeof playToolkitSfx === 'function') {
            playToolkitSfx('pop');
          }
          renderWidgetBody(w);
        }, (step + 1) * 320));
      });
    }
  }, 2250));
}

function exportSeatsToPng(id) {
  const w = toolkitState.widgets.find(x => x.id === id);
  if (!w) return;
  syncSeatData(w);
  const d = w.data;
  const dim = getSeatDimensions(d);

  const canvas = document.createElement('canvas');
  const padX = 50;
  const padTop = 120;
  const cardW = 140;
  const cardH = 68;
  const gapY = 14;
  const gapPair = 10;
  const gapAisle = 34;

  const colXs = [];
  let curX = padX;
  for (let c = 0; c < dim.cols; c++) {
    colXs.push(curX);
    curX += cardW;
    if (c < dim.cols - 1) {
      if (dim.mode === 'group') curX += (c % 2 === 1 ? gapAisle : gapPair);
      else curX += gapAisle;
    }
  }

  canvas.width = curX + padX;
  canvas.height = padTop + dim.rows * cardH + (dim.rows - 1) * gapY + 50;

  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#E2E8F0';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.fillStyle = '#0F172A';
  ctx.font = 'bold 26px NanumSquareNeo, sans-serif';
  ctx.textAlign = 'center';
  const today = new Date().toISOString().slice(0, 10);
  ctx.fillText(`학급 자리 배치표 (${today})`, canvas.width / 2, 42);

  const deskW = Math.min(460, canvas.width * 0.45);
  ctx.fillStyle = '#143D2B';
  ctx.fillRect((canvas.width - deskW) / 2, 60, deskW, 38);
  ctx.strokeStyle = '#78350F';
  ctx.lineWidth = 3;
  ctx.strokeRect((canvas.width - deskW) / 2, 60, deskW, 38);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 18px NanumSquareNeo, sans-serif';
  ctx.fillText('칠판 / 교탁 (앞)', canvas.width / 2, 85);

  for (let r = 0; r < dim.rows; r++) {
    const y = padTop + r * (cardH + gapY);
    for (let c = 0; c < dim.cols; c++) {
      const idx = r * dim.cols + c;
      const x = colXs[c];
      const isActive = Boolean(d.activeSeats[idx]);
      const name = d.seats[idx] || '';

      ctx.save();
      if (isActive) {
        ctx.setLineDash([]);
        ctx.fillStyle = '#FFFFFF';
        ctx.strokeStyle = '#94A3B8';
        ctx.lineWidth = 2;
        ctx.fillRect(x, y, cardW, cardH);
        ctx.strokeRect(x, y, cardW, cardH);

        if (name) {
          ctx.fillStyle = '#0F172A';
          ctx.font = 'bold 22px NanumSquareNeo, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(name, x + cardW / 2, y + cardH / 2);
        }
      } else {
        ctx.setLineDash([6, 6]);
        ctx.strokeStyle = '#94A3B8';
        ctx.lineWidth = 2;
        ctx.strokeRect(x, y, cardW, cardH);
      }
      ctx.restore();
    }
  }

  const link = document.createElement('a');
  link.download = `학급_자리배치표_${today}.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();
}

function selectSeatSlotName(id, name) {
  const w = toolkitState.widgets.find(x => x.id === id);
  if (!w) return;
  w._selectedSlotName = name;
}

function openSeatSaveOverlay(id) {
  const w = toolkitState.widgets.find(x => x.id === id);
  if (!w) return;
  w._showSaveOverlay = true;
  renderWidgetBody(w);
}

function closeSeatSaveOverlay(id) {
  const w = toolkitState.widgets.find(x => x.id === id);
  if (!w) return;
  w._showSaveOverlay = false;
  renderWidgetBody(w);
}

function confirmSaveSeatSlot(id) {
  const w = toolkitState.widgets.find(x => x.id === id);
  const inp = document.getElementById('seat_save_name_' + id);
  if (!w || !inp) return;
  const name = inp.value.trim();
  if (!name) return;

  syncSeatData(w);
  if (!Array.isArray(toolkitState.seatSlots)) toolkitState.seatSlots = [];
  const snapshot = JSON.parse(JSON.stringify({
    layoutMode: w.data.layoutMode,
    groupCount: w.data.groupCount,
    lineCount: w.data.lineCount,
    rowCount: w.data.rowCount,
    revealMode: w.data.revealMode,
    seats: w.data.seats,
    activeSeats: w.data.activeSeats,
    lockedIdx: w.data.lockedIdx
  }));

  const existingIdx = toolkitState.seatSlots.findIndex(sl => sl && sl.name === name);
  const slotObj = { name: name, savedAt: new Date().toISOString(), data: snapshot };
  if (existingIdx > -1) {
    toolkitState.seatSlots[existingIdx] = slotObj;
  } else {
    toolkitState.seatSlots.push(slotObj);
  }

  w._selectedSlotName = name;
  w._showSaveOverlay = false;
  w._syncMsg = `[${name}] 저장됨`;
  saveToolkitState();
  renderWidgetBody(w);
}

function loadSelectedSeatSlot(id) {
  const w = toolkitState.widgets.find(x => x.id === id);
  const sel = document.getElementById('seat_slot_sel_' + id);
  if (!w || !sel || !sel.value) return;
  const target = (toolkitState.seatSlots || []).find(sl => sl && sl.name === sel.value);
  if (!target || !target.data) return;

  pushSeatHistory(w);
  w.data = Object.assign({}, w.data, JSON.parse(JSON.stringify(target.data)));
  syncSeatData(w);
  w._selectedSlotName = target.name;
  w._selectedSeatIdx = null;
  w._syncMsg = `[${target.name}] 불러옴`;
  saveToolkitState();
  renderWidgetBody(w);
}

function deleteSelectedSeatSlot(id) {
  const w = toolkitState.widgets.find(x => x.id === id);
  const sel = document.getElementById('seat_slot_sel_' + id);
  if (!w || !sel || !sel.value) return;
  toolkitState.seatSlots = (toolkitState.seatSlots || []).filter(sl => sl && sl.name !== sel.value);
  w._selectedSlotName = toolkitState.seatSlots[0] ? toolkitState.seatSlots[0].name : '';
  w._syncMsg = '슬롯 삭제됨';
  saveToolkitState();
  renderWidgetBody(w);
}

async function uploadSeatSlotsToFirebase(id) {
  const w = toolkitState.widgets.find(x => x.id === id);
  if (!w) return;
  syncSeatData(w);
  w._syncMsg = '업로드 중...';
  renderWidgetBody(w);

  const payload = {
    updatedAt: new Date().toISOString(),
    currentData: JSON.parse(JSON.stringify(w.data)),
    slots: JSON.parse(JSON.stringify(toolkitState.seatSlots || []))
  };

  try {
    const res = await fetch(FIREBASE_BASE_URL + '/toolkit/seatBackup.json', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    w._syncMsg = `업로드 완료 (${payload.slots.length}개)`;
  } catch (e) {
    w._syncMsg = '업로드 실패';
    console.error('자리 슬롯 업로드 실패:', e);
  }
  renderWidgetBody(w);
}

async function downloadSeatSlotsFromFirebase(id) {
  const w = toolkitState.widgets.find(x => x.id === id);
  if (!w) return;
  w._syncMsg = '다운로드 중...';
  renderWidgetBody(w);

  try {
    const res = await fetch(FIREBASE_BASE_URL + '/toolkit/seatBackup.json', { cache: 'no-store' });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const remote = await res.json();
    if (!remote) {
      w._syncMsg = '서버 데이터 없음';
      renderWidgetBody(w);
      return;
    }

    pushSeatHistory(w);
    const localSlots = Array.isArray(toolkitState.seatSlots) ? toolkitState.seatSlots : [];
    const remoteSlots = Array.isArray(remote.slots) ? remote.slots : [];

    const mergedMap = {};
    localSlots.forEach(sl => { if (sl && sl.name) mergedMap[sl.name] = sl; });
    remoteSlots.forEach(sl => { if (sl && sl.name) mergedMap[sl.name] = sl; });
    toolkitState.seatSlots = Object.values(mergedMap);

    if (remote.currentData) {
      w.data = Object.assign({}, w.data, remote.currentData);
      syncSeatData(w);
    }
    if (!w._selectedSlotName && toolkitState.seatSlots[0]) {
      w._selectedSlotName = toolkitState.seatSlots[0].name;
    }
    w._syncMsg = `다운로드 완료 (${toolkitState.seatSlots.length}개)`;
    saveToolkitState();
  } catch (e) {
    w._syncMsg = '다운로드 실패';
    console.error('자리 슬롯 다운로드 실패:', e);
  }
  renderWidgetBody(w);
}

// ==========================================
// [13] 2.5D 길드 광장 (출석 현황 · 25초 경량 동기화)
// ==========================================
const tkPlazaRuntime = {};

function getTkKstDateString() {
  const kst = new Date(Date.now() + 9 * 60 * 60 * 1000);
  return kst.toISOString().slice(0, 10);
}

function stopToolkitPlaza(id) {
  const rt = tkPlazaRuntime[id];
  if (!rt) return;
  if (rt.moveTimer) clearInterval(rt.moveTimer);
  if (rt.syncTimer) clearInterval(rt.syncTimer);
  delete tkPlazaRuntime[id];
}

function isTkInsideFountain(x, y) {
  const dx = (x - 50) / 14;
  const dy = (y - 60) / 15;
  return (dx * dx + dy * dy) < 1;
}

function pickTkPlazaTarget() {
  for (let i = 0; i < 20; i++) {
    const x = 7 + Math.random() * 86;
    const y = 30 + Math.random() * 61;
    if (!isTkInsideFountain(x, y)) return { x, y };
  }
  return { x: 15, y: 40 };
}

function renderPlazaWidgetBody(w, body) {
  stopToolkitPlaza(w.id);

  const todayStr = getTkKstDateString();
  body.innerHTML = `
    <div style="width:100%; height:100%; display:flex; flex-direction:column;">
      <div class="tk-toolbar">
        <span id="tk_plaza_stat_${w.id}" class="tk-toolbar-meta">출석 현황 불러오는 중... (${todayStr})</span>
        <button class="tk-mini-btn primary" onclick="syncToolkitPlaza('${w.id}')">새로고침</button>
      </div>
      <div id="tk_plaza_stage_${w.id}" class="tk-plaza-stage">
        <div id="tk_plaza_vp_${w.id}" class="tk-plaza-viewport">
          <img src="images/plaza_fountain.png" class="tk-plaza-fountain" style="z-index:590;" onerror="this.style.display='none'">
        </div>
      </div>
      <div id="tk_plaza_missing_${w.id}" style="padding:5px 10px; background:var(--tk-surface-sub); border-top:1px solid var(--tk-border); font-size:0.75em; color:var(--tk-text-muted); white-space:nowrap; overflow:hidden; text-overflow:ellipsis; flex-shrink:0;"></div>
    </div>
  `;

  const rt = { actors: {}, moveTimer: null, syncTimer: null };
  tkPlazaRuntime[w.id] = rt;

  rt.moveTimer = setInterval(() => {
    if (document.visibilityState !== 'visible') return;
    const now = Date.now();
    Object.values(rt.actors).forEach(ac => {
      if (ac.msg) {
        if (ac.bubbleHideAt > 0 && now >= ac.bubbleHideAt) {
          ac.bubbleEl.classList.remove('show');
          ac.bubbleHideAt = 0;
          ac.bubbleNextAt = now + 6000 + Math.random() * 7000;
        } else if (ac.bubbleHideAt === 0 && now >= ac.bubbleNextAt) {
          ac.bubbleEl.classList.add('show');
          ac.bubbleHideAt = now + 3800;
        }
      }

      if (now < ac.idleUntil) {
        ac.el.classList.remove('walking');
        return;
      }

      const dx = ac.tx - ac.x;
      const dy = ac.ty - ac.y;
      const dist = Math.hypot(dx, dy);

      if (dist < 1.2) {
        ac.el.classList.remove('walking');
        ac.idleUntil = now + 1800 + Math.random() * 3200;
        const next = pickTkPlazaTarget();
        ac.tx = next.x;
        ac.ty = next.y;
        return;
      }

      ac.el.classList.add('walking');
      const speed = 0.28;
      let nx = ac.x + (dx / dist) * speed;
      let ny = ac.y + (dy / dist) * speed;

      if (isTkInsideFountain(nx, ny)) {
        const esc = pickTkPlazaTarget();
        ac.tx = esc.x;
        ac.ty = esc.y;
        const angle = Math.atan2(ac.y - 60, ac.x - 50);
        nx = ac.x + Math.cos(angle) * 0.6;
        ny = ac.y + Math.sin(angle) * 0.6;
      }

      if (Math.abs(dx) > 0.15 && ac.spriteEl) {
        ac.spriteEl.style.transform = dx < 0 ? 'scaleX(-1)' : 'scaleX(1)';
      }

      ac.x = Math.min(94, Math.max(6, nx));
      ac.y = Math.min(92, Math.max(29, ny));
      ac.el.style.left = ac.x + '%';
      ac.el.style.top = ac.y + '%';
      ac.el.style.zIndex = String(Math.round(ac.y * 10));
    });
  }, 50);

  syncToolkitPlaza(w.id);
  rt.syncTimer = setInterval(() => {
    if (document.visibilityState === 'visible') syncToolkitPlaza(w.id);
  }, 25000);
}

async function syncToolkitPlaza(id) {
  const rt = tkPlazaRuntime[id];
  const stage = document.getElementById('tk_plaza_vp_' + id);
  if (!rt || !stage) return;

  const todayStr = getTkKstDateString();
  try {
    const res = await fetch(`${FIREBASE_BASE_URL}/attendance/${todayStr}.json`, { cache: 'no-store' });
    const attMap = (await res.json()) || {};
    const attendees = Object.values(attMap).filter(a => a && a.name);
    const attNames = new Set(attendees.map(a => a.name));

    const statEl = document.getElementById('tk_plaza_stat_' + id);
    const missEl = document.getElementById('tk_plaza_missing_' + id);
    const missing = tkStudents.filter(s => !attNames.has(s.name)).map(s => s.name);

    if (statEl) statEl.innerHTML = `출석: <b style="color:#059669;">${attendees.length}</b> / ${tkStudents.length}명 (${todayStr}) · 클릭 시 한마디 삭제`;
    if (missEl) missEl.innerText = missing.length > 0 ? `미출석(${missing.length}명): ${missing.join(', ')}` : '전원 출석 완료!';

    // 빠진 출석자 제거
    Object.keys(rt.actors).forEach(name => {
      if (!attNames.has(name)) {
        rt.actors[name].el.remove();
        delete rt.actors[name];
      }
    });

    // 신규 출석자 추가 및 한마디 업데이트
    attendees.forEach((a, idx) => {
      if (rt.actors[a.name]) {
        rt.actors[a.name].msg = a.msg || '';
        rt.actors[a.name].bubbleEl.innerText = a.msg || '';
        if (!a.msg) rt.actors[a.name].bubbleEl.classList.remove('show');
        return;
      }

      const start = pickTkPlazaTarget();
      const skinObj = tkSkins.find(x => x && String(x.skin_id) === String(a.skin || 'HD001'));
      const skinUrl = (skinObj && skinObj.skin_url) ? skinObj.skin_url : 'https://drive.google.com/thumbnail?id=1uoFPxFfpUaxE3eZCbrVU8oEvQLyQTg9b&sz=w200';

      const el = document.createElement('div');
      el.className = 'tk-plaza-actor';
      el.style.left = start.x + '%';
      el.style.top = start.y + '%';
      el.style.zIndex = String(Math.round(start.y * 10));
      el.title = '클릭 시 오늘의 한마디 삭제';
      el.onclick = () => clearToolkitPlazaMsg(id, a.name);

      el.innerHTML = `
        <div class="tk-plaza-bubble">${escapeTkHtml(a.msg || '')}</div>
        <div class="tk-plaza-sprite"><img src="${escapeTkHtml(skinUrl)}"></div>
        <div class="tk-plaza-name">${escapeTkHtml(a.name)}</div>
      `;
      stage.appendChild(el);

      rt.actors[a.name] = {
        el: el,
        spriteEl: el.querySelector('.tk-plaza-sprite'),
        bubbleEl: el.querySelector('.tk-plaza-bubble'),
        msg: a.msg || '',
        x: start.x,
        y: start.y,
        tx: start.x,
        ty: start.y,
        idleUntil: Date.now() + Math.random() * 2000,
        bubbleNextAt: Date.now() + 800 + (idx % 5) * 1200 + Math.random() * 3000,
        bubbleHideAt: 0
      };
    });
  } catch (e) {
    console.error('툴킷 광장 동기화 실패:', e);
  }
}

async function clearToolkitPlazaMsg(widgetId, studentName) {
  const todayStr = getTkKstDateString();
  const sName = encodeURIComponent(String(studentName).trim());
  try {
    await Promise.all([
      fetch(`${FIREBASE_BASE_URL}/attendance/${todayStr}/${sName}/msg.json`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify('')
      }),
      fetch(`${FIREBASE_BASE_URL}/students/${sName}/checkin_msg.json`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify('')
      })
    ]);
    syncToolkitPlaza(widgetId);
  } catch (e) {
    console.error('한마디 삭제 실패:', e);
  }
}