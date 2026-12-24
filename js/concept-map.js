// 개념 → 이야기 카드 연결: 헷갈린 개념을 다시 배울 이야기 카드를 찾아요(맞춤 복습 경로).
// 어느 카드로 보낼지는 content/concept-cards.js 에 한 개념씩 정해 두었어요.
import { CONCEPT_CARDS } from '../content/concept-cards.js';

// 결과: { index, card } 또는 null
export function cardForConcept(station, concept) {
    const title = CONCEPT_CARDS[station.id]?.[concept];
    const cards = station.quest.stages.find(s => s.type === 'reading').cards;
    const index = cards.findIndex(card => card.title === title);
    return index >= 0 ? { index, card: cards[index] } : null;
}
