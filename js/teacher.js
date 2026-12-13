// 선생님용 자료: 문제은행으로 만드는 인쇄용 단원 평가지와 이 기기의 반 진도표
import { h, shuffle, plain } from './dom.js';
import { units, stations } from '../content/quests.js';
import { TEXTBOOK, pagesFor } from '../content/textbook.js';

const CIRCLED = ['①', '②', '③', '④', '⑤'];
const masteryQuestions = station => station.quest.stages.find(s => s.type === 'mastery')
    .questions.filter(q => q.type === 'choice' || q.type === 'ox');

// 개념이 고르게 섞이도록 개념마다 돌아가며 한 문제씩 뽑음
export function pickWorksheet(stationList, count) {
    const byConcept = [];
    stationList.forEach(station => {
        const groups = {};
        masteryQuestions(station).forEach(q => { (groups[`${station.id}:${q.concept}`] ||= []).push(q); });
        Object.values(groups).forEach(list => byConcept.push(shuffle(list)));
    });
    const order = shuffle(byConcept);
    const picked = [];
    for (let round = 0; picked.length < count && order.some(list => list.length > round); round++) {
        order.forEach(list => { if (picked.length < count && list[round]) picked.push(list[round]); });
    }
    return picked.map(q => {
        if (q.type === 'ox') return { q, options: ['O', 'X'], answer: q.answer ? 0 : 1 };
        const options = shuffle(q.choices.map((t, i) => ({ t, right: i === q.answer })));
        return { q, options: options.map(o => o.t), answer: options.findIndex(o => o.right) };
    });
}

// env: { mount, topbar, go, ui }
export function renderWorksheet(env) {
    const ui = env.ui();
    const scope = ui.scope || 'u0';
    const count = Number(ui.count) || 10;
    const withKey = ui.answers !== false;
    const stationList = scope.startsWith('u') ? units[Number(scope.slice(1))].stations : stations.filter(s => s.id === scope);
    const title = scope.startsWith('u') ? units[Number(scope.slice(1))].title : stationList[0].name;
    const items = pickWorksheet(stationList, count);
    const set = patch => env.go({ ...ui, ...patch, seed: Date.now() });

    const scopeSelect = h('select', { class: 'ws-select', 'aria-label': '범위', onchange: e => set({ scope: e.target.value }) },
        ...units.map((u, i) => h('option', { value: `u${i}`, selected: scope === `u${i}` }, `단원 ${i + 1} · ${u.title}`)),
        ...stations.map(s => h('option', { value: s.id, selected: scope === s.id }, `정거장 · ${s.name}${TEXTBOOK.pages[s.id] ? ` (${TEXTBOOK.pages[s.id]})` : ''}`)));
    const countSelect = h('select', { class: 'ws-select', 'aria-label': '문항 수', onchange: e => set({ count: Number(e.target.value) }) },
        ...[10, 15, 20].map(n => h('option', { value: String(n), selected: count === n }, `${n}문항`)));
    const keyBox = h('input', { type: 'checkbox', checked: withKey, onchange: e => set({ answers: e.target.checked }) });

    env.mount(
        env.topbar('🖨️ 단원 평가지', () => env.go({ screen: 'welcome', tab: 'help' })),
        h('div', { class: 'card no-print ws-controls' },
            h('p', { class: 'small muted', style: 'margin:0 0 10px' }, '앱의 개념 도전 문제은행에서 개념이 고르게 섞이도록 뽑아요. 인쇄하거나 PDF로 저장해 수업에 쓰세요.'),
            h('div', { class: 'row' }, scopeSelect, countSelect,
                h('label', { class: 'ws-check' }, keyBox, ' 정답지 함께 인쇄')),
            h('div', { class: 'row', style: 'margin-top:12px' },
                h('button', { class: 'btn btn-small', type: 'button', onclick: () => set({}) }, '🔁 다른 문제로 다시 뽑기'),
                h('button', { class: 'btn btn-primary btn-small', type: 'button', onclick: () => window.print() }, '🖨️ 인쇄하기 / PDF로 저장'))),
        h('article', { class: 'worksheet', 'aria-label': '단원 평가지 미리 보기' },
            h('header', { class: 'ws-head' },
                h('h2', {}, `역사 탐험 퀘스트 단원 평가 — ${title}`),
                pagesFor(stationList.map(st => st.id)) ? h('p', { class: 'ws-pages small' }, `교과서: ${TEXTBOOK.name} ${pagesFor(stationList.map(st => st.id))}`) : null,
                h('p', { class: 'ws-name' }, '5학년 ____반 ____번  이름: ______________')),
            h('ol', { class: 'ws-list' }, ...items.map(({ q, options }) => h('li', {},
                h('p', { class: 'ws-q' }, plain(q.q)),
                q.type === 'ox'
                    ? h('p', { class: 'ws-ox' }, '( O / X )')
                    : h('ol', { class: 'ws-options' }, ...options.map((t, i) => h('li', {}, `${CIRCLED[i]} ${t}`)))))),
            withKey ? h('section', { class: 'ws-key' },
                h('h3', {}, '정답과 해설'),
                h('ol', {}, ...items.map(({ q, options, answer }) => h('li', {},
                    h('b', {}, q.type === 'ox' ? options[answer] : `${CIRCLED[answer]} ${options[answer]}`),
                    ` — ${plain(q.explain)}`)))) : null),
    );
}

