// 선생님용 자료: 문제은행으로 만드는 인쇄용 단원 평가지와 이 기기의 반 진도표
import { h, shuffle, plain } from './dom.js';
import { units, stations, questOrder, avatars } from '../content/quests.js';
import { decodeProgress } from './code.js';
import { isLocked } from './lock.js';
import { hasTeacherLock } from './teacher-lock.js';
import { timelines } from '../content/timeline.js';
import { MINDMAPS } from '../content/mindmaps.js';
import { TEXTBOOK, pagesFor } from '../content/textbook.js';

const CIRCLED = ['①', '②', '③', '④', '⑤'];
const masteryQuestions = station => station.quest.stages.find(s => s.type === 'mastery')
    .questions.filter(q => q.type === 'choice' || q.type === 'ox');

// 개념이 고르게 섞이도록 개념마다 돌아가며 한 문제씩 뽑음
export function pickWorksheet(stationList, count, avoid = new Set()) {
    const byConcept = [];
    stationList.forEach(station => {
        const groups = {};
        masteryQuestions(station).forEach(q => { (groups[`${station.id}:${q.concept}`] ||= []).push(q); });
        // B형을 만들 때는 A형에 나온 문제를 뒤로 미뤄 되도록 다른 문제가 나오게 함
        Object.values(groups).forEach(list => byConcept.push([...shuffle(list.filter(q => !avoid.has(q))), ...shuffle(list.filter(q => avoid.has(q)))]));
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

const ORDER_MARKS = ['㉠', '㉡', '㉢', '㉣'];
const pickOne = (list, avoid) => { const fresh = list.filter(x => !avoid.has(x)); const pool = fresh.length ? fresh : list; return pool[Math.floor(Math.random() * pool.length)]; };

// 생각하는 문제: 분류하기 1, 연표 순서 1, 서술형(문장 틀) 1
export function pickExtras(stationList, avoid = new Set()) {
    const sorts = stationList.flatMap(st => st.quest.stages.find(s => s.type === 'mastery').questions.filter(q => q.type === 'sort'));
    const sortQ = sorts.length ? pickOne(sorts, avoid) : null;
    const sort = sortQ ? { q: sortQ, items: shuffle(sortQ.items).slice(0, 4) } : null;
    const unitIndexes = [...new Set(stationList.map(st => units.findIndex(u => u.stations.includes(st))))];
    const line = timelines.find(t => t.unit === unitIndexes[0]);
    let order = null;
    if (line) {
        // 범위가 정거장 하나면 연표에서 연속한 사건 4개, 단원이면 고르게 4개
        const events = line.events;
        const start = Math.floor(Math.random() * Math.max(1, events.length - 3));
        const chosen = stationList.length === 1 ? events.slice(start, start + 4)
            : shuffle(events.map((e, i) => i)).slice(0, 4).sort((a, b) => a - b).map(i => events[i]);
        const shown = shuffle(chosen);
        order = { shown, answer: chosen.map(e => ORDER_MARKS[shown.indexOf(e)]) };
    }
    const frames = stationList.flatMap(st => st.quest.stages.find(s => s.type === 'summary').frames.map(f => ({ station: st, frame: f })));
    const writing = frames.length ? pickOne(frames, avoid) : null;
    // 단원 전체 범위면 생각 그물 한 가지를 빈칸 문제로(단원 마무리 활동과 같은 내용)
    let mindmap = null;
    const whole = units.findIndex(u => u.stations.length === stationList.length && u.stations.every(st => stationList.includes(st)));
    const map = whole >= 0 && MINDMAPS.find(m => m.unit === whole);
    if (map) {
        const branch = pickOne(map.branches, avoid);
        avoid.add(branch);
        const answers = branch.lines.map(line => line.match(/\[([^\]]+)\]/)[1]);
        mindmap = { branch, answers, bank: shuffle([...answers, ...map.extra.slice(0, 2)]) };
    }
    if (sortQ) avoid.add(sortQ);
    if (writing) avoid.add(writing);
    return { sort, order, writing, mindmap };
}

function extrasView(extras, startNo) {
    const out = [];
    let n = startNo;
    if (extras.sort) {
        const { q, items } = extras.sort;
        out.push(h('li', { value: String(n++) },
            h('p', { class: 'ws-q' }, `${plain(q.q)} (${q.buckets.join(' / ')} 중에서 골라 쓰세요.)`),
            h('ul', { class: 'ws-sort' }, ...items.map(item => h('li', {}, `${item.t}  →  ( ____________ )`)))));
    }
    if (extras.order) {
        out.push(h('li', { value: String(n++) },
            h('p', { class: 'ws-q' }, '다음 일을 일어난 순서대로 기호를 쓰세요.'),
            h('ul', { class: 'ws-sort' }, ...extras.order.shown.map((e, i) => h('li', {}, `${ORDER_MARKS[i]} ${e.t}`))),
            h('p', { class: 'ws-ox' }, '(      ) → (      ) → (      ) → (      )')));
    }
    if (extras.mindmap) {
        const { branch, bank } = extras.mindmap;
        out.push(h('li', { value: String(n++) },
            h('p', { class: 'ws-q' }, `생각 그물 「${branch.title}」의 빈칸에 알맞은 말을 낱말 상자에서 골라 쓰세요.`),
            h('p', { class: 'small' }, `낱말 상자: ${bank.join(' · ')}`),
            h('ul', { class: 'ws-sort' }, ...branch.lines.map(line => h('li', {}, line.replace(/\[[^\]]+\]/, '( ____________ )'))))));
    }
    if (extras.writing) {
        const sentence = extras.writing.frame.parts.map(part => (typeof part === 'string' ? part : ' ________________ ')).join('');
        out.push(h('li', { value: String(n++) },
            h('p', { class: 'ws-q' }, '빈칸에 알맞은 말을 넣어 문장을 완성하세요. (서술형)'),
            h('p', { class: 'ws-write' }, sentence)));
    }
    return out;
}

function extrasKey(extras, startNo) {
    const out = [];
    let n = startNo;
    if (extras.sort) out.push(h('li', { value: String(n++) }, h('b', {}, extras.sort.items.map(item => `${item.t} → ${extras.sort.q.buckets[item.b]}`).join(' / '))));
    if (extras.order) out.push(h('li', { value: String(n++) }, h('b', {}, extras.order.answer.join(' → ')), ` — ${extras.order.shown.map(e => `${e.t}: ${e.year}`).join(', ')}`));
    if (extras.mindmap) out.push(h('li', { value: String(n++) }, h('b', {}, extras.mindmap.answers.join(' / '))));
    if (extras.writing) out.push(h('li', { value: String(n++) }, h('b', {}, '예시 답: '), extras.writing.frame.example, ' (핵심어가 들어가면 맞은 것으로 봐요)'));
    return out;
}

// 지금 보고 있는 평가지의 문제. 정답지·A·B형 같은 보기 설정만 바꾸면 그대로 두고,
// 범위·문항 수를 바꾸거나 '다시 뽑기'를 눌렀을 때만 새로 뽑음
let sheet = null;
function sheetFor(key, stationList, count) {
    if (sheet?.key !== key) sheet = { key, used: new Set(), versions: [] };
    // B형은 처음 필요할 때 A형과 겹치지 않게 뽑음
    return index => {
        while (sheet.versions.length <= index) {
            const items = pickWorksheet(stationList, count, sheet.used);
            items.forEach(item => sheet.used.add(item.q));
            sheet.versions.push({ items, extras: pickExtras(stationList, sheet.used) });
        }
        return sheet.versions[index];
    };
}

// env: { mount, topbar, go, ui }
export function renderWorksheet(env) {
    const ui = env.ui();
    const scope = ui.scope || 'u0';
    const count = Number(ui.count) || 10;
    const withKey = ui.answers !== false;
    const stationList = scope.startsWith('u') ? units[Number(scope.slice(1))].stations : stations.filter(s => s.id === scope);
    const title = scope.startsWith('u') ? units[Number(scope.slice(1))].title : stationList[0].name;
    const withExtras = ui.extras !== false;
    const ab = ui.ab === true;
    const set = patch => env.go({ ...ui, ...patch, keepScroll: true });
    const version = sheetFor(`${scope}|${count}|${ui.seed || 0}`, stationList, count);
    const versions = (ab ? ['A', 'B'] : ['']).map((label, i) => ({ label, items: version(i).items, extras: withExtras ? version(i).extras : null }));

    const scopeSelect = h('select', { class: 'ws-select', 'aria-label': '범위', onchange: e => set({ scope: e.target.value }) },
        ...units.map((u, i) => h('option', { value: `u${i}`, selected: scope === `u${i}` }, `단원 ${i + 1} · ${u.title}`)),
        ...stations.map(s => h('option', { value: s.id, selected: scope === s.id }, `정거장 · ${s.name}${TEXTBOOK.pages[s.id] ? ` (${TEXTBOOK.pages[s.id]})` : ''}`)));
    const countSelect = h('select', { class: 'ws-select', 'aria-label': '문항 수', onchange: e => set({ count: Number(e.target.value) }) },
        ...[10, 15, 20].map(n => h('option', { value: String(n), selected: count === n }, `${n}문항`)));
    const keyBox = h('input', { type: 'checkbox', checked: withKey, onchange: e => set({ answers: e.target.checked }) });
    const extrasBox = h('input', { type: 'checkbox', checked: withExtras, onchange: e => set({ extras: e.target.checked }) });
    const abBox = h('input', { type: 'checkbox', checked: ab, onchange: e => set({ ab: e.target.checked }) });

    env.mount(
        env.topbar('🖨️ 단원 평가지', () => env.go({ screen: 'teacher' })),
        h('div', { class: 'card no-print ws-controls' },
            h('p', { class: 'small muted', style: 'margin:0 0 10px' }, '앱의 개념 도전 문제은행에서 개념이 고르게 섞이도록 뽑아요. 인쇄하거나 PDF로 저장해 수업에 쓰세요.'),
            h('div', { class: 'row' }, scopeSelect, countSelect,
                h('label', { class: 'ws-check' }, keyBox, ' 정답지 함께 인쇄'),
                h('label', { class: 'ws-check' }, extrasBox, ' 생각하는 문제(분류·연표·생각 그물·서술형) 넣기'),
                h('label', { class: 'ws-check' }, abBox, ' A·B형 두 가지 만들기')),
            h('div', { class: 'row', style: 'margin-top:12px' },
                h('button', { class: 'btn btn-small', type: 'button', onclick: () => set({ seed: Date.now() }) }, '🔁 다른 문제로 다시 뽑기'),
                h('button', { class: 'btn btn-primary btn-small', type: 'button', onclick: () => window.print() }, '🖨️ 인쇄하기 / PDF로 저장'))),
        ...versions.map(({ label, items, extras }) => h('article', { class: 'worksheet', 'aria-label': `단원 평가지${label ? ` ${label}형` : ''} 미리 보기` },
            h('header', { class: 'ws-head' },
                h('h2', {}, `역사 탐험 퀘스트 단원 평가${label ? ` (${label}형)` : ''} — ${title}`),
                pagesFor(stationList.map(st => st.id)) ? h('p', { class: 'ws-pages small' }, `교과서: ${TEXTBOOK.name} ${pagesFor(stationList.map(st => st.id))}`) : null,
                h('p', { class: 'ws-name' }, '5학년 ____반 ____번  이름: ______________')),
            h('ol', { class: 'ws-list' }, ...items.map(({ q, options }) => h('li', {},
                h('p', { class: 'ws-q' }, plain(q.q)),
                q.type === 'ox'
                    ? h('p', { class: 'ws-ox' }, '( O / X )')
                    : h('ol', { class: 'ws-options' }, ...options.map((t, i) => h('li', {}, `${CIRCLED[i]} ${t}`))))),
                ...(extras ? extrasView(extras, items.length + 1) : [])),
            withKey ? h('section', { class: 'ws-key' },
                h('h3', {}, `정답과 해설${label ? ` (${label}형)` : ''}`),
                h('ol', {}, ...items.map(({ q, options, answer }) => h('li', {},
                    h('b', {}, q.type === 'ox' ? options[answer] : `${CIRCLED[answer]} ${options[answer]}`),
                    ` — ${plain(q.explain)}`)),
                    ...(extras ? extrasKey(extras, items.length + 1) : []))) : null)),
    );
}

// 이 기기의 반 진도표 (공용 태블릿에서 선생님이 한눈에 확인·인쇄)
const CODES_KEY = 'history-quest:roster-codes';
const readCodes = () => { try { return localStorage.getItem(CODES_KEY) || ''; } catch { return ''; } };
const writeCodes = text => { try { localStorage.setItem(CODES_KEY, text); } catch { /* 이번 화면에서만 보여요 */ } };

// 한 줄에 하나: "이름 코드" 또는 코드만. 코드는 XXXXX-XXXXX(붙여 써도 됨)
export function parseCodes(text) {
    const rows = [];
    const bad = [];
    for (const raw of String(text).split(/\n/)) {
        const line = raw.trim();
        if (!line) continue;
        const match = line.match(/([0-9A-Za-z]{5})\s*-?\s*([0-9A-Za-z]{5})(?![0-9A-Za-z])/);
        const decoded = match && decodeProgress(match[1] + match[2], questOrder, avatars);
        if (!decoded) { bad.push(line); continue; }
        const name = line.replace(match[0], '').replace(/[,:\t]+/g, ' ').trim();
        rows.push({ ...decoded, name: name || '', fromCode: true });
    }
    return { rows, bad };
}

// 기기 안 탐험가들의 복습 상자(개념 도전에서 첫 시도에 틀리고 아직 다시 맞히지 못한 개념)를 모아 많이 틀린 순서로
export function misconceptions(profiles, limit = 5) {
    const counts = new Map();
    for (const p of profiles) {
        for (const item of Object.values(p.extras?.review || {})) {
            if (!item?.q || !item?.c) continue;
            const key = `${item.q}|${item.c}`;
            counts.set(key, (counts.get(key) || 0) + 1);
        }
    }
    return [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, limit).map(([key, count]) => {
        const [questId, concept] = key.split('|');
        const station = stations.find(s => s.id === questId);
        const sample = station?.quest.stages.find(s => s.type === 'mastery').questions.find(q => q.concept === concept);
        return { station, concept, count, sample: sample ? plain(sample.q) : concept, explain: sample ? plain(sample.explain) : '' };
    });
}

export function renderRoster(env) {
    const local = Object.values(env.profiles());
    let codeText = readCodes();
    const byNumber = (a, b) => a.number - b.number || (a.name || '').localeCompare(b.name || '', 'ko');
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
            h('td', {}, p.fromCode ? '(코드에 없음)' : practice ? `${practice}곳` : '-'), h('td', {}, now),
            h('td', {}, p.fromCode ? '이어하기 코드' : '이 기기'),
            h('td', {}, !p.fromCode && isLocked(p) ? h('button', {
                class: 'btn btn-small', type: 'button', 'aria-label': `${p.number}번 ${p.name || ''} 그림 비밀번호 풀기`,
                onclick: async () => {
                    if (!confirm(`${p.number}번 ${p.name || ''} 탐험가의 그림 비밀번호를 풀까요?\n학생이 새로 정할 수 있어요.`)) return;
                    delete p.lock;
                    if (await env.persist() !== false) { env.toast('🔓 그림 비밀번호를 풀었어요.'); draw(); }
                },
            }, '🔓 풀기') : '-'));
    };
    const tableSlot = h('div');
    const posterSlot = h('div', { class: 'poster' });
    const badSlot = h('div', { 'aria-live': 'polite' });
    const draw = () => {
        const { rows, bad } = parseCodes(codeText);
        const all = [...local, ...rows].sort(byNumber);
        tableSlot.replaceChildren(all.length ? h('div', { class: 'roster-wrap', tabindex: '0', role: 'region', 'aria-label': '진도표 (옆으로 밀어 보기)' }, h('table', { class: 'roster' },
            h('caption', { class: 'sr-only' }, '탐험가별 진도'),
            h('thead', {}, h('tr', {}, ...['번호', '이름', '정거장 도장', '개념 도전 통과', '연습 통과', '지금 하는 곳', '기록', '그림 비밀번호'].map(t => h('th', { scope: 'col' }, t)))),
            h('tbody', {}, ...all.map(row)))) : h('p', {}, '아직 이 기기에 탐험가가 없어요. 아래에 학생들의 이어하기 코드를 붙여 넣으면 반 전체 표를 만들 수 있어요.'));
        posterSlot.replaceChildren(stampPoster(all));
        badSlot.replaceChildren(bad.length ? h('p', { class: 'feedback bad small' }, `읽지 못한 줄 ${bad.length}개: ${bad.slice(0, 3).join(' / ')}${bad.length > 3 ? ' …' : ''} — 코드를 다시 확인해 주세요.`) : '');
    };
    const area = h('textarea', { class: 'roster-codes', rows: '6', 'aria-label': '이어하기 코드 붙여 넣기', placeholder: '한 줄에 한 명씩 적어요. 예)\n김하늘 ABCDE-FGHIJ\nKLMNP-QRSTU' }, codeText);
    area.addEventListener('input', () => { codeText = area.value; writeCodes(codeText); draw(); });
    const report = misconceptions(local);
    draw();
    env.mount(
        env.topbar('📋 반 진도표', () => env.go({ screen: 'teacher' })),
        h('div', { class: 'card' },
            h('p', { class: 'small muted', style: 'margin:0 0 10px' }, '이 기기에 저장된 탐험가와, 아래에 붙여 넣은 이어하기 코드의 진도를 한 표로 보여 줘요. 서버로 보내지 않아요.'),
            tableSlot,
            local.some(isLocked) && !hasTeacherLock() ? h('p', { class: 'small muted no-print', style: 'margin-top:8px' }, '🔐 선생님 화면 맨 아래에서 선생님 비밀번호를 정해 두면, 학생이 여기서 친구의 그림 비밀번호를 풀 수 없어요.') : null,
            h('button', { class: 'btn btn-primary btn-small no-print', type: 'button', style: 'margin-top:12px', onclick: () => window.print() }, '🖨️ 인쇄하기 / PDF로 저장')),
        h('div', { class: 'card poster-card', id: 'class-poster' },
            h('h2', { style: 'margin-bottom:6px' }, '🏅 학급 도장판'),
            h('p', { class: 'small muted no-print', style: 'margin:0 0 8px' }, '교실에 붙일 수 있는 진도 포스터예요. 이 기기 탐험가와 붙여 넣은 코드가 함께 나와요.'),
            posterSlot,
            h('button', { class: 'btn btn-primary btn-small no-print', type: 'button', style: 'margin-top:10px', onclick: printPoster }, '🖨️ 도장판만 인쇄하기')),
        h('div', { class: 'card no-print' },
            h('h2', { style: 'margin-bottom:6px' }, '🧾 이어하기 코드로 반 전체 모으기'),
            h('p', { class: 'small muted', style: 'margin:0 0 8px' }, '학생들이 공책에 적은 코드를 모아 붙여 넣으세요(채팅·설문 응답을 그대로 붙여도 코드만 찾아 읽어요). 코드에는 번호·캐릭터·도장 진도만 담겨 있어요. 붙여 넣은 내용은 이 기기에만 남아요.'),
            area, badSlot,
            h('button', { class: 'btn btn-small', type: 'button', style: 'margin-top:8px', onclick: () => { codeText = ''; area.value = ''; writeCodes(''); draw(); } }, '🧹 붙여 넣은 코드 지우기')),
        h('div', { class: 'card' },
            h('h2', { style: 'margin-bottom:6px' }, '🧠 많이 헷갈린 개념 TOP 5'),
            h('p', { class: 'small muted', style: 'margin:0 0 8px' }, '이 기기 탐험가들의 복습 상자(개념 도전에서 처음에 틀리고 아직 다시 맞히지 못한 개념)를 모았어요. 다시 가르칠 곳을 고를 때 참고하세요.'),
            report.length ? h('ol', { class: 'misconceptions' }, ...report.map(item => h('li', {},
                h('b', {}, `${item.station?.emoji || ''} ${item.station?.name || ''}`), ` — ${item.count}명`,
                h('div', { class: 'small' }, `예) ${item.sample}`),
                item.explain ? h('div', { class: 'small muted' }, `핵심: ${item.explain}`) : null)))
                : h('p', {}, '아직 모인 기록이 없어요. 학생들이 개념 도전을 풀면 여기에 쌓여요.')),
    );
    if (env.ui?.().poster) requestAnimationFrame(() => document.getElementById('class-poster')?.scrollIntoView({ block: 'start' }));
}

