// 💡 [안전 방어] js_core.js 캐시 지연 또는 미로드 시에도 에러 없이 작동하도록 전역 선언
if (typeof isItemPhaseUnlocked === 'undefined') {
    window.isItemPhaseUnlocked = function(item, allowTeacherBypass = true) {
        if (allowTeacherBypass && typeof isTeacherMode !== 'undefined' && isTeacherMode) return true;
        if (!item) return false;
        const currentPhase = (typeof sysConfig !== 'undefined' && Number(sysConfig.season_phase)) || 1;
        return (Number(item.phase) || 1) <= currentPhase;
    };
}

// 💡 [신규] 전투 난이도별 배경 이미지 자동 적용 헬퍼 함수
function setBattleBackground(difficulty, isWorldBoss = false) {
    const stageEl = document.querySelector('.battle-stage');
    if (!stageEl) return;
    
    let bgUrl = '';
    // 💡 [추가] 도전의 탑 상태일 때는 난이도 무관하게 무조건 탑 배경 고정
    if (typeof battleState !== 'undefined' && battleState.isTower) {
        bgUrl = 'images/battlebacks/tower.png';    // 🗼 도전의 탑 전용 배경
    } else if (isWorldBoss || difficulty >= 6) {
        bgUrl = 'images/battlebacks/boss.png';     // 6~7성 & 월드보스 (마왕성/용암)
    } else if (difficulty >= 3) {
        bgUrl = 'images/battlebacks/cave.png';     // 3~5성 & 파티던전 (동굴/유적)
    } else {
        bgUrl = 'images/battlebacks/forest.png';   // 1~2성 (숲/들판)
    }
    
    // 캐릭터와 이펙트가 더 돋보이도록 어두운 틴트 필터를 배경 위에 덧씌움
    stageEl.style.backgroundImage = 'linear-gradient(rgba(15, 23, 42, 0.4), rgba(9, 13, 22, 0.7)), url("' + bgUrl + '")';
}

// 대시보드 위로 사냥터 선택 창을 띄웁니다.
function openStageSelection() {
    // 💡 1. 주간 횟수 소진 여부 체크
    const maxWeekly = Number(sysConfig.max_weekly_battles) || 2;
    const currentWeekly = currentStudent.weekly_battles !== undefined ? Number(currentStudent.weekly_battles) : maxWeekly;

    if (currentWeekly <= 0) {
        showUiAlert('🚫 입장 불가', '이번 주 모험 횟수를 모두 소진했습니다.<br><span style="font-size:0.8em; color:var(--TextSub);">(매주 월요일 자정 초기화)</span>', '');
        return;
    }

    // 💡 2. penalty_end_time 직관적 비교 기반 패널티 시간 정밀 점검
    if (currentStudent.penalty_end_time) {
        const penaltyEndTime = Number(currentStudent.penalty_end_time);
        const now = new Date().getTime();
        if (now < penaltyEndTime) {
            const remainMs = penaltyEndTime - now;
            const remainH = Math.floor(remainMs / (1000 * 60 * 60));
            const remainM = Math.floor((remainMs % (1000 * 60 * 60)) / (1000 * 60));

            const isFleePenalty = remainMs <= (2 * 60 * 60 * 1000);
            const penaltyTitle = isFleePenalty ? '🏃 후퇴 후 재정비 중' : '🩹 중상 (회복 중)';
            showUiAlert(penaltyTitle, '부상 또는 패널티로 인해 회복 중입니다.<br><br><span style="color:var(--TextPoint); font-weight:bold; font-size:1.2em;">남은 시간: ' + remainH + '시간 ' + remainM + '분</span>', '');
            return;
        }
    }

    // 💡 3. 이상 없으면 사냥터 출력
    const subModal = document.getElementById('subModal');
    const subBody = document.getElementById('subModalBody');

    subModal.querySelector('.modal-content').style.background = '#0F172A';
    subModal.querySelector('.modal-content').style.borderColor = '#1E293B';

    // 💡 사냥터 모달 창 자체를 다크 테마로 강제 변환
    subModal.querySelector('.modal-content').style.background = '#0F172A';
    subModal.querySelector('.modal-content').style.borderColor = '#1E293B';

    let html =
        '<h2 style="color:var(--Red); margin-bottom: 5px;">⚔️ 사냥터 선택</h2>' +
        '<p style="color:#CBD5E1; font-size:0.9em;">자신의 능력치에 맞는 몬스터를 선택해 도전하세요!</p>' +
        '<div class="stage-container">';

    monsterList.forEach(m => {
        // 💡 [신규] 분기(phase) 체크: 현재 분기 이하의 몬스터만 사냥터에 출현
        if (!isItemPhaseUnlocked(m)) return;
        const starString = '★'.repeat(Number(m.difficulty) || 1);
        const imgSrc = m.icon_url ? m.icon_url : 'https://via.placeholder.com/80/444444/FFFFFF?text=No+Img';

        html +=
            '<div class="monster-card">' +
            '  <div class="stars" style="color:var(--Yellow);">' + starString + '</div>' +
            '  <img src="' + imgSrc + '" alt="' + m.name + '" style="width:80px; height:80px; object-fit:contain; margin-bottom:10px;">' +
            '  <h4 style="margin: 5px 0; color: white;">' + m.name + '</h4>' +
            '  <div style="font-size: 0.85em; color: #ccc; margin-bottom: 10px;">' +
            '    ❤️ ' + m.hp + ' | ⚔️ ' + m.atk +
            '  </div>' +
            '  <button class="small-btn" style="width: 100%; background: var(--BtnBattle); color: white; border: none; padding: 8px; border-radius: 5px; cursor: pointer;" onclick="enterBattle(\'' + m.monster_id + '\')">도전하기</button>' +
            '</div>';
    });

    html +=
        '</div>' +
        '<button style="margin-top:20px; width:100%; padding:12px; border-radius:10px; border:none; background:#444; color:white; font-size:1.1em; cursor:pointer;" onclick="closeSubModal()">닫기</button>';

    subBody.innerHTML = html;
    subModal.style.display = 'flex';
}

function getJobCombatStats(stats, blessing) {
    let baseHp = stats.hp;
    let baseAtk = stats.atk;
    let baseDef = stats.def;
    let baseLuk = stats.luk;
    const jobKey = String(blessing || '').trim();

    // 기존 일반 사냥·탑의 직업 배율과 버림 계산을 유지합니다.
    if (jobKey === 'WARRIOR' || jobKey === 'Green' || jobKey === '초록색') baseHp = Math.floor(baseHp * 1.1);
    else if (jobKey === 'ARCHER' || jobKey === 'Red' || jobKey === '빨간색') baseAtk = Math.floor(baseAtk * 1.1);
    else if (jobKey === 'MAGE' || jobKey === 'Blue' || jobKey === '파란색') baseDef = Math.floor(baseDef * 1.1);
    else if (jobKey === 'ROGUE' || jobKey === 'Yellow' || jobKey === '노란색') baseLuk = Math.floor(baseLuk * 1.1);

    else if (jobKey === 'KNIGHT') { baseHp = Math.floor(baseHp * 1.2); baseDef = Math.floor(baseDef * 1.15); }
    else if (jobKey === 'BERSERKER') { baseHp = Math.floor(baseHp * 1.25); baseAtk = Math.floor(baseAtk * 1.1); }
    else if (jobKey === 'ARCHMAGE') { baseDef = Math.floor(baseDef * 1.15); baseAtk = Math.floor(baseAtk * 1.2); }
    else if (jobKey === 'CLERIC') { baseDef = Math.floor(baseDef * 1.2); baseHp = Math.floor(baseHp * 1.15); }
    else if (jobKey === 'SNIPER') { baseAtk = Math.floor(baseAtk * 1.25); baseLuk = Math.floor(baseLuk * 1.1); }
    else if (jobKey === 'RANGER') { baseAtk = Math.floor(baseAtk * 1.15); baseHp = Math.floor(baseHp * 1.1); }
    else if (jobKey === 'ASSASSIN') { baseLuk = Math.floor(baseLuk * 1.25); baseAtk = Math.floor(baseAtk * 1.15); }
    else if (jobKey === 'SHADOW') { baseLuk = Math.floor(baseLuk * 1.15); }

    return { hp: baseHp, atk: baseAtk, def: baseDef, luk: baseLuk };
}

function applyJobCombatPassives(student, combatant) {
    const jobKey = String(student.blessing || '').trim();

    combatant.jobRegen = jobKey === 'CLERIC' ? 0.05 : 0;

    if (jobKey === 'RANGER') {
        combatant.relicEffects.dodge += 10;
    }

    combatant.purpleDodgeActive =
        ['Purple', '보라색', 'SHADOW'].includes(jobKey);
}

function healJobPassive(combatant, isParty = false) {
    const hpKey = isParty ? 'currentHp' : 'playerCurrentHp';
    const maxKey = isParty ? 'maxHp' : 'playerMaxHp';

    if (
        !combatant.jobRegen ||
        combatant[hpKey] <= 0 ||
        combatant[hpKey] >= combatant[maxKey] ||
        (isParty && combatant.isDead)
    ) {
        return 0;
    }

    const heal = Math.floor(
        combatant[maxKey] * combatant.jobRegen * getSuddenDeathMults().heal
    );

    const before = combatant[hpKey];
    combatant[hpKey] = Math.min(combatant[maxKey], before + heal);
    const restored = combatant[hpKey] - before;

    if (restored > 0) {
        const name = isParty ? combatant.name : currentStudent.name;
        logBattle('✨ [직업: 클레릭] ' + name + ' 체력 ' + restored + ' 회복!');
    }

    return restored;
}

// --- 전투 화면으로 진입 ---
let isEnteringSingleBattle = false;

async function enterBattle(monsterId, isBoss = false) {
    // 입장 저장이 끝나기 전 중복 클릭 차단
    if (isEnteringSingleBattle) return;
    isEnteringSingleBattle = true;

    // 입장 차감과 환급에서 같은 전투 번호를 사용합니다.
    const entrySessionId =
        'BAT_' + Date.now() + '_' + Math.random().toString(36).slice(2);

    try {
    // 💡 일반 몬스터인지 보스인지에 따라 데이터를 가져옵니다.
    const targetMonster = isBoss ? bossList.find(b => String(b.boss_id).trim() === String(monsterId).trim()) : monsterList.find(m => String(m.monster_id).trim() === String(monsterId).trim());
    if (!targetMonster) return alert("대상의 정보를 찾을 수 없습니다.");

    // 🛡️ 일반 사냥 입장 횟수만 핀포인트(단독) 차감 (다른 학생/다른 횟수 간섭 100% 차단)
    if (!isBoss) {
        const maxW = Number(sysConfig.max_weekly_battles) || 2;
        const curW = (currentStudent.weekly_battles !== undefined && currentStudent.weekly_battles !== "")
            ? Number(currentStudent.weekly_battles)
            : maxW;

        if (curW <= 0) {
            showUiAlert('🚫 입장 불가', '이번 주 모험 횟수를 모두 소진했습니다.<br><span style="font-size:0.8em; color:var(--TextSub);">(매주 월요일 자정 초기화)</span>', '');
            return;
        }

        showGlobalLoading("⚔️ 사냥터 입장 처리 중...");
        try {
            const tx = await runStudentAtomicTransaction(currentStudent.name, student => {
                const maxWeekly = Number(sysConfig.max_weekly_battles) || 2;
                const serverW = (student.weekly_battles !== undefined && student.weekly_battles !== "")
                    ? Number(student.weekly_battles)
                    : maxWeekly;

                if (serverW <= 0) {
                    return { abort: true, code: 'NO_BATTLES' };
                }

                student.weekly_battles = serverW - 1;

                // 횟수를 실제로 차감한 전투만 환급할 수 있도록 기록합니다.
                student.battle_entries = student.battle_entries || {};
                student.battle_entries[entrySessionId] = {
                    state: 'entered',
                    week: getKSTMondayKey()
                };

                return {};
            });

            hideGlobalLoading();

            if (!tx.committed) {
                showUiAlert('🚫 입장 불가', '이번 주 모험 횟수를 모두 소진했습니다.<br><span style="font-size:0.8em; color:var(--TextSub);">(매주 월요일 자정 초기화)</span>', 'renderDashboard()');
                return;
            }
        } catch (err) {
            hideGlobalLoading();
            await syncFreshCurrentStudent(true);
            showUiAlert("❌ 입장 오류", "사냥터 입장 처리에 실패했습니다: " + err.message, "renderDashboard()");
            return;
        }
    }

    // 이전 레이드·월드보스 상태가 일반 사냥에 남지 않도록 초기화
    battleState.isTower = false;
    battleState.isRaid = false;
    battleState.isWorldBoss = false;
    // 입장 차감 때 저장한 전투 번호를 그대로 사용합니다.
    battleState.sessionId = entrySessionId;
    closeSubModal();
    document.getElementById('singlePlayerContainer').style.display = 'block';
    document.getElementById('partyPlayerContainer').style.display = 'none';
    document.getElementById('bottomSingleAllies').style.display = 'grid';
    document.getElementById('bottomPartyStatus').style.display = 'none';
    document.getElementById('raidStageInfo').style.display = 'none';

    const pStats = getPlayerTotalStats();

    // 💡 [신규] 보스전 기믹 설정 및 서든데스 플래그 초기화
    battleState.isBoss = isBoss;
    battleState.gimmick_type = isBoss ? String(targetMonster.gimmick_type || '없음').trim().toLowerCase() : '없음';
    battleState.gimmick_value = isBoss ? Number(targetMonster.gimmick_value) || 0 : 0;
    battleState.turnCount = 1;
    battleState.sd1Logged = false;
    battleState.sd2Logged = false;

    battleState.isFleeing = false;
    battleState.monster = targetMonster;
    battleState.monsterMaxHp = Number(targetMonster.hp);
    battleState.monsterCurrentHp = battleState.monsterMaxHp;

    // 💡 1. 직업별 특화 패시브 및 가호 보너스 연산
    const jobKey = String(currentStudent.blessing).trim();
    const { hp: baseHp, atk: baseAtk, def: baseDef, luk: baseLuk } =
        getJobCombatStats(pStats, jobKey);

    // 💡 2. 최종 체력 계산 및 세션 데이터 주입 (중복 대입 없이 한 번만 처리됩니다)
    const hpPerPoint = Number(sysConfig.hp_per_point) || 10;
    battleState.playerMaxHp = baseHp * hpPerPoint;
    battleState.playerCurrentHp = battleState.playerMaxHp;

    battleState.playerAtk = baseAtk;
    battleState.playerDef = baseDef;
    battleState.playerLuk = baseLuk;

    // 보라색 가호 또는 섀도우(2차 직업): 첫 타격 1회 무효화 장막 활성화 플래그
    battleState.purpleDodgeActive = (jobKey === 'Purple' || jobKey === '보라색' || jobKey === 'SHADOW');

    // 💡 3. 유물 특수 효과를 추출하여 전투 상태에 미리 저장해둡니다.
    battleState.relicEffects = { dodge: 0, critRate: 0, critDmg: 0, regen: 0, skillProb: 0, goldMult: 0 };
    [currentStudent.relic_1, currentStudent.relic_2].forEach(rid => {
        if (rid && rid !== 'null' && rid !== 'false') {
            const r = relicsData.find(x => String(x.relic_id) === String(rid));
            if (r) {
                const t = String(r.effect_type).toLowerCase();
                const v = Number(r.value) || 0;
                if (t === 'dodge_up') battleState.relicEffects.dodge += v * 100;
                if (t === 'crit_up') battleState.relicEffects.critRate += v * 100;
                if (t === 'crit_dmg') battleState.relicEffects.critDmg += v;
                if (t === 'hp_regen') battleState.relicEffects.regen += v;
                if (t === 'skill_prob') battleState.relicEffects.skillProb += v * 100;
                if (t === 'gold_up') battleState.relicEffects.goldMult += v;
            }
        }
    });

    // 학생별 동료 옵션을 이번 전투에 한 번만 합산합니다.
    applyMercenaryCombatPassives(currentStudent, battleState);
    applyJobCombatPassives(currentStudent, battleState);
    // --------------------------------------------------------

    battleState.playerEffects = [];
    battleState.monsterEffects = [];

    // 💡 몬스터 스킬 로드 (다양한 열 이름 예외 처리 및 디버그 로그)
    battleState.monsterSkill = null;
    battleState.monsterCd = 1;
    // 시트의 열 이름이 skill_list, skill_id, skill 중 하나일 경우 대응
    const mSkillId = targetMonster.skill_list || targetMonster.skill_id || targetMonster.skill;

    console.log("불러온 몬스터 스킬 ID:", mSkillId);

    if (mSkillId) {
        const msData = monsterSkillsData.find(x => String(x.skill_id) === String(mSkillId).trim());
        if (msData) {
            battleState.monsterSkill = msData;
        } else {
            console.log("❌ monsterSkillsData에서 ID가 '" + mSkillId + "'인 스킬을 찾지 못했습니다.");
        }
    }
    document.getElementById('battleTitle').innerText = '⚠️ 야생의 [' + targetMonster.name + '] 등장!';

    const pNameEl = document.getElementById('battlePlayerName');
    pNameEl.innerHTML = getTitleHtml(currentStudent);
    pNameEl.style.color = `var(--${getJobColor(currentStudent.blessing)})`;
    pNameEl.style.textShadow = '-1px -1px 0 #000, 1px -1px 0 #000, -1px 1px 0 #000, 1px 1px 0 #000';

    document.getElementById('battleMonsterName').innerText = targetMonster.name;

    // 💡 [신규] 전투 배경 자동 설정
    setBattleBackground(Number(targetMonster.difficulty) || 1, isBoss);

    // 💡 1. 플레이어 스킨 동적 적용 (현재 장착 중인 스킨 불러오기)
    const currentSkinId = currentStudent.equipped_skin || 'HD001';
    const skinObj = skinsData.find(x => String(x.skin_id) === String(currentSkinId));
    const pImgSrc = (skinObj && skinObj.skin_url) ? skinObj.skin_url : 'https://drive.google.com/thumbnail?id=1uoFPxFfpUaxE3eZCbrVU8oEvQLyQTg9b&sz=w200';
    document.getElementById('battlePlayerImg').src = pImgSrc;

    // 현재 장착한 오라를 반영하고, 해제했다면 이전 오라를 숨깁니다.
    updateBattleAura();

    // 💡 동료 1, 2 미니 아바타 렌더링
    const m1Box = document.getElementById('merc1BattleBox');
    const m1Img = document.getElementById('merc1BattleImg');
    if (m1Box && m1Img) {
        const m1Obj = mercenariesData.find(m => String(m.merc_id) === String(currentStudent.party_m1));
        if (m1Obj && m1Obj.icon_url) {
            m1Img.src = m1Obj.icon_url;
            m1Box.style.display = 'flex';
        } else {
            m1Box.style.display = 'none';
        }
    }

    const m2Box = document.getElementById('merc2BattleBox');
    const m2Img = document.getElementById('merc2BattleImg');
    if (m2Box && m2Img) {
        const m2Obj = mercenariesData.find(m => String(m.merc_id) === String(currentStudent.party_m2));
        if (m2Obj && m2Obj.icon_url) {
            m2Img.src = m2Obj.icon_url;
            m2Box.style.display = 'flex';
        } else {
            m2Box.style.display = 'none';
        }
    }

    // 💡 2. 몬스터 이미지 렌더링 및 사이즈 지정 (공중부양 해결)
    const imgSrc = targetMonster.icon_url ? targetMonster.icon_url : 'https://via.placeholder.com/120/444444/FFFFFF?text=Monster';
    const mImg = document.getElementById('battleMonsterImg');
    mImg.src = imgSrc;

    const sizeMap = { 1: 120, 2: 180, 3: 240, 4: 300 };
    const mSize = Number(targetMonster.size) || 2;
    const finalSize = sizeMap[mSize] || 120;

    // 부모 div를 억지로 건드리지 않고, 화면에 보이는 최종 크기만 CSS로 지정합니다.
    mImg.style.width = finalSize + 'px';
    mImg.style.height = finalSize + 'px';

    // 몬스터 픽셀화 (수치를 64, 128, 192 등으로 조절하여 도트 블록의 크기를 결정합니다)
    mImg.width = 64;
    mImg.height = 64;
    mImg.classList.add('pixelated-monster');

    document.getElementById('battleLog').innerHTML = '';

    setupPlayerSkills();
    renderMonsterSkillsUI(); // 💡 이 줄을 새로 추가합니다! (몬스터 스킬 아이콘 렌더링)
    updateHpBars();

    logBattle('[' + targetMonster.name + ']과(와) 마주쳤습니다!');
    logBattle('(내 스펙 - 최대 체력: ' + battleState.playerMaxHp + ', 공격력: ' + battleState.playerAtk + ', 방어력: ' + battleState.playerDef + ', 행운: ' + battleState.playerLuk + ')');

    document.getElementById('battleModal').style.display = 'flex';

    battleState.isAutoRunning = true;
    playEncounterAnim(1200, targetMonster.name);
    battleState.turnTimer = setTimeout(playerTurnAuto, 1250);
    } finally {
        // 정상 입장·입장 불가·저장 오류 모두 재시도 가능하도록 해제
        isEnteringSingleBattle = false;
    }
}

// 체력바와 지연 흰색 잔상 바를 함께 갱신하는 헬퍼 (감소 시 0.45초 지연, 회복/초기화 시 즉시 반영)
function setHpBarWidth(barEl, trailEl, pct) {
    const clamped = Math.max(0, Math.min(100, pct));
    if (trailEl) {
        const prev = parseFloat(trailEl.style.width);
        const cur = Number.isFinite(prev) ? prev : 100;
        trailEl.style.transitionDelay = clamped < cur ? '0.45s' : '0s';
        trailEl.style.width = clamped + '%';
    }
    if (barEl) {
        barEl.style.width = clamped + '%';
    }
}

// --- 2. 체력바 UI 갱신 ---
function updateHpBars() {
    const pPercent = Math.max(0, (battleState.playerCurrentHp / battleState.playerMaxHp) * 100);
    const mPercent = Math.max(0, (battleState.monsterCurrentHp / battleState.monsterMaxHp) * 100);

    setHpBarWidth(
        document.getElementById('playerHpBar'),
        document.getElementById('playerHpTrail'),
        pPercent
    );
    document.getElementById('playerHpText').innerText = 'HP: ' + battleState.playerCurrentHp + ' / ' + battleState.playerMaxHp;

    setHpBarWidth(
        document.getElementById('monsterHpBar'),
        document.getElementById('monsterHpTrail'),
        mPercent
    );
    document.getElementById('monsterHpText').innerText = 'HP: ' + battleState.monsterCurrentHp + ' / ' + battleState.monsterMaxHp;

    // 💡 체력이 바뀔 때마다 상태이상 뱃지도 같이 다시 그려줍니다!
    renderStatusEffectsUI();
}

// 💡 [신규] 화면 중앙 상단에 스킬/기믹 배너를 팝업하는 함수
function showSkillBanner(text, color = 'var(--Highlight)') {
    const banner = document.getElementById('battleSkillBanner');
    if (!banner) return;
    banner.innerHTML = text;
    banner.style.color = color;
    banner.style.borderColor = color;
    banner.style.display = 'block';
    banner.classList.remove('anim-banner-pop');
    void banner.offsetWidth; // 리플로우 강제 트리거
    banner.classList.add('anim-banner-pop');
    setTimeout(() => {
        if (banner) banner.style.display = 'none';
    }, 1200);
}

// 💡 [신규] 배경 패닝 + 아군 걷기 + 몬스터 조우 연출 재생 함수
function playEncounterAnim(duration = 1200, monsterName = '') {
    const stage = document.querySelector('.battle-stage');
    const allies = document.querySelector('.stage-allies');
    const enemies = document.querySelector('.stage-enemies');
    if (!stage || !allies || !enemies) return;

    clearTimeout(battleState.encounterBannerTimer);
    clearTimeout(battleState.encounterCleanTimer);

    const durSec = (duration / 1000) + 's';
    stage.style.setProperty('--enc-dur', durSec);
    allies.style.setProperty('--enc-dur', durSec);
    enemies.style.setProperty('--enc-dur', durSec);

    stage.classList.remove('anim-stage-pan');
    allies.classList.remove('anim-encounter-allies');
    enemies.classList.remove('anim-encounter-enemy');

    void stage.offsetWidth; // 리플로우 강제 트리거

    stage.classList.add('anim-stage-pan');
    allies.classList.add('anim-encounter-allies');
    enemies.classList.add('anim-encounter-enemy');

    if (monsterName) {
        battleState.encounterBannerTimer = setTimeout(() => {
            if (battleState.isAutoRunning && !battleState.isFleeing) {
                showSkillBanner('⚠️ ' + monsterName + ' 조우!', '#FBBF24');
            }
        }, Math.floor(duration * 0.55));
    }

    battleState.encounterCleanTimer = setTimeout(() => {
        stage.classList.remove('anim-stage-pan');
        allies.classList.remove('anim-encounter-allies');
        enemies.classList.remove('anim-encounter-enemy');
    }, duration + 50);
}

// --- 3. 전투 로그 출력 ---
function logBattle(message) {
    const logBox = document.getElementById('battleLog');
    if (!logBox) return;
    logBox.innerHTML += '<div style="margin-bottom: 3px;">> ' + message + '</div>';
    logBox.scrollTop = logBox.scrollHeight;
}

// 입장 기록 확인, 횟수 환급, 패널티 저장을 함께 처리합니다.
async function saveSingleBattleExit(kind, nowTime) {
    const sessionId = battleState.sessionId;
    const isBoss = battleState.isBoss;

    if (!sessionId) {
        throw new Error('전투 세션을 찾을 수 없습니다.');
    }

    return runStudentAtomicTransaction(currentStudent.name, student => {
        const entries = student.battle_entries || {};
        const entry = entries[sessionId];

        // 이미 환급한 전투라면 횟수와 패널티를 다시 변경하지 않습니다.
        if (entry && entry.state === 'refunded') {
            return {};
        }

        // 일반 사냥은 실제 차감 기록이 있어야 환급합니다.
        if (!isBoss && (!entry || entry.state !== 'entered')) {
            throw new Error('사냥 입장 기록을 확인할 수 없습니다.');
        }

        // 기본 한도와 관계없이 차감했던 1회만 돌려줍니다.
        // 새 주 초기화 표식이 더 최신인 경우에만 이전 주 횟수를 더하지 않습니다.
        if (
            !isBoss &&
            !(
                student.weekly_reset_key &&
                String(student.weekly_reset_key) > String(entry.week)
            )
        ) {
            student.weekly_battles =
                (Number(student.weekly_battles) || 0) + 1;
        }

        student.last_defeat = nowTime;
        student.penalty_end_time =
            nowTime + (kind === 'flee' ? 2 : 8) * 60 * 60 * 1000;

        if (kind === 'flee') {
            student.flee_count =
                (Number(student.flee_count) || 0) + 1;
        }

        entries[sessionId] = {
            state: 'refunded',
            week: entry ? entry.week : getKSTMondayKey()
        };
        student.battle_entries = entries;

        return {};
    });
}

