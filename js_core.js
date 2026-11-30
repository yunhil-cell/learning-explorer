// ==========================================
// 🔒 분기별 콘텐츠 잠금/해금(시즌 페이즈) 엔진 (전역 최상단 선언)
// ==========================================
window.getCurrentSeasonPhase = function() {
    return (typeof sysConfig !== 'undefined' && Number(sysConfig.season_phase)) || 1;
};

window.isItemPhaseUnlocked = function(item, allowTeacherBypass = true) {
    if (allowTeacherBypass && typeof isTeacherMode !== 'undefined' && isTeacherMode) return true;
    if (!item) return false;
    const itemPhase = Number(item.phase) || 1;
    return itemPhase <= window.getCurrentSeasonPhase();
};

let aurasData = [];

function escapeAuraHtml(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, ch => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;'
    }[ch]));
}

function getOwnedAuraIds(student) {
    return String((student && student.unlocked_auras) || '')
        .replace(/!/g, '')
        .split(',')
        .map(id => id.trim())
        .filter(Boolean);
}

function getEquippedAura(student) {
    if (!student) return null;

    const id = String(student.equipped_aura || '').trim();

    // 보유하지 않은 오라는 표시와 능력치 모두 적용하지 않습니다.
    if (!id || !getOwnedAuraIds(student).includes(id)) return null;

    return aurasData.find(
        aura => aura && String(aura.aura_id).trim() === id
    ) || null;
}

function getAuraStatBonus(student) {
    const aura = getEquippedAura(student);
    const bonus = { hp: 0, atk: 0, def: 0, luk: 0 };

    Object.keys(bonus).forEach(key => {
        const value = aura ? Number(aura[key + '_bonus']) : 0;

        bonus[key] = Number.isFinite(value)
            ? Math.max(0, Math.floor(value))
            : 0;
    });

    return bonus;
}

function getAuraImageUrl(student) {
    const aura = getEquippedAura(student);
    if (!aura || !aura.aura_url) return '';

    try {
        const url = new URL(
            String(aura.aura_url).trim(),
            window.location.href
        );

        return ['https:', 'http:'].includes(url.protocol)
            ? url.href
            : '';
    } catch (err) {
        return '';
    }
}

function renderAuraLayerHtml(student) {
    const url = getAuraImageUrl(student);

    return url
        ? '<img class="avatar-aura" src="' + escapeAuraHtml(url) +
          '" alt="" aria-hidden="true" onerror="this.style.display=\'none\'">'
        : '';
}

function getAuraBonusText(student) {
    const bonus = getAuraStatBonus(student);

    return '건강 +' + bonus.hp +
        ' / 공격 +' + bonus.atk +
        ' / 방어 +' + bonus.def +
        ' / 행운 +' + bonus.luk;
}

function updateBattleAura() {
    const img = document.getElementById('battlePlayerAura');
    if (!img) return;

    const url = getAuraImageUrl(currentStudent);

    img.style.display = url ? 'block' : 'none';

    if (url) {
        img.src = url;
    } else {
        img.removeAttribute('src');
    }
}

function getTitleHtml(s) {
    let titleHtml = '<span style="display:block; font-size:0.48em; margin-bottom:2px; opacity:0; line-height:1;">&nbsp;</span>';

    if (s && s.equipped_title && String(s.equipped_title).trim() !== '' && String(s.equipped_title) !== 'undefined') {
        titleHtml = '<span style="display:block; font-size:0.48em; font-weight:bold; color:var(--TextGold); margin-bottom:2px; text-shadow:none; width:100%; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; line-height:1;">' + s.equipped_title + '</span>';
    }

    return titleHtml + '<span style="display:block; width:100%; white-space:normal; word-break:keep-all; line-height:1.15;">' + s.name + '</span>';
}

let currentStudent = null;
let tempStats = { hp: 0, atk: 0, def: 0, luk: 0, remain: 0 };

// ==========================================
// ⚔️ 직업 및 전직 시스템 메타데이터 정의
// ==========================================
const JOB_SYSTEM = {
    // 1차 기본 직업 (전사=HP, 궁수=ATK, 마법사=DEF, 도적=LUK)
    WARRIOR: {
        name: "전사", tier: 1, color: "Green", icon: "🛡️",
        desc: "강인한 생명력과 체력으로 아군을 지키는 선봉장입니다.",
        passiveText: "전투 돌입 시 최대 체력(HP) 1.1배",
        advOptions: ["KNIGHT", "BERSERKER"]
    },
    ARCHER: {
        name: "궁수", tier: 1, color: "Red", icon: "🏹",
        desc: "정밀한 원거리 사격과 강력한 화력으로 적을 섬멸합니다.",
        passiveText: "전투 돌입 시 공격력(ATK) 1.1배",
        advOptions: ["SNIPER", "RANGER"]
    },
    MAGE: {
        name: "마법사", tier: 1, color: "Blue", icon: "🔮",
        desc: "지혜로운 마법 장막으로 피해를 줄이고 전장을 통제합니다.",
        passiveText: "전투 돌입 시 방어력(DEF) 1.1배",
        advOptions: ["ARCHMAGE", "CLERIC"]
    },
    ROGUE: {
        name: "도적", tier: 1, color: "Yellow", icon: "🗡️",
        desc: "치명적인 급소 공격과 뛰어난 행운을 가졌습니다.",
        passiveText: "전투 돌입 시 행운(LUK) 1.1배",
        advOptions: ["ASSASSIN", "SHADOW"]
    },
    // 2차 상위 직업 (전직 조건: Lv.10 이상 & 독서록 15편 이상)
    KNIGHT: {
        name: "나이트", baseJob: "WARRIOR", tier: 2, color: "Blue", icon: "🏰",
        desc: "성스러운 방패로 자신과 동료를 완벽히 수호하는 성기사입니다.",
        passiveText: "최대 체력(HP) 1.2배 & 방어력(DEF) 1.15배",
        skill: { id: "SK_ADV_01", name: "기사의 맹세", desc: "단단한 방패로 공격하고 자신에게 3턴간 보호막을 전개합니다." },
        skin: { id: "HD101", name: "성기사 아바타" },
        title: "[불굴의 성기사]"
    },
    BERSERKER: {
        name: "버서커", baseJob: "WARRIOR", tier: 2, color: "Red", icon: "🪓",
        desc: "방어보다 압도적인 생명력과 투지로 적을 분쇄하는 광전사입니다.",
        passiveText: "최대 체력(HP) 1.25배 & 공격력(ATK) 1.1배",
        skill: { id: "SK_ADV_02", name: "광폭 난타", desc: "적에게 강력한 2연격을 퍼붓고 출혈을 일으킵니다." },
        skin: { id: "HD102", name: "광전사 아바타" },
        title: "[전장의 광전사]"
    },
    ARCHMAGE: {
        name: "대마도사", baseJob: "MAGE", tier: 2, color: "Red", icon: "☄️",
        desc: "원소 마법의 극의에 도달하여 파멸적인 마법을 소환합니다.",
        passiveText: "방어력(DEF) 1.15배 & 공격력(ATK) 1.2배",
        skill: { id: "SK_ADV_03", name: "메테오 스트라이크", desc: "거대한 운석을 낙하시켜 치명타 피해와 지속 화상을 입힙니다." },
        skin: { id: "HD103", name: "대마도사 아바타" },
        title: "[진리의 대마도사]"
    },
    CLERIC: {
        name: "클레릭", baseJob: "MAGE", tier: 2, color: "Green", icon: "✨",
        desc: "생명의 기도로 부상을 치유하고 영혼을 정화하는 사제입니다.",
        passiveText: "방어력(DEF) 1.2배 & 최대 체력(HP) 1.15배 (턴당 체력 5% 회복)",
        skill: { id: "SK_ADV_04", name: "홀리 그레이스", desc: "체력을 대폭 회복하고 지속 재생 상태를 부여합니다." },
        skin: { id: "HD104", name: "사제 아바타" },
        title: "[성스러운 인도자]"
    },
    SNIPER: {
        name: "스나이퍼", baseJob: "ARCHER", tier: 2, color: "Yellow", icon: "🎯",
        desc: "한 발의 화살로 적의 숨통을 끊는 일격필살의 명사수입니다.",
        passiveText: "공격력(ATK) 1.25배 & 행운(LUK) 1.1배",
        skill: { id: "SK_ADV_05", name: "헤드샷", desc: "적의 방어력을 완전히 관통하여 치명적인 피해를 입힙니다." },
        skin: { id: "HD105", name: "스나이퍼 아바타" },
        title: "[침묵의 저격수]"
    },
    RANGER: {
        name: "레인저", baseJob: "ARCHER", tier: 2, color: "Green", icon: "🦅",
        desc: "자연의 기운을 다루며 신속한 연사로 적을 몰아칩니다.",
        passiveText: "공격력(ATK) 1.15배 & 최대 체력(HP) 1.1배 (회피율 +10%)",
        skill: { id: "SK_ADV_06", name: "화살 폭풍", desc: "3연격을 가하고 맹독 상태이상을 부여합니다." },
        skin: { id: "HD106", name: "레인저 아바타" },
        title: "[바람의 추적자]"
    },
    ASSASSIN: {
        name: "어쌔신", baseJob: "ROGUE", tier: 2, color: "Yellow", icon: "💀",
        desc: "어둠 속에서 급소를 노려 일격에 처형하는 전문 암살자입니다.",
        passiveText: "행운(LUK) 1.25배 & 공격력(ATK) 1.15배",
        skill: { id: "SK_ADV_07", name: "섀도우 스트라이크", desc: "적의 잃은 체력에 비례하여 극대화된 처형 피해를 입힙니다." },
        skin: { id: "HD107", name: "암살자 아바타" },
        title: "[어둠의 암살자]"
    },
    SHADOW: {
        name: "섀도우", baseJob: "ROGUE", tier: 2, color: "Purple", icon: "👤",
        desc: "그림자 분신과 장막을 사용하여 적의 공격을 완벽히 무효화합니다.",
        passiveText: "행운(LUK) 1.15배 & 첫 피격 1회 완전 무효화(장막)",
        skill: { id: "SK_ADV_08", name: "그림자 습격", desc: "적을 공격하며 침묵을 부여하고 자신은 은신 상태가 됩니다." },
        skin: { id: "HD108", name: "그림자술사 아바타" },
        title: "[심연의 그림자]"
    }
};

function getJobColor(jobKey) {
    if (!jobKey) return 'Highlight';
    const key = String(jobKey).trim();
    if (JOB_SYSTEM[key]) return JOB_SYSTEM[key].color;
    const legacy = { 'Red': 'Red', 'Blue': 'Blue', 'Green': 'Green', 'Yellow': 'Yellow', 'Purple': 'Purple', '빨간색': 'Red', '파란색': 'Blue', '초록색': 'Green', '노란색': 'Yellow', '보라색': 'Purple' };
    return legacy[key] || 'Highlight';
}

function getJobName(jobKey) {
    if (!jobKey) return '견습 모험가';
    const key = String(jobKey).trim();
    if (JOB_SYSTEM[key]) return JOB_SYSTEM[key].name;
    const legacy = { 'Red': '궁수(화력)', 'Blue': '마법사(지혜)', 'Green': '전사(체력)', 'Yellow': '도적(행운)', 'Purple': '그림자(희망)' };
    return legacy[key] || key;
}

// 📝 [신규] 깃허브 호환 파이어베이스 실시간 로그 전송 헬퍼 함수
function pushFirebaseLog(type, logData) {
    const targetPath = type === 'forge' ? 'forgeLogs' : 'logs';
    fetch(`https://learning-explorer-default-rtdb.firebaseio.com/gameData/${targetPath}.json`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(logData)
    }).catch(err => console.error("로그 전송 실패:", err));
}

// 🛡️ [동시성 안전 저장] 학생별 저장 큐 및 마지막 Firebase 기준 상태
const studentWriteQueues = {};
const studentServerSnapshots = {};

// 학생 데이터 비교용 안전 복사
function cloneStudentSyncData(value) {
    return JSON.parse(JSON.stringify(value || {}));
}

// Firebase에서 마지막으로 확인한 학생 상태 저장
function rememberStudentServerState(student) {
    if (!student || !student.name) return;

    const studentName = String(student.name).trim();
    studentServerSnapshots[studentName] = cloneStudentSyncData(student);
}

// Firebase 저장 성공 후 특정 필드만 기준 상태에 반영
function rememberStudentServerFields(studentName, fieldsToUpdate) {
    if (!studentName || !fieldsToUpdate) return;

    const key = String(studentName).trim();
    const base = studentServerSnapshots[key] || { name: key };

    studentServerSnapshots[key] = Object.assign(
        {},
        base,
        cloneStudentSyncData(fieldsToUpdate)
    );
}

// 같은 학생의 Firebase 저장 요청을 반드시 순서대로 실행
function queueStudentWrite(studentName, task) {
    const key = String(studentName).trim();
    const previous = studentWriteQueues[key] || Promise.resolve();

    const next = previous
        .catch(() => {
            // 이전 저장이 실패했더라도 다음 저장은 계속 진행
        })
        .then(task);

    studentWriteQueues[key] = next;

    return next.finally(() => {
        if (studentWriteQueues[key] === next) {
            delete studentWriteQueues[key];
        }
    });
}

// 마지막 Firebase 기준 상태와 현재 상태를 비교하여 변경된 필드만 추출
function getChangedStudentFields(currentData, serverData) {
    const changedFields = {};

    Object.keys(currentData || {}).forEach(key => {
        if (key === 'name') return;

        const currentValue = currentData[key];
        const serverValue = serverData ? serverData[key] : undefined;

        if (JSON.stringify(currentValue) !== JSON.stringify(serverValue)) {
            changedFields[key] = currentValue;
        }
    });

    return changedFields;
}

// 💡 [영구 격리 패치] 본인(currentStudent) 변경 데이터만 안전 저장
async function updateFastFirebaseStudent(student) {
    if (!student || !student.name) return;

    const studentName = String(student.name).trim();
    const sName = encodeURIComponent(studentName);

    // 대기열에 넣기 전에 변경 의도를 고정합니다. 앞선 저장 결과와 재비교하지 않습니다.
    const baseline = studentServerSnapshots[studentName];
    if (!baseline) {
        await syncFreshCurrentStudent(true);
        showUiAlert("저장 확인", "최신 정보를 불러왔습니다. 변경 작업을 다시 시도해주세요.", "");
        return null;
    }
    const capturedBase = cloneStudentSyncData(baseline);
    const changedFields = getChangedStudentFields(
        cloneStudentSyncData(student), capturedBase
    );
    if (Object.keys(changedFields).length === 0) return null;

    try {
        // 변경한 필드 자체가 다른 접속에서 수정되었다면 과거 절대값으로 덮지 않습니다.
        return await runStudentAtomicTransaction(studentName, draft => {
            Object.keys(changedFields).forEach(key => {
                const fresh = JSON.stringify(draft[key]);
                if (fresh !== JSON.stringify(capturedBase[key]) &&
                    fresh !== JSON.stringify(changedFields[key])) {
                    throw new Error("다른 작업에서 데이터가 변경되었습니다. 다시 시도해주세요.");
                }
            });
            Object.assign(draft, changedFields);
            return {};
        });
    } catch (err) {
        console.error("학생 변경 정보 저장 실패:", err);
        await syncFreshCurrentStudent(true);
        if (currentStudent && String(currentStudent.name).trim() === studentName) {
            showUiAlert("저장 확인", err.message, "renderDashboard()");
        }
        return null;
    }
}

// 🛡️ [신규 - 타인 데이터 간섭 원천 차단] 지정한 필드만 부분 수정하는 PATCH 함수
async function patchFirebaseStudentFields(studentName, fieldsToUpdate) {
    if (!studentName || !fieldsToUpdate || Object.keys(fieldsToUpdate).length === 0) return;

    const studentKey = String(studentName).trim();
    const sName = encodeURIComponent(studentKey);
    const payload = cloneStudentSyncData(fieldsToUpdate);

    return queueStudentWrite(studentKey, async () => {
        const response = await fetch(
            `https://learning-explorer-default-rtdb.firebaseio.com/gameData/students/${sName}.json`,
            {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            }
        );

        if (!response.ok) {
            throw new Error("학생 필드 PATCH 실패: HTTP " + response.status);
        }

        // Firebase 기준 상태 갱신
        rememberStudentServerFields(studentKey, payload);

        // 현재 학생 로컬 데이터 동기화
        if (
            currentStudent &&
            String(currentStudent.name).trim() === studentKey
        ) {
            Object.assign(currentStudent, payload);
        }

        // 전체 학생 캐시도 해당 필드만 갱신
        if (window.allStudentsData) {
            const target = window.allStudentsData.find(
                s => s &&
                String(s.name).trim() === studentKey
            );

            if (target) {
                Object.assign(target, payload);
            }
        }

        return response;
    }).catch(e => {
        console.error("파이어베이스 필드 부분 패치 실패:", e);
        throw e;
    });
}

// ==========================================
// 🛡️ Firebase 중요 데이터 원자 저장
// - Firebase REST ETag + If-Match 사용
// - 같은 학생의 동시 수정 충돌 시 최신값으로 다시 시도
// ==========================================
async function runStudentAtomicTransaction(studentName, mutateFn, maxRetries = 6) {
    if (!studentName || typeof mutateFn !== 'function') {
        throw new Error("원자 저장 요청 정보가 올바르지 않습니다.");
    }

    const studentKey = String(studentName).trim();
    const sName = encodeURIComponent(studentKey);
    const url = `https://learning-explorer-default-rtdb.firebaseio.com/gameData/students/${sName}.json`;

    return queueStudentWrite(studentKey, async () => {
        for (let attempt = 0; attempt < maxRetries; attempt++) {
            // 💡 1. 브라우저 디스크 캐시 완전 차단: 무조건 최신 서버 데이터 GET
            const readResponse = await fetch(url, {
                method: 'GET',
                cache: 'no-store',
                headers: {
                    'Cache-Control': 'no-cache',
                    'Pragma': 'no-cache',
                    // 읽은 학생 데이터의 버전 정보를 함께 요청합니다.
                    'X-Firebase-ETag': 'true'
                }
            });

            if (!readResponse.ok) {
                throw new Error("학생 최신 데이터 조회 실패: HTTP " + readResponse.status);
            }

            const etag = readResponse.headers.get('ETag');
            if (!etag) {
                throw new Error('Firebase ETag을 확인할 수 없습니다.');
            }

            const freshData = (await readResponse.json()) || { name: studentKey };
            const draft = cloneStudentSyncData(freshData);

            if (!draft.name) {
                draft.name = studentKey;
            }

            const transactionResult = mutateFn(draft) || {};

            // 트랜잭션 중단 요청 시 롤백
            if (transactionResult.abort) {
                rememberStudentServerState(freshData);

                if (currentStudent && String(currentStudent.name).trim() === studentKey) {
                    currentStudent = freshData;
                }

                if (window.allStudentsData) {
                    const idx = window.allStudentsData.findIndex(
                        s => s && String(s.name).trim() === studentKey
                    );
                    if (idx > -1) window.allStudentsData[idx] = freshData;
                }

                return {
                    committed: false,
                    student: freshData,
                    result: transactionResult
                };
            }

            // 💡 2. [핵심 필드 격리] 실제로 변경된 필드만 추출 (나머지 50여 개 필드는 일절 미포함!)
            const changedFields = {};
            Object.keys(draft).forEach(key => {
                if (key === 'name') return;
                if (JSON.stringify(draft[key]) !== JSON.stringify(freshData[key])) {
                    changedFields[key] = draft[key];
                }
            });

            // 변경된 내용이 없다면 Firebase 통신 생략
            if (Object.keys(changedFields).length === 0) {
                return {
                    committed: true,
                    student: freshData,
                    result: transactionResult
                };
            }

            // 학생 한 명의 최신 데이터에 변경을 적용해 조건부 저장합니다.
            const writeResponse = await fetch(url, {
                method: 'PUT',
                headers: {
                    'Content-Type': 'application/json',
                    'If-Match': etag
                },
                body: JSON.stringify(draft)
            });

            // 다른 기기가 먼저 수정했다면 최신값을 읽고 다시 계산합니다.
            if (writeResponse.status === 412) {
                continue;
            }

            if (!writeResponse.ok) {
                throw new Error(
                    '학생 조건부 저장 실패: HTTP ' + writeResponse.status
                );
            }

            // 최신 서버 데이터에 변경된 필드만 안전 병합
            const committedStudent = Object.assign({}, freshData, changedFields);

            rememberStudentServerState(committedStudent);

            if (currentStudent && String(currentStudent.name).trim() === studentKey) {
                currentStudent = committedStudent;
            }

            if (window.allStudentsData) {
                const idx = window.allStudentsData.findIndex(
                    s => s && String(s.name).trim() === studentKey
                );

                if (idx > -1) {
                    window.allStudentsData[idx] = committedStudent;
                } else {
                    window.allStudentsData.push(committedStudent);
                }
            }

            return {
                committed: true,
                student: committedStudent,
                result: transactionResult
            };
        }

        throw new Error("저장 시도 횟수를 초과했습니다. 네트워크 상태를 확인해주세요.");
    });
}

// ==========================================
// 🛡️ 임의 Firebase 경로 ETag 원자 저장
// ==========================================
async function runFirebasePathAtomicTransaction(url, mutateFn, maxRetries = 6) {
    if (!url || typeof mutateFn !== 'function') {
        throw new Error("원자 저장 요청 정보가 올바르지 않습니다.");
    }

    for (let attempt = 0; attempt < maxRetries; attempt++) {
        const readResponse = await fetch(url, {
            method: 'GET',
            headers: {
                'X-Firebase-ETag': 'true',
                'Cache-Control': 'no-cache'
            }
        });

        if (!readResponse.ok) {
            throw new Error("최신 데이터 조회 실패: HTTP " + readResponse.status);
        }

        const etag =
            readResponse.headers.get('ETag') ||
            readResponse.headers.get('etag');

        if (!etag) {
            throw new Error("Firebase ETag을 확인할 수 없습니다.");
        }

        const currentData = await readResponse.json();
        const draft = cloneStudentSyncData(currentData);
        const transactionResult = mutateFn(draft) || {};

        if (transactionResult.abort) {
            return {
                committed: false,
                data: currentData,
                result: transactionResult
            };
        }

        const nextData = Object.prototype.hasOwnProperty.call(transactionResult, 'data')
            ? transactionResult.data
            : draft;

        const writeResponse = await fetch(url, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
                'If-Match': etag
            },
            body: JSON.stringify(nextData)
        });

        if (writeResponse.status === 412) {
            continue;
        }

        if (!writeResponse.ok) {
            throw new Error("원자 저장 실패: HTTP " + writeResponse.status);
        }

        const savedData = await writeResponse.json();

        return {
            committed: true,
            data: savedData === null ? nextData : savedData,
            result: transactionResult
        };
    }

    throw new Error("동시 저장 충돌이 반복되어 저장하지 못했습니다. 다시 시도해주세요.");
}

