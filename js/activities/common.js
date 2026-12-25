// 여러 활동에서 함께 쓰는 선택형 문제
import { h, rich, plain, shuffle } from '../dom.js';
import { speakButton } from '../tts.js';
import { tone } from '../tone.js';
import { hasPicture, fillPicture, creditLine } from '../picture.js';

const FAST_MS = 2000; // 이보다 빨리 고른 오답은 "찍은" 것으로 봄

export function feedbackBox(kind, title, body) {
    const text = h('div', { class: 'fb-text' },
        title ? h('div', { class: 'fb-title' }, title) : null,
        body ? h('div', {}, typeof body === 'string' ? rich(body) : body) : null);
    // 설명이 있으면 읽어 주기(글 읽기가 느린 학생도 혼자 해설을 들을 수 있게)
    const speak = body ? speakButton(() => text.textContent, '설명 읽기') : null;
    if (speak) speak.classList.add('fb-speak');
    return h('div', { class: `feedback ${kind}`, role: 'status' }, speak, text);
}

// choicesFrom: 보기 목록 요소. 주면 '문제 읽기'가 화면에 보이는 순서대로 보기도 읽어 줌
export function questionHead(text, choicesFrom = null) {
    const read = () => {
        const options = choicesFrom ? [...choicesFrom.querySelectorAll('.choice:not(.eliminated)')]
            .map((btn, i) => `${i + 1}번, ${btn.lastElementChild?.textContent || btn.textContent}`) : [];
        return [plain(text), ...options].join('. ');
    };
    return h('div', { class: 'row' },
        h('h3', { style: 'flex:1; min-width: 200px;' }, rich(text)),
        speakButton(read, '문제 읽기'),
    );
}

// 틀리면 그 선택지를 지우고 다시 고르게 하는 문제 (정답을 찾을 때까지)
// choices: [{ t, correct|good, fb }], onSolved(firstTry)
export function retryChoice({ question, choices, onSolved, twoCol = false }) {
    const wrap = h('div', { class: 'retry-choice' });
    const feedbackSlot = h('div');
    const list = h('div', { class: `choices${twoCol ? ' two-col' : ''}` });
    let shownAt = Date.now();
    let fastWrongs = 0;
    let wrongs = 0;
    const buttons = [];

    shuffle(choices).forEach(choice => {
        const isRight = !!(choice.correct || choice.good);
        const btn = h('button', { class: 'choice', type: 'button' }, h('span', { class: 'mark' }, '○'), h('span', {}, choice.t));
        btn.addEventListener('click', () => {
            const quick = Date.now() - shownAt < FAST_MS;
            if (isRight) {
                btn.classList.add('correct');
                btn.querySelector('.mark').textContent = '✅';
                buttons.forEach(b => { b.disabled = true; });
                feedbackSlot.replaceChildren(feedbackBox('good', wrongs === 0 ? tone('correct') : tone('found'), choice.fb));
                onSolved(wrongs === 0, feedbackSlot);
                return;
            }
            wrongs++;
            btn.classList.add('wrong');
            btn.querySelector('.mark').textContent = '✖';
            btn.disabled = true;
            fastWrongs = quick ? fastWrongs + 1 : 0;
            if (fastWrongs >= 2) {
                // 연달아 빠르게 틀리면 잠깐 멈추고 천천히 읽도록 안내
                fastWrongs = 0;
                buttons.forEach(b => { b.dataset.wasDisabled = b.disabled; b.disabled = true; });
                feedbackSlot.replaceChildren(feedbackBox('info', '⏳ 잠깐! 천천히 다시 읽어 볼까요?', choice.fb));
                setTimeout(() => {
                    buttons.forEach(b => { b.disabled = b.dataset.wasDisabled === 'true'; });
                    shownAt = Date.now();
                }, 3000);
            } else {
                feedbackSlot.replaceChildren(feedbackBox('bad', '🤔 다시 생각해 봐요', choice.fb));
                shownAt = Date.now();
            }
            wrap.classList.remove('shake'); void wrap.offsetWidth; wrap.classList.add('shake');
        });
        buttons.push(btn);
        list.append(btn);
    });

    wrap.append(questionHead(question, list), list, feedbackSlot);
    return wrap;
}

// 정답이 하나가 아닌 문제: 무엇을 골라도 결과를 보여 주고, 다른 생각도 눌러 볼 수 있음
// choices: [{ t, result }], onPicked: 처음 고른 뒤 한 번만
export function openChoice({ question, choices, onPicked }) {
    const slot = h('div');
    let picked = false;
    const buttons = shuffle(choices).map(choice => {
        const btn = h('button', { class: 'choice open-choice', type: 'button', 'aria-pressed': 'false' }, h('span', { class: 'mark' }, '💭'), h('span', {}, choice.t));
        btn.addEventListener('click', () => {
            buttons.forEach(b => b.setAttribute('aria-pressed', String(b === btn)));
            slot.replaceChildren(feedbackBox('info', '이 생각을 따라가 보면', choice.result));
            if (!picked) { picked = true; onPicked(); }
        });
        return btn;
    });
    const list = h('div', { class: 'choices' }, ...buttons);
    return h('div', { class: 'open-question' }, questionHead(question, list),
        h('p', { class: 'small muted', style: 'margin-top:4px' }, '정답이 하나로 정해져 있지 않아요. 마음이 가는 쪽을 고르고, 다른 생각도 눌러 봐요.'), list, slot);
}

export function nextButton(label, onClick, primary = true) {
    const btn = h('button', { class: `btn ${primary ? 'btn-primary' : ''} btn-block`, type: 'button', style: 'margin-top:16px' }, label);
    btn.addEventListener('click', onClick);
    return btn;
}

// 활동 안에서 카드·문제를 바꾸면 이전 버튼이 사라져 초점이 body로 빠져요.
// 새 내용의 제목을 읽게 하고, 다음 Tab도 새 활동 안에서 이어 가요.
let activityTitleNumber = 0;
export function focusActivity(root, fromStart = false) {
    if (!root.isConnected || document.querySelector('[role="dialog"]')) return;
    const heading = root.querySelector('h2, h3');
    const target = fromStart ? root : heading || root.querySelector('.score-big, .stamp, .scene') || root;
    if (fromStart && heading) {
        heading.id ||= `activity-title-${++activityTitleNumber}`;
        root.setAttribute('role', 'group');
        root.setAttribute('aria-labelledby', heading.id);
    }
    target.tabIndex = -1;
    target.focus({ preventScroll: true });
}

// 이야기 카드·장면 그림: 등록된 사진이나 그림 이름이면 그것을, 아니면 이모지
export function artBlock(artName, _arts, className = 'story-art') {
    if (hasPicture(artName)) {
        const box = fillPicture(h('div', { class: className }), artName);
        const credit = creditLine(artName);
        return credit ? h('div', {}, box, credit) : box;
    }
    return h('div', { class: className, 'aria-hidden': 'true' }, artName || '');
}

export const plainText = plain;
