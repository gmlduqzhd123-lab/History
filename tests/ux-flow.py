"""Map focus, reading wait hint, phone top bar, register and notebook layout.

Run against a local static server; see tests/README.md for dependencies.
"""
import os
import shutil
import unittest

from playwright.sync_api import expect, sync_playwright

BASE = os.environ.get('HISTORY_TEST_BASE_URL', 'http://localhost:8000/')
KEY = 'history-quest:v1'


class UxFlow(unittest.TestCase):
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

    def page(self, width=390, query=''):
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
        page.evaluate('''key => import('./js/storage.js').then(({newProfile}) => {
            const a = newProfile(7, '🐻', '지도 점검');
            a.quests.q1 = {stage: 5, done: true, notes: ['첫 정리'], mastery: {passed: true, score: 5}};
            a.quests.q2 = {stage: 1, notes: []};
            localStorage.setItem(key, JSON.stringify({current: 'a', profiles: {a}}));
        })''', KEY)
        page.goto(BASE + query, wait_until='domcontentloaded')
        expect(page.locator('.station')).to_have_count(10)
        if page.get_by_role('dialog').count():
            page.keyboard.press('Escape')
        return page

    def test_map_leads_with_the_next_station_and_folds_units_not_yet_open(self):
        page = self.page()
        expect(page.locator('section.unit-later')).to_have_count(2)
        later = page.locator('section.unit-later').first
        expect(later.locator('.station').first).to_be_hidden()
        # 접힌 단원에서도 자료 탐구는 바로 열 수 있음
        expect(later.get_by_role('button', name='자료 탐구 · 역사 일기', exact=False)).to_be_visible()
        later.locator('summary').click()
        expect(later.locator('.station').first).to_be_visible()
        expect(page.get_by_role('button', name='📒 나의 역사 노트', exact=True)).to_be_visible()
        expect(page.get_by_role('button', name='💾 이어하기 코드', exact=True)).to_be_visible()
        next_button = page.get_by_role('button', name='▶ 이어서 하기 · 청동기 시대와 고조선', exact=True)
        next_button.click()
        expect(page.locator('.step.now')).to_contain_text('이야기 카드')

    def test_teacher_open_all_keeps_every_unit_open(self):
        page = self.page(query='?open=all')
        expect(page.locator('section.unit-later')).to_have_count(0)
        expect(page.locator('.station').last).to_be_visible()

    def test_reading_card_says_why_it_waits_and_phone_shows_quest_name(self):
        page = self.page()
        page.get_by_role('button', name='▶ 이어서 하기 · 청동기 시대와 고조선', exact=True).click()
        expect(page.locator('.quest-name')).to_be_visible()
        expect(page.locator('.quest-name')).to_contain_text('청동기 시대와 고조선')
        expect(page.locator('.topbar .title')).to_be_hidden()
        waiting = page.get_by_role('button', name='📖 천천히 읽어 보세요…', exact=True)
        expect(waiting).to_be_disabled()
        done = page.get_by_role('button', name='✔ 다 읽었어요', exact=True)
        expect(done).to_be_enabled(timeout=6000)
        for selector in ('.topbar button', '.topbar .chip'):
            for box in page.locator(selector).evaluate_all('els => els.map(el => el.getBoundingClientRect().height)'):
                self.assertGreaterEqual(box, 44)

    def test_wide_screen_keeps_top_bar_title(self):
        page = self.page(1024)
        page.locator('.station').nth(1).click()
        expect(page.locator('.topbar .title')).to_be_visible()
        expect(page.locator('.quest-name')).to_be_hidden()

    def test_notebook_lists_unstarted_stations_in_one_line_and_jumps_to_a_station(self):
        page = self.page()
        page.get_by_role('button', name='📒 나의 역사 노트', exact=True).click()
        expect(page.locator('.note-station')).to_have_count(2)
        later = page.locator('.note-later')
        expect(later).to_contain_text('삼국과 가야')
        expect(later.locator('.dex-item')).to_have_count(0)
        jump = page.get_by_role('navigation', name='정거장 바로 가기')
        jump.get_by_role('button', name='🐻 청동기 시대와 고조선', exact=True).click()
        expect(page.locator('#note-q2')).to_be_focused()
        expect(page.locator('#note-q2')).to_be_in_viewport()

    def test_register_fits_numbers_in_rows_of_six_and_keeps_start_in_view(self):
        page = self.page()
        page.get_by_role('button', name='홈으로', exact=True).click()
        page.get_by_role('button', name='🙋 새 탐험가로 시작하기', exact=True).click()
        columns = page.locator('.num-grid').evaluate('el => getComputedStyle(el).gridTemplateColumns.split(" ").length')
        self.assertEqual(columns, 6)
        start = page.get_by_role('button', name='🚀 탐험 시작!', exact=True)
        expect(start).to_be_in_viewport()
        self.assertLessEqual(page.evaluate('document.documentElement.scrollWidth'), 390)

    def test_explorer_menu_holds_guide_and_install(self):
        page = self.page()
        page.get_by_label('탐험가 메뉴', exact=True).click()
        dialog = page.get_by_role('dialog')
        expect(dialog.get_by_role('button', name='❓ 탐험 방법', exact=True)).to_be_visible()
        expect(dialog.get_by_role('button', name='📲 앱 설치', exact=True)).to_be_visible()


if __name__ == '__main__':
    unittest.main()
