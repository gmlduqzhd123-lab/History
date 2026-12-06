"""A student working alone never gets stuck: practice pass, back button, resume, hints.

Run against a local static server; see tests/README.md for dependencies.
"""
import os
import shutil
import unittest

from playwright.sync_api import expect, sync_playwright

BASE = os.environ.get('HISTORY_TEST_BASE_URL', 'http://localhost:8000/')
KEY = 'history-quest:v1'


class IndependentFlow(unittest.TestCase):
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

    def page(self, quest=None, width=390):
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
        if quest is not None:
            page.evaluate('''([key, quest]) => import('./js/storage.js').then(({newProfile}) => {
                const a = newProfile(4, '🦊', '혼자 학생');
                a.quests.q1 = quest;
                localStorage.setItem(key, JSON.stringify({current: 'a', profiles: {a}}));
            })''', [KEY, quest])
            page.reload(wait_until='domcontentloaded')
            expect(page.locator('.station')).to_have_count(10)
            if page.get_by_role('dialog').count():
                page.keyboard.press('Escape')
        return page

    def record(self, page):
        return page.evaluate('key => JSON.parse(localStorage.getItem(key)).profiles.a.quests.q1', KEY)

    def answer_wrong(self, page):
        question = page.evaluate(r'''async () => {
            const {stations} = await import('./content/quests.js');
            const text = document.querySelector('#app h3').textContent;
            return stations[0].quest.stages.find(s => s.type === 'mastery').questions
                .find(q => q.q.replace(/\*\*/g, '') === text);
        }''')
        if question['type'] == 'sort':
            for row in page.locator('.sort-item').all():
                text = row.locator('.label').inner_text()
                item = next(item for item in question['items'] if item['t'] == text)
                wrong = next(name for b, name in enumerate(question['buckets']) if b != item['b'])
                row.get_by_role('button', name=wrong, exact=True).click()
            page.get_by_role('button', name='확인하기', exact=True).click()
        elif question['type'] == 'ox':
            page.get_by_role('button', name='❌ 틀려요' if question['answer'] else '⭕ 맞아요', exact=True).click()
        else:
            right = question['choices'][question['answer']]
            page.locator('button.choice:enabled').filter(has_not_text=right).first.click()

    def fail_mastery_once(self, page):
        while True:
            self.answer_wrong(page)
            button = page.locator('#app button').filter(has_text='▶').last
            label = button.inner_text()
            expect(button).to_be_enabled(timeout=6000)
            button.click()
            if '결과 보기' in label:
                break
        expect(page.locator('.score-big')).to_be_visible()

    def test_mastery_gives_hints_then_practice_pass_after_three_tries(self):
        page = self.page({'stage': 3, 'notes': [], 'mastery': {'passed': False, 'best': 1, 'total': 5, 'fails': 2}})
        page.locator('.station.open').click()
        # 세 번째 도전부터는 힌트가 처음부터 열려 있음
        expect(page.locator('.feedback.info').filter(has_text='💡 힌트').first).to_be_visible()
        self.fail_mastery_once(page)
        practice = page.get_by_role('button', name='➡️ 연습 통과로 다음 단계 가기', exact=True)
        expect(practice).to_be_visible()
        expect(page.get_by_role('button', name='🔁 힌트와 함께 다시 도전', exact=True)).to_be_visible()
        practice.click()
        expect(page.locator('.step.now')).to_contain_text('한 줄 정리')
        mastery = self.record(page)['mastery']
        self.assertTrue(mastery['practice'])
        self.assertFalse(mastery['passed'])
        self.assertEqual(self.record(page)['stage'], 4)

    def test_first_failure_does_not_offer_practice_pass(self):
        page = self.page({'stage': 3, 'notes': [], 'mastery': None})
        page.locator('.station.open').click()
        self.fail_mastery_once(page)
        expect(page.get_by_role('button', name='🔁 새 문제로 다시 도전', exact=True)).to_be_visible()
        expect(page.get_by_role('button', name='➡️ 연습 통과로 다음 단계 가기', exact=True)).to_have_count(0)

    def test_back_button_stays_inside_the_app_and_closes_dialogs_first(self):
        page = self.page({'stage': 1, 'notes': []})
        page.locator('.station.open').click()
        expect(page.locator('.step.now')).to_contain_text('이야기 카드')
        page.get_by_label('탐험가 메뉴', exact=True).click()
        expect(page.get_by_role('dialog')).to_be_visible()
        page.go_back()
        expect(page.get_by_role('dialog')).to_have_count(0)
        expect(page.locator('.step.now')).to_contain_text('이야기 카드')
        page.go_back()
        expect(page.locator('.station')).to_have_count(10)
        page.go_forward()
        expect(page.locator('.step.now')).to_contain_text('이야기 카드')

    def test_back_from_register_returns_to_the_first_screen(self):
        page = self.page()
        page.get_by_role('button', name='🙋 새 탐험가로 시작하기', exact=True).click()
        expect(page.get_by_label('이름', exact=True)).to_be_visible()
        page.go_back()
        expect(page.locator('#landing-title')).to_be_visible()

    def test_reading_resumes_at_the_card_where_the_student_left(self):
        page = self.page({'stage': 1, 'notes': []})
        page.locator('.station.open').click()
        answer = page.evaluate('''async () => {
            const {stations} = await import('./content/quests.js');
            return stations[0].quest.stages[1].cards[0].check.choices.find(c => c.correct || c.good).t;
        }''')
        page.get_by_role('button', name='✔ 다 읽었어요', exact=True).click(timeout=8000)
        page.locator('button.choice:enabled').filter(has_text=answer).click()
        page.get_by_role('button', name='다음 카드 ▶', exact=True).click()
        expect(page.locator('.counter')).to_have_text('카드 2 / 4')
        page.get_by_role('button', name='홈으로', exact=True).click()
        page.reload(wait_until='domcontentloaded')
        expect(page.locator('.station')).to_have_count(10)
        if page.get_by_role('dialog').count():
            page.keyboard.press('Escape')
        page.locator('.station.open').click()
        expect(page.locator('.counter')).to_have_text('카드 2 / 4')
        expect(page.locator('.resume-note')).to_be_visible()
        self.assertEqual(self.record(page)['pos'], {'stage': 1, 'i': 1})

    def test_register_says_what_is_missing(self):
        page = self.page()
        page.get_by_role('button', name='🙋 새 탐험가로 시작하기', exact=True).click()
        note = page.locator('.register-start .disabled-reason')
        expect(note).to_have_text('✍️ 이름을 쓰고 🔢 번호를 골라 주세요.')
        page.get_by_label('이름', exact=True).fill('혼자')
        expect(note).to_have_text('🔢 2번에서 번호를 골라 주세요.')
        page.locator('.num-grid').get_by_role('button', name='5', exact=True).click()
        expect(note).to_be_hidden()
        expect(page.get_by_role('button', name='🚀 탐험 시작!', exact=True)).to_be_enabled()

    def test_summary_shows_word_bank_and_reads_sentences(self):
        page = self.page({'stage': 4, 'notes': [], 'mastery': {'passed': True}})
        page.locator('.station.open').click()
        expect(page.locator('.word-bank button').first).to_be_visible()
        expect(page.get_by_role('button', name='문장 읽기', exact=True)).to_be_visible()

    def test_toast_stays_long_enough_to_read(self):
        page = self.page({'stage': 1, 'notes': []})
        page.locator('.station.locked').first.dispatch_event('click')
        toast = page.locator('.toast')
        expect(toast).to_be_visible()
        page.wait_for_timeout(3000)
        expect(toast).to_be_visible()


if __name__ == '__main__':
    unittest.main()
