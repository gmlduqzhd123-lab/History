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
        // id 가 없는 예전 기록은 그때 쓰던 순서 번호를 그대로 이어 받음(가 본 곳 표시가 어긋나지 않게)
        return Array.isArray(list) ? list.slice(0, MAX_LOCAL).map((p, i) => (p?.id ? p : { ...p, id: `local-${i}` })) : [];
    } catch { return []; }
}

export function writeLocal(list) {
    const taken = new Set(list.map(p => p.id).filter(Boolean));
    const withIds = list.slice(0, MAX_LOCAL).map(p => {
        if (p.id) return p;
        let n = 0;
        while (taken.has(`local-${n}`) || taken.has(`local-p${n}`)) n++;
        taken.add(`local-p${n}`);
        return { ...p, id: `local-p${n}` };
    });
    try { localStorage.setItem(KEY, JSON.stringify(withIds)); return true; } catch { return false; }
}

// 이미 있는 곳은 그대로 두고 새 곳만 더함. 같은 곳(이름·정거장이 같음)은 새 내용으로 고침
export function mergeLocal(current, incoming) {
    const list = [...current];
    const result = { added: 0, updated: 0, full: 0 };
    for (const place of incoming) {
        const same = list.findIndex(p => p.name === place.name && p.station === place.station);
        if (same >= 0) { list[same] = { ...place, id: list[same].id }; result.updated++; }
        else if (list.length >= MAX_LOCAL) result.full++;
        else { list.push(place); result.added++; }
    }
    return { list, ...result };
}

// 문화유산 지도에서 쓰는 모양(content/places.js 와 같은 모양 + local 표시)
export function localPlaces() {
    return readLocal().map(p => ({
        id: p.id, name: p.name, at: [p.lat, p.lon], local: true,
        items: [{ station: p.station, title: p.title, text: p.text || '선생님이 더한 우리 지역 유적이에요.', ask: p.title }],
    }));
}

// 공유 주소: JSON → UTF-8 → base64url
export function encodeShare(list) {
    // id 는 이 기기 안에서만 쓰므로 주소에 담지 않음
    const bytes = new TextEncoder().encode(JSON.stringify(list.map(p => ({ ...p, id: undefined }))));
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

// 앱을 열 때 주소에 ?local= 이 있으면 이 기기의 목록에 더하고 주소에서 지움.
// 결과: 주소가 없으면 null, 읽었으면 { added, updated, full }, 못 읽었으면 { error: true }
export function importFromUrl(stationIds) {
    const params = new URLSearchParams(location.search);
    if (!params.has('local')) return null;
    const list = decodeShare(params.get('local'), stationIds);
    params.delete('local');
    const rest = params.toString();
    try { history.replaceState(null, '', `${location.pathname}${rest ? `?${rest}` : ''}${location.hash}`); } catch { /* 주소 정리 실패는 무시 */ }
    if (!list) return { error: true };
    const { list: merged, ...result } = mergeLocal(readLocal(), list);
    return writeLocal(merged) ? result : { error: true };
}