function firebaseCollectionToArray(data) {
    if (!data) return [];
    if (Array.isArray(data)) return data.filter(Boolean);
    return Object.values(data).filter(Boolean);
}

// 제출물은 기존 배열 구조를 유지하면서 같은 학생/같은 퀘스트 레코드만 안전 갱신
async function saveSubmissionRecordAtomic(submission) {
    if (!submission || submission.quest_id === undefined || !submission.student_name) {
        throw new Error("제출물 정보가 올바르지 않습니다.");
    }

    const url = 'https://learning-explorer-default-rtdb.firebaseio.com/gameData/submissions.json';

    const tx = await runFirebasePathAtomicTransaction(
        url,
        currentData => {
            const list = firebaseCollectionToArray(currentData);

            const existingIdx = list.findIndex(s =>
                s &&
                String(s.quest_id) === String(submission.quest_id) &&
                String(s.student_name) === String(submission.student_name)
            );

            if (existingIdx > -1) {
                list[existingIdx] = Object.assign(
                    {},
                    list[existingIdx],
                    submission
                );
            } else {
                list.push(submission);
            }

            return {
                data: list
            };
        }
    );

    window.submissionsData = firebaseCollectionToArray(tx.data);

    return tx;
}

// Firebase 객체 내부 키에서 사용하기 위한 안전 문자열
function makeFirebaseObjectKey(value) {
    return encodeURIComponent(String(value || '')).replace(/\./g, '%2E');
}

// 특정 날짜를 기준으로 KST 월요일 키 생성
function getKSTMondayKeyForDate(dateObj = new Date()) {
    const utc = dateObj.getTime() + (dateObj.getTimezoneOffset() * 60000);
    const kstDate = new Date(utc + (9 * 60 * 60 * 1000));

    const day = kstDate.getDay();
    const diffToMonday = (day === 0 ? -6 : 1) - day;

    kstDate.setDate(kstDate.getDate() + diffToMonday);

    const y = kstDate.getFullYear();
    const m = String(kstDate.getMonth() + 1).padStart(2, '0');
    const d = String(kstDate.getDate()).padStart(2, '0');

    return `${y}-${m}-${d}`;
}

// 퀘스트 반복 주기별 보상 중복 방지 키
function getQuestRewardCycleKey(qObj, dateObj = new Date()) {
    const repeatCycle = qObj ? String(qObj.repeat_cycle || '1회성') : '1회성';

    if (repeatCycle === '일일반복') {
        return getKSTDateString(dateObj);
    }

    if (repeatCycle === '주간반복') {
        return getKSTMondayKeyForDate(dateObj);
    }

    if (repeatCycle === '월반복') {
        return getKSTDateString(dateObj).slice(0, 7);
    }

    return 'ONCE';
}

function getQuestRewardClaimKey(qObj, dateObj = new Date()) {
    const questId = qObj ? String(qObj.quest_id || '') : '';
    const cycleKey = getQuestRewardCycleKey(qObj, dateObj);

    return makeFirebaseObjectKey(questId + '|' + cycleKey);
}

// 퀘스트 보상 지급/회수 원자 처리
// quest_reward_claims는 Firebase 전용 보상 중복 방지 필드이며 시트 컬럼은 변경하지 않음
async function applyQuestRewardAtomic(
    studentName,
    qObj,
    rewardGold,
    rewardPoint,
    rewardExp,
    grantReward,
    cycleDate = new Date(),
    assumeRewarded = false
) {
    const claimKey = getQuestRewardClaimKey(qObj, cycleDate);

    return runStudentAtomicTransaction(
        studentName,
        student => {
            let claims = {};

            if (
                student.quest_reward_claims &&
                typeof student.quest_reward_claims === 'object' &&
                !Array.isArray(student.quest_reward_claims)
            ) {
                claims = Object.assign({}, student.quest_reward_claims);
            }

            const claimState = claims[claimKey];
            const isRewarded =
                claimState === true ||
                claimState === 'rewarded';

            const isReverted =
                claimState === 'reverted';

            if (grantReward) {
                if (isRewarded) {
                    return {
                        abort: true,
                        code: 'ALREADY_REWARDED'
                    };
                }

                student.game_money =
                    (Number(student.game_money) || 0) +
                    Number(rewardGold || 0);

                student.bonus_points =
                    (Number(student.bonus_points) || 0) +
                    Number(rewardPoint || 0);

                student.exp =
                    (Number(student.exp) || 0) +
                    Number(rewardExp || 0);

                student.quest_count =
                    (Number(student.quest_count) || 0) + 1;

                const expMax = Number(sysConfig.exp_max) || 200;
                const pointsPerLevel = Number(sysConfig.points_per_level) || 3;

                let leveledUp = false;

                while (student.exp >= expMax) {
                    student.exp -= expMax;
                    student.level = (Number(student.level) || 1) + 1;
                    student.level_points =
                        (Number(student.level_points) || 0) +
                        pointsPerLevel;

                    leveledUp = true;
                }

                claims[claimKey] = 'rewarded';
                student.quest_reward_claims = claims;

                return {
                    leveledUp: leveledUp,
                    level: Number(student.level) || 1
                };
            }

            if (isReverted) {
                return {
                    abort: true,
                    code: 'ALREADY_REVERTED'
                };
            }

            if (!isRewarded && !assumeRewarded) {
                return {
                    abort: true,
                    code: 'NOT_REWARDED'
                };
            }

            // 기존 취소 로직과 동일하게 현재 레벨 자체는 되돌리지 않음
            student.bonus_points = Math.max(
                0,
                (Number(student.bonus_points) || 0) -
                Number(rewardPoint || 0)
            );

            student.game_money = Math.max(
                0,
                (Number(student.game_money) || 0) -
                Number(rewardGold || 0)
            );

            student.exp = Math.max(
                0,
                (Number(student.exp) || 0) -
                Number(rewardExp || 0)
            );

            student.quest_count = Math.max(
                0,
                (Number(student.quest_count) || 0) - 1
            );

            claims[claimKey] = 'reverted';
            student.quest_reward_claims = claims;

            return {
                reverted: true
            };
        }
    );
}

// students 루트가 배열이든 객체든 이름으로 실제 학생 객체 참조 반환
function getStudentFromFirebaseRoot(studentsRoot, studentName) {
    const targetName = String(studentName || '').trim();

    if (!studentsRoot || !targetName) return null;

    if (Array.isArray(studentsRoot)) {
        return studentsRoot.find(
            s => s &&
            String(s.name).trim() === targetName
        ) || null;
    }

    if (
        studentsRoot[targetName] &&
        String(studentsRoot[targetName].name || '').trim() === targetName
    ) {
        return studentsRoot[targetName];
    }

    const keys = Object.keys(studentsRoot);

    for (let i = 0; i < keys.length; i++) {
        const student = studentsRoot[keys[i]];

        if (
            student &&
            String(student.name || '').trim() === targetName
        ) {
            return student;
        }
    }

    return null;
}

// students 루트 원자 저장 후 브라우저 캐시와 기준 스냅샷도 최신화
function applyFirebaseStudentRootToLocal(studentsRoot, studentNames) {
    (studentNames || []).forEach(studentName => {
        const fresh = getStudentFromFirebaseRoot(
            studentsRoot,
            studentName
        );

        if (!fresh || !fresh.name) return;

        const freshStudent = cloneStudentSyncData(fresh);

        rememberStudentServerState(freshStudent);

        if (window.allStudentsData) {
            const idx = window.allStudentsData.findIndex(
                s => s &&
                String(s.name).trim() === String(studentName).trim()
            );

            if (idx > -1) {
                window.allStudentsData[idx] = freshStudent;
            } else {
                window.allStudentsData.push(freshStudent);
            }
        }

        if (
            currentStudent &&
            String(currentStudent.name).trim() === String(studentName).trim()
        ) {
            currentStudent = freshStudent;
        }
    });
}

