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
import { CONCEPT_CARDS } from '../content/concept-cards.js';
import { cardForConcept } from '../js/concept-map.js';
import { INTERVIEWS } from '../content/interviews.js';
import { diagrams } from '../js/diagrams.js';
import { hasPicture } from '../js/picture.js';
import { mergeLocal, MAX_LOCAL } from '../js/local-places.js';

const mastery = s => s.quest.stages.find(stage => stage.type === 'mastery').questions;
const scenes = s => s.quest.stages.find(stage => stage.type === 'adventure').steps;
const artifacts = s => s.quest.stages.find(stage => stage.type === 'detective').artifacts;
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

import { GLOSSARY } from '../content/glossary.js';
import { STORIES } from '../content/stories.js';
import { MINDMAPS } from '../content/mindmaps.js';
import { LESSONS, TEXTBOOK } from '../content/textbook.js';
import { units } from '../content/quests.js';
import { timelines } from '../content/timeline.js';
import { pickExtras, parseCodes, misconceptions } from '../js/teacher.js';
import { encodeProgress } from '../js/code.js';
import { questOrder, avatars } from '../content/quests.js';

test('glossary entries are complete and unique', () => {
    const seen = new Set();
    for (const entry of GLOSSARY) {
        for (const key of ['term', 'easy', 'en', 'vi', 'zh']) assert.ok(entry[key], `${entry.term}: ${key}`);
        assert.ok(!seen.has(entry.term), `duplicate ${entry.term}`);
        seen.add(entry.term);
    }
    const allText = stations.flatMap(reading).flatMap(card => [card.title, ...card.text]).join(' ').replace(/\*\*/g, '');
    const unused = GLOSSARY.filter(e => ![e.term, ...(e.also || [])].some(t => allText.includes(t)));
    assert.ok(unused.length <= 8, `glossary terms never shown in reading cards: ${unused.map(e => e.term).join(', ')}`);
});

test('every station has a story with one correct check answer', () => {
    for (const s of stations) {
        const story = STORIES[s.id];
        assert.ok(story?.title && story.text.length >= 2, s.id);
        assert.equal(story.check.choices.filter(c => c.correct).length, 1, s.id);
    }
});

test('mind maps cover every unit with distinct blanks and distractors', () => {
    assert.equal(MINDMAPS.length, units.length);
    for (const map of MINDMAPS) {
        const answers = map.branches.flatMap(b => b.lines.map(l => l.match(/\[([^\]]+)\]/)?.[1]));
        assert.ok(answers.every(Boolean), `every line has a blank in unit ${map.unit}`);
        assert.equal(new Set(answers).size, answers.length);
        assert.ok(map.extra.every(word => !answers.includes(word)));
    }
});

test('textbook lessons point at real reading cards and every station has pages', () => {
    for (const s of stations) assert.ok(TEXTBOOK.pages[s.id], s.id);
    for (const lesson of LESSONS) {
        const station = stations.find(s => s.id === lesson.station);
        assert.ok(station, lesson.title);
        assert.ok(lesson.card < reading(station).length, `${lesson.title} card ${lesson.card}`);
        assert.ok(units[lesson.unit].stations.includes(station), `${lesson.title} unit`);
    }
});

test('worksheet thinking questions come from the chosen scope', () => {
    const extras = pickExtras(units[0].stations);
    assert.ok(extras.sort && extras.order && extras.writing);
    assert.equal(extras.sort.items.length, 4);
    assert.equal(extras.order.shown.length, 4);
    const line = timelines.find(t => t.unit === 0).events;
    const positions = extras.order.answer.map(mark => line.indexOf(extras.order.shown['㉠㉡㉢㉣'.indexOf(mark)]));
    assert.deepEqual(positions, [...positions].sort((a, b) => a - b), 'answer key lists events in time order');
});

test('class roster reads pasted resume codes and reports misconceptions', () => {
    const code = encodeProgress({ number: 7, avatar: avatars[1], quests: { q1: { done: true }, q2: { stage: 3 } } }, questOrder, avatars);
    const { rows, bad } = parseCodes(`김하늘 ${code}\n잘못된 줄 12345\n${code.replace('-', '')}`);
    assert.equal(rows.length, 2);
    assert.equal(bad.length, 1);
    assert.equal(rows[0].name, '김하늘');
    assert.equal(rows[0].number, 7);
    assert.equal(rows[0].quests.q1.done, true);
    const report = misconceptions([
        { extras: { review: { 'q1|settle': { q: 'q1', c: 'settle' } } } },
        { extras: { review: { 'q1|settle': { q: 'q1', c: 'settle' }, 'q2|bronze': { q: 'q2', c: 'bronze' } } } },
    ]);
    assert.equal(report[0].count, 2);
    assert.equal(report[0].station.id, 'q1');
});

// ---------- 정답을 겉모습으로 짐작할 수 없게 ----------
const plainText = text => String(text).replace(/\*\*/g, '');
function longestRate(items) {
    const longest = items.filter(({ right, wrong }) => plainText(right).length > Math.max(...wrong.map(w => plainText(w).length)));
    return longest.length / items.length;
}