// 이 기기의 반 진도표 (공용 태블릿에서 선생님이 한눈에 확인·인쇄)
export function renderRoster(env) {
    const profiles = Object.values(env.profiles()).sort((a, b) => a.number - b.number || (a.name || '').localeCompare(b.name || '', 'ko'));
    const row = p => {
        const quests = p.quests || {};
        const done = stations.filter(s => quests[s.id]?.done).length;
        const passed = stations.filter(s => quests[s.id]?.mastery?.passed).length;
        const practice = stations.filter(s => quests[s.id]?.mastery?.practice && !quests[s.id]?.mastery?.passed).length;
        const current = stations.find(s => !quests[s.id]?.done);
        const now = !current ? '모두 마침 🎓' : quests[current.id]?.stage ? `${current.name} (${quests[current.id].stage}/5단계)` : `${current.name} (시작 전)`;
        return h('tr', {},
            h('td', {}, String(p.number)), h('td', {}, `${p.avatar || ''} ${p.name || '(이름 없음)'}`),
            h('td', {}, `${done} / ${stations.length}`), h('td', {}, `${passed} / ${stations.length}`),
            h('td', {}, practice ? `${practice}곳` : '-'), h('td', {}, now));
    };
    env.mount(
        env.topbar('📋 이 기기의 반 진도표', () => env.go({ screen: 'welcome', tab: 'help' })),
        h('div', { class: 'card' },
            h('p', { class: 'small muted', style: 'margin:0 0 10px' }, '이 기기에 저장된 탐험가만 보여요. 다른 기기의 기록은 그 기기에서 확인하거나 학생의 역사 노트 진도 요약으로 확인하세요.'),
            profiles.length ? h('div', { class: 'roster-wrap' }, h('table', { class: 'roster' },
                h('caption', { class: 'sr-only' }, '이 기기의 탐험가별 진도'),
                h('thead', {}, h('tr', {}, ...['번호', '이름', '정거장 도장', '개념 도전 통과', '연습 통과', '지금 하는 곳'].map(t => h('th', { scope: 'col' }, t)))),
                h('tbody', {}, ...profiles.map(row)))) : h('p', {}, '아직 이 기기에 탐험가가 없어요.'),
            h('button', { class: 'btn btn-primary btn-small no-print', type: 'button', style: 'margin-top:12px', onclick: () => window.print() }, '🖨️ 인쇄하기 / PDF로 저장')),
    );
}
