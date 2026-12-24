// 🙋 들어가기: 새 탐험가 만들기, 이어하기 코드, 백업 파일 불러오기
import { h, toast } from './dom.js';
import { newProfile, cleanName } from './storage.js';
import { decodeProgress } from './code.js';
import { questOrder, avatars } from '../content/quests.js';
import { whoName, nameInput } from './names.js';

const MAX_NUMBER = 40;

export function createEntry(env) {
    const { mount, topbar, go, persist, showGuide, findProfileKey, newProfileKey, passLock, enterExplorer } = env;

    function renderRegister() {
        let number = null;
        let avatar = avatars[0];
        const nameEl = nameInput();
        // '탐험 시작!'이 왜 안 눌리는지 바로 아래에 알려 줌
        const startNote = h('p', { class: 'disabled-reason', 'aria-live': 'polite' });
        const updateStart = () => {
            const name = cleanName(nameEl.value);
            startBtn.disabled = !number || !name;
            startNote.textContent = !name && !number ? '✍️ 이름을 쓰고 🔢 번호를 골라 주세요.'
                : !name ? '✍️ 1번에 이름을 써 주세요.' : !number ? '🔢 2번에서 번호를 골라 주세요.' : '';
        };
        nameEl.addEventListener('input', () => updateStart());
        nameEl.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.isComposing) nameEl.blur(); });
        const numGrid = h('div', { class: 'num-grid' });
        for (let n = 1; n <= MAX_NUMBER; n++) {
            numGrid.append(h('button', {
                type: 'button', 'aria-pressed': 'false',
                onclick: e => {
                    number = n;
                    [...numGrid.children].forEach(b => { b.classList.remove('on'); b.setAttribute('aria-pressed', 'false'); });
                    e.currentTarget.classList.add('on');
                    e.currentTarget.setAttribute('aria-pressed', 'true');
                    updateStart();
                },
            }, n));
        }
        const avGrid = h('div', { class: 'avatar-grid' }, ...avatars.map((a, i) => h('button', {
            type: 'button', class: i === 0 ? 'on' : '', 'aria-label': `캐릭터 ${a}`, 'aria-pressed': String(i === 0),
            onclick: e => {
                avatar = a;
                [...avGrid.children].forEach(b => { b.classList.remove('on'); b.setAttribute('aria-pressed', 'false'); });
                e.currentTarget.classList.add('on');
                e.currentTarget.setAttribute('aria-pressed', 'true');
            },
        }, a)));
        const startBtn = h('button', { class: 'btn btn-primary btn-block', type: 'button', disabled: true }, '🚀 탐험 시작!');
        startBtn.addEventListener('click', async () => {
            const name = cleanName(nameEl.value);
            if (!number || !name) return;
            const key = findProfileKey(number, name);
            if (key === false) return;
            let existing = key && env.data().profiles[key];
            if (existing && existing.name && !confirm(`${number}번 ${existing.name} 탐험가가 이미 이 기기에 있어요.\n그 기록으로 이어서 할까요? (취소를 누르면 이름이나 번호를 다시 고를 수 있어요)`)) return;
            // 잠긴 기록은 번호와 이름을 알아도 그림 비밀번호를 거쳐야 열림
            if (existing && !await passLock(key)) return;
            existing = key && env.data().profiles[key];
            if (existing) { existing.name = name; env.data().current = key; }
            else { env.data().current = newProfileKey(number, name); env.data().profiles[env.data().current] = newProfile(number, avatar, name); }
            if (!await persist()) return;
            go({ screen: 'map' });
            if (!existing) showGuide();
        });
        mount(
            topbar('🙋 새 탐험가', () => go({ screen: 'welcome' })),
            h('div', { class: 'card' }, h('h2', { style: 'margin-bottom:10px' }, '1. 내 이름을 써요'), nameEl,
                h('p', { class: 'muted small', style: 'margin-top:6px' }, '이름은 이 기기에만 저장되고 다른 곳으로 보내지 않아요.')),
            h('div', { class: 'card' }, h('h2', { style: 'margin-bottom:6px' }, '2. 내 번호를 골라요'),
                h('p', { class: 'muted small' }, '우리 반 번호예요. 이어하기 코드에 쓰여요.'), numGrid),
            h('div', { class: 'card' }, h('h2', { style: 'margin-bottom:12px' }, '3. 탐험가 캐릭터를 골라요'), avGrid),
            h('div', { class: 'register-start' }, startBtn, startNote),
        );
        updateStart();
    }

    function renderCodeEntry() {
        const input = h('input', { class: 'code-input', type: 'text', placeholder: 'XXXXX-XXXXX', maxlength: '14', autocomplete: 'off', 'aria-label': '이어하기 코드' });
        const nameEl = nameInput();
        const msg = h('div');
        const fileMsg = h('div', { 'aria-live': 'polite' });
        const fileInput = h('input', { type: 'file', accept: '.json,application/json', class: 'file-input', 'aria-label': '백업 파일 고르기' });
        fileInput.addEventListener('change', () => restoreBackup(fileInput.files?.[0], fileMsg));
        const submit = async () => {
            const result = decodeProgress(input.value, questOrder, avatars);
            // 글자를 잘못 옮겨 적어 우연히 맞는 코드가 되어도 없는 번호(41번 이상)면 받지 않음
            if (!result || result.number > MAX_NUMBER) {
                msg.replaceChildren(h('div', { class: 'feedback bad' }, '코드가 맞지 않아요. 글자를 다시 확인해 주세요.'));
                return;
            }
            const name = cleanName(nameEl.value);
            // 번호만으로는 다른 반 학생을 구별할 수 없으므로, 이 기기에 한 명만 있어도 이름을 꼭 받음
            if (!name) {
                msg.replaceChildren(h('div', { class: 'feedback bad' }, '내 이름도 써 주세요.'));
                nameEl.focus();
                return;
            }
            let key = findProfileKey(result.number, name);
            if (key === false) return;
            if (key && !await passLock(key)) return;
            const existing = key && env.data().profiles[key];
            if (!key) key = newProfileKey(result.number, name);
            const merged = existing || newProfile(result.number, result.avatar);
            merged.avatar = result.avatar;
            if (name) merged.name = name;
            // 코드에 담긴 진도가 더 앞서 있을 때만 덮어씀
            Object.entries(result.quests).forEach(([id, q]) => {
                const cur = merged.quests[id];
                if (!cur || (!cur.done && (q.done || q.stage > cur.stage))) {
                    merged.quests[id] = { ...q, notes: cur?.notes || [], mastery: q.mastery ? { ...cur?.mastery, ...q.mastery } : cur?.mastery || null };
                } else if (q.mastery?.passed && !cur.mastery?.passed && cur.stage >= 4) {
                    cur.mastery = { ...cur.mastery, passed: true };
                }
            });
            env.data().profiles[key] = merged;
            env.data().current = key;
            if (!await persist()) return;
            toast(`${result.avatar} ${whoName(merged)} 탐험가, 다시 만나서 반가워요!`);
            go({ screen: 'map' });
        };
        input.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.isComposing) submit(); });
        mount(
            topbar('💾 이어하기', () => go({ screen: 'welcome' })),
            h('div', { class: 'card stack' },
                h('p', {}, '다른 기기에서 받은 ', h('b', {}, '이어하기 코드'), '를 입력하세요.'),
                input,
                h('p', { class: 'small', style: 'margin-top:6px' }, '내 이름 ', h('span', { class: 'muted' }, '(코드에는 이름이 담기지 않아서 다시 써요)')),
                nameEl,
                h('button', { class: 'btn btn-primary btn-block', type: 'button', onclick: submit }, '계속하기'),
                msg),
            h('div', { class: 'card stack' },
                h('h2', {}, '📁 백업 파일로 불러오기'),
                h('p', { class: 'small muted' }, '"내 기록 파일로 저장"으로 받은 파일을 열면 쓴 글과 탐구 기록까지 그대로 옮겨져요.'),
                fileInput,
                fileMsg),
        );
        input.focus();
    }

    // 백업 파일 불러오기: 같은 번호·이름 기록이 있으면 물어보고 바꾸고, 없으면 새 탐험가로 넣음
    async function restoreBackup(file, msg) {
        let result;
        try { result = await (await import('./backup.js')).readFile(file); } // 쓸 때만 불러옴
        catch { result = { error: '파일을 읽지 못했어요. 인터넷 연결을 확인하고 다시 해 주세요.' }; }
        const { profile: restored, error } = result;
        if (error) return msg.replaceChildren(h('div', { class: 'feedback bad' }, error));
        let key = findProfileKey(restored.number, restored.name);
        if (key === false) return;
        if (key && !confirm(`이 기기에 있는 ${whoName(env.data().profiles[key])} 탐험가의 기록을 파일 내용으로 바꿀까요?\n(지금 기기에 있는 기록은 사라져요)`)) return;
        if (key && !await passLock(key)) return;
        if (!key) key = newProfileKey(restored.number, restored.name);
        env.data().profiles[key] = restored;
        env.data().current = key;
        if (!await persist(true, '⚠️ 이 기기에 저장하지 못했어요. 저장 공간을 확인해 주세요.')) return;
        toast(`${restored.avatar} ${whoName(restored)} 탐험가의 기록을 불러왔어요!`);
        await enterExplorer(key); // 파일에 그림 비밀번호가 담겨 있으면 여기서 물어봄
    }


    return { renderRegister, renderCodeEntry };
}
