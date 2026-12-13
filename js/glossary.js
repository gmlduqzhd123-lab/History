// 📖 낱말 뜻 상자: 글 속 어려운 역사 낱말을 찾아 쉬운 뜻(과 번역)을 보여 줘요.
import { h } from './dom.js';
import { GLOSSARY } from '../content/glossary.js';

const LANG_KEY = 'history-quest:gloss-lang';
export const LANGS = [['ko', '한국어 뜻만'], ['en', 'English'], ['vi', 'Tiếng Việt'], ['zh', '中文']];

function readLang() {
    try { return localStorage.getItem(LANG_KEY) || 'ko'; } catch { return 'ko'; }
}
function writeLang(value) {
    try { localStorage.setItem(LANG_KEY, value); } catch { /* 저장 못 해도 이번 화면에서는 바뀜 */ }
}

const plain = text => String(text).replace(/\*\*/g, '');

// 글에 나오는 낱말(긴 낱말이 먼저 잡히고, 그 안의 짧은 낱말은 다시 세지 않음)
export function termsIn(...texts) {
    let rest = texts.flat().filter(Boolean).map(plain).join(' ');
    const found = [];
    for (const entry of [...GLOSSARY].sort((a, b) => b.term.length - a.term.length)) {
        const names = [entry.term, ...(entry.also || [])].sort((a, b) => b.length - a.length);
        const hit = names.find(name => rest.includes(name));
        if (!hit) continue;
        found.push(entry);
        rest = rest.split(hit).join(' ');
    }
    // 글에 나온 순서가 아니라 사전 순서대로 보여 줘요(시대 순으로 적어 둠)
    return GLOSSARY.filter(entry => found.includes(entry));
}

export function glossaryBox(...texts) {
    const terms = termsIn(...texts);
    if (!terms.length) return null;
    let lang = readLang();
    const list = h('dl', { class: 'gloss-list' });
    const draw = () => list.replaceChildren(...terms.flatMap(entry => [
        h('dt', {}, entry.term),
        h('dd', {}, entry.easy, lang !== 'ko' && entry[lang] ? h('span', { class: 'gloss-tr', lang }, ` · ${entry[lang]}`) : null),
    ]));
    const select = h('select', { class: 'gloss-lang', 'aria-label': '함께 볼 말' },
        ...LANGS.map(([value, label]) => h('option', { value, selected: value === lang }, label)));
    select.addEventListener('change', () => { lang = select.value; writeLang(lang); draw(); });
    draw();
    return h('details', { class: 'gloss' },
        h('summary', {}, `📖 낱말 뜻 (${terms.length})`),
        h('div', { class: 'gloss-body' }, h('label', { class: 'small gloss-pick' }, '함께 볼 말 ', select), list));
}
