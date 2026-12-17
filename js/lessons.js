// 📚 교과서 차시로 찾기: 수업 시간에 "오늘 배운 곳"을 앱에서 바로 찾아가요.
import { h, rich } from './dom.js';
import { units, stations } from '../content/quests.js';
import { LESSONS, TEXTBOOK } from '../content/textbook.js';

// 수업 시간에 "오늘 배운 곳"을 바로 찾아가요. 마친 곳은 그 이야기 카드부터 복습하고, 아직이면 정거장을 시작해요.
function openLesson(env, lesson) {
    const index = stations.findIndex(s => s.id === lesson.station);
    const station = stations[index];
    const state = env.stationState(station, index);
    const rec = env.profile().quests[station.id];
    const readingIndex = station.quest.stages.findIndex(s => s.type === 'reading');
    if (state === 'done' || (rec?.stage ?? 0) > readingIndex) return env.go({ screen: 'quest', questId: station.id, replay: true, stageIndex: readingIndex, cardAt: lesson.card });
    if (state === 'open') return env.go({ screen: 'quest', questId: station.id, replay: false });
    return env.toast(`🔒 「${station.name}」은 앞 정거장에서 도장을 받으면 열려요.`);
}

export function renderLessons(env) {
    env.mount(
        env.topbar('📚 교과서 차시로 찾기', () => env.go({ screen: 'map' }), '🗺️ 지도', { narrow: true }),
        h('div', { class: 'card card-accent' },
            h('p', {}, rich(`**${TEXTBOOK.name}** 교과서의 차시예요. 오늘 배운 차시를 누르면 앱에서 같은 내용을 찾아가요.`)),
            h('p', { class: 'small muted', style: 'margin-top:4px' }, '마친 정거장은 그 이야기 카드부터 복습하고(기록은 그대로), 아직 하지 않은 정거장은 처음부터 시작해요.')),
        ...units.map((unit, u) => h('section', { class: 'card lesson-unit' },
            h('h2', { style: 'margin-bottom:8px' }, `📚 ${unit.title}`),
            h('div', { class: 'stack' }, ...LESSONS.filter(l => l.unit === u).map(lesson => {
                const index = stations.findIndex(s => s.id === lesson.station);
                const state = env.stationState(stations[index], index);
                return h('button', {
                    class: `btn btn-block lesson-btn${state === 'locked' ? ' locked' : ''}`, type: 'button',
                    'aria-disabled': state === 'locked' ? 'true' : null,
                    onclick: () => openLesson(env, lesson),
                }, h('span', { class: 'lesson-n' }, lesson.n), h('span', { class: 'lesson-title' }, lesson.title),
                    h('span', { class: 'small muted lesson-meta' }, `${lesson.pages} · ${state === 'done' ? '✔ 복습' : state === 'locked' ? '🔒' : '▶'} ${stations[index].name}`));
            })))),
    );
}

