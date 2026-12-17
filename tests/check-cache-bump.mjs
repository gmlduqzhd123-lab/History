// CI용: 앱 파일이 바뀌었는데 sw.js의 CACHE 버전을 올리지 않았으면 실패해요.
// 사용: node tests/check-cache-bump.mjs <비교할 커밋(기본 origin/main)>
import { execFileSync } from 'node:child_process';

const base = process.argv[2] || 'origin/main';
const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trim();
const changed = git('diff', '--name-only', `${base}...HEAD`).split('\n').filter(Boolean);
const appFiles = changed.filter(f => /^(index\.html|manifest\.webmanifest|sw\.js|js\/|css\/|content\/|fonts\/|icons\/|img\/|media\/)/.test(f));
if (!appFiles.length) {
    console.log('앱 파일 변경 없음: 캐시 버전 확인을 건너뛰어요.');
    process.exit(0);
}
const version = text => text.match(/const CACHE = 'history-quest-v(\d+)'/)?.[1];
let before;
try { before = version(git('show', `${base}:sw.js`)); } catch { before = undefined; }
const after = version(git('show', 'HEAD:sw.js'));
if (before && Number(after) <= Number(before)) {
    console.error(`앱 파일 ${appFiles.length}개가 바뀌었지만 sw.js CACHE 버전이 v${after} 그대로예요(기준 v${before}). 버전을 올려 주세요.`);
    console.error(appFiles.slice(0, 20).join('\n'));
    process.exit(1);
}
console.log(`캐시 버전 v${before ?? '?'} → v${after} 확인 (앱 파일 ${appFiles.length}개 변경).`);
