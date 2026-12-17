// 역사 탐험 퀘스트 — 화면 전환과 학습 기록 관리
import { h, rich, clear, modal, toast, scrollTop } from './dom.js';
import { loadData, saveData, newProfile, questRecord, cleanName, MAX_NAME, extrasOf } from './storage.js';
import { encodeProgress, decodeProgress } from './code.js';
import { stopSpeaking } from './tts.js';
import { fillPicture, creditLine } from './picture.js';
import { setCalm, tone } from './tone.js';
import { units, stations, questOrder, avatars } from '../content/quests.js';
import { installErrorHandling } from './errors.js';
import { isLocked, askPicturePassword, choosePicturePassword } from './lock.js';
import { importFromUrl } from './local-places.js';
import { renderDetective } from './activities/detective.js';
import { renderReading } from './activities/reading.js';
import { renderAdventure } from './activities/adventure.js';
import { renderMastery } from './activities/mastery.js';
import { renderSummary } from './activities/summary.js';
import { timelines } from '../content/timeline.js';
import { people } from '../content/people.js';
import { renderTimeline } from './extras/timeline.js';
import { updateReview, dueItems, waitingCount, renderReview } from './extras/review.js';
import { renderPeople, renderPerson, peopleCount, collectedCount } from './extras/people.js';
import { renderPlaces, placeCount, visitedCount } from './extras/places.js';
import { renderWriting, writingView, writingFor, discardWritingDrafts } from './extras/writing.js';
import { inquiries } from '../content/inquiries.js';
import { renderInquiry, inquiryView, discardInquiryDrafts } from './extras/inquiry.js';
import { renderLanding, landingHeader, STOPS } from './landing.js';
import { art } from './art.js';
import { prepareOffline, remountOfflineStatus } from './offline.js';
import { initBgm, bgmButton } from './bgm.js';
import { challengeCard } from './challenge.js';
import { storyCard } from './story.js';
import { renderMindmap, mindmapFor } from './extras/mindmap.js';

// 예상하지 못한 오류가 나도 흰 화면 대신 안내하고, 선생님 화면에서 볼 수 있게 기기에 기록
installErrorHandling(toast);

// 🌙 어두운 화면(선택): 탐험가 메뉴에서 켜고 끄며, 이 기기에 기억해요
const THEME_KEY = 'history-quest:theme';
function applyTheme(theme) {
    if (theme === 'dark') document.documentElement.dataset.theme = 'dark';
    else delete document.documentElement.dataset.theme;
}
function readTheme() { try { return localStorage.getItem(THEME_KEY) || 'light'; } catch { return 'light'; } }
function toggleTheme() {
    const next = readTheme() === 'dark' ? 'light' : 'dark';
    try { localStorage.setItem(THEME_KEY, next); } catch { /* 이번 화면에서만 바뀜 */ }
    applyTheme(next);
    toast(next === 'dark' ? '🌙 어두운 화면으로 바꿨어요.' : '☀️ 밝은 화면으로 바꿨어요.');
}
applyTheme(readTheme());

const renderers = {
    detective: renderDetective,
    reading: renderReading,
    adventure: renderAdventure,
    mastery: renderMastery,
    summary: renderSummary,
};

const MAX_NUMBER = 40;
const app = document.getElementById('app');
let data = loadData();
// 선생님용: 주소 끝에 ?open=all 을 붙이면 준비된 퀘스트를 순서와 관계없이 모두 열 수 있음
const openAll = new URLSearchParams(location.search).get('open') === 'all';

let ui = { screen: 'welcome' };
let saving = false;
let storageChanged = false;
let screenCleanup = null;
let screenBeforeNavigate = null;

// null·false 는 건너뛰고 붙임 (append는 null을 "null" 글자로 넣어 버림)
function mount(...nodes) { app.append(...nodes.filter(n => n !== null && n !== undefined && n !== false)); }

// 화면에 보일 이름: 이름이 있으면 이름, 없으면(예전 기록) 번호
function whoName(p) { return p.name || `${p.number}번`; }
function nameInput(value = '') {
    return h('input', { class: 'name-input', type: 'text', value, maxlength: String(MAX_NAME), placeholder: '예) 김하늘', autocomplete: 'off', 'aria-label': '이름' });
}

function profile() { return data.current != null ? data.profiles[data.current] : null; }

// 탐험가는 "번호 + 이름"으로 구분함: 여러 반이 태블릿을 함께 써서 같은 번호가 있어도 기록이 섞이지 않음
// (예전 기록은 번호만 열쇠로 쓰고 이름이 비어 있을 수 있어, 이름 없는 같은 번호 기록은 그 학생 것으로 이어 줌)
function findProfileKey(number, name) {
    const entries = Object.entries(data.profiles).filter(([, p]) => p.number === number);
    const exact = entries.filter(([, p]) => p.name === name);
    if (exact.length > 1) {
        toast('같은 번호와 이름의 기록이 여러 개 있어요. 시작 화면에서 내 기록을 고른 뒤 이름을 구별해 주세요.');
        return false;
    }
    if (exact.length === 1) return exact[0][0];
    // 이름 없는 예전 기록은 다른 반 같은 번호 학생 것일 수도 있으니 물어보고 이어 줌
    const legacy = entries.find(([, p]) => !p.name);
    if (legacy && confirm(`이 기기에 이름이 없는 ${number}번 기록(예전에 쓰던 기록)이 있어요.\n내 기록이 맞으면 [확인], 아니면 [취소]를 눌러 새로 시작해요.`)) return legacy[0];
    return null;
}
function newProfileKey(number, name) {
    let key = `${number}:${name}`;
    for (let i = 2; data.profiles[key]; i++) key = `${number}:${name}:${i}`;
    return key;
}
async function persist(requireStorage = false, failureMessage = '') {
    if (saving) return false;
    saving = true;
    app.setAttribute('aria-busy', 'true');
    const saved = await saveData(data);
    saving = false;
    app.removeAttribute('aria-busy');
    const refreshPending = storageChanged;
    storageChanged = false;
    if (saved === 'conflict') {
        if (refreshPending) refreshStorage(false);
        modal.closeAll?.();
        toast('다른 창에서 바뀐 최신 기록을 불러왔어요. 열린 앱 창을 하나만 사용해 주세요.');
        go({ screen: profile() ? 'map' : 'welcome' }, true);
        return false;
    }
    if (refreshPending && refreshStorage()) return false;
    if (!saved) toast(failureMessage || (requireStorage
        ? '⚠️ 이 기기에 저장하지 못했어요. 작성한 글을 복사해 두고 다시 저장해 주세요.'
        : '⚠️ 이 기기에 저장하지 못했어요. 이어하기 코드를 적어 두세요.'));
    // 저장 공간이 부족해도 이 창에서 학습과 이어하기 코드 사용은 계속할 수 있음
    return requireStorage ? !!saved : true;
}

// 저장이 끝나기 전에 같은 버튼·Enter를 여러 번 눌러 활동이나 탐험가가 바뀌지 않게 함
// 누르기(Enter·Space)만 막고, Tab·화살표처럼 초점을 옮기는 키는 그대로 둬요(키보드 사용자가 길을 잃지 않게).
const ACTIVATE_KEYS = new Set(['Enter', ' ', 'Spacebar']);
for (const type of ['click', 'keydown']) document.addEventListener(type, event => {
    if (!saving) return;
    if (type === 'keydown' && !ACTIVATE_KEYS.has(event.key)) return;
    event.preventDefault();
    event.stopImmediatePropagation();
}, true);

function refreshStorage(notice = true) {
    const current = data.current;
    const active = profile();
    const next = loadData(data);
    next.current = current != null && next.profiles[current] ? current : null;
    const nextActive = next.current != null ? next.profiles[next.current] : null;
    const activeChanged = JSON.stringify(active) !== JSON.stringify(nextActive);
    if (active && !activeChanged) next.profiles[current] = active;
    data = next;
    // 다른 창에서 탐험가를 바꾸어도 이 창의 학생은 바뀌지 않음
    if (activeChanged) {
        modal.closeAll?.();
        if (notice) toast(profile() ? '다른 창에서 바뀐 최신 기록을 불러왔어요.' : '다른 창에서 이 탐험가의 기록을 지웠어요.');
        go({ screen: profile() ? 'map' : 'welcome' }, true);
    } else if (ui.screen === 'welcome') render();
    return activeChanged;
}

window.addEventListener('storage', event => {
    if (event.storageArea !== localStorage || (event.key !== null && event.key !== 'history-quest:v1')) return;
    if (saving) { storageChanged = true; return; }
    refreshStorage();
});

function navigateAfterGuard(next, proceed) {
    if (screenBeforeNavigate) screenBeforeNavigate(next, proceed);
    else proceed();
}

// ---------- 휴대폰·태블릿의 '뒤로' 단추 ----------
// 화면 이동을 브라우저 기록에 남겨, '뒤로'를 누르면 앱 밖이 아니라 앱 안의 이전 화면으로 감.
// 같은 화면 안의 변화(다음 단계, 고른 곳 바뀜)는 기록을 늘리지 않음.
let historyKey = null;
const screenKey = u => JSON.stringify([u.screen, u.questId ?? null, u.key ?? null, u.unit ?? null, u.id ?? null, u.tab ?? null, u.opt ?? null]);
function syncHistory(mode = 'auto') {
    const key = screenKey(ui);
    try {
        const state = { historyQuest: true, ui: { ...ui, justFinished: false, focusId: null } };
        if (mode === 'replace' || (mode === 'auto' && key === historyKey)) history.replaceState(state, '');
        else if (mode === 'auto') history.pushState(state, '');
    } catch { /* 기록을 남길 수 없는 환경에서도 앱은 그대로 동작 */ }
    historyKey = key;
}
window.addEventListener('popstate', event => {
    // 창(팝업)이 열려 있으면 '뒤로'는 창 닫기
    if (document.querySelector('[role="dialog"]')) {
        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
        try { history.pushState({ historyQuest: true, ui }, ''); } catch { /* 무시 */ }
        return;
    }
    // 첫 화면 안의 '배움 방법' 같은 링크로 생긴 기록은 첫 화면으로 봄
    const target = event.state?.historyQuest ? event.state.ui : (ui.screen !== 'welcome' ? { screen: 'welcome' } : null);
    if (!target) return;
    if (screenBeforeNavigate) {
        // 아직 저장하지 않은 글이 있으면 먼저 물어봄. 그동안 주소는 지금 화면으로 되돌려 둠
        try { history.pushState({ historyQuest: true, ui }, ''); } catch { /* 무시 */ }
        navigateAfterGuard(target, () => go(target, true));
        return;
    }
    go(target, true, 'none');
});

