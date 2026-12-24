"""Every way into a locked record asks for the picture password; the teacher password, worksheet and shared sites.

Run against a local static server; see tests/README.md for dependencies.
"""
import os
import shutil
import unittest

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


class PrivacyLock(unittest.TestCase):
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


    LOCKED = {'a': {'number': 3, 'name': '하늘', 'done': 5, 'extra': {'lock': '0-1-2-3'}}, 'b': {'number': 5, 'name': '바다', 'done': 1}}

    def press(self, page, *numbers):
        dialog = page.get_by_role('dialog')
        expect(dialog).to_contain_text('그림 비밀번호')
        for n in numbers:
            dialog.get_by_role('button', name=f'그림 {n}', exact=True).click()

    def tool(self, page, name):
        page.locator('.teacher-tool').filter(has_text=name).click()

    def test_teacher_screen_never_opens_a_student_record(self):
        for query in ('?teacher', '?teacher&open=all'):
            page = self.page(self.LOCKED, query=query)
            expect(page.locator('.teacher-tool').first).to_be_visible()
            expect(page.locator('.topbar .chip')).to_have_count(0)
            page.locator('.home-btn').click()
            expect(page.locator('#landing-content')).to_be_visible()
            page.get_by_role('button', name='이어서 탐험하기', exact=False).click()
            self.press(page, 4, 3, 2, 1)
            page.get_by_role('button', name='닫기').click()
            expect(page.locator('.station')).to_have_count(0)

    def test_back_button_after_reload_stays_locked(self):
        page = self.page(self.LOCKED)
        page.get_by_role('button', name='이어서 탐험하기', exact=False).click()
        self.press(page, 1, 2, 3, 4)
        page.get_by_role('button', name='📒 나의 역사 노트').click()
        expect(page.locator('.note-station')).to_have_count(5)
        page.locator('.home-btn').click()
        expect(page.locator('#landing-content')).to_be_visible()
        page.go_back()  # 같은 창에서는 이미 확인했으므로 그대로 이어짐
        expect(page.locator('.note-station')).to_have_count(5)
        page.locator('.home-btn').click()
        page.reload(wait_until='domcontentloaded')
        for _ in range(3):
            page.go_back()
            page.wait_for_timeout(200)
            expect(page.locator('.station, .note-station')).to_have_count(0)
            expect(page.locator('#landing-content')).to_be_visible()
        expect(page.locator('.toast').first).to_contain_text('그림 비밀번호')

    def test_register_code_and_backup_ask_before_opening_a_locked_record(self):
        page = self.page(self.LOCKED)
        before = self.stored(page)['profiles']['a']
        page.on('dialog', lambda d: d.accept())
        # 같은 번호·이름으로 새로 시작하기
        page.get_by_role('button', name='새 탐험가로 시작하기', exact=False).first.click()
        page.get_by_role('textbox', name='이름').fill('하늘')
        page.locator('.num-grid button').nth(2).click()
        page.get_by_role('button', name='🚀 탐험 시작!').click()
        self.press(page, 4, 4, 4, 4)
        page.get_by_role('button', name='닫기').click()
        expect(page.locator('.station')).to_have_count(0)
        # 이어하기 코드
        code = page.evaluate("""async key => {
            const [{encodeProgress}, {questOrder, avatars}] = await Promise.all([import('./js/code.js'), import('./content/quests.js')]);
            return encodeProgress(JSON.parse(localStorage.getItem(key)).profiles.a, questOrder, avatars);
        }""", KEY)
        page.get_by_role('button', name='← 뒤로').click()
        page.get_by_role('button', name='이어하기 코드', exact=False).first.click()
        page.get_by_label('이어하기 코드').fill(code)
        page.get_by_role('textbox', name='이름').fill('하늘')
        page.get_by_role('button', name='계속하기', exact=True).click()
        self.press(page, 4, 4, 4, 4)
        page.get_by_role('button', name='닫기').click()
        expect(page.locator('.station')).to_have_count(0)
        # 백업 파일
        backup = page.evaluate("""key => import('./js/backup.js').then(m => {
            const p = JSON.parse(localStorage.getItem(key)).profiles.a;
            delete p.lock; p.quests = {};
            return m.backupText(p);
        })""", KEY)
        page.get_by_label('백업 파일 고르기').set_input_files({'name': 'b.json', 'mimeType': 'application/json', 'buffer': backup.encode()})
        self.press(page, 4, 4, 4, 4)
        page.get_by_role('button', name='닫기').click()
        page.wait_for_timeout(200)
        self.assertEqual(self.stored(page)['profiles']['a'], before)
        # 그림을 맞히면 이어짐
        page.get_by_role('button', name='계속하기', exact=True).click()
        self.press(page, 1, 2, 3, 4)
        expect(page.locator('.station')).to_have_count(10)

    def test_switching_explorer_locks_again_and_new_lock_keeps_the_student_in(self):
        page = self.page({'a': {'number': 3, 'name': '하늘', 'done': 1}})
        page.locator('.topbar .chip').click()
        page.get_by_role('button', name='🔒 그림 비밀번호 정하기(공용 기기)').click()
        for _ in range(2):
            for n in (1, 2, 3, 4):
                page.get_by_role('button', name=f'그림 {n}', exact=True).click()
        page.wait_for_function("key => JSON.parse(localStorage.getItem(key)).profiles.a.lock", arg=KEY)
        page.get_by_role('button', name='📒 나의 역사 노트').click()
        expect(page.locator('.note-station')).to_have_count(1)
        page.locator('.topbar .chip').click()
        page.get_by_role('button', name='🔄 다른 탐험가로 바꾸기').click()
        page.locator('.explorer-list button').filter(has_text='하늘').click()
        self.press(page, 1, 2, 3, 4)
        expect(page.locator('.station')).to_have_count(10)

    def test_teacher_password_is_optional_and_guards_every_teacher_screen(self):
        page = self.page(self.LOCKED, query='?teacher')
        page.get_by_text('비밀번호 정하기', exact=True).click()
        page.get_by_label('비밀번호 (4글자 이상)').fill('역사5-2')
        page.get_by_label('한 번 더').fill('다름다름')
        page.get_by_role('button', name='정하기', exact=True).click()
        expect(page.locator('#app')).to_contain_text('두 번 넣은 비밀번호가 달라요')
        page.get_by_label('한 번 더').fill('역사5-2')
        page.get_by_role('button', name='정하기', exact=True).click()
        expect(page.locator('#app')).to_contain_text('비밀번호를 정했어요')
        self.assertNotIn('역사5-2', page.evaluate("localStorage.getItem('history-quest:teacher-lock')"))
        self.tool(page, '반 진도표')  # 확인한 뒤에는 선생님 화면끼리 오갈 때 다시 묻지 않음
        expect(page.get_by_role('button', name='3번 하늘 그림 비밀번호 풀기')).to_be_visible()
        page.get_by_role('button', name='← 뒤로').click()
        expect(page.locator('.teacher-tool').first).to_be_visible()
        # 나갔다가 뒤로 가기·새로고침으로 돌아와도 물어봄
        page.locator('.home-btn').click()
        page.go_back()
        gate = page.get_by_label('선생님 비밀번호')
        expect(gate).to_be_visible()
        expect(page.locator('.teacher-tool')).to_have_count(0)
        page.go_back()
        page.go_back()
        expect(gate).to_be_visible()
        expect(page.get_by_role('button', name='풀기', exact=False)).to_have_count(0)
        gate.fill('1234')
        gate.press('Enter')
        expect(page.locator('#app')).to_contain_text('비밀번호가 맞지 않아요')
        gate.fill('역사5-2')
        gate.press('Enter')
        expect(gate).to_have_count(0)
        # 잊었을 때: ?teacher=reset (학생 기록은 그대로)
        page.once('dialog', lambda d: d.accept())
        page.goto(BASE + '?teacher=reset', wait_until='domcontentloaded')
        expect(page.locator('.teacher-tool').first).to_be_visible()
        self.assertIsNone(page.evaluate("localStorage.getItem('history-quest:teacher-lock')"))
        self.assertEqual(len(self.stored(page)['profiles']), 2)

    def test_worksheet_questions_change_only_when_asked(self):
        page = self.page(width=1024, query='?teacher')
        self.tool(page, '단원 평가지')
        questions = page.locator('.worksheet').first.locator('.ws-q')
        expect(questions.first).to_be_visible()
        first = questions.all_inner_texts()
        page.get_by_label('정답지 함께 인쇄').uncheck()
        expect(page.locator('.ws-key')).to_have_count(0)
        self.assertEqual(questions.all_inner_texts(), first)
        page.get_by_label('A·B형 두 가지 만들기').check()
        expect(page.locator('.worksheet')).to_have_count(2)
        self.assertEqual(questions.all_inner_texts(), first)
        second = page.locator('.worksheet').nth(1).locator('.ws-list > li > .ws-q').all_inner_texts()[:10]
        self.assertFalse(set(second) & set(first[:10]))
        page.get_by_label('생각하는 문제', exact=False).uncheck()
        self.assertEqual(questions.all_inner_texts(), first[:10])
        page.get_by_label('생각하는 문제', exact=False).check()
        self.assertEqual(questions.all_inner_texts(), first)
        page.get_by_role('button', name='🔁 다른 문제로 다시 뽑기').click()
        self.assertNotEqual(questions.all_inner_texts(), first)
        page.get_by_label('문항 수').select_option('15')
        expect(page.locator('.worksheet')).to_have_count(2)

    def test_shared_sites_join_the_list_already_on_the_device(self):
        context = self.context()
        page = self.page({'a': {'number': 4, 'name': '하늘', 'done': 2}}, context=context)
        link = page.evaluate("""() => import('./js/local-places.js').then(m => {
            const place = name => ({name, title: '배울 내용', text: '', lat: 37, lon: 127, station: 'q1'});
            m.writeLocal([place('가'), place('나')]);
            return m.encodeShare([place('나'), place('다')]);
        })""")
        page.goto(BASE + '?local=' + link, wait_until='domcontentloaded')
        expect(page.locator('.toast')).to_contain_text('우리 지역 유적 1곳')
        names = page.evaluate("() => import('./js/local-places.js').then(m => m.readLocal().map(p => p.name))")
        self.assertEqual(names, ['가', '나', '다'])
        page.goto(BASE + '?local=' + link, wait_until='domcontentloaded')
        expect(page.locator('.toast')).to_contain_text('이미 지도에')


if __name__ == '__main__':
    unittest.main()
