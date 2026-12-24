// 역사 탐험 퀘스트 — 화면 전환과 학습 기록 관리
import { h, clear, modal, toast, scrollTop } from './dom.js';
import { loadData, saveData } from './storage.js';
import { stopSpeaking } from './tts.js';
import { setCalm } from './tone.js';
import { units, stations } from '../content/quests.js';
import { installErrorHandling } from './errors.js';
import { isLocked, askPicturePassword } from './lock.js';
import { hasTeacherLock, clearTeacherLock, renderTeacherGate } from './teacher-lock.js';
import { importFromUrl, MAX_LOCAL } from './local-places.js';
import { applyTheme, readTheme } from './theme.js';
import { isStandalone, installApp } from './install.js';
import { whoName } from './names.js';
import { renderReview } from './extras/review.js';
import { renderPeople, renderPerson } from './extras/people.js';
import { renderPlaces } from './extras/places.js';
import { renderLanding, landingHeader } from './landing.js';
import { prepareOffline, remountOfflineStatus } from './offline.js';
import { initBgm, bgmButton } from './bgm.js';
import { GUIDE_STEPS, showQr, createHelp } from './help.js';
import { createProfileMenu } from './profile-menu.js';
import { createEntry } from './entry.js';
import { createMap } from './map.js';
import { createQuest } from './quest.js';
import { createNotes } from './notes.js';

// 예상하지 못한 오류가 나도 흰 화면 대신 안내하고, 선생님 화면에서 볼 수 있게 기기에 기록
installErrorHandling(toast);

applyTheme(readTheme());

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

let unlockedKey = null; // 이번에 연 창에서 그림 비밀번호를 이미 확인한 탐험가(홈 화면을 오갈 때마다 묻지 않게)
let teacherUnlocked = false; // 선생님 비밀번호를 확인하고 선생님 화면을 보는 중인지
// 지금 탐험가의 기록이 잠겨 있고, 이 창에서 아직 그림을 확인하지 않았는지
function blocked() { return isLocked(profile()) && unlockedKey !== data.current; }
// 기록을 열거나 바꾸기 전에 반드시 거침: 잠겨 있으면 그림을 물어봄. 통과하면 true
async function passLock(key) {
    const p = data.profiles[key];
    if (!p) return false;
    if (isLocked(p) && unlockedKey !== key && !await askPicturePassword(p, whoName(p))) return false;
    unlockedKey = key;
    return !!data.profiles[key];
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
const teacherEnv = () => ({ ...env, showQr, teacherUnlocked: () => { teacherUnlocked = true; }, profiles: () => data.profiles });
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
    // 탐험가의 기록이 보이는 화면은 모두 여기서 막음: 뒤로 가기·주소·선생님 화면 등 어느 길로 와도 그림 비밀번호를 거침
    const isTeacherScreen = !!TEACHER_SCREENS[ui.screen];
    if ((!profile() || blocked()) && !isTeacherScreen && !['welcome', 'register', 'code'].includes(ui.screen)) {
        if (profile()) toast('🔒 그림 비밀번호를 정한 기록이에요. 시작 화면에서 그림을 누르고 들어가요.');
        ui = { screen: 'welcome' };
    }
    if (!isTeacherScreen) teacherUnlocked = false; // 선생님 화면을 나가면 다시 잠금
    app.classList.toggle('landing-page', ui.screen === 'welcome');
    document.body.classList.toggle('landing-home', ui.screen === 'welcome');
    if (isTeacherScreen && hasTeacherLock() && !teacherUnlocked) renderTeacherGate(env, () => { teacherUnlocked = true; render({ focusHeading: true }); });
    else ({ welcome: renderWelcome, register: renderRegister, code: renderCodeEntry, map: renderMap, quest: renderQuest, notes: renderNotes, timeline: renderTimelineScreen, review: () => renderReview(env, stations), people: () => renderPeople(env, stations), person: () => renderPerson(env, stations, ui.id), places: () => renderPlaces(env, stations, ui), writing: renderWritingScreen, inquiry: renderInquiryScreen, lessons: () => lazyScreen(() => import('./lessons.js'), m => m.renderLessons({ ...env, stationState }))(), mindmap: renderMindmapScreen, ...TEACHER_SCREENS }[ui.screen] || renderWelcome)();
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
    mount, topbar: (...a) => topbar(...a), go: (...a) => go(...a), profile, persist, toast,
    data: () => data, ui: () => ui, render, navigateAfterGuard, openAll, stationState, unitDone, allDone,
    findProfileKey, newProfileKey, enterExplorer, passLock, blocked,
    setUnlocked: key => { unlockedKey = key; },
    profileKey: () => data.current,
    stationDone: id => openAll || !!profile().quests[id]?.done,
    canInquire: activity => openAll || !!profile()?.quests[activity.questId]?.done,
    onDispose: cleanup => { screenCleanup = cleanup; },
    onBeforeNavigate: guard => { screenBeforeNavigate = guard; },
    unitTitle: u => units[u].title,
    author: () => { const p = profile(); return p.name ? `${p.number}번 ${p.name}` : `${p.number}번`; },
};
// 화면 모음(각 파일은 env 를 받아 화면 함수를 돌려줌)
const { helpPanel, showGuide } = createHelp(env);
env.showGuide = showGuide;
const { showMenu, showCode } = createProfileMenu(env);
env.showCode = showCode;
const { renderRegister, renderCodeEntry } = createEntry(env);
const { renderMap, renderInquiryScreen, renderMindmapScreen, renderWritingScreen, renderTimelineScreen } = createMap(env);
const { renderQuest } = createQuest(env);
const { renderNotes } = createNotes(env);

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
async function enterExplorer(key) {
    if (!await passLock(key)) return;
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
        // 탐험가 메뉴는 잠금을 푼 학생 화면에서만(선생님 화면에서는 학생 기록이 열리지 않게)
        p && !blocked() && !TEACHER_SCREENS[ui.screen] ? h('button', { class: 'chip', type: 'button', onclick: showMenu, 'aria-label': '탐험가 메뉴' }, p.avatar, h('span', { class: 'chip-name' }, whoName(p))) : null,
    );
}

