// 아이스크림미디어 『사회 5-2』(2022 개정, 한춘희 외) 교과서 쪽수와 정거장 연결표
// 출처: 아이스크림 교과서 공개 지도서 차례. 교과서가 바뀌면 여기만 고쳐 주세요.
export const TEXTBOOK = {
    name: '아이스크림 사회 5-2',
    pages: {
        q1: '12~17쪽', // 구석기·신석기 시대
        q2: '18~27쪽', // 청동기 시대, 고조선
        q3: '28~39쪽', // 삼국과 가야
        q4: '40~45쪽', // 통일신라와 발해
        q5: '46~63쪽', // 고려
        q6: '76~89쪽', // 유교와 조선 사회, 세종
        q7: '90~103쪽', // 임진왜란·병자호란, 조선 후기
        q8: '104~115쪽', // 개항과 근대 문물
        q9: '122~139쪽', // 식민 통치와 저항
        q10: '140~159쪽', // 8·15 광복과 6·25 전쟁
    },
};

// 정거장 묶음(단원 범위)의 쪽수: 첫 정거장의 시작 쪽 ~ 마지막 정거장의 끝 쪽
export function pagesFor(stationIds) {
    const ranges = stationIds.map(id => TEXTBOOK.pages[id]).filter(Boolean);
    if (!ranges.length) return '';
    const first = ranges[0].split('~')[0].replace('쪽', '');
    const last = ranges[ranges.length - 1].replace('쪽', '').split('~').pop();
    return first === last ? `${first}쪽` : `${first}~${last}쪽`;
}
