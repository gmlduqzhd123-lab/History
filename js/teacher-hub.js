// 👩‍🏫 선생님 화면: 수업 준비·진행 도구를 한곳에 모아요.
// 교실 화면 모드(TV 퀴즈), 우리 지역 유적, 교과서 차시표, 콘텐츠 검수표, 오류 기록.
// 모두 이 기기 안에서만 동작하고 어디로도 보내지 않아요.
import { h, shuffle, plain, rich, scrollTop } from './dom.js';
import { units, stations } from '../content/quests.js';
import { LESSONS, TEXTBOOK } from '../content/textbook.js';
import { REVIEW_ITEMS } from '../content/review-checklist.js';
import { readErrors, clearErrors } from './errors.js';
import { teacherLockCard } from './teacher-lock.js';
import { readLocal, writeLocal, validPlace, shareUrl, MAX_LOCAL } from './local-places.js';

const CHECKS_KEY = 'history-quest:review-checks';
const readChecks = () => { try { return JSON.parse(localStorage.getItem(CHECKS_KEY) || '{}') || {}; } catch { return {}; } };
const writeChecks = value => { try { localStorage.setItem(CHECKS_KEY, JSON.stringify(value)); } catch { /* 이번 화면에서만 */ } };

const back = env => () => env.go({ screen: 'teacher' });

// env: { mount, topbar, go, toast, showQr, ui }
export function renderTeacherHub(env) {
    const tool = (emoji, title, desc, onclick) => h('button', { class: 'teacher-tool', type: 'button', onclick },
        h('span', { class: 'tt-emoji', 'aria-hidden': 'true' }, emoji),
        h('span', { class: 'tt-title' }, title),
        h('span', { class: 'tt-desc small muted' }, desc));
    const errors = readErrors();
    const checks = readChecks();
    const reviewed = REVIEW_ITEMS.filter(item => checks[item.id]).length;
    env.mount(
        env.topbar('👩‍🏫 선생님 화면', () => env.go({ screen: 'welcome', tab: 'help' })),
        h('div', { class: 'card card-accent' },
            h('p', {}, rich('수업 준비와 진행에 쓰는 도구를 모았어요. 주소 끝에 **?teacher** 를 붙이면 이 화면으로 바로 열려요.')),
            h('p', { class: 'small muted', style: 'margin-top:4px' }, '학생 기록은 이 기기에만 있고 어디로도 보내지 않아요.')),
        h('section', { class: 'card' },
            h('h2', { style: 'margin-bottom:10px' }, '🧑‍🏫 수업 진행'),
            h('div', { class: 'teacher-grid' },
                tool('📲', '교실 QR 코드', '학생이 찍어서 바로 열어요', () => env.showQr()),
                tool('📺', '교실 화면 모드', 'TV에 큰 글씨 퀴즈를 띄워 함께 풀어요', () => env.go({ screen: 'projector' })),
                tool('📚', '교과서 차시표', `${TEXTBOOK.name} 차시와 앱 정거장`, () => env.go({ screen: 'lesson-table' })))),
        h('section', { class: 'card' },
            h('h2', { style: 'margin-bottom:10px' }, '📝 평가와 기록'),
            h('div', { class: 'teacher-grid' },
                tool('🖨️', '단원 평가지', '문제은행에서 뽑아 인쇄해요(A·B형)', () => env.go({ screen: 'worksheet' })),
                tool('📋', '반 진도표 · 헷갈린 개념', '이어하기 코드로 반 전체를 모아요', () => env.go({ screen: 'roster' })),
                tool('🏅', '학급 도장판', '교실에 붙일 진도 포스터를 인쇄해요', () => env.go({ screen: 'roster', poster: true })))),
        h('section', { class: 'card' },
            h('h2', { style: 'margin-bottom:10px' }, '🛠️ 내용 관리'),
            h('div', { class: 'teacher-grid' },
                tool('📍', '우리 지역 유적', `학교 근처 유적을 문화유산 지도에 더해요 (${readLocal().length}/${MAX_LOCAL})`, () => env.go({ screen: 'local-places' })),
                tool('✅', '콘텐츠 검수표', `수업 전에 살펴볼 내용 (${reviewed}/${REVIEW_ITEMS.length} 확인)`, () => env.go({ screen: 'review-check' })),
                tool('🧯', '오류 기록', errors.length ? `이 기기에서 생긴 오류 ${errors.length}개` : '기록된 오류가 없어요', () => env.go({ screen: 'error-log' })))),
        teacherLockCard(env),
    );
    scrollTop();
}

