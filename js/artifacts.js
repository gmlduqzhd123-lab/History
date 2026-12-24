// 정거장에서 만난 유물 모음 (정거장 마무리와 나의 역사 노트에서 함께 씀)
import { h, rich } from './dom.js';
import { fillPicture, creditLine } from './picture.js';

export function questArtifacts(quest) {
    return quest.stages.filter(s => s.type === 'detective').flatMap(s => s.artifacts);
}

export function dexGrid(items, known) {
    return h('div', { class: 'dex' }, ...items.map(item => (known
        ? h('div', { class: 'dex-item' }, fillPicture(h('div', { class: 'art' }), item.art, item.name), h('div', { class: 'nm' }, item.name), h('div', { class: 'small muted' }, rich(item.fact)), creditLine(item.art))
        : h('div', { class: 'dex-item unknown' }, h('div', { class: 'art' }, '?'), h('div', { class: 'nm muted' }, '???')))));
}