function go(next, skipGuard = false, historyMode = 'auto') {
    if (!skipGuard && screenBeforeNavigate) {
        navigateAfterGuard(next, () => go(next, true, historyMode));
        return;
    }
    stopSpeaking();
    const y = window.scrollY;
    ui = next;
    render({ focusHeading: !next.keepScroll, focusId: next.focusId });
    // keepScroll: 같은 화면 안에서 고르기만 바뀔 때(문화유산 지도의 곳 고르기)는 보던 자리를 지킴
    if (next.keepScroll) window.scrollTo(0, y);
    else scrollTop();
    // 화면 안의 특정 단추로 돌아갈 때 그 단추가 보이게 함.
    if (next.focusId) document.getElementById(next.focusId)?.scrollIntoView({ block: 'nearest' });
    syncHistory(historyMode);
}

// 선생님 도구는 처음 화면에 필요 없으므로 쓸 때만 불러와요(첫 방문 때 받을 파일이 줄어요)
let screenToken = 0;
function lazyScreen(load, show) {
    const token = ++screenToken;
    return () => {
        mount(h('div', { class: 'card center', 'aria-busy': 'true' }, h('p', { class: 'muted' }, '불러오는 중…')));
        load().then(module => {
            if (token !== screenToken) return; // 그사이 다른 화면으로 갔으면 그리지 않음
            clear(app);
            show(module);
            remountOfflineStatus();
            const heading = app.querySelector('h1, h2') || app.querySelector('.topbar .title');
            if (heading && !document.querySelector('[role="dialog"]')) { heading.tabIndex = -1; heading.focus({ preventScroll: true }); }
        })
            .catch(() => mount(topbar('⚠️ 불러오지 못했어요', () => go({ screen: 'welcome', tab: 'help' })),
                h('div', { class: 'card' }, h('p', {}, '이 화면을 불러오지 못했어요. 인터넷 연결을 확인하고 다시 열어 주세요.'))));
    };
}
const teacherEnv = () => ({ ...env, ui: () => ui, showQr, profiles: () => data.profiles });
const TEACHER_SCREENS = {
    teacher: () => lazyScreen(() => import('./teacher-hub.js'), m => m.renderTeacherHub(teacherEnv()))(),
    projector: () => lazyScreen(() => import('./teacher-hub.js'), m => m.renderProjector(teacherEnv()))(),
    'lesson-table': () => lazyScreen(() => import('./teacher-hub.js'), m => m.renderLessonTable(teacherEnv()))(),
    'local-places': () => lazyScreen(() => import('./teacher-hub.js'), m => m.renderLocalPlaces(teacherEnv()))(),
    'review-check': () => lazyScreen(() => import('./teacher-hub.js'), m => m.renderReviewCheck(teacherEnv()))(),
    'error-log': () => lazyScreen(() => import('./teacher-hub.js'), m => m.renderErrorLog(teacherEnv()))(),
    worksheet: () => lazyScreen(() => import('./teacher.js'), m => m.renderWorksheet(teacherEnv()))(),
    roster: () => lazyScreen(() => import('./teacher.js'), m => m.renderRoster(teacherEnv()))(),
};

function render({ focusHeading = false, focusId = null } = {}) {
    // 같은 화면을 다시 그릴 때는 선택하던 버튼을 지키고, 새 화면에서는 제목부터 읽게 함.
    const active = app.contains(document.activeElement) ? document.activeElement : null;
    const previousFocus = active ? {
        id: active.id, tag: active.tagName, label: active.getAttribute('aria-label'), text: active.textContent,
    } : null;
    screenBeforeNavigate = null;
    screenToken++;
    screenCleanup?.();
    screenCleanup = null;
    clear(app);
    setCalm(false);
    if (!profile()) ui = ['welcome', 'register', 'code', ...Object.keys(TEACHER_SCREENS)].includes(ui.screen) ? ui : { screen: 'welcome' };
    app.classList.toggle('landing-page', ui.screen === 'welcome');
    document.body.classList.toggle('landing-home', ui.screen === 'welcome');
    ({ welcome: renderWelcome, register: renderRegister, code: renderCodeEntry, map: renderMap, quest: renderQuest, notes: renderNotes, timeline: renderTimelineScreen, review: () => renderReview(env, stations), people: () => renderPeople(env, stations), person: () => renderPerson(env, stations, ui.id), places: () => renderPlaces(env, stations, ui), writing: renderWritingScreen, inquiry: renderInquiryScreen, lessons: () => lazyScreen(() => import('./lessons.js'), m => m.renderLessons({ ...env, stationState }))(), mindmap: renderMindmapScreen, ...TEACHER_SCREENS }[ui.screen] || renderWelcome)();
    remountOfflineStatus();
    if (document.querySelector('[role="dialog"]')) return;
    const heading = () => app.querySelector('.stage-head h2') || app.querySelector('h1, h2, h3') || app;
    let target = focusId ? document.getElementById(focusId) : null;
    if (!target && focusHeading) target = heading();
    if (!target && previousFocus) {
        target = previousFocus.id ? document.getElementById(previousFocus.id) :
            [...app.querySelectorAll('button, input, select, textarea, a[href], [tabindex]')].find(el =>
                el.tagName === previousFocus.tag && el.getAttribute('aria-label') === previousFocus.label && el.textContent === previousFocus.text);
        target ||= heading();
    }
    if (target) {
        if (!target.matches('button, input, select, textarea, a[href], [tabindex]')) target.tabIndex = -1;
        target.focus({ preventScroll: true });
    }
}

// 더 탐험하기 활동이 쓰는 공통 도구
const env = {
    mount, topbar: (...a) => topbar(...a), go: next => go(next), profile, persist, toast,
    profileKey: () => data.current,
    stationDone: id => openAll || !!profile().quests[id]?.done,
    canInquire: activity => openAll || !!profile()?.quests[activity.questId]?.done,
    onDispose: cleanup => { screenCleanup = cleanup; },
    onBeforeNavigate: guard => { screenBeforeNavigate = guard; },
    unitTitle: u => units[u].title,
    author: () => { const p = profile(); return p.name ? `${p.number}번 ${p.name}` : `${p.number}번`; },
};

// ---------- 퀘스트 상태 ----------
function stationState(station, index) {
    if (!station.quest) return 'soon';
    const rec = profile().quests[station.id];
    if (rec?.done) return 'done';
    if (openAll || index === 0) return 'open';
    const prev = stations[index - 1];
    return profile().quests[prev.id]?.done ? 'open' : 'locked';
}

// 단원의 정거장을 모두 마쳤는지 (선생님용 ?open=all 이면 늘 열림)
function unitDone(unitIndex) {
    return openAll || units[unitIndex].stations.every(s => profile().quests[s.id]?.done);
}
function allDone() {
    return openAll || stations.every(s => profile().quests[s.id]?.done);
}

// ---------- 시작 화면 ----------
function renderWelcome() {
    const saved = Object.entries(data.profiles).sort(([, a], [, b]) => a.number - b.number || a.name.localeCompare(b.name, 'ko'));
    if (ui.tab === 'help') {
        mount(landingHeader(() => go({ screen: 'welcome' }), true),
            h('main', { id: 'landing-content', class: 'landing-help-content', tabindex: '-1' },
                h('h1', {}, '역사 탐험 사용법'), ...helpPanel()));
        return;
    }
    // 첫 화면 정거장 지도: 마지막에 탐험한 학생의 진도를 보여 줌(없으면 첫 정거장부터)
    const p = profile();
    // 선생님용 ?open=all 처럼 여러 곳이 열려 있어도 '다음 정거장' 표시는 맨 앞 한 곳만
    const states = stations.map((station, i) => (p ? stationState(station, i) : i === 0 ? 'open' : 'locked'))
        .map((state, i, all) => (state === 'open' && all.indexOf('open') !== i ? 'ready' : state));
    const next = stations.find((station, i) => states[i] === 'open');
    mount(...renderLanding({
        resume: p ? {
            avatar: p.avatar, name: whoName(p), number: p.name ? `${p.number}번` : '',
            done: states.filter(state => state === 'done').length,
            next: next ? next.name : null,
            go: () => (isLocked(p) ? enterExplorer(data.current) : go({ screen: 'map' })),
        } : null,
        // 공용 태블릿: 마지막 학생이 아니면 자기 이름을 눌러 들어감
        explorers: saved.length > 0 && !(p && saved.length === 1) ? explorerCard(saved.filter(([key]) => key !== data.current), !!p) : null,
        states,
        register: () => go({ screen: 'register' }),
        code: () => go({ screen: 'code' }),
        help: () => go({ screen: 'welcome', tab: 'help' }),
        qr: showQr, install: isStandalone() ? null : installApp, steps: GUIDE_STEPS,
    }));
}

// 탐험가로 들어가기: 그림 비밀번호가 있으면 먼저 확인
let unlockedKey = null; // 이번에 연 창에서 그림 비밀번호를 이미 확인한 탐험가(홈 화면을 오갈 때마다 묻지 않게)
async function enterExplorer(key) {
    const p = data.profiles[key];
    if (!p) return;
    if (isLocked(p) && unlockedKey !== key && !await askPicturePassword(p, whoName(p))) return;
    unlockedKey = key;
    data.current = key;
    if (await persist()) go({ screen: 'map' });
}

