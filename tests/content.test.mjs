// 콘텐츠 일관성 점검: 개념 도전 문제 수, 정답 형식, 쉬운 말 카드, 도전 문제, 인물·장소 자료
import test from 'node:test';
import assert from 'node:assert/strict';
import { stations } from '../content/quests.js';
import { EASY } from '../content/easy.js';
import { CHALLENGE } from '../content/challenge.js';
import { people } from '../content/people.js';
import { places } from '../content/places.js';
import { inquiries } from '../content/inquiries.js';
import { pickWorksheet } from '../js/teacher.js';

const mastery = s => s.quest.stages.find(stage => stage.type === 'mastery').questions;
const reading = s => s.quest.stages.find(stage => stage.type === 'reading').cards;

test('every choice/OX concept has at least three questions and every answer is valid', () => {
    const texts = new Set();
    for (const s of stations) {
        const byConcept = {};
        for (const q of mastery(s)) {
            byConcept[q.concept] = (byConcept[q.concept] || 0) + 1;
            assert.ok(q.q && q.hint && q.explain, `${s.id}: ${q.q} needs text, hint and explain`);
            assert.ok(!texts.has(q.q), `duplicate question: ${q.q}`);
            texts.add(q.q);
            if (q.type === 'choice') {
                assert.ok(Number.isInteger(q.answer) && q.answer >= 0 && q.answer < q.choices.length, `${s.id}: ${q.q}`);
                assert.equal(new Set(q.choices).size, q.choices.length, `${s.id}: repeated choice in ${q.q}`);
            } else if (q.type === 'ox') {
                assert.equal(typeof q.answer, 'boolean', `${s.id}: ${q.q}`);
            } else {
                assert.equal(q.type, 'sort');
                assert.ok(q.items.every(item => item.b >= 0 && item.b < q.buckets.length), `${s.id}: ${q.q}`);
            }
        }
        // 분류하기(sort) 한 문제는 여러 항목을 한꺼번에 다루므로, 'compare' 개념은 한 문제로 충분해요.
        for (const [concept, n] of Object.entries(byConcept)) {
            if (mastery(s).filter(q => q.concept === concept).every(q => q.type === 'sort')) continue;
            assert.ok(n >= 3, `${s.id}:${concept} has only ${n}`);
        }
    }
});

test('every reading card has an easy-language summary and no summary is orphaned', () => {
    const titles = stations.flatMap(reading).map(card => card.title);
    assert.equal(new Set(titles).size, titles.length, 'reading card titles must be unique');
    for (const title of titles) {
        assert.ok(Array.isArray(EASY[title]) && EASY[title].length >= 2, `missing easy summary: ${title}`);
        for (const line of EASY[title]) assert.ok(line.length <= 60, `easy line too long: ${line}`);
    }
    for (const key of Object.keys(EASY)) assert.ok(titles.includes(key), `easy summary without a card: ${key}`);
});

test('every station has three challenge questions with exactly one correct choice', () => {
    for (const s of stations) {
        const items = CHALLENGE[s.id];
        assert.equal(items?.length, 3, s.id);
        for (const item of items) {
            assert.equal(item.choices.filter(c => c.correct).length, 1, item.q);
            assert.ok(item.choices.find(c => c.correct).fb, item.q);
            assert.equal(new Set(item.choices.map(c => c.t)).size, item.choices.length, item.q);
        }
    }
});

test('every station has a people card with a valid answer choice', () => {
    for (const s of stations) assert.ok(people.some(p => p.station === s.id), s.id);
    for (const p of people) assert.ok(p.choices.includes(p.name), p.id);
    assert.equal(new Set(people.map(p => p.id)).size, people.length);
});

test('places refer to real stations and inquiry sources keep their credits', () => {
    const ids = new Set(stations.map(s => s.id));
    for (const place of places) for (const item of place.items) assert.ok(ids.has(item.station), `${place.id}:${item.station}`);
    assert.equal(new Set(places.map(p => p.id)).size, places.length);
    const sources = inquiries.flatMap(a => a.sources || []);
    assert.ok(sources.length > 0);
    for (const src of sources) assert.ok(src.credit, `source without credit: ${src.title || src.id}`);
});

test('worksheet picks the requested number of questions with valid answers, spread across concepts', () => {
    const list = stations.slice(0, 4);
    const picked = pickWorksheet(list, 15);
    assert.equal(picked.length, 15);
    assert.equal(new Set(picked.map(item => item.q.q)).size, 15);
    for (const item of picked) {
        assert.notEqual(item.q.type, 'sort');
        assert.ok(item.answer >= 0 && item.answer < item.options.length);
        const right = item.options[item.answer];
        assert.equal(right, item.q.type === 'ox' ? (item.q.answer ? 'O' : 'X') : item.q.choices[item.q.answer]);
    }
    const concepts = new Set(picked.map(item => item.q.concept));
    assert.ok(concepts.size >= 8, 'questions should be spread across concepts');
});