// ---------- 시작 ----------
// 이 기기에 탐험가가 한 명뿐이면 바로 지도로, 여러 명이면(공용 태블릿) 시작 화면에서 자기 번호를 고름
// 선생님이 나눈 우리 지역 유적 공유 주소(?local=…)를 열면 이 기기에 저장
const importedLocal = importFromUrl(stations.map(s => s.id));
// 혼자 쓰는 기기는 바로 지도로. 그림 비밀번호를 정한 탐험가는 시작 화면에서 확인한 뒤 들어가요.
if (profile() && Object.keys(data.profiles).length === 1 && !isLocked(profile())) ui = { screen: 'map' };
// 주소 끝에 ?teacher 를 붙이면 선생님 화면으로 바로 열림
const teacherParam = new URLSearchParams(location.search).get('teacher');
if (teacherParam !== null) ui = { screen: 'teacher' };
// 선생님 비밀번호를 잊었을 때: 주소 끝에 ?teacher=reset
if (teacherParam === 'reset' && hasTeacherLock() && confirm('이 기기의 선생님 비밀번호를 지울까요?\n학생 기록은 그대로 남아요.')) clearTeacherLock();
render();
syncHistory('replace');
if (importedLocal?.full) toast(`📍 우리 지역 유적은 ${MAX_LOCAL}곳까지 담을 수 있어 ${importedLocal.full}곳은 더하지 못했어요.`);
else if (importedLocal?.added) toast(`📍 선생님이 나눈 우리 지역 유적 ${importedLocal.added}곳을 문화유산 지도에 더했어요.`);
else if (importedLocal?.updated) toast('📍 선생님이 나눈 우리 지역 유적이 이미 지도에 있어요.');
else if (importedLocal) toast('⚠️ 우리 지역 유적 주소를 읽지 못했어요. 선생님께 주소를 다시 받아 주세요.');

// 브라우저가 공간이 모자랄 때나 오래 안 쓴 사이트를 정리할 때 기록을 지우지 않도록 요청
// (사파리는 7일 넘게 안 연 사이트의 기록을 지울 수 있음 → 홈 화면에 설치하면 안전)
if (navigator.storage?.persist) navigator.storage.persisted().then(p => p || navigator.storage.persist()).catch(() => {});

// 모든 필수 파일을 저장한 서비스 워커가 활성화되었을 때만 준비 완료를 안내한다.
prepareOffline(toast);
initBgm();