// 이 기기의 탐험가 목록. 공용 태블릿처럼 여러 명이면 이름·번호로 찾는 칸을 보여 줌
function explorerCard(saved, others = false) {
    const list = h('div', { class: 'explorer-list' }, ...saved.map(([key, p]) => h('button', {
        type: 'button', 'data-find': `${p.name} ${p.number}번`,
        onclick: () => enterExplorer(key),
    }, h('span', { class: 'av' }, p.avatar), whoName(p), p.name ? h('span', { class: 'small muted' }, `${p.number}번`) : null, isLocked(p) ? h('span', { class: 'lock-mark', 'aria-label': '그림 비밀번호 있음' }, '🔒') : null)));
    let search = null;
    if (saved.length > 8) {
        const empty = h('p', { class: 'small muted hidden', style: 'margin-top:8px' }, '찾는 탐험가가 없어요. 처음이라면 🙋 새 탐험가로 시작하기를 눌러요.');
        search = h('div', {}, h('input', {
            class: 'name-input', type: 'search', placeholder: '🔎 내 이름이나 번호로 찾기', 'aria-label': '탐험가 찾기', autocomplete: 'off',
            oninput: e => {
                const q = e.target.value.replace(/\s+/g, '');
                let shown = 0;
                [...list.children].forEach(btn => {
                    const hit = !q || btn.dataset.find.replace(/\s+/g, '').includes(q);
                    btn.classList.toggle('hidden', !hit);
                    if (hit) shown++;
                });
                empty.classList.toggle('hidden', shown > 0);
            },
        }), empty);
    }
    return h('div', { class: 'landing-explorers' },
        h('h2', {}, others ? '내가 아니라면 내 이름을 골라요' : '이 기기의 탐험가'),
        search,
        list);
}

// 정거장 하나의 다섯 단계 (사용법 화면과 "탐험 방법" 창에서 함께 씀)
const GUIDE_STEPS = [
    ['🔍', '유물 탐정', '가려진 유물을 단서로 추리해요.'],
    ['📖', '이야기 카드', '짧은 글을 읽고 확인 문제를 풀어요.'],
    ['🎲', '생활 체험', '그 시대 아이가 되어 선택해요.'],
    ['🏆', '개념 도전', '4문제 이상 맞히면 도장!'],
    ['📝', '한 줄 정리', '배운 것을 내 말로 정리해요.'],
];

// ---------- 사용법 화면 ----------
function helpPanel() {
    const section = (title, ...body) => h('div', { class: 'card help-card' }, h('h2', {}, title), ...body);
    const list = items => h('ol', { class: 'help-list' }, ...items.map(t => h('li', {}, rich(t))));
    return [
        section('🙋 처음 시작할 때',
            list(['첫 화면에서 **🙋 새 탐험가로 시작하기**를 눌러요.',
                '**내 이름**을 쓰고, 우리 반 **번호**와 **캐릭터**를 골라요.',
                '**🚀 탐험 시작!** 을 누르면 탐험 지도가 나와요.'])),
        section('🗺️ 탐험 지도',
            h('p', {}, rich('구석기 시대부터 6·25 전쟁까지 **정거장 10개**가 있어요. 정거장을 끝내고 **도장**을 받으면 다음 정거장이 열려요. 하던 곳은 **▶ 이어서**로 다시 시작해요.'))),
        section('🧭 정거장 하나는 다섯 단계',
            ...GUIDE_STEPS.map(([e, t, d]) => h('div', { class: 'note-line' }, h('b', {}, `${e} ${t}`), ` — ${d}`))),
        section('💡 막힐 때는',
            list(['**🔎 단서 더 보기** — 유물 그림이 더 드러나요.',
                '**🙋 힌트** — 도움말이 나오고 틀린 보기 하나가 지워져요.',
                '**🔊 읽어 주기** — 글을 소리 내어 읽어 줘요.',
                '**🧺 낱말 상자** — 한 줄 정리가 어려우면 낱말을 골라 넣어요.'])),
        section('💾 수업이 끝나면',
            list(['정거장을 마치면 나오는 **💾 이어하기 코드**를 **공책에 적어** 둬요.',
                '다른 기기나 다음 시간에는 **이어하기 코드로 계속하기**에 코드와 이름을 넣으면 이어서 할 수 있어요.',
                '**📒 나의 역사 노트**에는 모은 유물과 내가 쓴 한 줄 정리가 쌓여요. 인쇄도 할 수 있어요.'])),
        section('🎒 더 탐험하기',
            list(['**📰 역사 신문 · 편지** — 단원을 마치면 열려요. 신문 기사나 역사 인물에게 보내는 편지를 문장 틀로 써서 노트에 모으고 인쇄할 수 있어요.',
                '**🔁 복습 상자** — 개념 도전에서 헷갈린 개념은 다음 날 지도 위쪽에 나와요. 하루 지나 다시 풀면 오래 기억해요.',
                '**🗺️ 문화유산 지도** — 배운 유적이 있는 곳이 지도에 나타나요. 점을 눌러 다시 살펴보고, **🎯 지도에서 찾기** 문제도 풀어요.',
                '**🧑‍🤝‍🧑 인물 도감** — 정거장을 마치면 그 시대 인물이 "나는 누구일까요?" 단서를 들려줘요. 맞히면 인물 카드를 모아요.',
                '**⏳ 연표 잇기** — 단원의 정거장을 모두 마치면 열려요. 사건 카드를 일어난 순서대로 눌러 연표를 만들어요. 10개 정거장을 다 마치면 **큰 연표**도 열려요.'])),
        section('🔘 버튼 알아보기',
            list(['**🏠** — 시작 화면으로 가요.',
                '**🗺️ 지도** — 탐험 지도로 돌아가요.',
                '**오른쪽 위 내 이름** — 이름 바꾸기, 이어하기 코드, 다른 탐험가로 바꾸기',
                '**📲 앱 설치** — 홈 화면에 아이콘을 만들어 바로 열어요. 인터넷이 끊겨도 탐험할 수 있어요.'])),
        h('details', { class: 'card help-card teacher' },
            h('summary', {}, '👩‍🏫 선생님께'),
            h('button', { class: 'btn btn-primary btn-block', type: 'button', style: 'margin:4px 0 8px', onclick: () => go({ screen: 'teacher' }) }, '👩‍🏫 선생님 화면 열기 (평가지·진도표·교실 화면·지역 유적)'),
            h('button', { class: 'btn btn-block', type: 'button', style: 'margin:0 0 12px', onclick: showQr }, '📺 교실 화면에 QR 코드 띄우기'),
            // 선생님용 인쇄 자료
            h('div', { class: 'row', style: 'margin:0 0 12px' },
                h('button', { class: 'btn btn-small', type: 'button', onclick: () => go({ screen: 'worksheet' }) }, '🖨️ 단원 평가지 만들기'),
                h('button', { class: 'btn btn-small', type: 'button', onclick: () => go({ screen: 'roster' }) }, '📋 반 진도표 · 헷갈린 개념')),
            list(['앱 주소를 QR 코드로 보여 주기만 하면 돼요. 회원 가입·로그인이 없고, 진행·채점·피드백은 앱이 해요.',
                '정거장 하나는 **25~35분**쯤 걸려요(10개 정거장, 지도에 정거장마다 예상 시간이 보여요). 한 시간에 다 못 해도 다음 시간에 **하던 곳부터 이어서** 할 수 있어요. 빨리 끝낸 학생은 **🎒 더 탐험하기**와 단원 마무리 활동을 하면 돼요.',
                '기록은 **그 기기에만** 저장되고 어디로도 보내지 않아요. 학생의 **📒 나의 역사 노트** 맨 위에 진도 요약이 있어 확인하거나 인쇄·PDF로 받을 수 있어요.',
                '여러 반이 태블릿을 함께 써도 **이름과 번호**로 구분되어 기록이 섞이지 않아요. 학생은 시작 화면에서 자기 이름을 눌러 들어가요.',
                '아이패드·아이폰은 7일 넘게 안 열면 기록이 지워질 수 있어요. **📲 앱 설치**를 해 두고, 수업 끝에 **💾 이어하기 코드**를 공책에 적게 해 주세요.',
                '5학년 2학기 역사(선사 시대~6·25 전쟁)를 **아이스크림 『사회 5-2』** 차례와 용어에 맞췄어요. 다른 교과서를 쓰시면 용어·연도를 한 번 대조해 주세요. 선생님 화면의 **콘텐츠 검수표**에 살펴볼 내용을 모아 두었어요.',
                '인터넷으로 한 번 열어 두면 그다음부터는 인터넷 없이 탐험할 수 있어요. 준비하지 못하면 화면 위쪽에 안내가 나오니, 인터넷에 연결한 채로 **다시 준비하기**를 눌러 주세요. **iOS 14 이상**이나 최신 **크롬·웨일·삼성 인터넷·엣지**에서 열려요.',
                '**개념 도전**을 세 번 넘게 통과하지 못한 학생은 **연습 통과**로 다음 단계에 갈 수 있어요. 역사 노트에 "연습 통과"로 표시되고, 헷갈린 개념은 복습 상자에서 다시 풀어요.',
                '**배경음악**은 처음에 꺼져 있어요. 학생이 화면 위쪽 🔇 버튼을 누르면 켜지고, 그 기기에서는 다음에도 켜진 채로 기억해요. 6·25 전쟁처럼 무거운 내용에서는 저절로 멈춰요.',
                '결석한 학생 등을 위해 모든 정거장을 한꺼번에 열려면 주소 끝에 **?open=all** 을 붙여요.',
                '**"사이트에 연결할 수 없음"** 이 뜨면: 한 번 더 새로고침(앱은 껐다 켜기)해 보세요. 학교 인터넷에서만 안 되고 휴대폰 데이터로는 열린다면, 학교 인터넷이 **gmlduqzhd123-lab.github.io** 를 막고 있는 거예요. 정보 담당 선생님께 허용을 요청해 주세요.'])),
        h('button', { class: 'btn btn-primary btn-block', type: 'button', style: 'margin-top:16px', onclick: () => go({ screen: 'welcome', tab: 'start' }) }, '🚀 이제 시작하러 가기'),
    ];
}

