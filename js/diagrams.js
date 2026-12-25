// 이야기 카드의 설명 그림(흐름·신분·비교·간단한 지도). 글에 있는 내용만 한눈에 정리했어요.
// 지도는 위치를 어림하는 간단한 그림이라 실제 국경이나 거리를 나타내지 않아요.
import { outline, jeju } from '../content/places.js';

const INK = '#2f2a25';
const SOFT = '#6b5f52';
const ACCENT = '#9a4a26';
const W = 360;
const FONT = "font-family=\"Pretendard,'Apple SD Gothic Neo','Malgun Gothic',sans-serif\"";

const text = (x, y, value, size = 15, { weight = 700, fill = INK, anchor = 'middle' } = {}) =>
    `<text x="${x}" y="${y}" font-size="${size}" font-weight="${weight}" fill="${fill}" text-anchor="${anchor}">${value}</text>`;
const lines = (x, y, values, size, options, gap = 1.3) => values.map((value, i) => text(x, Math.round(y + i * size * gap), value, size, options)).join('');
const box = (x, y, w, h, fill, stroke = '#cbb893') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="12" fill="${fill}" stroke="${stroke}" stroke-width="2"/>`;
const frame = (label, height, body) =>
    `<svg class="diagram" viewBox="0 0 ${W} ${height}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${label}"><rect width="${W}" height="${height}" rx="16" fill="#fbf5e9"/><g ${FONT}>${body}</g></svg>`;

// 순서·흐름: items = [[그림, 제목, 설명줄…]…]
function flow(label, items, note = '', arrows = true) {
    const gap = 16;
    const w = (W - 20 - gap * (items.length - 1)) / items.length;
    const body = items.map(([emoji, title, ...rest], i) => {
        const x = 10 + i * (w + gap);
        const mid = x + w / 2;
        return box(x, 14, w, 128, '#fff') + text(mid, /^\d/.test(emoji) ? 48 : 52, emoji, /^\d/.test(emoji) ? 22 : 30) + text(mid, 82, title, items.length > 3 ? 14 : 16)
            + lines(mid, 104, rest, 13, { weight: 500, fill: SOFT })
            + (arrows && i < items.length - 1 ? `<path d="M${x + w + 3} 72 l10 6 -10 6z" fill="${ACCENT}"/>` : '');
    }).join('');
    return frame(label, note ? 178 : 156, body + (note ? text(W / 2, 166, note, 14, { fill: ACCENT }) : ''));
}

// 신분처럼 층이 있는 것: levels = [[이름, 설명, 색]…] 위에서 아래로 넓어짐
function tiers(label, levels, note = '') {
    const h = 44;
    const body = levels.map(([name, desc, color], i) => {
        const w = 220 + (120 * i) / Math.max(1, levels.length - 1);
        const y = 12 + i * (h + 6);
        return box((W - w) / 2, y, w, h, color) + text(W / 2, y + 19, name, 16) + text(W / 2, y + 37, desc, 13, { weight: 500 });
    }).join('');
    const height = 12 + levels.length * (h + 6) + 6;
    return frame(label, note ? height + 24 : height, body + (note ? text(W / 2, height + 12, note, 14, { fill: ACCENT }) : ''));
}

// 둘을 나란히 견주기: side = [그림, 제목, 줄…]
function versus(label, left, right, middle = '', note = '') {
    const side = ([emoji, title, ...rest], x, fill) => box(x, 14, 156, 142, fill) + text(x + 78, 52, emoji, 30) + text(x + 78, 82, title, 16)
        + lines(x + 78, 106, rest, 13.5, { weight: 500, fill: SOFT }, 1.4);
    return frame(label, note ? 192 : 170, side(left, 10, '#fff') + side(right, 194, '#fff')
        + `<circle cx="180" cy="84" r="17" fill="${ACCENT}"/>` + text(180, 90, middle || '↔', middle.length > 1 ? 12 : 16, { fill: '#fff' })
        + (note ? text(W / 2, 180, note, 14, { fill: ACCENT }) : ''));
}

// 간단한 지도: view = [위도 위, 위도 아래, 경도 가운데], marks = [[위도, 경도, 이름, 방향, 색]…], arrows = [[[위도,경도],[위도,경도],색]…]
function map(label, { view, height = 280, zones = [], arrows = [], marks = [], line = null, notes = [] }) {
    const [top, bottom, center] = view;
    const scale = height / (top - bottom);
    const at = ([lat, lon]) => [Math.round(W / 2 + (lon - center) * scale * 0.8), Math.round((top - lat) * scale)];
    const land = 'M' + outline.map(point => at(point).join(',')).join('L') + 'Z';
    const [jx, jy] = at(jeju);
    // 점이 셋 이상이면 바닷길처럼 돌아가는 길
    const arrow = parts => {
        const color = typeof parts[parts.length - 1] === 'string' ? parts[parts.length - 1] : ACCENT;
        const points = parts.filter(Array.isArray).map(at);
        const [x1, y1] = points[points.length - 2];
        const [x2, y2] = points[points.length - 1];
        const angle = Math.atan2(y2 - y1, x2 - x1);
        const wing = a => `${Math.round(x2 - 11 * Math.cos(angle + a))},${Math.round(y2 - 11 * Math.sin(angle + a))}`;
        return `<path d="M${points.slice(0, -1).map(point => point.join(',')).join('L')}L${Math.round(x2 - 7 * Math.cos(angle))},${Math.round(y2 - 7 * Math.sin(angle))}" stroke="${color}" stroke-width="4" stroke-linejoin="round" fill="none"/><path d="M${x2},${y2}L${wing(0.45)}L${wing(-0.45)}Z" fill="${color}"/>`;
    };
    const mark = ([lat, lon, name, side = 'right', color = '#1f5f8b']) => {
        const [x, y] = at([lat, lon]);
        const place = { right: [x + 10, y + 5, 'start'], left: [x - 10, y + 5, 'end'], up: [x, y - 11, 'middle'], down: [x, y + 21, 'middle'] }[side];
        return `<circle cx="${x}" cy="${y}" r="6" fill="${color}" stroke="#fff" stroke-width="2"/><g stroke="#fff" stroke-width="4" paint-order="stroke" stroke-linejoin="round">${text(place[0], place[1], name, 14, { anchor: place[2] })}</g>`;
    };
    const zone = ([lat, lon, rx, ry, color]) => { const [x, y] = at([lat, lon]); return `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${color}" fill-opacity=".55"/>`; };
    const id = `m${label.length}${Math.round(top * 10)}${marks.length}${arrows.length}${zones.length}`;
    return `<svg class="diagram" viewBox="0 0 ${W} ${height}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${label}"><defs><clipPath id="${id}"><rect width="${W}" height="${height}" rx="16"/></clipPath></defs><g clip-path="url(#${id})" ${FONT}><rect width="${W}" height="${height}" fill="#d6e6ee"/><path d="${land}" fill="#f7ecd2" stroke="#b79a68" stroke-width="2"/><ellipse cx="${jx}" cy="${jy}" rx="14" ry="8" fill="#f7ecd2" stroke="#b79a68" stroke-width="2"/>`
        + zones.map(zone).join('')
        + (line ? `<path d="M${line.map(point => at(point).join(',')).join('L')}" stroke="#b91c1c" stroke-width="3" stroke-dasharray="7 5" fill="none"/>` : '')
        + arrows.map(arrow).join('') + marks.map(mark).join('')
        + notes.map(([x, y, value, size = 14, anchor = 'middle']) => `<g stroke="#fff" stroke-width="4" paint-order="stroke" stroke-linejoin="round">${text(x, y, value, size, { anchor, fill: ACCENT })}</g>`).join('')
        + '</g></svg>';
}