// 📚 교과서 차시표(인쇄용): 학생이 없어도 볼 수 있게 이동 없이 표로
export function renderLessonTable(env) {
    env.mount(
        env.topbar('📚 교과서 차시표', back(env)),
        h('div', { class: 'card' },
            h('p', { class: 'small muted', style: 'margin:0 0 10px' }, `${TEXTBOOK.name} 차시와 앱 정거장·이야기 카드를 이어 둔 표예요. 학생은 지도 위쪽 "📚 교과서 차시로 찾기"로 같은 곳을 찾아가요.`),
            ...units.map((unit, u) => h('div', { class: 'roster-wrap', tabindex: '0', role: 'region', 'aria-label': `${unit.title} 차시표` },
                h('table', { class: 'roster lesson-table' },
                    h('caption', {}, `📚 ${unit.title}`),
                    h('thead', {}, h('tr', {}, ...['차시', '교과서 주제', '쪽', '앱 정거장', '이야기 카드'].map(t => h('th', { scope: 'col' }, t)))),
                    h('tbody', {}, ...LESSONS.filter(l => l.unit === u).map(lesson => {
                        const station = stations.find(s => s.id === lesson.station);
                        const card = station.quest.stages.find(s => s.type === 'reading').cards[lesson.card];
                        return h('tr', {}, h('td', {}, lesson.n), h('td', {}, lesson.title), h('td', {}, lesson.pages),
                            h('td', {}, `${station.emoji} ${station.name}`), h('td', {}, card?.title || '-'));
                    }))))),
            h('button', { class: 'btn btn-primary btn-small no-print', type: 'button', style: 'margin-top:12px', onclick: () => window.print() }, '🖨️ 인쇄하기 / PDF로 저장')),
    );
    scrollTop();
}

// 📺 교실 화면 모드: TV·전자칠판에 큰 글씨로 한 문제씩. 정답 보기 → 해설 → 다음 문제
export function renderProjector(env) {
    const ui = env.ui();
    const scope = ui.scope || stations[0].id;
    const stationList = scope.startsWith('u') ? units[Number(scope.slice(1))].stations : stations.filter(s => s.id === scope);
    const pool = shuffle(stationList.flatMap(st => st.quest.stages.find(s => s.type === 'mastery').questions
        .filter(q => q.type !== 'sort').map(q => ({ q, station: st }))));
    let index = 0;
    const stage = h('div', { class: 'projector-stage' });
    const select = h('select', { class: 'ws-select', 'aria-label': '퀴즈 범위', onchange: e => env.go({ screen: 'projector', scope: e.target.value }) },
        ...units.map((u, i) => h('option', { value: `u${i}`, selected: scope === `u${i}` }, `단원 ${i + 1} · ${u.title}`)),
        ...stations.map(s => h('option', { value: s.id, selected: scope === s.id }, `${s.emoji} ${s.name}`)));
    const draw = () => {
        const { q, station } = pool[index];
        const options = q.type === 'ox' ? ['⭕ 맞아요', '❌ 틀려요'] : q.choices;
        const answer = q.type === 'ox' ? (q.answer ? 0 : 1) : q.answer;
        const order = q.type === 'ox' ? [0, 1] : shuffle(options.map((_, i) => i));
        const reveal = h('div', { class: 'projector-explain', hidden: true }, h('p', {}, rich(q.explain)));
        const list = h('ol', { class: 'projector-options' }, ...order.map((i, n) => h('li', { 'data-right': i === answer ? 'true' : 'false' }, h('span', { class: 'po-n' }, ['①', '②', '③', '④'][n] || '•'), options[i])));
        const showAnswer = () => { list.classList.add('revealed'); reveal.hidden = false; revealBtn.disabled = true; };
        const revealBtn = h('button', { class: 'btn btn-primary', type: 'button', onclick: showAnswer }, '👀 정답 보기 (Space)');
        stage.replaceChildren(
            h('div', { class: 'projector-meta' }, `${station.emoji} ${station.name} · ${index + 1} / ${pool.length}`),
            h('p', { class: 'projector-q' }, plain(q.q)),
            list, reveal,
            h('div', { class: 'row projector-nav' },
                h('button', { class: 'btn', type: 'button', disabled: index === 0, onclick: () => { index--; draw(); } }, '◀ 이전'),
                revealBtn,
                h('button', { class: 'btn', type: 'button', disabled: index >= pool.length - 1, onclick: () => { index++; draw(); } }, '다음 ▶')));
        stage.showAnswer = showAnswer;
    };
    const onKey = event => {
        if (event.target.closest?.('select, input, textarea')) return;
        if (event.key === 'ArrowRight' && index < pool.length - 1) { index++; draw(); }
        else if (event.key === 'ArrowLeft' && index > 0) { index--; draw(); }
        else if (event.key === ' ' && !event.target.closest?.('button')) { event.preventDefault(); stage.showAnswer?.(); }
    };
    document.addEventListener('keydown', onKey);
    env.onDispose?.(() => document.removeEventListener('keydown', onKey));
    draw();
    env.mount(
        env.topbar('📺 교실 화면 모드', back(env)),
        h('div', { class: 'card no-print projector-controls' },
            h('div', { class: 'row' }, select,
                h('button', { class: 'btn btn-small', type: 'button', onclick: () => document.documentElement.requestFullscreen?.().catch(() => {}) }, '⛶ 전체 화면')),
            h('p', { class: 'small muted', style: 'margin-top:8px' }, '학생들은 각자 답을 생각하거나 손을 들어 답해요. ← → 키로 넘기고 Space로 정답을 보여요.')),
        h('div', { class: 'card projector' }, stage),
    );
    scrollTop();
}