function renderRegister() {
    let number = null;
    let avatar = avatars[0];
    const nameEl = nameInput();
    // '탐험 시작!'이 왜 안 눌리는지 바로 아래에 알려 줌
    const startNote = h('p', { class: 'disabled-reason', 'aria-live': 'polite' });
    const updateStart = () => {
        const name = cleanName(nameEl.value);
        startBtn.disabled = !number || !name;
        startNote.textContent = !name && !number ? '✍️ 이름을 쓰고 🔢 번호를 골라 주세요.'
            : !name ? '✍️ 1번에 이름을 써 주세요.' : !number ? '🔢 2번에서 번호를 골라 주세요.' : '';
    };
    nameEl.addEventListener('input', () => updateStart());
    nameEl.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.isComposing) nameEl.blur(); });
    const numGrid = h('div', { class: 'num-grid' });
    for (let n = 1; n <= MAX_NUMBER; n++) {
        numGrid.append(h('button', {
            type: 'button', 'aria-pressed': 'false',
            onclick: e => {
                number = n;
                [...numGrid.children].forEach(b => { b.classList.remove('on'); b.setAttribute('aria-pressed', 'false'); });
                e.currentTarget.classList.add('on');
                e.currentTarget.setAttribute('aria-pressed', 'true');
                updateStart();
            },
        }, n));
    }
    const avGrid = h('div', { class: 'avatar-grid' }, ...avatars.map((a, i) => h('button', {
        type: 'button', class: i === 0 ? 'on' : '', 'aria-label': `캐릭터 ${a}`, 'aria-pressed': String(i === 0),
        onclick: e => {
            avatar = a;
            [...avGrid.children].forEach(b => { b.classList.remove('on'); b.setAttribute('aria-pressed', 'false'); });
            e.currentTarget.classList.add('on');
            e.currentTarget.setAttribute('aria-pressed', 'true');
        },
    }, a)));
    const startBtn = h('button', { class: 'btn btn-primary btn-block', type: 'button', disabled: true }, '🚀 탐험 시작!');
    startBtn.addEventListener('click', async () => {
        const name = cleanName(nameEl.value);
        if (!number || !name) return;
        const key = findProfileKey(number, name);
        if (key === false) return;
        const existing = key && data.profiles[key];
        if (existing && existing.name && !confirm(`${number}번 ${existing.name} 탐험가가 이미 이 기기에 있어요.\n그 기록으로 이어서 할까요? (취소를 누르면 이름이나 번호를 다시 고를 수 있어요)`)) return;
        if (existing) { existing.name = name; data.current = key; }
        else { data.current = newProfileKey(number, name); data.profiles[data.current] = newProfile(number, avatar, name); }
        if (!await persist()) return;
        go({ screen: 'map' });
        if (!existing) showGuide();
    });
    mount(
        topbar('🙋 새 탐험가', () => go({ screen: 'welcome' })),
        h('div', { class: 'card' }, h('h2', { style: 'margin-bottom:10px' }, '1. 내 이름을 써요'), nameEl,
            h('p', { class: 'muted small', style: 'margin-top:6px' }, '이름은 이 기기에만 저장되고 다른 곳으로 보내지 않아요.')),
        h('div', { class: 'card' }, h('h2', { style: 'margin-bottom:6px' }, '2. 내 번호를 골라요'),
            h('p', { class: 'muted small' }, '우리 반 번호예요. 이어하기 코드에 쓰여요.'), numGrid),
        h('div', { class: 'card' }, h('h2', { style: 'margin-bottom:12px' }, '3. 탐험가 캐릭터를 골라요'), avGrid),
        h('div', { class: 'register-start' }, startBtn, startNote),
    );
    updateStart();
}

function renderCodeEntry() {
    const input = h('input', { class: 'code-input', type: 'text', placeholder: 'XXXXX-XXXXX', maxlength: '14', autocomplete: 'off', 'aria-label': '이어하기 코드' });
    const nameEl = nameInput();
    const msg = h('div');
    const fileMsg = h('div', { 'aria-live': 'polite' });
    const fileInput = h('input', { type: 'file', accept: '.json,application/json', class: 'file-input', 'aria-label': '백업 파일 고르기' });
    fileInput.addEventListener('change', () => restoreBackup(fileInput.files?.[0], fileMsg));
    const submit = async () => {
        const result = decodeProgress(input.value, questOrder, avatars);
        // 글자를 잘못 옮겨 적어 우연히 맞는 코드가 되어도 없는 번호(41번 이상)면 받지 않음
        if (!result || result.number > MAX_NUMBER) {
            msg.replaceChildren(h('div', { class: 'feedback bad' }, '코드가 맞지 않아요. 글자를 다시 확인해 주세요.'));
            return;
        }
        const name = cleanName(nameEl.value);
        // 번호만으로는 다른 반 학생을 구별할 수 없으므로, 이 기기에 한 명만 있어도 이름을 꼭 받음
        if (!name) {
            msg.replaceChildren(h('div', { class: 'feedback bad' }, '내 이름도 써 주세요.'));
            nameEl.focus();
            return;
        }
        let key = findProfileKey(result.number, name);
        if (key === false) return;
        const existing = key && data.profiles[key];
        if (!key) key = newProfileKey(result.number, name);
        const merged = existing || newProfile(result.number, result.avatar);
        merged.avatar = result.avatar;
        if (name) merged.name = name;
        // 코드에 담긴 진도가 더 앞서 있을 때만 덮어씀
        Object.entries(result.quests).forEach(([id, q]) => {
            const cur = merged.quests[id];
            if (!cur || (!cur.done && (q.done || q.stage > cur.stage))) {
                merged.quests[id] = { ...q, notes: cur?.notes || [], mastery: q.mastery ? { ...cur?.mastery, ...q.mastery } : cur?.mastery || null };
            } else if (q.mastery?.passed && !cur.mastery?.passed && cur.stage >= 4) {
                cur.mastery = { ...cur.mastery, passed: true };
            }
        });
        data.profiles[key] = merged;
        data.current = key;
        if (!await persist()) return;
        toast(`${result.avatar} ${whoName(merged)} 탐험가, 다시 만나서 반가워요!`);
        go({ screen: 'map' });
    };
    input.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.isComposing) submit(); });
    mount(
        topbar('💾 이어하기', () => go({ screen: 'welcome' })),
        h('div', { class: 'card stack' },
            h('p', {}, '다른 기기에서 받은 ', h('b', {}, '이어하기 코드'), '를 입력하세요.'),
            input,
            h('p', { class: 'small', style: 'margin-top:6px' }, '내 이름 ', h('span', { class: 'muted' }, '(코드에는 이름이 담기지 않아서 다시 써요)')),
            nameEl,
            h('button', { class: 'btn btn-primary btn-block', type: 'button', onclick: submit }, '계속하기'),
            msg),
        h('div', { class: 'card stack' },
            h('h2', {}, '📁 백업 파일로 불러오기'),
            h('p', { class: 'small muted' }, '"내 기록 파일로 저장"으로 받은 파일을 열면 쓴 글과 탐구 기록까지 그대로 옮겨져요.'),
            fileInput,
            fileMsg),
    );
    input.focus();
}

// 교실 TV·전자칠판에 띄울 큰 QR 코드
function showQr() {
    const url = 'https://gmlduqzhd123-lab.github.io/History/';
    const close = modal(
        h('div', { class: 'center' },
            h('h2', {}, '📱 카메라로 찍어서 들어와요'),
            h('img', { class: 'qr-big', src: 'icons/qr.svg', alt: `역사 탐험 퀘스트 주소 QR 코드 (${url})` }),
            h('p', { class: 'qr-url' }, url.replace('https://', '')),
            h('p', { class: 'small muted' }, '들어온 뒤 🙋 새 탐험가로 시작하기 → 이름·번호·캐릭터를 골라요.')),
        h('button', { class: 'btn btn-primary btn-block', type: 'button', style: 'margin-top:12px', onclick: () => close() }, '닫기'),
    );
}

// ---------- 공통 상단 막대 ----------
// 탐험가가 있는 화면(지도·퀘스트·노트)에는 🏠 버튼으로 시작 화면에 갈 수 있음
// narrow: 휴대폰처럼 좁으면 제목을 숨김(화면 안에 같은 제목이 있는 지도·퀘스트·노트). 잘린 '🐻…' 대신 단추를 넉넉하게
function topbar(title, onBack, backLabel = '← 뒤로', { narrow = false } = {}) {
    const p = profile();
    return h('div', { class: narrow ? 'topbar topbar-narrow' : 'topbar' },
        p ? h('button', { class: 'btn btn-small home-btn', type: 'button', onclick: () => go({ screen: 'welcome' }), 'aria-label': '홈으로', title: '홈으로' }, '🏠') : null,
        onBack ? h('button', { class: 'btn btn-small', type: 'button', onclick: onBack }, backLabel) : null,
        h('div', { class: 'title' }, title),
        bgmButton(),
        p ? h('button', { class: 'chip', type: 'button', onclick: showMenu, 'aria-label': '탐험가 메뉴' }, p.avatar, h('span', { class: 'chip-name' }, whoName(p))) : null,
    );
}