// --- 4. 도망치기 ---
async function fleeBattle() {
    battleState.isAutoRunning = false;
    battleState.isFleeing = true;
    clearTimeout(battleState.turnTimer);
    if (typeof window.stopAllPixelFx === 'function') window.stopAllPixelFx();
    if (typeof stopAllMeleeSteps === 'function') stopAllMeleeSteps();

    if (battleState.isTower) {
        document.getElementById('battleModal').style.display = 'none';
        endTowerAndReward(false);
        return;
    }

    // 💡 [신규] 월드 보스전 도망 시 일반 사냥 패널티 없이 안전하게 월드보스 결과 정산으로 연결
    if (battleState.isWorldBoss) {
        finishWorldBossSession(false);
        return;
    }

    document.getElementById('battleModal').style.display = 'none';

    if (battleState.isRaid) {
        // 📝 [Firebase 파티 던전 후퇴 로그 전송] (입장 시 이미 차감되었으므로 로그만 기록)
        pushFirebaseLog('common', {
            time: new Date().toISOString(),
            name: currentStudent.name,
            category: "파티 던전",
            content: `${currentRaidDungeon ? currentRaidDungeon.dungeon_name : '던전'} (${raidParty.join(', ')}) -> 중도 후퇴`
        });

        showUiAlert("🏃 레이드 포기", "파티 레이드에서 후퇴했습니다.<br><span style='color:var(--TextPoint); font-size:0.9em;'>(소모된 던전 탐험 기회는 복구되지 않습니다.)</span>", "renderDashboard()");
        return;
    }

    const pTime = new Date().getTime();

    showGlobalLoading("🏃 후퇴 정보 저장 중...");

    try {
        await saveSingleBattleExit('flee', pTime);

        hideGlobalLoading();

        pushFirebaseLog('common', {
            time: new Date().toISOString(),
            name: currentStudent.name,
            category: battleState.isBoss ? "보스 도전" : "일반 사냥",
            content: (battleState.monster ? battleState.monster.name : '몬스터') +
                (!battleState.isBoss ? " 전투 중 전략적 후퇴 🏃 (사냥 횟수 1회 복구, 2시간 패널티)" : " 보스전 도망침 🏃 (2시간 패널티)")
        });

        if (battleState.isBoss) {
            showUiAlert("🏃 보스전 이탈", "보스의 무시무시한 힘에 압도당해 도망쳤습니다!<br><br><span style='font-size:0.95em; color:var(--TextPoint);'>(재정비를 위해 <b style='color:var(--TextMain);'>2시간 동안</b> 모든 사냥 및 보스전 진입이 금지됩니다.)</span>", "renderDashboard()");
        } else {
            showUiAlert("🏃 전략적 후퇴", "전투에서 안전하게 도망쳐 <b>사냥 기회 1회가 보존되었습니다!</b><br><br><span style='font-size:0.95em; color:var(--TextPoint);'>(재정비를 위해 <b style='color:var(--TextMain);'>2시간 동안</b> 치료가 필요합니다.)</span>", "renderDashboard()");
        }
    } catch (err) {
        hideGlobalLoading();

        await syncFreshCurrentStudent(true);

        showUiConfirm(
            "❌ 저장 오류",
            "후퇴 정보를 저장하지 못했습니다.<br>다시 시도하시겠습니까?<br><span style='font-size:0.85em; color:#aaa;'>" + err.message + "</span>",
            "fleeBattle()"
        );
    }
}

// --- 버튼 잠금 컨트롤 (턴 꼬임 방지) ---
function toggleBattleButtons(isDisabled) {
    const actionDiv = document.getElementById('battleActionButtons');
    const buttons = actionDiv.querySelectorAll('button');
    buttons.forEach(btn => btn.disabled = isDisabled);
}

// --- 플레이어 최종 스탯 (시트 데이터 그대로 사용) ---
// 동료 패시브는 전투 시작 시 학생별로 고정합니다.
// HP/ATK/DEF/LUK 보너스는 기존 스탯 계산을 사용합니다.
function applyMercenaryCombatPassives(student, combatant) {
    const passive = {
        damageReduce: 0,
        defPen: 0,
        damageUp: 0,
        skillDamage: 0,
        healFlat: 0,
        healRate: 0
    };

    [student.party_m1, student.party_m2].forEach(id => {
        const merc = (mercenariesData || []).find(
            m => m && String(m.merc_id) === String(id)
        );
        if (!merc) return;

        const value = Number(merc.option_value);
        if (!Number.isFinite(value) || value <= 0) return;

        const type = String(merc.option_type || '').trim().toUpperCase();
        const calc = String(merc.option_calc_type || '').trim().toUpperCase();

        if (calc === 'PERCENT') {
            // 기존 치명타/회피 효과의 단위를 유지합니다.
            if (type === 'EVD_UP') combatant.relicEffects.dodge += value * 100;
            if (type === 'CRIT_UP') combatant.relicEffects.critRate += value * 100;
            if (type === 'CRIT_DMG_UP') combatant.relicEffects.critDmg += value;

            if (type === 'DAMAGE_REDUCE') passive.damageReduce += value;
            if (type === 'DEF_PEN') passive.defPen += value;
            if (type === 'DMG_UP') passive.damageUp += value;
            if (type === 'SKILL_DMG') passive.skillDamage += value;
            if (type === 'HEAL_UP') passive.healRate += value;
        } else if (calc === 'FLAT' && type === 'HEAL_UP') {
            passive.healFlat += value;
        }
    });

    // 100%를 넘어 피해나 방어력이 반전되는 것을 방지합니다.
    passive.damageReduce = Math.min(1, passive.damageReduce);
    passive.defPen = Math.min(1, passive.defPen);

    combatant.mercPassives = passive;
}

function getMercenaryEffectiveDefense(defense, passive) {
    return defense * (1 - (passive ? passive.defPen : 0));
}

function getMercenaryAttackMultiplier(passive, isSkill) {
    if (!passive) return 1;

    // 일반 피해 증가와 공격 스킬 피해 증가는 각각 곱합니다.
    return (1 + passive.damageUp) * (isSkill ? 1 + passive.skillDamage : 1);
}

function reduceMercenaryIncomingDamage(damage, passive) {
    if (!passive || !passive.damageReduce || damage <= 0) return damage;
    if (passive.damageReduce >= 1) return 0;

    // 100% 미만 감소에서는 양수 피해의 최소값 1을 유지합니다.
    return Math.max(1, Math.floor(damage * (1 - passive.damageReduce)));
}

function getMercenarySkillHealing(rawHealing, passive, healMultiplier = 1) {
    const flat = passive ? passive.healFlat : 0;
    const rate = passive ? passive.healRate : 0;

    // 고정 가산 -> 비율 증가 -> 서든데스 보정 순서입니다.
    return Math.max(
        0,
        Math.floor((rawHealing + flat) * (1 + rate) * healMultiplier)
    );
}

function getPlayerTotalStats() {
    const s = currentStudent;

    // 시트에 입력된 포인트(기본 5 등)를 그대로 가져옵니다.
    const baseHp = Number(s.hp_points) || 0;
    const baseAtk = Number(s.atk_points) || 0;
    const baseDef = Number(s.def_points) || 0;
    const baseLuk = Number(s.luk_points) || 0;

    const rW = (Number(sysConfig.rate_weapon) || 7) / 100;
    const rH = (Number(sysConfig.rate_head) || 5) / 100;
    const rB = (Number(sysConfig.rate_body) || 5) / 100;
    const rA = (Number(sysConfig.rate_acc) || 5) / 100;

    let equipBonus = {
        hp: baseHp * rH * (Number(s.head_lv) || 0),
        atk: baseAtk * rW * (Number(s.weapon_lv) || 0),
        def: baseDef * rB * (Number(s.body_lv) || 0),
        luk: baseLuk * rA * (Number(s.accessory_lv) || 0)
    };

    let relicBonus = { hp: 0, atk: 0, def: 0, luk: 0 };
    const applyRelic = (relicId) => {
        if (relicId && String(relicId).trim() !== '' && relicId !== 'null' && relicId !== 'false') {
            const r = relicsData.find(x => String(x.relic_id) === String(relicId));
            if (r) {
                const val = Number(r.value) || 0;
                // 💡 유물 스탯 계산 개편 (고정 증가만 여기서 처리)
                const t = String(r.effect_type).toLowerCase();
                if (t === 'hp_up') relicBonus.hp += val;
                if (t === 'atk_up') relicBonus.atk += val;
                if (t === 'def_up') relicBonus.def += val;
                if (t === 'luk_up') relicBonus.luk += val;
            }
        }
    };
    applyRelic(s.relic_1);
    applyRelic(s.relic_2);

    // 💡 동료(용병) 스탯 보너스 합산 (DEF_PEN 등 유사 키워드 충돌 방지)
    let mercBonus = { hp: 0, atk: 0, def: 0, luk: 0 };
    [s.party_m1, s.party_m2].forEach(mId => {
        if (mId && mId !== 'null' && mId !== 'false' && String(mId).trim() !== '') {
            const merc = mercenariesData.find(x => String(x.merc_id) === String(mId));
            if (merc) {
                const val = Number(merc.option_value) || 0;
                const isPct = String(merc.option_calc_type).toUpperCase() === 'PERCENT';
                const type = String(merc.option_type).toUpperCase();

                if (type === 'HP_UP' || type === 'HP') mercBonus.hp += isPct ? Math.floor((baseHp + equipBonus.hp) * val) : val;
                if (type === 'ATK_UP' || type === 'ATK') mercBonus.atk += isPct ? Math.floor((baseAtk + equipBonus.atk) * val) : val;
                if (type === 'DEF_UP' || type === 'DEF') mercBonus.def += isPct ? Math.floor((baseDef + equipBonus.def) * val) : val;
                if (type === 'LUK_UP' || type === 'LUK') mercBonus.luk += isPct ? Math.floor((baseLuk + equipBonus.luk) * val) : val;
            }
        }
    });

    // 💡 곱연산(mult) 유물 효과를 최종 스탯에 적용 (동료 보너스도 함께 합산)
    let totalHp = baseHp + equipBonus.hp + relicBonus.hp + mercBonus.hp;
    let totalAtk = baseAtk + equipBonus.atk + relicBonus.atk + mercBonus.atk;
    let totalDef = baseDef + equipBonus.def + relicBonus.def + mercBonus.def;

    const applyMult = (relicId) => {
        if (relicId && String(relicId).trim() !== '' && relicId !== 'null' && relicId !== 'false') {
            const r = relicsData.find(x => String(x.relic_id) === String(relicId));
            if (r) {
                const t = String(r.effect_type).toLowerCase();
                const val = Number(r.value) || 0;
                if (t === 'hp_mult') totalHp *= (1 + val);
                if (t === 'atk_mult') totalAtk *= (1 + val);
                if (t === 'def_mult') totalDef *= (1 + val);
            }
        }
    };
    applyMult(s.relic_1);
    applyMult(s.relic_2);

    // 기본 투자 스탯은 변경하지 않고, 장착 오라 보너스만 추가합니다.
    const auraBonus = getAuraStatBonus(s);

    return {
        hp: Math.floor(totalHp) + auraBonus.hp,
        atk: Math.floor(totalAtk) + auraBonus.atk,
        def: Math.floor(totalDef) + auraBonus.def,
        luk: Math.floor(
            baseLuk + equipBonus.luk + relicBonus.luk + mercBonus.luk
        ) + auraBonus.luk
    };
}

// --- 전투 시스템 전역 변수 (몬스터 스킬 상태 추가) ---
if (typeof battleState === 'undefined') {
    var battleState = {
        isTower: false,
        towerFloor: 0,
        towerBossCount: 0,
        towerMonsterIds: [],
        monster: null,
        playerMaxHp: 0,
        playerCurrentHp: 0,
        playerAtk: 0,
        playerDef: 0,
        playerLuk: 0,
        monsterMaxHp: 0,
        monsterCurrentHp: 0,
        skills: [],
        isAutoRunning: false,
        turnTimer: null,
        playerEffects: [],
        monsterEffects: [],
        monsterSkill: null,
        monsterCd: 1
    };
}

// --- 플레이어 및 원정대 동료 스킬 초기화 및 렌더링 ---
function setupPlayerSkills() {
    // 화면 배치만 변경: 직업 순서와 용병 크기를 적용합니다.
    const heroImage = document.getElementById('battlePlayerImg');
    const heroBox = heroImage && heroImage.closest('.aura-avatar');

    if (heroBox && heroBox.parentElement) {
        const formation = heroBox.parentElement;

        // 숫자가 작을수록 전방. 2차 직업은 원래 직업 계열로 배치합니다.
        const jobOrder = {
            WARRIOR: 0, KNIGHT: 0, BERSERKER: 0, GREEN: 0, '초록색': 0,
            ROGUE: 1, ASSASSIN: 1, SHADOW: 1, YELLOW: 1, '노란색': 1,
            MAGE: 2, ARCHMAGE: 2, CLERIC: 2, BLUE: 2, '파란색': 2,
            ARCHER: 3, SNIPER: 3, RANGER: 3, RED: 3, '빨간색': 3
        };

        const getOrder = job =>
            jobOrder[String(job || '').trim().toUpperCase()] ?? 4;

        const members = [{
            box: heroBox,
            image: heroImage,
            rank: getOrder(currentStudent.blessing),
            slot: 0
        }];

        [currentStudent.party_m1, currentStudent.party_m2].forEach((mercId, index) => {
            const slot = index + 1;
            const box = document.getElementById('merc' + slot + 'BattleBox');
            const image = document.getElementById('merc' + slot + 'BattleImg');
            if (!box || !image) return;

            const id = String(mercId || '').trim();
            const merc = id && mercenariesData.find(
                m => String(m.merc_id).trim() === id
            );

            // 미편성 또는 이미지가 없는 용병은 숨깁니다.
            if (!merc || !merc.icon_url) {
                box.style.display = 'none';
                return;
            }

            image.src = merc.icon_url;
            box.style.display = 'flex';
            box.style.justifyContent = 'flex-end';

            members.push({
                box,
                image,
                rank: getOrder(merc.job),
                slot
            });
        });

        // 같은 계열이면 플레이어 → 용병 1 → 용병 2 순으로 앞에 둡니다.
        members.sort((a, b) => a.rank - b.rank || a.slot - b.slot);

        // 인원이 줄거나 화면이 좁아져도 배치 칸이 함께 조정됩니다.
        formation.style.display = 'grid';
        formation.style.gridTemplateColumns =
            'repeat(' + members.length + ', minmax(0, 140px))';
        formation.style.justifyContent = 'center';
        formation.style.alignItems = 'end';
        formation.style.gap = '6px';
        formation.style.width = '100%';

        members.forEach((member, index) => {
            // 아군 진영의 오른쪽이 전방입니다.
            // 기존 ID를 유지하므로 스킬 모션과 이펙트 연결도 유지됩니다.
            member.box.style.order = String(members.length - 1 - index);
            member.box.style.setProperty('width', '100%', 'important');
            member.box.style.setProperty('height', 'auto', 'important');
            member.box.style.minWidth = '0';
            member.box.style.aspectRatio = '1';
            member.box.style.marginBottom = '0';

            // 플레이어는 100%, 용병은 배치 칸의 최대 80%로 표시합니다.
            const size = member.slot === 0 ? '100%' : '80%';
            member.image.style.setProperty('width', size, 'important');
            member.image.style.setProperty('height', size, 'important');
            member.image.style.objectFit = 'contain';

            if (member.slot !== 0) {
                // 현재 용병 원본 48×48 기준, 최대 2배까지만 확대합니다.
                const mercMaxSize = 48 * 2;
                member.image.style.setProperty('max-width', mercMaxSize + 'px', 'important');
                member.image.style.setProperty('max-height', mercMaxSize + 'px', 'important');
                member.image.style.imageRendering = 'pixelated';
            }
        });
    }

    battleState.skills = [];

    // 대표 스킬 + 동료 1 스킬 + 동료 2 스킬 목록 조합
    const skillSources = [
        { skillId: currentStudent.equipped_1, ownerType: 'hero', mercId: null },
        { skillId: currentStudent.party_s1, ownerType: 'm1', mercId: currentStudent.party_m1 },
        { skillId: currentStudent.party_s2, ownerType: 'm2', mercId: currentStudent.party_m2 }
    ];

    skillSources.forEach(src => {
        if (src.skillId && src.skillId !== 'null' && src.skillId !== 'false' && String(src.skillId).trim() !== '') {
            const skData = skillsData.find(x => String(x.skill_id) === String(src.skillId).trim());
            if (skData) {
                battleState.skills.push({
                    ...skData,
                    currentCd: 0,
                    ownerType: src.ownerType,
                    mercId: src.mercId
                });
            }
        }
    });

    // 하단 2·3번 칸에 원정대 동료 1·2 상태 카드 렌더링
    const mercSlots = [
        { elId: 'bottomMerc1Status', mercId: currentStudent.party_m1, skillContainerId: 'merc1BattleSkills', label: '동료 1' },
        { elId: 'bottomMerc2Status', mercId: currentStudent.party_m2, skillContainerId: 'merc2BattleSkills', label: '동료 2' }
    ];
    const optNameMap = {
        'HP_UP': '건강', 'ATK_UP': '공격', 'DEF_UP': '방어', 'LUK_UP': '행운',
        'CRIT_UP': '치명타', 'CRIT_DMG_UP': '치명피해', 'DAMAGE_REDUCE': '피해감소',
        'DEF_PEN': '방어관통', 'DMG_UP': '피해증가', 'SKILL_DMG': '스킬피해',
        'HEAL_UP': '회복량', 'EVD_UP': '회피'
    };

    mercSlots.forEach(slot => {
        const el = document.getElementById(slot.elId);
        if (!el) return;
        const mObj = slot.mercId && (mercenariesData || []).find(m => String(m.merc_id).trim() === String(slot.mercId).trim());
        if (!mObj) {
            el.innerHTML =
                '<div style="color:#64748B; font-size:0.8em; font-weight:bold;">[' + slot.label + ']</div>' +
                '<div style="color:#475569; font-size:0.8em; text-align:center; margin:auto 0;">미배치</div>' +
                '<div id="' + slot.skillContainerId + '" style="min-height:36px;"></div>';
            return;
        }
        const tier = String(mObj.tier || 'C').toUpperCase();
        const tierColor = tier === 'S' ? '#F59E0B' : (tier === 'A' ? '#A855F7' : (tier === 'B' ? '#3B82F6' : '#10B981'));
        const optType = String(mObj.option_type || '').toUpperCase();
        const optName = optNameMap[optType] || optType;
        const optVal = String(mObj.option_calc_type || '').toUpperCase() === 'PERCENT'
            ? Math.round((Number(mObj.option_value) || 0) * 100) + '%'
            : (mObj.option_value || 0);

        el.innerHTML =
            '<div style="display:flex; justify-content:space-between; align-items:center; gap:4px;">' +
            '  <div style="color:#F8FAFC; font-weight:bold; font-size:0.9em; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">' + mObj.name + '</div>' +
            '  <span style="color:' + tierColor + '; font-weight:bold; font-size:0.75em; white-space:nowrap;">[' + tier + '급]</span>' +
            '</div>' +
            '<div style="display:flex; justify-content:space-between; align-items:flex-end; gap:6px; margin-top:6px;">' +
            '  <div style="color:#94A3B8; font-size:0.75em; line-height:1.3;">' + (optName ? optName + ' +' + optVal : '원정대 지원') + '</div>' +
            '  <div id="' + slot.skillContainerId + '" style="display:flex; gap:4px; justify-content:flex-end; min-height:36px;"></div>' +
            '</div>';
    });

    renderBattleSkillsUI();
}

function renderBattleSkillsUI() {
    const buildSkillBadge = (sk) => {
        const isReady = sk.currentCd === 0;
        const iconSrc = sk.icon_url || 'https://via.placeholder.com/50/222222/FFFFFF?text=SK';
        const filterStyle = isReady ? '' : 'filter: grayscale(100%) opacity(0.6);';
        const skBlessing = sk.blessing && String(sk.blessing).trim() !== '' && String(sk.blessing).trim() !== 'None' ? String(sk.blessing).trim() : 'Highlight';
        const bColor = 'var(--' + skBlessing + ')';
        const isAdvSkill = String(sk.skill_id).startsWith('SK_ADV_');
        const boxRadius = isAdvSkill ? '50%' : '8px';
        const imgRadius = isAdvSkill ? '50%' : '6px';
        const borderStyle = isReady ? 'border: 2px solid ' + bColor + '; box-shadow: 0 0 ' + (isAdvSkill ? '12px ' : '8px ') + bColor + ';' : 'border: 2px solid #555;';
        const overlay = isReady ? '' : '<div style="position:absolute; top:50%; left:50%; transform:translate(-50%, -50%); font-size:1.3em; font-weight:bold; color:white; text-shadow: -2px -2px 0 #000, 2px -2px 0 #000, -2px 2px 0 #000, 2px 2px 0 #000;">' + sk.currentCd + '</div>';

        return '<div style="position:relative; width:36px; height:36px; border-radius:' + boxRadius + '; background:#111; ' + borderStyle + ' ' + filterStyle + ' transition: 0.3s; overflow:hidden;">' +
            '  <img src="' + iconSrc + '" style="width:100%; height:100%; object-fit:contain; border-radius:' + imgRadius + '; padding:2px;">' +
            '  ' + overlay +
            '</div>';
    };

    const slots = [
        { ownerType: 'hero', elId: 'playerBattleSkills' },
        { ownerType: 'm1', elId: 'merc1BattleSkills' },
        { ownerType: 'm2', elId: 'merc2BattleSkills' }
    ];

    slots.forEach(s => {
        const container = document.getElementById(s.elId);
        if (!container) return;
        container.innerHTML = battleState.skills
            .filter(sk => sk.ownerType === s.ownerType)
            .map(buildSkillBadge)
            .join('');
    });
}

// 💡 [신규] 서든데스 배율 계산 헬퍼 함수
function getSuddenDeathMults() {
    let sdDmg = 1.0;
    let sdHeal = 1.0;
    if (battleState.isRaid) {
        if (battleState.raidRound >= 10) { sdDmg = 1.5; sdHeal = 0.5; }
        else if (battleState.raidRound >= 5) { sdDmg = 1.2; sdHeal = 0.5; }
    } else {
        if (battleState.turnCount >= 20) { sdDmg = 1.5; sdHeal = 0.5; }
        else if (battleState.turnCount >= 10) { sdDmg = 1.2; sdHeal = 0.5; }
    }
    return { dmg: sdDmg, heal: sdHeal };
}

// 💡 1. 상태이상 영문-한글 번역 사전
const effectTranslator = {
    'poison': '중독', 'bleed': '출혈', 'burn': '화상',
    'stun': '기절', 'freeze': '빙결', 'bind': '구속', 'paralyze': '마비',
    'silence': '침묵', 'stealth': '은신', 'shield': '보호막', 'mana_charge': '마력집중',
    'execution': '처형', 'pierce': '방어관통',
    'atk_down': '공격감소', 'def_down': '방어감소', 'luck_down': '행운감소', 'spd_down': '속도감소',
    'heal': '회복', 'regen': '재생', 'all_stat_down': '저주',
    'super_stun': '강력한기절', 'double_hit': '더블히트', 'triple_hit': '3연격',
    'berserk': '광폭화', 'curse': '저주', 'regen_all': '재생', 'dodge': '회피증가',
    // 👇 몬스터 전용 특수 스킬 번역 (이게 있어야 보스 스킬이 작동함!)
    'ignore_def': '방어관통',
    'hp_rate_damage': '체력비례피해',
    'lifesteal': '흡혈',
    'poison_heal': '맹독흡혈',
    'def_down_bleed': '방깎출혈'
};

// 💡 2. 턴 시작 시 상태이상을 처리하는 중앙 통제 함수 (재생 효과 추가)
function processStatusEffects(isPlayer) {
    let effects = isPlayer ? battleState.playerEffects : battleState.monsterEffects;
    let targetName = isPlayer ? currentStudent.name : battleState.monster.name;
    let canAct = true;

    // 시스템 설정값 (시트의 %값 로드)
    let pRate = (Number(sysConfig.poison_dmg) || 5) / 100;
    let bRate = (Number(sysConfig.bleed_dmg) || 10) / 100;
    let fRate = (Number(sysConfig.burn_dmg) || 3) / 100;

    const sdMults = getSuddenDeathMults();

    for (let i = effects.length - 1; i >= 0; i--) {
        let type = String(effects[i].type);
        let tMax = isPlayer ? battleState.playerMaxHp : battleState.monsterMaxHp;
        let tCur = isPlayer ? battleState.playerCurrentHp : battleState.monsterCurrentHp;

        if (['중독', '출혈', '화상', '저주'].includes(type)) {
            let dmg = 1;
            if (type === '중독') dmg = Math.floor(tMax * pRate);
            if (type === '출혈') dmg = Math.floor(tCur * bRate);
            if (type === '화상') dmg = Math.floor(tMax * fRate);
            if (type === '저주') dmg = Math.floor(tMax * 0.05);

            if (dmg < 1) dmg = 1;
            if (isPlayer) {
                dmg = reduceMercenaryIncomingDamage(dmg, battleState.mercPassives);
            }
            if (isPlayer) battleState.playerCurrentHp = Math.max(0, battleState.playerCurrentHp - dmg);
            else battleState.monsterCurrentHp = Math.max(0, battleState.monsterCurrentHp - dmg);

            logBattle('<span style="color:#b366ff;">[' + type + ']</span> ' + targetName + '이(가) ' + dmg + '의 지속 피해를 입었습니다!');
            updateHpBars();
        }
        else if (['기절', '빙결', '구속', '마비'].includes(type)) {
            logBattle('💫 <span style="color:#aaa;">' + targetName + '은(는) [' + type + '] 상태라 행동할 수 없습니다!</span>');
            canAct = false;
        }
        else if (type === '재생') {
            let heal = Math.floor(tMax * 0.05 * sdMults.heal);
            if (isPlayer) battleState.playerCurrentHp = Math.min(battleState.playerMaxHp, battleState.playerCurrentHp + heal);
            else battleState.monsterCurrentHp = Math.min(battleState.monsterMaxHp, battleState.monsterCurrentHp + heal);
            logBattle('✨ <span style="color:#4dff88;">[재생]</span> ' + targetName + '이(가) 체력을 ' + heal + ' 회복했습니다!');
            updateHpBars();
        }
    }
    if (isPlayer && healJobPassive(battleState) > 0) {
        updateHpBars();
    }

    return canAct;
}

// 💡 스킬 모션 자동 판별 (빈칸/auto -> 폴더명 기반 자동 분류, 수동 값 우선)
function resolveSkillMotion(skillObj, isBuff) {
    if (isBuff) return 'cast';
    const raw = (skillObj && skillObj.effect_motion !== undefined)
        ? String(skillObj.effect_motion).trim().toLowerCase()
        : '';
    if (['melee', 'fly', 'cast'].includes(raw)) return raw;

    const ref = String((skillObj && skillObj.effect_url) || '').trim().toLowerCase();
    if (!ref.startsWith('fx:')) return 'cast';
    const fxPath = ref.slice(3).split('?')[0].replace(/^\/+/, '');
    if (fxPath.startsWith('melee/')) return 'melee';
    if (fxPath.startsWith('projectiles/')) return 'fly';
    return 'cast';
}

const activeMeleeAnims = new Set();

function stopAllMeleeSteps() {
    activeMeleeAnims.forEach(anim => {
        try { anim.cancel(); } catch (e) {}
    });
    activeMeleeAnims.clear();
}

