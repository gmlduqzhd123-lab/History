// 📲 앱 설치(홈 화면에 추가): 브라우저가 설치 창을 띄울 수 있으면 띄우고, 아니면 기기에 맞는 방법을 안내해요
import { h, rich, modal, toast } from './dom.js';

let installPrompt = null;
export const isStandalone = () => window.matchMedia?.('(display-mode: standalone)').matches || navigator.standalone === true;

window.addEventListener('beforeinstallprompt', e => {
    e.preventDefault();
    installPrompt = e;
});
window.addEventListener('appinstalled', () => {
    installPrompt = null;
    toast('📲 앱이 설치되었어요! 홈 화면에서 바로 열 수 있어요.');
});

export async function installApp() {
    if (installPrompt) {
        const promptEvent = installPrompt;
        installPrompt = null; // 한 번만 쓸 수 있음
        promptEvent.prompt();
        try {
            const { outcome } = await promptEvent.userChoice;
            if (outcome !== 'accepted') toast('나중에 다시 설치할 수 있어요.');
        } catch { /* 무시 */ }
        return;
    }
    showInstallGuide();
}

function showInstallGuide() {
    const ua = navigator.userAgent;
    const ios = /iPhone|iPad|iPod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    let steps;
    if (/KAKAOTALK/i.test(ua)) {
        steps = ['카카오톡 화면의 **⋮ 메뉴**(오른쪽 아래 또는 위)를 눌러요. (카카오톡 안에서는 설치가 안 돼요)', '**다른 브라우저로 열기**(아이폰은 **Safari로 열기**)를 골라요.', '새로 열린 화면에서 다시 **📲 앱 설치**를 눌러요.'];
    } else if (ios) {
        steps = ['**Safari**로 이 페이지를 열어요. (다른 앱에서는 설치가 안 돼요)', '아래쪽 **공유 버튼 ⬆︎**을 눌러요.', '**홈 화면에 추가** → 오른쪽 위 **추가**를 눌러요.'];
    } else if (/Whale/i.test(ua)) {
        steps = ['**웨일** 주소창 오른쪽의 **설치 아이콘(⊕)** 을 눌러요.', '아이콘이 없으면 오른쪽 위 **⋯ 메뉴**에서 **앱 설치** 또는 **홈 화면에 추가**를 찾아요.', '설치한 뒤에는 웨일북 앱 목록이나 바탕 화면에서 바로 열 수 있어요.'];
    } else if (/Android/i.test(ua)) {
        steps = ['**Chrome** 또는 **삼성 인터넷**으로 열어요.', '오른쪽 위(또는 아래) **⋮ / ≡ 메뉴**를 눌러요.', '**앱 설치** 또는 **홈 화면에 추가**를 눌러요.'];
    } else {
        steps = ['**Chrome**, **웨일**, **Edge** 가운데 하나로 열어요.', '주소창 오른쪽의 **설치 아이콘**을 누르거나, **⋮ 메뉴 → 앱 설치**를 눌러요.', 'Edge는 **⋯ 메뉴 → 앱 → 이 사이트를 앱으로 설치**예요.'];
    }
    const close = modal(
        h('h2', {}, '📲 앱으로 설치하기'),
        h('p', { class: 'muted small', style: 'margin:6px 0 10px' }, '설치하면 홈 화면 아이콘으로 바로 열리고, 인터넷이 없어도 탐험할 수 있어요.'),
        ...steps.map((t, i) => h('div', { class: 'note-line' }, h('b', {}, `${i + 1}. `), rich(t))),
        h('button', { class: 'btn btn-primary btn-block', type: 'button', style: 'margin-top:14px', onclick: () => close() }, '알겠어요!'),
    );
}
