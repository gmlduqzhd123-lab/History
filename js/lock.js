// 🔒 그림 비밀번호(선택): 공용 태블릿에서 친구가 내 기록을 열지 못하게 그림 4개를 차례로 눌러 들어가요.
// 학생끼리 기록을 함부로 열지 않게 하는 가벼운 잠금이에요(기기 자체의 보안은 아니에요).
// 잊어버리면 선생님 화면의 반 진도표에서 풀 수 있어요.
import { h, modal } from './dom.js';

export const PICS = ['🍎', '🐶', '⭐', '🌙', '🚗', '🌸', '⚽', '🎈', '🐟'];
export const LOCK_LENGTH = 4;
export const isLocked = profile => typeof profile?.lock === 'string' && /^\d(-\d){3}$/.test(profile.lock);

// 그림을 4번 고르는 판. onDone(코드 문자열)
function pad(title, note, onDone) {
    const picked = [];
    const dots = h('div', { class: 'lock-dots', 'aria-live': 'polite', 'aria-label': `고른 그림 0개 / ${LOCK_LENGTH}개` });
    const drawDots = () => {
        dots.replaceChildren(...Array.from({ length: LOCK_LENGTH }, (_, i) => h('span', { class: i < picked.length ? 'on' : '' }, i < picked.length ? '●' : '○')));
        dots.setAttribute('aria-label', `고른 그림 ${picked.length}개 / ${LOCK_LENGTH}개`);
    };
    drawDots();
    const grid = h('div', { class: 'lock-grid' }, ...PICS.map((pic, i) => h('button', {
        type: 'button', class: 'lock-pic', 'aria-label': `그림 ${i + 1}`,
        onclick: () => {
            if (picked.length >= LOCK_LENGTH) return;
            picked.push(i);
            drawDots();
            if (picked.length === LOCK_LENGTH) onDone(picked.join('-'), () => { picked.length = 0; drawDots(); });
        },
    }, pic)));
    const undo = h('button', { class: 'btn btn-small', type: 'button', onclick: () => { picked.pop(); drawDots(); } }, '⌫ 하나 지우기');
    return [h('h2', {}, title), note ? h('p', { class: 'small muted', style: 'margin:6px 0 10px' }, note) : null, dots, grid, undo];
}

// 모달이 Esc·바깥 누르기로 닫혀도 약속(Promise)이 끝나도록 지켜봄
function whenClosed(onClose) {
    const back = document.querySelector('.modal-back:last-of-type');
    if (!back) return;
    const watcher = new MutationObserver(() => { if (!back.isConnected) { watcher.disconnect(); onClose(); } });
    watcher.observe(document.body, { childList: true });
}

export function askPicturePassword(profile, who) {
    return new Promise(resolve => {
        let done = false;
        let wrongs = 0;
        const msg = h('div', { 'aria-live': 'assertive' });
        const close = modal(...pad(`🔒 ${who} 탐험가의 그림 비밀번호`, '내가 정한 그림 4개를 차례로 눌러요.', (code, reset) => {
            if (code === profile.lock) { done = true; close(); resolve(true); return; }
            wrongs++;
            reset();
            msg.replaceChildren(h('p', { class: 'feedback bad small' }, wrongs >= 3
                ? '그림이 맞지 않아요. 잊어버렸다면 선생님께 잠금을 풀어 달라고 말해요.'
                : '그림이 맞지 않아요. 다시 눌러 볼까요?'));
        }), msg, h('button', { class: 'btn btn-block', type: 'button', style: 'margin-top:10px', onclick: () => close() }, '닫기'));
        whenClosed(() => { if (!done) resolve(false); });
    });
}

// 새 비밀번호를 두 번 눌러 정함. 결과: 코드 문자열 또는 null(취소)
export function choosePicturePassword() {
    return new Promise(resolve => {
        let first = null;
        let done = false;
        const msg = h('div', { 'aria-live': 'polite' });
        const close = modal(...pad('🔒 그림 비밀번호 정하기', '그림 4개를 차례로 골라요. 친구에게 보여 주지 말고, 공책 뒤에 몰래 그려 두면 잊지 않아요.', (code, reset) => {
            if (!first) {
                first = code;
                reset();
                msg.replaceChildren(h('p', { class: 'feedback info small' }, '한 번 더 같은 순서로 눌러 확인해요.'));
                return;
            }
            if (code !== first) {
                first = null;
                reset();
                msg.replaceChildren(h('p', { class: 'feedback bad small' }, '두 번 누른 그림이 달라요. 처음부터 다시 골라요.'));
                return;
            }
            done = true;
            close();
            resolve(code);
        }), msg, h('button', { class: 'btn btn-block', type: 'button', style: 'margin-top:10px', onclick: () => close() }, '그만두기'));
        whenClosed(() => { if (!done) resolve(null); });
    });
}
