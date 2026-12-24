// 📒 나의 역사 노트: 모은 유물과 내가 쓴 글, 진도 요약
import { h } from './dom.js';
import { extrasOf } from './storage.js';
import { units, stations } from '../content/quests.js';
import { timelines } from '../content/timeline.js';
import { people } from '../content/people.js';
import { inquiries } from '../content/inquiries.js';
import { questArtifacts, dexGrid } from './artifacts.js';
import { peopleCount, collectedCount } from './extras/people.js';
import { placeCount, visitedCount } from './extras/places.js';
import { writingView, writingFor } from './extras/writing.js';
import { inquiryView } from './extras/inquiry.js';

export function createNotes(env) {
    const { mount, topbar, go, profile } = env;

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

    return { renderNotes };
}