// 💡 [2번 해결] 디바이스 타임존 무관 100% 한국 표준시(KST) YYYY-MM-DD 생성 공용 함수
function getKSTDateString(dateObj = new Date()) {
    const utc = dateObj.getTime() + (dateObj.getTimezoneOffset() * 60000);
    const kst = new Date(utc + (9 * 60 * 60 * 1000));
    const y = kst.getFullYear();
    const m = String(kst.getMonth() + 1).padStart(2, '0');
    const d = String(kst.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
}

// 💡 [4번 해결] 파티 던전 등 동시 접속 시 다른 학생의 보상 덮어쓰기를 방어하는 초경량 1인 동기화
async function syncFreshCurrentStudent(silent = true) {
    if (!currentStudent || !currentStudent.name) return;
    const studentName = String(currentStudent.name).trim();
    const sName = encodeURIComponent(studentName);
    try {
        return await queueStudentWrite(studentName, async () => {
            const res = await fetch(`https://learning-explorer-default-rtdb.firebaseio.com/gameData/students/${sName}.json`, {
                cache: 'no-store'
            });
            if (!res.ok) throw new Error("학생 최신 데이터 조회 실패: HTTP " + res.status);
            const freshData = await res.json();
            if (!freshData || String(freshData.name || '').trim() !== studentName) return;
            rememberStudentServerState(freshData);
            if (window.allStudentsData) {
                const idx = window.allStudentsData.findIndex(s => s && String(s.name).trim() === studentName);
                if (idx > -1) window.allStudentsData[idx] = freshData;
            }
            // 응답을 기다리는 사이 학생이 바뀌었으면 현재 화면에는 반영하지 않습니다.
            if (!currentStudent || String(currentStudent.name).trim() !== studentName) return;
            currentStudent = freshData;
            const modal = document.getElementById('detailModal');
            const body = document.getElementById('modalBody');
            const busy = ['uiPopup', 'subModal', 'battleModal', 'globalLoadingOverlay'].some(id => {
                const el = document.getElementById(id);
                return el && el.style.display === 'flex';
            });
            if (!silent && !busy && modal && modal.style.display === 'flex' &&
                body && body.querySelector('.dash-layout')) {
                renderDashboard();
            }
            return freshData;
        });
    } catch (err) {
        console.error("1인 실시간 학생 동기화 실패:", err);
    }
}

// 💡 [매일 오전 7시 이후 최초 1회 강제 캐시 파괴 새로고침 엔진]
function checkDailyMorningReload() {
    try {
        if (document.readyState === 'loading' || document.visibilityState !== 'visible') {
            return false;
        }

        // 기기 시간대와 관계없이 한국 시간으로 판단합니다.
        const kst = new Date(Date.now() + 9 * 60 * 60 * 1000);
        if (kst.getUTCHours() < 7) return false;

        const busyIds = [
            'detailModal', 'subModal', 'battleModal', 'uiPopup',
            'hofModal', 'globalLoadingOverlay', 'loading'
        ];

        const hasOpenWork = busyIds.some(id => {
            const el = document.getElementById(id);
            return el && getComputedStyle(el).display !== 'none';
        });
        if (hasOpenWork) return false;

        // 입력 중에는 새로고침하지 않습니다.
        if (document.querySelector(
            'input:focus, textarea:focus, select:focus, [contenteditable]:focus'
        )) return false;

        // 학생 데이터의 저장·동기화 대기열이 남아 있으면 연기합니다.
        if (Object.keys(studentWriteQueues).length > 0) return false;

        if (
            (typeof battleState !== 'undefined' && battleState.isAutoRunning) ||
            (typeof isEnteringSingleBattle !== 'undefined' && isEnteringSingleBattle) ||
            (typeof raidEntrySaving !== 'undefined' && raidEntrySaving) ||
            (typeof raidRecoveryPromise !== 'undefined' && raidRecoveryPromise) ||
            (typeof weeklyForceResetSaving !== 'undefined' && weeklyForceResetSaving)
        ) return false;

        const todayKey = kst.toISOString().slice(0, 10);

        if (localStorage.getItem('last_daily_morning_reload') === todayKey) {
            return false;
        }

        // 실제로 새로고침할 때만 날짜를 기록합니다.
        localStorage.setItem('last_daily_morning_reload', todayKey);

        const cleanUrl = window.location.origin + window.location.pathname;
        window.location.replace(cleanUrl + '?_reload=' + Date.now());
        return true;
    } catch (e) {
        console.error('아침 자동 새로고침 검사 예외:', e);
    }

    return false;
}

// DOM과 스크립트 초기화 후 첫 새로고침 검사를 실행합니다.
window.addEventListener('DOMContentLoaded', checkDailyMorningReload);

// 자동 동기화: 화면 복귀(탭 전환/화면 켜짐) 시에는 7시 검사 및 대시보드 화면 즉시 갱신
let studentBackgroundSyncRunning = false;
async function syncStudentInBackground(isWakeUp = false) {
    if (checkDailyMorningReload()) return; // 7시 리로드 대상이면 리로드 실행 후 중단
    if (studentBackgroundSyncRunning || document.visibilityState !== 'visible') return;
    studentBackgroundSyncRunning = true;
    try {
        // 화면을 다시 켰을 때(wakeUp)는 silent를 false로 주어 대시보드를 최신 횟수/상자로 갱신
        await syncFreshCurrentStudent(!isWakeUp);
    } finally {
        studentBackgroundSyncRunning = false;
    }
}

document.addEventListener('visibilitychange', () => syncStudentInBackground(true));
window.addEventListener('focus', () => syncStudentInBackground(true));
setInterval(() => syncStudentInBackground(false), 20000);
let originalStats = { hp: 5, atk: 5, def: 5, luk: 5 };
let currentEquipType = 'weapon';
let sysConfig = {};
let mercenariesData = []; // 💡 [신규] 동료(용병) 데이터 전역 변수
let worldBossesData = []; // 💡 [신규] 월드 보스 데이터 전역 변수 🐲
let worldBossState = { current_hp: 150000, max_hp: 150000, contributions: {}, is_cleared: false };
// 💡 유물 효과 한글 번역 사전 (ui 표시용)
const relicEffectTranslator = {
    'hp_up': '최대 체력 증가(고정)',
    'atk_up': '공격력 증가(고정)',
    'def_up': '방어력 증가(고정)',
    'luk_up': '행운 증가(고정)',
    'hp_mult': '최대 체력 증가(비율)',
    'atk_mult': '공격력 증가(비율)',
    'def_mult': '방어력 증가(비율)',
    'hp_regen': '턴 종료 시 체력 회복',
    'dodge_up': '회피 확률 증가',
    'crit_up': '치명타 확률 증가',
    'crit_dmg': '치명타 데미지 증가',
    'gold_up': '전투 승리 보상 증가',
    'forge_up': '대장간 강화 확률 증가',
    'skill_prob': '스킬 발동 확률 증가' // cool_down 대신 이걸 씁니다.
};
if (typeof enhanceData === 'undefined') var enhanceData = [];
if (typeof skillsData === 'undefined') var skillsData = [];
if (typeof relicsData === 'undefined') var relicsData = [];
if (typeof skinsData === 'undefined') var skinsData = [];
if (typeof noticesData === 'undefined') var noticesData = [];
if (typeof lootBoxesData === 'undefined') var lootBoxesData = [];
if (typeof shopData === 'undefined') var shopData = [];
if (typeof bossList === 'undefined') var bossList = [];
if (typeof questsData === 'undefined') var questsData = [];
if (typeof submissionsData === 'undefined') var submissionsData = [];

let canReroll = true;
let currentTargetSlot = 1;

// 💡 전체 몬스터 데이터와 스킬 데이터를 담을 전역 변수
let monsterList = [];
let monsterSkillsData = [];

// 💡 레이드 전용 전역 변수 추가
let dungeonsData = [];
let isRaidModeSelect = false;
let raidParty = [];
let currentRaidDungeon = null;
let currentRaidStage = 0;
let totalRaidReward = 0;

// 💡 파이어베이스 연동 시 initGameData에서 모든 데이터가 자동 세팅되므로 로드 로그로 대체합니다.
window.addEventListener('DOMContentLoaded', () => {
    console.log("파이어베이스 초고속 데이터베이스 준비 완료");
});

const FIREBASE_DB_URL = "https://learning-explorer-default-rtdb.firebaseio.com/gameData.json";

window.onload = function () {
    fetchFastGameData();
};

async function fetchFastGameData() {
    try {
        const res = await fetch(FIREBASE_DB_URL, {
            cache: 'no-store',
            headers: { 'Cache-Control': 'no-cache' }
        });

        if (!res.ok) {
            throw new Error('데이터 조회 실패: HTTP ' + res.status);
        }

        const data = await res.json();
        if (!data) {
            throw new Error('게임 데이터가 없습니다.');
        }

        // 주간 초기화 확인이 끝난 뒤 학생 선택 화면을 표시합니다.
        await initGameData(data);
        return true;
    } catch (e) {
        console.error('파이어베이스 데이터 로딩 실패:', e);

        showUiAlert(
            '데이터 확인 필요',
            '최신 데이터 또는 주간 초기화를 확인하지 못했습니다.<br>통신 상태를 확인한 뒤 다시 시도해주세요.',
            'fetchFastGameData()'
        );

        return false;
    }
}

// [신규] 수동 동기화 함수 (교사 퀘스트 관리 및 제출자 명단 완벽 동기화 패치)
function manualRefresh() {
    showUiAlert("🔄 동기화 중...", "최신 정보를 불러옵니다.", "");

    fetchFastGameData().then(success => {
        if (!success) return;
        if (currentStudent && window.allStudentsData) {
            currentStudent = window.allStudentsData.find(s => s.name === currentStudent.name) || currentStudent;
            if (document.getElementById('detailModal').style.display === 'flex') {
                renderDashboard();
            }
        }
        closeUiPopup();
    });
}

async function initGameData(data) {
    if (typeof data === 'string' && data.startsWith("Error")) { alert(data); return; }
    sysConfig = data.system.config || {};
    enhanceData = data.system.enhance || [];
    skillsData = data.skills || [];
    relicsData = data.relics || [];
    skinsData = data.skins || [];

    aurasData = firebaseCollectionToArray(data.auras).filter(
        aura => aura && String(aura.aura_id || '').trim() !== ''
    );
    noticesData = data.notices || [];
    lootBoxesData = data.lootBoxes || [];
    shopData = data.shopItems || [];
    // 💡 [안정화] 용병 및 월드보스 데이터가 Object로 들어와도 Array로 완벽 변환
    if (data.mercenaries) mercenariesData = Array.isArray(data.mercenaries) ? data.mercenaries : Object.values(data.mercenaries);
    else mercenariesData = [];

    if (data.worldBosses) worldBossesData = Array.isArray(data.worldBosses) ? data.worldBosses : Object.values(data.worldBosses);
    else worldBossesData = [];

    // 💡 [핵심] 웹페이지에서 작성/조회하는 퀘스트 및 제출물 데이터 정상 바인딩
    if (data.quests) window.questsData = Array.isArray(data.quests) ? data.quests : Object.values(data.quests);
    if (data.submissions) window.submissionsData = Array.isArray(data.submissions) ? data.submissions : Object.values(data.submissions);
    if (data.monsters) monsterList = Array.isArray(data.monsters) ? data.monsters : Object.values(data.monsters);
    if (data.monsterSkills) monsterSkillsData = Array.isArray(data.monsterSkills) ? data.monsterSkills : Object.values(data.monsterSkills);
    if (data.dungeons) dungeonsData = Array.isArray(data.dungeons) ? data.dungeons : Object.values(data.dungeons);
    if (data.bosses) bossList = Array.isArray(data.bosses) ? data.bosses : Object.values(data.bosses);

    initWorldBossState();
    
    // 💡 [필수 호출] 매주 월요일 자정 주간 횟수 자동 초기화 검사 및 실행
    await checkAndPerformWeeklyReset(data);

    // 💡 학생 개별 방 객체(Object Map)를 안전 변환 + 이름 키 정본 우선 + 시트 행 순서 정렬
    let studentsArray = [];
    if (data.students) {
        const uniqueStudentMap = {};

        if (Array.isArray(data.students)) {
            data.students.forEach(s => {
                if (!s || !s.name || String(s.name).trim() === "") return;
                const sName = String(s.name).trim();
                uniqueStudentMap[sName] = s;
            });
        } else {
            Object.entries(data.students).forEach(([key, s]) => {
                if (!s || !s.name || String(s.name).trim() === "") return;

                const sName = String(s.name).trim();
                const isCanonicalNameKey = String(key).trim() === sName;

                if (isCanonicalNameKey || !uniqueStudentMap[sName]) {
                    uniqueStudentMap[sName] = s;
                }
            });
        }

        studentsArray = Object.values(uniqueStudentMap);
        studentsArray.sort((a, b) => (Number(a.sheet_order) || 999) - (Number(b.sheet_order) || 999));

        // 🛡️ 현재 Firebase 데이터를 학생별 저장 비교 기준으로 등록
        studentsArray.forEach(student => {
            rememberStudentServerState(student);
        });
    }

    renderButtons(studentsArray);

    // 같은 탭을 새로고침했다면 완료되지 않은 입장 차감을 복구합니다.
    if (typeof recoverPendingRaidEntry === 'function' && !raidEntrySaving) {
        recoverPendingRaidEntry().catch(err => {
            console.error('레이드 입장 횟수 복구 실패:', err);

            showUiAlert(
                '레이드 복구 대기',
                '일부 파티원의 횟수를 아직 복구하지 못했습니다.<br>통신 상태를 확인한 뒤 다시 시도해주세요.',
                'retryPendingRaidEntry()'
            );
        });
    }
}

// 💡 [정밀 계산] 디바이스 환경 무관 KST 기준 이번 주 월요일 날짜 키(YYYY-MM-DD) 반환
function getKSTMondayKey() {
    // 월요일 오전 6시(KST)를 주간 전환 기준으로 사용합니다. (9시간 - 6시간 = +3시간)
    const kst = new Date(Date.now() + 3 * 60 * 60 * 1000);
    const day = kst.getUTCDay();
    kst.setUTCDate(kst.getUTCDate() + (day === 0 ? -6 : 1) - day);
    return kst.toISOString().slice(0, 10);
}

// 💡 [신규] Firebase 기반 주간 횟수 자동 초기화 엔진 (오프셋 버그 완전 해결)
function getWeeklyResetFields() {
    return {
        weekly_battles: Number(sysConfig.max_weekly_battles) || 2,
        weekly_boss: Number(sysConfig.max_weekly_boss) || 3,
        weekly_raid: Number(sysConfig.max_weekly_raid) || 1,
        weekly_tower: Number(sysConfig.max_weekly_tower) || 1
    };
}

async function checkAndPerformWeeklyReset(data) {
    if (!data || !data.students) return;

    const week = getKSTMondayKey();
    const loadedWeek = String(
        data.system?.config?.last_weekly_reset || ''
    ).trim();

    const students = firebaseCollectionToArray(data.students);
    const targetStudents = loadedWeek >= week
        ? students.filter(s => s && s.name && String(s.weekly_reset_key || '').trim() < week)
        : students.filter(s => s && s.name);

    // 전체 기준일과 모든 학생의 개별 초기화 키가 이번 주 이상이면 즉시 종료합니다.
    if (loadedWeek >= week && targetStudents.length === 0) return;

    const url = 'https://learning-explorer-default-rtdb.firebaseio.com/gameData/system/config/last_weekly_reset.json';

    const response = await fetch(url, { cache: 'no-store' });
    if (!response.ok) {
        throw new Error('초기화 기준일 조회 실패');
    }

    const last = await response.json();
    const limits = getWeeklyResetFields();

    for (const s of targetStudents) {
        const tx = await runStudentAtomicTransaction(s.name, student => {
            const studentWeek = String(student.weekly_reset_key || '').trim();

            // 이미 이번 주에 처리했다면 사용 후 잔여 횟수를 유지합니다.
            if (studentWeek >= week) {
                return {};
            }

            // 전체 기준일이 이전 주였거나, 학생 개인 키가 이전 주 날짜로 누락된 경우 초기화합니다.
            if ((last && String(last) < week) || (studentWeek !== '' && studentWeek < week)) {
                Object.assign(student, limits);
            }

            // 횟수와 초기화 기준일을 같은 트랜잭션에서 저장합니다.
            student.weekly_reset_key = week;
            return {};
        });

        Object.assign(s, tx.student);
    }

    // 전체 기준일이 이전 주였다면 학생 전원의 처리가 끝난 뒤 기준일을 확정합니다.
    if (!last || String(last) < week) {
        await runFirebasePathAtomicTransaction(url, current => ({
            data: typeof current === 'string' && current > week
                ? current
                : week
        }));
    }

    sysConfig.last_weekly_reset = week;
}

// 💡 백그라운드 이미지 캐싱 함수 (화면에는 보이지 않음)
function preloadGameImages() {
    const urlsToPreload = [];

    // 1. 모든 몬스터 이미지 주소 수집
    if (monsterList && monsterList.length > 0) {
        monsterList.forEach(m => { if (m.icon_url) urlsToPreload.push(m.icon_url); });
    }

    // 2. 모든 스킨(아바타) 이미지 주소 수집
    if (skinsData && skinsData.length > 0) {
        skinsData.forEach(s => { if (s.skin_url) urlsToPreload.push(s.skin_url); });
    }

    // 브라우저의 Image 객체를 생성하여 주소를 할당하면 자동으로 캐시에 저장됨
    urlsToPreload.forEach(url => {
        const img = new Image();
        img.src = url;
    });
    console.log("✅ 총 " + urlsToPreload.length + "개의 이미지가 백그라운드에서 캐싱되었습니다.");
}

function renderButtons(students) {
    // 레이드에서 학생들 스탯을 통째로 꺼내오기 위해 글로벌 변수에 원본 저장
    window.allStudentsData = students;

    const grid = document.getElementById('studentGrid');
    document.getElementById('loading').style.display = 'none';
    grid.innerHTML = '';

    students.forEach(s => {
        if (!s.name) return;

        // 💡 [빈칸일 때만 채우기] 비어있는 항목만 기본값 채우고, 기존 데이터는 100% 보존
        if (s.level === undefined || s.level === "" || Number(s.level) === 0) s.level = 1;
        if (s.hp_points === undefined || s.hp_points === "") s.hp_points = 5;
        if (s.atk_points === undefined || s.atk_points === "") s.atk_points = 5;
        if (s.def_points === undefined || s.def_points === "") s.def_points = 5;
        if (s.luk_points === undefined || s.luk_points === "") s.luk_points = 5;
        if (s.weekly_battles === undefined || s.weekly_battles === "") s.weekly_battles = Number(sysConfig.max_weekly_battles) || 2;
        if (s.weekly_boss === undefined || s.weekly_boss === "") s.weekly_boss = Number(sysConfig.max_weekly_boss) || 3;
        if (s.weekly_raid === undefined || s.weekly_raid === "") s.weekly_raid = Number(sysConfig.max_weekly_raid) || 1;
        if (s.weekly_tower === undefined || s.weekly_tower === "") s.weekly_tower = Number(sysConfig.max_weekly_tower) || 1;
        if (!s.equipped_skin || s.equipped_skin === "") s.equipped_skin = "HD001";
        if (!s.unlocked_skins || s.unlocked_skins === "") s.unlocked_skins = "!HD001,!HD002,!HD003,!HD004,!HD005,!HD006,!HD007,!HD008";

        const btn = document.createElement('button');
        const themeColor = getJobColor(s.blessing);
        btn.className = 'student-btn ' + (s.blessing ? 'btn-' + themeColor : '');
        if (!s.blessing) btn.style.backgroundColor = '#E2E8F0';

        // 🩹 [신규] 실시간 부상/도주 패널티 타이머 계산
        let injuryHtml = '';
        if (s.penalty_end_time) {
            const now = new Date().getTime();
            const remainMs = Number(s.penalty_end_time) - now;
            if (remainMs > 0) {
                const remainH = Math.floor(remainMs / (1000 * 60 * 60));
                const remainM = Math.floor((remainMs % (1000 * 60 * 60)) / (1000 * 60));
                const timeText = remainH > 0 ? `${remainH}h ${remainM}m` : `${remainM}m`;
                injuryHtml = `<div class="injury-badge">🩹 ${timeText}</div>`;
            }
        }

        btn.innerHTML = injuryHtml + '<div style="width:100%; line-height:1.2; white-space:normal;">' + getTitleHtml(s) + '</div><div style="font-size: 0.88em; font-weight:bold; color:var(--TextSub); margin-top:5px; white-space:nowrap;">📚 ' + (s.reading_count || 0) + '편</div>';

        // 💡 학생 클릭 로직: 레이드 선택 분기를 없애고 바로 학생 정보 열기
        btn.onclick = () => {
            // 💡 항상 최신 allStudentsData에서 학생 객체를 찾아 할당
            const freshStudent = (window.allStudentsData || []).find(st => st && st.name === s.name) || s;
            currentStudent = freshStudent;
            openStudentDetail();
        };
        grid.appendChild(btn);
    });
}

// 💡 1. 본인 확인 로그인 흐름 (진입 즉시 1인 최신 데이터 자동 동기화)
async function openStudentDetail() {
    // 💡 [4번 방어] 입장 직전 서버에서 최신 상태(파티 보상/경험치 등)를 먼저 가져옴
    await syncFreshCurrentStudent(true);

    // 🚨 [신규] 교사 모드가 활성화되어 있다면, 학생 비밀번호를 묻지 않고 바로 입장(프리패스)합니다!
    if (isTeacherMode) {
        openStudentDetailAfterAuth();
        return;
    }

    const rawPw = currentStudent.password || '';
    if (rawPw === '') {
        // 비밀번호가 없으면 최초 설정 화면
        showPasswordSetupPrompt();
    } else {
        // 비밀번호가 있으면 로그인 화면
        showPasswordLoginPrompt();
    }
}

// 💡 2. 인증 성공 시 호출되는 진짜 대시보드 오픈 함수 (기존 openStudentDetail 역할)
function openStudentDetailAfterAuth() {
    const modal = document.getElementById('detailModal');
    modal.style.display = 'flex';
    // 💡 [대소문자 완벽 방어] 미각성("")이거나 temp/TEMP 등 대소문자 무관하게 가호 선택창 오픈
    const isTempBlessing = String(currentStudent.blessing || '').trim().toUpperCase() === 'TEMP';
    if (!currentStudent.blessing || isTempBlessing) showBlessingSelection();
    else renderDashboard();

    // 💡 최신 공지사항 점검 및 강제 알림 팝업 (교사 모드가 아닐 때만 실행!)
    if (!isTeacherMode) {
        const activeNotices = noticesData.filter(n => String(n.is_active).toLowerCase() === 'true');
        if (activeNotices.length > 0) {
            const latestNoticeId = activeNotices[activeNotices.length - 1].notice_id;
            if (String(currentStudent.last_read_notice) !== String(latestNoticeId)) {
                // 아직 안 읽은 공지가 있다면 뱃지 유지 + 강제 팝업 알림
                document.getElementById('noticeBadge').style.display = 'flex';
                setTimeout(() => {
                    showUiAlert("📢 새로운 소식", "새로운 공지사항이 등록되었습니다!<br><br><span style='color:var(--Red); font-size:0.9em;'>(화면 상단의 [길드 게시판]을 꼭 확인해주세요.)</span>", "");
                }, 500);
            } else {
                // 모두 읽었다면 뱃지 숨김
                document.getElementById('noticeBadge').style.display = 'none';
            }
        }
    }
}

// 💡 1. 최초 핀번호 설정 팝업 (엔터키 지원)
function showPasswordSetupPrompt() {
    document.getElementById('uiPopupTitle').innerHTML = '🔒 비밀번호 설정';
    document.getElementById('uiPopupMessage').innerHTML = '내 계정을 보호할 <b>4자리 숫자 PIN</b>을 설정하세요.<br><br><input type="password" id="uiPopupInput" class="num-input" style="width:80%; background:#111; color:#fff; border:1px solid var(--Highlight);" maxlength="4" placeholder="숫자 4자리">';
    let confirmScript = "let val = document.getElementById('uiPopupInput').value; processPasswordSetup(val);";
    document.getElementById('uiPopupButtons').innerHTML =
        '<button style="flex:1; padding:12px; border-radius:10px; border:none; background:#444; color:white; font-size:1.1em; cursor:pointer;" onclick="closeUiPopup()">취소</button>' +
        '<button id="uiPopupConfirmBtn" style="flex:1; padding:12px; border-radius:10px; border:none; background:#4d94ff; color:white; font-weight:bold; font-size:1.1em; cursor:pointer;" onclick="' + confirmScript + '">확인</button>';
    document.getElementById('uiPopup').style.display = 'flex';

    setTimeout(() => {
        const inputEl = document.getElementById('uiPopupInput');
        inputEl.focus();
        inputEl.addEventListener("keypress", function (event) {
            if (event.key === "Enter") {
                event.preventDefault();
                document.getElementById('uiPopupConfirmBtn').click();
            }
        });
    }, 100);
}

// 💡 4. 핀번호 설정 검증 및 저장 (핀포인트 PATCH 전환)
function processPasswordSetup(pin) {
    if (!/^\d{4}$/.test(pin)) {
        showUiAlert('❌ 오류', '비밀번호는 반드시 <b>숫자 4자리</b>여야 합니다.', 'showPasswordSetupPrompt()');
        return;
    }

    currentStudent.password = '!' + pin;
    closeUiPopup();

    openStudentDetailAfterAuth();
    patchFirebaseStudentFields(currentStudent.name, { password: '!' + pin });
}

// 💡 2. 로그인 팝업 (엔터키 지원)
function showPasswordLoginPrompt() {
    document.getElementById('uiPopupTitle').innerHTML = '🔒 본인 확인';
    document.getElementById('uiPopupMessage').innerHTML = '<span style="color:var(--Highlight); font-weight:bold;">' + currentStudent.name + '</span> 모험가의 <b>비밀번호 4자리</b>를 입력하세요.<br><br><input type="password" id="uiPopupInput" class="num-input" style="width:80%; background:#111; color:#fff; border:1px solid var(--Highlight);" maxlength="4">';
    let confirmScript = "let val = document.getElementById('uiPopupInput').value; processPasswordLogin(val);";
    document.getElementById('uiPopupButtons').innerHTML =
        '<button style="flex:1; padding:12px; border-radius:10px; border:none; background:#444; color:white; font-size:1.1em; cursor:pointer;" onclick="closeUiPopup()">취소</button>' +
        '<button id="uiPopupConfirmBtn" style="flex:1; padding:12px; border-radius:10px; border:none; background:#4d94ff; color:white; font-weight:bold; font-size:1.1em; cursor:pointer;" onclick="' + confirmScript + '">확인</button>';
    document.getElementById('uiPopup').style.display = 'flex';

    setTimeout(() => {
        const inputEl = document.getElementById('uiPopupInput');
        inputEl.focus();
        inputEl.addEventListener("keypress", function (event) {
            if (event.key === "Enter") {
                event.preventDefault();
                document.getElementById('uiPopupConfirmBtn').click();
            }
        });
    }, 100);
}

// 💡 6. 로그인 핀번호 검증
function processPasswordLogin(pin) {
    // 시트에 저장된 비번에서 !를 떼어내고 비교
    const correctPin = String(currentStudent.password).replace('!', '').trim();

    if (pin === correctPin) {
        closeUiPopup();
        openStudentDetailAfterAuth();
    } else {
        showUiAlert('❌ 오류', '비밀번호가 일치하지 않습니다.', 'showPasswordLoginPrompt()');
    }
}

function showBlessingSelection() {
    const body = document.getElementById('modalBody');
    const baseJobs = ['WARRIOR', 'ARCHER', 'MAGE', 'ROGUE'];

    let cardsHtml = baseJobs.map(jobKey => {
        const j = JOB_SYSTEM[jobKey];
        const colorVar = 'var(--' + j.color + ')';
        return `
            <div style="background:#FFFFFF; border:2px solid ${colorVar}; border-radius:14px; padding:16px; margin-bottom:12px; text-align:left; box-shadow:0 3px 8px rgba(0,0,0,0.05); cursor:pointer; transition:0.2s;"
                 onmouseover="this.style.transform='translateY(-2px)'" onmouseout="this.style.transform='none'"
                 onclick="showUiConfirm('⚔️ 직업 선택', '<b>[${j.name}]</b> 직업을 선택하시겠습니까?<br><span style=\\'font-size:0.85em; color:var(--TextSub);\\'>${j.desc}<br><b style=\\'color:${colorVar};\\'>${j.passiveText}</b></span>', 'saveBlessing(\\'${jobKey}\\')')">
                <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
                    <span style="font-size:1.25em; font-weight:bold; color:${colorVar};">${j.icon} ${j.name}</span>
                    <span class="small-btn" style="background:${colorVar}; font-size:0.8em;">선택하기</span>
                </div>
                <div style="font-size:0.9em; color:var(--TextMain); margin-bottom:6px;">${j.desc}</div>
                <div style="font-size:0.82em; font-weight:bold; color:var(--TextSub); background:#F8FAFC; padding:6px 10px; border-radius:6px; border:1px solid var(--BorderColor);">
                    ✨ 패시브: ${j.passiveText}
                </div>
            </div>
        `;
    }).join('');

    const reqLv = Number(sysConfig.require_level) || 5;
    const reqBooks = Number(sysConfig.require_books) || 8;

    body.innerHTML = `
        <h2 style="color:var(--Highlight); margin-top:0;">⚔️ 모험가 직업 선택</h2>
        <p style="color:var(--TextSub); font-size:0.9em; margin-bottom:20px;">${currentStudent.name} 모험가여, 앞으로 나아갈 기본 직업을 선택하세요.<br><span style="font-size:0.85em; color:var(--TextGold);">(레벨 ${reqLv} 달성 및 독서록 ${reqBooks}편 작성 시 2차 상위직업으로 전직할 수 있습니다)</span></p>
        <div style="max-height:450px; overflow-y:auto; padding-right:4px;">
            ${cardsHtml}
        </div>
    `;
}

function saveBlessing(bId) {
    document.getElementById('modalBody').innerHTML = '<h3 style="margin-top: 50px; color:var(--Highlight);">각성 진행 중...</h3>';

    // 💡 [대소문자 완벽 방어] temp/TEMP 대소문자 무관 + 기존 레벨/재화 검증으로 증발 원천 차단
    const isTempBlessing = String(currentStudent.blessing || '').trim().toUpperCase() === 'TEMP';
    const hasExistingData = isTempBlessing || (Number(currentStudent.level) > 1) || (Number(currentStudent.game_money) > 0) || (Number(currentStudent.reading_count) > 0);
    currentStudent.blessing = bId;

    // 💡 순수 최초 등록 신규 유저일 때만 초기 기본값 세팅
    if (!hasExistingData) {
        if (!currentStudent.password || currentStudent.password === "") currentStudent.password = '!1234';
        if (currentStudent.hp_points === undefined || currentStudent.hp_points === "") currentStudent.hp_points = 5;
        if (currentStudent.atk_points === undefined || currentStudent.atk_points === "") currentStudent.atk_points = 5;
        if (currentStudent.def_points === undefined || currentStudent.def_points === "") currentStudent.def_points = 5;
        if (currentStudent.luk_points === undefined || currentStudent.luk_points === "") currentStudent.luk_points = 5;
        
        if (currentStudent.level === undefined || currentStudent.level === "") currentStudent.level = 1;
        if (currentStudent.exp === undefined || currentStudent.exp === "") currentStudent.exp = 0;
        if (currentStudent.level_points === undefined || currentStudent.level_points === "") currentStudent.level_points = 0;
        if (currentStudent.bonus_points === undefined || currentStudent.bonus_points === "") currentStudent.bonus_points = 0;
        if (currentStudent.game_money === undefined || currentStudent.game_money === "") currentStudent.game_money = 0;

        if (!currentStudent.equipped_skin || currentStudent.equipped_skin === "") currentStudent.equipped_skin = "HD001";

        const rawSkins = String(currentStudent.unlocked_skins || "").replace(/!/g, '');
        let mySkins = rawSkins ? rawSkins.split(',').map(x => x.trim()).filter(Boolean) : [];
        const defaultSkins = ['HD001', 'HD002', 'HD003', 'HD004', 'HD005', 'HD006', 'HD007', 'HD008'];
        defaultSkins.forEach(ds => {
            if (!mySkins.includes(ds)) mySkins.push(ds);
        });
        currentStudent.unlocked_skins = "!" + mySkins.join(',');
    }

    renderDashboard();
    patchFirebaseStudentFields(currentStudent.name, {
        blessing: bId,
        password: currentStudent.password,
        hp_points: currentStudent.hp_points,
        atk_points: currentStudent.atk_points,
        def_points: currentStudent.def_points,
        luk_points: currentStudent.luk_points,
        level: currentStudent.level,
        exp: currentStudent.exp,
        level_points: currentStudent.level_points,
        bonus_points: currentStudent.bonus_points,
        game_money: currentStudent.game_money,
        equipped_skin: currentStudent.equipped_skin,
        unlocked_skins: currentStudent.unlocked_skins
    });
}

// ==========================================
// 대시보드 메인 (스탯 보너스 분리 표기: 장비=초록, 유물=주황)
// ==========================================
// --- 대시보드 렌더링 함수 중 스탯 계산 부분 수정 ---
function renderDashboard() {
    const s = currentStudent;
    const body = document.getElementById('modalBody');

    // 💡 대시보드 원래 너비(900px)로 안전 원복
    const modalContent = document.querySelector('#detailModal .modal-content');
    if (modalContent) modalContent.style.maxWidth = '900px';

    const actualReading = Number(s.reading_count) || 0;
    const appliedReading = actualReading; // 💡 주간 제한 해제: 작성한 독서록 전체 즉시 인정

    const ppb = Number(sysConfig.point_per_book) || 4;
    const totalPoints = appliedReading * ppb + (Number(s.bonus_points) || 0);

    const baseHp = Number(s.hp_points) || 5;
    const baseAtk = Number(s.atk_points) || 5;
    const baseDef = Number(s.def_points) || 5;
    const baseLuk = Number(s.luk_points) || 5;

    const usedHp = Math.max(0, baseHp - 5);
    const usedAtk = Math.max(0, baseAtk - 5);
    const usedDef = Math.max(0, baseDef - 5);
    const usedLuk = Math.max(0, baseLuk - 5);
    const used = usedHp + usedAtk + usedDef + usedLuk;

    const rW = (Number(sysConfig.rate_weapon) || 7) / 100;
    const rH = (Number(sysConfig.rate_head) || 5) / 100;
    const rB = (Number(sysConfig.rate_body) || 5) / 100;
    const rA = (Number(sysConfig.rate_acc) || 5) / 100;

    const calcEquip = (base, rate, lv) => {
        const val = base * rate * lv;
        return Number.isInteger(val) ? val : Number(val.toFixed(1));
    };

    let equipBonus = {
        hp: calcEquip(baseHp, rH, Number(s.head_lv) || 0),
        atk: calcEquip(baseAtk, rW, Number(s.weapon_lv) || 0),
        def: calcEquip(baseDef, rB, Number(s.body_lv) || 0),
        luk: calcEquip(baseLuk, rA, Number(s.accessory_lv) || 0)
    };

    let relicBonus = { hp: 0, atk: 0, def: 0, luk: 0 };
    const applyRelicBonus = (relicId) => {
        if (relicId && relicId !== 'null' && relicId !== 'false' && String(relicId).trim() !== '') {
            const r = relicsData.find(x => String(x.relic_id) === String(relicId));
            if (r) {
                const val = Number(r.value) || 0;
                const type = String(r.effect_type).toUpperCase();
                if (type.includes('HP') || type.includes('체력')) relicBonus.hp += val;
                if (type.includes('ATK') || type.includes('공격력')) relicBonus.atk += val;
                if (type.includes('DEF') || type.includes('방어력')) relicBonus.def += val;
                if (type.includes('LUK') || type.includes('행운')) relicBonus.luk += val;
            }
        }
    };
    applyRelicBonus(s.relic_1);
    applyRelicBonus(s.relic_2);

    // 💡 [신규] 배치된 동료(용병) 옵션 스탯 합산 (FLAT 및 PERCENT 적용)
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

    // 동료 보너스를 유물 보너스 항목에 합산하여 UI에 통합 표시
    relicBonus.hp += mercBonus.hp;
    relicBonus.atk += mercBonus.atk;
    relicBonus.def += mercBonus.def;
    relicBonus.luk += mercBonus.luk;

    const auraBonus = getAuraStatBonus(s);

    const renderStatHtml = (label, base, eBonus, rBonus, statType) => {
        let totalBonus = eBonus + rBonus + auraBonus[statType];
        let total = base + totalBonus;
        let max = 150;
        let basePercent = Math.min(100, (base / max) * 100);
        let bonusPercent = Math.min(100 - basePercent, (totalBonus / max) * 100);
        let isOvercharge = total >= max;

        let colorMap = { 'hp': 'var(--Green)', 'atk': 'var(--Red)', 'def': 'var(--Purple)', 'luk': 'var(--Yellow)' };
        let baseColor = colorMap[statType] || 'var(--Highlight)';

        let numHtml = '<b style="font-size:1.1em; color:var(--TextMain);">' + base + '</b>';
        if (eBonus > 0) numHtml += ' <span style="color:var(--Blue); font-weight:bold; font-size:0.9em; margin-left:5px;">(+' + eBonus + ')</span>';
        if (rBonus > 0) {
            const displayR = Number.isInteger(rBonus) ? rBonus : Number(rBonus.toFixed(1));
            numHtml += ' <span style="color:var(--TextGold); font-weight:bold; font-size:0.9em; margin-left:5px;">(+' + displayR + ')</span>';
        }

        if (auraBonus[statType] > 0) {
            numHtml +=
                ' <span style="color:var(--Purple); font-weight:bold; font-size:0.9em; margin-left:5px;">' +
                '(오라 +' + auraBonus[statType] + ')</span>';
        }

        let barContainerStyle = 'width: 100%; background: #475569; height: 8px; border-radius: 4px; margin-top: 6px; position: relative;';
        if (isOvercharge) {
            barContainerStyle += ' box-shadow: 0 0 6px 1px rgba(245, 158, 11, 0.8); border: 1px solid #FCD34D;';
        } else {
            barContainerStyle += ' overflow: hidden;';
        }

        let baseRadius = bonusPercent > 0 ? '4px 0 0 4px' : '4px';

        let barHtml = '<div style="' + barContainerStyle + '">';
        barHtml += '<div style="height: 100%; position: absolute; left: 0; top: 0; width: ' + basePercent + '%; background: ' + baseColor + '; z-index: 1; border-radius: ' + baseRadius + ';"></div>';
        if (bonusPercent > 0) {
            barHtml += '<div style="height: 100%; position: absolute; left: calc(' + basePercent + '% - 1px); top: 0; width: calc(' + bonusPercent + '% + 1px); background: repeating-linear-gradient(45deg, #38BDF8, #38BDF8 4px, #7DD3FC 4px, #7DD3FC 8px); z-index: 2; border-radius: 0 4px 4px 0;"></div>';
        }
        barHtml += '</div>';

        return '<div style="width: 100%; margin-bottom: 10px; border-bottom: 1px dashed var(--BorderColor); padding-bottom: 8px;">' +
            '<div style="display:flex; justify-content:space-between; align-items:center;">' +
            '<span style="color:var(--TextSub); font-weight:bold; font-size:0.95em;">' + label + '</span>' +
            '<div>' + numHtml + '</div>' +
            '</div>' + barHtml + '</div>';
    };

    const getSlotHtml = (isUnlocked, equipName, slotTitle, isSkill = false, slotNum = 1) => {
        const slotBgColor = isSkill ? '#F0F9FF' : '#FFF1F2'; // 연한 하늘색, 연한 분홍색
        if (!isUnlocked || String(isUnlocked).toLowerCase() === 'false') {
            return '<div class="slot-row" style="background:var(--BgLock); color:var(--TextLock); border:none;"><div>🔒 ' + slotTitle + ' 잠김</div><button class="small-btn" style="background:var(--TextSub);" onclick="promptUnlockSlot(\'' + (isSkill ? 'skill' : 'relic') + '\', ' + slotNum + ')">[확장]</button></div>';
        } else {
            let displayName = equipName || '미장착';
            let iconHtml = '<span class="icon-box" style="background:var(--BgEmpty); border-color:var(--BorderColor);"></span>';

            if (isSkill && equipName) {
                const sk = skillsData.find(x => String(x.skill_id) === String(equipName));
                displayName = sk ? sk.name : equipName;
                if (sk && sk.icon_url) {
                    let blessClass = sk.blessing ? 'blessing-' + sk.blessing.trim() : 'blessing-None';
                    iconHtml = '<img src="' + sk.icon_url + '" class="skill-icon-pixel ' + blessClass + '" style="margin-right:8px;">';
                }
            } else if (!isSkill && equipName && equipName !== 'null' && equipName !== 'false' && equipName !== true) {
                const relic = relicsData.find(r => String(r.relic_id) === String(equipName));
                if (relic) {
                    displayName = relic.name;
                    iconHtml = '<img src="' + relic.icon_url + '" style="width:24px; height:24px; object-fit:contain; border-radius:4px; background:#FEF3C7; border:2px solid var(--Yellow); image-rendering:pixelated; padding:2px; vertical-align:middle; margin-right:8px;">';
                }
            }

            const clickAttr = isSkill ? 'onclick="openEquipUI(' + slotNum + ')"' : 'onclick="openRelicEquipUI(' + slotNum + ')"';
            return '<div class="slot-row" style="background:' + slotBgColor + '; color:var(--TextMain); border:1px solid var(--BorderColor); box-shadow:0 2px 4px rgba(0,0,0,0.05);"><div>' + iconHtml + ' <span style="font-weight:bold;">' + displayName + '</span></div><button class="small-btn" style="background:var(--BtnShop); border:none;" ' + clickAttr + '>[장착]</button></div>';
        }
    };

    const currentSkinId = s.equipped_skin || 'HD001';
    const skinObj = skinsData.find(x => String(x.skin_id) === String(currentSkinId));
    const skinImgUrl = (skinObj && skinObj.skin_url) ? skinObj.skin_url : 'https://via.placeholder.com/150/444444/FFFFFF?text=NoSkin';

    const currentJobKey = String(s.blessing || '').trim();
        const jobInfo = JOB_SYSTEM[currentJobKey];
        const displayJob = getJobName(s.blessing);
        const jobThemeColor = getJobColor(s.blessing);

        // 💡 2차 전직 자격 판별 (system 시트의 require_level, require_books 실시간 연동)
        const reqLv = Number(sysConfig.require_level) || 5;
        const reqBooks = Number(sysConfig.require_books) || 8;
        const currentLv = Number(s.level) || 1;
        const currentBooks = actualReading;
        const isTier1 = jobInfo ? (jobInfo.tier === 1) : true;
        const isAdvEligible = isTier1 && (currentLv >= reqLv) && (currentBooks >= reqBooks);

        // 💡 경험치/레벨은 보상 지급 트랜잭션에서만 확정하고, 화면 렌더링 중에는 데이터를 수정하지 않음
        const expMax = Number(sysConfig.exp_max) || 200;
        const expPercent = Math.min(100, ((Number(s.exp) || 0) / expMax) * 100);

    const remainStats = totalPoints + (Number(s.level_points) || 0) - used;
    const nBadge = remainStats > 0 ? '<span class="n-badge" style="top:-5px; right:-5px; font-size:0.7em;">N</span>' : '';

    let tabState = window.currentDashTab || 'info';
    if (['forge', 'prep'].includes(tabState)) tabState = 'equip'; // 기존 탭 이름 호환 처리
    window.currentDashTab = tabState;

    const getTabClass = (t) => 'dash-tab ' + (tabState === t ? 'active' : '');
    const getOnclick = (t) => 'onclick="window.currentDashTab=\'' + t + '\'; renderDashboard();"';

    const tabsHtml =
        '<div style="display:flex; margin-bottom:15px; border-bottom: 2px solid var(--BorderColor); overflow-x: auto;">' +
        '  <div class="' + getTabClass('info') + '" ' + getOnclick('info') + '>정보</div>' +
        '  <div class="' + getTabClass('stats') + '" ' + getOnclick('stats') + ' style="position:relative;">능력치' + nBadge + '</div>' +
        '  <div class="' + getTabClass('equip') + '" ' + getOnclick('equip') + '>장비</div>' +
        '  <div class="' + getTabClass('shop') + '" ' + getOnclick('shop') + '>상점</div>' +
        '  <div class="' + getTabClass('bag') + '" ' + getOnclick('bag') + '>가방</div>' +
        '</div>';

    let tabContent = '';
    if (tabState === 'info') {
        const goalCount = Number(sysConfig.goal_count) || 20;
        const goalBadge = actualReading >= goalCount 
            ? '<span style="font-size:0.8em; color:#059669; font-weight:bold; margin-left:4px;">(🎯목표 달성!)</span>' 
            : '<span style="font-size:0.8em; color:var(--TextSub); margin-left:4px;">(목표: ' + goalCount + '편)</span>';

        // 💡 전직 제어 배너 HTML
        let advBannerHtml = '';
        if (jobInfo && jobInfo.tier === 2) {
            advBannerHtml = `<div style="text-align:center; margin-bottom:12px; background:rgba(59, 130, 246, 0.08); padding:8px; border-radius:10px; border:1px solid var(--BorderColor);">
                <span style="font-size:0.85em; color:var(--TextSub);">현재 직업:</span> <b style="color:var(--${jobThemeColor}); font-size:1.1em;">[2차 전직] ${displayJob}</b>
            </div>`;
        } else if (isAdvEligible) {
            advBannerHtml = `<div style="margin-bottom:12px; background:linear-gradient(135deg, #FEF3C7, #FDE68A); padding:10px 14px; border-radius:10px; border:1.5px solid #F59E0B; display:flex; justify-content:space-between; align-items:center;">
                <div style="text-align:left;">
                    <div style="font-weight:bold; color:#B45309; font-size:0.95em;">🎉 2차 상위 직업 전직 가능!</div>
                    <div style="font-size:0.75em; color:#78350F;">전용 스킬, 전용 외형 스킨, 칭호가 즉시 지급됩니다.</div>
                </div>
                <button class="small-btn" style="background:#F59E0B; color:black; font-weight:bold; padding:8px 12px; font-size:0.9em; box-shadow:0 2px 6px rgba(245, 158, 11, 0.4);" onclick="openJobAdvancementModal()">⚔️ 전직하기</button>
            </div>`;
        } else if (isTier1) {
            advBannerHtml = `<div style="margin-bottom:12px; background:#F8FAFC; padding:8px 12px; border-radius:10px; border:1px solid var(--BorderColor); display:flex; justify-content:space-between; align-items:center;">
                <span style="font-size:0.85em; color:var(--TextSub);">현재 직업: <b style="color:var(--${jobThemeColor});">${displayJob}</b></span>
                <span style="font-size:0.8em; color:var(--TextLock);">2차 전직: Lv.${currentLv}/${reqLv} · 독서 ${currentBooks}/${reqBooks}편</span>
            </div>`;
        }

        tabContent =
            advBannerHtml +
            '<div class="stat-row" style="font-size:1.05em; padding-bottom:4px; margin-bottom:6px;"><span style="color:var(--TextSub);">💰 소지 자금</span> <div><b style="color:var(--TextGold);">' + (Number(s.game_money) || 0) + '</b> ' + (sysConfig.game_money_currency || '골드') + '</div></div>' +
            '<div class="stat-row" style="font-size:1.05em; padding-bottom:4px; margin-bottom:6px;"><span style="color:var(--TextSub);">📚 독서록</span> <div><b style="color:var(--TextMain);">' + actualReading + '</b> 편 ' + goalBadge + ' <button class="small-btn" style="background:var(--TextSub); border:none; padding:2px 6px;" onclick="openReadingCountEdit()">수정</button></div></div>' +
            '<div class="stat-row" style="font-size:1.05em; padding-bottom:4px; margin-bottom:6px;"><span style="color:var(--TextSub);">⚔️ 사냥 기회</span> <b style="color:var(--TextGold);">' + (s.weekly_battles !== undefined ? s.weekly_battles : (Number(sysConfig.max_weekly_battles) || 2)) + ' / ' + (Number(sysConfig.max_weekly_battles) || 2) + '</b></div>' +
            '<div class="stat-row" style="font-size:1.05em; padding-bottom:4px; margin-bottom:6px;"><span style="color:var(--TextSub);">💀 보스 도전 기회</span> <b style="color:var(--TextGold);">' + (s.weekly_boss !== undefined ? s.weekly_boss : (Number(sysConfig.max_weekly_boss) || 3)) + ' / ' + (Number(sysConfig.max_weekly_boss) || 3) + '</b></div>' +
            '<div class="stat-row" style="font-size:1.05em; padding-bottom:4px; margin-bottom:6px;"><span style="color:var(--TextSub);">🏰 던전 탐험 기회</span> <b style="color:var(--TextGold);">' + (s.weekly_raid !== undefined ? s.weekly_raid : (Number(sysConfig.max_weekly_raid) || 1)) + ' / ' + (Number(sysConfig.max_weekly_raid) || 1) + '</b></div>' +
            '<div class="stat-row" style="font-size:1.05em; padding-bottom:4px; margin-bottom:6px;"><span style="color:var(--TextSub);">🗼 도전의 탑 기회</span> <b style="color:var(--TextGold);">' + (s.weekly_tower !== undefined ? s.weekly_tower : (Number(sysConfig.max_weekly_tower) || 1)) + ' / ' + (Number(sysConfig.max_weekly_tower) || 1) + '</b></div>' +
            (String(s.last_checkin_date || '') === getKSTDateString()
                ? '<div style="margin-top:8px; padding:8px 12px; background:#ECFDF5; border:1.5px solid #10B981; border-radius:10px; color:#047857; font-size:0.9em; font-weight:bold; text-align:center;">✅ 오늘 출석 완료' + (s.checkin_msg ? ' : "' + escapeAuraHtml(s.checkin_msg) + '"' : '') + '</div>'
                : '<button class="btn-main" style="margin-top:8px; padding:10px; background:linear-gradient(135deg, #10B981, #059669); font-size:1em;" onclick="promptDailyCheckIn()">✅ 오늘 출석체크 & 한마디 남기기</button>'
            ) +
            '<div style="display:flex; gap:10px; margin-top:8px;">' +
            '  <button class="btn-main" style="flex:1; background:var(--BtnShop); display:flex; align-items:center; justify-content:center; gap:5px; padding:10px; font-size:1em;" onclick="openEncyclopedia(\'skill\')"><span style="font-size:1.2em;">📖</span> 도감 확인</button>' +
            '  <button class="btn-main" style="flex:1; background:var(--BtnShop); display:flex; align-items:center; justify-content:center; gap:5px; padding:10px; font-size:1em;" onclick="openStudentQuestBoard()"><span style="font-size:1.2em;">📜</span> 의뢰소 진입</button>' +
            '</div>';
    } else if (tabState === 'stats') {
        tabContent =
            '<div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:15px;">' +
            '  <div style="font-size:1.1em; font-weight:bold; color:var(--TextMain);">잔여 포인트: <span style="color:var(--TextPoint);">' + remainStats + '</span></div>' +
            '  <button class="small-btn" style="background:var(--Highlight); padding:6px 12px; font-size:0.9em;" onclick="openStatAllocation()">능력치 분배</button>' +
            '</div>' +
            '<div style="display:flex; flex-direction:column; gap:5px;">' +
            renderStatHtml('건강(HP)', baseHp, equipBonus.hp, relicBonus.hp, 'hp') +
            renderStatHtml('공격(ATK)', baseAtk, equipBonus.atk, relicBonus.atk, 'atk') +
            renderStatHtml('방어(DEF)', baseDef, equipBonus.def, relicBonus.def, 'def') +
            renderStatHtml('행운(LUK)', baseLuk, equipBonus.luk, relicBonus.luk, 'luk') +
            '</div>';
    } else if (tabState === 'equip') {
        tabContent =
            '<div style="display:grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 20px;">' +
            '  <div>' +
            '    <div style="font-size:1.1em; font-weight:bold; color:var(--TextMain); margin-bottom:10px; border-bottom:1px solid var(--Highlight); padding-bottom:5px;">🔮 장착 <span style="color:var(--Blue);">스킬</span> 및 <span style="color:var(--Red);">유물</span></div>' +
            '    <div style="display:flex; flex-direction:column; gap:0;">' +
            getSlotHtml(true, s.equipped_1, '대표 스킬', true, 1) +
            getSlotHtml(true, s.relic_1, '유물 1', false, 1) +
            getSlotHtml(s.relic_slot_2_unlocked, s.relic_2, '유물 2', false, 2) +
            '    </div>' +
            '  </div>' +
            '  <div>' +
            '    <div style="font-size:1.1em; font-weight:bold; color:var(--TextMain); margin-bottom:10px; border-bottom:1px solid var(--BorderColor); padding-bottom:5px;">⚔️ 장비 강화 현황</div>' +
            '    <div style="display:flex; flex-direction:column; gap:10px; padding-top:5px;">' +
            '      <div class="stat-row" style="font-size:1.1em;"><span style="color:var(--TextSub);">⚔️ 무기</span> <b style="color:var(--TextMain);">+' + (s.weapon_lv || 0) + '</b></div>' +
            '      <div class="stat-row" style="font-size:1.1em;"><span style="color:var(--TextSub);">🛡️ 투구</span> <b style="color:var(--TextMain);">+' + (s.head_lv || 0) + '</b></div>' +
            '      <div class="stat-row" style="font-size:1.1em;"><span style="color:var(--TextSub);">👕 갑옷</span> <b style="color:var(--TextMain);">+' + (s.body_lv || 0) + '</b></div>' +
            '      <div class="stat-row" style="font-size:1.1em;"><span style="color:var(--TextSub);">💍 장신구</span> <b style="color:var(--TextMain);">+' + (s.accessory_lv || 0) + '</b></div>' +
            '    </div>' +
            '  </div>' +
            '</div>';
    } else if (tabState === 'shop') {
        const gameCurrency = sysConfig.game_money_currency || '골드';

        let shopItemsHtml = '';
        if (shopData.length === 0) {
            shopItemsHtml = '<div style="padding:10px; text-align:center; color:var(--TextSub);">현재 판매 중인 아이템이 없습니다.</div>';
        } else {
            shopData.forEach(item => {
                if (!item.item_id) return;
                // 💡 [신규] is_active가 FALSE인 아이템은 상점에서 자동 숨김 처리 (교사 모드는 표시)
                if (!isTeacherMode && item.is_active !== undefined && String(item.is_active).toUpperCase() === 'FALSE') return;
                // 💡 [신규] 분기(phase) 체크: 현재 분기 이하의 아이템만 판매 노출
                if (!isItemPhaseUnlocked(item)) return;

                // 이모지가 없으면 기본 상자 아이콘
                const icon = item.icon || '📦';
                const price = Number(item.price) || 0;

                // effect_type에 따른 버튼 색상 분기
                let btnColor = 'var(--Highlight)';
                if (item.effect_type === 'heal_injury') btnColor = 'var(--Green)';
                else if (item.effect_type === 'reset_stat') btnColor = 'var(--Purple)';

                shopItemsHtml +=
                    '<div style="background:#fff; border:1px solid var(--BorderColor); padding:7px 12px; border-radius:8px; display:flex; justify-content:space-between; align-items:center; box-shadow:0 1px 3px rgba(0,0,0,0.03);">' +
                    '  <div style="display:flex; align-items:center; gap:8px;">' +
                    '    <div style="font-size:1.3em;">' + icon + '</div>' +
                    '    <div><div style="font-weight:bold; font-size:0.95em; color:var(--TextMain); line-height:1.2;">' + item.item_name + '</div><div style="font-size:0.75em; color:var(--TextSub); margin-top:2px;">' + (item.description || '') + '</div></div>' +
                    '  </div>' +
                    '  <button class="small-btn" style="background:' + btnColor + '; padding:6px 10px; min-width:65px; font-size:0.8em;" onclick="buyShopItem(\'' + item.item_id + '\')">' + price + ' ' + gameCurrency + '</button>' +
                    '</div>';
            });
        }

        tabContent =
            '<div style="text-align:left;">' +
            '  <div style="display:grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-bottom:8px;">' +
            '    <button class="btn-main" style="margin-top:0; padding:9px; background:#2563EB; color:white;" onclick="openSkillShop()">스킬 뽑기</button>' +
            '    <button class="btn-main" style="margin-top:0; padding:9px; background:#2563EB; color:white;" onclick="openRelicShop()">유물 뽑기</button>' +
            '    <button class="btn-main" style="margin-top:0; padding:9px; background:#0D9488; color:white;" onclick="openMercenaryShop()">동료 뽑기</button>' +
            '    <button class="btn-main" style="margin-top:0; padding:9px; background:#D97706; color:white;" onclick="openForge()">대장간 진입</button>' +
            '  </div>' +
            '  <div style="display:grid; grid-template-columns: 1fr; gap: 5px; max-height:255px; overflow-y:auto; overflow-x:hidden; padding-right:4px; overscroll-behavior:contain; -webkit-overflow-scrolling:touch;">' +
            shopItemsHtml +
            '  </div>' +
            '</div>';
    } else if (tabState === 'bag') {
        window.currentBagFilter = window.currentBagFilter || 'all';

        const rawInv = String(currentStudent.inventory || "");
        const items = rawInv ? rawInv.split(',').map(x => x.trim()).filter(Boolean) : [];
        const itemCount = {};
        items.forEach(item => { itemCount[item] = (itemCount[item] || 0) + 1; });

        // 💡 [신규] 카테고리 필터 판별 헬퍼
        const matchCategory = (name, cat) => {
            if (cat === 'all') return true;
            const isBox = name.includes('상자') || name.includes('박스');
            const isTicket = name.includes('교환권') || name.includes('티켓') || name.includes('도전권') || name.includes('신청권') || name.includes('우선권') || name.includes('추첨권') || name.includes('[현실 재화]');
            const isConsume = name.includes('물약') || name.includes('치료제') || name.includes('회복약') || name.includes('비타민') || name.includes('밀크츄') || name.includes('베베토') || name.includes('확장권') || name.includes('해금권');

            if (cat === 'box') return isBox;
            if (cat === 'ticket') return isTicket && !isBox;
            if (cat === 'consume') return isConsume || (!isBox && !isTicket);
            return true;
        };

        const filterBtnsHtml =
            '<div style="display:flex; gap:6px; margin-bottom:12px; overflow-x:auto; padding-bottom:4px;">' +
            '  <button class="bag-filter-btn ' + (window.currentBagFilter === 'all' ? 'active' : '') + '" onclick="window.currentBagFilter=\'all\'; renderDashboard();">전체</button>' +
            '  <button class="bag-filter-btn ' + (window.currentBagFilter === 'box' ? 'active' : '') + '" onclick="window.currentBagFilter=\'box\'; renderDashboard();">🎁 상자</button>' +
            '  <button class="bag-filter-btn ' + (window.currentBagFilter === 'ticket' ? 'active' : '') + '" onclick="window.currentBagFilter=\'ticket\'; renderDashboard();">🎟️ 교환권/티켓</button>' +
            '  <button class="bag-filter-btn ' + (window.currentBagFilter === 'consume' ? 'active' : '') + '" onclick="window.currentBagFilter=\'consume\'; renderDashboard();">🧪 소비/물약</button>' +
            '</div>';

        let bagHtml = '';
        const filteredEntries = Object.entries(itemCount).filter(([itemName]) => matchCategory(itemName, window.currentBagFilter));

        if (filteredEntries.length === 0) {
            bagHtml = '<div style="padding:30px 10px; color:var(--TextLock); font-size:0.95em; text-align:center; background:var(--BgEmpty); border-radius:10px;">해당 분류의 아이템이 없습니다.</div>';
        } else {
            bagHtml = '<div style="display:grid; grid-template-columns:repeat(auto-fill, minmax(115px, 1fr)); gap:8px; max-height:260px; overflow-y:auto; padding-right:4px;">';
            for (const [itemName, count] of filteredEntries) {
                let itemIcon = '🎟️';
                let glowStyle = '';
                if (itemName.includes('상자') || itemName.includes('급')) {
                    itemIcon = '⚱️';
                    if (itemName.includes('나무') || itemName.includes('C급')) glowStyle = 'filter: drop-shadow(0 0 5px #9CA3AF);';
                    else if (itemName.includes('철') || itemName.includes('B급')) glowStyle = 'filter: drop-shadow(0 0 8px #3B82F6);';
                    else if (itemName.includes('은') || itemName.includes('A급')) glowStyle = 'filter: drop-shadow(0 0 12px #8B5CF6);';
                    else if (itemName.includes('금') || itemName.includes('S급')) glowStyle = 'filter: drop-shadow(0 0 15px #F59E0B);';
                    else if (itemName.includes('전설') || itemName.includes('SS급')) glowStyle = 'filter: drop-shadow(0 0 20px #EF4444);';
                } else if (itemName.includes('물약') || itemName.includes('치료제') || itemName.includes('회복약')) {
                    itemIcon = '🧪';
                } else if (itemName.includes('비타민') || itemName.includes('밀크츄') || itemName.includes('베베토') || itemName.includes('간식')) {
                    itemIcon = '🍬';
                }

                bagHtml +=
                    '<div style="background:#FFFFFF; border:1px solid var(--BorderColor); border-radius:10px; padding:8px 6px; box-shadow:0 2px 4px rgba(0,0,0,0.04); text-align:center; display:flex; flex-direction:column; justify-content:space-between;">' +
                    '  <div style="font-size:26px; margin-bottom:3px; ' + glowStyle + '">' + itemIcon + '</div>' +
                    '  <div style="font-weight:bold; color:var(--TextMain); font-size:0.85em; margin-bottom:4px; word-break:keep-all; line-height:1.2;">' + itemName + '</div>' +
                    '  <div style="color:#10B981; font-weight:bold; font-size:0.95em; margin-bottom:6px;">' + count + '개</div>' +
                    '  <button class="small-btn" style="width:100%; background:#10B981; color:white; padding:5px 0; border:none; font-size:0.85em;" onclick="promptUseItem(\'' + itemName + '\')">사용</button>' +
                    '</div>';
            }
            bagHtml += '</div>';
        }
        tabContent =
            '<div style="font-size:1.05em; font-weight:bold; color:var(--TextMain); margin-bottom:8px;">🎒 전리품 목록</div>' +
            filterBtnsHtml +
            bagHtml;
    }

    body.innerHTML =
        '<div class="dash-layout">' +
        '  <div class="db-section" style="flex: 1; min-width: 240px; align-items: center; text-align: center;">' +
        '    <div style="display: flex; gap: 6px; width: 100%; margin-bottom: 12px;">' +
        '      <button class="small-btn" style="flex:1; padding: 7px 0; font-size: 0.85em; background:var(--BtnShop); border:none; border-radius:6px;" onclick="openWardrobe()">옷장</button>' +
        '      <button class="small-btn" style="flex:1; padding: 7px 0; font-size: 0.85em; background:var(--Yellow); color:black; border:none; border-radius:6px; font-weight:bold;" onclick="openTitleUI()">칭호</button>' +
        '      <button class="small-btn" style="flex:1; padding: 7px 0; font-size: 0.85em; background:var(--Purple); color:white; border:none; border-radius:6px; font-weight:bold;" onclick="openExpeditionModal()">원정대</button>' +
        '    </div>' +
        '    <div style="flex-grow:1; display:flex; flex-direction:column; justify-content:center; align-items:center; width: 100%; min-height: 180px;">' +
        '      <div class="aura-avatar" style="width:80%; max-width:220px; height:220px;">' +
        renderAuraLayerHtml(s) +
        '        <img class="avatar-skin" src="' + skinImgUrl + '" style="width:100%; height:100%; object-fit:contain; filter:drop-shadow(0 4px 6px rgba(0,0,0,0.1));">' +
        '      </div>' +
        '      <div style="font-size:0.8em; color:var(--Purple); margin-top:8px; line-height:1.5;">' +
        (getEquippedAura(s)
            ? '오라: ' + escapeAuraHtml(getEquippedAura(s).name) +
              '<br>' + getAuraBonusText(s)
            : '오라 미장착') +
        '      </div>' +
        '    </div>' +
        '    <div style="display:flex; align-items:flex-end; justify-content:center; gap:8px; margin-top:15px;">' +
        '      <span style="font-size:1.2em; color:var(--Yellow); font-weight:bold; margin-bottom:3px;">Lv.' + (s.level || 1) + '</span>' +
        '      <div style="text-align:center;"><span style="font-size:1.8em; font-weight:bold; color:var(--Highlight); line-height:1.1;">' + getTitleHtml(s) + '</span></div>' +
        '    </div>' +
        '    <div style="width:100%; background:#475569; height:8px; border-radius:4px; margin-top:10px; margin-bottom:5px; overflow:hidden;" title="경험치: ' + (s.exp || 0) + '/' + expMax + '">' +
        '      <div style="width:' + expPercent + '%; background:#FBBF24; height:100%; box-shadow:0 0 5px #FBBF24;"></div>' +
        '    </div>' +
        '    <div style="font-size: 0.9em; color: var(--TextSub); font-weight:bold;">EXP: ' + (s.exp || 0) + ' / ' + expMax + '</div>' +
        (isTeacherMode ? '    <button class="small-btn" style="width:100%; margin-top:8px; padding:6px 0; background:#EF4444; color:white; font-weight:bold; border:none; border-radius:6px; font-size:0.85em; cursor:pointer;" onclick="openTeacherDirectEditor()">🛠️ 교사 직접 조정</button>' : '') +
        '  </div>' +

        '  <div style="flex: 2; display: flex; flex-direction: column;">' +
        tabsHtml +
        '    <div class="db-section" style="flex-grow: 1;">' +
        tabContent +
        '    </div>' +
        '  </div>' +
        '</div>' +

        '<div style="display:grid; grid-template-columns: repeat(5, 1fr); gap:8px; margin-top:15px;">' +
        '  <button style="padding:14px 2px; border-radius:10px; border:none; background:linear-gradient(135deg, #F97316, #C2410C); color:white; font-weight:bold; font-size:0.95em; cursor:pointer; box-shadow:0 3px 8px rgba(234, 88, 12, 0.3); white-space:nowrap; transition:0.2s;" onmouseover="this.style.transform=\'translateY(-2px)\'" onmouseout="this.style.transform=\'none\'" onclick="openStageSelection()">일반 사냥</button>' +
        '  <button style="padding:14px 2px; border-radius:10px; border:none; background:linear-gradient(135deg, #A855F7, #6B21A8); color:white; font-weight:bold; font-size:0.95em; cursor:pointer; box-shadow:0 3px 8px rgba(139, 92, 246, 0.3); white-space:nowrap; transition:0.2s;" onmouseover="this.style.transform=\'translateY(-2px)\'" onmouseout="this.style.transform=\'none\'" onclick="openBossSelection()">보스 도전</button>' +
        '  <button style="padding:14px 2px; border-radius:10px; border:none; background:linear-gradient(135deg, #FBBF24, #B45309); color:white; font-weight:bold; font-size:0.95em; cursor:pointer; box-shadow:0 3px 8px rgba(245, 158, 11, 0.3); white-space:nowrap; transition:0.2s;" onmouseover="this.style.transform=\'translateY(-2px)\'" onmouseout="this.style.transform=\'none\'" onclick="openStudentRaidSetup()">파티 던전</button>' +
        '  <button style="padding:14px 2px; border-radius:10px; border:none; background:linear-gradient(135deg, #10B981, #047857); color:white; font-weight:bold; font-size:0.95em; cursor:pointer; box-shadow:0 3px 8px rgba(16, 185, 129, 0.3); white-space:nowrap; transition:0.2s;" onmouseover="this.style.transform=\'translateY(-2px)\'" onmouseout="this.style.transform=\'none\'" onclick="checkAndStartTower()">도전의 탑</button>' +
        '  <button style="padding:14px 2px; border-radius:10px; border:none; background:linear-gradient(135deg, #EF4444, #991B1B); color:white; font-weight:bold; font-size:0.95em; cursor:pointer; box-shadow:0 3px 8px rgba(239, 68, 68, 0.3); white-space:nowrap; transition:0.2s;" onmouseover="this.style.transform=\'translateY(-2px)\'" onmouseout="this.style.transform=\'none\'" onclick="openWorldBossModal()">월드 보스</button>' +
        '</div>';
}

// ==========================================
// 1. 독서록 수정 로직
// ==========================================
function openReadingCountEdit() {
    const body = document.getElementById('modalBody');
    const currentCount = currentStudent.reading_count || 0;
    body.innerHTML =
        '<h2 style="color:#4d94ff;">📚 독서록 갱신</h2>' +
        '<div style="background:#222; padding:30px; border-radius:15px; margin-bottom:20px; border:1px solid #444;">' +
        '  <input type="number" id="newReadingCount" class="num-input" value="' + currentCount + '" min="0">' +
        '</div>' +
        '<div style="display:flex; gap:10px;">' +
        '  <button style="flex:1; padding:15px; border-radius:10px; border:none; background:#444; color:white; font-size:1.1em; cursor:pointer;" onclick="renderDashboard()">취소</button>' +
        '  <button style="flex:1; padding:15px; border-radius:10px; border:none; background:#4d94ff; color:white; font-weight:bold; font-size:1.1em; cursor:pointer;" onclick="saveReadingCount()">저장</button>' +
        '</div>';
}

async function saveReadingCount() {
    if (!isTeacherMode) {
        showUiAlert("🔒 권한 없음", "독서록 수정은 교사 모드에서만 가능합니다.", "");
        return;
    }

    const inputVal = document.getElementById('newReadingCount').value;
    const newCount = Number(inputVal);

    if (inputVal === "" || isNaN(newCount) || newCount < 0) {
        alert("올바른 숫자를 입력해주세요.");
        return;
    }

    showGlobalLoading("📚 독서록 저장 중...");

    try {
        await patchFirebaseStudentFields(currentStudent.name, {
            reading_count: newCount
        });

        hideGlobalLoading();
        renderDashboard();

        showUiAlert(
            "📚 저장 완료",
            "독서록 편수가 성공적으로 저장되었습니다.",
            ""
        );
    } catch (err) {
        hideGlobalLoading();

        await syncFreshCurrentStudent(true);

        showUiAlert(
            "❌ 저장 오류",
            "독서록 저장 중 네트워크 오류가 발생했습니다: " + err,
            "renderDashboard()"
        );
    }
}

// 💡 [개선] 스마트 뒤로가기 / 닫기 통제 함수
function closeModal() {
    const body = document.getElementById('modalBody');
    // 만약 대시보드 메인 화면이 아닌 하위 메뉴(대장간, 옷장, 도감, 원정대, 스킬선택 등)에 있다면 대시보드로 복귀!
    const isSubScreen = body && !body.querySelector('.dash-layout');

    if (isSubScreen && currentStudent && currentStudent.blessing) {
        renderDashboard();
    } else {
        document.getElementById('detailModal').style.display = 'none';
    }
}

// ==========================================
// 🎮 게임 전용 커스텀 팝업 컨트롤러
// ==========================================
function showUiConfirm(title, message, onConfirmCode) {
    document.getElementById('uiPopupTitle').innerHTML = title;
    document.getElementById('uiPopupMessage').innerHTML = message;
    document.getElementById('uiPopupButtons').innerHTML =
        '<button style="flex:1; padding:12px; border-radius:10px; border:none; background:#444; color:white; font-size:1.1em; cursor:pointer;" onclick="closeUiPopup()">취소</button>' +
        '<button style="flex:1; padding:12px; border-radius:10px; border:none; background:#4d94ff; color:white; font-weight:bold; font-size:1.1em; cursor:pointer;" onclick="this.disabled=true; closeUiPopup(); ' + onConfirmCode + '">확인</button>';
    document.getElementById('uiPopup').style.display = 'flex';
}

function showUiAlert(title, message, onOkCode) {
    document.getElementById('uiPopupTitle').innerHTML = title;
    document.getElementById('uiPopupMessage').innerHTML = message;
    document.getElementById('uiPopupButtons').innerHTML =
        '<button style="flex:1; padding:12px; border-radius:10px; border:none; background:var(--Highlight); color:black; font-weight:bold; font-size:1.1em; cursor:pointer;" onclick="closeUiPopup(); ' + (onOkCode || '') + '">확인</button>';
    document.getElementById('uiPopup').style.display = 'flex';
}

function closeUiPopup() { document.getElementById('uiPopup').style.display = 'none'; }

// 서브 모달만 닫기
function closeSubModal() {
    if (typeof stopPlazaSimulation === 'function') {
        stopPlazaSimulation();
    }
    document.getElementById('subModal').style.display = 'none';
}

// 💡 [신규] 전역 클릭 차단 로딩창 켜기/끄기 공용 함수
function showGlobalLoading(msg) {
    const overlay = document.getElementById('globalLoadingOverlay');
    const textEl = document.getElementById('globalLoadingText');
    if (overlay) {
        if (textEl) textEl.innerText = msg || "⏳ 서버와 통신 중입니다...";
        overlay.style.display = 'flex';
    }
}

function hideGlobalLoading() {
    const overlay = document.getElementById('globalLoadingOverlay');
    if (overlay) {
        overlay.style.display = 'none';
    }
}

// ==========================================
// 👑 명예의 전당 시스템
// ==========================================
function openHallOfFame(tabType) {
    if (!tabType) tabType = 'reading'; // 기본값은 독서왕

    if (!window.allStudentsData || window.allStudentsData.length === 0) {
        return showUiAlert('⚠️ 안내', '아직 모험가 데이터가 없습니다.', '');
    }

    // 1. 탭 종류에 따른 정렬 로직
    let sorted = [...window.allStudentsData].sort((a, b) => {
        if (tabType === 'reading') {
            const countA = Number(a.reading_count) || 0;
            const countB = Number(b.reading_count) || 0;
            if (countB !== countA) return countB - countA;

            const lvA = Number(a.level) || 1;
            const lvB = Number(b.level) || 1;
            if (lvB !== lvA) return lvB - lvA;

            return String(a.name).localeCompare(String(b.name), 'ko');
        } else {
            const floorA = Number(a.max_tower_floor) || 0;
            const floorB = Number(b.max_tower_floor) || 0;
            if (floorB !== floorA) return floorB - floorA;

            const lvA = Number(a.level) || 1;
            const lvB = Number(b.level) || 1;
            if (lvB !== lvA) return lvB - lvA;

            const getScore = (lv) => { const l = Number(lv) || 0; return l * l; };
            const equipA = getScore(a.weapon_lv) + getScore(a.head_lv) + getScore(a.body_lv) + getScore(a.accessory_lv);
            const equipB = getScore(b.weapon_lv) + getScore(b.head_lv) + getScore(b.body_lv) + getScore(b.accessory_lv);
            if (equipB !== equipA) return equipB - equipA;

            return String(a.name).localeCompare(String(b.name), 'ko');
        }
    });

    // 2. 상위 3명 추출 및 시상대 배치
    const top3 = sorted.slice(0, 3);
    const displayOrder = [];
    if (top3[1]) displayOrder.push({ data: top3[1], rank: 2, className: 'podium-2', color: '#C0C0C0', icon: '🥈' });
    if (top3[0]) displayOrder.push({ data: top3[0], rank: 1, className: 'podium-1', color: '#FFD700', icon: '🥇' });
    if (top3[2]) displayOrder.push({ data: top3[2], rank: 3, className: 'podium-3', color: '#CD7F32', icon: '🥉' });

    let podiumHtml = '';
    displayOrder.forEach(item => {
        const s = item.data;
        const skinId = s.equipped_skin || 'HD001';
        const skinObj = skinsData.find(x => String(x.skin_id) === String(skinId));
        const skinImgUrl = (skinObj && skinObj.skin_url) ? skinObj.skin_url : 'https://via.placeholder.com/150/444444/FFFFFF?text=NoSkin';
        const bColor = s.blessing ? 'var(--' + s.blessing + ')' : '#fff';

        let statText = tabType === 'reading'
            ? '📚 독서록 ' + (Number(s.reading_count) || 0) + '편'
            : '🗼 탑 최고 ' + (Number(s.max_tower_floor) || 0) + '층';

        podiumHtml +=
            '<div class="podium-rank ' + item.className + '">' +
            '  <img src="' + skinImgUrl + '" class="podium-avatar">' +
            '  <div style="font-size:1.5em; margin-bottom:5px;">' + item.icon + '</div>' +
            '  <div style="font-weight:bold; font-size:1.1em; color:' + bColor + '; text-align:center; word-break:keep-all; line-height:1.2;">' + getTitleHtml(s) + '</div>' +
            '  <div style="color:white; font-size:0.9em; margin-top:5px; background:rgba(0,0,0,0.5); padding:3px 8px; border-radius:10px; border:1px solid #444; white-space:nowrap;">' + statText + '</div>' +
            '</div>';
    });

    // 3. 탭 및 설명 텍스트
    const tabActiveReading = tabType === 'reading' ? 'active' : '';
    const tabActiveAdventure = tabType === 'adventure' ? 'active' : '';

    const tabHtml =
        '<div style="display:flex; margin-bottom:15px; border-bottom: 1px solid #444;">' +
        '  <div class="hof-tab ' + tabActiveReading + '" onclick="openHallOfFame(\'reading\')">📚 독서왕</div>' +
        '  <div class="hof-tab ' + tabActiveAdventure + '" onclick="openHallOfFame(\'adventure\')">⚔️ 모험왕</div>' +
        '</div>';

    const descText = tabType === 'reading'
        ? '가장 많은 지혜를 탐구한 위대한 모험가들입니다.<br><span style="font-size:0.9em; color:#888;">※ 순위 기준: 1. 독서록 편수 / 2. 캐릭터 레벨</span>'
        : '도전의 탑에서 한계를 돌파한 위대한 모험가들입니다.<br><span style="font-size:0.9em; color:#888;">※ 순위 기준: 1. 탑 도달 층수 / 2. 캐릭터 레벨 / 3. 장비 점수</span>';

    // 4. 모달 내부 덮어쓰기
    const modalContent = document.querySelector('#hofModal .modal-content');
    modalContent.innerHTML =
        '<span class="close-btn" onclick="document.getElementById(\'hofModal\').style.display=\'none\'">×</span>' +
        '<h2 style="color:#FFD700; margin-top:0; font-size:2em; text-shadow: 0 0 15px rgba(255,215,0,0.5);">👑 명예의 전당</h2>' +
        tabHtml +
        '<p style="color:#aaa;">' + descText + '</p>' +
        '<div id="hofPodium" class="podium-container">' +
        podiumHtml +
        '</div>' +
        '<button class="btn-main" style="background:#444; margin-top:40px;" onclick="document.getElementById(\'hofModal\').style.display=\'none\'">닫기</button>';

    document.getElementById('hofModal').style.display = 'flex';
}

// 비밀번호 입력용 커스텀 팝업
function showUiPrompt(title, message, onConfirmCode, maxLength = 6) {
    document.getElementById('uiPopupTitle').innerHTML = title;
    document.getElementById('uiPopupMessage').innerHTML = message + '<br><br><input type="password" id="uiPopupInput" class="num-input" maxlength="' + maxLength + '" style="width:80%; background:#111; color:#fff; border:1px solid var(--Highlight);">';
    let confirmScript = "this.disabled=true; let val = document.getElementById('uiPopupInput').value; closeUiPopup(); " + onConfirmCode;
    document.getElementById('uiPopupButtons').innerHTML =
        '<button style="flex:1; padding:12px; border-radius:10px; border:none; background:#444; color:white; font-size:1.1em; cursor:pointer;" onclick="closeUiPopup()">취소</button>' +
        '<button id="uiPopupConfirmBtn" style="flex:1; padding:12px; border-radius:10px; border:none; background:#4d94ff; color:white; font-weight:bold; font-size:1.1em; cursor:pointer;" onclick="' + confirmScript + '">확인</button>';
    document.getElementById('uiPopup').style.display = 'flex';

    setTimeout(() => {
        const inputEl = document.getElementById('uiPopupInput');
        inputEl.focus();
        inputEl.addEventListener("keypress", function (event) {
            if (event.key === "Enter") {
                event.preventDefault();
                document.getElementById('uiPopupConfirmBtn').click();
            }
        });
    }, 100);
}

// ==========================================
// 📜 모험가 길드 (학생 모드)
// ==========================================
function openStudentQuestBoard() {
    const subModal = document.getElementById('subModal');
    const subBody = document.getElementById('subModalBody');

    subModal.querySelector('.modal-content').style.background = 'var(--Bg)';
    subModal.querySelector('.modal-content').style.borderColor = '#8B5CF6';
    subModal.style.display = 'flex';

    renderStudentQuestBoard();
}

function renderStudentQuestBoard() {
    const subBody = document.getElementById('subModalBody');

    // 현재 진행 중인(active) 퀘스트만 필터링 (최신순 역순 정렬)
    const activeQuests = questsData.filter(q => String(q.is_active).toLowerCase() === 'true').reverse();

    let listHtml = '';
    if (activeQuests.length === 0) {
        listHtml = '<div style="color:var(--TextSub); padding:40px 20px; font-size:1.1em; text-align:center;">현재 등록된 의뢰가 없습니다.</div>';
    } else {
        listHtml = activeQuests.map(q => {
            if (!q.quest_id) return '';

            // 💡 [수정] submissionsData 빈 값 방어
            const safeSubmissions = submissionsData || [];

            let mySubs = safeSubmissions.filter(s => String(s.quest_id) === String(q.quest_id) && String(s.student_name) === currentStudent.name);
            // 💡 [핵심 해결] 백엔드 데이터 순서와 무관하게 '최신 날짜'를 무조건 1순위로 가져오도록 정렬합니다.
            mySubs.sort((a, b) => {
                const timeA = a.submitted_at ? new Date(a.submitted_at).getTime() : 0;
                const timeB = b.submitted_at ? new Date(b.submitted_at).getTime() : 0;
                return (isNaN(timeB) ? 0 : timeB) - (isNaN(timeA) ? 0 : timeA);
            });
            let mySub = mySubs.length > 0 ? mySubs[0] : undefined;

            // 💡 [신규] 퀘스트 반복 주기(일일, 주간, 월간) 판별 로직
            if (mySub && q.repeat_cycle !== '1회성' && mySub.submitted_at) {
                const subDate = new Date(mySub.submitted_at);
                const today = new Date();
                let isSameCycle = false;

                if (q.repeat_cycle === '일일반복') {
                    isSameCycle = getKSTDateString(subDate) === getKSTDateString(today);
                } else if (q.repeat_cycle === '주간반복') {
                    const getMonday = function (d) {
                        const date = new Date(d);
                        const day = date.getDay();
                        const diff = date.getDate() - day + (day === 0 ? -6 : 1);
                        return new Date(date.setDate(diff)).setHours(0, 0, 0, 0);
                    };
                    isSameCycle = getMonday(subDate) === getMonday(today);
                } else if (q.repeat_cycle === '월반복') {
                    isSameCycle = subDate.getMonth() === today.getMonth() && subDate.getFullYear() === today.getFullYear();
                } else {
                    isSameCycle = true;
                }

                if (!isSameCycle) mySub = undefined;
            }

            let statusText = '미제출';
            let statusColor = 'var(--TextLock)';
            let statusBg = 'var(--BgLock)';

            if (mySub) {
                statusText = mySub.status; // 시트에 기록된 상태 가져오기
                // 상태에 따른 뱃지 색상 변경
                if (statusText === '제출완료' || statusText === '승인대기' || statusText === '진행중') {
                    statusText = '승인 대기중 ⏳'; // 텍스트를 학생에게 친절하게 변경
                    statusColor = '#D97706'; // 주황색
                    statusBg = '#FEF3C7';
                } else if (statusText === '승인완료') {
                    statusText = '승인 완료 ✅';
                    statusColor = '#059669'; // 초록색
                    statusBg = '#D1FAE5';
                }
            }

            let repeatBadge = '';
            if (q.repeat_cycle && q.repeat_cycle !== '1회성') {
                repeatBadge = '<span style="background:#3B82F6; color:white; padding:2px 6px; border-radius:4px; font-size:0.75em; margin-right:6px; vertical-align:middle;">' + q.repeat_cycle + '</span>';
            }

            return '<div style="background:var(--Bg); border:1px solid var(--BorderColor); border-radius:10px; padding:15px; margin-bottom:12px; text-align:left; cursor:pointer; display:flex; justify-content:space-between; align-items:center; transition:0.2s; box-shadow:0 2px 4px rgba(0,0,0,0.05);" onclick="showStudentQuestDetail(\'' + q.quest_id + '\')" onmouseover="this.style.transform=\'translateY(-2px)\'; this.style.boxShadow=\'0 4px 8px rgba(0,0,0,0.1)\'" onmouseout="this.style.transform=\'none\'; this.style.boxShadow=\'0 2px 4px rgba(0,0,0,0.05)\'">' +
                '  <div style="flex:1;">' +
                '    <div style="font-weight:bold; color:var(--TextMain); font-size:1.1em; margin-bottom:6px; display:flex; align-items:center;">' + repeatBadge + q.title + '</div>' +
                '    <div style="display:flex; gap:10px; font-size:0.85em;">' +
                '      <span style="color:#D97706; font-weight:bold;">💰 ' + q.reward_gold + ' ' + (sysConfig.game_money_currency || '골드') + '</span>' +
                '      <span style="color:#059669; font-weight:bold;">⭐ ' + q.reward_point + ' pt</span>' +
                '      <span style="color:#60A5FA; font-weight:bold;">✨ ' + (q.reward_exp || 0) + ' EXP</span>' +
                '    </div>' +
                '  </div>' +
                '  <div style="background:' + statusBg + '; color:' + statusColor + '; padding:5px 10px; border-radius:15px; font-size:0.8em; font-weight:bold; text-align:center; min-width:60px;">' + statusText + '</div>' +
                '</div>';
        }).join('');
    }

    subBody.innerHTML =
        '<h2 style="color:var(--TextGold); margin-bottom: 5px;">📜 길드 의뢰소</h2>' +
        '<p style="color:var(--TextSub); font-size:0.9em; margin-bottom:20px;">모험가 길드에서 온 의뢰를 완수하고 보상을 받으세요!</p>' +
        '<div style="max-height:450px; overflow-y:auto; padding-right:5px; padding-bottom:10px;">' + listHtml + '</div>' +
        '<button style="margin-top:15px; width:100%; padding:15px; border-radius:10px; border:none; background:var(--TextSub); color:white; font-size:1.1em; cursor:pointer;" onclick="closeSubModal()">닫기</button>';
}

function showStudentQuestDetail(questId) {
    const q = questsData.find(x => String(x.quest_id) === questId);
    if (!q) return;

    const safeSubmissions = submissionsData || [];

    let mySubs = safeSubmissions.filter(s => String(s.quest_id) === String(q.quest_id) && String(s.student_name) === currentStudent.name);
    // 💡 [핵심 해결] 백엔드 데이터 순서와 무관하게 '최신 날짜'를 무조건 1순위로 가져오도록 정렬합니다.
    mySubs.sort((a, b) => {
        const timeA = a.submitted_at ? new Date(a.submitted_at).getTime() : 0;
        const timeB = b.submitted_at ? new Date(b.submitted_at).getTime() : 0;
        return (isNaN(timeB) ? 0 : timeB) - (isNaN(timeA) ? 0 : timeA);
    });
    let mySub = mySubs.length > 0 ? mySubs[0] : undefined;

    // 💡 [신규] 퀘스트 반복 주기(일일, 주간, 월간) 판별 로직
    if (mySub && q.repeat_cycle !== '1회성' && mySub.submitted_at) {
        const subDate = new Date(mySub.submitted_at);
        const today = new Date();
        let isSameCycle = false;

        if (q.repeat_cycle === '일일반복') {
            isSameCycle = subDate.getDate() === today.getDate() && subDate.getMonth() === today.getMonth() && subDate.getFullYear() === today.getFullYear();
        } else if (q.repeat_cycle === '주간반복') {
            const getMonday = function (d) {
                const date = new Date(d);
                const day = date.getDay();
                const diff = date.getDate() - day + (day === 0 ? -6 : 1);
                return new Date(date.setDate(diff)).setHours(0, 0, 0, 0);
            };
            isSameCycle = getMonday(subDate) === getMonday(today);
        } else if (q.repeat_cycle === '월반복') {
            isSameCycle = subDate.getMonth() === today.getMonth() && subDate.getFullYear() === today.getFullYear();
        } else {
            isSameCycle = true;
        }

        if (!isSameCycle) mySub = undefined;
    }

    // 💡 [수정] 제출완료(=승인 대기중)이거나 승인완료일 경우 모두 수정 불가!
    const isSubmitted = mySub && (mySub.status === '제출완료' || mySub.status === '승인완료' || mySub.status === '승인 대기중 ⏳' || mySub.status === '승인 완료 ✅');
    const isApproved = mySub && (mySub.status === '승인완료' || mySub.status === '승인 완료 ✅');
    const isRequireText = String(q.require_text).toLowerCase() === 'true';

    let myAnswer = escapeAuraHtml(mySub ? mySub.answer_text : '');

    let inputHtml = '';
    if (isSubmitted) {
        // 💡 이미 제출했다면 텍스트를 읽기 전용으로만 표시
        const ansDisp = myAnswer ? String(myAnswer).replace(/\r?\n|\r/g, '<br>') : '(제출한 텍스트가 없습니다)';
        let btnMsg = isApproved ? '✅ 이미 승인된 의뢰입니다' : '⏳ 승인 대기 중... (수정 불가)';
        let btnBg = isApproved ? '#059669' : '#D97706';

        inputHtml = '<div style="background:var(--BgLock); padding:15px; border-radius:8px; border:1px solid var(--BorderColor); color:var(--TextMain); margin-bottom:20px; font-size:0.95em; line-height:1.5;">' + ansDisp + '</div>' +
            '<button class="btn-main" style="background:' + btnBg + '; cursor:default;" disabled>' + btnMsg + '</button>';
    } else {
        // 아직 미제출 상태
        if (isRequireText) {
            inputHtml = '<textarea id="studentQAnswer" placeholder="의뢰에 대한 답변이나 성찰 일지를 여기에 작성해주세요." style="width:100%; box-sizing:border-box; height:120px; padding:15px; margin-bottom:20px; border-radius:8px; border:1px solid var(--BorderColor); background:white; color:var(--TextMain); resize:vertical; font-size:0.95em; line-height:1.5; font-family:inherit;">' + myAnswer + '</textarea>';
        } else {
            inputHtml = '<div style="color:var(--TextSub); font-size:0.9em; margin-bottom:20px; text-align:center;">(이 의뢰는 별도의 텍스트 제출이 필요하지 않습니다)</div>';
        }
        const isAuto = String(q.is_auto_approve).toLowerCase() === 'true';
        if (isAuto) {
            // 💡 마지막 파라미터로 isRequireText(텍스트 필수 여부)를 추가 전달합니다.
            inputHtml += '<button class="btn-main" style="background:var(--Yellow); color:black; font-weight:bold; font-size:1.1em; padding:15px; box-shadow: 0 4px 10px rgba(245, 158, 11, 0.4);" onclick="autoCompleteStudentQuest(\'' + q.quest_id + '\', ' + q.reward_gold + ', ' + q.reward_point + ', ' + (q.reward_exp || 0) + ', ' + isRequireText + ')">💰 즉시 완료하고 보상받기</button>';
        } else {
            inputHtml += '<button class="btn-main" style="background:#8B5CF6; color:white; font-size:1.1em; padding:15px;" onclick="submitStudentQuest(\'' + q.quest_id + '\', ' + isRequireText + ')">🚀 의뢰 완수 보고하기</button>';
        }
    }

    const descFormatted = String(q.description).replace(/[\n\r]/g, '<br>');

    let repeatBadge = '';
    if (q.repeat_cycle && q.repeat_cycle !== '1회성') {
        repeatBadge = '<span style="background:#3B82F6; color:white; padding:3px 8px; border-radius:4px; font-size:0.65em; margin-right:8px; vertical-align:middle;">' + q.repeat_cycle + '</span>';
    }

    document.getElementById('subModalBody').innerHTML =
        '<div style="text-align:left;">' +
        '  <button class="small-btn" style="background:var(--TextSub); margin-bottom:15px;" onclick="renderStudentQuestBoard()">⬅ 목록으로 돌아가기</button>' +
        '  <h2 style="color:var(--TextMain); margin:0 0 10px 0; font-size:1.4em; display:flex; align-items:center;">' + repeatBadge + q.title + '</h2>' +
        '  <div style="display:flex; gap:10px; margin-bottom:15px;">' +
        '    <span style="color:#D97706; font-weight:bold; font-size:0.9em;">💰 ' + q.reward_gold + ' ' + (sysConfig.game_money_currency || '골드') + '</span>' +
        '    <span style="color:#059669; font-weight:bold; font-size:0.9em;">⭐ ' + q.reward_point + ' pt</span>' +
        '    <span style="color:#60A5FA; font-weight:bold; font-size:0.9em;">✨ ' + (q.reward_exp || 0) + ' EXP</span>' +
        '  </div>' +
        '  <div style="background:var(--Bg); padding:15px; border-radius:8px; border:1px solid var(--BorderColor); color:var(--TextSub); margin-bottom:20px; font-size:0.95em; line-height:1.6;">' + descFormatted + '</div>' +
        '  <h4 style="color:var(--TextGold); margin-bottom:10px;">' + (isRequireText ? '✍️ 나의 기록' : '완수 보고') + '</h4>' +
        '  ' + inputHtml +
        '</div>';
}

async function submitStudentQuest(questId, isRequireText) {
    let answerText = '';

    if (isRequireText) {
        answerText = document.getElementById('studentQAnswer').value.trim();

        if (!answerText) {
            return showUiAlert(
                "⚠️ 알림",
                "내용을 작성해주세요!",
                ""
            );
        }
    }

    showGlobalLoading("📜 퀘스트 보고서 제출 중...");

    const newSub = {
        quest_id: String(questId),
        student_name: currentStudent.name,
        status: '제출완료',
        answer_text: answerText,
        submitted_at: new Date().toISOString()
    };

    try {
        await saveSubmissionRecordAtomic(newSub);

        hideGlobalLoading();

        showUiAlert(
            "🎉 제출 완료!",
            "길드에 성공적으로 보고되었습니다!<br>선생님의 승인을 기다려주세요.",
            "renderStudentQuestBoard()"
        );
    } catch (err) {
        hideGlobalLoading();

        showUiAlert(
            "❌ 제출 실패",
            "통신 중 오류가 발생했습니다: " + err,
            ""
        );
    }
}

async function autoCompleteStudentQuest(questId, rewardGold, rewardPoint, rewardExp, isRequireText) {
    const qObj = (questsData || []).find(
        q => String(q.quest_id) === String(questId)
    );

    if (!qObj) {
        return showUiAlert(
            "❌ 오류",
            "의뢰 정보를 찾을 수 없습니다.",
            "renderStudentQuestBoard()"
        );
    }

    const safeSubmissions = submissionsData || [];

    const existingSub = safeSubmissions.find(
        s =>
            s &&
            String(s.quest_id) === String(questId) &&
            String(s.student_name) === currentStudent.name
    );

    if (
        existingSub &&
        existingSub.status === '승인완료' &&
        existingSub.submitted_at
    ) {
        const oldCycle = getQuestRewardCycleKey(
            qObj,
            new Date(existingSub.submitted_at)
        );

        const currentCycle = getQuestRewardCycleKey(
            qObj,
            new Date()
        );

        if (oldCycle === currentCycle) {
            return showUiAlert(
                "⚠️ 완료된 의뢰",
                qObj.repeat_cycle === '1회성'
                    ? "이미 완료하여 보상을 수령한 의뢰입니다."
                    : "이번 주기에 이미 완료하여 보상을 수령한 의뢰입니다.",
                "renderStudentQuestBoard()"
            );
        }
    }

    let answerText = "일일 퀘스트 자동 완수";

    if (isRequireText) {
        answerText =
            document.getElementById('studentQAnswer').value.trim();

        if (!answerText) {
            return showUiAlert(
                "⚠️ 알림",
                "내용을 작성해주세요!",
                ""
            );
        }
    }

    showGlobalLoading("💰 의뢰 완수 및 보상 수령 중...");

    const submittedAt = new Date().toISOString();

    try {
        const rewardTx = await applyQuestRewardAtomic(
            currentStudent.name,
            qObj,
            rewardGold,
            rewardPoint,
            rewardExp,
            true,
            new Date(submittedAt)
        );

        // 이미 다른 탭에서 같은 주기 보상을 처리했더라도
        // 제출 기록이 누락된 경우 복구할 수 있도록 제출물 저장은 수행
        const newSub = {
            quest_id: String(questId),
            student_name: currentStudent.name,
            status: '승인완료',
            answer_text: answerText,
            submitted_at: submittedAt
        };

        await saveSubmissionRecordAtomic(newSub);

        hideGlobalLoading();
        renderDashboard();

        const gameCurrency =
            sysConfig.game_money_currency || '골드';

        if (!rewardTx.committed) {
            showUiAlert(
                "⚠️ 완료된 의뢰",
                "이번 주기에 이미 보상을 수령한 의뢰입니다.",
                "openStudentQuestBoard()"
            );

            return;
        }

        if (rewardTx.result.leveledUp) {
            showUiAlert(
                "🎊 의뢰 완수 & 레벨 업!!",
                "보상으로 <b>" + rewardGold + " " + gameCurrency + "</b>, <b>" +
                rewardPoint + " pt</b>, <b>" + rewardExp +
                " EXP</b>를 획득했습니다!<br><br>레벨이 <b>" +
                currentStudent.level + "</b>(으)로 올랐습니다!",
                "openStudentQuestBoard()"
            );
        } else {
            showUiAlert(
                "🎉 의뢰 완수!",
                "보상으로 <b>" + rewardGold + " " + gameCurrency + "</b>, <b>" +
                rewardPoint + " pt</b>, <b>" + rewardExp +
                " EXP</b>를 즉시 획득했습니다.",
                "openStudentQuestBoard()"
            );
        }
    } catch (err) {
        hideGlobalLoading();

        await syncFreshCurrentStudent(true);

        showUiAlert(
            "❌ 통신 오류",
            "의뢰 보상 처리 중 오류가 발생했습니다: " + err.message,
            "openStudentQuestBoard()"
        );
    }
}

// 1. [학생/공통] 공지사항 게시판 열기 (리스트 형태)
function openNoticeBoard() {
    const activeNotices = noticesData.filter(n => String(n.is_active).toLowerCase() === 'true');

    // 로그인 상태라면 읽음 처리 점검 (핀포인트 PATCH 전환)
    if (currentStudent && activeNotices.length > 0) {
        const latestNoticeId = activeNotices[activeNotices.length - 1].notice_id;
        if (String(currentStudent.last_read_notice) !== String(latestNoticeId)) {
            document.getElementById('noticeBadge').style.display = 'none';
            currentStudent.last_read_notice = latestNoticeId;
            patchFirebaseStudentFields(currentStudent.name, { last_read_notice: latestNoticeId });
        }
    }

    const subModal = document.getElementById('subModal');
    const subBody = document.getElementById('subModalBody');

    subModal.querySelector('.modal-content').style.background = 'var(--Bg)';
    subModal.querySelector('.modal-content').style.borderColor = '#F87171';

    let listHtml = '';
    if (activeNotices.length === 0) {
        listHtml = '<div style="color:var(--TextSub); padding:40px 20px; text-align:center;">등록된 소식이 없습니다.</div>';
    } else {
        // 최신순으로 정렬하여 제목만 리스트업
        listHtml = activeNotices.slice().reverse().map(n => {
            const dateStr = n.date ? new Date(n.date).toLocaleDateString() : '';
            let catColor = '#3B82F6';
            if (n.category === '이벤트') catColor = '#F59E0B';
            else if (n.category === '긴급') catColor = '#EF4444';

            return '<div style="background:var(--Bg); border:1px solid var(--BorderColor); border-radius:10px; padding:15px; margin-bottom:10px; text-align:left; cursor:pointer; display:flex; justify-content:space-between; align-items:center; transition:0.2s;" onclick="showNoticeDetail(\'' + n.notice_id + '\')" onmouseover="this.style.backgroundColor=\'#FFF1F1\'" onmouseout="this.style.backgroundColor=\'var(--Bg)\'">' +
                '  <div style="flex:1;">' +
                '    <span style="color:' + catColor + '; font-weight:bold; font-size:0.85em; margin-right:5px;">[' + n.category + ']</span>' +
                '    <span style="font-weight:bold; color:var(--TextMain);">' + n.title + '</span>' +
                '  </div>' +
                '  <div style="color:var(--TextLock); font-size:0.8em; margin-left:10px;">' + dateStr + '</div>' +
                '</div>';
        }).join('');
    }

    subBody.innerHTML =
        '<h2 style="color:#F87171; margin-bottom: 5px;">📢 길드 게시판</h2>' +
        '<p style="color:var(--TextSub); font-size:0.9em; margin-bottom:20px;">알림을 클릭하여 상세 내용을 확인하세요.</p>' +
        '<div style="max-height:450px; overflow-y:auto; padding-right:5px; padding-bottom:10px;">' + listHtml + '</div>' +
        '<button style="margin-top:15px; width:100%; padding:15px; border-radius:10px; border:none; background:var(--TextSub); color:white; font-size:1.1em; cursor:pointer;" onclick="closeSubModal()">닫기</button>';

    subModal.style.display = 'flex';
}

// ==========================================
// ⚔️ 2차 상위 직업 전직(진급) 시스템
// ==========================================
function openJobAdvancementModal() {
    const s = currentStudent;
    if (!s) return;

    const currentJobKey = String(s.blessing || '').trim();
    const baseInfo = JOB_SYSTEM[currentJobKey];

    if (!baseInfo || !baseInfo.advOptions || baseInfo.advOptions.length === 0) {
        showUiAlert("안내", "현재 직업은 전직 대상이 아니거나 이미 최고 상위 직업입니다.", "");
        return;
    }

    const subModal = document.getElementById('subModal');
    const subBody = document.getElementById('subModalBody');

    subModal.querySelector('.modal-content').style.background = '#0F172A';
    subModal.querySelector('.modal-content').style.borderColor = '#F59E0B';

    let optionsHtml = baseInfo.advOptions.map(advKey => {
        const adv = JOB_SYSTEM[advKey];
        const advColor = 'var(--' + adv.color + ')';
        return `
            <div style="background:#1E293B; border:2px solid ${advColor}; border-radius:16px; padding:18px; text-align:left; display:flex; flex-direction:column; justify-content:space-between; box-shadow:0 4px 12px rgba(0,0,0,0.3);">
                <div>
                    <div style="font-size:1.4em; font-weight:bold; color:${advColor}; margin-bottom:8px;">${adv.icon} ${adv.name}</div>
                    <div style="font-size:0.9em; color:#CBD5E1; line-height:1.5; margin-bottom:12px;">${adv.desc}</div>
                    
                    <div style="background:#0F172A; padding:10px; border-radius:8px; border:1px solid #334155; margin-bottom:10px;">
                        <div style="font-size:0.8em; color:#94A3B8; font-weight:bold; margin-bottom:4px;">✨ 고유 패시브</div>
                        <div style="font-size:0.9em; color:${advColor}; font-weight:bold;">${adv.passiveText}</div>
                    </div>

                    <div style="background:#0F172A; padding:10px; border-radius:8px; border:1px solid #334155; margin-bottom:15px;">
                        <div style="font-size:0.8em; color:#94A3B8; font-weight:bold; margin-bottom:4px;">📜 전용 스킬 지급</div>
                        <div style="font-size:0.9em; color:#FBBF24; font-weight:bold;">[${adv.skill.name}]</div>
                        <div style="font-size:0.8em; color:#94A3B8; margin-top:2px;">${adv.skill.desc}</div>
                    </div>
                </div>

                <button class="btn-main" style="background:${advColor}; color:white; font-size:1.05em; padding:12px; margin-top:10px; font-weight:bold;"
                        onclick="showUiConfirm('⚔️ 2차 전직 확정', '<b>[${adv.name}]</b>(으)로 전직하시겠습니까?<br><br>▪ 전용 스킬 [${adv.skill.name}] 자동 지급 및 장착<br>▪ 전용 외형 [${adv.skin.name}] 즉시 지급<br>▪ 고유 칭호 ${adv.title} 자동 부여<br><br><span style=\\'color:#ff4d4d; font-size:0.8em;\\'>※ 전직 후에는 되돌릴 수 없습니다.</span>', 'executeJobAdvancement(\\'${advKey}\\')')">
                    ${adv.name}(으)로 전직하기
                </button>
            </div>
        `;
    }).join('');

    subBody.innerHTML = `
        <h2 style="color:#F59E0B; margin-top:0;">👑 2차 상위 직업 전직소</h2>
        <p style="color:#CBD5E1; font-size:0.9em; margin-bottom:20px;">
            ${s.name} 모험가님은 훌륭한 독서와 모험을 통해 자격을 갖추었습니다.<br>
            선택한 상위 직업의 전용 스킬과 스킨, 고유 칭호가 즉시 부여됩니다.
        </p>
        <div style="display:grid; grid-template-columns:1fr 1fr; gap:16px; margin-bottom:15px;">
            ${optionsHtml}
        </div>
        <button style="width:100%; padding:12px; border-radius:10px; border:none; background:#444; color:white; font-size:1em; cursor:pointer;" onclick="closeSubModal()">닫기</button>
    `;

    subModal.style.display = 'flex';
}

async function executeJobAdvancement(advJobKey) {
    const adv = JOB_SYSTEM[advJobKey];
    if (!adv) return;

    showGlobalLoading(`👑 [${adv.name}] 전직 정보 저장 중...`);

    try {
        const tx = await runStudentAtomicTransaction(currentStudent.name, student => {
            const reqLv = Number(sysConfig.require_level) || 5;
            const reqBooks = Number(sysConfig.require_books) || 8;
            const curLv = Number(student.level) || 1;
            const curBooks = Number(student.reading_count) || 0;

            if (curLv < reqLv || curBooks < reqBooks) {
                return { abort: true, code: 'CONDITION_NOT_MET' };
            }

            const currentJob = String(student.blessing || '').trim();
            const baseInfo = JOB_SYSTEM[currentJob];
            if (!baseInfo || !baseInfo.advOptions || !baseInfo.advOptions.includes(advJobKey)) {
                return { abort: true, code: 'INVALID_BRANCH' };
            }

            // 1. 직업 갱신
            student.blessing = advJobKey;

            // 2. 전용 스킬 추가 및 대표 스킬 슬롯 자동 장착
            let skills = student.unlocked_skills ? String(student.unlocked_skills).replace(/!/g, '').split(',').map(x => x.trim()).filter(Boolean) : [];
            if (!skills.includes(adv.skill.id)) {
                skills.push(adv.skill.id);
            }
            student.unlocked_skills = "!" + skills.join(',');
            student.equipped_1 = adv.skill.id;

            // 3. 전용 스킨 지급 및 즉시 장착
            let skins = student.unlocked_skins ? String(student.unlocked_skins).replace(/!/g, '').split(',').map(x => x.trim()).filter(Boolean) : [];
            if (!skins.includes(adv.skin.id)) {
                skins.push(adv.skin.id);
            }
            student.unlocked_skins = "!" + skins.join(',');
            student.equipped_skin = adv.skin.id;

            // 4. 고유 칭호 지급 및 착용
            let titles = student.custom_titles ? String(student.custom_titles).replace(/!/g, '').split(',').map(x => x.trim()).filter(Boolean) : [];
            if (!titles.includes(adv.title)) {
                titles.push(adv.title);
            }
            student.custom_titles = "!" + titles.join(',');
            student.equipped_title = adv.title;

            return {};
        });

        hideGlobalLoading();

        if (!tx.committed) {
            showUiAlert("전직 불가", "전직 조건을 만족하지 못했거나 잘못된 전직 경로입니다.", "renderDashboard()");
            return;
        }

        pushFirebaseLog('common', {
            time: new Date().toISOString(),
            name: currentStudent.name,
            category: "상위 전직",
            content: `2차 전직 완료 ➔ [${adv.name}] (스킬: ${adv.skill.name}, 스킨: ${adv.skin.name}, 칭호: ${adv.title})`
        });

        closeSubModal();
        renderDashboard();

        showUiAlert(
            `🎉 전직 축하!`,
            `<b style="color:var(--${adv.color}); font-size:1.25em;">[${adv.name}]</b>(으)로의 2차 전직을 완료했습니다!<br><br>` +
            `🎁 <b>전직 보상 일괄 지급:</b><br>` +
            `▪ 전용 스킬 [${adv.skill.name}] 자동 장착<br>` +
            `▪ 전용 외형 [${adv.skin.name}] 자동 착용<br>` +
            `▪ 전용 칭호 [${adv.title}] 자동 장착`,
            ""
        );
    } catch (err) {
        hideGlobalLoading();
        await syncFreshCurrentStudent(true);
        showUiAlert("❌ 전직 오류", "전직 저장 중 오류가 발생했습니다: " + err.message, "renderDashboard()");
    }
}

// 💡 공지사항 개별 상세 정보 (#subModal 내부 전환)
function showNoticeDetail(noticeId) {
    const n = noticesData.find(x => String(x.notice_id) === String(noticeId));
    if (!n) return;

    const subModal = document.getElementById('subModal');
    const subBody = document.getElementById('subModalBody');

    subModal.querySelector('.modal-content').style.background = 'var(--Bg)';
    subModal.querySelector('.modal-content').style.borderColor = '#F87171';

    const contentFormatted = String(n.content).replace(/[\n\r]/g, '<br>');
    const dateStr = n.date ? new Date(n.date).toLocaleDateString() : '';

    let catColor = '#3B82F6';
    if (n.category === '이벤트') catColor = '#F59E0B';
    else if (n.category === '긴급') catColor = '#EF4444';

    subBody.innerHTML =
        '<div style="text-align:left;">' +
        '  <button class="small-btn" style="background:var(--TextSub); margin-bottom:15px;" onclick="openNoticeBoard()">⬅ 목록으로 돌아가기</button>' +
        '  <div style="font-size:0.9em; color:var(--TextLock); margin-bottom:6px;">' +
        '    <span style="color:' + catColor + '; font-weight:bold; margin-right:6px;">[' + (n.category || '안내') + ']</span>' +
        '    ' + dateStr + ' 소식' +
        '  </div>' +
        '  <h2 style="margin:0 0 15px 0; color:var(--TextMain); border-bottom:2px solid #F87171; padding-bottom:10px; font-size:1.35em;">' + n.title + '</h2>' +
        '  <div style="background:#FFFFFF; border:1px solid var(--BorderColor); padding:20px; border-radius:10px; color:var(--TextMain); line-height:1.75; min-height:140px; max-height:48vh; overflow-y:auto; font-size:1.02em; word-break:keep-all;">' + contentFormatted + '</div>' +
        '  <button style="margin-top:15px; width:100%; padding:13px; border-radius:10px; border:none; background:var(--TextSub); color:white; font-size:1.05em; cursor:pointer;" onclick="closeSubModal()">닫기</button>' +
        '</div>';

    subModal.style.display = 'flex';
}

// ==========================================
// 🐲 월드 보스 시스템 (실시간 동기화 & 모달)
// ==========================================
async function initWorldBossState() {
    const activeBoss = (worldBossesData || []).find(b => String(b.is_active).toUpperCase() === 'TRUE');
    if (!activeBoss) {
        const banner = document.getElementById('worldBossBanner');
        if (banner) banner.style.display = 'none';
        return;
    }

    const sheetMaxHp = Number(activeBoss.max_hp) || 150000;

    try {
        const res = await fetch(`https://learning-explorer-default-rtdb.firebaseio.com/gameData/worldBoss/${activeBoss.wb_id}.json`);
        const fbWb = await res.json();
        
        if (fbWb) {
            worldBossState = fbWb;
            // 💡 [개선] 시트의 max_hp가 변경되었을 경우 실시간 동기화
            worldBossState.max_hp = sheetMaxHp;
        } else {
            // 파이어베이스에 초기 노드가 없으면 시트 기획 데이터 기준으로 생성
            worldBossState = {
                wb_id: activeBoss.wb_id,
                name: activeBoss.name,
                max_hp: sheetMaxHp,
                current_hp: sheetMaxHp,
                contributions: {},
                is_cleared: false
            };
            fetch(`https://learning-explorer-default-rtdb.firebaseio.com/gameData/worldBoss/${activeBoss.wb_id}.json`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(worldBossState)
            });
        }
        updateWorldBossBanner(activeBoss);
    } catch (e) {
        console.error("월드 보스 파이어베이스 로드 실패:", e);
    }
}