function showMenu() {
    const p = profile();
    const close = modal(
        h('h2', { style: 'margin-bottom:12px' }, `${p.avatar} ${p.name ? `${p.name} (${p.number}번)` : `${p.number}번`} 탐험가`),
        h('div', { class: 'stack' },
            h('button', { class: 'btn btn-block', type: 'button', onclick: () => { close(); showRename(); } }, '✏️ 이름 바꾸기'),
            h('button', { class: 'btn btn-block', type: 'button', onclick: () => { close(); showCode(); } }, '💾 이어하기 코드 보기'),
            h('button', { class: 'btn btn-block', type: 'button', onclick: () => { close(); saveBackup(); } }, '📁 내 기록 파일로 저장(백업)'),
            h('button', { class: 'btn btn-block', type: 'button', onclick: () => { close(); editPicturePassword(); } }, isLocked(p) ? '🔒 그림 비밀번호 바꾸기·없애기' : '🔒 그림 비밀번호 정하기(공용 기기)'),
            h('button', { class: 'btn btn-block', type: 'button', onclick: () => { close(); go({ screen: 'notes' }); } }, '📒 나의 역사 노트'),
            h('button', { class: 'btn btn-block', type: 'button', onclick: () => { close(); showGuide(); } }, '❓ 탐험 방법'),
            h('button', { class: 'btn btn-block', type: 'button', onclick: () => { close(); toggleTheme(); } }, readTheme() === 'dark' ? '☀️ 밝은 화면으로' : '🌙 어두운 화면으로'),
            isStandalone() ? null : h('button', { class: 'btn btn-block', type: 'button', onclick: () => { close(); installApp(); } }, '📲 앱 설치'),
            h('button', { class: 'btn btn-block', type: 'button', onclick: () => {
                close();
                const next = { screen: 'welcome' };
                navigateAfterGuard(next, async () => { data.current = null; if (await persist()) go(next, true); });
            } }, '🔄 다른 탐험가로 바꾸기'),
            h('button', { class: 'btn btn-block danger-link', type: 'button', onclick: () => { close(); deleteProfile(); } }, '🗑️ 이 기기에서 내 기록 지우기'),
            h('button', { class: 'btn btn-block', type: 'button', onclick: () => close() }, '닫기')),
    );
}

// 새 학년이 되어 공용 태블릿을 정리할 때 등. 실수로 지우지 않게 두 번 확인
async function deleteProfile() {
    const p = profile();
    const who = `${p.number}번 ${p.name || ''}`.trim();
    if (!confirm(`${who} 탐험가의 기록을 이 기기에서 지울까요?\n도장, 한 줄 정리, 인물 카드 등이 모두 사라지고 되돌릴 수 없어요.`)) return;
    if (!confirm(`정말 지울까요? 이어하기 코드를 적어 두었다면 진도는 코드로 되살릴 수 있어요.\n(코드: ${encodeProgress(p, questOrder, avatars)})`)) return;
    const key = data.current;
    const previousProfiles = data.profiles;
    delete data.profiles[key];
    data.current = null;
    if (!await persist(true, '⚠️ 기록을 지우지 못했어요. 기록은 그대로 남아 있어요. 다시 시도해 주세요.')) {
        // 저장소 오류 때만 되돌림. 다른 창에서 바뀐 최신 기록은 덮어쓰지 않음.
        if (data.profiles === previousProfiles) {
            data.profiles[key] = p;
            data.current = key;
        } else {
            // 기다리는 동안 다른 창이 저장했으면 최신 객체로 현재 학생과 화면을 다시 연결함.
            // 다른 창에서 지운 기록은 되살리지 않음.
            data.current = Object.prototype.hasOwnProperty.call(data.profiles, key) ? key : null;
            go({ screen: profile() ? 'map' : 'welcome' }, true);
        }
        return;
    }
    discardWritingDrafts(key, p);
    discardInquiryDrafts(key, p);
    toast('🗑️ 기록을 지웠어요.');
    go({ screen: 'welcome' }, true);
}

function showRename() {
    const key = data.current;
    const p = profile();
    const nameEl = nameInput(p.name);
    const feedback = h('p', { class: 'muted small', role: 'status', 'aria-live': 'polite', style: 'margin-top:8px' });
    const save = async () => {
        if (profile() !== p) return;
        const name = cleanName(nameEl.value);
        if (!name) return nameEl.focus();
        if (Object.entries(data.profiles).some(([key, other]) => key !== data.current && other.number === p.number && other.name === name)) {
            toast('이 번호에 같은 이름의 탐험가가 있어요. 구별할 수 있는 이름을 써 주세요.');
            return nameEl.focus();
        }
        const previousName = p.name;
        p.name = name;
        feedback.textContent = '';
        if (!await persist(true, '⚠️ 이름을 저장하지 못했어요. 이전 이름은 그대로 남아 있어요. 다시 시도해 주세요.')) {
            // 저장 실패 때만 되돌림. 다른 창의 최신 기록은 덮어쓰지 않음.
            if (data.profiles[key] === p) {
                p.name = previousName;
                feedback.textContent = '이름을 저장하지 못했어요. 이전 이름은 그대로 남아 있어요. 다시 시도해 주세요.';
                nameEl.focus();
            }
            return;
        }
        close();
        render();
    };
    nameEl.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.isComposing) save(); });
    const close = modal(
        h('h2', { style: 'margin-bottom:12px' }, '✏️ 이름 바꾸기'),
        nameEl,
        feedback,
        h('button', { class: 'btn btn-primary btn-block', type: 'button', style: 'margin-top:12px', onclick: save }, '저장하기'),
        h('button', { class: 'btn btn-block', type: 'button', style: 'margin-top:8px', onclick: () => close() }, '닫기'),
    );
    nameEl.focus();
}

async function editPicturePassword() {
    const p = profile();
    if (!p) return;
    if (isLocked(p)) {
        if (!await askPicturePassword(p, whoName(p))) return;
        if (confirm('그림 비밀번호를 없앨까요?\n[확인] 없애기 · [취소] 새 그림으로 바꾸기')) {
            delete p.lock;
            if (await persist()) toast('🔓 그림 비밀번호를 없앴어요.');
            return;
        }
    }
    const code = await choosePicturePassword();
    if (!code || profile() !== p) return;
    p.lock = code;
    if (await persist()) toast('🔒 그림 비밀번호를 정했어요. 다음부터 내 이름을 누르면 그림을 물어봐요.');
}

async function saveBackup() {
    const p = profile();
    if (!p) return;
    try {
        const { downloadBackup } = await import('./backup.js'); // 쓸 때만 불러옴
        downloadBackup(p);
        toast('📁 기록 파일을 내려받았어요. 다른 기기의 "이어하기 → 백업 파일로 불러오기"에서 열 수 있어요.');
    } catch {
        toast('⚠️ 이 기기에서는 파일로 저장하지 못했어요. 노트를 PDF로 저장해 주세요.');
    }
}

// 백업 파일 불러오기: 같은 번호·이름 기록이 있으면 물어보고 바꾸고, 없으면 새 탐험가로 넣음
async function restoreBackup(file, msg) {
    let result;
    try { result = await (await import('./backup.js')).readFile(file); } // 쓸 때만 불러옴
    catch { result = { error: '파일을 읽지 못했어요. 인터넷 연결을 확인하고 다시 해 주세요.' }; }
    const { profile: restored, error } = result;
    if (error) return msg.replaceChildren(h('div', { class: 'feedback bad' }, error));
    let key = findProfileKey(restored.number, restored.name);
    if (key === false) return;
    if (key && !confirm(`이 기기에 있는 ${whoName(data.profiles[key])} 탐험가의 기록을 파일 내용으로 바꿀까요?\n(지금 기기에 있는 기록은 사라져요)`)) return;
    if (!key) key = newProfileKey(restored.number, restored.name);
    data.profiles[key] = restored;
    data.current = key;
    if (!await persist(true, '⚠️ 이 기기에 저장하지 못했어요. 저장 공간을 확인해 주세요.')) return;
    toast(`${restored.avatar} ${whoName(restored)} 탐험가의 기록을 불러왔어요!`);
    go({ screen: 'map' });
}

// 이어하기 코드에 담기는 것과 담기지 않는 것. 이 기기에만 남는 글이 있으면 눈에 띄게 알려 줌.
function codeScope(p, toNotes) {
    const ex = extrasOf(p);
    const localOnly = [
        Object.values(p.quests).some(q => q?.notes?.length) && '한 줄 정리',
        Object.keys(ex.writings).length && '역사 신문·편지',
        Object.keys(ex.inquiries).length && '자료 탐구·역사 일기',
        Object.values(p.quests).some(q => q?.challenge) && '도전 문제 기록',
        Object.keys(ex.people).length && '인물 카드',
    ].filter(Boolean);
    return h('div', { class: 'code-scope' },
        h('p', { class: 'small' }, h('b', {}, '✅ 코드에 담겨요: '), '번호, 캐릭터, 정거장 진도(도장)'),
        h('p', { class: 'small' }, h('b', {}, '⚠️ 이 기기에만 남아요: '), '이름', localOnly.length ? `, ${localOnly.join(', ')}` : '', ' — 기기를 바꾸면 옮겨지지 않아요.'),
        localOnly.length ? h('div', { class: 'row' },
            h('button', { class: 'btn btn-small', type: 'button', onclick: saveBackup }, '📁 기록 파일로 저장(다른 기기로 옮기기)'),
            h('button', { class: 'btn btn-small', type: 'button', onclick: toNotes }, '📒 나의 노트를 PDF로 저장하러 가기')) : null);
}

function showCode() {
    const code = encodeProgress(profile(), questOrder, avatars);
    const close = modal(
        h('h2', {}, '💾 이어하기 코드'),
        h('p', { class: 'muted small', style: 'margin-top:6px' }, '다른 기기나 다음 시간에 이 코드를 입력하면 지금까지의 진도를 이어서 할 수 있어요. 공책에 적어 두세요!'),
        h('div', { class: 'code-box' }, code),
        codeScope(profile(), () => { close(); go({ screen: 'notes' }); toast('🖨️ 맨 위의 "인쇄하기 / PDF로 저장"을 누르면 쓴 글까지 파일로 남길 수 있어요.'); }),
        h('button', { class: 'btn btn-primary btn-block', type: 'button', onclick: () => close() }, '다 적었어요'),
    );
}

function showGuide() {
    const steps = GUIDE_STEPS;
    const close = modal(
        h('h2', {}, '🧭 이렇게 탐험해요'),
        h('p', { class: 'muted small', style: 'margin:6px 0 10px' }, '정거장 하나는 다섯 단계로 되어 있어요. 내 속도에 맞춰 차근차근!'),
        ...steps.map(([e, t, d]) => h('div', { class: 'note-line' }, h('b', {}, `${e} ${t}`), ` — ${d}`)),
        h('div', { class: 'feedback info' },
            h('div', {}, '🙋 막히면 ', h('b', {}, '단서·힌트 버튼'), '을 눌러요.'),
            h('div', {}, '🔊 글이 길면 ', h('b', {}, '읽어 주기'), '를 눌러요.'),
            h('div', {}, '💾 수업이 끝나면 ', h('b', {}, '이어하기 코드'), '를 적어 둬요.')),
        h('button', { class: 'btn btn-primary btn-block', type: 'button', style: 'margin-top:14px', onclick: () => close() }, '알겠어요!'),
    );
}

