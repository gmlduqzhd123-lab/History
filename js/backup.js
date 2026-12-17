// 📁 기록 백업 파일: 이어하기 코드에 담기지 않는 글·탐구 기록까지 한 파일로 저장하고 다른 기기에서 불러와요.
// 파일은 학생 기기에 내려받기만 하고 어디로도 보내지 않아요.
import { normalizeProfile, MAX_NAME } from './storage.js';

export const BACKUP_TYPE = 'history-quest-explorer';
const MAX_BYTES = 2 * 1024 * 1024;

export function backupFileName(profile, now = new Date()) {
    const day = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}`;
    const name = (profile.name || '').replace(/[\\/:*?"<>|\s]+/g, '').slice(0, MAX_NAME);
    return `역사탐험-${profile.number}번${name ? `-${name}` : ''}-${day}.json`;
}

export function backupText(profile) {
    return JSON.stringify({ type: BACKUP_TYPE, version: 1, savedAt: new Date().toISOString(), profile }, null, 1);
}

export function downloadBackup(profile) {
    const blob = new Blob([backupText(profile)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = backupFileName(profile);
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
}

// 성공: { profile }, 실패: { error: '학생에게 보여 줄 안내' }
export function parseBackup(text) {
    if (typeof text !== 'string' || text.length > MAX_BYTES) return { error: '파일이 너무 크거나 읽을 수 없어요.' };
    let data;
    try { data = JSON.parse(text); } catch { return { error: '역사 탐험 퀘스트 백업 파일이 아니에요.' }; }
    if (!data || data.type !== BACKUP_TYPE || typeof data.profile !== 'object') return { error: '역사 탐험 퀘스트 백업 파일이 아니에요.' };
    const profile = normalizeProfile(structuredClone(data.profile));
    if (!profile || profile.number < 1 || profile.number > 40) return { error: '파일 속 기록이 망가져 불러올 수 없어요.' };
    return { profile };
}

export function readFile(file) {
    return new Promise(resolve => {
        if (!file) return resolve({ error: '파일을 고르지 않았어요.' });
        if (file.size > MAX_BYTES) return resolve({ error: '파일이 너무 커요.' });
        const reader = new FileReader();
        reader.onload = () => resolve(parseBackup(String(reader.result)));
        reader.onerror = () => resolve({ error: '파일을 읽지 못했어요.' });
        reader.readAsText(file);
    });
}