// 💡 근접 스킬 시 시전자가 대상 바로 앞까지 이동해 머무른 뒤 복귀
function performMeleeStep(attackerId, targetId, holdMs) {
    const attacker = document.getElementById(attackerId);
    const target = document.getElementById(targetId);
    if (!attacker || !target) return;

    const aRect = attacker.getBoundingClientRect();
    const tRect = target.getBoundingClientRect();
    if (aRect.width <= 0 || tRect.width <= 0) {
        playAnim(attackerId, attackerId === 'battleMonsterImg' ? 'anim-attack-m' : 'anim-attack-p', 300);
        return;
    }

    const isToRight = tRect.left >= aRect.left;
    const rawGap = isToRight ? (tRect.left - aRect.right) : (aRect.left - tRect.right);
    const stopGap = Math.min(50, Math.max(18, rawGap * 0.25));
    const moveDist = Math.max(20, rawGap - stopGap);
    const dx = isToRight ? moveDist : -moveDist;

    const totalMs = Math.max(550, Number(holdMs || 700) + 320);
    const dashInRatio = Math.min(0.24, 160 / totalMs);
    const dashOutRatio = Math.max(0.76, 1 - (160 / totalMs));

    if (attacker._meleeAnim) {
        try { attacker._meleeAnim.cancel(); } catch (e) {}
    }

    const anim = attacker.animate(
        [
            { transform: 'translateX(0px)', offset: 0 },
            { transform: 'translateX(' + Math.round(dx) + 'px)', offset: dashInRatio },
            { transform: 'translateX(' + Math.round(dx) + 'px)', offset: dashOutRatio },
            { transform: 'translateX(0px)', offset: 1 }
        ],
        { duration: totalMs, easing: 'ease-in-out', fill: 'none' }
    );

    attacker._meleeAnim = anim;
    activeMeleeAnims.add(anim);
    anim.onfinish = () => {
        activeMeleeAnims.delete(anim);
        if (attacker._meleeAnim === anim) attacker._meleeAnim = null;
    };
    anim.oncancel = () => {
        activeMeleeAnims.delete(anim);
        if (attacker._meleeAnim === anim) attacker._meleeAnim = null;
    };
}

// 💡 신규 추가: 스킬 이펙트(GIF / pixelfx 하이브리드) 재생 헬퍼 함수
function playSkillEffect(targetId, gifUrl, duration, fxOpts = {}) {
    if (!gifUrl || String(gifUrl).trim() === '' || String(gifUrl) === 'undefined' || String(gifUrl) === 'null' || String(gifUrl) === 'false') return;

    let effImg = document.getElementById(targetId);
    // 하위 호환성 (일반 전투용)
    if (targetId === 'monster') effImg = document.getElementById('monsterEffectImg');
    if (targetId === 'player') effImg = document.getElementById('playerEffectImg');

    if (!effImg) return;

    const effectRef = String(gifUrl).trim();
    if (effectRef.toLowerCase().startsWith('fx:')) {
        effImg.style.display = 'none';
        effImg.src = '';
        if (typeof window.playPixelFx === 'function') {
            window.playPixelFx(effImg, effectRef, duration, fxOpts);
        }
        return;
    }

    // 이중 방어: 로딩 실패 시 즉시 투명화
    effImg.onerror = function () { this.style.display = 'none'; };
    effImg.style.display = 'none';
    effImg.src = '';

    // 구글 드라이브 링크 차단을 막기 위해 순수 주소만 꽂고 0.05초 뒤 출력하여 강제 재생
    setTimeout(() => {
        effImg.src = effectRef;
        effImg.style.display = 'block';
    }, 50);

    setTimeout(() => {
        effImg.style.display = 'none';
        effImg.src = '';
    }, duration + 50);
}

// --- 자동 전투 로직 (플레이어 턴: 돌진 애니메이션 추가) ---
function playerTurnAuto() {
    if (!battleState.isAutoRunning) return;

    if (!battleState.isRaid) {
        if (battleState.turnCount === 10 && !battleState.sd1Logged) {
            logBattle('⚠️ <b style="color:var(--Red);">[서든데스] 피로 누적! (회복량 50% 감소 / 모든 피해량 20% 증가)</b>');
            battleState.sd1Logged = true;
        } else if (battleState.turnCount === 20 && !battleState.sd2Logged) {
            logBattle('💀 <b style="color:var(--Red);">[죽음의 문턱] 한계 도달! (모든 피해량 50% 증가)</b>');
            battleState.sd2Logged = true;
        }
    }
    const sdMults = getSuddenDeathMults();

    // 💡 [기믹] 타임어택 확인
    if (battleState.isBoss && (battleState.gimmick_type === 'time_attack' || battleState.gimmick_type === '타임어택')) {
        if (battleState.turnCount >= battleState.gimmick_value) {
            logBattle('⏱️ <b style="color:var(--Red);">[타임 오버] 보스가 폭주하여 전멸기를 사용합니다!</b>');
            battleState.playerCurrentHp = 0;
            updateHpBars();
            playAnim('battlePlayerBox', 'anim-damage-p', 400);
        }
    }

    const canAct = processStatusEffects(true);

    if (battleState.playerCurrentHp <= 0) {
        logBattle('☠️ <b style="color:#ff4d4d;">치명적인 상태이상으로 쓰러졌습니다...</b>');
        battleState.isAutoRunning = false;
        setTimeout(function () {
            if (battleState.isTower) handleTowerPlayerDefeat();
            else showBattleResult(false);
        }, 1500);
        return;
    }

    if (!canAct) {
        battleState.skills.forEach(sk => { if (sk.currentCd > 0) sk.currentCd--; });
        renderBattleSkillsUI();
        decrementStatusEffects(true);
        battleState.turnTimer = setTimeout(monsterTurnAuto, 1000);
        return;
    }

    // 💡 실시간 스탯 연산 (행운 감소 및 디버프 적용)
    let pAtk = battleState.playerAtk;
    let pDef = battleState.playerDef;
    let pLuk = battleState.playerLuk;
    let mDef = Number(battleState.monster.def) || 0;

    battleState.playerEffects.forEach(eff => {
        if (eff.type === '광폭화') { pAtk *= 1.2; pDef *= 0.8; }
        if (eff.type === '마력집중') pAtk *= 2.0;
        if (eff.type === '보호막') pDef = Math.floor(pDef * 1.5); // 💡 [수정] 보호막 방어력 증가 추가
        if (['공격감소', '화상', '저주'].includes(eff.type)) pAtk *= 0.8;
        if (['방어감소', '방깎출혈', '저주'].includes(eff.type)) pDef *= 0.8;
        if (['행운감소', '저주'].includes(eff.type)) pLuk *= 0.8;
    });

    battleState.monsterEffects.forEach(eff => {
        if (['방어감소', '방깎출혈', '저주'].includes(eff.type)) mDef *= 0.8;
    });

    let usedSkill = null;
    let isSilenced = battleState.playerEffects.some(e => e.type === '침묵');

    if (!isSilenced) {
        for (let i = 0; i < battleState.skills.length; i++) {
            let sk = battleState.skills[i];
            if (sk.currentCd === 0) {
                let baseProb = Number(sk.base_prob) || 50;
                const skillPerLuk = Number(sysConfig.skill_per_luk) || 0.5;
                let finalProb = baseProb + (pLuk * skillPerLuk) + battleState.relicEffects.skillProb;

                // 💡 스킬 가호 보너스 제거 (순수 base_prob + LUK + 유물 확률로만 발동)

                if ((Math.random() * 100) < finalProb) {
                    usedSkill = sk;
                    usedSkill.currentCd = Number(usedSkill.cooldown) || 3;
                    break;
                } else {
                    logBattle('<span style="color:#888; font-size:0.8em;">(기회 포착 중... [' + sk.name + '] 발동 대기)</span>');
                }
            }
        }
    } else {
        logBattle('💬 <span style="color:#aaa;">침묵 상태라 스킬을 발동할 수 없습니다!</span>');
    }

    // 스킬 주체(대표 캐릭터 vs 동료 1 vs 동료 2)에 따른 돌진 애니메이션 타깃 지정
    let attackAnimTarget = 'battlePlayerBox';
    if (usedSkill) {
        if (usedSkill.ownerType === 'm1') attackAnimTarget = 'merc1BattleImg';
        else if (usedSkill.ownerType === 'm2') attackAnimTarget = 'merc2BattleImg';
    }

    let hitCount = 1;
    let hasDoubleHit = battleState.playerEffects.some(function (e) { return e.type === '더블히트'; });
    if (hasDoubleHit) hitCount = 2;

    let effectType = '없음'; // 특수효과 (special_effect)
    let mainSkillType = 'damage'; // 💡 신규: 스킬 본연의 타입 (effect_type)
    let multiplier = 1.0;
    let effectDelay = 0;
    let skillMotion = 'cast';

    if (usedSkill) {
        // 스킬 주체에 따른 전투 로그 뱃지 구성
        let ownerLabel = '';
        if (usedSkill.ownerType === 'm1' || usedSkill.ownerType === 'm2') {
            const mercObj = mercenariesData.find(m => String(m.merc_id) === String(usedSkill.mercId));
            const mercName = mercObj ? mercObj.name : (usedSkill.ownerType === 'm1' ? '동료 1' : '동료 2');
            ownerLabel = '<span style="color:var(--Blue); font-weight:bold;">[동료 지원 - ' + mercName + ']</span> ';
        } else {
            ownerLabel = '<span style="color:var(--' + (currentStudent.blessing || 'Highlight') + ');">[대표 스킬 발동]</span> ';
        }

        logBattle(ownerLabel + usedSkill.name + '!');
        // 💡 화면 중앙에 스킬 이름 팝업 배너 노출
        showSkillBanner(usedSkill.name, 'var(--Highlight)');
        effectType = effectTranslator[String(usedSkill.special_effect).toLowerCase().trim()] || usedSkill.special_effect;
        mainSkillType = String(usedSkill.effect_type).toLowerCase().trim(); // 'heal', 'damage', 'buff' 등
        const effectDuration = Number(usedSkill.duration) || 0;
        multiplier = Number(usedSkill.multiplier ?? usedSkill.muliplier ?? 1.0);

        if (effectType === '2연격') hitCount = 2;
        if (effectType === '3연격') hitCount = 3;

        // 🚨 스킬 이펙트 재생 및 딜레이 설정
        if (usedSkill.effect_url && String(usedSkill.effect_url).trim() !== '') {
            let eTime = Number(usedSkill.effect_time) || 1000;
            effectDelay = eTime;
            // mainSkillType이 'heal'이거나 'buff'면 스킬을 사용한 대상 위치에 이펙트 표시
            let isBuff = ['나', '자신', 'self', '본인', 'ally_single', 'ally_all'].includes(String(usedSkill.target_type).trim().toLowerCase()) || ['회복', '은신', '보호막', '광폭화', '마력집중', '회피증가', '재생', '더블히트'].includes(effectType) || mainSkillType === 'heal' || mainSkillType === 'buff';
            skillMotion = resolveSkillMotion(usedSkill, isBuff);

            let effectTargetId = 'monster';
            if (isBuff) {
                if (usedSkill.ownerType === 'm1') effectTargetId = 'merc1EffectImg';
                else if (usedSkill.ownerType === 'm2') effectTargetId = 'merc2EffectImg';
                else effectTargetId = 'player';
            }

            if (skillMotion === 'melee') {
                setTimeout(() => {
                    if (battleState.isAutoRunning && !battleState.isFleeing) {
                        playSkillEffect(effectTargetId, usedSkill.effect_url, eTime, { motion: 'melee', fromId: attackAnimTarget });
                    }
                }, 170);
            } else {
                playSkillEffect(effectTargetId, usedSkill.effect_url, eTime, { motion: skillMotion, fromId: attackAnimTarget });
            }
        }
    }

    if (skillMotion === 'melee') {
        performMeleeStep(attackAnimTarget, 'battleMonsterImg', effectDelay + (250 * hitCount));
    } else {
        playAnim(attackAnimTarget, 'anim-attack-p', 300);
    }

    if (usedSkill) {

        // 🚨 회복, 버프, 디버프 연산도 이펙트가 터진 후(effectDelay) 적용
        setTimeout(() => {
            // 💡 [핵심 수정] 1. 즉시 체력 회복 연산 (스킬 타입이 heal일 때 정확한 계수 적용)
            if (mainSkillType === 'heal' || effectType === '회복') {
                let healAmount = 0;
                if (mainSkillType === 'heal') {
                    // 시트의 계수(hp 등)를 바탕으로 정확한 치유량 계산
                    let baseVal = Number(usedSkill.base_value) || 0;
                    let sc = String(usedSkill.scaling_stat).toLowerCase().trim();
                    let sVal = pAtk;
                    if (sc === 'hp') sVal = battleState.playerMaxHp;
                    if (sc === 'def') sVal = pDef;
                    if (sc === 'luk') sVal = pLuk;
                    healAmount = getMercenarySkillHealing(
                        baseVal + (sVal * multiplier),
                        battleState.mercPassives,
                        sdMults.heal
                    );
                } else {
                    // 특수효과가 '회복'인 경우 고정 25% 회복
                    healAmount = getMercenarySkillHealing(
    battleState.playerMaxHp * 0.25,
    battleState.mercPassives,
    sdMults.heal
);
                }

                battleState.playerCurrentHp = Math.min(battleState.playerMaxHp, battleState.playerCurrentHp + healAmount);
                logBattle('✨ <span style="color:#4dff88;">[회복]</span> 체력을 ' + healAmount + '만큼 회복했습니다!');
                updateHpBars();
            }

            // 2. 상태이상 (버프/디버프) 적용 (none, null, 없음 완벽 필터링)
            const isNoSpecial = ['없음', 'none', 'null', 'undefined', '', 'false'].includes(String(effectType).toLowerCase());
            if (!isNoSpecial && !['3연격', '처형', '방어관통', '회복'].includes(effectType) && effectDuration > 0) {
                let tType = String(usedSkill.target_type).trim().toLowerCase();
                let isBuffEffect = ['은신', '보호막', '광폭화', '마력집중', '회피증가', '재생', '더블히트'].includes(effectType);

                if (isBuffEffect || ['나', '자신', 'self', '본인', 'ally_single', 'ally_all'].includes(tType)) {
                    battleState.playerEffects.push({ type: effectType, duration: effectDuration });
                    logBattle('✨ 나에게 [' + effectType + '] 효과가 부여되었습니다! (' + effectDuration + '턴)');
                } else {
                    // 💡 [기믹] 상태이상 면역
                    if (battleState.isBoss && (battleState.gimmick_type === 'immune' || battleState.gimmick_type === '면역')) {
                        logBattle('🛡️ <b style="color:#A78BFA;">[면역] 보스가 모든 상태이상을 무효화했습니다!</b>');
                    } else {
                        const resistRate = (Number(battleState.monster.luk) || 0) * 0.2;
                        if ((Math.random() * 100) < resistRate && effectType !== '강력한기절') {
                            logBattle('🛡️ 적이 [' + effectType + '] 부여를 저항했습니다!');
                        } else {
                            let actualType = (effectType === '방깎출혈') ? '출혈' : effectType;
                            battleState.monsterEffects.push({ type: actualType, duration: effectDuration });
                            if (effectType === '방깎출혈') battleState.monsterEffects.push({ type: '방어감소', duration: effectDuration });
                            if (effectType === '저주') battleState.monsterEffects.push({ type: '저주', duration: effectDuration });
                            if (effectType === '행운감소') battleState.monsterEffects.push({ type: '행운감소', duration: effectDuration });
                            logBattle('💥 적에게 [' + effectType + '] 효과를 부여했습니다! (' + effectDuration + '턴)');
                        }
                    }
                }
            }
        }, effectDelay);
    } else {
        logBattle('<span style="color:#4d94ff;">[기본 공격]</span>');
    }

    // 🚨 타격 및 데미지 연산 (이펙트 종료 후 타격 시작)
    // 💡 [핵심 수정] 스킬 타입이 'heal'이나 'buff'면 적을 절대로 때리지 않고 턴을 넘김!
    if (!usedSkill || (mainSkillType !== 'heal' && mainSkillType !== 'buff' && effectType !== '회복')) {
        for (let h = 1; h <= hitCount; h++) {
            setTimeout(function () {
                const critPerLuk = Number(sysConfig.crit_per_luk) || 0.5;
                let isCritHit = (Math.random() * 100) < ((pLuk * critPerLuk) + battleState.relicEffects.critRate);

                if (battleState.playerEffects.some(e => e.type === '은신')) {
                    isCritHit = true;
                    if (h === hitCount) battleState.playerEffects = battleState.playerEffects.filter(e => e.type !== '은신');
                }

                let hitCritMult = isCritHit ? (1.5 + battleState.relicEffects.critDmg) : 1.0;
                let hitCritText = isCritHit ? "💥치명타! " : "";
                let execMult = (effectType === '처형') ? 1.0 + (1 - (battleState.monsterCurrentHp / battleState.monsterMaxHp)) * 1.5 : 1.0;

                let baseDmg = 0;
                if (usedSkill) {
                    let baseVal = Number(usedSkill.base_value) || 0;
                    let sc = String(usedSkill.scaling_stat).toLowerCase().trim();
                    let sVal = pAtk;
                    if (sc === 'hp') sVal = battleState.playerMaxHp;
                    if (sc === 'def') sVal = pDef;
                    if (sc === 'luk') sVal = pLuk;
                    baseDmg = Math.floor((baseVal + (sVal * multiplier)) * hitCritMult * execMult * sdMults.dmg);
                } else {
                    baseDmg = Math.floor(pAtk * hitCritMult * sdMults.dmg);
                }

                let finalDef = (effectType === '방어관통' || effectType === 'pierce') ? 0 : mDef;
                applyDamageToMonster(baseDmg, finalDef, (hitCount > 1 ? "&lt;" + h + "타&gt; " : "") + hitCritText, !!usedSkill);
            }, effectDelay + (250 * h)); // 이펙트 딜레이만큼 타격 미루기
        }
    }

    // 🚨 턴 종료 및 다음 턴 대기열 (이펙트 + 타격이 모두 끝난 뒤에 실행)
    setTimeout(() => {
        if (usedSkill) battleState.playerEffects = battleState.playerEffects.filter(e => e.type !== '마력집중');
        battleState.skills.forEach(sk => { if (sk !== usedSkill && sk.currentCd > 0) sk.currentCd--; });
        renderBattleSkillsUI();

        if (battleState.monsterCurrentHp > 0 && battleState.isAutoRunning) {
            if (battleState.relicEffects.regen > 0 && battleState.playerCurrentHp < battleState.playerMaxHp) {
                const rHeal = Math.floor((battleState.playerMaxHp - battleState.playerCurrentHp) * battleState.relicEffects.regen * sdMults.heal);
                if (rHeal > 0) {
                    battleState.playerCurrentHp += rHeal;
                    logBattle('✨ <span style="color:#4dff88;">[유물: 생명의 정수]</span> 체력을 ' + rHeal + '만큼 회복했습니다!');
                    updateHpBars();
                }
            }
            decrementStatusEffects(true);
            battleState.turnTimer = setTimeout(monsterTurnAuto, Math.max(1000, (250 * hitCount) + 500));
        }
    }, effectDelay + (250 * hitCount) + 100);
}

// 💡 신규: 애니메이션을 강제로 재생하는 헬퍼 함수
function playAnim(elementId, animClass, duration) {
    const el = document.getElementById(elementId);
    if (!el) return;
    el.classList.remove(animClass);
    void el.offsetWidth; // DOM 리플로우 강제 발생 (애니메이션을 즉시 처음부터 다시 재생하게 만드는 테크닉)
    el.classList.add(animClass);
    setTimeout(() => {
        el.classList.remove(animClass);
    }, duration);
}

// --- 플레이어 데미지 몬스터에게 적용 (피격 애니메이션 및 반사 방패 기믹 연동) ---
function applyDamageToMonster(baseDmg, finalDef, prefixText, isSkill = false) {
    // 다단히트 중 이미 몬스터가 죽었다면 추가 타격 생략
    if (battleState.monsterCurrentHp <= 0) return;

    const passive = battleState.mercPassives;
    const effectiveDef = getMercenaryEffectiveDefense(finalDef, passive);
    let finalDmg = Math.floor(
        baseDmg *
        getMercenaryAttackMultiplier(passive, isSkill) *
        (100 / (100 + effectiveDef))
    );
    if (finalDmg < 1) finalDmg = 1;

    // 레이드와 같은 기준으로 철벽 턴의 직접 타격 피해를 1로 제한합니다.
    if (
        battleState.isBoss &&
        (battleState.gimmick_type === 'shield' || battleState.gimmick_type === '철벽') &&
        battleState.turnCount % Math.max(1, battleState.gimmick_value) === 0
    ) {
        finalDmg = 1;
        logBattle('🛡️ <b style="color:#34D399;">[철벽] 보스가 단단한 방어막을 전개하여 피해를 최소화했습니다!</b>');
    }

    // 💡 [신규 기믹] reflect (반사 방패): 지정 턴 주기마다 피해의 30%를 플레이어에게 반사
    let isReflectTurn = false;
    let reflectDmg = 0;
    if (battleState.isBoss && (battleState.gimmick_type === 'reflect' || battleState.gimmick_type === '반사')) {
        const interval = Math.max(1, battleState.gimmick_value || 3);
        if (battleState.turnCount % interval === 0) {
            isReflectTurn = true;
            reflectDmg = reduceMercenaryIncomingDamage(
    Math.max(1, Math.floor(finalDmg * 0.3)),
    battleState.mercPassives
);
        }
    }

    battleState.monsterCurrentHp -= finalDmg;
    if (battleState.monsterCurrentHp < 0) battleState.monsterCurrentHp = 0;

    let hitMsg = prefixText ? prefixText : "";
    logBattle(hitMsg + '적에게 ' + finalDmg + '의 피해!');

    // 💡 반사 데미지 적용 및 로그
    if (isReflectTurn && reflectDmg > 0) {
        battleState.playerCurrentHp = Math.max(0, battleState.playerCurrentHp - reflectDmg);
        logBattle('⚡ <b style="color:#F59E0B;">[반사 방패] 보스의 가시 방패가 피해의 30%(' + reflectDmg + ')를 플레이어에게 반사했습니다!</b>');
        playAnim('battlePlayerBox', 'anim-damage-p', 250);
    }

    updateHpBars();
    playAnim('battleMonsterImg', 'anim-damage', 250);

    // 반사 피해로 플레이어가 먼저 쓰러졌는지 체크
    if (battleState.playerCurrentHp <= 0) {
        logBattle('☠️ <b style="color:#ff4d4d;">보스의 반사 피해를 버티지 못하고 쓰러졌습니다...</b>');
        battleState.isAutoRunning = false;
        setTimeout(function () {
            if (battleState.isTower) handleTowerPlayerDefeat();
            else showBattleResult(false);
        }, 1500);
        return;
    }

    if (battleState.monsterCurrentHp === 0) {
        logBattle('🏆 <b style="color:#ffd700;">' + battleState.monster.name + ' 처치 성공!</b>');
        battleState.isAutoRunning = false;
        setTimeout(function () {
            if (battleState.isTower) handleTowerMonsterDefeat();
            else showBattleResult(true);
        }, 1500);
    }
}