// ---------- 탐험 지도 ----------
function renderMap() {
    const p = profile();
    const doneCount = stations.filter(s => p.quests[s.id]?.done).length;
    const states = stations.map((station, i) => stationState(station, i));
    const next = stations[states.indexOf('open')] || null;
    const nextRec = next && p.quests[next.id];
    mount(
        topbar('🧭 역사 탐험 퀘스트', null, undefined, { narrow: true }),
        // 첫 카드는 "지금 할 일" 하나만 크게. 노트·코드는 작게, 탐험 방법·앱 설치는 탐험가 메뉴에
        h('div', { class: 'card card-accent map-hello' },
            h('h2', {}, `안녕, ${whoName(p)} 탐험가! ${p.avatar}`),
            h('p', { style: 'margin:6px 0 12px' }, doneCount ? `지금까지 도장 ${doneCount}개를 모았어요. 다음 정거장으로 떠나 볼까요?` : '첫 번째 정거장부터 시간 여행을 떠나 볼까요?'),
            next ? h('button', {
                class: 'btn btn-primary btn-block map-next', type: 'button',
                onclick: () => go({ screen: 'quest', questId: next.id, replay: false }),
            }, `${nextRec?.stage ? '▶ 이어서 하기' : '▶ 출발하기'} · ${next.name}`) : null,
            h('div', { class: 'row map-hello-links' },
                h('button', { class: 'btn btn-small', type: 'button', onclick: () => go({ screen: 'notes' }) }, '📒 나의 역사 노트'),
                h('button', { class: 'btn btn-small', type: 'button', onclick: showCode }, '💾 이어하기 코드'),
                h('button', { class: 'btn btn-small', type: 'button', onclick: () => go({ screen: 'lessons' }) }, '📚 교과서 차시로 찾기'))),
        reviewCard(),
        ...units.map((unit, u) => {
            const unitStations = unit.stations.map(station => stationButton(station));
            // 아직 한 곳도 열리지 않은 단원은 한 줄로 접어 둠(펼쳐 보기 가능). 선생님용 ?open=all 은 모두 펼침
            const later = !openAll && unit.stations.every(station => states[stations.indexOf(station)] === 'locked');
            const extras = unitExtras(u);
            const path = h('div', { class: 'path' }, ...unitStations);
            return h('section', { class: later ? 'unit unit-later' : 'unit' },
                h('h2', { class: 'unit-title' }, `${later ? '🔒' : '📚'} ${unit.title}`),
                later ? h('details', { class: 'unit-later-box' },
                    h('summary', {}, `정거장 ${unit.stations.length}곳 · 앞 단원 뒤에 열려요`),
                    path, extras.locked.length ? h('div', { class: 'unit-extras' }, ...extras.locked) : null) : path,
                (later ? extras.open : [...extras.open, ...extras.locked]).length
                    ? h('div', { class: 'unit-extras' }, ...(later ? extras.open : extras.all)) : null);
        }),
        moreCard(),
    );
}

// 마무리 활동은 단원 완료 후, 자료 탐구는 관련 정거장 완료 후 열림
function unitExtras(u) {
    const tl = timelines.find(t => t.unit === u);
    const wr = writingFor(tl.key); // 단원 열쇠 (u1, u2, u3) 가 연표와 같음
    const investigations = inquiries.filter(activity => activity.unit === u);
    const all = [
        extraButton('⏳', '연표 잇기', unitDone(u), !!extrasOf(profile()).timeline[tl.key]?.done,
            () => go({ screen: 'timeline', key: tl.key }), '이 단원의 정거장을 모두 마치면 열려요.'),
        wr ? extraButton('📰', '역사 신문 · 편지', unitDone(u), !!extrasOf(profile()).writings[wr.key],
            () => go({ screen: 'writing', key: wr.key }), '이 단원의 정거장을 모두 마치면 열려요.') : null,
        mindmapFor(u) ? extraButton('🕸️', '생각 그물', unitDone(u), !!extrasOf(profile()).mindmaps[u],
            () => go({ screen: 'mindmap', unit: u }), '이 단원의 정거장을 모두 마치면 열려요.') : null,
        investigations.length ? extraButton('🔎', '자료 탐구 · 역사 일기', true,
            investigations.every(activity => !!extrasOf(profile()).inquiries[activity.id]),
            () => go({ screen: 'inquiry', unit: u }), '관련 정거장을 마친 뒤 자료를 읽고 내 생각을 기록해요.') : null,
    ].filter(Boolean);
    return { all, open: all.filter(b => !b.classList.contains('locked')), locked: all.filter(b => b.classList.contains('locked')) };
}

function renderInquiryScreen() {
    if (!Number.isInteger(ui.unit) || !inquiries.some(activity => activity.unit === ui.unit)) return go({ screen: 'map' });
    renderInquiry({ ...env, persist: () => persist(true) }, ui.unit, ui.id);
}

function renderMindmapScreen() {
    if (!Number.isInteger(ui.unit) || !mindmapFor(ui.unit) || !unitDone(ui.unit)) return go({ screen: 'map' });
    renderMindmap(env, ui.unit);
}

function renderWritingScreen() {
    const set = writingFor(ui.key);
    if (!set || !unitDone(set.unit)) return go({ screen: 'map' });
    renderWriting(env, ui.key, ui.opt);
}

// 오늘 다시 풀 개념이 있으면 지도 위쪽에 복습 상자를 보여 줌
function reviewCard() {
    const due = dueItems(profile(), stations).length;
    if (!due) return null;
    return h('div', { class: 'card review-card' },
        h('h2', {}, '🔁 오늘의 복습 상자'),
        h('p', { style: 'margin:6px 0 12px' }, `지난번 개념 도전에서 헷갈린 개념 ${due}개가 기다려요. 먼저 ${Math.min(due, 3)}문제만 풀어 볼까요?`),
        h('button', { class: 'btn btn-primary', type: 'button', onclick: () => go({ screen: 'review' }) }, '복습 시작하기 ▶'));
}

// 지도 맨 아래 "더 탐험하기"
function moreCard() {
    const big = timelines.find(t => t.key === 'all');
    return h('section', { class: 'unit' },
        h('h2', { class: 'unit-title' }, '🎒 더 탐험하기'),
        h('div', { class: 'unit-extras' },
            reviewButton(),
            extraButton('🗺️', `문화유산 지도 (${visitedCount(profile())}/${placeCount()})`, openAll || stations.some(s => profile().quests[s.id]?.done),
                false, () => go({ screen: 'places' }), '정거장을 마치면 배운 유적이 지도에 나타나요.'),
            extraButton('🧑‍🤝‍🧑', `인물 도감 (${collectedCount(profile())}/${peopleCount()})`, openAll || stations.some(s => profile().quests[s.id]?.done),
                collectedCount(profile()) === peopleCount(), () => go({ screen: 'people' }), '정거장을 마치면 그 시대 인물을 만날 수 있어요.'),
            extraButton('⏳', '10개 정거장 큰 연표', allDone(), !!extrasOf(profile()).timeline[big.key]?.done,
                () => go({ screen: 'timeline', key: big.key }), '10개 정거장을 모두 마치면 열려요.')));
}

function reviewButton() {
    const due = dueItems(profile(), stations).length;
    const waiting = waitingCount(profile());
    return extraButton('🔁', due ? `복습 상자 (${due})` : '복습 상자', due > 0, false, () => go({ screen: 'review' }),
        waiting ? `오늘 헷갈린 개념 ${waiting}개는 내일 복습 상자에 들어가요.` : '개념 도전에서 헷갈린 개념은 다음 날 여기에서 다시 풀어요.');
}

function extraButton(emoji, label, open, done, onClick, lockedMsg) {
    const state = done ? 'done' : open ? 'open' : 'locked';
    return h('button', {
        class: `extra-btn ${state}`, type: 'button', 'aria-disabled': String(!open),
        onclick: () => (open ? onClick() : toast(`🔒 ${lockedMsg}`)),
    }, h('span', { class: 'emoji', 'aria-hidden': 'true' }, emoji), h('span', { class: 'lbl' }, label),
    h('span', { class: 'st' }, done ? '✅' : open ? '▶' : '🔒'));
}

function renderTimelineScreen() {
    const tl = timelines.find(t => t.key === ui.key);
    const open = tl && (tl.unit == null ? allDone() : unitDone(tl.unit));
    if (!open) return go({ screen: 'map' });
    const ranges = timelines.map(t => ({
        key: t.key, label: t.unit == null ? '큰 연표' : `단원 ${t.unit + 1}`,
        open: t.unit == null ? allDone() : unitDone(t.unit), done: !!extrasOf(profile()).timeline[t.key]?.done,
        lockedMsg: t.unit == null ? '10개 정거장을 모두 마치면 열려요.' : '이 단원의 정거장을 모두 마치면 열려요.',
    }));
    renderTimeline(env, tl, { calm: tl.unit === 2, ranges });
}

// 정거장 예상 시간(분): 이야기 카드 글자 수와 유물·장면 수로 어림해 5분 단위로
function estimateMinutes(quest) {
    const stage = type => quest.stages.find(s => s.type === type);
    const chars = (stage('reading')?.cards || []).reduce((n, c) => n + c.text.join('').length, 0);
    const minutes = chars / 250 + (stage('detective')?.artifacts.length || 0) * 2 + (stage('adventure')?.steps.length || 0) * 1.2 + 8;
    return Math.max(15, Math.round(minutes / 5) * 5);
}

