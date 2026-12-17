// 코드 검사(ESLint) 설정: 빌드 없이 브라우저에서 바로 쓰는 모듈 그대로 검사해요.
// 실행: npx eslint@9 .   (GitHub Actions에서도 같은 명령으로 검사)
export default [
    { ignores: ['node_modules/**', 'tests/fixtures/**', 'recheck/**', 'shots/**'] },
    {
        files: ['js/**/*.js', 'content/**/*.js', 'sw.js'],
        languageOptions: {
            ecmaVersion: 2022,
            sourceType: 'module',
            globals: {
                window: 'readonly', document: 'readonly', navigator: 'readonly', location: 'readonly', localStorage: 'readonly',
                sessionStorage: 'readonly', console: 'readonly', setTimeout: 'readonly', clearTimeout: 'readonly', setInterval: 'readonly',
                clearInterval: 'readonly', requestAnimationFrame: 'readonly', fetch: 'readonly', URL: 'readonly', URLSearchParams: 'readonly',
                Blob: 'readonly', FileReader: 'readonly', Headers: 'readonly', Request: 'readonly', Response: 'readonly', caches: 'readonly',
                self: 'readonly', indexedDB: 'readonly', IDBKeyRange: 'readonly', MessageChannel: 'readonly', BroadcastChannel: 'readonly',
                KeyboardEvent: 'readonly', HTMLElement: 'readonly', HTMLVideoElement: 'readonly', HTMLScriptElement: 'readonly', Element: 'readonly',
                Node: 'readonly', Audio: 'readonly', speechSynthesis: 'readonly', SpeechSynthesisUtterance: 'readonly', performance: 'readonly',
                matchMedia: 'readonly', getComputedStyle: 'readonly', alert: 'readonly', confirm: 'readonly', prompt: 'readonly', btoa: 'readonly',
                atob: 'readonly', TextEncoder: 'readonly', TextDecoder: 'readonly', crypto: 'readonly', structuredClone: 'readonly', AbortController: 'readonly',
                DOMException: 'readonly', Image: 'readonly', CustomEvent: 'readonly', Event: 'readonly', queueMicrotask: 'readonly', addEventListener: 'readonly',
                removeEventListener: 'readonly', innerWidth: 'readonly', scrollTo: 'readonly', print: 'readonly', history: 'readonly', screen: 'readonly',
                clients: 'readonly', IntersectionObserver: 'readonly', ResizeObserver: 'readonly', MutationObserver: 'readonly', AudioContext: 'readonly',
                webkitAudioContext: 'readonly', OfflineAudioContext: 'readonly', File: 'readonly', BigInt: 'readonly',
            },
        },
        rules: {
            'no-undef': 'error',
            'no-unused-vars': ['error', { args: 'none', caughtErrors: 'none', varsIgnorePattern: '^_' }],
            'no-dupe-keys': 'error',
            'no-unreachable': 'error',
            'no-const-assign': 'error',
            'no-redeclare': 'error',
            'no-self-assign': 'error',
            'no-dupe-else-if': 'error',
            'no-duplicate-case': 'error',
            'eqeqeq': ['error', 'smart'],
        },
    },
];