function updateWorldBossBanner(activeBoss) {
    const banner = document.getElementById('worldBossBanner');
    if (!banner || !activeBoss) return;

    // 4분기(월드보스) 잠금 체크: 4분기 전에는 배너 숨김 (교사 모드는 예외)
    if (!isFeatureUnlocked('world_boss')) {
        banner.style.display = 'none';
        return;
    }

    banner.style.display = 'block';
    const curHp = Math.max(0, Number(worldBossState.current_hp) || 0);
    const maxHp = Number(activeBoss.max_hp) || 150000;
    const hpPct = Math.min(100, ((curHp / maxHp) * 100)).toFixed(1);

    document.getElementById('wbBannerTitle').innerText = `[월드 보스] ${activeBoss.name}`;
    document.getElementById('wbBannerHpText').innerText = worldBossState.is_cleared 
        ? "학급 전체 토벌 성공!" 
        : `HP: ${curHp.toLocaleString()} / ${maxHp.toLocaleString()}`;
    document.getElementById('wbBannerHpPct').innerText = `${hpPct}%`;
    document.getElementById('wbBannerHpFill').style.width = `${hpPct}%`;
}

function openWorldBossModal() {
    if (!checkFeatureLock('world_boss', '월드 보스 레이드', 4)) return;
    const activeBoss = (worldBossesData || []).find(b => String(b.is_active).toUpperCase() === 'TRUE');
    if (!activeBoss) {
        showUiAlert("월드 보스", "현재 진행 중인 월드 보스 레이드가 없습니다.", "");
        return;
    }

    const subModal = document.getElementById('subModal');
    const subBody = document.getElementById('subModalBody');

    subModal.querySelector('.modal-content').style.background = '#0F172A';
    subModal.querySelector('.modal-content').style.borderColor = '#EF4444';

    const curHp = Math.max(0, Number(worldBossState.current_hp) || 0);
    const maxHp = Number(activeBoss.max_hp) || 150000;
    const hpPct = Math.min(100, ((curHp / maxHp) * 100)).toFixed(1);

    // 기여도 TOP 5 집계
    const contribs = worldBossState.contributions || {};
    const sortedContribs = Object.entries(contribs).sort((a, b) => b[1] - a[1]).slice(0, 5);
    const rankMedals = ['🥇', '🥈', '🥉', '4️⃣', '5️⃣'];
    let rankingHtml = sortedContribs.map((item, idx) => {
        return `<div style="display:flex; justify-content:space-between; padding:6px 0; border-bottom:1px dashed #334155; font-size:0.9em;">
            <span style="color:white;">${rankMedals[idx] || ''} ${item[0]}</span>
            <b style="color:#FBBF24;">${Number(item[1]).toLocaleString()} 딜</b>
        </div>`;
    }).join('');

    if (!rankingHtml) rankingHtml = '<div style="color:#64748B; font-size:0.85em; padding:10px 0;">아직 참전한 모험가가 없습니다.</div>';

    // 💡 [2번 해결] KST 날짜 공용 함수로 판별
    const todayStr = getKSTDateString();

    let isFoughtToday = false;
    if (currentStudent && String(currentStudent.last_wb_date).trim() === todayStr) {
        isFoughtToday = true;
    }

    let battleBtnHtml = '';
    if (!currentStudent) {
        battleBtnHtml = '<button class="btn-main" style="background:#444;" disabled>먼저 학생 계정으로 로그인해주세요</button>';
    } else if (worldBossState.is_cleared) {
        battleBtnHtml = '<button class="btn-main" style="background:#10B981; color:white; font-weight:bold;" disabled>토벌 완료 (보상 지급 완료)</button>';
    } else if (isFoughtToday && !isTeacherMode) {
        battleBtnHtml = '<button class="btn-main" style="background:#334155; color:#94A3B8;" disabled>오늘 도전 완료 (내일 다시 도전 가능)</button>';
    } else {
        battleBtnHtml = `<button class="btn-main" style="background:linear-gradient(135deg, #EF4444, #B91C1C); color:white; font-weight:bold; font-size:1.2em; padding:15px; box-shadow:0 0 20px rgba(239,68,68,0.4);" onclick="startWorldBossRaid('${activeBoss.wb_id}')">월드 보스 출전 (10턴 서바이벌)</button>`;
    }

    const bossImgSrc = activeBoss.icon_url || 'https://via.placeholder.com/150/444444/FFFFFF?text=WorldBoss';

    subBody.innerHTML = `
        <h2 style="color:#EF4444; margin-bottom: 5px;">[월드 보스] ${activeBoss.name}</h2>
        <p style="color:#CBD5E1; font-size:0.9em; margin-bottom:15px;">학급 전체가 힘을 합쳐 10턴 동안 마왕에게 강력한 타격을 입히세요! (하루 1회 무료)</p>
        
        <div style="display:grid; grid-template-columns: 1fr 1fr; gap:15px; margin-bottom:15px; text-align:left;">
            <div style="background:#1E293B; border:1px solid #334155; border-radius:12px; padding:15px; text-align:center; display:flex; flex-direction:column; justify-content:center; align-items:center;">
                <img src="${bossImgSrc}" style="width:130px; height:130px; object-fit:contain; filter:drop-shadow(0 0 15px rgba(239,68,68,0.5)); margin-bottom:10px;">
                <div style="width:100%;">
                    <div style="display:flex; justify-content:space-between; font-size:0.85em; margin-bottom:4px;">
                        <span style="color:#CBD5E1;">보스 체력</span>
                        <b style="color:#FBBF24;">${curHp.toLocaleString()} / ${maxHp.toLocaleString()} (${hpPct}%)</b>
                    </div>
                    <div style="width:100%; background:#0F172A; height:12px; border-radius:6px; overflow:hidden; border:1px solid #475569;">
                        <div style="width:${hpPct}%; background:linear-gradient(90deg, #EF4444, #F59E0B); height:100%; transition:width 0.5s;"></div>
                    </div>
                </div>
            </div>

            <div style="background:#1E293B; border:1px solid #334155; border-radius:12px; padding:15px;">
                <div style="color:#FBBF24; font-weight:bold; font-size:0.95em; margin-bottom:8px;">🏆 학급 누적 딜량 TOP 5</div>
                ${rankingHtml}
                <div style="margin-top:10px; font-size:0.8em; color:#94A3B8; border-top:1px dashed #334155; padding-top:6px;">
                    🎁 <b>일일 참여 보상</b>: ${activeBoss.daily_gold || 50}골드 + ${activeBoss.daily_exp || 30}EXP
                </div>
            </div>
        </div>

        ${battleBtnHtml}
        <button style="margin-top:10px; width:100%; padding:12px; border-radius:10px; border:none; background:#444; color:white; font-size:1em; cursor:pointer;" onclick="closeSubModal()">닫기</button>
    `;

    subModal.style.display = 'flex';
}

