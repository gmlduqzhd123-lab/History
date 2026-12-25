// ③ 생활 체험: 그 시대 아이가 되어 선택하며 하루를 보내는 이야기
import { h, rich, scrollTop } from '../dom.js';
import { art } from '../art.js';
import { speakButton, stopSpeaking } from '../tts.js';
import { retryChoice, openChoice, nextButton, artBlock, focusActivity } from './common.js';

export function renderAdventure(root, stage, ctx) {
    const learned = [];

    function showIntro() {
        stopSpeaking();
        root.replaceChildren(h('div', { class: 'card center' },
            artBlock(stage.intro.art, art),
            h('p', { class: 'scene' }, rich(stage.intro.text)),
            h('div', { class: 'row', style: 'justify-content:center' }, speakButton(stage.intro.text)),
            nextButton('이야기 시작하기 ▶', () => showStep(0)),
        ));
        scrollTop();
        focusActivity(root);
    }

    function showStep(i) {
        stopSpeaking();
        const step = stage.steps[i];
        const last = i === stage.steps.length - 1;
        const after = h('div');
        const solved = () => {
            learned.push(step.learned);
            after.append(nextButton(last ? '이야기 마무리 ▶' : '다음 장면 ▶', () => { if (last) showEnding(); else { ctx.savePos?.(i + 1); showStep(i + 1); } }));
        };
        root.replaceChildren(h('div', { class: 'card' },
            h('div', { class: 'row', style: 'margin-bottom:6px' },
                h('span', { class: 'counter' }, `장면 ${i + 1} / ${stage.steps.length}`),
                h('span', { class: 'spacer' }),
                speakButton(step.text, '장면 읽기')),
            stage.steps.length >= 6 && i === Math.floor(stage.steps.length / 2) ? h('p', { class: 'rest-note' }, '☕ 절반 왔어요! 여기서 쉬어도 괜찮아요. 다음에 이 자리부터 이어서 할 수 있어요.') : null,
            artBlock(step.art, art, 'scene-art'),
            h('p', { class: 'scene' }, rich(step.text)),
            // open: 정답이 하나가 아닌 장면. 무엇을 골라도 그 까닭과 결과를 살펴봄
            step.open ? openChoice({ question: step.ask, choices: step.choices, onPicked: solved })
                : retryChoice({ question: '어떻게 할까?', choices: step.choices, onSolved: solved }),
            after,
        ));
        scrollTop();
        focusActivity(root);
    }

    function showEnding() {
        stopSpeaking();
        root.replaceChildren(h('div', { class: 'card' },
            h('h2', { class: 'center' }, '📌 이야기로 알게 된 것'),
            h('ul', { class: 'learned' }, ...learned.map(t => h('li', {}, t))),
            h('p', { class: 'scene', style: 'margin-top:14px' }, rich(stage.ending)),
            nextButton(`${stage.title} 완료! 다음 단계로 ▶`, () => ctx.done()),
        ));
        scrollTop();
        focusActivity(root);
    }

    // 중간에 나갔다 오면 하던 장면부터. 앞 장면에서 알게 된 것도 마무리에 그대로 모음
    const resume = Math.min(ctx.resumeAt || 0, stage.steps.length - 1);
    if (resume > 0) {
        learned.push(...stage.steps.slice(0, resume).map(step => step.learned));
        showStep(resume);
    } else showIntro();
}
