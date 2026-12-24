// 🙂 탐험가 메뉴: 이름 바꾸기, 이어하기 코드, 기록 파일, 그림 비밀번호, 기록 지우기
import { h, modal, toast } from './dom.js';
import { cleanName, extrasOf } from './storage.js';
import { encodeProgress } from './code.js';
import { questOrder, avatars } from '../content/quests.js';
import { isLocked, askPicturePassword, choosePicturePassword } from './lock.js';
import { discardWritingDrafts } from './extras/writing.js';
import { discardInquiryDrafts } from './extras/inquiry.js';
import { readTheme, toggleTheme } from './theme.js';
import { isStandalone, installApp } from './install.js';
import { whoName, nameInput } from './names.js';

export function createProfileMenu(env) {
    const { go, profile, persist, navigateAfterGuard, render, showGuide, setUnlocked, blocked } = env;

    function showMenu() {
        const p = profile();
        if (!p || blocked()) return;
        const close = modal(
            h('h2', { style: 'margin-bottom:12px' }, `${p.avatar} ${p.name ? `${p.name} (${p.number}번)` : `${p.number}번`} 탐험가`),
            h('div', { class: 'stack' },
                h('button', { class: 'btn btn-block', type: 'button', onclick: () => { close(); showRename(); } }, '✏️ 이름 바꾸기'),
                h('button', { class: 'btn btn-block', type: 'button', onclick: () => { close(); showCode(); } }, '💾 이어하기 코드 보기'),
                h('button', { class: 'btn btn-block', type: 'button', onclick: () => { close(); saveBackup(); } }, '📁 내 기록 파일로 저장(백업)'),
                h('button', { class: 'btn btn-block', type: 'button', onclick: () => { close(); editPicturePassword(); } }, isLocked(p) ? '🔒 그림 비밀번호 바꾸기·없애기' : '🔒 그림 비밀번호 정하기(공용 기기)'),
                h('button', { class: 'btn btn-block', type: 'button', onclick: () => { close(); go({ screen: 'notes' }); } }, '📒 나의 역사 노트'),
                h('button', { class: 'btn btn-block', type: 'button', onclick: () => { close(); showGuide(); } }, '❓ 탐험 방법'),
                h('button', { class: 'btn btn-block', type: 'button', onclick: () => { close(); toggleTheme(); } }, readTheme() === 'dark' ? '☀️ 밝은 화면으로' : '🌙 어두운 화면으로'),
                isStandalone() ? null : h('button', { class: 'btn btn-block', type: 'button', onclick: () => { close(); installApp(); } }, '📲 앱 설치'),
                h('button', { class: 'btn btn-block', type: 'button', onclick: () => {
                    close();
                    const next = { screen: 'welcome' };
                    navigateAfterGuard(next, async () => { env.data().current = null; setUnlocked(null); if (await persist()) go(next, true); });
                } }, '🔄 다른 탐험가로 바꾸기'),
                h('button', { class: 'btn btn-block danger-link', type: 'button', onclick: () => { close(); deleteProfile(); } }, '🗑️ 이 기기에서 내 기록 지우기'),
                h('button', { class: 'btn btn-block', type: 'button', onclick: () => close() }, '닫기')),
        );
    }

    // 새 학년이 되어 공용 태블릿을 정리할 때 등. 실수로 지우지 않게 두 번 확인
    async function deleteProfile() {
        const p = profile();
        const who = `${p.number}번 ${p.name || ''}`.trim();
        if (!confirm(`${who} 탐험가의 기록을 이 기기에서 지울까요?\n도장, 한 줄 정리, 인물 카드 등이 모두 사라지고 되돌릴 수 없어요.`)) return;
        if (!confirm(`정말 지울까요? 이어하기 코드를 적어 두었다면 진도는 코드로 되살릴 수 있어요.\n(코드: ${encodeProgress(p, questOrder, avatars)})`)) return;
        const key = env.data().current;
        const previousProfiles = env.data().profiles;
        delete env.data().profiles[key];
        env.data().current = null;
        if (!await persist(true, '⚠️ 기록을 지우지 못했어요. 기록은 그대로 남아 있어요. 다시 시도해 주세요.')) {
            // 저장소 오류 때만 되돌림. 다른 창에서 바뀐 최신 기록은 덮어쓰지 않음.
            if (env.data().profiles === previousProfiles) {
                env.data().profiles[key] = p;
                env.data().current = key;
            } else {
                // 기다리는 동안 다른 창이 저장했으면 최신 객체로 현재 학생과 화면을 다시 연결함.
                // 다른 창에서 지운 기록은 되살리지 않음.
                env.data().current = Object.prototype.hasOwnProperty.call(env.data().profiles, key) ? key : null;
                go({ screen: profile() ? 'map' : 'welcome' }, true);
            }
            return;
        }
        discardWritingDrafts(key, p);
        discardInquiryDrafts(key, p);
        toast('🗑️ 기록을 지웠어요.');
        go({ screen: 'welcome' }, true);
    }

    function showRename() {
        const key = env.data().current;
        const p = profile();
        const nameEl = nameInput(p.name);
        const feedback = h('p', { class: 'muted small', role: 'status', 'aria-live': 'polite', style: 'margin-top:8px' });
        const save = async () => {
            if (profile() !== p) return;
            const name = cleanName(nameEl.value);
            if (!name) return nameEl.focus();
            if (Object.entries(env.data().profiles).some(([key, other]) => key !== env.data().current && other.number === p.number && other.name === name)) {
                toast('이 번호에 같은 이름의 탐험가가 있어요. 구별할 수 있는 이름을 써 주세요.');
                return nameEl.focus();
            }
            const previousName = p.name;
            p.name = name;
            feedback.textContent = '';
            if (!await persist(true, '⚠️ 이름을 저장하지 못했어요. 이전 이름은 그대로 남아 있어요. 다시 시도해 주세요.')) {
                // 저장 실패 때만 되돌림. 다른 창의 최신 기록은 덮어쓰지 않음.
                if (env.data().profiles[key] === p) {
                    p.name = previousName;
                    feedback.textContent = '이름을 저장하지 못했어요. 이전 이름은 그대로 남아 있어요. 다시 시도해 주세요.';
                    nameEl.focus();
                }
                return;
            }
            close();
            render();
        };
        nameEl.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.isComposing) save(); });
        const close = modal(
            h('h2', { style: 'margin-bottom:12px' }, '✏️ 이름 바꾸기'),
            nameEl,
            feedback,
            h('button', { class: 'btn btn-primary btn-block', type: 'button', style: 'margin-top:12px', onclick: save }, '저장하기'),
            h('button', { class: 'btn btn-block', type: 'button', style: 'margin-top:8px', onclick: () => close() }, '닫기'),
        );
        nameEl.focus();
    }

    async function editPicturePassword() {
        const p = profile();
        if (!p) return;
        if (isLocked(p)) {
            if (!await askPicturePassword(p, whoName(p))) return;
            if (confirm('그림 비밀번호를 없앨까요?\n[확인] 없애기 · [취소] 새 그림으로 바꾸기')) {
                delete p.lock;
                if (await persist()) toast('🔓 그림 비밀번호를 없앴어요.');
                return;
            }
        }
        const code = await choosePicturePassword();
        if (!code || profile() !== p) return;
        p.lock = code;
        setUnlocked(env.data().current); // 방금 정한 학생은 이 창에서 계속 쓸 수 있게
        if (await persist()) toast('🔒 그림 비밀번호를 정했어요. 다음부터 내 이름을 누르면 그림을 물어봐요.');
    }

    async function saveBackup() {
        const p = profile();
        if (!p) return;
        try {
            const { downloadBackup } = await import('./backup.js'); // 쓸 때만 불러옴
            downloadBackup(p);
            toast('📁 기록 파일을 내려받았어요. 다른 기기의 "이어하기 → 백업 파일로 불러오기"에서 열 수 있어요.');
        } catch {
            toast('⚠️ 이 기기에서는 파일로 저장하지 못했어요. 노트를 PDF로 저장해 주세요.');
        }
    }

    // 이어하기 코드에 담기는 것과 담기지 않는 것. 이 기기에만 남는 글이 있으면 눈에 띄게 알려 줌.
    function codeScope(p, toNotes) {
        const ex = extrasOf(p);
        const localOnly = [
            Object.values(p.quests).some(q => q?.notes?.length) && '한 줄 정리',
            Object.keys(ex.writings).length && '역사 신문·편지',
            Object.keys(ex.inquiries).length && '자료 탐구·역사 일기',
            Object.values(p.quests).some(q => q?.challenge) && '도전 문제 기록',
            Object.keys(ex.people).length && '인물 카드',
        ].filter(Boolean);
        return h('div', { class: 'code-scope' },
            h('p', { class: 'small' }, h('b', {}, '✅ 코드에 담겨요: '), '번호, 캐릭터, 정거장 진도(도장)'),
            h('p', { class: 'small' }, h('b', {}, '⚠️ 이 기기에만 남아요: '), '이름', localOnly.length ? `, ${localOnly.join(', ')}` : '', ' — 기기를 바꾸면 옮겨지지 않아요.'),
            localOnly.length ? h('div', { class: 'row' },
                h('button', { class: 'btn btn-small', type: 'button', onclick: saveBackup }, '📁 기록 파일로 저장(다른 기기로 옮기기)'),
                h('button', { class: 'btn btn-small', type: 'button', onclick: toNotes }, '📒 나의 노트를 PDF로 저장하러 가기')) : null);
    }

    function showCode() {
        const code = encodeProgress(profile(), questOrder, avatars);
        const close = modal(
            h('h2', {}, '💾 이어하기 코드'),
            h('p', { class: 'muted small', style: 'margin-top:6px' }, '다른 기기나 다음 시간에 이 코드를 입력하면 지금까지의 진도를 이어서 할 수 있어요. 공책에 적어 두세요!'),
            h('div', { class: 'code-box' }, code),
            codeScope(profile(), () => { close(); go({ screen: 'notes' }); toast('🖨️ 맨 위의 "인쇄하기 / PDF로 저장"을 누르면 쓴 글까지 파일로 남길 수 있어요.'); }),
            h('button', { class: 'btn btn-primary btn-block', type: 'button', onclick: () => close() }, '다 적었어요'),
        );
    }

    return { showMenu, showCode };
}