test('the correct choice does not stand out by its length', () => {
    const groups = {
        '개념 도전': stations.flatMap(mastery).filter(q => q.type === 'choice').map(q => ({ right: q.choices[q.answer], wrong: q.choices.filter((_, i) => i !== q.answer) })),
        '이야기 카드': stations.flatMap(reading).map(c => ({ right: c.check.choices.find(x => x.correct).t, wrong: c.check.choices.filter(x => !x.correct).map(x => x.t) })),
        '생활 체험': stations.flatMap(scenes).filter(x => !x.open).map(x => ({ right: x.choices.find(c => c.good || c.correct).t, wrong: x.choices.filter(c => !(c.good || c.correct)).map(c => c.t) })),
        '유물 탐정': stations.flatMap(artifacts).flatMap(a => [a.useQ, a.eraQ]).map(q => ({ right: q.choices.find(c => c.correct || c.good).t, wrong: q.choices.filter(c => !(c.correct || c.good)).map(c => c.t) })),
        '도전 문제': Object.values(CHALLENGE).flat().map(q => ({ right: q.choices.find(x => x.correct).t, wrong: q.choices.filter(x => !x.correct).map(x => x.t) })),
    };
    // 보기 셋이면 우연히 정답이 가장 길 확률은 약 33%. 조금 여유를 두고 40%까지만 허용
    for (const [name, items] of Object.entries(groups)) assert.ok(longestRate(items) <= 0.4, `${name}: 정답이 가장 긴 문제 ${Math.round(longestRate(items) * 100)}%`);
});

test('OX answers are balanced overall and mixed in every station', () => {
    const all = stations.flatMap(mastery).filter(q => q.type === 'ox');
    const rate = all.filter(q => q.answer).length / all.length;
    assert.ok(rate >= 0.4 && rate <= 0.6, `O 비율 ${Math.round(rate * 100)}%`);
    for (const s of stations) {
        const ox = mastery(s).filter(q => q.type === 'ox');
        const o = ox.filter(q => q.answer).length;
        assert.ok(o >= 2 && ox.length - o >= 2, `${s.id}: O ${o} / X ${ox.length - o}`);
    }
});

test('reading cards stay short enough for one sitting', () => {
    for (const card of stations.flatMap(reading)) {
        const length = plainText(card.text.join('')).length;
        assert.ok(length <= 400, `${card.title}: ${length}자`);
    }
});

test('every concept points at a real reading card to relearn from', () => {
    for (const s of stations) {
        const concepts = new Set(mastery(s).map(q => q.concept));
        const titles = reading(s).map(card => card.title);
        for (const concept of concepts) {
            assert.ok(titles.includes(CONCEPT_CARDS[s.id]?.[concept]), `${s.id}:${concept} has no card`);
            assert.equal(cardForConcept(s, concept).card.title, CONCEPT_CARDS[s.id][concept]);
        }
        for (const concept of Object.keys(CONCEPT_CARDS[s.id])) assert.ok(concepts.has(concept), `${s.id}:${concept} is not used`);
    }
});

test('shared local places are added to the list instead of replacing it', () => {
    const place = name => ({ name, title: '제목', text: '', lat: 37, lon: 127, station: 'q1' });
    const merged = mergeLocal([{ ...place('가'), id: 'local-0' }, { ...place('나'), id: 'local-1' }], [place('다'), { ...place('나'), title: '새 제목' }]);
    assert.deepEqual(merged.list.map(p => p.name), ['가', '나', '다']);
    assert.equal(merged.list[1].id, 'local-1');
    assert.equal(merged.list[1].title, '새 제목');
    assert.deepEqual([merged.added, merged.updated, merged.full], [1, 1, 0]);
    const many = Array.from({ length: MAX_LOCAL }, (_, i) => place(`곳${i}`));
    assert.equal(mergeLocal(many, [place('넘침')]).full, 1);
});

test('every station asks questions that need evidence or reasons, not only recall', () => {
    for (const s of stations) {
        const think = mastery(s).filter(q => q.think);
        assert.ok(think.length >= 3, `${s.id}: 생각하는 문제 ${think.length}개`);
        assert.ok(new Set(think.map(q => q.concept)).size >= 3, `${s.id}: 서로 다른 개념 3개 이상`);
    }
});

test('every station has one open scene whose choices all lead somewhere', () => {
    for (const s of stations) {
        const open = scenes(s).filter(x => x.open);
        assert.equal(open.length, 1, s.id);
        const [scene] = open;
        assert.ok(scene.ask && scene.learned && scene.choices.length === 3, s.id);
        for (const c of scene.choices) assert.ok(c.result && !c.good && !c.correct, `${s.id}: ${c.t}`);
        for (const x of scenes(s).filter(y => !y.open)) assert.equal(x.choices.filter(c => c.good || c.correct).length, 1, x.text);
    }
});

test('every person answers interview questions and women are part of the cast', () => {
    for (const p of people) assert.ok(INTERVIEWS[p.id]?.length >= 2, p.id);
    for (const key of Object.keys(INTERVIEWS)) assert.ok(people.some(p => p.id === key), key);
    for (const id of ['seondeok', 'saimdang', 'mandeok', 'estherpark', 'leeeunsuk', 'namjahyeon']) assert.ok(people.some(p => p.id === id), id);
});

test('reading cards that name a picture have one, and every diagram is used', () => {
    const cards = stations.flatMap(reading);
    for (const card of cards.filter(c => /^[a-zA-Z]/.test(c.art))) assert.ok(hasPicture(card.art), `${card.title}: ${card.art}`);
    for (const [key, svg] of Object.entries(diagrams)) {
        assert.ok(cards.some(c => c.art === key), `쓰이지 않는 그림: ${key}`);
        assert.match(svg, /role="img" aria-label="[^"]{10,}"/, key);
    }
});
