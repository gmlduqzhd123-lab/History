# 실제 유물 사진 넣는 방법

지금 앱의 유물 그림은 모두 직접 그린 그림(SVG)이에요. 이 폴더에 사진을 넣고 `content/photos.js`에 한 줄을 적으면 그림 대신 사진이 보여요.
사진을 불러오지 못하면(파일 이름이 틀렸거나 인터넷이 끊겼을 때) 자동으로 원래 그림이 보이니 안심하세요.

## 순서
1. 아래 표에서 바꿀 유물을 찾아, 사진 파일 이름을 **표의 이름 그대로** 바꿔 이 `img/` 폴더에 올려요. (예: `img/handaxe.jpg`)
   - 가로세로 600px 정도, 200KB 이하로 줄이면 학교 와이파이에서도 빨리 떠요.
2. `content/photos.js`에서 그 유물 줄 맨 앞의 `//`를 지우고, `credit`에 출처를 적어요.
   ```js
   handaxe: { src: 'img/handaxe.jpg', credit: '국립중앙박물관 (공공누리 제1유형)' },
   ```
3. 저장소에 올리면 끝이에요.

## 어디서 사진을 구하나요? (저작권)
수업 자료로 나누어 쓰는 앱이므로, **자유롭게 써도 되는 사진**만 넣어 주세요.
- **국립중앙박물관 e뮤지엄** (emuseum.go.kr): 상세 화면에 **공공누리 제1유형** 표시가 있는 사진은 출처만 밝히면 자유롭게 쓸 수 있어요.
- **국가유산포털** (heritage.go.kr): 공공누리 유형을 확인하고 써요.
- **위키미디어 공용** (commons.wikimedia.org): "퍼블릭 도메인"이나 CC 라이선스(CC BY, CC BY-SA) 사진. CC 사진은 credit에 촬영자와 라이선스를 적어요.
- ❌ 블로그·쇼핑몰·교과서 사진처럼 출처가 불분명하거나 이용 허락이 없는 사진은 넣지 마세요.

## 지금 들어 있는 사진 (2026-12)
아래 30장은 위키미디어 공용에서 이용 조건(퍼블릭 도메인, CC0, CC BY, CC BY-SA, 공공누리 제1유형)을 하나씩 확인하고 넣었어요. 원본 쪽에서 촬영자와 라이선스 전문을 볼 수 있어요. CC BY-SA 사진을 고쳐 쓰면 같은 라이선스로 나눠야 해요.
나머지 유물(갈돌과 갈판, 덩이쇠, 태극기, 우리말 사전 원고, 5·10 총선거 투표함, 천막 학교)은 자유 이용 사진을 찾지 못해 그림 그대로예요.

