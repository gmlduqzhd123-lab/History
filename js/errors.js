// 예상하지 못한 오류 처리: 학생에게는 짧은 안내를, 선생님 화면에는 최근 오류 기록을 남겨요.
// 기록은 이 기기에만(최근 20개) 저장되고 어디로도 보내지 않아요. 이름 등 학생 정보는 넣지 않아요.
const KEY = 'history-quest:errors';
const LIMIT = 20;
let lastNotice = 0;
let notify = null;

export function readErrors() {
    try {
        const list = JSON.parse(localStorage.getItem(KEY) || '[]');
        return Array.isArray(list) ? list : [];
    } catch { return []; }
}

export function clearErrors() {
    try { localStorage.removeItem(KEY); } catch { /* 저장소를 쓸 수 없음 */ }
}

// 브라우저 확장 프로그램 등 앱과 무관한 소음은 기록하지 않아요.
const ignored = message => /ResizeObserver loop|Script error\.?$|extension:\/\//i.test(message);

export function recordError(message, where = '') {
    const text = String(message || '알 수 없는 오류').slice(0, 300);
    if (ignored(text)) return;
    const screen = (location.hash || '').slice(0, 40);
    const entry = { at: Date.now(), message: text, where: String(where).slice(0, 160), screen };
    try {
        const list = readErrors();
        list.unshift(entry);
        localStorage.setItem(KEY, JSON.stringify(list.slice(0, LIMIT)));
    } catch { /* 저장 공간이 가득 차도 앱은 계속 */ }
    const now = Date.now();
    if (notify && now - lastNotice > 15000) {
        lastNotice = now;
        try { notify('⚠️ 잠깐 문제가 생겼어요. 계속 안 되면 화면을 새로고침해 주세요. 기록은 그대로 남아 있어요.'); } catch { /* 안내 실패는 무시 */ }
    }
}

export function installErrorHandling(toast) {
    notify = toast;
    window.addEventListener('error', event => {
        // 이미지·스크립트 파일을 못 받은 경우(event.target이 요소)는 각 화면이 따로 처리해요.
        if (event.target && event.target !== window) return;
        recordError(event.message, event.filename ? `${event.filename.split('/').slice(-2).join('/')}:${event.lineno}` : '');
    }, true);
    window.addEventListener('unhandledrejection', event => {
        const reason = event.reason;
        recordError(reason?.message || reason, reason?.stack?.split('\n')[1]?.trim() || 'promise');
    });
}