// ==========================================
// 🔒 분기별 콘텐츠 잠금/해금(시즌 페이즈) 엔진
// ==========================================
function getCurrentSeasonPhase() {
    return Number(sysConfig.season_phase) || 1;
}

// 💡 항목별(몬스터, 스킬, 유물, 스킨 등) 등장 분기 해금 여부 판별
function isItemPhaseUnlocked(item, allowTeacherBypass = true) {
    if (allowTeacherBypass && typeof isTeacherMode !== 'undefined' && isTeacherMode) return true;
    if (!item) return false;
    const itemPhase = Number(item.phase) || 1;
    return itemPhase <= getCurrentSeasonPhase();
}

function isFeatureUnlocked(featureKey) {
    if (isTeacherMode) return true; // 교사 모드는 모든 잠금 프리패스!

    // 💡 [수정] system 시트 설정이 없을 때의 안전 기본값을 1분기로 정상화
    const currentPhase = Number(sysConfig.season_phase) || 1;
    
    // 💡 분기별 콘텐츠 매핑 (1~4분기)
    const featurePhaseMap = {
        // [1분기: 3월~5월중순]
        'hunting': 1, 'forge': 1, 'shop': 1, 'skill_draw': 1, 'relic_draw': 1,
        'hof': 1, 'quests': 1, 'notices': 1, 'stats': 1, 'wardrobe': 1,
        // [2분기: 5월중순~7월말]
        'boss': 2, 'raid': 2, 'tower': 2,
        // [3분기: 8월중순~10월초 - 현재!]
        'expedition': 3, 'merc_shop': 3,
        // [4분기: 10월중순~12월말]
        'world_boss': 4
    };

    const requiredPhase = featurePhaseMap[featureKey] || 1;
    return currentPhase >= requiredPhase;
}