| 이름(key) | 파일 | 출처·라이선스 | 원본 |
|---|---|---|---|
| `handaxe` | `img/handaxe.jpg` | Ismoon, CC BY-SA 4.0 | [원본](https://commons.wikimedia.org/wiki/File%3AHandaxe._Jeongok_ri._Gyeonggi_do._National_Museum_of_Korea.jpg) |
| `combPot` | `img/combPot.jpg` | 국립중앙박물관, 공공누리 제1유형 | [원본](https://commons.wikimedia.org/wiki/File%3AComb-pattern_pottery.jpg) |
| `dolmen` | `img/dolmen.jpg` | ChongDae, CC BY-SA 3.0 | [원본](https://commons.wikimedia.org/wiki/File%3AGanghwa_Bugeun-ri_dolmen.jpg) |
| `seokguram` | `img/seokguram.jpg` | 문화재청(현 국가유산청), 공공누리 제1유형 | [원본](https://commons.wikimedia.org/wiki/File%3AFront_view_of_Buddha_at_Seokguram.jpg) |
| `seokgatap` | `img/seokgatap.jpg` | Christophe95, CC BY-SA 4.0 | [원본](https://commons.wikimedia.org/wiki/File%3ASeokgatap_at_Bulguksa.jpg) |
| `divineBell` | `img/divineBell.jpg` | Josep Panadero, CC BY-SA 4.0 | [원본](https://commons.wikimedia.org/wiki/File%3ABell_of_King_Seongdeok.National_Museum_of_Gyeongju.Korea.2018.P1410597.jpg) |
| `celadonVase` | `img/celadonVase.jpg` | The Metropolitan Museum of Art, CC0 | [원본](https://commons.wikimedia.org/wiki/File%3A%EC%B2%AD%EC%9E%90_%EC%83%81%EA%B0%90_%EA%B5%AC%EB%A6%84_%ED%95%99_%EB%AC%B4%EB%8A%AC_%EB%A7%A4%EB%B3%91_%EA%B3%A0%EB%A0%A4-%E9%9D%91%E7%A3%81%E8%B1%A1%E5%B5%8C%E9%9B%B2%E9%B6%B4%E6%96%87%E6%A2%85%E7%94%81_%E9%AB%98%E9%BA%97-Maebyeong_decorated_with_cranes_and_clouds_MET_DP240197.jpg) |
| `jikjiBook` | `img/jikjiBook.jpg` | 프랑스 국립 도서관(BnF) 소장, 퍼블릭 도메인 | [원본](https://commons.wikimedia.org/wiki/File%3AJikji_pages.jpg) |
| `angbuilgu` | `img/angbuilgu.jpg` | Bernat Agulló, CC BY-SA 2.0 | [원본](https://commons.wikimedia.org/wiki/File%3ASeoul-Gyeongbokgung-Sundial-02.jpg) |
| `cheugugi` | `img/cheugugi.jpg` | Jocelyndurrey, CC BY-SA 4.0 | [원본](https://commons.wikimedia.org/wiki/File%3A%EC%B8%A1%EC%9A%B0%EA%B8%B0_%281%29.JPG) |
| `bipaDagger` | `img/bipaDagger.jpg` | Gary Lee Todd, CC BY-SA 4.0 | [원본](https://commons.wikimedia.org/wiki/File%3ALiaoning-type_bronze_dagger.National_Museum_of_Korea.jpg) |
| `goldCrown` | `img/goldCrown.jpg` | Seon Kwang Haengja, CC BY 3.0 | [원본](https://commons.wikimedia.org/wiki/File%3AKorea-Silla_kingdom-Gold_crown_from_Hwangnam_Daechong-No.191-01C.jpg) |
| `incenseBurner` | `img/incenseBurner.jpg` | Gary Todd, CC0 | [원본](https://commons.wikimedia.org/wiki/File%3ABaekje_Gilt_Bronze_Incense_Burner%2C_6th-7th_Cent._%2830165906226%29.jpg) |
| `hunminBook` | `img/hunminBook.jpg` | Kbarends, 퍼블릭 도메인 · 국립중앙박물관 전시 복제본 | [원본](https://commons.wikimedia.org/wiki/File%3AHunminjeongeumhaerye.jpg) |
| `samgang` | `img/samgang.jpg` | 문화재청(현 국가유산청), 공공누리 제1유형 | [원본](https://commons.wikimedia.org/wiki/File%3A%EC%82%BC%EA%B0%95%ED%96%89%EC%8B%A4%EB%8F%84.jpg) |
| `sangpyeong` | `img/sangpyeong.jpg` | Donald Trung Quoc Don, CC BY-SA 4.0 | [원본](https://commons.wikimedia.org/wiki/File%3ASangpyeong_Tongbo_%28%E5%B8%B8%E5%B9%B3%E9%80%9A%E5%AF%B6%29_%E2%80%93_All_denominations_%28%E4%B8%80%E6%96%87%2C_%E4%BA%8C%E6%96%87%2C_%E4%BA%94%E6%96%87%2C_%E7%99%BE%E6%96%87%29_01.jpg) |
| `seodangPainting` | `img/seodangPainting.jpg` | 김홍도, 퍼블릭 도메인 | [원본](https://commons.wikimedia.org/wiki/File%3ADanwon_Seodang.jpg) |
| `dongnipNews` | `img/dongnipNews.jpg` | Trainholic, CC BY-SA 4.0 | [원본](https://commons.wikimedia.org/wiki/File%3ATongnip_Sinmun_No._30.jpg) |
| `dongnipmun` | `img/dongnipmun.jpg` | Keystone View Company(1923), 퍼블릭 도메인 | [원본](https://commons.wikimedia.org/wiki/File%3AIndependence_Gate%2C_Seoul%2C_1923_photograph_by_Keystone_View.jpg) |
| `declaration` | `img/declaration.jpg` | 퍼블릭 도메인 | [원본](https://commons.wikimedia.org/wiki/File%3AThe_Proclamation_of_Korean_Independence.jpg) |
| `provisionalGov` | `img/provisionalGov.jpg` | Fayhoo, CC BY-SA 3.0 | [원본](https://commons.wikimedia.org/wiki/File%3ABirthplace_of_the_Provisional_Government_of_the_Republic_of_Korea.jpg) |
| `liberation` | `img/liberation.jpg` | 작자 미상(1945), 퍼블릭 도메인 | [원본](https://commons.wikimedia.org/wiki/File%3ASeoul_Station_in_1945.8.15.jpg) |
| `dmzFence` | `img/dmzFence.jpg` | 대한민국 국군, CC BY-SA 2.0 | [원본](https://commons.wikimedia.org/wiki/File%3A%ED%9C%B4%EC%A0%84%EC%84%A0%EC%9D%98_%EB%B0%A9%EC%B1%85%28%EB%AA%A9%EC%B1%85%29_%287438456674%29.jpg) |
| `halfMoonKnife` | `img/halfMoonKnife.jpg` | 사용자:고려, CC BY 4.0 · 박물관 전시 복제품 | [원본](https://commons.wikimedia.org/wiki/File%3ASemilunar_Stone_Knife.jpg) |
| `huntingMural` | `img/huntingMural.jpg` | 국립문화유산연구원 자료, 공공누리 제1유형 | [원본](https://commons.wikimedia.org/wiki/File%3AMuyongchong_Suryeopdo.jpg) |
| `balhaeTile` | `img/balhaeTile.jpg` | Gary Todd, CC0 | [원본](https://commons.wikimedia.org/wiki/File%3APottery_Roof_Tile_End%2C_Balhae_Kingdom_%2817879685862%29.jpg) |
| `tripitakaBlock` | `img/tripitakaBlock.jpg` | Steve46814, CC BY-SA 3.0 · 해인사 인쇄 체험용 복제 경판 | [원본](https://commons.wikimedia.org/wiki/File%3AKorea-Haeinsa_Tripitaka_Koreana_woodblock_2770-06a.jpg) |
| `turtleShip` | `img/turtleShip.jpg` | Moody75, CC BY-SA 2.0 · 복원 모형 | [원본](https://commons.wikimedia.org/wiki/File%3AGeobukseon_reconstructed.jpg) |
| `geojunggi` | `img/geojunggi.jpg` | 잉여빵, CC BY-SA 3.0 · 복원 모형 | [원본](https://commons.wikimedia.org/wiki/File%3A%EC%88%98%EC%9B%90_%ED%99%94%EC%84%B1_%EA%B1%B0%EC%A4%91%EA%B8%B0.jpg) |
| `cheokhwabi` | `img/cheokhwabi.jpg` | Eggmoon, CC BY-SA 3.0 | [원본](https://commons.wikimedia.org/wiki/File%3A%EC%B2%99%ED%99%94%EB%B9%84%28%EA%B2%BD%EC%A3%BC%EB%B0%95%EB%AC%BC%EA%B4%80%29.jpg) |
| `streetcar` | `img/inquiries/seoul-streetcar-loc.jpg` | 미국 의회도서관, Frank and Frances Carpenter Collection · No known restrictions on publication | 자료 탐구와 함께 씀 |

## 사진 이름표
| 이름(key) | 파일 이름 | 유물·그림 |
|---|---|---|
| `handaxe` | `img/handaxe.jpg` | 주먹 도끼 |
| `combPot` | `img/combPot.jpg` | 빗살무늬 토기 |
| `grinder` | `img/grinder.jpg` | 갈돌과 갈판 |
| `bipaDagger` | `img/bipaDagger.jpg` | 비파형 동검 |
| `halfMoonKnife` | `img/halfMoonKnife.jpg` | 반달 돌칼 |
| `dolmen` | `img/dolmen.jpg` | 고인돌 |
| `huntingMural` | `img/huntingMural.jpg` | 무용총 수렵도 |
| `incenseBurner` | `img/incenseBurner.jpg` | 백제 금동 대향로 |
| `goldCrown` | `img/goldCrown.jpg` | 신라 금관 |
| `ironIngot` | `img/ironIngot.jpg` | 덩이쇠 |
| `seokguram` | `img/seokguram.jpg` | 석굴암 본존불 |
| `seokgatap` | `img/seokgatap.jpg` | 불국사 석가탑 |
| `divineBell` | `img/divineBell.jpg` | 성덕대왕 신종 |
| `balhaeTile` | `img/balhaeTile.jpg` | 발해 연꽃무늬 수막새 |
| `celadonVase` | `img/celadonVase.jpg` | 고려청자 (상감 매병) |
| `tripitakaBlock` | `img/tripitakaBlock.jpg` | 팔만대장경판 |
| `jikjiBook` | `img/jikjiBook.jpg` | 직지 |
| `angbuilgu` | `img/angbuilgu.jpg` | 앙부일구 |
| `cheugugi` | `img/cheugugi.jpg` | 측우기 |
| `hunminBook` | `img/hunminBook.jpg` | 훈민정음 해례본 |
| `samgang` | `img/samgang.jpg` | 삼강행실도 |
| `turtleShip` | `img/turtleShip.jpg` | 거북선 |
| `sangpyeong` | `img/sangpyeong.jpg` | 상평통보 |
| `geojunggi` | `img/geojunggi.jpg` | 거중기 |
| `seodangPainting` | `img/seodangPainting.jpg` | 김홍도의 「서당」 |
| `cheokhwabi` | `img/cheokhwabi.jpg` | 척화비 |
| `streetcar` | `img/streetcar.jpg` | 전차 |
| `dongnipNews` | `img/dongnipNews.jpg` | 독립신문 |
| `dongnipmun` | `img/dongnipmun.jpg` | 독립문 |
| `declaration` | `img/declaration.jpg` | 3·1 운동 독립 선언서 |
| `taegukgi` | `img/taegukgi.jpg` | 태극기 |
| `malmoi` | `img/malmoi.jpg` | 우리말 사전 원고 |
| `provisionalGov` | `img/provisionalGov.jpg` | 대한민국 임시 정부 청사 |
| `liberation` | `img/liberation.jpg` | 광복을 맞은 사람들 |
| `ballotBox` | `img/ballotBox.jpg` | 5·10 총선거의 투표함 |
| `tentSchool` | `img/tentSchool.jpg` | 천막 학교 |
| `dmzFence` | `img/dmzFence.jpg` | 휴전선과 비무장 지대 |
| `hut` | `img/hut.jpg` | (이야기 카드·장면 그림) |
| `bronzeMirror` | `img/bronzeMirror.jpg` | (이야기 카드·장면 그림) |
| `cheomseongdae` | `img/cheomseongdae.jpg` | (이야기 카드·장면 그림) |
