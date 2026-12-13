// 📖 이야기 코너 카드: 정거장 완료 화면에서 읽는 교과서 코너 같은 이야기(선택 활동)
import { h } from './dom.js';
import { retryChoice } from './activities/common.js';
import { speakButton } from './tts.js';
import { STORIES } from '../content/stories.js';

export function storyCard(questId) {
    const story = STORIES[questId];
    if (!story) return null;
    const body = h('div', { hidden: true });
    const toggle = h('button', { class: 'btn btn-block', type: 'button', 'aria-expanded': 'false' }, `📖 ${story.title} 읽기`);
    toggle.addEventListener('click', () => {
        const open = body.hidden;
        body.hidden = !open;
        toggle.setAttribute('aria-expanded', String(open));
        if (open && !body.childElementCount) {
            body.append(
                h('div', { class: 'row', style: 'margin:10px 0 4px' }, h('h3', { style: 'flex:1' }, story.title), speakButton([story.title, ...story.text].join(' '))),
                h('div', { class: 'story-text' }, ...story.text.map(p => h('p', {}, p))),
                h('div', { class: 'card card-accent', style: 'margin-top:10px' },
                    h('div', { class: 'small muted', style: 'margin-bottom:4px' }, '✅ 생각해 봐요'),
                    retryChoice({ question: story.check.q, choices: story.check.choices, onSolved: () => {} })));
        }
    });
    return h('div', { class: 'card story-card' },
        h('div', { class: 'small story-kind' }, story.kind),
        toggle, body);
}