const LINE38 = [[38, 124.6], [38, 129.2]];

export const diagrams = {
    // q1
    dgPrehistory: flow('글자가 없던 시대에는 유물과 유적을 보고 생활을 짐작한다', [['🏺', '유물', '도구, 그릇'], ['🛖', '유적', '집터, 무덤'], ['💭', '생활 짐작', '어떻게', '살았을까?']], '글자 기록이 없어요 → 선사 시대'),
    dgSites: map('선사 시대 유적 지도: 연천 전곡리, 서울 암사동, 공주 석장리', { view: [39.2, 35.4, 127.4], marks: [[38.02, 127.06, '연천 전곡리(구석기)'], [37.56, 127.17, '서울 암사동(신석기)', 'right', '#9a4a26'], [36.45, 127.18, '공주 석장리(구석기)']] }),
    // q2
    dgDangun: flow('단군 이야기의 흐름: 환웅이 내려오고 웅녀와 결혼해 단군왕검을 낳고 고조선을 세웠다', [['☁️', '환웅', '하늘에서', '내려옴'], ['🐻', '웅녀', '곰이', '사람이 됨'], ['👑', '단군왕검', '고조선을', '세움']], '널리 인간을 이롭게 하라'),
    dgEightLaws: tiers('8조법 가운데 전해지는 세 조항과 짐작할 수 있는 생활', [['사람을 죽이면 사형', '생명을 중요하게 여김', '#fde2d3'], ['다치게 하면 곡식으로 갚음', '농사와 노동력이 중요함', '#fbeec2'], ['훔치면 노비, 또는 50만 전', '개인 재산·신분·화폐가 있음', '#dcebd7']]),
    dgArtifactRange: versus('유물이 나온 곳과 직접 다스린 땅은 구분해야 한다', ['🗡️', '유물이 나온 곳', '문화가 전해진', '범위를 짐작'], ['🗺️', '직접 다스린 땅', '다른 자료도', '함께 살펴야 함'], '≠', '유물만으로 영토를 단정하지 않아요'),
    // q3
    dgThreeRanks: tiers('삼국 시대의 신분과 생활: 귀족, 평민, 천민', [['귀족', '땅과 노비를 가지고 나랏일을 정함', '#fbeec2'], ['평민', '농사를 짓고 세금을 냄', '#dcebd7'], ['천민(대부분 노비)', '주인의 땅과 집에서 일함', '#e3e0db']]),
    dgMuralSize: frame('벽화에서 귀족은 크게, 시종은 작게 그려 신분의 차이를 나타냈다', 176, box(10, 12, 340, 118, '#fff')
        + '<circle cx="130" cy="46" r="15" fill="#e9b98a"/><path d="M100 118c0-36 12-54 30-54s30 18 30 54z" fill="#9a4a26"/><circle cx="215" cy="80" r="9" fill="#e9b98a"/><path d="M199 118c0-18 6-27 16-27s16 9 16 27z" fill="#7c8f86"/><circle cx="260" cy="80" r="9" fill="#e9b98a"/><path d="M244 118c0-18 6-27 16-27s16 9 16 27z" fill="#7c8f86"/>'
        + text(60, 72, '귀족', 16) + text(312, 104, '시종', 16) + text(W / 2, 156, '실제 키가 아니라 신분의 차이를 나타낸 그림', 14, { fill: ACCENT })),
    dgHanRiver: map('한강 유역을 차지한 순서: 4세기 백제, 5세기 고구려, 6세기 신라', { view: [40.4, 34.2, 127.6], zones: [[37.4, 127.3, 42, 24, '#f2a65a']], arrows: [[[38.9, 126.1], [37.75, 126.8], '#9a4a26'], [[36.1, 128.9], [37.1, 127.7], '#1f5f8b']], marks: [[37.4, 126.95, '백제 4세기', 'left', '#2d6a4f'], [39.03, 125.85, '고구려 5세기', 'up', '#9a4a26'], [35.85, 129.2, '신라 6세기', 'down', '#1f5f8b']], notes: [[222, 128, '한강 유역']] }),
    // q4
    dgUnification: flow('신라의 통일 과정: 당과 손잡고 660년 백제, 668년 고구려를 무너뜨리고 676년 당을 몰아냈다', [['🤝', '당과 연합', '김춘추'], ['660', '백제', '무너짐'], ['668', '고구려', '무너짐'], ['676', '통일', '당을', '몰아냄']]),
    dgNorthSouth: map('남북국 시대: 남쪽에 통일신라, 북쪽에 발해', { view: [45.2, 33.6, 128], height: 300, zones: [[42.2, 128.6, 118, 66, '#8fb8a8'], [36.4, 128, 48, 52, '#e8b27a']], arrows: [[[40.9, 129.2], [37.3, 129.0], '#9a4a26']], marks: [[35.85, 129.2, '경주', 'right']], notes: [[196, 74, '발해', 20], [178, 238, '통일신라', 18], [246, 158, '신라도', 14]] }),
    dgCheonghaejin: map('청해진을 중심으로 신라, 당, 일본을 이은 바닷길', { view: [37.4, 32.6, 126.6], arrows: [[[34.2, 126.6], [34.9, 123.9]], [[34.2, 126.9], [33.5, 129.7]]], marks: [[34.32, 126.75, '청해진(완도)', 'up', '#9a4a26'], [35.85, 129.2, '경주', 'left']], notes: [[36, 128, '당', 18], [324, 250, '일본', 18]] }),
    dgVillageRecord: frame('신라 촌락 문서에 적힌 한 마을: 사람 147명, 말 25마리, 뽕나무 1,004그루', 176, box(20, 12, 320, 118, '#fff8e6')
        + [['👨‍👩‍👧', '사람', '147명'], ['🐎', '말', '25마리'], ['🌳', '뽕나무', '1,004그루']].map(([e, a, b], i) => text(74 + i * 106, 54, e, 30) + text(74 + i * 106, 84, a, 15) + text(74 + i * 106, 108, b, 15, { fill: ACCENT })).join('')
        + text(W / 2, 156, '나라가 세금과 일을 정하려고 조사했어요', 14, { fill: ACCENT })),
    // q5
    dgGoryeoStart: flow('고려의 건국과 통일: 후삼국, 918년 고려 건국, 936년 후삼국 통일', [['⚔️', '후삼국', '다시 세', '나라로'], ['918', '고려 건국', '왕건,', '도읍 개경'], ['936', '통일', '발해 사람도', '받아들임']], '고려 = 고구려를 잇는다는 뜻'),
    dgGoryeoExam: versus('고려는 과거제로 능력을 중시했지만 양인과 천인의 신분 구분이 있었다', ['📝', '과거제', '시험으로', '능력 있는 관리를 뽑음'], ['⚖️', '신분제', '양인과 천인으로', '나뉨'], '함께', '능력을 중시했지만 기회가 같지는 않았어요'),
    dgGoryeoFamily: versus('고려에서는 딸과 아들이 재산을 똑같이 나누어 받았다', ['👧', '딸', '재산 절반', '제사도 돌아가며'], ['👦', '아들', '재산 절반', '제사도 돌아가며'], '=', '손변의 재판: 남매가 반씩 나누어라'),
    dgByeokrando: map('벽란도로 찾아온 송, 일본, 아라비아 상인', { view: [40.6, 33.2, 126.8], arrows: [[[36.9, 123.2], [37.7, 126.0]], [[33.7, 129.6], [33.9, 125.7], [36.8, 125.4], [37.7, 126.1]], [[34.6, 123.0], [37.4, 125.7], '#1f5f8b']], marks: [[37.95, 126.35, '벽란도', 'up', '#9a4a26'], [38.0, 126.75, '개경', 'right']], notes: [[42, 128, '송', 18], [316, 270, '일본', 18], [58, 262, '아라비아', 15]] }),
    dgGoryeoWars: versus('거란에는 서희의 담판과 강감찬의 귀주 대첩으로, 몽골에는 강화도와 충주성에서 맞섰다', ['🗣️', '거란의 침입', '서희: 외교 담판', '강감찬: 귀주 대첩'], ['🛡️', '몽골의 침입', '강화도로 도읍을 옮김', '김윤후: 충주성 전투'], '·'),
    dgAfterMongol: flow('몽골과의 전쟁 뒤: 전쟁 피해, 강화와 개경으로 돌아옴, 원의 간섭과 문화 교류', [['💔', '전쟁 피해', '땅이', '황폐해짐'], ['🕊️', '강화', '개경으로', '돌아옴'], ['↔️', '간섭과 교류', '변발·족두리', '고려 음식']]),
    dgCotton: flow('목화가 옷을 바꾼 과정: 씨앗 전래, 재배 성공, 실과 옷감, 무명옷 보급', [['🌰', '씨앗 전래', '문익점'], ['🌱', '재배 성공', '정천익과', '여러 해'], ['🧵', '실·옷감', '기술을', '퍼뜨림'], ['🧥', '무명옷', '따뜻한', '옷']]),
    // q6
    dgHanyang: frame('한양: 가운데 경복궁, 동쪽 종묘, 서쪽 사직단', 178, '<path d="M60 122 Q90 20 180 26 Q270 20 300 122 Q240 150 180 146 Q120 150 60 122Z" fill="#e6eedb" stroke="#8a9a72" stroke-width="3"/>'
        + text(180, 66, '👑', 32) + text(180, 90, '경복궁', 16) + text(112, 94, '🌾', 24) + text(112, 116, '사직단', 15) + text(250, 94, '🏛️', 24) + text(250, 116, '종묘', 15)
        + text(W / 2, 168, '종묘: 왕실 조상 · 사직단: 땅과 곡식의 신', 14, { fill: ACCENT })),
    dgSchoolPath: flow('조선의 배움: 서당, 향교와 서원, 성균관, 과거 시험', [['📖', '서당', '한자와', '예절'], ['🏡', '향교·서원', '지방의', '배움터'], ['🏛️', '성균관', '가장 높은', '교육 기관'], ['📝', '과거', '관리를', '뽑음']]),
    dgFourRanks: tiers('조선의 신분: 양반, 중인, 상민, 천민', [['양반', '관리가 되거나 학문을 함', '#fbeec2'], ['중인', '통역·의술 같은 전문 기술', '#dcebd7'], ['상민', '농사·물건 만들기·장사, 세금과 군대', '#d9e8f2'], ['천민', '노비가 대부분', '#e3e0db']], '법으로는 양인과 천인으로 나누었어요'),
    dgWomenChange: versus('조선 전기에는 딸도 재산을 고르게 받기도 했고, 후기로 갈수록 아들 중심이 되었다', ['👧👦', '조선 전기', '재산을 고르게', '제사도 돌아가며'], ['👦', '조선 후기', '아들 중심의', '가족 질서'], '→', '같은 조선이라도 시기에 따라 달랐어요'),
    // q7
    dgManchuWar: versus('남한산성에서 싸우자는 의견과 화해하자는 의견이 맞섰다', ['🛡️', '싸우자', '명과의 의리를', '지켜야 한다'], ['🕊️', '화해하자', '청의 군사력이 강해', '버티기 어렵다'], '1636', '병자호란 → 인조의 항복 → 청의 영향'),
    dgWorldView: versus('천하도는 중국이 가운데 있고, 새 지도와 지구의는 여러 나라와 바다를 보여 준다', ['🧭', '천하도', '중국이 가운데', '상상의 나라들'], ['🌐', '새 지도·지구의', '둥근 지구', '여러 나라와 바다'], '→', '세계를 보는 생각이 넓어졌어요'),
    dgSilhak: flow('실학자들의 연구: 정약용, 박지원, 김정호', [['🏗️', '정약용', '거중기', '『목민심서』'], ['🐂', '박지원', '수레와 배를', '쓰자'], ['🗺️', '김정호', '「대동', '여지도」']], '백성에게 쓸모 있는 학문', false),
    dgEquality: versus('천주교와 동학은 출발은 달랐지만 평등의 생각이 백성에게 희망이 되었다', ['✝️', '천주교', '서양 학문으로', '들어옴'], ['🌅', '동학', '우리 것을 지키려는', '뜻을 담음'], '≠', '함께 전한 생각: 모든 사람은 평등하다'),
    // q8
    dgUnequalTreaty: versus('강화도 조약이 불평등한 까닭: 일본인을 조선의 법으로 벌할 수 없고 바닷가를 마음대로 조사했다', ['⚓', '일본', '죄지어도 조선 법을', '안 받음 · 바닷가 조사'], ['🚢', '조선', '항구를 열게 됨', '같은 권리는 없음'], '≠', '1876년 강화도 조약 = 불평등 조약'),
    // q9
    dgLossTimeline: flow('나라를 빼앗긴 과정: 1905년 을사늑약, 헤이그 특사와 의병, 1909년 안중근 의거, 1910년 국권 피탈', [['1905', '을사늑약', '외교권을', '빼앗김'], ['✉️', '저항', '헤이그 특사', '의병'], ['1909', '안중근', '하얼빈', '의거'], ['1910', '국권 피탈', '일제', '강점기']]),
    dgColonialRule: flow('일제의 통치 모습: 1910년대 헌병 경찰, 3·1 운동 이후 민족 분열, 1930년대 후반 우리말 금지', [['1910', '년대', '헌병 경찰', '토지 조사'], ['1919', '3·1 운동 뒤', '방법만 바꿈', '민족 분열'], ['1930', '년대 후반', '우리말 금지', '창씨개명']], '모습은 달라졌지만 지배는 이어졌어요'),
    dgRailway: map('평야의 쌀이 철도로 군산항에 모여 일본으로 실려 갔다', { view: [38.2, 33.2, 127.6], arrows: [[[35.75, 127.6], [35.95, 126.95], '#2d6a4f'], [[35.85, 126.4], [34.2, 125.8], [33.75, 127.2], [33.8, 129.7]]], marks: [[35.98, 126.72, '군산항', 'up', '#9a4a26']], notes: [[222, 150, '평야의 쌀', 14], [322, 240, '일본', 18]] }),
    // q10
    dgLine38: map('38도선을 경계로 남쪽에는 미군, 북쪽에는 소련군이 들어왔다', { view: [43.2, 33.6, 127.8], height: 300, line: LINE38, marks: [[37.56, 126.98, '서울', 'right']], notes: [[180, 96, '소련군', 17], [186, 232, '미군', 17], [262, 169, '38도선', 15]] }),
    dgWarFlow: flow('6·25 전쟁의 흐름: 북한군 남침, 유엔군 참전과 인천 상륙 작전, 중국군 참전과 1·4 후퇴, 38도선 부근의 싸움', [['⬇️', '남침', '1950.6.25', '낙동강까지'], ['⬆️', '반격', '유엔군', '인천 상륙'], ['⬇️', '1·4 후퇴', '중국군', '참전'], ['↔️', '맞섬', '38도선', '부근']]),
    dgAfterWar: flow('전쟁 뒤: 1953년 정전, 생활 회복, 1983년 이산가족 찾기, 오늘날까지 이어진 분단', [['1953', '정전', '싸움을', '멈춤'], ['🏗️', '회복', '집·학교', '다시 세움'], ['1983', '이산가족', '찾기 방송'], ['🕊️', '오늘', '분단이', '이어짐']]),
};
