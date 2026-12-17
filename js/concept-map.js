// 개념 → 이야기 카드 연결: 헷갈린 개념을 다시 배울 이야기 카드를 찾아요(맞춤 복습 경로).
// 개념 도전 문제의 정답·해설에서 굵게 쓴 핵심어를 모아, 그 낱말이 가장 많이 나오는 카드를 골라요.
// 굵은 핵심어가 카드에 없으면 정답·해설·분류 항목의 낱말(조사를 뗀 3글자 이상)로 한 번 더 찾아요.
const plain = text => String(text || '').replace(/\*\*/g, '');
const PARTICLES = /(으로|에서|에게|까지|부터|처럼|이에요|예요|이다|했어요|었어요|았어요|해요|이|가|을|를|은|는|의|에|와|과|도|로)$/;
const cache = new Map();
const questionsOf = (station, concept) => station.quest.stages.find(s => s.type === 'mastery').questions.filter(q => q.concept === concept);

export function conceptKeywords(station, concept, loose = false) {
    const questions = questionsOf(station, concept);
    const words = new Set();
    if (!loose) {
        for (const q of questions) {
            for (const m of String(q.explain || '').matchAll(/\*\*([^*]+)\*\*/g)) words.add(m[1].trim());
            if (q.type === 'choice') words.add(plain(q.choices[q.answer]));
        }
    } else {
        const texts = questions.flatMap(q => [q.type === 'choice' ? q.choices[q.answer] : '', q.explain, ...(q.items || []).map(item => item.t)]);
        for (const token of plain(texts.join(' ')).split(/[\s,.·「」『』()?!"]+/)) {
            const stem = token.replace(PARTICLES, '');
            if (stem.length >= 3) words.add(stem);
        }
    }
    return [...words].filter(word => word.length >= 2 && word.length <= 20);
}

function bestCard(cards, words) {
    let best = null;
    let bestScore = 0;
    cards.forEach((card, index) => {
        const text = plain([card.title, ...card.text].join(' '));
        const score = words.reduce((sum, word) => sum + (text.includes(word) ? 1 : 0), 0);
        if (score > bestScore) { bestScore = score; best = { index, card }; }
    });
    return best;
}

// 결과: { index, card } 또는 null
export function cardForConcept(station, concept) {
    const key = `${station.id}|${concept}`;
    if (!cache.has(key)) {
        const cards = station.quest.stages.find(s => s.type === 'reading').cards;
        cache.set(key, bestCard(cards, conceptKeywords(station, concept)) || bestCard(cards, conceptKeywords(station, concept, true)));
    }
    return cache.get(key);
}
