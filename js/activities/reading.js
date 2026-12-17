// ② 이야기 카드: 짧은 글 읽기 → "다 읽었어요" → 확인 문제
import { h, rich, scrollTop } from '../dom.js';
import { art } from '../art.js';
import { speakButton, stopSpeaking } from '../tts.js';
import { retryChoice, nextButton, artBlock, focusActivity } from './common.js';
import { EASY } from '../../content/easy.js';
import { glossaryBox } from '../glossary.js';

const MIN_READ_MS = 2500; // 읽지 않고 바로 넘기지 않도록 잠깐 기다림
let easyOn = false; // 🌱 쉬운 말로 보기를 켜 두면 다음 카드에서도 계속 보여요

// 글이 어려운 친구를 위한 짧은 요약. 켜고 끌 수 있고, 본문은 그대로 남아요.
// 🧰 도움 상자: 쉬운 말 요약과 낱말 뜻을 한곳에 모아요(본문 위, 접힌 채로 시작)
function helpBox(card) {
    const easy = easyToggle(card.title);
    const gloss = glossaryBox(card.title, card.text);
    if (!easy && !gloss) return null;
    return h('div', { class: 'helpbox', role: 'group', 'aria-label': '도움 상자' },
        h('span', { class: 'helpbox-title small' }, '🧰 도움 상자'), easy, gloss);
}

export function easyToggle(title) {
    const lines = EASY[title];
    if (!lines) return null;
    const box = h('div', { class: 'easy-box', id: `easy-${Math.random().toString(36).slice(2, 8)}` },
        h('div', { class: 'row easy-label' }, h('span', { style: 'flex:1' }, '🌱 쉬운 말로 먼저 읽어요'), speakButton(lines.join(' '), '쉬운 말 읽어 주기')),
        h('ul', {}, ...lines.map(line => h('li', {}, line))));
    const btn = h('button', { class: 'btn btn-small easy-btn', type: 'button', 'aria-controls': box.id }, '');
    const sync = () => {
        box.hidden = !easyOn;
        btn.setAttribute('aria-expanded', String(easyOn));
        btn.textContent = easyOn ? '🌱 쉬운 말 접기' : '🌱 쉬운 말로 보기';
    };
    btn.addEventListener('click', () => { easyOn = !easyOn; sync(); });
    sync();
    return h('div', { class: 'easy-wrap' }, btn, box);
}

export function renderReading(root, stage, ctx) {
    // 중간에 나갔다 오면 읽던 카드부터(ctx.resumeAt)
    let index = Math.min(ctx.resumeAt || 0, stage.cards.length - 1);

    function showCard() {
        stopSpeaking();
        const card = stage.cards[index];
        const last = index === stage.cards.length - 1;
        const fullText = [card.title, ...card.text].join(' ');

        const checkSlot = h('div');
        // 잠깐 기다리는 동안 왜 못 누르는지 보여 줌(안내 글과 차오르는 막대)
        const readBtn = h('button', {
            class: 'btn btn-good btn-block reading-wait', type: 'button', disabled: true,
            style: `margin-top:14px;--read-ms:${MIN_READ_MS}ms`,
        }, '📖 천천히 읽어 보세요…');
        setTimeout(() => {
            readBtn.disabled = false;
            readBtn.classList.remove('reading-wait');
            readBtn.textContent = '✔ 다 읽었어요';
        }, MIN_READ_MS);
        readBtn.addEventListener('click', () => {
            readBtn.classList.add('hidden');
            checkSlot.append(h('div', { class: 'card card-accent', style: 'margin-top:16px' },
                h('div', { class: 'small muted', style: 'margin-bottom:4px' }, '✅ 확인 문제'),
                retryChoice({
                    question: card.check.q,
                    choices: card.check.choices,
                    onSolved: () => {
                        checkSlot.append(nextButton(last ? `${stage.title} 완료! 다음 단계로 ▶` : '다음 카드 ▶', () => {
                            if (last) ctx.done();
                            else { index++; ctx.savePos?.(index); showCard(); }
                        }));
                    },
                }),
            ));
            checkSlot.scrollIntoView({ behavior: 'smooth', block: 'start' });
        });

        root.replaceChildren(
            h('div', { class: 'card' },
                h('div', { class: 'row', style: 'margin-bottom:6px' },
                    h('span', { class: 'counter' }, `카드 ${index + 1} / ${stage.cards.length}`),
                    h('span', { class: 'spacer' }),
                    speakButton(fullText, '읽어 주기')),
                // 카드가 많은 정거장은 가운데에서 쉬어 가도 된다고 알려 줌
                stage.cards.length >= 6 && index === Math.floor(stage.cards.length / 2) ? h('p', { class: 'rest-note' }, '☕ 절반 왔어요! 여기서 쉬어도 괜찮아요. 다음에 이 자리부터 이어서 할 수 있어요.') : null,
                artBlock(card.art, art),
                h('h2', { class: 'center', style: 'margin-bottom:12px' }, card.title),
                helpBox(card),
                h('div', { class: 'story-text' }, ...card.text.map(p => h('p', {}, rich(p)))),
                readBtn,
                checkSlot,
            ),
        );
        scrollTop();
        // 읽어 주기 버튼이 제목보다 앞에 있으므로 카드의 시작부터 이어 가요.
        focusActivity(root, true);
    }

    showCard();
}

// 개념 도전에서 틀렸을 때 다시 볼 수 있는 요점 (확인 문제 없이 글만)
export function readingReview(stage) {
    return h('div', {},
        ...stage.cards.map(card => h('div', { class: 'card', style: 'margin-top:12px' },
            h('div', { class: 'row' }, h('h3', { style: 'flex:1' }, card.title), speakButton([card.title, ...card.text].join(' '))),
            h('div', { class: 'story-text' }, ...card.text.map(p => h('p', {}, rich(p)))),
        )),
    );
}
