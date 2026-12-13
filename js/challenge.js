// 🔥 도전 문제: 정거장을 마친 뒤 더 해 보고 싶은 친구가 고르는 생각 문제(선택 활동)
import { h } from './dom.js';
import { retryChoice, nextButton } from './activities/common.js';
import { CHALLENGE } from '../content/challenge.js';

export function challengeCard(questId, rec, save) {
    const items = CHALLENGE[questId];
    if (!items?.length) return null;
    const body = h('div');
    const intro = () => { const best = rec.challenge?.best; body.replaceChildren(
        h('p', { class: 'small muted', style: 'margin:4px 0 10px' },
            best != null ? `지난번에는 ${items.length}문제 중 ${best}문제를 한 번에 맞혔어요. 다시 도전해도 좋아요.`
                : '조금 더 생각해야 하는 문제예요. 풀지 않아도 도장에는 영향이 없어요.'),
        h('button', { class: 'btn btn-block challenge-start', type: 'button', onclick: () => ask(0, 0) }, best != null ? '🔥 다시 도전하기' : '🔥 도전 문제 풀어 보기')); };

    function ask(i, firstTry) {
        const item = items[i];
        const slot = h('div');
        body.replaceChildren(
            h('div', { class: 'counter', style: 'margin-bottom:8px' }, `도전 ${i + 1} / ${items.length}`),
            retryChoice({
                question: item.q, choices: item.choices,
                onSolved: right => {
                    const score = firstTry + (right ? 1 : 0);
                    slot.append(nextButton(i + 1 < items.length ? '다음 도전 ▶' : '결과 보기 ▶', () => (i + 1 < items.length ? ask(i + 1, score) : finish(score))));
                },
            }),
            slot);
    }

    function finish(score) {
        if (rec.challenge?.best == null || score > rec.challenge.best) {
            rec.challenge = { best: score, at: Date.now() };
            save();
        }
        body.replaceChildren(
            h('p', { class: 'challenge-result', role: 'status' },
                score === items.length ? `🏆 ${items.length}문제를 모두 한 번에 맞혔어요! 역사 탐정이 다 됐네요.`
                    : `🔥 ${items.length}문제 중 ${score}문제를 한 번에 맞혔어요. 풀이를 읽으며 생각을 넓혀 보세요.`),
            h('button', { class: 'btn btn-small', type: 'button', onclick: intro }, '↩ 처음 화면으로'));
    }

    intro();
    return h('div', { class: 'card challenge-card' },
        h('h3', {}, '🔥 도전 문제 ', h('span', { class: 'small muted' }, '(더 해 보고 싶은 친구만)')),
        body);
}