// 💡 3. 자동 전투 로직 (몬스터 턴: 복합 특수 스킬 적용)
function monsterTurnAuto() {
    if (!battleState.isAutoRunning) return;

    const sdMults = getSuddenDeathMults();

    const canAct = processStatusEffects(false);

    if (battleState.monsterCurrentHp <= 0) {
        logBattle('🏆 <b style="color:#ffd700;">적은 상태이상의 고통을 견디지 못하고 쓰러졌습니다!</b>');
        battleState.isAutoRunning = false;
        setTimeout(() => {
            if (battleState.isTower) handleTowerMonsterDefeat();
            else showBattleResult(true);
        }, 1500);
        return;
    }

    if (!canAct) {
        if (battleState.monsterSkill && battleState.monsterCd > 0) {
            battleState.monsterCd--;
            renderMonsterSkillsUI(); // 💡 추가: 기절 중에도 스킬 쿨타임 감소 반영
        }
        decrementStatusEffects(false); // 💡 여기에 추가! (몬스터 턴 끝날 때 감소)
        battleState.turnTimer = setTimeout(playerTurnAuto, 1000);
        return;
    }

    let usedSkill = null;
    let mIsSilenced = battleState.monsterEffects.some(e => e.type === '침묵'); // 💡 [수정] 몬스터 침묵 체크

    if (battleState.monsterSkill && !mIsSilenced) {
        if (battleState.monsterCd <= 0) {
            let mSk = battleState.monsterSkill;
            let baseProb = Number(mSk.base_prob) || 50;
            const skillPerLuk = Number(sysConfig.skill_per_luk) || 0.5;
            let finalProb = baseProb + ((Number(battleState.monster.luk) || 0) * skillPerLuk);

            if ((Math.random() * 100) < finalProb) {
                usedSkill = mSk;
                battleState.monsterCd = Number(usedSkill.cooldown) || 3;
            } else {
                logBattle('<span style="color:#888; font-size:0.8em;">(적이 [' + mSk.name + '] 발동 기회를 엿보고 있습니다...)</span>');
            }
        } else {
            battleState.monsterCd--;
        }
        renderMonsterSkillsUI();
    } else if (mIsSilenced) {
        logBattle('💬 <span style="color:#aaa;">적이 침묵 상태라 스킬을 사용할 수 없습니다!</span>'); // 💡 [수정] 침묵 시 스킬 발동 불가
    }

    // --- 실시간 버프/디버프 스탯 연산 ---
    let mAtk = Number(battleState.monster.atk) || 0;
    let mDef = Number(battleState.monster.def) || 0;
    let mLuk = Number(battleState.monster.luk) || 0;
    let pDef = battleState.playerDef;
    let pLuk = battleState.playerLuk;

    // 💡 [기믹] 광폭화 (체력 비율 이하 시 공격력 1.5배)
    if (battleState.isBoss && (battleState.gimmick_type === 'berserk' || battleState.gimmick_type === '광폭화')) {
        const hpPercent = (battleState.monsterCurrentHp / battleState.monsterMaxHp) * 100;
        if (hpPercent <= battleState.gimmick_value) {
            mAtk = Math.floor(mAtk * 1.5);
            logBattle('💢 <b style="color:var(--Red);">[광폭화] 보스가 분노하여 공격력이 대폭 상승했습니다!</b>');
        }
    }

    battleState.monsterEffects.forEach(eff => {
        if (eff.type === '광폭화') { mAtk *= 1.2; mDef *= 0.9; }
        if (['공격감소', '저주'].includes(eff.type)) mAtk *= 0.8;
        if (['행운감소', '저주'].includes(eff.type)) mLuk *= 0.8;
        if (eff.type === '저주') mDef *= 0.8;
    });

    battleState.playerEffects.forEach(eff => {
        if (eff.type === '보호막') pDef = Math.floor(pDef * 1.5); // 💡 [수정] 몬스터 턴에서도 보호막 방어력 적용!
        if (eff.type === '행운감소') pLuk *= 0.8;
        if (eff.type === '방깎출혈' || eff.type === '방어감소') pDef *= 0.8;
        if (eff.type === '저주') { pDef *= 0.8; pLuk *= 0.8; }
    });
    // -----------------------------------

    const dodgePerLuk = Number(sysConfig.dodge_per_luk) || 0.2;
    let dodgeRate = (pLuk * dodgePerLuk) + battleState.relicEffects.dodge;
    if (battleState.playerEffects.some(e => e.type === '회피증가')) dodgeRate += 40; // 💡 [수정] 행운의 약탈(회피율 +40%) 폭증 적용

    let isStealth = battleState.playerEffects.some(e => e.type === '은신'); // 💡 [수정] 은신 상태 체크

    let effectDelay = 0;
    let baseDmg = 0;
    let effectType = '없음';
    let critText = "";
    const critPerLuk = Number(sysConfig.crit_per_luk) || 0.5;
    const isCrit = (Math.random() * 100) < (mLuk * critPerLuk);
    const critMult = isCrit ? 1.5 : 1.0;
    if (isCrit) critText = "💥크리티컬! ";

    if (usedSkill) {
        logBattle('<span style="color:#ffdb4d;">[적 스킬 발동]</span> ' + usedSkill.name + '! ' + critText);
        // 💡 적 스킬 발동 시 붉은색 경고 배너 팝업
        showSkillBanner('⚠️ ' + usedSkill.name, '#EF4444');

        const rawEffect = String(usedSkill.special_effect || '없음').toLowerCase().trim();
        effectType = effectTranslator[rawEffect] || usedSkill.special_effect;
        if (['none', 'null', 'undefined', '없음', '', 'false'].includes(String(effectType).toLowerCase())) {
            effectType = '없음';
        }
        const effectDuration = Number(usedSkill.duration) || 0;

        // 🚨 몬스터 스킬 이펙트 재생 (재생 시간 변수 저장)
        let mMotion = 'cast';
        if (usedSkill.effect_url && String(usedSkill.effect_url).trim() !== '') {
            let eTime = Number(usedSkill.effect_time) || 1000;
            effectDelay = eTime;
            let isBuff = ['광폭화', '재생', '보호막'].includes(effectType);
            mMotion = resolveSkillMotion(usedSkill, isBuff);

            if (mMotion === 'melee') {
                setTimeout(() => {
                    if (battleState.isAutoRunning && !battleState.isFleeing) {
                        playSkillEffect(isBuff ? 'monster' : 'player', usedSkill.effect_url, eTime, { flip: !isBuff, motion: 'melee', fromId: 'battleMonsterImg' });
                    }
                }, 170);
            } else {
                playSkillEffect(isBuff ? 'monster' : 'player', usedSkill.effect_url, eTime, { flip: !isBuff, motion: mMotion, fromId: 'battleMonsterImg' });
            }
        }
        if (mMotion === 'melee') {
            performMeleeStep('battleMonsterImg', 'battlePlayerBox', effectDelay);
        } else {
            playAnim('battleMonsterImg', 'anim-attack-m', 300);
        }

        // 버프/디버프 연산도 이펙트 종료 후 발동되도록 지연
        setTimeout(() => {
            if (effectType === '광폭화' || effectType === '재생') {
                battleState.monsterEffects.push({ type: effectType, duration: effectDuration });
                logBattle('🔥 적이 [' + effectType + '] 상태가 되었습니다! (' + effectDuration + '턴)');
            }
            else if (effectType !== '없음' && effectType !== '방어관통' && effectType !== '흡혈' && effectType !== '체력비례피해' && effectDuration > 0) {
                let actualType = effectType;
                if (effectType === '맹독흡혈') actualType = '중독';
                if (effectType === '방깎출혈') actualType = '출혈';
                if (effectType === '강력한기절') actualType = '기절';

                const playerResist = (effectType === '강력한기절') ? pLuk * 0.05 : pLuk * 0.2;

                if ((Math.random() * 100) < playerResist) {
                    logBattle('🛡️ 플레이어가 [' + actualType + '] 부여를 저항했습니다!');
                } else {
                    battleState.playerEffects.push({ type: actualType, duration: effectDuration });
                    if (effectType === '방깎출혈') battleState.playerEffects.push({ type: '방어감소', duration: effectDuration });
                    if (effectType === '저주') battleState.playerEffects.push({ type: '저주', duration: effectDuration });
                    if (effectType === '행운감소') battleState.playerEffects.push({ type: '행운감소', duration: effectDuration });
                    logBattle('⚠️ 플레이어가 [' + actualType + '] 상태가 되었습니다! (' + effectDuration + '턴)');
                }
            }
        }, effectDelay);

        const multiplier = Number(usedSkill.multiplier) || Number(usedSkill.muliplier) || 1.5;
        if (effectType === '체력비례피해') {
            baseDmg = Math.floor(battleState.playerMaxHp * 0.2 * sdMults.dmg);
            pDef = 0;
        } else {
            baseDmg = Math.floor(mAtk * multiplier * critMult * sdMults.dmg);
        }
        if (effectType === '방어관통') pDef = 0;
    } else {
        playAnim('battleMonsterImg', 'anim-attack-m', 300);
        logBattle('<span style="color:#ff4d4d;">[적의 공격]</span> ' + critText);
        baseDmg = Math.floor(mAtk * critMult * sdMults.dmg);
    }

    // 🚨 타격 및 결과 적용 (이펙트 대기 시간 + 150ms 기본 딜레이 후 실행)
    setTimeout(() => {
        if (battleState.purpleDodgeActive) {
            logBattle('🟣 <b style="color:#d966ff;">[보라색 가호] 어둠의 장막으로 적의 첫 공격을 무효화했습니다!</b>');
            battleState.purpleDodgeActive = false;
        }
        else if (isStealth) {
            logBattle('🌫️ <span style="color:#aaa;">[은신] 적이 연막 속의 나를 찾지 못해 공격이 빗나갔습니다!</span>');
        }
        else if ((Math.random() * 100) < dodgeRate) {
            logBattle('<span style="color:#4dff88;">[회피]</span> 💨 가볍게 적의 공격을 피했다!');
        } else {
            // 💡 [수정] 몬스터 일반 사냥에 '방어관통'과 '처형', '체력비례피해' 완벽 적용!
            let fDef = (effectType === '방어관통' || effectType === 'pierce') ? 0 : pDef;
            let execMult = (effectType === '처형' || effectType === 'execution') ? 1.0 + (1 - (battleState.playerCurrentHp / battleState.playerMaxHp)) * 1.5 : 1.0;
            let currentBaseDmg = Math.floor(baseDmg * execMult);
            const defC = Number(sysConfig.def_constant) || 50;

            let finalDmg = effectType === '체력비례피해' ? Math.floor(battleState.playerMaxHp * 0.2 * sdMults.dmg) : Math.max(1, Math.floor(currentBaseDmg * (defC / (defC + fDef))));
            finalDmg = reduceMercenaryIncomingDamage(
                finalDmg,
                battleState.mercPassives
            );

            battleState.playerCurrentHp -= finalDmg;
            if (battleState.playerCurrentHp < 0) battleState.playerCurrentHp = 0;

            logBattle('나에게 ' + finalDmg + '의 피해!');
            updateHpBars();
            playAnim('battlePlayerBox', 'anim-damage-p', 400);

            // 일반 스킬 흡혈
            if (effectType === '흡혈' || effectType === '맹독흡혈') {
                let heal = Math.floor(finalDmg * 0.5 * sdMults.heal);
                battleState.monsterCurrentHp = Math.min(battleState.monsterMaxHp, battleState.monsterCurrentHp + heal);
                logBattle('🩸 적이 체력을 ' + heal + ' 흡수했습니다!');
                updateHpBars();
            }

            // 💡 [기믹] 상시 흡혈 패시브
            if (battleState.isBoss && (battleState.gimmick_type === 'lifesteal' || battleState.gimmick_type === '흡혈')) {
                let heal = Math.floor(finalDmg * (battleState.gimmick_value / 100) * sdMults.heal);
                if (heal > 0) {
                    battleState.monsterCurrentHp = Math.min(battleState.monsterMaxHp, battleState.monsterCurrentHp + heal);
                    logBattle('🩸 <b style="color:var(--Red);">[흡혈] 보스가 내 체력을 ' + heal + '만큼 빼앗았습니다!</b>');
                    updateHpBars();
                }
            }
        }

        if (battleState.playerCurrentHp === 0) {
            logBattle('☠️ <b style="color:#ff4d4d;">패배했습니다...</b>');
            battleState.isAutoRunning = false;
            setTimeout(() => {
                if (battleState.isTower) handleTowerPlayerDefeat();
                else showBattleResult(false);
            }, 1500);
        } else {
            decrementStatusEffects(false);
            battleState.turnCount++; // 💡 라운드 종료 시 턴 카운트 증가
            battleState.turnTimer = setTimeout(playerTurnAuto, 1000);
        }
    }, effectDelay + 150);
}

// 💡 신규: 몬스터 스킬 아이콘 렌더링 함수
function renderMonsterSkillsUI() {
    const container = document.getElementById('monsterBattleSkills');
    container.style.opacity = '1'; // 기본 반투명 처리 해제

    if (!battleState.monsterSkill) {
        container.innerHTML = '<div style="width:50px; height:50px; border-radius:8px; border:2px dashed #555; display:flex; align-items:center; justify-content:center; font-size:0.8em; color:#555;">스킬 없음</div>';
        return;
    }

    const sk = battleState.monsterSkill;

    // 서버(Code.gs)에서 변환해서 넘겨준 URL을 그대로 사용합니다.
    const iconSrc = sk.icon_url || 'https://via.placeholder.com/50/222222/FFFFFF?text=MSK';
    const isReady = battleState.monsterCd <= 0;

    // 쿨타임 오버레이 (대기 중일 때만 숫자 표시)
    const overlay = isReady ? '' : '<div style="position:absolute; top:50%; left:50%; transform:translate(-50%, -50%); font-size:1.8em; font-weight:bold; color:white; text-shadow: -2px -2px 0 #000, 2px -2px 0 #000, -2px 2px 0 #000, 2px 2px 0 #000; z-index: 2;">' + battleState.monsterCd + '</div>';

    container.innerHTML =
        '<div style="position:relative; width:50px; height:50px; transition: 0.3s; opacity: ' + (isReady ? '1' : '0.5') + ';">' +
        '  <img src="' + iconSrc + '" class="monster-skill-icon">' +
        '  ' + overlay +
        '</div>';
}

