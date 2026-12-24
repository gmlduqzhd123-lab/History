// 탐험가 이름 보이기·입력 칸 (여러 화면에서 함께 씀)
import { h } from './dom.js';
import { MAX_NAME } from './storage.js';

// 화면에 보일 이름: 이름이 있으면 이름, 없으면(예전 기록) 번호
export function whoName(p) { return p.name || `${p.number}번`; }

export function nameInput(value = '') {
    return h('input', { class: 'name-input', type: 'text', value, maxlength: String(MAX_NAME), placeholder: '예) 김하늘', autocomplete: 'off', 'aria-label': '이름' });
}