// 🏅 학급 도장판: 번호순으로 정거장마다 도장(✔)을 찍은 표
function stampPoster(list) {
    if (!list.length) return h('p', { class: 'small muted' }, '아직 탐험가가 없어요.');
    return h('div', { class: 'roster-wrap', tabindex: '0', role: 'region', 'aria-label': '학급 도장판 (옆으로 밀어 보기)' },
        h('table', { class: 'stamp-poster' },
            h('caption', { class: 'sr-only' }, '학급 도장판'),
            h('thead', {}, h('tr', {}, h('th', { scope: 'col' }, '번호'), h('th', { scope: 'col' }, '이름'),
                ...stations.map(s => h('th', { scope: 'col', title: s.name }, h('span', { 'aria-hidden': 'true' }, s.emoji), h('span', { class: 'sr-only' }, s.name))))),
            h('tbody', {}, ...list.map(p => h('tr', {}, h('td', {}, String(p.number)), h('td', {}, p.name || '-'),
                ...stations.map(s => h('td', { class: 'stamp-cell' }, p.quests?.[s.id]?.done ? '🏅' : '')))))));
}

function printPoster() {
    document.body.classList.add('print-poster-only');
    const done = () => { document.body.classList.remove('print-poster-only'); window.removeEventListener('afterprint', done); };
    window.addEventListener('afterprint', done);
    window.print();
    setTimeout(done, 1500);
}
