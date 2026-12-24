"""Text contrast (WCAG AA) of every screen in the light and dark themes.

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


class Contrast(unittest.TestCase):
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


    # 글자마다 실제 바탕색을 찾아 대비를 잼. 읽기 어려운 곳을 모두 모아 알려 줌
    CHECK = r"""() => {
        const parse = value => { const m = value.match(/[\d.]+/g)?.map(Number) || [0, 0, 0, 0]; return [m[0], m[1], m[2], m[3] ?? 1]; };
        const over = (top, under) => { const a = top[3]; return [0, 1, 2].map(i => top[i] * a + under[i] * (1 - a)).concat(1); };
        const lum = c => { const [r, g, b] = c.slice(0, 3).map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
        // 그러데이션은 그 안의 색마다 따로 재고 가장 나쁜 값을 씀. 사진 바탕은 건너뜀(사람이 확인)
        const backgrounds = el => {
            const layers = [];
            for (let node = el; node; node = node.parentElement) {
                const style = getComputedStyle(node);
                const image = style.backgroundImage;
                const isPage = node === document.body || node === document.documentElement;
                if (image !== 'none' && !isPage) {
                    if (image.includes('url(')) return [];
                    const colors = (image.match(/rgba?\([^)]*\)/g) || []).map(parse);
                    layers.push([...colors, ...(colors.every(c => c[3] === 1) ? [] : [parse(style.backgroundColor)])]);
                    if (colors.every(c => c[3] === 1)) break;
                }
                const color = parse(style.backgroundColor);
                if (color[3] > 0) layers.push([color]);
                if (color[3] === 1) break;
            }
            return layers.reverse().reduce((unders, tops) => unders.flatMap(under => tops.map(top => over(top, under))), [[255, 255, 255, 1]]);
        };
        const bad = [];
        const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
        while (walker.nextNode()) {
            const text = walker.currentNode.textContent.trim();
            const el = walker.currentNode.parentElement;
            // 그림 글자(이모지)·기호만 있는 곳, 안 보이는 곳, 누를 수 없는 단추는 대비 기준에서 빠짐
            if (!/[\p{L}\p{N}]/u.test(text) || !el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
            if (el.closest('script, style, svg, [aria-hidden="true"], .sr-only, .toast, :disabled, [aria-disabled="true"]')) continue;
            const box = el.getBoundingClientRect();
            if (box.width < 2 || box.height < 2) continue;
            const style = getComputedStyle(el);
            const ratio = Math.min(...backgrounds(el).map(under => {
                const [hi, lo] = [lum(over(parse(style.color), under)), lum(under)].sort((a, b) => b - a);
                return (hi + 0.05) / (lo + 0.05);
            }));
            const size = parseFloat(style.fontSize);
            const need = size >= 24 || (size >= 18.66 && Number(style.fontWeight) >= 700) ? 3 : 4.5;
            if (ratio < need - 0.01) bad.push(`${ratio.toFixed(2)} <${el.tagName.toLowerCase()} class="${el.className}"> ${text.slice(0, 24)}`);
        }
        return [...new Set(bad)];
    }"""
    SCREENS = [
        ('welcome', {}), ('welcome', {'tab': 'help'}), ('register', {}), ('code', {}), ('map', {}), ('lessons', {}),
        *[('quest', {'questId': 'q3', 'replay': True, 'stageIndex': i}) for i in range(5)], ('quest', {'questId': 'q3'}),
        ('notes', {}), ('timeline', {'key': 'u1'}), ('timeline', {'key': 'all'}), ('review', {}), ('people', {}), ('person', {'id': 'dangun'}),
        ('places', {}), ('writing', {'key': 'u1'}), ('writing', {'key': 'u1', 'opt': 'u1-unify'}), ('mindmap', {'unit': 0}),
        ('inquiry', {'unit': 0}), ('inquiry', {'unit': 0, 'id': 'gojoseon-law-evidence'}), ('inquiry', {'unit': 1, 'id': 'joseon-status-diary'}),
        ('teacher', {}), ('projector', {}), ('lesson-table', {}), ('local-places', {}), ('review-check', {}), ('error-log', {}), ('worksheet', {}), ('roster', {}),
    ]
    # 누른 뒤에만 보이는 상태도 함께 봄
    AFTER = {
        'timeline': '.tl-card', 'review': 'button.choice', 'projector': '.projector-nav .btn-primary',
        'inquiry': '.inquiry-check, .inquiry-source button', 'quest': 'button.choice', 'person': 'button.choice', 'mindmap': '.btn-primary',
    }

    def check_theme(self, theme, width):
        page = self.page({'a': {'number': 3, 'name': '하늘', 'done': 10, 'extras': {
            'review': {'q1|settle': {'q': 'q1', 'c': 'settle', 'at': 1}}, 'people': {'dangun': True},
            'writings': {'u1': {'opt': 'u1-news', 'lines': ['첫 줄이에요.', '둘째 줄이에요.'], 'at': 1}}}},
            'b': {'number': 5, 'name': '바다', 'done': 1}}, width=width)
        page.evaluate("theme => localStorage.setItem('history-quest:theme', theme)", theme)
        page.reload(wait_until='domcontentloaded')
        page.get_by_role('button', name='이어서 탐험하기', exact=False).click()
        expect(page.locator('.station').first).to_be_visible()
        page.add_style_tag(content='*, *::before, *::after { animation: none !important; transition: none !important; }')
        problems = []
        for screen, extra in self.SCREENS:
            target = {'screen': screen, **extra}
            page.evaluate("ui => window.dispatchEvent(new PopStateEvent('popstate', { state: { historyQuest: true, ui } }))", target)
            page.wait_for_function("() => !document.querySelector('#app > [aria-busy]') && document.querySelector('#app').children.length > 0")
            title = page.evaluate("() => document.querySelector('#app .topbar .title, #app h1')?.textContent || ''")
            found = page.evaluate(self.CHECK)
            buttons = page.locator('#app').locator(self.AFTER.get(screen, '.none'))
            for i in range(min(buttons.count(), 3)):  # 맞음·틀림 표시가 모두 나오게 셋까지 눌러 봄
                if i < buttons.count() and buttons.nth(i).is_enabled():
                    buttons.nth(i).dispatch_event('click')
                    page.wait_for_timeout(60)
                    found += page.evaluate(self.CHECK)
            problems += [f'{theme} {width}px {target} [{title}] {line}' for line in dict.fromkeys(found)]
        self.assertEqual(problems, [], '\n' + '\n'.join(problems))

    def test_dark_theme_on_phone(self):
        self.check_theme('dark', 390)

    def test_dark_theme_on_wide_screen(self):
        self.check_theme('dark', 1024)

    def test_light_theme_on_phone(self):
        self.check_theme('light', 390)

    def test_light_theme_on_wide_screen(self):
        self.check_theme('light', 1024)


if __name__ == '__main__':
    unittest.main()
