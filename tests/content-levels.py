"""Content levels and teacher tools: easy-language cards, challenge questions, worksheet and roster.

Run against a local static server; see tests/README.md for dependencies.
"""
import os
import shutil
import unittest

from playwright.sync_api import expect, sync_playwright

BASE = os.environ.get('HISTORY_TEST_BASE_URL', 'http://localhost:8000/')
KEY = 'history-quest:v1'


class ContentLevels(unittest.TestCase):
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

    def page(self, seed=True, width=390):
        context = self.browser.new_context(
            viewport={'width': width, 'height': 844}, locale='ko-KR', service_workers='block'
        )
        self.addCleanup(context.close)
        page = context.new_page()
        page.set_default_timeout(10000)
        errors = []
        page.on('pageerror', lambda error: errors.append(str(error)))
        self.addCleanup(lambda: self.assertEqual(errors, []))
        page.goto(BASE, wait_until='domcontentloaded')
        if seed:
            page.evaluate('''key => import('./js/storage.js').then(({newProfile}) => {
                const a = newProfile(3, '🦊', '하늘');
                a.quests.q1 = {stage: 5, done: true, notes: ['정리'], mastery: {passed: true, score: 5}};
                a.quests.q2 = {stage: 1, done: false, notes: [], mastery: null};
                localStorage.setItem(key, JSON.stringify({current: 'a', profiles: {a}}));
            })''', KEY)
            page.reload(wait_until='domcontentloaded')
            expect(page.locator('.station')).to_have_count(10)
            if page.get_by_role('dialog').count():
                page.keyboard.press('Escape')
        return page

    def test_easy_language_toggle_stays_on_for_the_next_card(self):
        page = self.page()
        page.get_by_role('button', name='▶ 이어서 하기 · 청동기 시대와 고조선', exact=True).click()
        toggle = page.get_by_role('button', name='🌱 쉬운 말로 보기', exact=True)
        expect(toggle).to_have_attribute('aria-expanded', 'false')
        expect(page.locator('.easy-box')).to_be_hidden()
        toggle.click()
        expect(page.locator('.easy-box')).to_be_visible()
        expect(page.locator('.easy-box')).to_contain_text('청동')
        expect(page.locator('.story-text')).to_be_visible()  # 본문은 그대로
        page.get_by_role('button', name='✔ 다 읽었어요', exact=True).click(timeout=6000)
        right = page.evaluate('''() => import('./content/quests.js').then(({stations}) =>
            stations[1].quest.stages.find(s => s.type === 'reading').cards[0].check.choices.find(c => c.correct).t)''')
        page.locator('button.choice').filter(has_text=right).click()
        page.get_by_role('button', name='다음 카드 ▶', exact=True).click()
        expect(page.locator('.counter')).to_contain_text('카드 2 /')
        expect(page.locator('.easy-box')).to_be_visible()
        expect(page.get_by_role('button', name='🌱 쉬운 말 접기', exact=True)).to_have_attribute('aria-expanded', 'true')

    def test_finished_station_offers_optional_challenge_and_saves_best(self):
        page = self.page()
        page.locator('.station').first.click()
        card = page.locator('.challenge-card')
        expect(card).to_contain_text('풀지 않아도 도장에는 영향이 없어요')
        card.get_by_role('button', name='🔥 도전 문제 풀어 보기', exact=True).click()
        answers = page.evaluate('''() => import('./content/challenge.js').then(m => m.CHALLENGE.q1.map(i => i.choices.find(c => c.correct).t))''')
        for i, right in enumerate(answers):
            expect(card.locator('.counter')).to_have_text(f'도전 {i + 1} / 3')
            card.locator('button.choice').filter(has_text=right).click()
            card.locator('button').filter(has_text='▶').last.click()
        expect(card.locator('.challenge-result')).to_contain_text('모두 한 번에')
        page.wait_for_function('key => JSON.parse(localStorage.getItem(key)).profiles.a.quests.q1.challenge?.best === 3', arg=KEY)
        card.get_by_role('button', name='↩ 처음 화면으로', exact=True).click()
        expect(card).to_contain_text('3문제 중 3문제를 한 번에')

    def open_teacher(self, page, label):
        page.get_by_role('button', name='자세한 사용법 보기').click()
        page.locator('details.teacher summary').click()
        page.get_by_role('button', name=label, exact=True).click()

    def test_worksheet_builds_printable_test_with_answer_key(self):
        page = self.page(seed=False, width=1024)
        self.open_teacher(page, '🖨️ 단원 평가지 만들기')
        sheet = page.locator('.worksheet')
        expect(sheet).to_be_visible()
        expect(sheet.locator('.ws-q')).to_have_count(10)
        expect(page.locator('.ws-key')).to_be_visible()
        page.locator('select.ws-select').nth(1).select_option('20')
        expect(page.locator('.worksheet .ws-q')).to_have_count(20)
        first = page.locator('.worksheet .ws-q').first.inner_text()
        page.get_by_role('button', name='🔁 다른 문제로 다시 뽑기', exact=True).click()
        expect(page.locator('.worksheet .ws-q')).to_have_count(20)
        page.get_by_label('정답지 함께 인쇄').uncheck()
        expect(page.locator('.ws-key')).to_have_count(0)
        self.assertTrue(first)

    def test_roster_lists_every_explorer_on_this_device(self):
        page = self.page(seed=False)
        page.evaluate('''key => import('./js/storage.js').then(({newProfile}) => {
            const a = newProfile(3, '🦊', '하늘');
            a.quests.q1 = {stage: 5, done: true, notes: [], mastery: {passed: true, score: 5}};
            const b = newProfile(5, '🐻', '바다');
            b.quests.q1 = {stage: 5, done: true, notes: [], mastery: {passed: false, practice: true}};
            localStorage.setItem(key, JSON.stringify({current: 'a', profiles: {a, b}}));
        })''', KEY)
        page.reload(wait_until='domcontentloaded')
        self.open_teacher(page, '📋 이 기기의 반 진도표')
        rows = page.locator('table.roster tbody tr')
        expect(rows).to_have_count(2)
        expect(page.locator('table.roster')).to_contain_text('하늘')
        expect(page.locator('table.roster')).to_contain_text('바다')


if __name__ == '__main__':
    unittest.main()
