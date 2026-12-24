// 🗺️ 탐험 지도와 단원 마무리 활동으로 가는 길
import { h, toast } from './dom.js';
import { extrasOf } from './storage.js';
import { units, stations } from '../content/quests.js';
import { timelines } from '../content/timeline.js';
import { inquiries } from '../content/inquiries.js';
import { STOPS } from './landing.js';
import { art } from './art.js';
import { whoName } from './names.js';
import { renderTimeline } from './extras/timeline.js';
import { dueItems, waitingCount } from './extras/review.js';
import { peopleCount, collectedCount } from './extras/people.js';
import { placeCount, visitedCount } from './extras/places.js';
import { renderWriting, writingFor } from './extras/writing.js';
import { renderInquiry } from './extras/inquiry.js';
import { renderMindmap, mindmapFor } from './extras/mindmap.js';

export function createMap(env) {
    const { mount, topbar, go, profile, persist, showCode, openAll, stationState, unitDone, allDone } = env;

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
        if (!Number.isInteger(env.ui().unit) || !inquiries.some(activity => activity.unit === env.ui().unit)) return go({ screen: 'map' });
        renderInquiry({ ...env, persist: () => persist(true) }, env.ui().unit, env.ui().id);
    }

    function renderMindmapScreen() {
        if (!Number.isInteger(env.ui().unit) || !mindmapFor(env.ui().unit) || !unitDone(env.ui().unit)) return go({ screen: 'map' });
        renderMindmap(env, env.ui().unit);
    }

    function renderWritingScreen() {
        const set = writingFor(env.ui().key);
        if (!set || !unitDone(set.unit)) return go({ screen: 'map' });
        renderWriting(env, env.ui().key, env.ui().opt);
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
        const tl = timelines.find(t => t.key === env.ui().key);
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

    return { renderMap, renderInquiryScreen, renderMindmapScreen, renderWritingScreen, renderTimelineScreen };
}