// --- 💡 전투 결과 및 보스전 다중 줄(Row) 루팅 시스템 ---
function showBattleResult(isWin) {
    if (battleState.isFleeing) return;

    if (!isWin) {
        const nowTime = new Date().getTime();

        showGlobalLoading("☠️ 패배 정보 저장 중...");

        saveSingleBattleExit('defeat', nowTime).then(() => {
            hideGlobalLoading();

            // 📝 [Firebase 사냥/보스전 패배 로그 전송]
            pushFirebaseLog('common', {
                time: new Date().toISOString(),
                name: currentStudent.name,
                category: battleState.isBoss ? "보스 도전" : "일반 사냥",
                content: (battleState.monster ? battleState.monster.name : '몬스터') + "에게 패배 ☠️ (" +
                    (!battleState.isBoss ? "사냥 기회 1회 복구 보존, 8시간 패널티" : "8시간 패널티") + ")"
            });

            const alertMsg = !battleState.isBoss
                ? "아쉽게도 쓰러지고 말았습니다...<br><br><span style='color:var(--Highlight); font-weight:bold;'>소중한 사냥 기회 1회는 안전하게 보존되었습니다!</span><br><span style='font-size:0.9em; color:var(--TextPoint);'>(부상 치료를 위해 8시간 동안 치료가 필요합니다.)</span>"
                : "아쉽게도 쓰러지고 말았습니다...<br><br><span style='font-size:0.9em; color:var(--TextPoint);'>(8시간 동안 전투에 진입할 수 없습니다)</span>";

            showUiAlert("☠️ 전투 패배", alertMsg, "document.getElementById('battleModal').style.display = 'none'; renderDashboard();");
        }).catch(async err => {
            hideGlobalLoading();

            await syncFreshCurrentStudent(true);

            showUiConfirm(
                "❌ 저장 오류",
                "패배 정보를 저장하지 못했습니다.<br>다시 시도하시겠습니까?<br><span style='font-size:0.85em; color:#aaa;'>" + err.message + "</span>",
                "showBattleResult(false)"
            );
        });

        return;
    }

    // 💡 주간 사냥 횟수(weekly_battles)는 enterBattle 진입 즉시 안전하게 선차감되었으므로 중복 차감하지 않음

    if (battleState.monster) {
        const mId = battleState.monster.monster_id || battleState.monster.boss_id;
        if (mId) {
            const rawMonsters = String(currentStudent.monster_data || "").replace(/!/g, '');
            let myMonsters = rawMonsters ? rawMonsters.split(',').map(x => x.trim()).filter(Boolean) : [];
            myMonsters.push(mId);
            currentStudent.monster_data = "!" + myMonsters.join(',');
        }
    }

    let bonusGold = 0;
    if (battleState.relicEffects && battleState.relicEffects.goldMult) {
        bonusGold = Math.floor(battleState.relicEffects.goldMult);
    }

    const gameCurrency = sysConfig.game_money_currency || '골드';
    const m = battleState.monster;

    // 💡 보스일 때만 loot_count 적용, 일반 몹은 무조건 1줄(1번)
    let rows = battleState.isBoss ? (Number(m.loot_count) || 1) : 1;
    if (rows > 3) rows = 3; // 최대 3줄 방어

    battleState.maxLootRows = rows;
    battleState.currentLootRow = 0; // 현재 고를 차례 (0부터 시작)
    battleState.pickedRewards = [];
    battleState.allRowRewards = [];

    // 각 줄마다 독립적으로 카드를 미리 뽑아둠
    let cardHtml = '';
    for (let r = 0; r < rows; r++) {
        let rowRewards = [];
        for (let c = 0; c < 3; c++) {
            let rText = String(rollReward(m)).trim();
            if (/^\d+$/.test(rText)) rText += gameCurrency;

            let match = rText.match(/^(\d+)\s*(.*)$/);
            let isBonusApplied = false;

            if (match) {
                let baseValue = Number(match[1]);
                let textPart = match[2].trim();
                if (textPart === gameCurrency || textPart === '골드' || textPart === '') {
                    let finalValue = baseValue + bonusGold;
                    rText = finalValue + textPart;
                    if (bonusGold > 0) isBonusApplied = true;
                } else if (textPart.toUpperCase() === 'RM') {
                    let realCurrency = sysConfig.currency_name || '티';
                    rText = '[현실 재화] ' + baseValue + realCurrency + ' 교환권';
                }
            }
            rowRewards.push({ text: rText, bonus: isBonusApplied });
        }
        battleState.allRowRewards.push(rowRewards);

        // 첫 번째 줄만 클릭 가능하게 열어두고 나머지는 반투명 잠금
        cardHtml += '<div id="lootRow_' + r + '" style="display:flex; gap:15px; justify-content:center; margin-top:15px; opacity:' + (r === 0 ? '1' : '0.4') + '; pointer-events:' + (r === 0 ? 'auto' : 'none') + ';">';
        rowRewards.forEach((rew, cIdx) => {
            let fontColor = rew.bonus ? '#ffd700' : '#4dff88';
            let textShadow = rew.bonus ? 'text-shadow: 0 0 10px rgba(255, 215, 0, 0.5);' : '';
            let rTextClean = rew.text.replace(/'/g, "\\'"); // 따옴표 이스케이프

            cardHtml +=
                '<div id="rewardCard_' + r + '_' + cIdx + '" ' +
                'style="width:90px; height:130px; background:#333; border:2px solid #ffd700; border-radius:10px; cursor:pointer; display:flex; align-items:center; justify-content:center; font-size:3em; transition:0.3s; box-shadow:0 4px 10px rgba(255,215,0,0.2);" ' +
                'onmouseover="this.style.transform=\'scale(1.05)\'" ' +
                'onmouseout="this.style.transform=\'scale(1)\'" ' +
                'onclick="claimReward(' + r + ', ' + cIdx + ')">' +
                '🎁' +
                '</div>';
        });
        cardHtml += '</div>';
    }

    document.getElementById('uiPopupTitle').innerHTML = battleState.isBoss ? "👹 보스 토벌 성공!" : "🏆 승리!";
    document.getElementById('uiPopupMessage').innerHTML = '<p id="lootStatus" style="color:var(--TextSub); font-size:1.1em; font-weight:bold;">전리품을 선택하세요. (남은 기회: <b style="color:var(--TextPoint);">' + rows + '번</b>)</p>' + cardHtml;
    document.getElementById('uiPopupButtons').innerHTML = '';
    document.getElementById('uiPopup').style.display = 'flex';
}

// 개별 카드 보상 추첨 함수 (독립 시행)
function rollReward(monster) {
    var rand = Math.random() * 100;
    var p1 = Number(monster.r1_prob) || 0;
    var p2 = Number(monster.r2_prob) || 0;
    var p3 = Number(monster.r3_prob) || 0;

    if (rand <= p1) return monster.reward_1;
    else if (rand <= p1 + p2) return monster.reward_2;
    else if (rand <= p1 + p2 + p3) return monster.reward_3;
    return "꽝";
}

// 💡 [수정] 여러 줄 순차 선택 및 *N 아이템 파싱 처리
async function claimReward(rowIdx, colIdx) {
    let card = document.getElementById('rewardCard_' + rowIdx + '_' + colIdx);
    if (!card.onclick) return; // 중복 클릭 방지

    let data = battleState.allRowRewards[rowIdx][colIdx];

    // 1. 해당 줄(Row)의 카드 3장을 처리 (선택한 건 내용 보이고, 나머지는 비활성화)
    for (let i = 0; i < 3; i++) {
        let c = document.getElementById('rewardCard_' + rowIdx + '_' + i);
        c.onclick = null;
        c.style.cursor = 'default';

        if (i === colIdx) {
            c.style.background = '#222';
            c.style.fontSize = '1.2em';
            c.style.color = data.bonus ? '#ffd700' : '#4dff88';
            c.style.fontWeight = 'bold';
            c.style.cssText += data.bonus ? 'text-shadow: 0 0 10px rgba(255, 215, 0, 0.5);' : '';
            c.innerHTML = data.text;
        } else {
            c.style.opacity = '0.4';
        }
    }

    battleState.pickedRewards.push(data.text);
    battleState.currentLootRow++;

    let remain = battleState.maxLootRows - battleState.currentLootRow;
    let statusText = document.getElementById('lootStatus');

    if (remain > 0) {
        // 다음 줄(Row) 선택 권한 활성화
        statusText.innerHTML = '전리품을 선택하세요. (남은 기회: <b style="color:var(--TextPoint);">' + remain + '번</b>)';
        let nextRow = document.getElementById('lootRow_' + battleState.currentLootRow);
        nextRow.style.opacity = '1';
        nextRow.style.pointerEvents = 'auto';
    } else {
        // 루팅 종료 시 서버로 일괄 전송
        if (battleState.rewardSaving) return;
        battleState.rewardSaving = true;

        statusText.innerHTML = '<b style="color:var(--Green);">모든 전리품 획득 완료!</b>';
        document.getElementById('uiPopupButtons').innerHTML =
            '<button class="btn-main" style="margin-top:20px; background:#555;" disabled>보상 기록 중... ⏳</button>';

        const combinedRewardStr = battleState.pickedRewards.join(',');
        await saveBattleRewardsSafely(combinedRewardStr);
    }
}

// 💡 [완전 무결점] 레벨 참조 버그 해결 + 15세션 멱등성 보장 보상 저장 함수
async function saveBattleRewardsSafely(combinedRewardStr) {
    showGlobalLoading("🏆 전투 보상 기록 중...");

    const btnContainer = document.getElementById('uiPopupButtons');
    if (btnContainer) {
        btnContainer.innerHTML = '<button class="btn-main" style="margin-top:20px; background:#555;" disabled>보상 기록 중... ⏳</button>';
    }

    const currentSessionId = battleState.sessionId || ('BAT_' + Date.now());
    const mName = battleState.monster.name;
    const star = Number(battleState.monster.difficulty) || 1;
    const expGain = mName.includes('[보스]') ? (star * 30) : (star * 10);
    const expMax = Number(sysConfig.exp_max) || 200;
    const pointsPerLevel = Number(sysConfig.points_per_level) || 3;

    try {
        const tx = await runStudentAtomicTransaction(currentStudent.name, student => {
            // 🛡️ 멱등성 다중 검증: 최근 처리된 전투 세션 맵 확인 (중복 지급 완벽 차단)
            let processedBattles = student.processed_battles || {};
            if (processedBattles[currentSessionId]) {
                return { alreadyProcessed: true, newLv: Number(student.level) || 1 };
            }

            // 💡 [버그 완전 해결] 레벨업 계산 전 최신 학생 데이터의 기존 레벨을 안전하게 보관!
            const previousLevel = Number(student.level) || 1;
            let curLv = previousLevel;
            let curExp = (Number(student.exp) || 0) + expGain;
            let curLp = Number(student.level_points) || 0;
            let curMoney = Number(student.game_money) || 0;

            while (curExp >= expMax) {
                curExp -= expMax;
                curLv += 1;
                curLp += pointsPerLevel;
            }

            let items = student.inventory ? String(student.inventory).split(',').map(x => x.trim()).filter(Boolean) : [];

            battleState.pickedRewards.forEach(r => {
                let itemName = r;
                let count = 1;
                if (r.includes('*')) {
                    let parts = r.split('*');
                    itemName = parts[0].trim();
                    count = parseInt(parts[1]) || 1;
                }
                for (let i = 0; i < count; i++) {
                    let match = String(itemName).match(/^(\d+)(.*)$/);
                    if (match) {
                        let amount = Number(match[1]);
                        let textPart = match[2].trim();
                        if (!textPart.includes('권') && !textPart.includes('도전') && !textPart.includes('티켓') && !textPart.includes('단장')) {
                            curMoney += amount;
                        } else {
                            items.push(itemName);
                        }
                    } else {
                        items.push(itemName);
                    }
                }
            });

            let curMonsters = student.monster_data ? String(student.monster_data).replace(/!/g, '') : '';
            let myMonsters = curMonsters ? curMonsters.split(',').map(x => x.trim()).filter(Boolean) : [];
            const mId = battleState.monster.monster_id || battleState.monster.boss_id;
            if (mId) myMonsters.push(mId);

            // 세션 히스토리 기록 (최대 15개 유지)
            processedBattles[currentSessionId] = Date.now();
            const sessionKeys = Object.keys(processedBattles);
            if (sessionKeys.length > 15) {
                delete processedBattles[sessionKeys[0]];
            }

            student.game_money = curMoney;
            student.inventory = items.join(',');
            student.exp = curExp;
            student.level = curLv;
            student.level_points = curLp;
            student.monster_data = "!" + myMonsters.join(',');
            student.processed_battles = processedBattles;

            return { leveledUp: curLv > previousLevel, newLv: curLv };
        });

        hideGlobalLoading();

        pushFirebaseLog('common', {
            time: new Date().toISOString(),
            name: currentStudent.name,
            category: battleState.isBoss ? "보스 도전" : "일반 사냥",
            content: mName + " 처치 -> " + combinedRewardStr + (tx.result.leveledUp ? " (Lv." + tx.result.newLv + " 레벨업)" : "")
        });

        // 성공 시 확정 [확인] 버튼 노출
        if (btnContainer) {
            btnContainer.innerHTML =
                '<button class="btn-main" style="margin-top:20px; background:var(--Highlight);" onclick="closeUiPopup(); document.getElementById(\'battleModal\').style.display = \'none\'; renderDashboard();">확인 (전투 종료)</button>';
        }
        renderDashboard();
        battleState.rewardSaving = false;

    } catch (err) {
        battleState.rewardSaving = false;
        hideGlobalLoading();

        // 💡 팝업 메시지와 재시도 버튼을 덮어쓰지 않고 화면에 온전히 유지
        document.getElementById('uiPopupTitle').innerHTML = "⚠️ 보상 저장 지연";
        document.getElementById('uiPopupMessage').innerHTML = 
            "<span style='color:#F59E0B; font-weight:bold;'>네트워크 지연으로 보상 저장이 완료되지 않았습니다.</span><br><br>" +
            "획득한 보상은 안전하게 보존되어 있으니,<br>아래 <b>[보상 저장 다시 시도]</b> 버튼을 눌러주세요!";
        
        if (btnContainer) {
            btnContainer.innerHTML =
                '<button class="btn-main" style="margin-top:20px; background:#F59E0B; color:black; font-weight:bold;" onclick="saveBattleRewardsSafely(\'' + combinedRewardStr.replace(/'/g, "\\'") + '\')">🔄 보상 저장 다시 시도</button>';
        }
    }
}

// 💡 턴이 완전히 종료될 때 상태이상 지속시간을 깎는 함수
function decrementStatusEffects(isPlayer) {
    var effects = isPlayer ? battleState.playerEffects : battleState.monsterEffects;
    var targetName = isPlayer ? currentStudent.name : battleState.monster.name;

    for (var i = effects.length - 1; i >= 0; i--) {
        effects[i].duration--;
        if (effects[i].duration <= 0) {
            logBattle('✧ <span style="color:#aaa;">' + targetName + '의 [' + effects[i].type + '] 상태가 해제되었습니다.</span>');
            effects.splice(i, 1);
        }
    }
}

// 💡 상태이상 이름표와 이모지 맵핑 사전
const effectIconMap = {
    '중독': '🧪', '출혈': '🩸', '화상': '🔥',
    '기절': '💫', '빙결': '❄️', '구속': '⛓️', '마비': '⚡', '침묵': '💬',
    '은신': '🌫️', '보호막': '🔰', '마력집중': '✨',
    '공격감소': '⚔️⬇', '방어감소': '🛡️⬇', '행운감소': '🍀⬇', '속도감소': '💨⬇',
    '광폭화': '💢', '저주': '💀', '재생': '❤️‍🩹', '더블히트': '⚔️', '3연격': '🔱'
};

// 💡 상태이상 뱃지를 화면에 그려주는 함수
function renderStatusEffectsUI() {
    const pContainer = document.getElementById('playerStatusIcons');
    const mContainer = document.getElementById('monsterStatusIcons');

    const makeHtml = (effects) => {
        // 데이터가 비어있을 경우 빈 배열로 처리하여 map 에러 방지
        return (effects || []).map(eff => {
            const icon = effectIconMap[eff.type] || '✨';
            // 버프는 파란색 계열, 디버프는 빨간색 계열 테두리
            const isBuff = ['재생', '광폭화', '더블히트'].includes(eff.type);
            const borderColor = isBuff ? 'var(--Highlight)' : '#ff4d4d';

            return '<div style="background:rgba(0,0,0,0.6); border:1px solid ' + borderColor + '; border-radius:6px; padding:2px 6px; font-size:0.8em; display:flex; align-items:center; gap:4px; animation: cardPop 0.2s ease-out;">' +
                '  <span>' + icon + '</span>' +
                '  <span style="color:#fff; font-weight:bold;">' + eff.duration + '</span>' +
                '</div>';
        }).join('');
    };

    pContainer.innerHTML = makeHtml(battleState.playerEffects);
    mContainer.innerHTML = makeHtml(battleState.monsterEffects);
}

// ==========================================
// 🏰 파티 레이드(던전) 전용 시스템
// ==========================================

// 💡 [신규] 학생 자율 파티 레이드 결성 UI (진입 시 실시간 데이터 백엔드 동기화 패치)
function openStudentRaidSetup() {
    if (!checkFeatureLock('raid', '3인 파티 던전', 2)) return;
    const maxRaid = Number(sysConfig.max_weekly_raid) || 1;
    const weeklyRaid = (currentStudent.weekly_raid !== undefined && currentStudent.weekly_raid !== "") ? Number(currentStudent.weekly_raid) : maxRaid;
    if (weeklyRaid <= 0) {
        showUiAlert('🚫 입장 불가', '이번 주 파티 던전 탐험 기회를 모두 소진했습니다.<br><span style="font-size:0.8em; color:var(--TextSub);">(매주 월요일 자정 초기화)</span>', '');
        return;
    }

    raidParty = [currentStudent.name];
    const subModal = document.getElementById('subModal');
    const subBody = document.getElementById('subModalBody');

    subModal.querySelector('.modal-content').style.background = '#0F172A';
    subModal.querySelector('.modal-content').style.borderColor = '#F59E0B';

    let html = '<h2 style="color:#F59E0B; margin-bottom: 5px;">🏰 파티원 모집</h2>' +
        '<p style="color:#CBD5E1; font-size:0.9em; margin-bottom:15px;">함께 던전에 도전할 동료를 2명 더 선택하세요. (현재: <span id="partyCountText">1/3</span>명)</p>' +
        '<div style="display:grid; grid-template-columns:repeat(auto-fill, minmax(110px, 1fr)); gap:10px; max-height:40vh; overflow-y:auto; padding-right:5px; margin-bottom:20px;">';

    window.allStudentsData.forEach(s => {
        if (!s.name || s.name === currentStudent.name) return; // 자신 제외하고 렌더링

        const maxWeeklyRaid = Number(sysConfig.max_weekly_raid) || 1;
        // 💡 시트 셀이 비어있는 경우("") 기본값(maxWeeklyRaid)을 적용하도록 보완
        const targetRaidCount = (s.weekly_raid !== undefined && s.weekly_raid !== "") ? Number(s.weekly_raid) : maxWeeklyRaid;

        if (targetRaidCount <= 0) {
            html += '<button id="raidSelectBtn_' + s.name + '" style="padding:12px 8px; background:#0F172A; border:2px solid #334155; border-radius:10px; color:#64748B; font-weight:bold; cursor:not-allowed; opacity:0.5; font-size:1.05em;" disabled title="이번 주 던전 탐험 횟수를 모두 소진했습니다.">🚫 ' + s.name + '<br><span style="font-size:0.88em; color:#94A3B8; font-weight:normal;">(0/' + maxWeeklyRaid + '회)</span></button>';
        } else {
            html += '<button id="raidSelectBtn_' + s.name + '" style="padding:12px 8px; background:#1E293B; border:2px solid #334155; border-radius:10px; color:white; font-weight:bold; cursor:pointer; transition:0.2s; font-size:1.05em;" onclick="toggleStudentRaidMember(\'' + s.name + '\')">' + s.name + '<br><span style="font-size:0.88em; color:#34D399; font-weight:bold;">(' + targetRaidCount + '/' + maxWeeklyRaid + '회)</span></button>';
        }
    });

    html += '</div>' +
        '<div style="display:flex; gap:10px;">' +
        '  <button style="flex:1; padding:15px; border-radius:10px; border:none; background:#444; color:white; font-size:1.1em; cursor:pointer;" onclick="closeSubModal()">취소</button>' +
        '  <button id="btnGoDungeon" style="flex:2; padding:15px; border-radius:10px; border:none; background:#555; color:white; font-size:1.1em; cursor:pointer; font-weight:bold;" onclick="checkAndOpenDungeon()" disabled>던전 선택으로 (인원 부족)</button>' +
        '</div>';

    subBody.innerHTML = html;
    subModal.style.display = 'flex';
}

function toggleStudentRaidMember(name) {
    const idx = raidParty.indexOf(name);
    const btn = document.getElementById('raidSelectBtn_' + name);
    if (idx > -1) {
        raidParty.splice(idx, 1);
        btn.style.borderColor = '#334155';
        btn.style.background = '#1E293B';
        btn.style.color = 'white';
    } else {
        if (raidParty.length >= 3) {
            return showUiAlert('⚠️ 인원 초과', '파티원은 방장을 포함하여 3명까지만 선택할 수 있습니다.', '');
        }

        // 💡 [신규] 초대받는 파티원의 남은 횟수 체크 로직 추가 (빈 셀 방어 적용)
        const targetStudent = window.allStudentsData.find(s => s.name === name);
        const maxWeeklyRaid = Number(sysConfig.max_weekly_raid) || 1;
        const targetRaidCount = (targetStudent.weekly_raid !== undefined && targetStudent.weekly_raid !== "") ? Number(targetStudent.weekly_raid) : maxWeeklyRaid;

        if (targetRaidCount <= 0) {
            return showUiAlert('🚫 초대 불가', name + ' 모험가는 이번 주 파티 던전 탐험 기회를 모두 소진했습니다.', '');
        }

        raidParty.push(name);
        btn.style.borderColor = '#F59E0B';
        btn.style.background = '#FEF3C7';
        btn.style.color = '#B45309';
    }

    document.getElementById('partyCountText').innerText = raidParty.length + '/3';
    const goBtn = document.getElementById('btnGoDungeon');
    if (raidParty.length === 3) {
        goBtn.style.background = '#F59E0B';
        goBtn.disabled = false;
        goBtn.innerText = "🚀 던전 선택으로 이동";
    } else {
        goBtn.style.background = '#555';
        goBtn.disabled = true;
        goBtn.innerText = "던전 선택으로 (인원 부족)";
    }
}

function checkAndOpenDungeon() {
    if (raidParty.length !== 3) return;

    // 💡 최종 출발 전 파티원 전원의 자격(횟수)을 다시 한 번 완벽히 검증 (이중 방어)
    const maxWeeklyRaid = Number(sysConfig.max_weekly_raid) || 1;
    for (let i = 0; i < raidParty.length; i++) {
        const memberName = raidParty[i];
        const targetStudent = window.allStudentsData.find(s => s.name === memberName);
        if (targetStudent) {
            const targetRaidCount = targetStudent.weekly_raid !== undefined ? Number(targetStudent.weekly_raid) : maxWeeklyRaid;
            if (targetRaidCount <= 0) {
                showUiAlert('🚫 출발 불가', memberName + ' 모험가의 파티 던전 탐험 기회가 부족합니다.<br>파티를 다시 구성해주세요.', '');
                return;
            }
        }
    }

    openDungeonSelection();
}

function openDungeonSelection() {
    if (raidParty.length === 0) return showUiAlert("⚠️ 경고", "파티원이 선택되지 않았습니다.", "");
    const subModal = document.getElementById('subModal');
    const subBody = document.getElementById('subModalBody');

    subModal.querySelector('.modal-content').style.background = '#0F172A';
    subModal.querySelector('.modal-content').style.borderColor = '#1E293B';

    let html = '<h2 style="color:var(--Yellow); margin-bottom: 5px;">🏰 파티 던전 탐험</h2><p style="color:#CBD5E1; font-size:0.9em;">파티원: <span style="color:white; font-weight:bold;">' + raidParty.join(', ') + '</span></p><div class="stage-container">';

    dungeonsData.forEach(d => {
        if (!d.dungeon_id) return;
        // 💡 [신규] 분기(phase) 체크: 현재 분기 이하의 던전만 개방
        if (!isItemPhaseUnlocked(d)) return;
        const starString = '★'.repeat(Number(d.difficulty) || 1);

        // 💡 보상 박스 이름 매핑
        let boxName = "전리품 상자";
        const boxData = lootBoxesData.find(b => b.box_id === d.reward_box);
        if (boxData) boxName = boxData.box_name;

        html +=
            '<div class="monster-card">' +
            '  <div class="stars" style="color:var(--Yellow);">' + starString + '</div>' +
            '  <div style="font-size:40px; margin-bottom:10px;">🏰</div>' +
            '  <h4 style="margin: 5px 0; color: white;">' + d.dungeon_name + '</h4>' +
            '  <div style="font-size: 0.85em; color: #ccc; margin-bottom: 10px;">보상: <span style="color:#ffd700;">' + boxName + '</span></div>' +
            '  <button class="small-btn" style="width: 100%; background: var(--BtnBattle); color: white; border: none; padding: 8px; border-radius: 5px; cursor: pointer;" onclick="enterRaid(\'' + d.dungeon_id + '\')">입장하기</button>' +
            '</div>';
    });
    html += '</div><button style="margin-top:20px; width:100%; padding:12px; border-radius:10px; border:none; background:#444; color:white; font-size:1.1em; cursor:pointer;" onclick="closeSubModal()">닫기</button>';
    subBody.innerHTML = html;
    subModal.style.display = 'flex';
}

let raidEntrySaving = false;
let raidRecoveryPromise = null;

// 완료되지 않은 레이드 입장에서 차감한 횟수를 복구합니다.
async function recoverPendingRaidEntry() {
    if (raidRecoveryPromise) return raidRecoveryPromise;

    const pending = JSON.parse(
        sessionStorage.getItem('pending_raid_entry') || 'null'
    );
    if (!pending) return;

    raidRecoveryPromise = (async () => {
        const failed = [];

        for (const name of pending.members) {
            try {
                await runStudentAtomicTransaction(name, student => {
                    const entries = student.raid_entries || {};
                    const receipt = entries[pending.id];

                    // 복구가 이미 끝났다면 다시 지급하지 않습니다.
                    if (receipt && receipt.state === 'cancelled') {
                        return {};
                    }

                    if (
                        receipt &&
                        receipt.state === 'deducted' &&
                        (
                            !student.weekly_reset_key ||
                            student.weekly_reset_key === receipt.week
                        )
                    ) {
                        student.weekly_raid =
                            (Number(student.weekly_raid) || 0) + 1;
                    }

                    // 미차감 학생에도 취소 기록을 남깁니다.
                    // 늦게 도착한 차감 요청이 입장을 다시 확정하지 못하게 합니다.
                    entries[pending.id] = {
                        state: 'cancelled',
                        week: pending.week
                    };
                    student.raid_entries = entries;

                    return {};
                });
            } catch (err) {
                failed.push(name);
            }
        }

        if (failed.length) {
            throw new Error(
                '횟수 복구 재시도 필요: ' + failed.join(', ')
            );
        }

        // 전원의 처리가 끝난 뒤에만 복구 대기 기록을 지웁니다.
        sessionStorage.removeItem('pending_raid_entry');
    })();

    try {
        await raidRecoveryPromise;
    } finally {
        raidRecoveryPromise = null;
    }
}

async function retryPendingRaidEntry() {
    showGlobalLoading('레이드 입장 횟수 복구 중...');

    try {
        await recoverPendingRaidEntry();

        showUiAlert(
            '복구 완료',
            '입장 취소로 차감한 횟수를 복구했습니다.',
            currentStudent ? 'renderDashboard()' : 'fetchFastGameData()'
        );
    } catch (err) {
        console.error('레이드 입장 횟수 복구 실패:', err);

        showUiAlert(
            '레이드 복구 대기',
            '일부 파티원의 횟수를 아직 복구하지 못했습니다.<br>통신 상태를 확인한 뒤 다시 시도해주세요.',
            'retryPendingRaidEntry()'
        );
    } finally {
        hideGlobalLoading();
    }
}

// 레이드 전투 진입 및 초기화
async function enterRaid(dungeonId) {
    const d = dungeonsData.find(x => x.dungeon_id === dungeonId);
    if (!d) return alert("던전 정보를 찾을 수 없습니다.");

    if (raidEntrySaving) return;

    if (raidParty.length !== 3 || new Set(raidParty).size !== 3) {
        return showUiAlert(
            '출발 불가',
            '서로 다른 파티원 3명이 필요합니다.',
            ''
        );
    }

    raidEntrySaving = true;

    const entry = {
        id: 'RAID_' + Date.now() + '_' + Math.random().toString(36).slice(2),
        members: raidParty.slice(),
        week: getKSTMondayKey()
    };

    showGlobalLoading('🏰 파티원 탐험 기회 확인 중...');

    try {
        // 이전 입장의 복구가 남아 있다면 먼저 처리합니다.
        await recoverPendingRaidEntry();

        // 차감 전에 기록해 응답 유실·새로고침 후에도 복구할 수 있게 합니다.
        sessionStorage.setItem(
            'pending_raid_entry',
            JSON.stringify(entry)
        );

        for (const name of entry.members) {
            const tx = await runStudentAtomicTransaction(name, student => {
                const entries = student.raid_entries || {};

                if (entries[entry.id]) {
                    return entries[entry.id].state === 'deducted'
                        ? {}
                        : { abort: true };
                }

                const count =
                    student.weekly_raid === undefined ||
                    student.weekly_raid === ''
                        ? Number(sysConfig.max_weekly_raid) || 1
                        : Number(student.weekly_raid);

                if (!(count > 0)) {
                    return { abort: true };
                }

                // 횟수 차감과 입장 기록을 함께 저장합니다.
                student.weekly_raid = count - 1;
                entries[entry.id] = {
                    state: 'deducted',
                    week: entry.week
                };
                student.raid_entries = entries;

                return {};
            });

            if (!tx.committed) {
                throw new Error(
                    name + ' 모험가의 횟수가 부족하거나 입장이 취소되었습니다.'
                );
            }
        }

        // 전원의 차감이 확인되었으므로 정상 입장으로 확정합니다.
        sessionStorage.removeItem('pending_raid_entry');
    } catch (err) {
        try {
            await recoverPendingRaidEntry();
        } catch (recoveryErr) {
            console.error('레이드 입장 횟수 복구 실패:', recoveryErr);

            showUiAlert(
                '레이드 복구 대기',
                '일부 파티원의 횟수를 아직 복구하지 못했습니다.<br>통신 상태를 확인한 뒤 다시 시도해주세요.',
                'retryPendingRaidEntry()'
            );
            return;
        }

        console.error('레이드 입장 취소:', err);

        showUiAlert(
            '입장 취소',
            '파티원의 횟수가 부족하거나 통신에 실패하여 입장을 취소했습니다.<br>차감한 횟수는 복구했습니다.',
            'renderDashboard()'
        );
        return;
    } finally {
        raidEntrySaving = false;
        hideGlobalLoading();
    }

    closeSubModal();
    currentRaidDungeon = d;
    currentRaidStage = 1;
    totalRaidReward = 0;

    document.getElementById('singlePlayerContainer').style.display = 'none';
    document.getElementById('partyPlayerContainer').style.display = 'flex';
    document.getElementById('bottomSingleAllies').style.display = 'none';
    document.getElementById('bottomPartyStatus').style.display = 'grid';
    document.getElementById('battlePlayerName').innerText = "모험가 파티";

    // 💡 [ID 보존] 새 battleState 객체 리터럴 내부에 raidSessionId를 직접 보존!
    battleState = {
        raidSessionId: entry.id,
        isRaid: true,
        isFleeing: false,
        party: [],
        currentTurnIdx: 0,
        raidRound: 1,
        monster: null,
        monsterMaxHp: 0,
        monsterCurrentHp: 0,
        monsterCd: 1,
        monsterEffects: [],
        monsterSkill: null,
        isAutoRunning: false,
        turnTimer: null
    };

    // 파티원 데이터 스냅샷 생성
    raidParty.forEach((sName, index) => {
        const sData = window.allStudentsData.find(s => s.name === sName);
        if (!sData) return;

        // 기존 getPlayerTotalStats를 사용하기 위해 임시로 currentStudent를 치환하여 연산
        const tempS = currentStudent;
        currentStudent = sData;
        const pStats = getJobCombatStats(
            getPlayerTotalStats(),
            sData.blessing
        );
        currentStudent = tempS;

        const hpPerPoint = Number(sysConfig.hp_per_point) || 10;

        let pObj = {
            name: sData.name,
            studentData: sData,
            maxHp: pStats.hp * hpPerPoint,
            currentHp: pStats.hp * hpPerPoint,
            atk: pStats.atk,
            def: pStats.def,
            luk: pStats.luk,
            skills: [],
            relicEffects: { dodge: 0, critRate: 0, critDmg: 0, regen: 0, skillProb: 0, goldMult: 0 },
            effects: [],
            isDead: false,
            uiIndex: index
        };

        // 유물 특수 효과 추출
        [sData.relic_1, sData.relic_2].forEach(rid => {
            if (rid && rid !== 'null' && rid !== 'false') {
                const r = relicsData.find(x => String(x.relic_id) === String(rid));
                if (r) {
                    const t = String(r.effect_type).toLowerCase();
                    const v = Number(r.value) || 0;
                    if (t === 'dodge_up') pObj.relicEffects.dodge += v * 100;
                    if (t === 'crit_up') pObj.relicEffects.critRate += v * 100;
                    if (t === 'crit_dmg') pObj.relicEffects.critDmg += v;
                    if (t === 'hp_regen') pObj.relicEffects.regen += v;
                    if (t === 'skill_prob') pObj.relicEffects.skillProb += v * 100;
                    if (t === 'gold_up') pObj.relicEffects.goldMult += v;
                }
            }
        });

        // 파티원 각자의 동료만 적용합니다.
        applyMercenaryCombatPassives(sData, pObj);

        applyJobCombatPassives(sData, pObj);

        // 스킬 추출 (대표 캐릭터 스킬)
        if (sData.equipped_1 && sData.equipped_1 !== 'null' && sData.equipped_1 !== 'false') {
            const skData = skillsData.find(x => String(x.skill_id) === String(sData.equipped_1));
            if (skData) pObj.skills.push({ ...skData, currentCd: 0 });
        }

        battleState.party.push(pObj);
    });

    renderPartyUI();
    startRaidStage();
}

function renderPartyUI() {
    const avatarContainer = document.getElementById('partyPlayerContainer');
    const statusContainer = document.getElementById('bottomPartyStatus');
    let avatarHtml = '';
    let statusHtml = '';

    battleState.party.forEach((p, index) => {
        const sData = p.studentData;
        const currentSkinId = sData.equipped_skin || 'HD001';
        const skinObj = skinsData.find(x => String(x.skin_id) === String(currentSkinId));
        const skinImgUrl = (skinObj && skinObj.skin_url) ? skinObj.skin_url : 'https://via.placeholder.com/150/444444/FFFFFF?text=NoSkin';

        // 💡 스킬 아이콘 크기를 하단 패널에 맞게 축소
        let skillsHtml = p.skills.map(sk => {
            const isReady = sk.currentCd === 0;
            const filterStyle = isReady ? '' : 'filter: grayscale(100%) opacity(0.6);';
            const iconSrc = sk.icon_url || 'https://via.placeholder.com/50/222222/FFFFFF?text=SK';
            const skBlessing = sk.blessing && String(sk.blessing).trim() !== '' && String(sk.blessing).trim() !== 'None' ? String(sk.blessing).trim() : 'Highlight';
            const bColor = 'var(--' + skBlessing + ')';
            const borderStyle = isReady ? 'border: 1px solid ' + bColor + ';' : 'border: 1px solid #555;';
            const overlay = isReady ? '' : '<div style="position:absolute; top:50%; left:50%; transform:translate(-50%, -50%); font-size:1em; font-weight:bold; color:white; text-shadow: -1px -1px 0 #000, 1px -1px 0 #000;">' + sk.currentCd + '</div>';
            return '<div style="position:relative; width:28px; height:28px; border-radius:4px; background:#111; ' + borderStyle + ' ' + filterStyle + ' transition: 0.3s;"><img src="' + iconSrc + '" style="width:100%; height:100%; object-fit:contain; border-radius:3px; padding:1px;">' + overlay + '</div>';
        }).join('');

        const hpPercent = Math.max(0, (p.currentHp / p.maxHp) * 100);
        const opacity = p.isDead ? '0.3' : '1';

        // 1. 전투 무대 중앙에는 닉네임과 아바타만 렌더링 (전진 모션 대상)
        avatarHtml += `
            <div id="partyMember_${p.uiIndex}" style="opacity: ${opacity}; display:flex; flex-direction:column; align-items:center;">
                <div style="font-weight:bold; color:var(--${getJobColor(sData.blessing)}); text-shadow: -1px -1px 0 #000, 1px -1px 0 #000, -1px 1px 0 #000, 1px 1px 0 #000; font-size: 0.9em; margin-bottom: 5px;">${sData.name}</div>
                <div class="aura-avatar" style="width:85px; height:85px;">
                    ${renderAuraLayerHtml(sData)}
                    <img class="avatar-skin" src="${skinImgUrl}" style="width:85px; height:85px; object-fit:contain; filter:drop-shadow(0 0 5px rgba(255,255,255,0.2));">
                    <img id="partyEffect_${p.uiIndex}" src="" onerror="this.style.display='none'" style="position: absolute; top: 50%; left: 50%; transform: translate(-50%, -50%); width: 120px; height: 120px; object-fit: contain; pointer-events: none; display: none; z-index: 20;">
                </div>
            </div>`;

        // 2. 하단 상태창에는 3등분된 정보 카드 렌더링
        statusHtml += `
            <div id="partyStatusCard_${p.uiIndex}" style="min-width:0; background: #0F172A; border-right: ${index < 2 ? '1px solid #334155' : 'none'}; padding: 8px 10px; display: flex; flex-direction: column; justify-content: space-between; opacity: ${opacity};">
                <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:4px; gap:4px;">
                    <div style="color:var(--${getJobColor(sData.blessing)}); font-weight:bold; font-size:0.9em; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${sData.name}</div>
                    <div id="partyHpText_${p.uiIndex}" style="color:#34D399; font-weight:bold; font-size:0.78em; white-space:nowrap;">${p.currentHp} / ${p.maxHp}</div>
                </div>
                <div class="bottom-hp-track" style="margin-bottom:6px;">
                    <div id="partyHpTrail_${p.uiIndex}" class="hp-trail-fill" style="width: ${hpPercent}%;"></div>
                    <div id="partyHpBar_${p.uiIndex}" class="bottom-hp-fill-player" style="width: ${hpPercent}%;"></div>
                </div>
                <div style="display:flex; justify-content:space-between; align-items:flex-end; gap:4px;">
                    <div id="partyStatus_${p.uiIndex}" style="display:flex; gap:2px; min-height:16px; flex-wrap:wrap;"></div>
                    <div style="display:flex; gap:2px;">${skillsHtml}</div>
                </div>
            </div>`;
    });

    avatarContainer.innerHTML = avatarHtml;
    avatarContainer.style.display = 'flex';
    
    statusContainer.innerHTML = statusHtml;
    statusContainer.style.display = 'flex';
}

function updatePartyHpBars() {
    battleState.party.forEach(p => {
        const hpPercent = Math.max(0, (p.currentHp / p.maxHp) * 100);
        setHpBarWidth(
            document.getElementById(`partyHpBar_${p.uiIndex}`),
            document.getElementById(`partyHpTrail_${p.uiIndex}`),
            hpPercent
        );
        document.getElementById(`partyHpText_${p.uiIndex}`).innerText = `${p.currentHp} / ${p.maxHp}`;

        let sHtml = p.effects.map(eff => `<span>${effectIconMap[eff.type] || '✨'}</span>`).join('');
        document.getElementById(`partyStatus_${p.uiIndex}`).innerHTML = sHtml;
    });
}

function startRaidStage() {
    const d = currentRaidDungeon;

    let mId = '';
    if (currentRaidStage === 1) mId = d.mob1_id;
    else if (currentRaidStage === 2) mId = d.mob2_id;
    else if (currentRaidStage === 3) mId = d.mob3_id; // 💡 3번몹 참조 이름 주의!

    // 빈칸이거나 3계층을 넘었으면 풀클리어!
    if (!mId || String(mId).trim() === '' || currentRaidStage > 3) {
        logBattle(`🎉 <b style="color:#ffd700;">모든 계층을 정복했습니다!</b>`);
        setTimeout(() => finishRaid(true), 1500);
        return;
    }

    const targetMonster = monsterList.find(m => String(m.monster_id).trim() === String(mId).trim());
    if (!targetMonster) {
        alert(`몬스터 정보(${mId})를 찾을 수 없습니다.`); fleeBattle(); return;
    }

    battleState.monster = targetMonster;
    battleState.monsterMaxHp = Number(targetMonster.hp);
    battleState.monsterCurrentHp = battleState.monsterMaxHp;
    battleState.monsterEffects = [];
    battleState.monsterCd = 1;

    const mSkillId = targetMonster.skill_list || targetMonster.skill_id || targetMonster.skill;
    battleState.monsterSkill = mSkillId ? monsterSkillsData.find(x => String(x.skill_id) === String(mSkillId).trim()) : null;

    document.getElementById('battleTitle').innerText = `🏰 ${d.dungeon_name}`;
    const stInfo = document.getElementById('raidStageInfo');
    stInfo.style.display = 'block';
    stInfo.innerText = `[ ${currentRaidStage} 계층 ] 누적 획득 예정: ${totalRaidReward} EXP`;

    document.getElementById('battleMonsterName').innerText = targetMonster.name;
    
    // 💡 [신규] 전투 배경 자동 설정 (던전은 몬스터 난이도 비례)
    setBattleBackground(Number(targetMonster.difficulty) || 1, false);

    const mImg = document.getElementById('battleMonsterImg');
    mImg.src = targetMonster.icon_url ? targetMonster.icon_url : 'https://via.placeholder.com/120/444444/FFFFFF?text=Monster';

    const sizeMap = { 1: 120, 2: 180, 3: 240, 4: 300 };
    const finalSize = sizeMap[Number(targetMonster.size) || 2] || 120;
    mImg.style.width = finalSize + 'px'; mImg.style.height = finalSize + 'px';
    mImg.classList.add('pixelated-monster');

    renderMonsterSkillsUI();
    setHpBarWidth(
        document.getElementById('monsterHpBar'),
        document.getElementById('monsterHpTrail'),
        100
    );
    document.getElementById('monsterHpText').innerText = `HP: ${battleState.monsterMaxHp} / ${battleState.monsterMaxHp}`;

    logBattle(`[${currentRaidStage}계층] <b>${targetMonster.name}</b> 등장!`);

    if (battleState.party.every(p => p.isDead)) {
        logBattle('☠️ <b style="color:#ff4d4d;">파티 전멸...</b>');
        setTimeout(() => finishRaid(false), 2000);
        return;
    }

    document.getElementById('battleModal').style.display = 'flex';
    battleState.isAutoRunning = true;
    battleState.currentTurnIdx = 0;
    playEncounterAnim(1200, targetMonster.name);
    battleState.turnTimer = setTimeout(raidPlayerTurnAuto, 1400);
}

function raidPlayerTurnAuto() {
    if (!battleState.isAutoRunning) return;

    if (battleState.currentTurnIdx === 0) {
        if (battleState.raidRound === 5 && !battleState.sd1Logged) {
            logBattle('⚠️ <b style="color:var(--Red);">[5라운드 돌입] 광폭화 시작! (회복량 50% 감소 / 피해량 20% 증가)</b>');
            battleState.sd1Logged = true;
        } else if (battleState.raidRound === 10 && !battleState.sd2Logged) {
            logBattle('💀 <b style="color:var(--Red);">[10라운드 돌입] 한계 도달! (모든 피해량 50% 증가)</b>');
            battleState.sd2Logged = true;
        }
    }

    const sdMults = getSuddenDeathMults();
    let p = battleState.party[battleState.currentTurnIdx];

    // 💡 죽은 파티원일 경우, 턴을 스킵하되 마지막 순서라면 보스의 상태이상/쿨타임 연산은 챙겨줌!
    if (p.isDead) {
        let isRoundEnd = (battleState.currentTurnIdx >= battleState.party.length - 1);
        if (isRoundEnd) {
            processStatusEffects(false); // 보스 도트 데미지 적용
            if (battleState.monsterCurrentHp <= 0) {
                logBattle(`🎉 <b style="color:#ffd700;">상태이상으로 보스가 쓰러졌습니다!</b>`);
                battleState.isAutoRunning = false;
                setTimeout(() => handleRaidMonsterDefeat(), 1500);
                return;
            }
            // 보스 쿨타임 및 버프/디버프 턴수 깎기
            if (battleState.monsterSkill && battleState.monsterCd > 0) battleState.monsterCd--;
            battleState.monsterEffects.forEach(e => e.duration--);
            battleState.monsterEffects = battleState.monsterEffects.filter(e => e.duration > 0);
            renderMonsterSkillsUI();
        }
        nextRaidTurn(0);
        return;
    }

    battleState.party.forEach(memb => document.getElementById(`partyMember_${memb.uiIndex}`).style.borderColor = '#333');
    document.getElementById(`partyMember_${p.uiIndex}`).style.borderColor = 'var(--Highlight)';

    let canAct = true;
    let pRate = (Number(sysConfig.poison_dmg) || 5) / 100;
    let bRate = (Number(sysConfig.bleed_dmg) || 10) / 100;
    let fRate = (Number(sysConfig.burn_dmg) || 3) / 100;

    for (let i = p.effects.length - 1; i >= 0; i--) {
        let type = String(p.effects[i].type);
        if (['중독', '출혈', '화상', '저주'].includes(type)) {
            let dmg = 1;
            if (type === '중독') dmg = Math.floor(p.maxHp * pRate);
            if (type === '출혈') dmg = Math.floor(p.currentHp * bRate);
            if (type === '화상') dmg = Math.floor(p.maxHp * fRate);
            if (type === '저주') dmg = Math.floor(p.maxHp * 0.05);

            if (dmg < 1) dmg = 1;
            dmg = reduceMercenaryIncomingDamage(dmg, p.mercPassives);
            p.currentHp = Math.max(0, p.currentHp - dmg);
            logBattle(`<span style="color:#b366ff;">[${type}]</span> ${p.name} ${dmg}피해!`);
        }
        else if (['기절', '빙결', '구속', '마비'].includes(type)) {
            logBattle(`💫 <span style="color:#aaa;">${p.name} [${type}] 행동불가!</span>`);
            canAct = false;
        }
        else if (type === '재생') {
            let heal = Math.floor(p.maxHp * 0.05 * sdMults.heal);
            p.currentHp = Math.min(p.maxHp, p.currentHp + heal);
            logBattle(`✨ <span style="color:#4dff88;">[재생]</span> ${p.name} +${heal}!`);
        }
    }
    healJobPassive(p, true);
    updatePartyHpBars();

    if (p.currentHp <= 0) {
                p.isDead = true;
                document.getElementById(`partyMember_${p.uiIndex}`).style.opacity = '0.3';
                document.getElementById(`partyStatusCard_${p.uiIndex}`).style.opacity = '0.3'; // 💡 하단 카드도 죽음 표시
        logBattle(`☠️ <b style="color:#ff4d4d;">${p.name} 쓰러짐!</b>`);
        if (battleState.party.every(memb => memb.isDead)) {
            battleState.isAutoRunning = false;
            setTimeout(() => finishRaid(false), 1500); return;
        }
        setTimeout(nextRaidTurn, 1000); return;
    }

    if (!canAct) {
        p.skills.forEach(sk => { if (sk.currentCd > 0) sk.currentCd--; });
        p.effects.forEach(e => e.duration--);
        p.effects = p.effects.filter(e => e.duration > 0);
        renderPartyUI();
        setTimeout(nextRaidTurn, 1000); return;
    }

    let pAtk = p.atk; let pDef = p.def; let pLuk = p.luk;
    let mDef = Number(battleState.monster.def) || 0;

    p.effects.forEach(eff => {
        if (eff.type === '광폭화') { pAtk *= 1.2; pDef *= 0.8; }
        if (eff.type === '마력집중') pAtk *= 2.0;
        if (eff.type === '보호막') pDef = Math.floor(pDef * 1.5);
        if (['공격감소', '화상', '저주'].includes(eff.type)) pAtk *= 0.8;
        if (['방어감소', '방깎출혈', '저주'].includes(eff.type)) pDef *= 0.8;
        if (['행운감소', '저주'].includes(eff.type)) pLuk *= 0.8;
    });
    battleState.monsterEffects.forEach(eff => {
        if (['방어감소', '방깎출혈', '저주'].includes(eff.type)) mDef *= 0.8;
    });

    let usedSkill = null;
    if (!p.effects.some(e => e.type === '침묵')) {
        for (let i = 0; i < p.skills.length; i++) {
            let sk = p.skills[i];
            if (sk.currentCd === 0) {
                let finalProb = (Number(sk.base_prob) || 50) + (pLuk * (Number(sysConfig.skill_per_luk) || 0.5)) + p.relicEffects.skillProb;
                // 💡 스킬 가호 보너스 제거 (순수 base_prob + LUK + 유물 확률로만 발동)
                if ((Math.random() * 100) < finalProb) {
                    usedSkill = sk; usedSkill.currentCd = Number(usedSkill.cooldown) || 3; break;
                }
            }
        }
    } else { logBattle('💬 침묵 상태!'); }

    let hitCount = p.effects.some(e => e.type === '더블히트') ? 2 : 1;
    let effectType = '없음'; let mainSkillType = 'damage'; let multiplier = 1.0; let effectDelay = 0;
    let raidMotion = 'cast';
    const raidAttackerId = `partyMember_${p.uiIndex}`;

    if (usedSkill) {
        logBattle(`<span style="color:var(--${p.studentData.blessing || 'Highlight'});">[스킬 발동]</span> ${p.name}: ${usedSkill.name}!`);
        effectType = effectTranslator[String(usedSkill.special_effect).toLowerCase().trim()] || usedSkill.special_effect;
        mainSkillType = String(usedSkill.effect_type).toLowerCase().trim();
        multiplier = Number(usedSkill.multiplier) || Number(usedSkill.muliplier) || 1.0;
        const effectDuration = Number(usedSkill.duration) || 0;

        if (effectType === '2연격') hitCount = 2;
        if (effectType === '3연격') hitCount = 3;

        if (usedSkill.effect_url && String(usedSkill.effect_url).trim() !== '') {
            let eTime = Number(usedSkill.effect_time) || 1000;
            effectDelay = eTime;
            let isBuff = ['나', '자신', 'self', '본인', 'ally_single', 'ally_all'].includes(String(usedSkill.target_type).trim().toLowerCase()) || ['회복', '은신', '보호막', '광폭화', '마력집중', '회피증가', '재생', '더블히트'].includes(effectType) || mainSkillType === 'heal' || mainSkillType === 'buff';
            raidMotion = resolveSkillMotion(usedSkill, isBuff);

            if (raidMotion === 'melee') {
                setTimeout(() => {
                    if (battleState.isAutoRunning && !battleState.isFleeing) {
                        playSkillEffect(isBuff ? 'partyEffect_' + p.uiIndex : 'monster', usedSkill.effect_url, effectDelay, { motion: 'melee', fromId: raidAttackerId });
                    }
                }, 170);
            } else {
                playSkillEffect(isBuff ? 'partyEffect_' + p.uiIndex : 'monster', usedSkill.effect_url, effectDelay, { motion: raidMotion, fromId: raidAttackerId });
            }
        }
    }

    if (raidMotion === 'melee') {
        performMeleeStep(raidAttackerId, 'battleMonsterImg', effectDelay + (250 * hitCount));
    } else {
        // 💡 컨테이너가 뒤집히지 않고 앞으로 돌진하는 전용 애니메이션 적용
        playAnim(raidAttackerId, 'anim-raid-attack', 300);
    }

    if (usedSkill) {

        setTimeout(() => {
            if (mainSkillType === 'heal' || effectType === '회복') {
                let healAmount = 0;
                if (mainSkillType === 'heal') {
                    let baseVal = Number(usedSkill.base_value) || 0;
                    let sc = String(usedSkill.scaling_stat).toLowerCase().trim();
                    let sVal = pAtk;
                    if (sc === 'hp') sVal = p.maxHp;
                    if (sc === 'def') sVal = pDef;
                    if (sc === 'luk') sVal = pLuk;
                    healAmount = getMercenarySkillHealing(
                        baseVal + (sVal * multiplier),
                        p.mercPassives,
                        sdMults.heal
                    );
                } else {
                    healAmount = getMercenarySkillHealing(
    p.maxHp * 0.25,
    p.mercPassives,
    sdMults.heal
);
                }

                let tType = String(usedSkill.target_type).trim().toLowerCase();
                let isPartyHeal = ['ally_all', '전체', '파티'].includes(tType);

                if (isPartyHeal) {
                    battleState.party.forEach(memb => {
                        if (!memb.isDead) memb.currentHp = Math.min(memb.maxHp, memb.currentHp + healAmount);
                    });
                    logBattle(`✨ <span style="color:#4dff88;">[파티 전체 회복]</span> 파티원 체력 +${healAmount}!`);
                } else {
                    p.currentHp = Math.min(p.maxHp, p.currentHp + healAmount);
                    logBattle(`✨ <span style="color:#4dff88;">[회복]</span> ${p.name} 체력 +${healAmount}!`);
                }
                updatePartyHpBars();
            }
            if (effectType !== '없음' && !['null', '3연격', '처형', '방어관통', '회복'].includes(effectType) && effectDuration > 0) {
                let tType = String(usedSkill.target_type).trim().toLowerCase();
                let isBuffEffect = ['은신', '보호막', '광폭화', '마력집중', '회피증가', '재생', '더블히트'].includes(effectType) || ['나', '자신', 'self', '본인', 'ally_single', 'ally_all'].includes(tType);
                if (isBuffEffect) {
                    // 💡 대상이 전체 파티원일 경우
                    if (['ally_all', '전체', '파티'].includes(tType)) {
                        battleState.party.forEach(memb => {
                            if (!memb.isDead) memb.effects.push({ type: effectType, duration: effectDuration });
                        });
                        logBattle(`✨ 파티 전체에 [${effectType}] 부여!`);
                    } else {
                        // 단일 대상일 경우 시전자 본인에게 부여
                        p.effects.push({ type: effectType, duration: effectDuration });
                        logBattle(`✨ ${p.name}에게 [${effectType}] 부여!`);
                    }
                } else {
                    if ((Math.random() * 100) < ((Number(battleState.monster.luk) || 0) * 0.2) && effectType !== '강력한기절') logBattle(`🛡️ 보스가 [${effectType}] 저항!`);
                    else {
                        let actualType = (effectType === '방깎출혈') ? '출혈' : effectType;
                        battleState.monsterEffects.push({ type: actualType, duration: effectDuration });
                        if (effectType === '방깎출혈') battleState.monsterEffects.push({ type: '방어감소', duration: effectDuration });
                        logBattle(`💥 보스에게 [${effectType}] 부여!`);
                    }
                }
            }
        }, effectDelay);
    } else { logBattle(`<span style="color:#4d94ff;">[${p.name} 공격]</span>`); }

    // 타격 연산
    if (!usedSkill || (mainSkillType !== 'heal' && mainSkillType !== 'buff' && effectType !== '회복')) {
        for (let h = 1; h <= hitCount; h++) {
            setTimeout(() => {
                let isCritHit = (Math.random() * 100) < ((pLuk * (Number(sysConfig.crit_per_luk) || 0.5)) + p.relicEffects.critRate);
                if (p.effects.some(e => e.type === '은신')) { isCritHit = true; if (h === hitCount) p.effects = p.effects.filter(e => e.type !== '은신'); }

                let hitCritMult = isCritHit ? (1.5 + p.relicEffects.critDmg) : 1.0;
                let execMult = (effectType === '처형') ? 1.0 + (1 - (battleState.monsterCurrentHp / battleState.monsterMaxHp)) * 1.5 : 1.0;
                let baseDmg = usedSkill ? Math.floor(((Number(usedSkill.base_value) || 0) + (pAtk * multiplier)) * hitCritMult * execMult * sdMults.dmg) : Math.floor(pAtk * hitCritMult * sdMults.dmg);

                let fDef = (effectType === '방어관통' || effectType === 'pierce') ? 0 : mDef;
                fDef = getMercenaryEffectiveDefense(fDef, p.mercPassives);

                const defC = Number(sysConfig.def_constant) || 50;
                let finalDmg = Math.max(
                    1,
                    Math.floor(
                        baseDmg *
                        getMercenaryAttackMultiplier(p.mercPassives, !!usedSkill) *
                        (defC / (defC + fDef))
                    )
                );

                // 💡 [기믹] 철벽 방어 (주기적인 턴마다 데미지를 1로 고정)
                if (battleState.isBoss && (battleState.gimmick_type === 'shield' || battleState.gimmick_type === '철벽')) {
                    if (battleState.turnCount % Math.max(1, battleState.gimmick_value) === 0) {
                        finalDmg = 1;
                        logBattle('🛡️ <b style="color:#34D399;">[철벽] 보스가 단단한 방어막을 전개하여 피해를 최소화했습니다!</b>');
                    }
                }

                battleState.monsterCurrentHp = Math.max(0, battleState.monsterCurrentHp - finalDmg);
                logBattle(`${hitCount > 1 ? "&lt;" + h + "타&gt; " : ""}${isCritHit ? "💥치명타! " : ""}적에게 ${finalDmg} 피해!`);

                setHpBarWidth(
                    document.getElementById('monsterHpBar'),
                    document.getElementById('monsterHpTrail'),
                    (battleState.monsterCurrentHp / battleState.monsterMaxHp) * 100
                );
                document.getElementById('monsterHpText').innerText = `HP: ${battleState.monsterCurrentHp} / ${battleState.monsterMaxHp}`;
                playAnim('battleMonsterImg', 'anim-damage', 250);
            }, effectDelay + (250 * h));
        }
    }

    // 턴 마무리 및 다음으로 넘기기
    setTimeout(() => {
        if (usedSkill) p.effects = p.effects.filter(e => e.type !== '마력집중');
        p.skills.forEach(sk => { if (sk !== usedSkill && sk.currentCd > 0) sk.currentCd--; });
        p.effects.forEach(e => e.duration--);
        p.effects = p.effects.filter(e => e.duration > 0);
        renderPartyUI();

        if (battleState.monsterCurrentHp <= 0) {
            logBattle(`🎉 <b style="color:#ffd700;">${battleState.monster.name} 처치!</b>`);
            setTimeout(() => handleRaidMonsterDefeat(), 1500); return;
        }
        // 💡 다음 파티원으로 넘기지 않고 바로 보스의 반격 턴으로 연결!
        battleState.turnTimer = setTimeout(raidMonsterTurnAuto, 1000);
    }, effectDelay + (250 * hitCount) + 100);
}

// 💡 딜레이 시간을 매개변수(기본값 1000ms)로 받을 수 있도록 변경
function nextRaidTurn(delayTime = 1000) {
    if (!battleState.isAutoRunning) return;

    // 💡 보스 턴이 끝난 후 호출됨. 다음 파티원으로 인덱스 증가
    battleState.currentTurnIdx++;

    // 모든 파티원이 한 번씩 다 때렸으면 0번 파티원으로 초기화 (새로운 라운드 시작)
    if (battleState.currentTurnIdx >= battleState.party.length) {
        battleState.party.forEach(memb => document.getElementById(`partyMember_${memb.uiIndex}`).style.borderColor = '#333');
        battleState.currentTurnIdx = 0;
        battleState.raidRound++; // 💡 신규: 라운드 증가
    }

    // 다음 파티원 턴 시작 (매개변수로 받은 지연 시간 적용)
    battleState.turnTimer = setTimeout(raidPlayerTurnAuto, delayTime);
}

function raidMonsterTurnAuto() {
    if (!battleState.isAutoRunning) return;

    const sdMults = getSuddenDeathMults();

    let canAct = true;

    // 💡 보스가 3번 행동하므로, 쿨타임과 도트 데미지(독/출혈)는 1라운드(마지막 파티원 타격 후)에 딱 한 번만 깎이도록 통제!
    let isRoundEnd = (battleState.currentTurnIdx >= battleState.party.length - 1);

    if (isRoundEnd) {
        let pRate = (Number(sysConfig.poison_dmg) || 5) / 100;
        let bRate = (Number(sysConfig.bleed_dmg) || 10) / 100;
        let fRate = (Number(sysConfig.burn_dmg) || 3) / 100;

        for (let i = battleState.monsterEffects.length - 1; i >= 0; i--) {
            let type = String(battleState.monsterEffects[i].type);
            if (['중독', '출혈', '화상', '저주'].includes(type)) {
                let dmg = 1;
                if (type === '중독') dmg = Math.floor(battleState.monsterMaxHp * pRate);
                if (type === '출혈') dmg = Math.floor(battleState.monsterCurrentHp * bRate);
                if (type === '화상') dmg = Math.floor(battleState.monsterMaxHp * fRate);
                if (type === '저주') dmg = Math.floor(battleState.monsterMaxHp * 0.05);
                if (dmg < 1) dmg = 1;

                battleState.monsterCurrentHp = Math.max(0, battleState.monsterCurrentHp - dmg);
                logBattle(`<span style="color:#b366ff;">[${type}]</span> 보스가 ${dmg} 피해!`);
            }
            else if (['기절', '빙결', '구속', '마비'].includes(type)) { logBattle(`💫 보스 [${type}] 행동불가!`); canAct = false; }
            else if (type === '재생') {
                let heal = Math.floor(battleState.monsterMaxHp * 0.05);
                battleState.monsterCurrentHp = Math.min(battleState.monsterMaxHp, battleState.monsterCurrentHp + heal);
                logBattle(`✨ <span style="color:#4dff88;">[재생]</span> 보스 회복 +${heal}!`);
            }
        } // for문 끝
    } // 💡 isRoundEnd 괄호 닫기

    setHpBarWidth(
        document.getElementById('monsterHpBar'),
        document.getElementById('monsterHpTrail'),
        (battleState.monsterCurrentHp / battleState.monsterMaxHp) * 100
    );
    document.getElementById('monsterHpText').innerText = `HP: ${battleState.monsterCurrentHp} / ${battleState.monsterMaxHp}`;

    if (battleState.monsterCurrentHp <= 0) {
        logBattle(`🎉 <b style="color:#ffd700;">상태이상으로 보스가 쓰러졌습니다!</b>`);
        setTimeout(() => handleRaidMonsterDefeat(), 1500); return;
    }

    // 기절 등으로 행동 불가일 때
    if (!canAct) {
        if (battleState.monsterSkill && battleState.monsterCd > 0) battleState.monsterCd--;
        if (isRoundEnd) {
            battleState.monsterEffects.forEach(e => e.duration--);
            battleState.monsterEffects = battleState.monsterEffects.filter(e => e.duration > 0);
        }
        renderMonsterSkillsUI();
        // 💡 행동 불가여도 턴은 다음 파티원에게 정상적으로 넘김
        nextRaidTurn();
        return;
    }

    playAnim('battleMonsterImg', 'anim-attack-m', 300);

    let aliveMembers = battleState.party.filter(p => !p.isDead);
    if (aliveMembers.length === 0) return;

    let targetP = aliveMembers[Math.floor(Math.random() * aliveMembers.length)];

    let usedSkill = null;
    let mIsSilenced = battleState.monsterEffects.some(e => e.type === '침묵');
    if (battleState.monsterSkill && !mIsSilenced) {
        if (battleState.monsterCd <= 0) {
            let mSk = battleState.monsterSkill;
            if ((Math.random() * 100) < (Number(mSk.base_prob) || 50)) {
                usedSkill = mSk; battleState.monsterCd = Number(usedSkill.cooldown) || 3;
            } else {
                // 스킬 대기 메시지는 스팸 방지를 위해 1라운드에 1번만 출력
                if (isRoundEnd) logBattle(`<span style="color:#888; font-size:0.8em;">(보스 스킬 대기 중...)</span>`);
            }
        } else {
            // 💡 쿨타임은 매 몬스터 턴마다 깎임
            battleState.monsterCd--;
        }
        renderMonsterSkillsUI();
    } else if (mIsSilenced) logBattle('💬 침묵 상태!');

    let mAtk = Number(battleState.monster.atk) || 0;
    battleState.monsterEffects.forEach(eff => { if (eff.type === '광폭화') mAtk *= 1.2; if (['공격감소', '저주'].includes(eff.type)) mAtk *= 0.8; });

    let effectDelay = 0; let baseDmg = 0; let effectType = '없음'; let isAoE = false;
    const isCrit = (Math.random() * 100) < 10;
    const critMult = isCrit ? 1.5 : 1.0;
    let critText = isCrit ? "💥크리티컬! " : "";

    if (usedSkill) {
        logBattle(`<span style="color:#ffdb4d;">[보스 스킬 발동]</span> ${usedSkill.name}! ${critText}`);
        const rawSpecial = String(usedSkill.special_effect || '없음').toLowerCase().trim();
        effectType = effectTranslator[rawSpecial] || usedSkill.special_effect;
        if (['none', 'null', 'undefined', '없음', '', 'false'].includes(String(effectType).toLowerCase())) {
            effectType = '없음';
        }
        if (['전체', 'all', 'enemy_all'].includes(String(usedSkill.target_type).toLowerCase().trim())) isAoE = true;

        if (usedSkill.effect_url && String(usedSkill.effect_url).trim() !== '') {
            effectDelay = Number(usedSkill.effect_time) || 1000;
            let isBuff = ['광폭화', '재생', '보호막'].includes(effectType);
            let rmMotion = resolveSkillMotion(usedSkill, isBuff);
            playSkillEffect(isBuff ? 'monster' : 'partyEffect_' + targetP.uiIndex, usedSkill.effect_url, effectDelay, { flip: !isBuff, motion: rmMotion, fromId: 'battleMonsterImg' });
        }

        setTimeout(() => {
            if (['광폭화', '재생'].includes(effectType)) {
                battleState.monsterEffects.push({ type: effectType, duration: Number(usedSkill.duration) || 0 });
                logBattle(`🔥 보스가 [${effectType}] 상태가 됨!`);
            }
        }, effectDelay);

        if (effectType === '체력비례피해') baseDmg = 9999;
        else baseDmg = Math.floor(mAtk * (Number(usedSkill.multiplier) || Number(usedSkill.muliplier) || 1.5) * critMult * sdMults.dmg);
    } else {
        logBattle(`<span style="color:#ff4d4d;">[보스의 공격]</span> ${critText}`);
        baseDmg = Math.floor(mAtk * critMult * sdMults.dmg);
    }

    // 타격 적용 (광역 or 단일)
    setTimeout(() => {
        let targets = isAoE ? aliveMembers : [targetP];

        targets.forEach(p => {
            let pDef = p.def; let pLuk = p.luk;
            p.effects.forEach(eff => {
                if (eff.type === '보호막') pDef = Math.floor(pDef * 1.5);
                if (eff.type === '행운감소') pLuk *= 0.8;
                if (['방깎출혈', '방어감소', '저주'].includes(eff.type)) pDef *= 0.8;
            });

            let dodgeRate = (pLuk * 0.2) + p.relicEffects.dodge;
            if (p.effects.some(e => e.type === '회피증가')) dodgeRate += 40;

            if (p.purpleDodgeActive) {
                logBattle(`🟣 <b style="color:#d966ff;">${p.name}, 장막 방어!</b>`); p.purpleDodgeActive = false;
            } else if (p.effects.some(e => e.type === '은신')) {
                logBattle(`🌫️ <span style="color:#aaa;">${p.name}, 은신 회피!</span>`);
            } else if ((Math.random() * 100) < dodgeRate) {
                logBattle(`💨 <span style="color:#4dff88;">${p.name} 회피!</span>`);
            } else {
                // 💡 [수정] 레이드 보스 스킬에 '처형' 기믹 추가 적용
                let fDef = (effectType === '방어관통' || effectType === 'pierce') ? 0 : pDef;
                let execMult = (effectType === '처형' || effectType === 'execution') ? 1.0 + (1 - (p.currentHp / p.maxHp)) * 1.5 : 1.0;
                let currentBaseDmg = Math.floor(baseDmg * execMult);
                const defC = Number(sysConfig.def_constant) || 50;

                let finalDmg = effectType === '체력비례피해' ? Math.floor(p.maxHp * 0.2 * sdMults.dmg) : Math.max(1, Math.floor(currentBaseDmg * (defC / (defC + fDef))));
                finalDmg = reduceMercenaryIncomingDamage(
                    finalDmg,
                    p.mercPassives
                );

                p.currentHp = Math.max(0, p.currentHp - finalDmg);
                logBattle(`${p.name}에게 ${finalDmg} 피해!`);

                // 💡 컨테이너가 뒤집히지 않도록 반전이 없는 기본 anim-damage 적용
                playAnim(`partyMember_${p.uiIndex}`, 'anim-damage', 400);

                if (effectType === '흡혈' || effectType === '맹독흡혈') {
                    let heal = Math.floor(finalDmg * 0.5 * sdMults.heal);
                    battleState.monsterCurrentHp = Math.min(battleState.monsterMaxHp, battleState.monsterCurrentHp + heal);
                    logBattle(`🩸 보스가 체력을 ${heal} 흡수했습니다!`);
                    updateHpBars();
                }
            }

            if (p.currentHp <= 0) {
                p.isDead = true;
                document.getElementById(`partyMember_${p.uiIndex}`).style.opacity = '0.3';
                document.getElementById(`partyStatusCard_${p.uiIndex}`).style.opacity = '0.3'; // 💡 하단 카드도 죽음 표시
                logBattle(`☠️ <b style="color:#ff4d4d;">${p.name} 쓰러짐!</b>`);
            }
        });

        updatePartyHpBars();

        if (battleState.party.every(memb => memb.isDead)) {
            logBattle('☠️ <b style="color:#ff4d4d;">파티가 전멸했습니다... (레이드 실패)</b>');
            battleState.isAutoRunning = false; setTimeout(() => finishRaid(false), 2000);
        } else {
            // 💡 라운드 종료 시에만 보스 디버프 턴수 감소
            if (isRoundEnd) {
                battleState.monsterEffects.forEach(e => e.duration--);
                battleState.monsterEffects = battleState.monsterEffects.filter(e => e.duration > 0);
            }
            // 💡 보스 턴 종료 후 다음 파티원에게 턴을 넘김
            nextRaidTurn();
        }
    }, effectDelay + 150);
}

function handleRaidMonsterDefeat() {
    if (battleState.isFleeing) return;

    battleState.isAutoRunning = false;
    clearTimeout(battleState.turnTimer);

    // 💡 [몬스터 도감] 레이드 몬스터 처치 성공 시 도감에 누적 기록 (처치 횟수용)
    if (battleState.monster) {
        const mId = battleState.monster.monster_id || battleState.monster.boss_id;
        if (mId) {
            const rawMonsters = String(currentStudent.monster_data || "").replace(/!/g, '');
            let myMonsters = rawMonsters ? rawMonsters.split(',').map(x => x.trim()).filter(Boolean) : [];
            myMonsters.push(mId);
            currentStudent.monster_data = "!" + myMonsters.join(',');
            patchFirebaseStudentFields(currentStudent.name, { monster_data: currentStudent.monster_data });
        }
    }

    // 💡 [개편] 골드 대신 경험치 누적 (몬스터 난이도 비례)
    const star = Number(battleState.monster.difficulty) || 1;
    const expGain = battleState.monster.name.includes('[보스]') ? (star * 30) : (star * 10);
    totalRaidReward += expGain; // totalRaidReward를 이제 경험치 누적용으로 사용합니다!

    const perPersonExp = Math.max(1, Math.floor(totalRaidReward / (raidParty.length || 3)));
    document.getElementById('raidStageInfo').innerText = `[ ${currentRaidStage} 계층 클리어! ] 1인당: ${perPersonExp} EXP (파티 누적: ${totalRaidReward})`;

    showUiConfirm(
        `🎉 ${currentRaidStage}계층 토벌 성공!`,
        `획득 예정 경험치: <b style="color:#60A5FA;">1인당 ${perPersonExp} EXP</b> <span style="font-size:0.8em; color:var(--TextSub);">(파티 총합 ${totalRaidReward} EXP의 1/3 분할)</span><br><br>다음 계층으로 나아가시겠습니까?<br><span style="color:#ff4d4d; font-size:0.8em;">(전멸 시 보상을 잃고 탐험 기회가 차감됩니다. 현재 체력 유지)</span>`,
        "proceedToNextRaidStage()"
    );

    // "취소" 버튼의 기능을 "탈출(수령)"으로 덮어씌움
    const btns = document.getElementById('uiPopupButtons').getElementsByTagName('button');
    if (btns.length > 0) {
        btns[0].innerText = "포기하고 현재 보상만 획득";
        btns[0].style.background = "#42B3A4";
        btns[0].onclick = function () { closeUiPopup(); finishRaid(true); };
    }
}

function proceedToNextRaidStage() {
    currentRaidStage++;
    startRaidStage();
}

async function finishRaid(isSuccess) {
    if (battleState.isFleeing) return;
    document.getElementById('battleModal').style.display = 'none';

    if (!isSuccess) {
        pushFirebaseLog('common', {
            time: new Date().toISOString(),
            name: currentStudent.name,
            category: "파티 던전",
            content: `${currentRaidDungeon ? currentRaidDungeon.dungeon_name : '던전'} (${raidParty.join(', ')}) -> ${currentRaidStage}계층에서 전멸 실패 💀`
        });

        // 입장 시 이미 3명 모두의 횟수가 원자적으로 확정되었으므로 추가 저장 불필요
        showUiAlert(
            "💀 던전 탐험 실패",
            "파티가 전멸하여 보상을 얻지 못했습니다...<br><br><span style='color:var(--TextPoint); font-size:0.9em;'>(참여한 파티원 전원의 탐험 기회가 1 차감됩니다.)</span>",
            "renderDashboard()"
        );

        return;
    }

    if (battleState.raidRewardSaving) return;
    battleState.raidRewardSaving = true;

    showGlobalLoading("🏆 던전 탐험 보상 정산 및 저장 중...");

    let isFullClear = false;
    const d = currentRaidDungeon;

    let nextMobId =
        currentRaidStage === 1
            ? d.mob2_id
            : (currentRaidStage === 2 ? d.mob3_id : null);

    if (
        !nextMobId ||
        String(nextMobId).trim() === '' ||
        currentRaidStage > 3
    ) {
        isFullClear = true;
    }

    const rewardBoxId = d.reward_box || "";
    const boxData = lootBoxesData.find(b => b.box_id === rewardBoxId);
    const boxName = boxData ? boxData.box_name : "전리품 상자";

    const sharedRaidExp = Math.max(
        1,
        Math.floor(totalRaidReward / (raidParty.length || 3))
    );

    let msg =
        `획득 경험치: <b style="color:var(--Highlight);">1인당 ${sharedRaidExp} EXP</b> ` +
        `<span style="font-size:0.8em; color:var(--TextSub);">(파티 총합 ${totalRaidReward} EXP의 1/3)</span><br>`;

    const boxToGive = isFullClear ? boxName : "";

    if (isFullClear) {
        msg +=
            `획득 전리품: <b style="color:var(--TextGold);">${boxName}</b> (전원 지급)` +
            `<br><br><span style="color:var(--Green); font-size:0.85em; font-weight:bold;">(가방에서 상자를 열어 보상을 확인하세요!)</span>`;
    } else {
        msg +=
            `<span style="color:var(--TextLock); font-size:0.8em;">(중도 포기하여 전리품 상자는 지급되지 않습니다.)</span><br><br>`;
    }

    const expMax = Number(sysConfig.exp_max) || 200;
    const pointsPerLevel = Number(sysConfig.points_per_level) || 3;
    const partyNames = battleState.party.map(p => String(p.name).trim());

    try {
        const leveledUpMembers = [];
        // 🛡️ [중복 방지 강화] 입장 시 발급된 정산 ID가 없으면 임의 생성하지 않고 안전 중단
        if (!battleState.raidSessionId) {
            throw new Error("유효한 레이드 세션 ID가 없어 보상을 확정할 수 없습니다.");
        }
        const currentRaidSessionId = battleState.raidSessionId;

        // 🛡️ 파티원 3명 각각 원자 트랜잭션 + 세션 검증 (중복 지급 차단 및 미지급 안전 복구)
        await Promise.all(
            partyNames.map(async sName => {
                await runStudentAtomicTransaction(sName, student => {
                    // 🛡️ 이미 해당 레이드 보상을 받은 학생이면 중복 지급 중단
                    let processedRaids = student.processed_raids || {};
                    if (processedRaids[currentRaidSessionId]) {
                        return { alreadyProcessed: true };
                    }

                    const previousLevel = Number(student.level) || 1;
                    let curLv = previousLevel;
                    let curExp = (Number(student.exp) || 0) + sharedRaidExp;
                    let curLp = Number(student.level_points) || 0;

                    while (curExp >= expMax) {
                        curExp -= expMax;
                        curLv += 1;
                        curLp += pointsPerLevel;
                    }

                    if (curLv > previousLevel) {
                        leveledUpMembers.push(`${student.name}(Lv.${curLv})`);
                    }

                    let items = student.inventory ? String(student.inventory).split(',').map(x => x.trim()).filter(Boolean) : [];
                    if (boxToGive) {
                        items.push(boxToGive);
                    }

                    // 세션 기록 누적 (최대 15개 보관)
                    processedRaids[currentRaidSessionId] = Date.now();
                    const raidKeys = Object.keys(processedRaids);
                    if (raidKeys.length > 15) {
                        delete processedRaids[raidKeys[0]];
                    }

                    student.exp = curExp;
                    student.level = curLv;
                    student.level_points = curLp;
                    student.inventory = items.join(',');
                    student.processed_raids = processedRaids;

                    return {};
                });
            })
        );

        if (leveledUpMembers.length > 0) {
            msg +=
                `<br><br>🎊 <b>레벨업 달성:</b> ` +
                `<span style="color:var(--Highlight); font-weight:bold;">${leveledUpMembers.join(', ')}</span>`;
        }

        pushFirebaseLog('common', {
            time: new Date().toISOString(),
            name: currentStudent.name,
            category: "파티 던전",
            content:
                `${d.dungeon_name} (${raidParty.join(', ')}) -> 1인당 ${sharedRaidExp} EXP` +
                (boxToGive ? ` / [${boxToGive}] 지급` : '')
        });

        hideGlobalLoading();

        showUiAlert(
            "🏆 던전 탐험 보상 획득",
            msg,
            "renderDashboard()"
        );
    } catch (err) {
        battleState.raidRewardSaving = false;

        hideGlobalLoading();

        showUiAlert(
            "❌ 정산 오류",
            "레이드 보상을 저장하지 못했습니다: " + err.message,
            "renderDashboard()"
        );
    }
}

// ==========================================
// 💀 보스전 시스템
// ==========================================
if (typeof window.bossList === 'undefined') {
    window.bossList = [];
}

function openBossSelection() {
    if (!checkFeatureLock('boss', '1:1 보스 도전', 2)) return;
    const subModal = document.getElementById('subModal');
    const subBody = document.getElementById('subModalBody');

    subModal.querySelector('.modal-content').style.background = '#1E1B4B';
    subModal.querySelector('.modal-content').style.borderColor = '#A78BFA';

    let html = '<h2 style="color:#A78BFA; margin-bottom: 5px;">💀 보스 레이드</h2>' +
        '<p style="color:#CBD5E1; font-size:0.9em;">주간 보스 도전 기회 1회와 보스 도전권 1장을 함께 소모하여 강력한 보스에게 도전합니다.</p>' +
        '<div class="stage-container">';

    (bossList || []).forEach(b => {
        // 💡 [신규] 분기(phase) 체크: 현재 분기 이하의 보스만 출현
        if (!isItemPhaseUnlocked(b)) return;
        const stars = '💀'.repeat(Number(b.difficulty) || 1);
        html += `
                    <div class="monster-card" style="border-color:#A78BFA; background:#312E81;">
                        <div class="stars">${stars}</div>
                        <img src="${b.icon_url || ''}" style="width:100px; height:100px; object-fit:contain; margin-bottom:10px;">
                        <h4 style="margin: 5px 0; color: white;">${b.name}</h4>
                        <div style="font-size: 0.8em; color: #ddd; margin-bottom: 10px;">HP: ${b.hp} | ATK: ${b.atk}</div>
                        <button class="small-btn" style="width: 100%; background:#8B5CF6; color: white;" onclick="checkBossEntry('${b.boss_id}')">보스 도전</button>
                    </div>`;
    });

    html += '</div><button style="margin-top:20px; width:100%; padding:12px; border-radius:10px; border:none; background:#444; color:white;" onclick="closeSubModal()">닫기</button>';
    subBody.innerHTML = html;
    subModal.style.display = 'flex';
}

function checkBossEntry(bossId) {
    const boss = bossList.find(b => String(b.boss_id).trim() === String(bossId).trim());
    if (!boss) return alert("보스 정보를 찾을 수 없습니다.");

    // 🩹 1. penalty_end_time 직관적 비교 기반 보스방 패널티 점검
    if (currentStudent.penalty_end_time) {
        const penaltyEndTime = Number(currentStudent.penalty_end_time);
        const now = new Date().getTime();
        if (now < penaltyEndTime) {
            const remainMs = penaltyEndTime - now;
            const remainH = Math.floor(remainMs / (1000 * 60 * 60));
            const remainM = Math.floor((remainMs % (1000 * 60 * 60)) / (1000 * 60));

            const isFleePenalty = remainMs <= (2 * 60 * 60 * 1000);
            const penaltyTitle = isFleePenalty ? '🏃 후퇴 후 재정비 중' : '🩹 중상 (회복 중)';
            showUiAlert(penaltyTitle, '부상 또는 패널티로 인해 회복 중입니다.<br>완치되기 전에는 보스에게 도전할 수 없습니다!<br><br><span style="color:var(--TextPoint); font-weight:bold; font-size:1.2em;">남은 시간: ' + remainH + '시간 ' + remainM + '분</span>', '');
            return;
        }
    }

    const maxWeeklyBoss = Number(sysConfig.max_weekly_boss) || 3;
    const currentBossChance = currentStudent.weekly_boss !== undefined ? Number(currentStudent.weekly_boss) : maxWeeklyBoss;

    if (currentBossChance <= 0) {
        showUiAlert("🚫 도전 불가", "이번 주 보스 도전 기회를 모두 소진했습니다.<br><br><span style='font-size:0.9em; color:var(--TextSub);'>상점에서 <b style='color:var(--Highlight);'>보스 도전기회 추가 티켓</b>을 구매해 사용하면 1회 회복할 수 있습니다.</span>", "");
        return;
    }

    const bossGrade = String(boss.require || boss.Require || '하급').trim();
    const reqTicket = bossGrade + ' 보스 도전권';

    const rawInv = String(currentStudent.inventory || "");
    let items = rawInv ? rawInv.split(',').map(x => x.trim()).filter(Boolean) : [];
    const ticketIdx = items.indexOf(reqTicket);

    if (ticketIdx === -1) {
        showUiAlert("🚫 도전 불가", "가방에 <b style='color:var(--Red);'>" + reqTicket + "</b>이(가) 없습니다!<br>상점에서 구매 후 도전하세요.", "");
        return;
    }

    showUiConfirm(
        "💀 보스 레이드 입장",
        "보스 <b style='color:var(--Red);'>" + boss.name + "</b>에게 도전하시겠습니까?<br><br><span style='color:var(--Highlight); font-weight:bold;'>※ 입장 시 주간 보스 도전 기회 1회와 [" + reqTicket + "] 1장이 즉시 소모됩니다.</span>",
        "startBossBattle('" + bossId + "', 'ticket')"
    );
}

async function startBossBattle(bossId, type) {
    const boss = bossList.find(b => String(b.boss_id).trim() === String(bossId).trim());
    if (!boss) return alert("보스 정보를 찾을 수 없습니다.");

    battleState.bossEntryType = type;

    const bossGrade = String(boss.require || boss.Require || '하급').trim();
    const reqTicket = bossGrade + ' 보스 도전권';
    const maxBoss = Number(sysConfig.max_weekly_boss) || 3;

    const curBoss = (currentStudent.weekly_boss !== undefined && currentStudent.weekly_boss !== "")
        ? Number(currentStudent.weekly_boss)
        : maxBoss;

    if (curBoss <= 0) {
        showUiAlert("🚫 도전 불가", "이번 주 보스 도전 기회를 모두 소진했습니다.", "renderDashboard()");
        return;
    }

    const rawInv = String(currentStudent.inventory || "");
    let items = rawInv ? rawInv.split(',').map(x => x.trim()).filter(Boolean) : [];
    const ticketIdx = items.indexOf(reqTicket);

    if (ticketIdx === -1) {
        showUiAlert("🚫 도전 불가", "가방에 <b style='color:var(--Red);'>" + reqTicket + "</b>이(가) 없습니다!", "renderDashboard()");
        return;
    }

    showGlobalLoading("💀 보스 레이드 입장 처리 중...");

    try {
        const tx = await runStudentAtomicTransaction(currentStudent.name, student => {
            const maxBossSetting = Number(sysConfig.max_weekly_boss) || 3;
            const currentBossCount = (student.weekly_boss !== undefined && student.weekly_boss !== "")
                ? Number(student.weekly_boss)
                : maxBossSetting;

            if (currentBossCount <= 0) {
                return { abort: true, code: 'NO_BOSS_CHANCE' };
            }

            // 서버의 최신 인벤토리에서 티켓을 찾아 1장 소모 (로컬 메모리 덮어쓰기 방어)
            const rawInv = String(student.inventory || "");
            let invList = rawInv ? rawInv.split(',').map(x => x.trim()).filter(Boolean) : [];
            const idx = invList.indexOf(reqTicket);

            if (idx === -1) {
                return { abort: true, code: 'NO_TICKET' };
            }

            invList.splice(idx, 1);
            student.weekly_boss = currentBossCount - 1;
            student.inventory = invList.join(',');

            return {};
        });

        hideGlobalLoading();

        if (!tx.committed) {
            if (tx.result.code === 'NO_BOSS_CHANCE') {
                showUiAlert("🚫 도전 불가", "이번 주 보스 도전 기회를 모두 소진했습니다.", "renderDashboard()");
            } else {
                showUiAlert("🚫 도전 불가", "가방에 <b style='color:var(--Red);'>" + reqTicket + "</b>이(가) 없습니다!", "renderDashboard()");
            }
            return;
        }

        closeSubModal();
        await enterBattle(bossId, true);
    } catch (err) {
        hideGlobalLoading();
        await syncFreshCurrentStudent(true);
        showUiAlert("❌ 입장 오류", "보스전 입장 처리에 실패했습니다: " + err.message, "renderDashboard()");
    }
}

function checkAndStartTower() {
    if (!checkFeatureLock('tower', '도전의 탑', 2)) return;
    const maxTower = Number(sysConfig.max_weekly_tower) || 1;
    const weeklyTower = (currentStudent.weekly_tower !== undefined && currentStudent.weekly_tower !== "") ? Number(currentStudent.weekly_tower) : maxTower;
    if (weeklyTower <= 0) {
        showUiAlert('🚫 입장 불가', '이번 주 도전의 탑 기회를 모두 소진했습니다.<br><span style="font-size:0.8em; color:var(--TextSub);">(매주 월요일 자정 초기화)</span>', '');
        return;
    }
    showUiConfirm("🗼 도전의 탑", "도전의 탑은 쉴 틈 없이 23층까지 진행되는 서바이벌입니다.<br>도중에 패배하거나 이탈하면 즉시 정산됩니다.<br><br>도전하시겠습니까?", "startTower()");
}

async function startTower() {
    // 🛡️ 도전의 탑 입장 횟수만 핀포인트(단독) 차감
    const maxTower = Number(sysConfig.max_weekly_tower) || 1;
    const curTower = (currentStudent.weekly_tower !== undefined && currentStudent.weekly_tower !== "")
        ? Number(currentStudent.weekly_tower)
        : maxTower;

    if (curTower <= 0) {
        showUiAlert('🚫 입장 불가', '이번 주 도전의 탑 기회를 모두 소진했습니다.', 'renderDashboard()');
        return;
    }

    showGlobalLoading("🗼 도전의 탑 입장 처리 중...");
    try {
        const tx = await runStudentAtomicTransaction(currentStudent.name, student => {
            const maxTowerSetting = Number(sysConfig.max_weekly_tower) || 1;
            const curT = (student.weekly_tower !== undefined && student.weekly_tower !== "")
                ? Number(student.weekly_tower)
                : maxTowerSetting;

            if (curT <= 0) {
                return { abort: true, code: 'NO_TOWER' };
            }

            student.weekly_tower = curT - 1;
            return {};
        });

        hideGlobalLoading();

        if (!tx.committed) {
            showUiAlert('🚫 입장 불가', '이번 주 도전의 탑 기회를 모두 소진했습니다.', 'renderDashboard()');
            return;
        }
    } catch (err) {
        hideGlobalLoading();
        await syncFreshCurrentStudent(true);
        showUiAlert("❌ 입장 오류", "도전의 탑 입장 처리에 실패했습니다: " + err.message, "renderDashboard()");
        return;
    }

    battleState.isTower = true;
    battleState.isRaid = false;
    battleState.isWorldBoss = false;

    // 새로운 도전을 시작하므로 이전 정산 잠금을 초기화합니다.
    battleState.towerRewardSaving = false;

    battleState.towerSessionId = 'TOWER_' + Date.now() + '_' + Math.random().toString(36).substring(2, 7);
    battleState.towerFloor = 1;
    battleState.towerBossCount = 0;
    battleState.towerMonsterIds = [];

    document.getElementById('singlePlayerContainer').style.display = 'block';
    document.getElementById('partyPlayerContainer').style.display = 'none';

    // 레이드에서 숨겼던 싱글 하단 3칸을 다시 표시합니다.
    document.getElementById('bottomSingleAllies').style.display = 'grid';
    document.getElementById('bottomPartyStatus').style.display = 'none';

    document.getElementById('raidStageInfo').style.display = 'block';

    const pStats = getPlayerTotalStats();

    battleState.isFleeing = false;
    battleState.turnCount = 1;

    // 💡 가호 보너스가 계산되기 전 스탯 임시 변수 할당
    const jobKey = String(currentStudent.blessing).trim();
    const { hp: baseHp, atk: baseAtk, def: baseDef, luk: baseLuk } =
        getJobCombatStats(pStats, jobKey);

    // 💡 최종 체력 계산 및 세션 데이터 주입
    const hpPerPoint = Number(sysConfig.hp_per_point) || 10;
    battleState.playerMaxHp = baseHp * hpPerPoint;
    battleState.playerCurrentHp = battleState.playerMaxHp;

    battleState.playerAtk = baseAtk;
    battleState.playerDef = baseDef;
    battleState.playerLuk = baseLuk;

    battleState.purpleDodgeActive = (jobKey === 'Purple' || jobKey === '보라색' || jobKey === 'SHADOW');

    battleState.relicEffects = { dodge: 0, critRate: 0, critDmg: 0, regen: 0, skillProb: 0, goldMult: 0 };
    [currentStudent.relic_1, currentStudent.relic_2].forEach(rid => {
        if (rid && rid !== 'null' && rid !== 'false') {
            const r = relicsData.find(x => String(x.relic_id) === String(rid));
            if (r) {
                const t = String(r.effect_type).toLowerCase();
                const v = Number(r.value) || 0;
                if (t === 'dodge_up') battleState.relicEffects.dodge += v * 100;
                if (t === 'crit_up') battleState.relicEffects.critRate += v * 100;
                if (t === 'crit_dmg') battleState.relicEffects.critDmg += v;
                if (t === 'hp_regen') battleState.relicEffects.regen += v;
                if (t === 'skill_prob') battleState.relicEffects.skillProb += v * 100;
                if (t === 'gold_up') battleState.relicEffects.goldMult += v;
            }
        }
    });

    // 학생별 동료 옵션을 이번 전투에 한 번만 합산합니다.
    applyMercenaryCombatPassives(currentStudent, battleState);
    applyJobCombatPassives(currentStudent, battleState);

    const currentSkinId = currentStudent.equipped_skin || 'HD001';
    const skinObj = skinsData.find(x => String(x.skin_id) === String(currentSkinId));
    const pImgSrc = (skinObj && skinObj.skin_url) ? skinObj.skin_url : 'https://drive.google.com/thumbnail?id=1uoFPxFfpUaxE3eZCbrVU8oEvQLyQTg9b&sz=w200';
    document.getElementById('battlePlayerImg').src = pImgSrc;
    updateBattleAura();

    const pNameEl = document.getElementById('battlePlayerName');
    pNameEl.innerText = currentStudent.name;
    pNameEl.style.color = `var(--${getJobColor(currentStudent.blessing)})`;
    pNameEl.style.textShadow = '-1px -1px 0 #000, 1px -1px 0 #000, -1px 1px 0 #000, 1px 1px 0 #000';

    document.getElementById('battleLog').innerHTML = '';
    setupPlayerSkills();

    loadTowerFloor();
}

function loadTowerFloor() {
    let isBoss = false;
    let targetMonster = null;
    let f = battleState.towerFloor;

    let nIdx = 0;
    if (f <= 7) nIdx = f - 1;
    else if (f === 8) { isBoss = true; targetMonster = bossList[0] || bossList[bossList.length - 1]; }
    else if (f <= 12) nIdx = f - 2;
    else if (f === 13) { isBoss = true; targetMonster = bossList[1] || bossList[bossList.length - 1]; }
    else if (f <= 17) nIdx = f - 3;
    else if (f === 18) { isBoss = true; targetMonster = bossList[2] || bossList[bossList.length - 1]; }
    else if (f <= 23) nIdx = f - 4;

    if (!isBoss) {
        targetMonster = monsterList[Math.min(nIdx, monsterList.length - 1)];
    }

    if (!targetMonster) {
        showUiAlert("오류", "몬스터 정보를 불러올 수 없습니다.", "renderDashboard()");
        return;
    }

    if ([5, 10, 15, 20].includes(f)) {
        let heal = Math.floor((battleState.playerMaxHp - battleState.playerCurrentHp) * 0.3);
        if (heal > 0) {
            battleState.playerCurrentHp += heal;
            updateHpBars();
            showUiAlert("✨ 회복의 샘", f + "층에 도달하여 잃은 체력의 30%(" + heal + ")를 회복했습니다!", "setupTowerBattleStage()");
            battleState.tempMonsterForTower = targetMonster;
            battleState.tempIsBossForTower = isBoss;
            return;
        }
    }

    battleState.tempMonsterForTower = targetMonster;
    battleState.tempIsBossForTower = isBoss;
    setupTowerBattleStage();
}

function setupTowerBattleStage() {
    let targetMonster = battleState.tempMonsterForTower;
    let isBoss = battleState.tempIsBossForTower;

    battleState.isBoss = isBoss;
    battleState.gimmick_type = isBoss ? String(targetMonster.gimmick_type || '없음').trim().toLowerCase() : '없음';
    battleState.gimmick_value = isBoss ? Number(targetMonster.gimmick_value) || 0 : 0;
    battleState.turnCount = 1;

    battleState.monster = targetMonster;
    battleState.monsterMaxHp = Number(targetMonster.hp);
    battleState.monsterCurrentHp = battleState.monsterMaxHp;

    battleState.playerEffects = [];
    battleState.monsterEffects = [];
    battleState.monsterCd = 1;

    const mSkillId = targetMonster.skill_list || targetMonster.skill_id || targetMonster.skill;
    battleState.monsterSkill = mSkillId ? monsterSkillsData.find(x => String(x.skill_id) === String(mSkillId).trim()) : null;

    document.getElementById('battleTitle').innerText = '🗼 도전의 탑 ' + battleState.towerFloor + '층';
    const stInfo = document.getElementById('raidStageInfo');
    stInfo.style.display = 'block';
    stInfo.innerText = '[수문장: ' + targetMonster.name + ']';

    document.getElementById('battleMonsterName').innerText = targetMonster.name;
    
    // 💡 [신규] 전투 배경 자동 설정
    setBattleBackground(Number(targetMonster.difficulty) || 1, isBoss);

    const mImg = document.getElementById('battleMonsterImg');
    mImg.src = targetMonster.icon_url ? targetMonster.icon_url : 'https://via.placeholder.com/120/444444/FFFFFF?text=Monster';

    const sizeMap = { 1: 120, 2: 180, 3: 240, 4: 300 };
    const mSize = Number(targetMonster.size) || 2;
    const finalSize = sizeMap[mSize] || 120;
    mImg.style.width = finalSize + 'px';
    mImg.style.height = finalSize + 'px';
    mImg.width = 64;
    mImg.height = 64;
    mImg.classList.add('pixelated-monster');

    renderMonsterSkillsUI();
    updateHpBars();

    logBattle('🗼 <b>' + battleState.towerFloor + '층</b> 진입! [' + targetMonster.name + '] 등장!');

    document.getElementById('battleModal').style.display = 'flex';
    battleState.isAutoRunning = true;
    playEncounterAnim(650, targetMonster.name);
    battleState.turnTimer = setTimeout(playerTurnAuto, 750);
}

function handleTowerMonsterDefeat() {
    let mId = battleState.monster.monster_id || battleState.monster.boss_id;
    if (mId) battleState.towerMonsterIds.push(mId);

    if (battleState.isBoss) {
        battleState.towerBossCount++;
    }

    if (battleState.towerFloor >= 23) {
        endTowerAndReward(true);
    } else {
        battleState.towerFloor++;
        loadTowerFloor();
    }
}

function handleTowerPlayerDefeat() {
    endTowerAndReward(false);
}

async function endTowerAndReward(isMaxClear = false) {
    if (battleState.towerRewardSaving) return;
    battleState.towerRewardSaving = true;

    battleState.isAutoRunning = false;
    clearTimeout(battleState.turnTimer);
    document.getElementById('battleModal').style.display = 'none';

    let clearedFloors =
        battleState.towerFloor -
        (battleState.playerCurrentHp > 0 && isMaxClear ? 0 : 1);

    if (isMaxClear && battleState.playerCurrentHp > 0) {
        clearedFloors = 23;
    }

    let validBossCount = 0;

    if (clearedFloors >= 8) validBossCount++;
    if (clearedFloors >= 13) validBossCount++;
    if (clearedFloors >= 18) validBossCount++;

    const rmAmount =
        (Math.floor(clearedFloors / 2) * 10) +
        (validBossCount * 30);

    const realCurrency =
        sysConfig.currency_name || '티';

    let msg =
        `당신의 이번 주 최고 기록은 <b>${clearedFloors}층</b>입니다!<br>`;

    if (rmAmount > 0) {
        msg +=
            `<br>보상: <b style="color:var(--Highlight);">[현실 재화] ${rmAmount}${realCurrency} 교환권</b>`;
    } else {
        msg +=
            `<br><span style="color:var(--TextSub);">아쉽게도 보상을 획득하지 못했습니다.</span>`;
    }

    showGlobalLoading("🗼 도전의 탑 결과 저장 중...");

    const currentTowerSessionId = battleState.towerSessionId || ('TOWER_' + Date.now() + '_' + Math.random().toString(36).substring(2, 7));

    try {
        // 🛡️ [원자 트랜잭션 전환] 서버 최신 인벤토리/최고층/도감 데이터를 기준으로 충돌 없이 안전 정산
        const tx = await runStudentAtomicTransaction(currentStudent.name, student => {
            let processedTowers = student.processed_towers || {};
            if (processedTowers[currentTowerSessionId]) {
                return { alreadyProcessed: true };
            }

            let items = student.inventory ? String(student.inventory).split(',').map(x => x.trim()).filter(Boolean) : [];
            if (rmAmount > 0) {
                items.push(`[현실 재화] ${rmAmount}${realCurrency} 교환권`);
            }

            let curMonsters = student.monster_data ? String(student.monster_data).replace(/!/g, '') : '';
            let myMonsters = curMonsters ? curMonsters.split(',').map(x => x.trim()).filter(Boolean) : [];
            if (battleState.towerMonsterIds && battleState.towerMonsterIds.length > 0) {
                myMonsters.push(...battleState.towerMonsterIds);
            }

            const currentMax = Number(student.max_tower_floor) || 0;
            const finalMax = Math.max(currentMax, clearedFloors);

            processedTowers[currentTowerSessionId] = Date.now();
            const towerKeys = Object.keys(processedTowers);
            if (towerKeys.length > 15) {
                delete processedTowers[towerKeys[0]];
            }

            student.max_tower_floor = finalMax;
            student.inventory = items.join(',');
            student.monster_data = "!" + myMonsters.join(',');
            student.processed_towers = processedTowers;

            return {};
        });

        pushFirebaseLog('common', {
            time: new Date().toISOString(),
            name: currentStudent.name,
            category: "도전의 탑",
            content:
                `${clearedFloors}층 정복 -> ` +
                (rmAmount > 0
                    ? `[현실 재화] ${rmAmount}${realCurrency} 교환권`
                    : '보상 없음')
        });

        hideGlobalLoading();

        showUiAlert(
            "🗼 도전의 탑 정산",
            msg,
            "renderDashboard()"
        );
    } catch (err) {
        battleState.towerRewardSaving = false;

        hideGlobalLoading();

        await syncFreshCurrentStudent(true);

        showUiAlert(
            "❌ 정산 오류",
            "도전의 탑 결과를 저장하지 못했습니다: " + err.message,
            "renderDashboard()"
        );
    }
}

// ==========================================
// 🐲 월드 보스 10턴 서바이벌 전투 엔진
// ==========================================
async function startWorldBossRaid(wbId) {
    const activeBoss = (worldBossesData || []).find(b => String(b.wb_id) === String(wbId));
    if (!activeBoss) return showUiAlert("오류", "보스 데이터를 찾을 수 없습니다.", "");

    const todayStr = getKSTDateString();

    if (String(currentStudent.last_wb_date || '') === todayStr) {
        showUiAlert("🚫 오늘 출전 완료", "월드 보스는 하루에 한 번만 도전할 수 있습니다.", "renderDashboard()");
        return;
    }

    showGlobalLoading("🐲 월드 보스 출전 정보 확인 중...");

    try {
        // 💡 last_wb_date 1개만 핀포인트 PATCH (사냥 횟수나 스탯 덮어쓰기 원천 차단)
        await patchFirebaseStudentFields(currentStudent.name, { last_wb_date: todayStr });
        currentStudent.last_wb_date = todayStr;
        hideGlobalLoading();
    } catch (err) {
        hideGlobalLoading();
        showUiAlert("❌ 출전 오류", "월드 보스 출전 처리에 실패했습니다: " + err.message, "renderDashboard()");
        return;
    }

    closeSubModal();
    document.getElementById('singlePlayerContainer').style.display = 'block';
    document.getElementById('partyPlayerContainer').style.display = 'none';

    // 레이드에서 숨겼던 싱글 하단 3칸을 다시 표시합니다.
    document.getElementById('bottomSingleAllies').style.display = 'grid';
    document.getElementById('bottomPartyStatus').style.display = 'none';

    document.getElementById('raidStageInfo').style.display = 'block';

    const pStats = getPlayerTotalStats();

    const bossMaxHp = Number(activeBoss.max_hp) || Number(worldBossState.max_hp) || 150000;

    battleState = {
        isWorldBoss: true,
        wbBossData: activeBoss,
        wbTurn: 1,
        wbMaxTurns: Number(activeBoss.turn_limit) || 10,
        wbDamageTotal: 0,
        monster: activeBoss,
        monsterMaxHp: bossMaxHp,
        monsterCurrentHp: Math.max(1, Number(worldBossState.current_hp) || bossMaxHp),
        playerMaxHp: pStats.hp * (Number(sysConfig.hp_per_point) || 10),
        playerCurrentHp: pStats.hp * (Number(sysConfig.hp_per_point) || 10),
        playerAtk: pStats.atk,
        playerDef: pStats.def,
        playerLuk: pStats.luk,
        skills: [],
        playerEffects: [],
        monsterEffects: [],
        isAutoRunning: true,
        turnTimer: null,
        relicEffects: { dodge: 0, critRate: 0, critDmg: 0, regen: 0, skillProb: 0, goldMult: 0 }
    };

    const jobStats = getJobCombatStats(pStats, currentStudent.blessing);

    battleState.playerMaxHp =
        jobStats.hp * (Number(sysConfig.hp_per_point) || 10);
    battleState.playerCurrentHp = battleState.playerMaxHp;
    battleState.playerAtk = jobStats.atk;
    battleState.playerDef = jobStats.def;
    battleState.playerLuk = jobStats.luk;

    // 월드 보스에서도 현재 학생의 동료 패시브를 적용합니다.
    applyMercenaryCombatPassives(currentStudent, battleState);
    applyJobCombatPassives(currentStudent, battleState);

    // 대표 스킨 및 아바타
    const currentSkinId = currentStudent.equipped_skin || 'HD001';
    const skinObj = skinsData.find(x => String(x.skin_id) === String(currentSkinId));
    document.getElementById('battlePlayerImg').src = (skinObj && skinObj.skin_url) ? skinObj.skin_url : 'https://via.placeholder.com/150';
    updateBattleAura();

    // 동료 아바타 연동
    const m1Box = document.getElementById('merc1BattleBox');
    const m1Img = document.getElementById('merc1BattleImg');
    if (m1Box && m1Img) {
        const m1Obj = mercenariesData.find(m => String(m.merc_id) === String(currentStudent.party_m1));
        if (m1Obj && m1Obj.icon_url) { m1Img.src = m1Obj.icon_url; m1Box.style.display = 'flex'; }
        else { m1Box.style.display = 'none'; }
    }

    const m2Box = document.getElementById('merc2BattleBox');
    const m2Img = document.getElementById('merc2BattleImg');
    if (m2Box && m2Img) {
        const m2Obj = mercenariesData.find(m => String(m.merc_id) === String(currentStudent.party_m2));
        if (m2Obj && m2Obj.icon_url) { m2Img.src = m2Obj.icon_url; m2Box.style.display = 'flex'; }
        else { m2Box.style.display = 'none'; }
    }

    // 보스 세팅
    document.getElementById('battleTitle').innerText = `[월드 보스 레이드] ${activeBoss.name}`;
    document.getElementById('raidStageInfo').innerText = `[ 1 / ${battleState.wbMaxTurns} 턴 ] 누적 딜량: 0`;
    document.getElementById('battlePlayerName').innerHTML = getTitleHtml(currentStudent);
    document.getElementById('battleMonsterName').innerText = activeBoss.name;

    // 💡 [신규] 전투 배경 자동 설정 (월드 보스는 무조건 마왕성)
    setBattleBackground(7, true);

    const mImg = document.getElementById('battleMonsterImg');
    mImg.src = activeBoss.icon_url || 'https://via.placeholder.com/150';
    mImg.style.width = '240px';
    mImg.style.height = '240px';

    setupPlayerSkills();
    updateHpBars();
    document.getElementById('battleLog').innerHTML = '';
    logBattle(`월드 보스 <b>[${activeBoss.name}]</b>와의 결전이 시작되었습니다!`);
    logBattle(`(목표: ${battleState.wbMaxTurns}턴 동안 살아남으며 최대 피해를 입히세요!)`);

    document.getElementById('battleModal').style.display = 'flex';
    playEncounterAnim(1200, activeBoss.name);
    battleState.turnTimer = setTimeout(worldBossPlayerTurnAuto, 1250);
}

function worldBossPlayerTurnAuto() {
    if (!battleState.isAutoRunning) return;

    const gType = String(battleState.wbBossData.gimmick_type || '없음').trim().toLowerCase();
    const gVal = Number(battleState.wbBossData.gimmick_value) || 0;

    // 💡 [기믹 1] 타임어택: 지정 턴에 도달하면 보스가 폭주하여 전멸기 발동
    if ((gType === 'time_attack' || gType === '타임어택') && gVal > 0 && battleState.wbTurn >= gVal) {
        logBattle('⏱️ <b style="color:var(--Red);">[타임 오버] 보스가 폭주하여 즉사 전멸기를 사용합니다!</b>');
        battleState.playerCurrentHp = 0;
        updateHpBars();
        playAnim('battlePlayerBox', 'anim-damage-p', 400);
        setTimeout(() => finishWorldBossSession(false), 1200);
        return;
    }

    document.getElementById('raidStageInfo').innerText = `[ ${battleState.wbTurn} / ${battleState.wbMaxTurns} 턴 ] 누적 딜량: ${battleState.wbDamageTotal.toLocaleString()}`;

    // 상태이상 체크
    const canAct = processStatusEffects(true);
    if (battleState.playerCurrentHp <= 0) {
        logBattle('☠️ <b style="color:#ff4d4d;">보스의 압도적인 위압감에 쓰러졌습니다!</b>');
        setTimeout(() => finishWorldBossSession(false), 1200);
        return;
    }

    if (!canAct) {
        decrementStatusEffects(true);
        battleState.turnTimer = setTimeout(worldBossMonsterTurnAuto, 1000);
        return;
    }

    // 스킬 추첨 및 공격 연산 (철저한 본인 스펙 반영)
    let pAtk = battleState.playerAtk;
    let pDef = battleState.playerDef;
    let pLuk = battleState.playerLuk;
    let bDef = Number(battleState.wbBossData.def) || 10;

    battleState.playerEffects.forEach(eff => {
        if (eff.type === '광폭화') { pAtk *= 1.2; pDef *= 0.8; }
        if (eff.type === '마력집중') pAtk *= 2.0;
        if (eff.type === '보호막') pDef = Math.floor(pDef * 1.5);
        if (['공격감소', '화상', '저주'].includes(eff.type)) pAtk *= 0.8;
        if (['방어감소', '방깎출혈', '저주'].includes(eff.type)) pDef *= 0.8;
        if (['행운감소', '저주'].includes(eff.type)) pLuk *= 0.8;
    });

    let usedSkill = null;
    for (let i = 0; i < battleState.skills.length; i++) {
        if (battleState.playerEffects.some(e => e.type === '침묵')) break;
        let sk = battleState.skills[i];
        if (sk.currentCd === 0) {
            let finalProb = (Number(sk.base_prob) || 50) + (pLuk * 0.5);
            if ((Math.random() * 100) < finalProb) {
                usedSkill = sk;
                usedSkill.currentCd = Number(usedSkill.cooldown) || 3;
                break;
            }
        }
    }

    let attackTarget = 'battlePlayerBox';
    if (usedSkill) {
        if (usedSkill.ownerType === 'm1') attackTarget = 'merc1BattleImg';
        else if (usedSkill.ownerType === 'm2') attackTarget = 'merc2BattleImg';
    }
    playAnim(attackTarget, 'anim-attack-p', 300);

    let multiplier = usedSkill ? (Number(usedSkill.multiplier) || Number(usedSkill.muliplier) || 1.5) : 1.0;
    const hasStealth = battleState.playerEffects.some(e => e.type === '은신');

    const isCrit = hasStealth || (Math.random() * 100) < (
        (pLuk * 0.5) + battleState.relicEffects.critRate
    );
    const critMult = isCrit ? 1.5 + battleState.relicEffects.critDmg : 1.0;

    const mainSkillType = usedSkill
        ? String(usedSkill.effect_type || '').trim().toLowerCase()
        : '';

    const rawSpecial = usedSkill
        ? String(usedSkill.special_effect || '').trim().toLowerCase()
        : '';

    const special = effectTranslator[rawSpecial] || rawSpecial;

    const isHealing = !!usedSkill && (
        mainSkillType === 'heal' || special === '회복'
    );
    const isBuff = !!usedSkill && mainSkillType === 'buff';
    const isAttacking = !isHealing && !isBuff;

    const hitCount = isAttacking && battleState.playerEffects.some(
        e => e.type === '더블히트'
    ) ? 2 : 1;

    const hadManaCharge = battleState.playerEffects.some(
        e => e.type === '마력집중'
    );

    const buffTypes = [
        '은신', '보호막', '광폭화', '마력집중',
        '회피증가', '재생', '더블히트'
    ];

    const effectDuration = usedSkill ? Number(usedSkill.duration) || 0 : 0;

    const newPlayerEffect =
        usedSkill && buffTypes.includes(special) && effectDuration > 0
            ? { type: special, duration: effectDuration }
            : null;

    const passive = battleState.mercPassives;
    const effectiveDef = getMercenaryEffectiveDefense(bDef, passive);

    let hitDmg = (isHealing || isBuff) ? 0 : Math.max(
        10,
        Math.floor(
            ((pAtk * multiplier * critMult) - effectiveDef) *
            getMercenaryAttackMultiplier(
                passive,
                !!usedSkill && mainSkillType !== 'buff'
            )
        )
    );

    // 💡 [기믹 2] 철벽: N턴 주기마다 피해를 1로 고정
    if (isAttacking && (gType === 'shield' || gType === '철벽') && gVal > 0 && battleState.wbTurn % gVal === 0) {
        hitDmg = 1;
        logBattle('🛡️ <b style="color:#34D399;">[철벽] 보스가 단단한 방어막을 전개하여 피해를 1로 줄였습니다!</b>');
    }

    const totalHitDmg = hitDmg * hitCount;
    battleState.wbDamageTotal += totalHitDmg;

    setTimeout(() => {
        let logPrefix = usedSkill ? `✨ [스킬] ${usedSkill.name}!` : `⚔️ [일반 공격]`;

        if (isHealing) {
            let rawHealing = battleState.playerMaxHp * 0.25;

            if (mainSkillType === 'heal') {
                const scaling = String(usedSkill.scaling_stat || '').trim().toLowerCase();

                let stat = pAtk;
                if (scaling === 'hp') stat = battleState.playerMaxHp;
                if (scaling === 'def') stat = pDef;
                if (scaling === 'luk') stat = pLuk;

                const healScale = Number(
                    usedSkill.multiplier ?? usedSkill.muliplier ?? 1.0
                );

                rawHealing = (Number(usedSkill.base_value) || 0) + stat * healScale;
            }

            const healing = getMercenarySkillHealing(rawHealing, passive);

            battleState.playerCurrentHp = Math.min(
                battleState.playerMaxHp,
                battleState.playerCurrentHp + healing
            );

            logBattle(`${logPrefix} 체력 ${healing} 회복!`);
            updateHpBars();
        } else if (isBuff) {
            if (!newPlayerEffect) {
                logBattle(`${logPrefix} 적용할 강화 효과가 없습니다.`);
            }
        } else {
            const hitText = hitCount > 1 ? ` (${hitCount}회 타격 합계)` : '';

            logBattle(`${logPrefix} ${isCrit ? "💥크리티컬! " : ""}보스에게 <b>${totalHitDmg.toLocaleString()}</b>의 피해!${hitText}`);
            playAnim('battleMonsterImg', 'anim-damage', 250);
        }
        document.getElementById('raidStageInfo').innerText = `[ ${battleState.wbTurn} / ${battleState.wbMaxTurns} 턴 ] 누적 딜량: ${battleState.wbDamageTotal.toLocaleString()}`;
        
        battleState.skills.forEach(sk => { if (sk !== usedSkill && sk.currentCd > 0) sk.currentCd--; });
        renderBattleSkillsUI();

        // 공격에 사용한 기존 은신 효과를 소모합니다.
        if (isAttacking && hasStealth) {
            battleState.playerEffects = battleState.playerEffects.filter(
                e => e.type !== '은신'
            );
        }

        // 기존 마력집중은 스킬 사용 후 소모합니다.
        if (usedSkill && hadManaCharge) {
            battleState.playerEffects = battleState.playerEffects.filter(
                e => e.type !== '마력집중'
            );
        }

        decrementStatusEffects(true);

        // 새 효과는 기존 효과의 턴 차감 이후 등록합니다.
        // 1턴 버프가 사용 즉시 사라지는 것을 방지합니다.
        if (newPlayerEffect) {
            battleState.playerEffects.push(newPlayerEffect);
            logBattle(`${logPrefix} [${newPlayerEffect.type}] 효과! (${effectDuration}턴)`);
        }

        renderStatusEffectsUI();
        battleState.turnTimer = setTimeout(worldBossMonsterTurnAuto, 1000);
    }, 400);
}

function worldBossMonsterTurnAuto() {
    if (!battleState.isAutoRunning) return;

    playAnim('battleMonsterImg', 'anim-attack-m', 300);

    const gType = String(battleState.wbBossData.gimmick_type || '없음').trim().toLowerCase();
    const gVal = Number(battleState.wbBossData.gimmick_value) || 0;

    let bAtk = Number(battleState.wbBossData.atk) || 80;

    // 💡 [기믹 3] 광폭화: 보스 체력 비율 이하 시 공격력 1.5배 증가
    const curHp = Math.max(0, Number(worldBossState.current_hp) || battleState.monsterMaxHp);
    const hpPercent = (curHp / battleState.monsterMaxHp) * 100;
    if ((gType === 'berserk' || gType === '광폭화') && gVal > 0 && hpPercent <= gVal) {
        bAtk = Math.floor(bAtk * 1.5);
        logBattle('💢 <b style="color:var(--Red);">[광폭화] 마왕이 분노하여 공격력이 대폭 상승했습니다!</b>');
    }

    let turnScaling = 1.0 + (battleState.wbTurn * 0.08); // 턴 경과에 따른 점증 공격력
    let pDef = battleState.playerDef;

    battleState.playerEffects.forEach(eff => {
        if (eff.type === '보호막') pDef = Math.floor(pDef * 1.5);
        if (eff.type === '광폭화') pDef *= 0.8;
        if (['방어감소', '방깎출혈', '저주'].includes(eff.type)) pDef *= 0.8;
    });

    const dodgeRate = battleState.relicEffects.dodge +
        (battleState.playerEffects.some(e => e.type === '회피증가') ? 40 : 0);

    let bossDamage = Math.max(
        5,
        Math.floor((bAtk * turnScaling) - (pDef * 0.6))
    );
    bossDamage = reduceMercenaryIncomingDamage(
        bossDamage,
        battleState.mercPassives
    );

    setTimeout(() => {
        if (battleState.purpleDodgeActive) {
            logBattle('🟣 <b style="color:#d966ff;">[가호] 보스의 공격을 어둠의 장막으로 1회 무효화했습니다!</b>');
            battleState.purpleDodgeActive = false;
        } else if (battleState.playerEffects.some(e => e.type === '은신')) {
            logBattle('🌫️ 은신으로 보스의 공격을 피했습니다!');
        } else if (
            dodgeRate > 0 && (Math.random() * 100) < dodgeRate
        ) {
            logBattle('💨 보스의 공격을 회피했습니다!');
        } else {
            battleState.playerCurrentHp = Math.max(0, battleState.playerCurrentHp - bossDamage);
            logBattle(`💥 보스의 맹공! 플레이어가 <b>${bossDamage}</b> 피해를 입었습니다.`);
            updateHpBars();
            playAnim('battlePlayerBox', 'anim-damage-p', 400);

            // 💡 [기믹 4] 흡혈: 플레이어에게 입힌 피해 비례 흡혈
            if ((gType === 'lifesteal' || gType === '흡혈') && gVal > 0) {
                let heal = Math.floor(bossDamage * (gVal / 100));
                if (heal > 0) {
                    logBattle(`🩸 <b style="color:var(--Red);">[흡혈] 보스가 내 생명력을 ${heal}만큼 흡수했습니다!</b>`);
                }
            }
        }

        if (battleState.playerCurrentHp <= 0) {
            logBattle('☠️ <b style="color:#ff4d4d;">보스의 맹공을 버티지 못하고 쓰러졌습니다!</b>');
            setTimeout(() => finishWorldBossSession(false), 1200);
            return;
        }

        // 10턴 생존 완주 체크
        if (battleState.wbTurn >= battleState.wbMaxTurns) {
            logBattle('🎉 <b style="color:#ffd700;">10턴 동안 마왕에게 맞서 끝까지 살아남았습니다!</b>');
            setTimeout(() => finishWorldBossSession(true), 1200);
            return;
        }

        battleState.wbTurn++;
        battleState.turnTimer = setTimeout(worldBossPlayerTurnAuto, 1000);
    }, 400);
}

async function finishWorldBossSession(isSurvived) {
    if (battleState.wbSettlementSaving) return;
    battleState.wbSettlementSaving = true;

    battleState.isAutoRunning = false;
    clearTimeout(battleState.turnTimer);
    document.getElementById('battleModal').style.display = 'none';

    showGlobalLoading("🐲 월드 보스 레이드 결과 정산 중...");

    const activeBoss = battleState.wbBossData;
    const finalDamage = battleState.wbDamageTotal;
    const todayStr = getKSTDateString();

    const rewardGold = Number(activeBoss.daily_gold) || 50;
    const rewardExp = Number(activeBoss.daily_exp) || 30;

    const expMax = Number(sysConfig.exp_max) || 200;
    const pointsPerLevel = Number(sysConfig.points_per_level) || 3;

    // 같은 학생/같은 날짜의 동일 월드보스 결과 중복 적용 방지
    const processKey = makeFirebaseObjectKey(
        currentStudent.name + '|' + todayStr
    );

    try {
        // 1. 학급 공용 월드보스 HP + 기여도 원자 정산
        const wbTx = await runFirebasePathAtomicTransaction(
            `https://learning-explorer-default-rtdb.firebaseio.com/gameData/worldBoss/${activeBoss.wb_id}.json`,
            state => {
                if (!state || typeof state !== 'object') {
                    state = {};
                }

                let processedEntries = {};

                if (
                    state.processed_entries &&
                    typeof state.processed_entries === 'object' &&
                    !Array.isArray(state.processed_entries)
                ) {
                    processedEntries = Object.assign(
                        {},
                        state.processed_entries
                    );
                }

                if (processedEntries[processKey]) {
                    return {
                        abort: true,
                        code: 'ALREADY_PROCESSED'
                    };
                }

                const maxHp =
                    Number(state.max_hp) ||
                    Number(activeBoss.max_hp) ||
                    150000;

                const currentHp =
                    state.current_hp !== undefined
                        ? Number(state.current_hp)
                        : maxHp;

                state.max_hp = maxHp;
                state.current_hp = Math.max(
                    0,
                    currentHp - finalDamage
                );

                let contributions = {};

                if (
                    state.contributions &&
                    typeof state.contributions === 'object' &&
                    !Array.isArray(state.contributions)
                ) {
                    contributions = Object.assign(
                        {},
                        state.contributions
                    );
                }

                contributions[currentStudent.name] =
                    (Number(contributions[currentStudent.name]) || 0) +
                    finalDamage;

                state.contributions = contributions;
                state.is_cleared = state.current_hp <= 0;

                processedEntries[processKey] = true;
                state.processed_entries = processedEntries;

                return {
                    currentHp: state.current_hp,
                    isCleared: state.is_cleared
                };
            }
        );

        if (wbTx.data) {
            worldBossState = wbTx.data;
        }

        // 🛡️ [핵심 분리] 공용 보스가 이미 처리되었더라도 학생이 오늘 보상을 못 받았다면 반드시 지급!
        let studentLeveledUp = false;
        const studentTx = await runStudentAtomicTransaction(currentStudent.name, student => {
            // 학생이 오늘 이미 개인 보상까지 다 받았다면 중복 지급 차단
            if (String(student.last_wb_reward_date || '') === todayStr) {
                return { abort: true, code: 'ALREADY_REWARDED' };
            }

            const previousLevel = Number(student.level) || 1;
            let curLv = previousLevel;
            let curExp = (Number(student.exp) || 0) + rewardExp;
            let curLp = Number(student.level_points) || 0;
            let curMoney = Number(student.game_money) || 0;

            while (curExp >= expMax) {
                curExp -= expMax;
                curLv += 1;
                curLp += pointsPerLevel;
            }

            student.wb_total_damage = (Number(student.wb_total_damage) || 0) + finalDamage;
            student.game_money = curMoney + rewardGold;
            student.exp = curExp;
            student.level = curLv;
            student.level_points = curLp;
            student.last_wb_reward_date = todayStr;

            return { leveledUp: curLv > previousLevel, newLv: curLv };
        });

        if (studentTx.committed && studentTx.result.leveledUp) {
            studentLeveledUp = true;
        }

        // 최초 정상 지급 시에만 로그 기록
        if (studentTx.committed) {
            pushFirebaseLog('common', {
                time: new Date().toISOString(),
                name: currentStudent.name,
                category: "월드 보스",
                content:
                    `${activeBoss.name} 참전 -> 피해량 ${finalDamage.toLocaleString()} 딜 ` +
                    `(+${rewardGold}골드 / +${rewardExp}EXP)`
            });
        }

        hideGlobalLoading();
        updateWorldBossBanner(activeBoss);

        const outcomeTitle =
            isSurvived
                ? "🎉 10턴 생존 완주 성공!"
                : "⚔️ 전투 종료";

        const msg =
            `오늘 가한 총 피해량: <b style="color:#EF4444; font-size:1.3em;">${finalDamage.toLocaleString()} 딜</b><br>` +
            `내 누적 기여도: <b style="color:#FBBF24;">${(Number(currentStudent.wb_total_damage) || 0).toLocaleString()} 딜</b><br><br>` +
            `🎁 <b>일일 참여 보상 지급</b>: <span style="color:#34D399;">+${rewardGold} 골드</span> / <span style="color:#60A5FA;">+${rewardExp} EXP</span>` +
            (studentLeveledUp
                ? `<br><br>🎊 <b>Lv.${currentStudent.level}</b>로 레벨업했습니다!`
                : '');

        showUiAlert(
            outcomeTitle,
            msg,
            "renderDashboard()"
        );
    } catch (e) {
        battleState.wbSettlementSaving = false;

        hideGlobalLoading();

        await syncFreshCurrentStudent(true);

        showUiAlert(
            "정산 오류",
            "결과 저장 중 오류가 발생했습니다: " + e,
            "renderDashboard()"
        );
    }
}