function checkFeatureLock(featureKey, featureName, requiredPhase) {
    if (isFeatureUnlocked(featureKey)) return true;

    showUiAlert(
        "🔒 콘텐츠 잠김",
        `<b>[${featureName}]</b>은(는) 아직 개방되지 않은 콘텐츠입니다.<br><span style="color:var(--TextSub); font-size:0.85em;">(추후 개방 예정)</span>`,
        ""
    );
    return false;
}

// ==========================================
// ✅ 일일 출석체크 & ⛺ 2.5D 길드 광장
// ==========================================
function promptDailyCheckIn() {
    if (!currentStudent) return;
    const todayStr = getKSTDateString();
    if (String(currentStudent.last_checkin_date || '') === todayStr) {
        showUiAlert('안내', '오늘은 이미 출석체크를 완료했습니다.', '');
        return;
    }

    const rewardGold = Number(sysConfig.checkin_gold) || 10;
    const rewardExp = Number(sysConfig.checkin_exp) || 10;
    const gameCurrency = sysConfig.game_money_currency || '골드';

    document.getElementById('uiPopupTitle').innerHTML = '✅ 오늘의 출석체크';
    document.getElementById('uiPopupMessage').innerHTML =
        `길드 광장에 띄울 <b>오늘의 한마디</b>를 적어주세요! (최대 25자)<br>` +
        `<div style="font-size:0.85em; color:var(--TextGold); margin:8px 0;">출석 보상: +${rewardGold} ${gameCurrency} / +${rewardExp} EXP</div>` +
        `<input type="text" id="checkinMsgInput" maxlength="25" placeholder="예: 오늘도 독서 화이팅!" style="width:90%; padding:10px; border-radius:8px; border:1px solid var(--Highlight); font-size:1em; text-align:center;">`;

    document.getElementById('uiPopupButtons').innerHTML =
        '<button style="flex:1; padding:12px; border-radius:10px; border:none; background:#444; color:white; font-size:1.1em; cursor:pointer;" onclick="closeUiPopup()">취소</button>' +
        '<button id="checkinConfirmBtn" style="flex:1; padding:12px; border-radius:10px; border:none; background:#10B981; color:white; font-weight:bold; font-size:1.1em; cursor:pointer;" onclick="submitDailyCheckIn()">출석하기</button>';

    document.getElementById('uiPopup').style.display = 'flex';
    setTimeout(() => {
        const inp = document.getElementById('checkinMsgInput');
        if (inp) {
            inp.focus();
            inp.addEventListener('keypress', (e) => {
                if (e.key === 'Enter') {
                    e.preventDefault();
                    document.getElementById('checkinConfirmBtn').click();
                }
            });
        }
    }, 80);
}

