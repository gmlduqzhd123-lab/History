// 🌙 어두운 화면(선택): 탐험가 메뉴에서 켜고 끄며, 이 기기에 기억해요
import { toast } from './dom.js';

const THEME_KEY = 'history-quest:theme';
export function applyTheme(theme) {
    if (theme === 'dark') document.documentElement.dataset.theme = 'dark';
    else delete document.documentElement.dataset.theme;
}
export function readTheme() { try { return localStorage.getItem(THEME_KEY) || 'light'; } catch { return 'light'; } }
export function toggleTheme() {
    const next = readTheme() === 'dark' ? 'light' : 'dark';
    try { localStorage.setItem(THEME_KEY, next); } catch { /* 이번 화면에서만 바뀜 */ }
    applyTheme(next);
    toast(next === 'dark' ? '🌙 어두운 화면으로 바꿨어요.' : '☀️ 밝은 화면으로 바꿨어요.');
}

// 인쇄할 때는 잠깐 밝은 화면으로(흰 종이에 밝은 글자가 찍혀 안 보이지 않게)
window.addEventListener('beforeprint', () => applyTheme('light'));
window.addEventListener('afterprint', () => applyTheme(readTheme()));