function stationButton(station) {
    const index = stations.indexOf(station);
    const state = stationState(station, index);
    const rec = profile().quests[station.id];
    const total = station.quest?.stages.length || 5;
    const label = { done: '🏅 완료', open: rec?.stage ? '▶ 이어서' : '▶ 출발', locked: '🔒', soon: '준비 중' }[state];
    const btn = h('button', { class: `station ${state}`, type: 'button', 'aria-disabled': state === 'locked' || state === 'soon' ? 'true' : 'false' },
        STOPS[station.id] ? h('span', { class: 'station-medal', 'aria-hidden': 'true', html: art[STOPS[station.id][0]] })
            : h('span', { class: 'emoji', 'aria-hidden': 'true' }, station.emoji),
        h('span', { style: 'flex:1; min-width:0' },
            h('span', { class: 'name', style: 'display:block' }, station.name),
            h('span', { class: 'desc', style: 'display:block' }, station.desc),
            station.quest && state !== 'done' ? h('span', { class: 'station-time' }, `⏱ 약 ${estimateMinutes(station.quest)}분`) : null,
            state === 'open' && rec?.stage ? h('span', { class: 'bar', style: 'display:block' }, h('i', { style: `width:${(rec.stage / total) * 100}%` })) : null),
        h('span', { class: 'state' }, label));
    btn.addEventListener('click', () => {
        if (state === 'soon') return toast('🛠️ 이 정거장은 아직 준비 중이에요.');
        if (state === 'locked') return toast('🔒 앞 정거장에서 도장을 받으면 열려요!');
        go({ screen: 'quest', questId: station.id, replay: false });
    });
    return btn;
}

// ---------- 퀘스트 ----------
function renderQuest() {
    const station = stations.find(s => s.id === ui.questId);
    const quest = station?.quest;
    if (!quest) return go({ screen: 'map' });
    const rec = questRecord(profile(), quest.id);
    setCalm(quest.calm);
    if (!rec.done && rec.stage >= quest.stages.length) { rec.done = true; persist(); }
    const stageIndex = ui.replay ? ui.stageIndex ?? 0 : Math.min(rec.stage, quest.stages.length);

    const stepsBar = h('div', { class: 'steps', role: 'group', 'aria-label': '퀘스트 단계' }, ...quest.stages.map((s, i) => h('span', {
        class: `step ${i < stageIndex || (rec.done && !ui.replay) ? 'done' : i === stageIndex ? 'now' : ''}`,
    }, h('span', { 'aria-hidden': 'true' }, i < stageIndex ? '✔' : s.emoji), h('span', { class: 'step-name' }, s.title))));

    mount(topbar(`${quest.emoji} ${quest.title}`, () => go({ screen: 'map' }), '🗺️ 지도', { narrow: true }),
        h('p', { class: 'quest-name' }, `${quest.emoji} ${quest.title}`), stepsBar);

    if (rec.done && !ui.replay) return renderQuestComplete(quest, rec);

    const stage = quest.stages[stageIndex];
    const content = h('div');
    // 단계 중간(카드·유물·장면)에서 나갔다 오면 그 자리부터 이어서
    // 교과서 차시 바로가기(복습)는 ui.cardAt 의 이야기 카드부터 보여 줌
    const resumeAt = ui.replay && Number.isInteger(ui.cardAt) && stage.type === 'reading' ? ui.cardAt
        : !ui.replay && rec.pos?.stage === stageIndex && Number.isInteger(rec.pos.i) ? rec.pos.i : 0;
    mount(
        h('div', { class: 'stage-head' },
            h('span', { class: 'emoji', 'aria-hidden': 'true' }, stage.emoji),
            h('div', {}, h('h2', {}, stage.title), h('div', { class: 'stage-goal' }, stage.goal))),
        ui.replay ? h('div', { class: 'feedback info', style: 'margin:0 0 12px' }, '🔁 복습 중이에요. 도장과 기록은 그대로 남아 있어요.') : null,
        resumeAt > 0 ? h('div', { class: 'feedback info resume-note', style: 'margin:0 0 12px' }, '📌 지난번에 하던 곳부터 이어서 해요.') : null,
        content,
    );

    let completing = false;
    const ctx = {
        record: ui.replay ? { ...rec, notes: [...rec.notes] } : rec, // 복습 중에는 기록을 바꾸지 않음
        readingStage: quest.stages.find(s => s.type === 'reading'),
        resumeAt,
        savePos: i => {
            if (ui.replay || profile()?.quests[quest.id] !== rec) return;
            rec.pos = { stage: stageIndex, i };
            persist();
        },
        reviewUpdate: (wrong, right) => {
            if (profile()?.quests[quest.id] !== rec) return false;
            updateReview(profile(), quest.id, wrong, right);
            return persist();
        },
        save: () => {
            if (profile()?.quests[quest.id] !== rec) return false;
            return ui.replay ? true : persist();
        },
        done: async () => {
            if (completing || profile()?.quests[quest.id] !== rec) return;
            completing = true;
            if (ui.replay) {
                const next = stageIndex + 1;
                return go(next < quest.stages.length ? { ...ui, stageIndex: next } : { screen: 'quest', questId: quest.id, replay: false });
            }
            rec.stage = stageIndex + 1;
            delete rec.pos;
            if (rec.stage >= quest.stages.length) { rec.done = true; rec.doneAt = Date.now(); }
            if (!await persist()) return;
            go({ screen: 'quest', questId: quest.id, replay: false, justFinished: rec.done });
        },
    };
    renderers[stage.type](content, stage, ctx);
}

function renderQuestComplete(quest, rec) {
    const index = stations.findIndex(s => s.id === quest.id);
    const next = stations.slice(index + 1).find(s => s.quest);
    const found = questArtifacts(quest);
    const readyStations = stations.filter(s => s.quest);
    const allDone = readyStations.length === stations.length && readyStations.every(s => profile().quests[s.id]?.done);
    mount(
        allDone ? h('div', { class: 'card card-accent center' },
            h('h2', {}, '🎓 모든 정거장의 배움을 마쳤어요'),
            h('p', { style: 'margin:8px 0 12px' }, `선사 시대부터 6·25 전쟁까지, ${stations.length}개 정거장을 모두 지나왔어요. 나의 역사 노트에서 지금까지 배운 것을 돌아보세요.`),
            h('p', { class: 'small', style: 'margin:-4px 0 12px' }, '아직 시간이 있다면 ⏳ 큰 연표와 🎒 더 탐험하기(인물 도감, 문화유산 지도)에 도전해 보세요.'),
            h('div', { class: 'row', style: 'justify-content:center' },
                h('button', { class: 'btn btn-primary', type: 'button', onclick: () => go({ screen: 'notes' }) }, '📒 나의 역사 노트 보기'),
                h('button', { class: 'btn', type: 'button', onclick: () => go({ screen: 'timeline', key: 'all' }) }, '⏳ 큰 연표 잇기'))) : null,
        // 도장과 다음 할 일을 맨 위에: 무엇을 하면 되는지 바로 보이게
        h('div', { class: 'card center complete-head' },
            h('div', { class: 'stamp' }, h('span', { class: 'big' }, quest.emoji), tone('questStamp')),
            h('h2', {}, ui.justFinished ? tone('questDone') : tone('questDoneAgain')),
            h('p', { class: 'muted', style: 'margin-top:6px' }, `탐험 질문: ${quest.question}`),
            h('div', { class: 'stack', style: 'margin-top:14px' },
                next && stationState(next, stations.indexOf(next)) === 'open'
                    ? h('button', { class: 'btn btn-primary btn-block', type: 'button', onclick: () => go({ screen: 'quest', questId: next.id, replay: false }) }, `다음 정거장: ${next.emoji} ${next.name} ▶`)
                    : null,
                h('button', { class: 'btn btn-block', type: 'button', onclick: showCode }, '💾 이어하기 코드 보기 (공책에 적어 두기)'))),
        rec.notes?.length ? h('div', { class: 'card' },
            h('h3', {}, '📝 나의 한 줄 정리'),
            ...rec.notes.map(n => h('div', { class: 'note-line' }, n))) : null,
        // 시간이 남는 친구를 위한 활동은 한 묶음으로
        h('section', { class: 'more-to-do', 'aria-labelledby': 'more-to-do-title' },
            h('h2', { id: 'more-to-do-title', class: 'more-title' }, '🎒 시간이 남으면 더 해 보기'),
            storyCard(quest.id),
            challengeCard(quest.id, rec, () => (profile()?.quests[quest.id] === rec ? persist() : false)),
            h('details', { class: 'card dex-details', open: ui.justFinished ? true : null },
                h('summary', {}, h('h3', { style: 'display:inline' }, tone('dexTitle'))),
                h('div', { style: 'margin-top:10px' }, dexGrid(found, true)))),
        h('div', { class: 'stack', style: 'margin-top:16px' },
            h('button', { class: 'btn btn-block', type: 'button', onclick: () => go({ screen: 'quest', questId: quest.id, replay: true, stageIndex: 0 }) }, '🔁 처음부터 다시 복습하기'),
            h('button', { class: 'btn btn-block', type: 'button', onclick: () => go({ screen: 'map' }) }, '🗺️ 지도로 돌아가기')),
    );
}

function questArtifacts(quest) {
    return quest.stages.filter(s => s.type === 'detective').flatMap(s => s.artifacts);
}

function dexGrid(items, known) {
    return h('div', { class: 'dex' }, ...items.map(item => (known
        ? h('div', { class: 'dex-item' }, fillPicture(h('div', { class: 'art' }), item.art, item.name), h('div', { class: 'nm' }, item.name), h('div', { class: 'small muted' }, rich(item.fact)), creditLine(item.art))
        : h('div', { class: 'dex-item unknown' }, h('div', { class: 'art' }, '?'), h('div', { class: 'nm muted' }, '???')))));
}