async function submitDailyCheckIn() {
    if (!currentStudent) return;
    const inp = document.getElementById('checkinMsgInput');
    const rawMsg = inp ? inp.value.trim().slice(0, 25) : '';
    const msg = rawMsg || '오늘도 출석 완료!';

    closeUiPopup();
    showGlobalLoading('✅ 출석체크 처리 중...');

    const todayStr = getKSTDateString();
    const rewardGold = Number(sysConfig.checkin_gold) || 10;
    const rewardExp = Number(sysConfig.checkin_exp) || 10;
    const expMax = Number(sysConfig.exp_max) || 200;
    const pointsPerLevel = Number(sysConfig.points_per_level) || 3;
    const gameCurrency = sysConfig.game_money_currency || '골드';

    try {
        const tx = await runStudentAtomicTransaction(currentStudent.name, student => {
            if (String(student.last_checkin_date || '') === todayStr) {
                return { abort: true, code: 'ALREADY_CHECKED' };
            }

            const prevLv = Number(student.level) || 1;
            let curLv = prevLv;
            let curExp = (Number(student.exp) || 0) + rewardExp;
            let curLp = Number(student.level_points) || 0;

            while (curExp >= expMax) {
                curExp -= expMax;
                curLv += 1;
                curLp += pointsPerLevel;
            }

            student.game_money = (Number(student.game_money) || 0) + rewardGold;
            student.exp = curExp;
            student.level = curLv;
            student.level_points = curLp;
            student.last_checkin_date = todayStr;
            student.checkin_msg = msg;
            student.checkin_count = (Number(student.checkin_count) || 0) + 1;

            return { leveledUp: curLv > prevLv, newLv: curLv };
        });

        if (!tx.committed) {
            hideGlobalLoading();
            showUiAlert('안내', '오늘은 이미 출석체크를 완료했습니다.', 'renderDashboard()');
            return;
        }

        // 경량 출석 현황 노드(attendance/YYYY-MM-DD/{name}) 동시 기록
        const sName = encodeURIComponent(String(currentStudent.name).trim());
        const attPayload = {
            name: String(currentStudent.name).trim(),
            msg: msg,
            skin: currentStudent.equipped_skin || 'HD001',
            aura: currentStudent.equipped_aura || '',
            time: new Date().toISOString()
        };
        await fetch(`https://learning-explorer-default-rtdb.firebaseio.com/gameData/attendance/${todayStr}/${sName}.json`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(attPayload)
        });

        pushFirebaseLog('common', {
            time: new Date().toISOString(),
            name: currentStudent.name,
            category: '출석체크',
            content: `출석 완료 ("${msg}") -> +${rewardGold}${gameCurrency} / +${rewardExp}EXP`
        });

        hideGlobalLoading();
        renderDashboard();

        const lvMsg = tx.result.leveledUp ? `<br><br>🎊 <b>Lv.${tx.result.newLv}</b>로 레벨업했습니다!` : '';
        showUiAlert(
            '✅ 출석 완료!',
            `길드 광장에 오늘의 한마디가 등록되었습니다.<br><br><b>보상:</b> +${rewardGold} ${gameCurrency} / +${rewardExp} EXP${lvMsg}`,
            ''
        );
    } catch (err) {
        hideGlobalLoading();
        await syncFreshCurrentStudent(true);
        showUiAlert('❌ 출석 오류', '출석 정보를 저장하지 못했습니다: ' + err.message, 'renderDashboard()');
    }
}

