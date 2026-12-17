"""Teacher hub, projector, local sites, picture password, backup files, interviews and more.

Run against a local static server; see tests/README.md for dependencies.
"""
import json
import os
import shutil
import tempfile
import unittest
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

BASE = os.environ.get('HISTORY_TEST_BASE_URL', 'http://localhost:8000/')
KEY = 'history-quest:v1'
SEED = """([key, profiles, current]) => import('./js/storage.js').then(({newProfile}) => {
    const out = {};
    for (const [id, spec] of Object.entries(profiles)) {
        const p = newProfile(spec.number, spec.avatar || '🦊', spec.name);
        for (let i = 1; i <= (spec.done || 0); i++) p.quests['q' + i] = {stage: 5, done: true, notes: ['정리 ' + i], mastery: {passed: true}};
        Object.assign(p, spec.extra || {});
        if (spec.extras) Object.assign(p.extras, spec.extras);
        out[id] = p;
    }
    localStorage.setItem(key, JSON.stringify({current, profiles: out}));
})"""


class ClassroomTools(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.runner = sync_playwright().start()
        executable = os.environ.get('HISTORY_TEST_BROWSER') or shutil.which('chromium')
        options = {'headless': True, 'args': ['--no-sandbox', '--disable-dev-shm-usage']}
        if executable:
            options['executable_path'] = executable
        cls.browser = cls.runner.chromium.launch(**options)

    @classmethod
    def tearDownClass(cls):
        cls.browser.close()
        cls.runner.stop()

    def context(self, width=390):
        context = self.browser.new_context(viewport={'width': width, 'height': 844}, locale='ko-KR',
                                           service_workers='block', accept_downloads=True)
        self.addCleanup(context.close)
        return context

    def page(self, profiles=None, current='a', width=390, query='', context=None):
        context = context or self.context(width)
        page = context.new_page()
        page.set_default_timeout(10000)
        errors = []
        page.on('pageerror', lambda error: errors.append(str(error)))
        self.addCleanup(lambda: self.assertEqual(errors, []))
        page.goto(BASE, wait_until='domcontentloaded')
        if profiles is not None:
            page.evaluate(SEED, [KEY, profiles, current])
        page.goto(BASE + query, wait_until='domcontentloaded')
        page.wait_for_timeout(300)
        if page.get_by_role('dialog').count():
            page.keyboard.press('Escape')
        return page

    def stored(self, page):
        return page.evaluate('key => JSON.parse(localStorage.getItem(key))', KEY)

    def test_teacher_hub_projector_and_lesson_table(self):
        page = self.page(width=1024, query='?teacher')
        expect(page.locator('.teacher-tool')).to_have_count(9)
        page.locator('.teacher-tool').filter(has_text='교실 화면 모드').click()
        expect(page.locator('.projector-q')).to_be_visible()
        expect(page.locator('.projector-meta')).to_contain_text('1 /')
        page.keyboard.press(' ')
        expect(page.locator('.projector-options.revealed')).to_have_count(1)
        expect(page.locator('.projector-options li[data-right="true"]')).to_have_count(1)
        expect(page.locator('.projector-explain')).to_be_visible()
        page.keyboard.press('ArrowRight')
        expect(page.locator('.projector-meta')).to_contain_text('2 /')
        expect(page.locator('.projector-options.revealed')).to_have_count(0)
        page.locator('.projector-controls select').select_option('u2')
        expect(page.locator('.projector-meta')).to_contain_text(' / ')
        page.get_by_role('button', name='← 뒤로').click()
        page.locator('.teacher-tool').filter(has_text='교과서 차시표').click()
        expect(page.locator('table.lesson-table tbody tr')).to_have_count(28)

    def test_local_heritage_site_is_shared_by_link_and_shown_after_station(self):
        page = self.page(width=1024, query='?teacher')
        page.locator('.teacher-tool').filter(has_text='우리 지역 유적').click()
        page.get_by_label('곳 이름 (예: 우리 동네 고인돌)').fill('우리 동네 고인돌')
        page.get_by_label('배울 내용 제목 (예: 청동기 시대 무덤)').fill('청동기 시대 무덤')
        page.get_by_label('위도 (예: 37.566)').fill('99')
        page.get_by_label('경도 (예: 126.978)').fill('127.1')
        page.get_by_role('button', name='📍 지도에 더하기').click()
        expect(page.locator('#app')).to_contain_text('위도(33~43.1)')
        page.get_by_label('위도 (예: 37.566)').fill('37.40')
        page.locator('.lp-field select').select_option('q2')
        page.get_by_role('button', name='📍 지도에 더하기').click()
        expect(page.locator('.lp-list li')).to_have_count(1)
        url = page.evaluate("() => import('./js/local-places.js').then(m => m.shareUrl(m.readLocal()))")
        self.assertIn('?local=', url)
        # 다른 기기(새 브라우저)에서 공유 주소를 열면 저장되고 주소에서 사라짐
        student = self.page({'a': {'number': 4, 'name': '하늘', 'done': 2}}, context=self.context())
        student.goto(url.replace('https://gmlduqzhd123-lab.github.io/History/', BASE), wait_until='domcontentloaded')
        expect(student.locator('.toast')).to_contain_text('우리 지역 유적 1곳')
        self.assertNotIn('local=', student.url)
        student.get_by_role('button', name='문화유산 지도', exact=False).first.click()
        expect(student.locator('.place-chip').filter(has_text='📍 우리 동네 고인돌')).to_be_visible()
        student.locator('.place-chip').filter(has_text='우리 동네 고인돌').click()
        expect(student.locator('.place-panel')).to_contain_text('청동기 시대 무덤')
        expect(student.locator('.place-panel')).to_contain_text('우리 지역')

    def test_picture_password_guards_shared_tablet_and_teacher_can_unlock(self):
        page = self.page({'a': {'number': 3, 'name': '하늘', 'done': 1}, 'b': {'number': 5, 'name': '바다'}}, current='a')
        # 공용 태블릿(탐험가 두 명): 시작 화면에서 하늘로 이어서 들어감
        page.get_by_role('button', name='이어서 탐험하기', exact=False).click()
        expect(page.locator('.station')).to_have_count(10)
        page.locator('.topbar .chip').click()
        page.get_by_role('button', name='🔒 그림 비밀번호 정하기(공용 기기)').click()
        for _ in range(2):
            for n in (1, 2, 3, 4):
                page.get_by_role('button', name=f'그림 {n}', exact=True).click()
        page.wait_for_function("key => JSON.parse(localStorage.getItem(key)).profiles.a.lock === '0-1-2-3'", arg=KEY)
        # 다른 탐험가로 바꾼 뒤 하늘을 고르면 그림을 물어봄
        page.locator('.topbar .chip').click()
        page.get_by_role('button', name='🔄 다른 탐험가로 바꾸기').click()
        page.locator('.explorer-list button').filter(has_text='하늘').click()
        dialog = page.get_by_role('dialog')
        expect(dialog).to_contain_text('그림 비밀번호')
        for n in (4, 3, 2, 1):
            dialog.get_by_role('button', name=f'그림 {n}', exact=True).click()
        expect(dialog).to_contain_text('맞지 않아요')
        for n in (1, 2, 3, 4):
            dialog.get_by_role('button', name=f'그림 {n}', exact=True).click()
        expect(page.locator('.station')).to_have_count(10)
        # 선생님이 반 진도표에서 풂
        page.goto(BASE + '?teacher', wait_until='domcontentloaded')
        page.locator('.teacher-tool').filter(has_text='반 진도표').click()
        page.once('dialog', lambda d: d.accept())
        page.get_by_role('button', name='3번 하늘 그림 비밀번호 풀기').click()
        page.wait_for_function("key => !('lock' in JSON.parse(localStorage.getItem(key)).profiles.a)", arg=KEY)
        expect(page.locator('.poster-card')).to_contain_text('하늘')
        expect(page.locator('.stamp-poster tbody tr').first.locator('.stamp-cell').first).to_have_text('🏅')

    def test_backup_file_moves_writing_to_another_device(self):
        page = self.page({'a': {'number': 7, 'name': '가람', 'done': 2,
                                'extras': {'writings': {'u1': {'opt': 'u1-news', 'lines': ['백업 글 한 줄'], 'at': 1}}}}})
        page.locator('.topbar .chip').click()
        with page.expect_download() as info:
            page.get_by_role('button', name='📁 내 기록 파일로 저장(백업)').click()
        download = info.value
        self.assertTrue(download.suggested_filename.startswith('역사탐험-7번-가람-'))
        path = Path(tempfile.mkdtemp()) / download.suggested_filename
        download.save_as(path)
        data = json.loads(path.read_text(encoding='utf-8'))
        self.assertEqual(data['type'], 'history-quest-explorer')
        # 새 기기: 이어하기 → 백업 파일로 불러오기
        other = self.page(context=self.context())
        other.get_by_role('button', name='이어하기 코드로 계속하기', exact=False).first.click()
        bad = Path(tempfile.mkdtemp()) / 'bad.json'
        bad.write_text('{"hello": 1}', encoding='utf-8')
        other.get_by_label('백업 파일 고르기').set_input_files(str(bad))
        expect(other.locator('#app')).to_contain_text('백업 파일이 아니에요')
        other.get_by_label('백업 파일 고르기').set_input_files(str(path))
        expect(other.locator('.station')).to_have_count(10)
        restored = self.stored(other)
        profile = restored['profiles'][restored['current']]
        self.assertEqual((profile['number'], profile['name']), (7, '가람'))
        self.assertEqual(profile['extras']['writings']['u1']['lines'], ['백업 글 한 줄'])
        self.assertTrue(profile['quests']['q2']['done'])

    def test_interview_review_path_timeline_ranges_and_dark_mode(self):
        page = self.page({'a': {'number': 3, 'name': '하늘', 'done': 5,
                                'extras': {'people': {'dangun': True}, 'review': {'q1|settle': {'q': 'q1', 'c': 'settle', 'at': 1}}}}})
        # 인물 인터뷰
        page.get_by_role('button', name='인물 도감', exact=False).first.click()
        page.locator('button').filter(has_text='단군왕검').first.click()
        dialog = page.get_by_role('dialog')
        dialog.locator('.interview-q').first.click()
        expect(dialog.locator('.interview-answer')).to_contain_text('홍익인간')
        dialog.get_by_role('button', name='닫기').click()
        # 맞춤 복습 경로: 틀리면 관련 이야기 카드로
        page.goto(BASE, wait_until='domcontentloaded')
        page.locator('button').filter(has_text='복습').first.click()
        question = page.evaluate(r'''async () => {
            const {stations} = await import('./content/quests.js');
            const text = document.querySelector('#app h3').textContent;
            return stations[0].quest.stages.find(s => s.type === 'mastery').questions.find(q => q.q.replace(/\*\*/g, '') === text);
        }''')
        if question['type'] == 'ox':
            page.get_by_role('button', name='❌ 틀려요' if question['answer'] else '⭕ 맞아요', exact=True).click()
        else:
            page.locator('button.choice:enabled').filter(has_not_text=question['choices'][question['answer']]).first.click()
        expect(page.locator('.relearn')).to_contain_text('농사를 짓고 한곳에 머물다')
        page.get_by_role('button', name='📖 그 이야기 카드 다시 읽기').click()
        expect(page.locator('#app h2').filter(has_text='농사를 짓고 한곳에 머물다')).to_be_visible()
        # 연표 범위 고르기
        page.goto(BASE, wait_until='domcontentloaded')
        page.get_by_role('button', name='연표 잇기', exact=False).first.click()
        ranges = page.get_by_role('navigation', name='연표 범위')
        expect(ranges.get_by_role('button')).to_have_count(4)
        expect(ranges.locator('[aria-current="true"]')).to_contain_text('단원 1')
        ranges.get_by_role('button', name='🔒 큰 연표').dispatch_event('click')  # aria-disabled 버튼은 dispatch로 누름
        expect(page.locator('.toast')).to_contain_text('10개 정거장')
        # 어두운 화면
        page.locator('.topbar .chip').click()
        page.get_by_role('button', name='🌙 어두운 화면으로').click()
        self.assertEqual(page.evaluate('document.documentElement.dataset.theme'), 'dark')
        page.reload(wait_until='domcontentloaded')
        self.assertEqual(page.evaluate('document.documentElement.dataset.theme'), 'dark')

    def test_unexpected_errors_are_explained_and_logged_for_the_teacher(self):
        page = self.browser.new_page(viewport={'width': 1024, 'height': 800}, service_workers='block')
        self.addCleanup(page.close)
        page.goto(BASE, wait_until='domcontentloaded')
        page.wait_for_selector('#app .landing-header, #app .topbar')
        page.evaluate("() => { setTimeout(() => Promise.reject(new Error('테스트용 오류')), 0); }")
        expect(page.locator('.toast')).to_contain_text('잠깐 문제가 생겼어요')
        page.goto(BASE + '?teacher', wait_until='domcontentloaded')
        page.locator('.teacher-tool').filter(has_text='오류 기록').click()
        expect(page.locator('.error-list')).to_contain_text('테스트용 오류')
        page.get_by_role('button', name='🧹 기록 지우기').click()
        expect(page.locator('#app')).to_contain_text('기록된 오류가 없어요')
        page.get_by_role('button', name='← 뒤로').click()
        page.locator('.teacher-tool').filter(has_text='콘텐츠 검수표').click()
        page.locator('.review-item input').first.check()
        page.reload(wait_until='domcontentloaded')
        expect(page.locator('.teacher-tool').filter(has_text='콘텐츠 검수표')).to_contain_text('1/')
        page.locator('.teacher-tool').filter(has_text='콘텐츠 검수표').click()
        expect(page.locator('.review-item input').first).to_be_checked()


if __name__ == '__main__':
    unittest.main()
