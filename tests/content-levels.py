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
        expect(sheet.locator('.ws-q')).to_have_count(14)
        expect(page.locator('.ws-key')).to_be_visible()
        page.locator('select.ws-select').nth(1).select_option('20')
        expect(page.locator('.worksheet .ws-q')).to_have_count(24)
        first = page.locator('.worksheet .ws-q').first.inner_text()
        page.get_by_role('button', name='🔁 다른 문제로 다시 뽑기', exact=True).click()
        expect(page.locator('.worksheet .ws-q')).to_have_count(24)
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
        self.open_teacher(page, '📋 반 진도표 · 헷갈린 개념')
        rows = page.locator('table.roster tbody tr')
        expect(rows).to_have_count(2)
        expect(page.locator('table.roster')).to_contain_text('하늘')
        expect(page.locator('table.roster')).to_contain_text('바다')

    def seed_done(self, page, count=5, extra=''):
        page.evaluate("""([key, count, extra]) => import('./js/storage.js').then(({newProfile}) => {
            const a = newProfile(3, '🦊', '하늘');
            for (let i = 1; i <= count; i++) a.quests['q' + i] = {stage: 5, done: true, notes: ['정리'], mastery: {passed: true}};
            if (extra === 'review') a.extras = {review: {'q1|settle': {q: 'q1', c: 'settle', at: 1}}};
            localStorage.setItem(key, JSON.stringify({current: 'a', profiles: {a}}));
        })""", [KEY, count, extra])
        page.reload(wait_until='domcontentloaded')
        expect(page.locator('.station')).to_have_count(10)
        if page.get_by_role('dialog').count():
            page.keyboard.press('Escape')

    def test_textbook_lesson_opens_matching_reading_card_for_review(self):
        page = self.page(seed=False)
        self.seed_done(page, 5)
        page.get_by_role('button', name='📚 교과서 차시로 찾기', exact=True).click()
        expect(page.locator('.lesson-btn')).to_have_count(28)
        page.locator('.lesson-btn').filter(has_text='발해의 발전과 사람들의 생활 모습').click()
        expect(page.locator('.counter')).to_contain_text('카드 2 /')
        expect(page.locator('#app h2').filter(has_text='고구려를 이은 나라, 발해')).to_be_visible()
        expect(page.locator('#app')).to_contain_text('복습 중이에요')
        page.get_by_role('button', name='🗺️ 지도').first.click()
        page.get_by_role('button', name='📚 교과서 차시로 찾기', exact=True).click()
        page.locator('.lesson-btn').filter(has_text='유교를 바탕으로 건국한 조선').click()
        expect(page.locator('.step.now')).to_contain_text('유물 탐정')

    def test_glossary_on_reading_card_switches_language(self):
        page = self.page()
        page.get_by_role('button', name='▶ 이어서 하기 · 청동기 시대와 고조선', exact=True).click()
        gloss = page.locator('details.gloss')
        expect(gloss.locator('summary')).to_contain_text('📖 낱말 뜻')
        gloss.locator('summary').click()
        expect(gloss.locator('dt').filter(has_text='청동기 시대')).to_be_visible()
        gloss.locator('select').select_option('vi')
        expect(gloss).to_contain_text('thời đồ đồng')
        self.assertEqual(page.evaluate("localStorage.getItem('history-quest:gloss-lang')"), 'vi')

    def test_story_corner_and_mindmap_after_unit(self):
        page = self.page(seed=False)
        self.seed_done(page, 5)
        page.locator('.station').first.click()
        story = page.locator('.story-card')
        expect(story).to_contain_text('풍덩 역사 속으로')
        story.get_by_role('button').first.click()
        expect(story).to_contain_text('1925년')
        page.get_by_role('button', name='🗺️ 지도').first.click()
        page.get_by_role('button', name='생각 그물', exact=False).first.click()
        answers = page.evaluate("() => import('./js/extras/mindmap.js').then(m => m.answersOf(m.mindmapFor(0)))")
        selects = page.locator('select.mm-select')
        expect(selects).to_have_count(len(answers))
        selects.first.select_option('측우기')
        page.get_by_role('button', name='✔ 확인하기', exact=True).click()
        expect(page.locator('#app')).to_contain_text('빈칸')
        for i, answer in enumerate(answers):
            selects.nth(i).select_option(answer)
        page.get_by_role('button', name='✔ 확인하기', exact=True).click()
        expect(page.locator('#app')).to_contain_text('생각 그물 완성')
        page.wait_for_function("key => JSON.parse(localStorage.getItem(key)).profiles.a.extras.mindmaps['0']?.done", arg=KEY)

    def test_worksheet_thinking_questions_and_ab_versions(self):
        page = self.page(seed=False, width=1024)
        self.open_teacher(page, '🖨️ 단원 평가지 만들기')
        expect(page.locator('.worksheet')).to_have_count(1)
        expect(page.locator('.worksheet .ws-list > li')).to_have_count(14)
        expect(page.locator('.worksheet')).to_contain_text('일어난 순서대로')
        expect(page.locator('.worksheet')).to_contain_text('서술형')
        page.get_by_label('A·B형 두 가지 만들기').check()
        expect(page.locator('.worksheet')).to_have_count(2)
        a = page.locator('.worksheet').nth(0).locator('.ws-q').all_inner_texts()[:10]
        b = page.locator('.worksheet').nth(1).locator('.ws-q').all_inner_texts()[:10]
        self.assertLess(len(set(a) & set(b)), 3)
        page.get_by_label('생각하는 문제(분류·연표·생각 그물·서술형) 넣기').uncheck()
        expect(page.locator('.worksheet').first.locator('.ws-list > li')).to_have_count(10)

    def test_roster_merges_pasted_codes_and_lists_misconceptions(self):
        page = self.page(seed=False)
        self.seed_done(page, 1, 'review')
        code = page.evaluate("""() => Promise.all([import('./js/code.js'), import('./content/quests.js')]).then(([c, q]) =>
            c.encodeProgress({number: 9, avatar: q.avatars[0], quests: {q1: {done: true}, q2: {done: true}}}, q.questOrder, q.avatars))""")
        page.locator('.topbar').get_by_role('button').first.click()
        self.open_teacher(page, '📋 반 진도표 · 헷갈린 개념')
        page.get_by_label('이어하기 코드 붙여 넣기').fill(f'김바다 {code}\n엉터리 줄')
        table = page.locator('table.roster')
        expect(table).to_contain_text('김바다')
        expect(table).to_contain_text('하늘')
        expect(table).to_contain_text('이어하기 코드')
        expect(page.locator('#app')).to_contain_text('읽지 못한 줄 1개')
        expect(page.locator('.misconceptions li')).to_have_count(1)
        expect(page.locator('.misconceptions')).to_contain_text('구석기·신석기 시대')

    def test_code_dialog_explains_what_stays_on_this_device(self):
        page = self.page()
        page.get_by_role('button', name='💾 이어하기 코드', exact=True).click()
        scope = page.locator('.code-scope')
        expect(scope).to_contain_text('정거장 진도')
        expect(scope).to_contain_text('한 줄 정리')
        scope.get_by_role('button', name='📒 나의 노트를 PDF로 저장하러 가기').click()
        expect(page.locator('.topbar')).to_contain_text('나의 역사 노트')


if __name__ == '__main__':
    unittest.main()