// 📍 우리 지역 유적: 이름·위치·정거장·설명을 넣어 지도에 더하고, 공유 주소로 학생 기기에 나눠요
export function renderLocalPlaces(env) {
    let list = readLocal();
    const ids = stations.map(s => s.id);
    const msg = h('div', { 'aria-live': 'polite' });
    const field = (label, attrs) => h('label', { class: 'lp-field' }, h('span', {}, label), h('input', { class: 'name-input', ...attrs }));
    const name = field('곳 이름 (예: 우리 동네 고인돌)', { type: 'text', maxlength: '20' });
    const title = field('배울 내용 제목 (예: 청동기 시대 무덤)', { type: 'text', maxlength: '30' });
    const text = h('label', { class: 'lp-field' }, h('span', {}, '설명 (200자 이내)'), h('textarea', { class: 'name-input', rows: '3', maxlength: '200' }));
    const lat = field('위도 (예: 37.566)', { type: 'number', step: '0.001', min: '33', max: '43.1', inputmode: 'decimal' });
    const lon = field('경도 (예: 126.978)', { type: 'number', step: '0.001', min: '124', max: '131', inputmode: 'decimal' });
    const station = h('label', { class: 'lp-field' }, h('span', {}, '어느 정거장을 마치면 보일까요?'),
        h('select', { class: 'ws-select' }, ...stations.map(s => h('option', { value: s.id }, `${s.emoji} ${s.name}`))));
    const value = el => el.querySelector('input, textarea, select').value;
    const listBox = h('div');
    const drawList = () => listBox.replaceChildren(list.length
        ? h('ul', { class: 'lp-list' }, ...list.map((p, i) => h('li', {},
            h('b', {}, `📍 ${p.name}`), ` — ${p.title} `, h('span', { class: 'small muted' }, `(${stations.find(s => s.id === p.station)?.name}, ${p.lat}, ${p.lon})`),
            h('button', { class: 'btn btn-small danger-link', type: 'button', onclick: () => { list.splice(i, 1); writeLocal(list); drawList(); } }, '지우기'))))
        : h('p', { class: 'small muted' }, '아직 더한 곳이 없어요.'));
    const add = () => {
        if (list.length >= MAX_LOCAL) return msg.replaceChildren(h('p', { class: 'feedback bad small' }, `최대 ${MAX_LOCAL}곳까지 더할 수 있어요.`));
        const place = validPlace({ name: value(name), title: value(title), text: value(text), lat: value(lat), lon: value(lon), station: value(station) }, ids);
        if (!place) return msg.replaceChildren(h('p', { class: 'feedback bad small' }, '이름·제목을 쓰고, 위도(33~43.1)·경도(124~131)를 숫자로 넣어 주세요.'));
        list.push(place);
        if (!writeLocal(list)) return msg.replaceChildren(h('p', { class: 'feedback bad small' }, '이 기기에 저장하지 못했어요.'));
        list = readLocal(); // 저장하면서 붙은 번호까지 다시 읽음
        [name, title, text, lat, lon].forEach(el => { el.querySelector('input, textarea').value = ''; });
        msg.replaceChildren(h('p', { class: 'feedback good small' }, `📍 ${place.name}을(를) 더했어요. 학생 기기에는 아래 공유 주소로 나눠요.`));
        drawList();
    };
    const share = async () => {
        if (!list.length) return msg.replaceChildren(h('p', { class: 'feedback bad small' }, '먼저 장소를 더해 주세요.'));
        const url = shareUrl(list);
        try { await navigator.clipboard.writeText(url); msg.replaceChildren(h('p', { class: 'feedback good small' }, '📋 공유 주소를 복사했어요. 학급 게시판이나 QR로 나눠 주세요.')); }
        catch { msg.replaceChildren(h('p', { class: 'feedback info small' }, '아래 주소를 길게 눌러 복사해 주세요.'), h('textarea', { class: 'name-input', rows: '3', readonly: true }, url)); }
    };
    drawList();
    env.mount(
        env.topbar('📍 우리 지역 유적', back(env)),
        h('div', { class: 'card card-accent' },
            h('p', {}, '학교 근처 유적을 문화유산 지도에 📍로 더해요. 정한 정거장을 마친 학생에게 보이고, "지도에서 찾기" 문제에는 나오지 않아요.'),
            h('p', { class: 'small muted', style: 'margin-top:4px' }, '위도·경도는 지도 앱에서 그곳을 길게 눌러 확인할 수 있어요. 지도는 간단히 그린 그림이라 위치가 조금 다를 수 있어요.')),
        h('div', { class: 'card stack' }, name, title, text, h('div', { class: 'row' }, lat, lon), station,
            h('button', { class: 'btn btn-primary btn-block', type: 'button', onclick: add }, '📍 지도에 더하기'), msg),
        h('div', { class: 'card' }, h('h2', { style: 'margin-bottom:8px' }, `더한 곳 (${list.length}/${MAX_LOCAL})`), listBox,
            h('button', { class: 'btn btn-small', type: 'button', style: 'margin-top:8px', onclick: share }, '🔗 학생 기기에 나눌 공유 주소 복사')),
    );
    scrollTop();
}