// ---------- 나의 역사 노트 ----------
function renderNotes() {
    const p = profile();
    const ready = stations.filter(s => s.quest);
    const isStarted = station => { const rec = p.quests[station.id]; return !!rec && (rec.done || rec.stage >= 1 || rec.notes?.length > 0); };
    const started = ready.filter(isStarted);
    const notStarted = ready.filter(station => !isStarted(station));
    // 노트가 길어지면 정거장으로 바로 가는 목차
    const jump = started.length > 1 ? h('nav', { class: 'note-jump no-print', 'aria-label': '정거장 바로 가기' },
        h('span', { class: 'small muted note-jump-label', 'aria-hidden': 'true' }, '바로 가기'),
        ...started.map(station => h('button', {
            class: 'btn btn-small', type: 'button',
            onclick: () => { const el = document.getElementById(`note-${station.id}`); el?.scrollIntoView({ block: 'start' }); el?.focus({ preventScroll: true }); },
        }, `${station.emoji} ${station.name}`))) : null;
    mount(
        topbar('📒 나의 역사 노트', () => go({ screen: 'map' }), '🗺️ 지도', { narrow: true }),
        h('div', { class: 'card card-accent' },
            h('h2', {}, `${p.avatar} ${p.name ? `${p.number}번 ${p.name}` : `${p.number}번 탐험가`}의 역사 노트`),
            h('p', { class: 'small muted', style: 'margin:6px 0 10px' }, '모은 유물과 내가 쓴 정리가 여기에 쌓여요.'),
            progressSummary(p),
            h('button', { class: 'btn btn-small no-print', type: 'button', onclick: () => window.print() }, '🖨️ 인쇄하기 / PDF로 저장'),
            jump),
        ...['u1', 'u2', 'u3'].filter(k => extrasOf(p).writings[k]).map(k => h('div', { class: 'card' },
            h('h2', { style: 'margin-bottom:10px' }, `✍️ 나의 역사 글 — ${units[writingFor(k).unit].title}`),
            writingView(extrasOf(p).writings[k], env.author()))),
        ...inquiries.filter(activity => extrasOf(p).inquiries[activity.id]).map(activity => h('div', { class: 'card' },
            inquiryView(extrasOf(p).inquiries[activity.id], activity))),
        collectedCount(p) ? h('div', { class: 'card' },
            h('h2', { style: 'margin-bottom:10px' }, `🧑‍🤝‍🧑 내가 만난 인물 (${collectedCount(p)} / ${peopleCount()})`),
            h('p', {}, people.filter(x => extrasOf(p).people[x.id]).map(x => `${x.emoji} ${x.name}`).join(' · '))) : null,
        ...started.map(station => {
            const rec = p.quests[station.id];
            const detectiveDone = rec && (rec.done || rec.stage >= 1);
            return h('div', { class: 'card note-station', id: `note-${station.id}`, tabindex: '-1' },
                h('h2', { style: 'margin-bottom:10px' }, `${station.emoji} ${station.name} ${rec?.done ? '🏅' : ''}`),
                rec?.mastery?.practice && !rec.mastery.passed
                    ? h('p', { class: 'practice-tag' }, '🔁 개념 도전은 연습 통과 — 복습 상자에서 다시 도전해요') : null,
                dexGrid(questArtifacts(station.quest), detectiveDone),
                rec?.notes?.length
                    ? h('div', { style: 'margin-top:10px' }, ...rec.notes.map(n => h('div', { class: 'note-line' }, n)))
                    : h('p', { class: 'small muted', style: 'margin-top:10px' }, '아직 한 줄 정리를 쓰지 않았어요.'));
        }),
        // 아직 떠나지 않은 정거장은 빈 '???' 칸을 늘어놓지 않고 이름만 한 줄로
        notStarted.length ? h('div', { class: 'card note-later' },
            h('h2', { style: 'margin-bottom:8px' }, '🧭 아직 떠나지 않은 정거장'),
            h('p', { class: 'muted' }, notStarted.map(station => `${station.emoji} ${station.name}`).join(' · '))) : null,
    );
}

// 노트 맨 위 진도 요약 (선생님이 한눈에 확인하거나 인쇄해서 받을 수 있게)
function progressSummary(p) {
    const ex = extrasOf(p);
    const stamps = stations.filter(s => p.quests[s.id]?.done).length;
    const passed = stations.filter(s => p.quests[s.id]?.mastery?.passed).length;
    const rows = [
        ['🏅', '정거장 도장', `${stamps} / ${stations.length}`],
        ['🏆', '개념 도전 통과', `${passed} / ${stations.length}`],
        ['⏳', '연표 잇기', `${timelines.filter(t => ex.timeline[t.key]?.done).length} / ${timelines.length}`],
        ['📰', '역사 신문 · 편지', `${Object.keys(ex.writings).length} / 3`],
        ['🔎', '자료 탐구 · 역사 일기', `${inquiries.filter(activity => ex.inquiries[activity.id]).length} / ${inquiries.length}`],
        ['🧑‍🤝‍🧑', '인물 카드', `${collectedCount(p)} / ${peopleCount()}`],
        ['🗺️', '문화유산 지도', `${visitedCount(p)} / ${placeCount()}`],
    ];
    return h('div', { class: 'progress-summary' }, ...rows.map(([e, label, value]) =>
        h('div', { class: 'ps-item' }, h('span', { class: 'ps-emoji', 'aria-hidden': 'true' }, e), h('span', { class: 'ps-label' }, label), h('b', {}, value))));
}

// ---------- 앱 설치 (홈 화면에 추가) ----------
let installPrompt = null;
const isStandalone = () => window.matchMedia?.('(display-mode: standalone)').matches || navigator.standalone === true;

window.addEventListener('beforeinstallprompt', e => {
    e.preventDefault();
    installPrompt = e;
});
window.addEventListener('appinstalled', () => {
    installPrompt = null;
    toast('📲 앱이 설치되었어요! 홈 화면에서 바로 열 수 있어요.');
});

async function installApp() {
    if (installPrompt) {
        const promptEvent = installPrompt;
        installPrompt = null; // 한 번만 쓸 수 있음
        promptEvent.prompt();
        try {
            const { outcome } = await promptEvent.userChoice;
            if (outcome !== 'accepted') toast('나중에 다시 설치할 수 있어요.');
        } catch { /* 무시 */ }
        return;
    }
    showInstallGuide();
}

function showInstallGuide() {
    const ua = navigator.userAgent;
    const ios = /iPhone|iPad|iPod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    let steps;
    if (/KAKAOTALK/i.test(ua)) {
        steps = ['카카오톡 화면의 **⋮ 메뉴**(오른쪽 아래 또는 위)를 눌러요. (카카오톡 안에서는 설치가 안 돼요)', '**다른 브라우저로 열기**(아이폰은 **Safari로 열기**)를 골라요.', '새로 열린 화면에서 다시 **📲 앱 설치**를 눌러요.'];
    } else if (ios) {
        steps = ['**Safari**로 이 페이지를 열어요. (다른 앱에서는 설치가 안 돼요)', '아래쪽 **공유 버튼 ⬆︎**을 눌러요.', '**홈 화면에 추가** → 오른쪽 위 **추가**를 눌러요.'];
    } else if (/Whale/i.test(ua)) {
        steps = ['**웨일** 주소창 오른쪽의 **설치 아이콘(⊕)** 을 눌러요.', '아이콘이 없으면 오른쪽 위 **⋯ 메뉴**에서 **앱 설치** 또는 **홈 화면에 추가**를 찾아요.', '설치한 뒤에는 웨일북 앱 목록이나 바탕 화면에서 바로 열 수 있어요.'];
    } else if (/Android/i.test(ua)) {
        steps = ['**Chrome** 또는 **삼성 인터넷**으로 열어요.', '오른쪽 위(또는 아래) **⋮ / ≡ 메뉴**를 눌러요.', '**앱 설치** 또는 **홈 화면에 추가**를 눌러요.'];
    } else {
        steps = ['**Chrome**, **웨일**, **Edge** 가운데 하나로 열어요.', '주소창 오른쪽의 **설치 아이콘**을 누르거나, **⋮ 메뉴 → 앱 설치**를 눌러요.', 'Edge는 **⋯ 메뉴 → 앱 → 이 사이트를 앱으로 설치**예요.'];
    }
    const close = modal(
        h('h2', {}, '📲 앱으로 설치하기'),
        h('p', { class: 'muted small', style: 'margin:6px 0 10px' }, '설치하면 홈 화면 아이콘으로 바로 열리고, 인터넷이 없어도 탐험할 수 있어요.'),
        ...steps.map((t, i) => h('div', { class: 'note-line' }, h('b', {}, `${i + 1}. `), rich(t))),
        h('button', { class: 'btn btn-primary btn-block', type: 'button', style: 'margin-top:14px', onclick: () => close() }, '알겠어요!'),
    );
}

// ---------- 시작 ----------
// 이 기기에 탐험가가 한 명뿐이면 바로 지도로, 여러 명이면(공용 태블릿) 시작 화면에서 자기 번호를 고름
// 선생님이 나눈 우리 지역 유적 공유 주소(?local=…)를 열면 이 기기에 저장
const importedLocal = importFromUrl(stations.map(s => s.id));
// 혼자 쓰는 기기는 바로 지도로. 그림 비밀번호를 정한 탐험가는 시작 화면에서 확인한 뒤 들어가요.
if (profile() && Object.keys(data.profiles).length === 1 && !isLocked(profile())) ui = { screen: 'map' };
// 주소 끝에 ?teacher 를 붙이면 선생님 화면으로 바로 열림
if (new URLSearchParams(location.search).has('teacher')) ui = { screen: 'teacher' };
render();
syncHistory('replace');
if (importedLocal > 0) toast(`📍 선생님이 나눈 우리 지역 유적 ${importedLocal}곳을 문화유산 지도에 더했어요.`);
else if (importedLocal < 0) toast('⚠️ 우리 지역 유적 주소를 읽지 못했어요. 선생님께 주소를 다시 받아 주세요.');

// 브라우저가 공간이 모자랄 때나 오래 안 쓴 사이트를 정리할 때 기록을 지우지 않도록 요청
// (사파리는 7일 넘게 안 연 사이트의 기록을 지울 수 있음 → 홈 화면에 설치하면 안전)
if (navigator.storage?.persist) navigator.storage.persisted().then(p => p || navigator.storage.persist()).catch(() => {});

// 모든 필수 파일을 저장한 서비스 워커가 활성화되었을 때만 준비 완료를 안내한다.
prepareOffline(toast);
initBgm();
