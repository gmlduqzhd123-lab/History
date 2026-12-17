// 서비스 워커 저장 목록 점검: 앱이 불러오는 파일이 하나라도 빠지면 오프라인에서 앱이 깨져요.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const sw = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
const files = new Set([...sw.matchAll(/^\s+'([^']+)',$/mg)].map(m => m[1]));
// 필요할 때만 받는 큰 파일(사용법 영상·배경음악)과 유물 사진(img/*.jpg)은 목록에 넣지 않아요.
const optional = file => /^media\/.*\.(mp4|webm|mp3)$/.test(file) || /^img\/[A-Za-z]+\.jpg$/.test(file);

function walkModules(entry) {
    const seen = new Set();
    const queue = [entry];
    while (queue.length) {
        const file = queue.shift();
        if (seen.has(file)) continue;
        seen.add(file);
        const text = fs.readFileSync(path.join(root, file), 'utf8');
        const specs = [...text.matchAll(/(?:from\s+|import\s*\(\s*)['"](\.{1,2}\/[^'"]+)['"]/g)].map(m => m[1]);
        for (const spec of specs) queue.push(path.posix.normalize(path.posix.join(path.posix.dirname(file), spec)));
    }
    return seen;
}

test('every module reachable from js/app.js is precached', () => {
    const missing = [...walkModules('js/app.js')].filter(file => !files.has(file));
    assert.deepEqual(missing, [], `sw.js FILES에 빠진 모듈: ${missing.join(', ')}`);
});

test('every stylesheet, font and image referenced by index.html and CSS is precached', () => {
    const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
    const refs = [...html.matchAll(/(?:href|src)="([^"#:]+)"/g)].map(m => m[1]);
    for (const css of fs.readdirSync(path.join(root, 'css'))) {
        const text = fs.readFileSync(path.join(root, 'css', css), 'utf8');
        refs.push(...[...text.matchAll(/url\(['"]?(\.\.\/[^'")]+)['"]?\)/g)].map(m => path.posix.normalize(path.posix.join('css', m[1]))));
    }
    const missing = [...new Set(refs)].filter(ref => !optional(ref) && !files.has(ref));
    assert.deepEqual(missing, [], `sw.js FILES에 빠진 파일: ${missing.join(', ')}`);
});

test('every precached file exists and nothing is listed twice', () => {
    const list = [...sw.matchAll(/^\s+'([^']+)',$/mg)].map(m => m[1]);
    assert.equal(new Set(list).size, list.length, 'FILES에 같은 파일이 두 번 있어요');
    for (const file of list) assert.ok(fs.existsSync(path.join(root, file === './' ? 'index.html' : file)), `없는 파일: ${file}`);
});

test('content and photo paths used by the app exist', async () => {
    const { photos } = await import('../content/photos.js');
    for (const [key, photo] of Object.entries(photos)) {
        assert.ok(fs.existsSync(path.join(root, photo.src)), `${key}: ${photo.src}`);
        assert.ok(photo.credit, `${key}: credit`);
    }
});
