// 🔐 선생님 비밀번호(선택): 정해 두면 이 기기의 선생님 화면을 열 때 물어봐요.
// 학생이 반 진도표에서 친구의 그림 비밀번호를 푸는 일을 막는 가벼운 잠금이에요(기기 자체의 보안은 아니에요).
// 비밀번호는 그대로 저장하지 않고 되돌릴 수 없는 값(해시)만 이 기기에 남겨요.
// 잊어버리면 주소 끝에 ?teacher=reset 을 붙여 열어 지워요(학생 기록은 그대로).
import { h } from './dom.js';

const KEY = 'history-quest:teacher-lock';
export const MIN_TEACHER_PASSWORD = 4;

function readLock() {
    try {
        const value = JSON.parse(localStorage.getItem(KEY) || 'null');
        return value && typeof value.salt === 'string' && typeof value.hash === 'string' ? value : null;
    } catch { return null; }
}
export const hasTeacherLock = () => !!readLock();

async function digest(password, salt) {
    const bytes = new TextEncoder().encode(`${salt}:${password}`);
    const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
    return [...hash].map(b => b.toString(16).padStart(2, '0')).join('');
}

export async function setTeacherLock(password) {
    if (typeof password !== 'string' || password.length < MIN_TEACHER_PASSWORD) return false;
    try {
        const salt = [...crypto.getRandomValues(new Uint8Array(8))].map(b => b.toString(16).padStart(2, '0')).join('');
        localStorage.setItem(KEY, JSON.stringify({ salt, hash: await digest(password, salt) }));
        return true;
    } catch { return false; }
}

export async function checkTeacherLock(password) {
    const lock = readLock();
    if (!lock) return true;
    try { return await digest(password, lock.salt) === lock.hash; } catch { return false; }
}

export function clearTeacherLock() {
    try { localStorage.removeItem(KEY); return true; } catch { return false; }
}

const field = (label, attrs = {}) => h('input', { class: 'name-input', type: 'password', autocomplete: 'off', maxlength: '30', 'aria-label': label, placeholder: label, ...attrs });

// 선생님 화면을 열기 전에 비밀번호를 묻는 화면
export function renderTeacherGate(env, onPass) {
    const input = field('선생님 비밀번호');
    const msg = h('div', { 'aria-live': 'assertive' });
    const submit = async () => {
        if (await checkTeacherLock(input.value)) return onPass();
        input.value = '';
        input.focus();
        msg.replaceChildren(h('p', { class: 'feedback bad small' }, '비밀번호가 맞지 않아요.'));
    };
    env.mount(
        env.topbar('👩‍🏫 선생님 화면', () => env.go({ screen: 'welcome' })),
        h('form', { class: 'card stack', onsubmit: event => { event.preventDefault(); submit(); } },
            h('h2', {}, '🔐 선생님 비밀번호를 넣어 주세요'),
            h('p', { class: 'small muted' }, '선생님만 여는 화면이에요. 학생은 ← 뒤로 를 눌러 돌아가요.'),
            input,
            h('button', { class: 'btn btn-primary btn-block', type: 'submit' }, '열기'),
            msg));
}

// 선생님 화면 안의 비밀번호 정하기·없애기 카드
export function teacherLockCard(env) {
    const box = h('section', { class: 'card' });
    const msg = h('div', { 'aria-live': 'polite' });
    const say = (kind, text) => msg.replaceChildren(h('p', { class: `feedback ${kind} small` }, text));
    const draw = () => {
        const on = hasTeacherLock();
        const first = field(on ? '새 비밀번호 (4글자 이상)' : '비밀번호 (4글자 이상)', { autocomplete: 'new-password' });
        const again = field('한 번 더', { autocomplete: 'new-password' });
        const save = async () => {
            if (first.value.length < MIN_TEACHER_PASSWORD) return say('bad', '4글자 이상으로 정해 주세요.');
            if (first.value !== again.value) return say('bad', '두 번 넣은 비밀번호가 달라요.');
            if (!await setTeacherLock(first.value)) return say('bad', '이 기기에 저장하지 못했어요.');
            env.teacherUnlocked(); // 방금 정한 선생님은 나갈 때까지 계속 쓸 수 있게
            draw();
            say('good', '🔐 비밀번호를 정했어요. 선생님 화면을 나갔다가 다시 열면 물어봐요.');
        };
        box.replaceChildren(
            h('h2', { style: 'margin-bottom:6px' }, '🔐 선생님 비밀번호 (선택)'),
            h('p', { class: 'small muted', style: 'margin:0 0 10px' }, on
                ? '정해져 있어요. 이 기기에서 선생님 화면을 열 때마다 물어봐요.'
                : '공용 태블릿이라면 정해 두세요. 학생이 선생님 화면에서 친구의 그림 비밀번호를 풀지 못하게 해요. 이 기기에만 적용돼요.'),
            h('details', { class: 'teacher-lock-form' },
                h('summary', {}, on ? '비밀번호 바꾸기·없애기' : '비밀번호 정하기'),
                h('form', { class: 'stack', style: 'margin-top:10px', onsubmit: event => { event.preventDefault(); save(); } },
                    first, again,
                    h('p', { class: 'small muted' }, '잊어버리면 앱 주소 끝에 ?teacher=reset 을 붙여 열면 지울 수 있어요. 학생에게는 알려 주지 마세요.'),
                    h('div', { class: 'row' },
                        h('button', { class: 'btn btn-primary btn-small', type: 'submit' }, on ? '바꾸기' : '정하기'),
                        on ? h('button', { class: 'btn btn-small danger-link', type: 'button', onclick: () => {
                            if (!clearTeacherLock()) return say('bad', '지우지 못했어요.');
                            draw();
                            say('info', '비밀번호를 없앴어요.');
                        } }, '없애기') : null))),
            msg);
    };
    draw();
    return box;
}
