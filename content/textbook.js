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

// 교과서 차시 → 앱의 정거장·이야기 카드(card: 이야기 카드 번호, 0부터)
// "오늘 배울 곳" 바로가기에 써요. 차시 번호와 쪽은 아이스크림 지도서 차례 기준이에요.
export const LESSONS = [
    { unit: 0, n: '2차시', title: '구석기 시대 사람들의 생활 모습', pages: '12~14쪽', station: 'q1', card: 1 },
    { unit: 0, n: '3차시', title: '신석기 시대 사람들의 생활 모습', pages: '15~17쪽', station: 'q1', card: 2 },
    { unit: 0, n: '4~5차시', title: '청동기 시대 사람들의 생활 모습', pages: '18~23쪽', station: 'q2', card: 0 },
    { unit: 0, n: '6차시', title: '고조선 사람들의 생활 모습', pages: '24~27쪽', station: 'q2', card: 3 },
    { unit: 0, n: '7~8차시', title: '삼국과 가야의 성립과 발전 과정', pages: '28~33쪽', station: 'q3', card: 0 },
    { unit: 0, n: '9~10차시', title: '삼국과 가야 사람들의 생활 모습', pages: '34~39쪽', station: 'q3', card: 4 },
    { unit: 0, n: '11차시', title: '통일신라의 발전과 사람들의 생활 모습', pages: '40~42쪽', station: 'q4', card: 0 },
    { unit: 0, n: '12차시', title: '발해의 발전과 사람들의 생활 모습', pages: '43~45쪽', station: 'q4', card: 1 },
    { unit: 0, n: '13차시', title: '고려의 건국 과정', pages: '46~48쪽', station: 'q5', card: 0 },
    { unit: 0, n: '14차시', title: '고려 사회의 모습', pages: '49~52쪽', station: 'q5', card: 1 },
    { unit: 0, n: '15~16차시', title: '고려와 주변 나라들의 관계', pages: '53~57쪽', station: 'q5', card: 3 },
    { unit: 0, n: '17~18차시', title: '고려의 문화와 사람들의 생활 모습', pages: '58~63쪽', station: 'q5', card: 6 },
    { unit: 1, n: '2~3차시', title: '유교를 바탕으로 건국한 조선', pages: '76~81쪽', station: 'q6', card: 0 },
    { unit: 1, n: '4~5차시', title: '유교 질서에 따른 조선 사회의 모습', pages: '82~86쪽', station: 'q6', card: 1 },
    { unit: 1, n: '6차시', title: '조선의 발전에 따른 사람들의 생활 모습', pages: '87~89쪽', station: 'q6', card: 5 },
    { unit: 1, n: '7차시', title: '조선과 주변 나라들의 관계', pages: '90~93쪽', station: 'q7', card: 0 },
    { unit: 1, n: '8차시', title: '조선 후기의 경제적 변화', pages: '94~96쪽', station: 'q7', card: 2 },
    { unit: 1, n: '9차시', title: '조선 후기 달라진 사회 모습', pages: '97~99쪽', station: 'q7', card: 3 },
    { unit: 1, n: '10차시', title: '서민 문화에 나타난 사람들의 생활 모습', pages: '100~103쪽', station: 'q7', card: 7 },
    { unit: 1, n: '11~13차시', title: '개항 이후 달라진 사회와 사람들의 생활 모습', pages: '104~115쪽', station: 'q8', card: 0 },
    { unit: 2, n: '2차시', title: '일제에 맞서 나라를 지키려고 저항한 사람들의 노력', pages: '122~124쪽', station: 'q9', card: 0 },
    { unit: 2, n: '3차시', title: '일제 통치 시기 우리 민족의 고통과 저항', pages: '125~127쪽', station: 'q9', card: 1 },
    { unit: 2, n: '4차시', title: '3·1 운동과 대한민국 임시 정부의 노력', pages: '128~130쪽', station: 'q9', card: 2 },
    { unit: 2, n: '5차시', title: '3·1 운동 이후 일어난 다양한 민족 운동', pages: '131~133쪽', station: 'q9', card: 3 },
    { unit: 2, n: '6차시', title: '일제 통치 시기 달라진 사회와 사람들의 생활 모습', pages: '134~139쪽', station: 'q9', card: 5 },
    { unit: 2, n: '7차시', title: '8·15 광복 이후 달라진 사회와 사람들의 생활 모습', pages: '140~145쪽', station: 'q10', card: 0 },
    { unit: 2, n: '8차시', title: '6·25 전쟁과 사람들의 생활 모습', pages: '146~150쪽', station: 'q10', card: 3 },
    { unit: 2, n: '9차시', title: '6·25 전쟁 이후 달라진 사회와 사람들의 생활 모습', pages: '151~159쪽', station: 'q10', card: 5 },
];