let plazaSimTimer = null;

function stopPlazaSimulation() {
    if (plazaSimTimer) {
        clearInterval(plazaSimTimer);
        plazaSimTimer = null;
    }
}

function isInsideFountainZone(x, y) {
    // 분수대 중심(50%, 60%) 타원 금지 구역
    const dx = (x - 50) / 14;
    const dy = (y - 60) / 15;
    return (dx * dx + dy * dy) < 1;
}

function pickPlazaTarget() {
    for (let i = 0; i < 20; i++) {
        const x = 7 + Math.random() * 86;
        const y = 30 + Math.random() * 61;
        if (!isInsideFountainZone(x, y)) return { x, y };
    }
    return { x: 15, y: 40 };
}

async function openGuildPlazaModal() {
    stopPlazaSimulation();
    const subModal = document.getElementById('subModal');
    const subBody = document.getElementById('subModalBody');

    subModal.querySelector('.modal-content').style.background = 'var(--Bg)';
    subModal.querySelector('.modal-content').style.borderColor = '#38BDF8';
    subModal.style.display = 'flex';

    subBody.innerHTML = '<div style="padding:40px; color:var(--Highlight); font-size:1.1em;">⏳ 길드 광장 소식을 불러오는 중...</div>';

    const todayStr = getKSTDateString();
    let attMap = {};
    try {
        const res = await fetch(`https://learning-explorer-default-rtdb.firebaseio.com/gameData/attendance/${todayStr}.json`, { cache: 'no-store' });
        attMap = (await res.json()) || {};
    } catch (e) {
        console.error('출석 현황 로드 실패:', e);
    }

    const attendees = Object.values(attMap).filter(a => a && a.name);
    const attNames = new Set(attendees.map(a => a.name));
    const allNames = (window.allStudentsData || []).filter(s => s && s.name).map(s => s.name);
    const missingNames = allNames.filter(n => !attNames.has(n));

    subBody.innerHTML =
        `<div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px; flex-wrap:wrap; gap:6px;">` +
        `  <h2 style="margin:0; color:#0284C7;">⛺ 2.5D 길드 광장 (${todayStr})</h2>` +
        `  <div style="display:flex; align-items:center; gap:8px;">` +
        `    <span style="font-size:0.9em; font-weight:bold; color:var(--TextMain);">출석: <b style="color:#059669;">${attendees.length}</b> / ${allNames.length}명</span>` +
        `    <button class="small-btn" style="background:#0284C7; padding:5px 10px;" onclick="openGuildPlazaModal()">🔄 새로고침</button>` +
        `  </div>` +
        `</div>` +
        `<div id="plazaViewport" class="plaza-viewport">` +
        `  <img src="images/plaza_fountain.png" class="plaza-fountain" style="z-index:590;" onerror="this.style.display='none'">` +
        `</div>` +
        `<div style="margin-top:10px; background:#FFFFFF; border:1px solid var(--BorderColor); border-radius:10px; padding:8px 12px; text-align:left; font-size:0.85em; color:var(--TextSub);">` +
        (missingNames.length > 0
            ? `<b>미출석 모험가 (${missingNames.length}명):</b> <span style="color:var(--TextLock);">${missingNames.map(escapeAuraHtml).join(', ')}</span>`
            : `<b style="color:#059669;">🎉 오늘 학급 전원 출석 완료!</b>`
        ) +
        (isTeacherMode ? `<div style="font-size:0.85em; color:#EF4444; margin-top:4px;">※ 교사 모드: 아바타를 클릭하면 해당 학생의 오늘의 한마디를 지울 수 있습니다.</div>` : '') +
        `</div>` +
        `<button style="margin-top:12px; width:100%; padding:12px; border-radius:10px; border:none; background:var(--TextSub); color:white; font-size:1.05em; cursor:pointer;" onclick="closeSubModal()">닫기</button>`;

    initPlazaSimulation('plazaViewport', attendees);
}

function initPlazaSimulation(containerId, attendees) {
    const viewport = document.getElementById(containerId);
    if (!viewport) return;

    const actors = attendees.map((a, idx) => {
        const start = pickPlazaTarget();
        const skinObj = (skinsData || []).find(x => String(x.skin_id) === String(a.skin || 'HD001'));
        const skinUrl = (skinObj && skinObj.skin_url) ? skinObj.skin_url : 'https://drive.google.com/thumbnail?id=1uoFPxFfpUaxE3eZCbrVU8oEvQLyQTg9b&sz=w200';

        const el = document.createElement('div');
        el.className = 'plaza-actor';
        el.style.left = start.x + '%';
        el.style.top = start.y + '%';
        el.style.zIndex = String(Math.round(start.y * 10));

        if (isTeacherMode && a.msg) {
            el.style.cursor = 'pointer';
            el.title = '클릭 시 오늘의 한마디 삭제';
            el.onclick = () => promptClearPlazaMessage(a.name);
        }

        el.innerHTML =
            `<div class="plaza-bubble">${escapeAuraHtml(a.msg || '')}</div>` +
            `<div class="plaza-actor-sprite"><img class="plaza-skin" src="${escapeAuraHtml(skinUrl)}"></div>` +
            `<div class="plaza-name-tag">${escapeAuraHtml(a.name)}</div>`;

        viewport.appendChild(el);

        return {
            el: el,
            spriteEl: el.querySelector('.plaza-actor-sprite'),
            bubbleEl: el.querySelector('.plaza-bubble'),
            msg: a.msg || '',
            x: start.x,
            y: start.y,
            tx: start.x,
            ty: start.y,
            idleUntil: Date.now() + Math.random() * 2000,
            bubbleNextAt: Date.now() + 1000 + (idx % 5) * 1400 + Math.random() * 4000,
            bubbleHideAt: 0
        };
    });

    plazaSimTimer = setInterval(() => {
        if (document.visibilityState !== 'visible') return;
        const now = Date.now();

        actors.forEach(ac => {
            // 주기적 말풍선 토글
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

            // 휴식 중이면 대기 후 새 목표 설정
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
                const next = pickPlazaTarget();
                ac.tx = next.x;
                ac.ty = next.y;
                return;
            }

            ac.el.classList.add('walking');
            const speed = 0.28;
            let nx = ac.x + (dx / dist) * speed;
            let ny = ac.y + (dy / dist) * speed;

            // 중앙 분수대 회피
            if (isInsideFountainZone(nx, ny)) {
                const esc = pickPlazaTarget();
                ac.tx = esc.x;
                ac.ty = esc.y;
                const angle = Math.atan2(ac.y - 60, ac.x - 50);
                nx = ac.x + Math.cos(angle) * 0.6;
                ny = ac.y + Math.sin(angle) * 0.6;
            }

            // 이동 방향에 맞춰 아바타 좌우 반전 (오른쪽=정방향, 왼쪽=반전)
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
}

function promptClearPlazaMessage(studentName) {
    if (!checkTeacherAuth()) return;
    showUiConfirm(
        '🧹 한마디 삭제',
        `<b>${escapeAuraHtml(studentName)}</b> 학생의 오늘의 한마디를 지우시겠습니까?`,
        `executeClearPlazaMessage('${studentName.replace(/'/g, "\\'")}')`
    );
}

async function executeClearPlazaMessage(studentName) {
    const todayStr = getKSTDateString();
    const sName = encodeURIComponent(String(studentName).trim());
    showGlobalLoading('🧹 한마디 삭제 중...');
    try {
        await Promise.all([
            fetch(`https://learning-explorer-default-rtdb.firebaseio.com/gameData/attendance/${todayStr}/${sName}/msg.json`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify('')
            }),
            patchFirebaseStudentFields(studentName, { checkin_msg: '' })
        ]);
        hideGlobalLoading();
        openGuildPlazaModal();
    } catch (err) {
        hideGlobalLoading();
        showUiAlert('오류', '삭제 중 오류가 발생했습니다: ' + err.message, '');
    }
}

// ==========================================
// 📜 인게임 모험 가이드 모달 시스템
// ==========================================
function openGameGuideModal(tab = 'growth') {
    const subModal = document.getElementById('subModal');
    const subBody = document.getElementById('subModalBody');

    subModal.querySelector('.modal-content').style.background = '#0F172A';
    subModal.querySelector('.modal-content').style.borderColor = '#42B3A4';

    const getTabStyle = (t) => {
        const isActive = (tab === t);
        return `flex:1; padding:10px 5px; text-align:center; cursor:pointer; font-weight:bold; font-size:0.95em; color:${isActive ? '#2DD4BF' : '#94A3B8'}; border-bottom:${isActive ? '3px solid #2DD4BF' : 'none'}; background:${isActive ? 'rgba(45, 212, 191, 0.1)' : 'transparent'}; border-radius:6px 6px 0 0; transition:0.2s; white-space:nowrap;`;
    };

    const tabsHtml = `
        <div style="display:flex; border-bottom:1px solid #334155; margin-bottom:15px; overflow-x:auto;">
            <div style="${getTabStyle('growth')}" onclick="openGameGuideModal('growth')">📚 독서 & 성장</div>
            <div style="${getTabStyle('battle')}" onclick="openGameGuideModal('battle')">⚔️ 전투 & 던전</div>
            <div style="${getTabStyle('equip')}" onclick="openGameGuideModal('equip')">🛡️ 장비 & 원정대</div>
            <div style="${getTabStyle('reward')}" onclick="openGameGuideModal('reward')">🎁 의뢰 & 보상</div>
        </div>
    `;

    let contentHtml = '';

    if (tab === 'growth') {
        contentHtml = `
            <div style="text-align:left; color:#CBD5E1; font-size:0.95em; line-height:1.7;">
                <div style="background:#1E293B; border-left:4px solid #38BDF8; padding:12px 15px; border-radius:6px; margin-bottom:12px;">
                    <b style="color:#38BDF8; font-size:1.05em;">📖 독서록과 스탯 성장</b><br>
                    • 작성한 독서록 편수만큼 <b>스탯 포인트</b>를 얻습니다. (1편당 4pt)<br>
                    • 주차별 최대 인정 편수 상한선(주당 3편)이 적용됩니다.
                </div>
                <div style="background:#1E293B; border-left:4px solid #FBBF24; padding:12px 15px; border-radius:6px; margin-bottom:12px;">
                    <b style="color:#FBBF24; font-size:1.05em;">📊 4대 기본 능력치 안내</b><br>
                    • <b style="color:#34D399;">건강(HP)</b>: 생명력 증가 (1pt당 최대 HP 10 상승)<br>
                    • <b style="color:#F87171;">공격력(ATK)</b>: 기본 공격 및 스킬 데미지 증가<br>
                    • <b style="color:#A78BFA;">방어력(DEF)</b>: 적에게 받는 피해량 감소<br>
                    • <b style="color:#FBBF24;">행운(LUK)</b>: 스킬 발동률, 치명타율, 회피율, 상자 골드 보상 증가
                </div>
                <div style="background:#1E293B; border-left:4px solid #EC4899; padding:12px 15px; border-radius:6px;">
                    <b style="color:#EC4899; font-size:1.05em;">✨ 5대 영혼의 가호</b><br>
                    • <b>Red(용기)</b>: 공격력 1.1배 보정<br>
                    • <b>Blue(지혜)</b>: 방어력 1.1배 보정<br>
                    • <b>Green(끈기)</b>: 최대 체력 1.1배 보정<br>
                    • <b>Yellow(행운)</b>: 행운 1.1배 보정<br>
                    • <b>Purple(희망)</b>: 전투 첫 타격 1회 피격 데미지 0 (무효화)
                </div>
            </div>
        `;
    } else if (tab === 'battle') {
        contentHtml = `
            <div style="text-align:left; color:#CBD5E1; font-size:0.95em; line-height:1.7;">
                <div style="background:#1E293B; border-left:4px solid #F97316; padding:12px 15px; border-radius:6px; margin-bottom:12px;">
                    <b style="color:#F97316; font-size:1.05em;">⚔️ 일반 사냥 (주 2회)</b><br>
                    • 턴제 자동 전투로 진행되며, 승리 시 골드, 경험치, 전리품 상자 획득!<br>
                    • 패배 시 8시간, 도망치기 시 2시간 동안 재정비(치료) 시간이 적용됩니다.
                </div>
                <div style="background:#1E293B; border-left:4px solid #A855F7; padding:12px 15px; border-radius:6px; margin-bottom:12px;">
                    <b style="color:#A855F7; font-size:1.05em;">💀 1:1 보스 도전 (주 3회)</b><br>
                    • 주간 보스 도전 기회와 [보스 도전권]을 함께 소모하여 도전합니다.<br>
                    • 보스 격파 시 최대 3줄 다중 전리품 카드 선택 기회가 주어집니다.
                </div>
                <div style="background:#1E293B; border-left:4px solid #FBBF24; padding:12px 15px; border-radius:6px; margin-bottom:12px;">
                    <b style="color:#FBBF24; font-size:1.05em;">🏰 3인 파티 던전 (주 1회)</b><br>
                    • 친구 2명과 3인 파티를 결성하여 3계층 서바이벌 던전에 도전합니다.<br>
                    • 풀클리어 성공 시 참여자 전원에게 경험치와 최고급 전리품 상자가 지급됩니다.
                </div>
                <div style="background:#1E293B; border-left:4px solid #10B981; padding:12px 15px; border-radius:6px;">
                    <b style="color:#10B981; font-size:1.05em;">🗼 도전의 탑 (주 1회) & 🐲 월드 보스</b><br>
                    • <b>도전의 탑</b>: 23층 서바이벌, 돌파한 층수에 비례해 [현실 재화 교환권] 정산!<br>
                    • <b>월드 보스</b>: 학급 전체가 체력을 공유하는 10턴 생존 레이드 (매일 1회 무료)
                </div>
            </div>
        `;
    } else if (tab === 'equip') {
        contentHtml = `
            <div style="text-align:left; color:#CBD5E1; font-size:0.95em; line-height:1.7;">
                <div style="background:#1E293B; border-left:4px solid #D97706; padding:12px 15px; border-radius:6px; margin-bottom:12px;">
                    <b style="color:#D97706; font-size:1.05em;">🔨 대장간 강화 (+0 ~ +9강)</b><br>
                    • 골드를 소모하여 무기(ATK), 투구(HP), 갑옷(DEF), 장신구(LUK)를 강화합니다.<br>
                    • 실패할 때마다 성공 확률이 +5%씩 영구 누적 보정(천장)됩니다.
                </div>
                <div style="background:#1E293B; border-left:4px solid #8B5CF6; padding:12px 15px; border-radius:6px; margin-bottom:12px;">
                    <b style="color:#8B5CF6; font-size:1.05em;">⚔️ 원정대 & 동료(용병) 시스템</b><br>
                    • 용병 길드에서 C~S급 148명의 다양한 동료를 영입할 수 있습니다.<br>
                    • 원정대에 동료를 배치하면 패시브 능력치 보너스를 받고 전투 중 지원 스킬을 발동합니다.
                </div>
                <div style="background:#1E293B; border-left:4px solid #3B82F6; padding:12px 15px; border-radius:6px;">
                    <b style="color:#3B82F6; font-size:1.05em;">🏺 유물 & 👗 옷장(스킨)</b><br>
                    • <b>유물</b>: 고유 지속 효과(피해증가, 흡혈, 치명타, 회피 등)를 장착합니다.<br>
                    • <b>옷장</b>: 다양한 개성의 아바타 외형으로 캐릭터를 꾸밀 수 있습니다.
                </div>
            </div>
        `;
    } else if (tab === 'reward') {
        contentHtml = `
            <div style="text-align:left; color:#CBD5E1; font-size:0.95em; line-height:1.7;">
                <div style="background:#1E293B; border-left:4px solid #8B5CF6; padding:12px 15px; border-radius:6px; margin-bottom:12px;">
                    <b style="color:#8B5CF6; font-size:1.05em;">📜 길드 의뢰 (퀘스트 & 성찰일지)</b><br>
                    • 의뢰소에서 퀘스트를 확인하고 답변(성찰일지)을 작성하여 보고합니다.<br>
                    • 선생님이 승인하면 골드, 경험치, 스탯 보너스 포인트가 즉시 지급됩니다!
                </div>
                <div style="background:#1E293B; border-left:4px solid #10B981; padding:12px 15px; border-radius:6px; margin-bottom:12px;">
                    <b style="color:#10B981; font-size:1.05em;">🎟️ 오프라인 보상 (현실 재화 교환권)</b><br>
                    • 가방에 보관된 <b>[현실 재화 교환권]</b>이나 간식 쿠폰을 사용합니다.<br>
                    • 여러 장을 한 번에 묶어서 사용한 뒤, 완료 화면을 선생님께 보여드리고 오프라인 보상을 받으세요!
                </div>
                <div style="background:#1E293B; border-left:4px solid #F59E0B; padding:12px 15px; border-radius:6px;">
                    <b style="color:#F59E0B; font-size:1.05em;">👑 명예의 전당</b><br>
                    • <b>독서왕</b>: 독서록 편수 순위 시상대 렌더링<br>
                    • <b>모험왕</b>: 도전의 탑 층수 및 장비 강화 점수 순위 시상대 렌더링
                </div>
            </div>
        `;
    }

    subBody.innerHTML = `
        <h2 style="color:#2DD4BF; margin-bottom: 5px;">📜 배움 원정대 모험 가이드</h2>
        <p style="color:#94A3B8; font-size:0.85em; margin-bottom:15px;">배움 원정대의 핵심 성장 규칙과 모험 안내서입니다.</p>
        ${tabsHtml}
        <div style="flex:1; max-height:420px; overflow-y:auto; padding-right:5px;">
            ${contentHtml}
        </div>
        <button style="margin-top:15px; width:100%; padding:12px; border-radius:10px; border:none; background:#444; color:white; font-size:1.1em; cursor:pointer;" onclick="closeSubModal()">닫기</button>
    `;

    subModal.style.display = 'flex';
}