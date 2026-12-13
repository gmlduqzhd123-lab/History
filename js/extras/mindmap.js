// 🕸️ 생각 그물: 단원 마무리. 가지마다 빈칸에 낱말 상자의 낱말을 골라 넣고 한꺼번에 확인해요.
import { h, shuffle, scrollTop } from '../dom.js';
import { feedbackBox } from '../activities/common.js';
import { extrasOf } from '../storage.js';
import { MINDMAPS } from '../../content/mindmaps.js';

export const mindmapFor = unit => MINDMAPS.find(m => m.unit === unit);
const BLANK = /\[([^\]]+)\]/;
export const answersOf = map => map.branches.flatMap(b => b.lines.map(line => line.match(BLANK)?.[1]).filter(Boolean));

export function renderMindmap(env, unit) {
    const map = mindmapFor(unit);
    const store = extrasOf(env.profile());
    const bank = shuffle([...answersOf(map), ...map.extra]);
    const selects = [];
    const branchCards = map.branches.map(branch => h('div', { class: 'mm-branch' },
        h('h3', {}, branch.title),
        h('ul', {}, ...branch.lines.map(line => {
            const [before, after] = line.split(BLANK).filter((_, i) => i !== 1);
            const answer = line.match(BLANK)[1];
            const select = h('select', { class: 'mm-select', 'aria-label': `${branch.title}: ${line.replace(BLANK, '빈칸')}` },
                h('option', { value: '' }, '― 고르기 ―'), ...bank.map(word => h('option', { value: word }, word)));
            select.dataset.answer = answer;
            select.addEventListener('change', () => { select.classList.remove('right', 'wrong'); select.removeAttribute('aria-invalid'); });
            selects.push(select);
            return h('li', {}, before, select, after);
        }))));
    const result = h('div', { 'aria-live': 'polite' });
    const check = () => {
        let right = 0;
        let empty = 0;
        for (const select of selects) {
            if (!select.value) { empty++; select.classList.remove('right', 'wrong'); continue; }
            const ok = select.value === select.dataset.answer;
            if (ok) right++;
            select.classList.toggle('right', ok);
            select.classList.toggle('wrong', !ok);
            select.setAttribute('aria-invalid', String(!ok));
        }
        if (empty) return result.replaceChildren(feedbackBox('info', `👆 빈칸 ${empty}개를 더 채워 주세요.`, ''));
        const all = right === selects.length;
        if (all && !store.mindmaps[unit]) { store.mindmaps[unit] = { done: true, at: Date.now() }; env.persist(); }
        result.replaceChildren(all
            ? feedbackBox('good', `🕸️ 생각 그물 완성! ${selects.length}칸을 모두 맞혔어요.`, '단원 평가 전에 이 그물을 한 번 더 떠올려 보세요.')
            : feedbackBox('bad', `${selects.length}칸 중 ${right}칸을 맞혔어요.`, '빨간 칸을 다시 골라 보세요. 이야기 카드를 떠올리면 도움이 돼요.'));
    };
    env.mount(
        env.topbar('🕸️ 생각 그물', () => env.go({ screen: 'map' }), '🗺️ 지도', { narrow: true }),
        h('div', { class: 'card card-accent' },
            h('h2', {}, `🕸️ ${map.center}`),
            h('p', { class: 'small muted', style: 'margin-top:6px' }, '가지마다 빈칸에 알맞은 낱말을 골라 생각 그물을 완성해요. 낱말 상자에는 이 단원과 상관없는 낱말도 섞여 있어요.'),
            store.mindmaps[unit] ? h('p', { class: 'small' }, '✔ 이미 완성한 적이 있어요. 다시 해 봐도 좋아요.') : null),
        h('div', { class: 'card' },
            h('div', { class: 'mm-bank', 'aria-label': '낱말 상자' }, h('b', {}, '🧺 낱말 상자: '), bank.join(' · ')),
            h('div', { class: 'mm-grid' }, ...branchCards),
            h('button', { class: 'btn btn-primary btn-block', type: 'button', style: 'margin-top:14px', onclick: check }, '✔ 확인하기'),
            result),
    );
    scrollTop();
}