// ✅ 콘텐츠 검수표: 수업 전에 선생님이 살펴볼 내용. 확인 표시는 이 기기에 남아요
export function renderReviewCheck(env) {
    const checks = readChecks();
    env.mount(
        env.topbar('✅ 콘텐츠 검수표', back(env)),
        h('div', { class: 'card' },
            h('p', { class: 'small muted', style: 'margin:0 0 10px' }, '앱의 내용은 교과서 용어에 맞춰 썼지만, 새로 더한 내용은 수업 전에 한 번 살펴봐 주세요. 확인하면 표시해 두세요.'),
            h('ul', { class: 'review-list' }, ...REVIEW_ITEMS.map(item => {
                const box = h('input', { type: 'checkbox', checked: !!checks[item.id] });
                box.addEventListener('change', () => { checks[item.id] = box.checked ? Date.now() : undefined; writeChecks(checks); });
                return h('li', {}, h('label', { class: 'review-item' }, box, h('span', {}, h('b', {}, item.title), h('span', { class: 'small muted' }, ` — ${item.where}`), h('div', { class: 'small' }, item.what))));
            })),
            h('button', { class: 'btn btn-primary btn-small no-print', type: 'button', style: 'margin-top:12px', onclick: () => window.print() }, '🖨️ 인쇄하기')),
    );
    scrollTop();
}

// 🧯 오류 기록: 학생 화면에서 생긴 예상 밖 오류(최근 20개). 문제를 알릴 때 이 내용을 함께 전해 주세요
export function renderErrorLog(env) {
    const errors = readErrors();
    env.mount(
        env.topbar('🧯 오류 기록', back(env)),
        h('div', { class: 'card' },
            h('p', { class: 'small muted', style: 'margin:0 0 10px' }, '이 기기에서 생긴 예상 밖 오류를 최근 20개까지 남겨요. 이름 같은 학생 정보는 담기지 않고, 어디로도 보내지 않아요.'),
            errors.length ? h('ol', { class: 'error-list' }, ...errors.map(item => h('li', {},
                h('div', { class: 'small muted' }, new Date(item.at).toLocaleString('ko-KR')),
                h('code', {}, item.message), item.where ? h('div', { class: 'small muted' }, item.where) : null)))
                : h('p', {}, '✔ 기록된 오류가 없어요.'),
            errors.length ? h('button', { class: 'btn btn-small', type: 'button', style: 'margin-top:10px', onclick: () => { clearErrors(); env.go({ screen: 'error-log' }); } }, '🧹 기록 지우기') : null),
    );
    scrollTop();
}
