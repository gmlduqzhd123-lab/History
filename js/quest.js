// 🧭 정거장(퀘스트) 진행과 마무리 화면
import { h } from './dom.js';
import { questRecord } from './storage.js';
import { setCalm, tone } from './tone.js';
import { stations } from '../content/quests.js';
import { questArtifacts, dexGrid } from './artifacts.js';
import { challengeCard } from './challenge.js';
import { storyCard } from './story.js';
import { updateReview } from './extras/review.js';
import { renderDetective } from './activities/detective.js';
import { renderReading } from './activities/reading.js';
import { renderAdventure } from './activities/adventure.js';
import { renderMastery } from './activities/mastery.js';
import { renderSummary } from './activities/summary.js';

const renderers = {
    detective: renderDetective,
    reading: renderReading,
    adventure: renderAdventure,
    mastery: renderMastery,
    summary: renderSummary,
};

export function createQuest(env) {
    const { mount, topbar, go, profile, persist, showCode, stationState } = env;

    function renderQuest() {
        const station = stations.find(s => s.id === env.ui().questId);
        const quest = station?.quest;
        if (!quest) return go({ screen: 'map' });
        const rec = questRecord(profile(), quest.id);
        setCalm(quest.calm);
        if (!rec.done && rec.stage >= quest.stages.length) { rec.done = true; persist(); }
        const stageIndex = env.ui().replay ? env.ui().stageIndex ?? 0 : Math.min(rec.stage, quest.stages.length);

        const stepsBar = h('div', { class: 'steps', role: 'group', 'aria-label': '퀘스트 단계' }, ...quest.stages.map((s, i) => h('span', {
            class: `step ${i < stageIndex || (rec.done && !env.ui().replay) ? 'done' : i === stageIndex ? 'now' : ''}`,
        }, h('span', { 'aria-hidden': 'true' }, i < stageIndex ? '✔' : s.emoji), h('span', { class: 'step-name' }, s.title))));

        mount(topbar(`${quest.emoji} ${quest.title}`, () => go({ screen: 'map' }), '🗺️ 지도', { narrow: true }),
            h('p', { class: 'quest-name' }, `${quest.emoji} ${quest.title}`), stepsBar);

        if (rec.done && !env.ui().replay) return renderQuestComplete(quest, rec);

        const stage = quest.stages[stageIndex];
        const content = h('div');
        // 단계 중간(카드·유물·장면)에서 나갔다 오면 그 자리부터 이어서
        // 교과서 차시 바로가기(복습)는 env.ui().cardAt 의 이야기 카드부터 보여 줌
        const resumeAt = env.ui().replay && Number.isInteger(env.ui().cardAt) && stage.type === 'reading' ? env.ui().cardAt
            : !env.ui().replay && rec.pos?.stage === stageIndex && Number.isInteger(rec.pos.i) ? rec.pos.i : 0;
        mount(
            h('div', { class: 'stage-head' },
                h('span', { class: 'emoji', 'aria-hidden': 'true' }, stage.emoji),
                h('div', {}, h('h2', {}, stage.title), h('div', { class: 'stage-goal' }, stage.goal))),
            env.ui().replay ? h('div', { class: 'feedback info', style: 'margin:0 0 12px' }, '🔁 복습 중이에요. 도장과 기록은 그대로 남아 있어요.') : null,
            resumeAt > 0 ? h('div', { class: 'feedback info resume-note', style: 'margin:0 0 12px' }, '📌 지난번에 하던 곳부터 이어서 해요.') : null,
            content,
        );

        let completing = false;
        const ctx = {
            record: env.ui().replay ? { ...rec, notes: [...rec.notes] } : rec, // 복습 중에는 기록을 바꾸지 않음
            readingStage: quest.stages.find(s => s.type === 'reading'),
            resumeAt,
            savePos: i => {
                if (env.ui().replay || profile()?.quests[quest.id] !== rec) return;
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
                return env.ui().replay ? true : persist();
            },
            done: async () => {
                if (completing || profile()?.quests[quest.id] !== rec) return;
                completing = true;
                if (env.ui().replay) {
                    const next = stageIndex + 1;
                    return go(next < quest.stages.length ? { ...env.ui(), stageIndex: next } : { screen: 'quest', questId: quest.id, replay: false });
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
                h('h2', {}, env.ui().justFinished ? tone('questDone') : tone('questDoneAgain')),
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
                h('details', { class: 'card dex-details', open: env.ui().justFinished ? true : null },
                    h('summary', {}, h('h3', { style: 'display:inline' }, tone('dexTitle'))),
                    h('div', { style: 'margin-top:10px' }, dexGrid(found, true)))),
            h('div', { class: 'stack', style: 'margin-top:16px' },
                h('button', { class: 'btn btn-block', type: 'button', onclick: () => go({ screen: 'quest', questId: quest.id, replay: true, stageIndex: 0 }) }, '🔁 처음부터 다시 복습하기'),
                h('button', { class: 'btn btn-block', type: 'button', onclick: () => go({ screen: 'map' }) }, '🗺️ 지도로 돌아가기')),
        );
    }

    return { renderQuest };
}
