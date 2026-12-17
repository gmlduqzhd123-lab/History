// 📍 우리 지역 유적: 선생님이 학교 근처 유적을 문화유산 지도에 더해요(서버 없음).
// 이 기기에 저장하고, 공유 주소(…?local=…)를 열면 학생 기기에도 같은 장소가 들어가요.
const KEY = 'history-quest:local-places';
export const MAX_LOCAL = 12;
const BOUNDS = { lat: [33, 43.1], lon: [124, 131] };
const clean = (text, max) => String(text ?? '').replace(/[<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, max);

export function validPlace(raw, stationIds) {
    if (!raw || typeof raw !== 'object') return null;
    const lat = Number(raw.lat);
    const lon = Number(raw.lon);
    const name = clean(raw.name, 20);
    const title = clean(raw.title, 30);
    const text = clean(raw.text, 200);
    if (!name || !title || !Number.isFinite(lat) || !Number.isFinite(lon)) return null;
    if (lat < BOUNDS.lat[0] || lat > BOUNDS.lat[1] || lon < BOUNDS.lon[0] || lon > BOUNDS.lon[1]) return null;
    if (!stationIds.includes(raw.station)) return null;
    return { name, title, text, lat: Math.round(lat * 1000) / 1000, lon: Math.round(lon * 1000) / 1000, station: raw.station };
}

export function readLocal() {
    try {
        const list = JSON.parse(localStorage.getItem(KEY) || '[]');
        return Array.isArray(list) ? list.slice(0, MAX_LOCAL) : [];
    } catch { return []; }
}

export function writeLocal(list) {
    try { localStorage.setItem(KEY, JSON.stringify(list.slice(0, MAX_LOCAL))); return true; } catch { return false; }
}

// 문화유산 지도에서 쓰는 모양(content/places.js 와 같은 모양 + local 표시)
export function localPlaces() {
    return readLocal().map((p, i) => ({
        id: `local-${i}`, name: p.name, at: [p.lat, p.lon], local: true,
        items: [{ station: p.station, title: p.title, text: p.text || '선생님이 더한 우리 지역 유적이에요.', ask: p.title }],
    }));
}

// 공유 주소: JSON → UTF-8 → base64url
export function encodeShare(list) {
    const bytes = new TextEncoder().encode(JSON.stringify(list));
    let binary = '';
    bytes.forEach(b => { binary += String.fromCharCode(b); });
    return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function decodeShare(value, stationIds) {
    try {
        const padded = String(value).replace(/-/g, '+').replace(/_/g, '/');
        const binary = atob(padded + '='.repeat((4 - padded.length % 4) % 4));
        const bytes = Uint8Array.from(binary, ch => ch.charCodeAt(0));
        const list = JSON.parse(new TextDecoder().decode(bytes));
        if (!Array.isArray(list)) return null;
        const valid = list.map(item => validPlace(item, stationIds)).filter(Boolean).slice(0, MAX_LOCAL);
        return valid.length ? valid : null;
    } catch { return null; }
}

export function shareUrl(list, href = location.href) {
    const url = new URL(href);
    url.search = '';
    url.hash = '';
    url.searchParams.set('local', encodeShare(list));
    return url.toString();
}

// 앱을 열 때 주소에 ?local= 이 있으면 이 기기에 저장하고 주소에서 지움. 결과: 불러온 개수(0이면 없음)
export function importFromUrl(stationIds) {
    const params = new URLSearchParams(location.search);
    if (!params.has('local')) return 0;
    const list = decodeShare(params.get('local'), stationIds);
    params.delete('local');
    const rest = params.toString();
    try { history.replaceState(null, '', `${location.pathname}${rest ? `?${rest}` : ''}${location.hash}`); } catch { /* 주소 정리 실패는 무시 */ }
    if (!list) return -1;
    return writeLocal(list) ? list.length : -1;
}
