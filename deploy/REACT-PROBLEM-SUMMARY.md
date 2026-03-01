# Проблема с React на проде: описание для консультации

## Стек и как устроено

- **Фронт:** React 19 + TypeScript, сборка **Vite** (не Create React App). Точка входа — **`index.tsx`** в корне (не `src/main.jsx`). Роутинг — **HashRouter**, стили — **Tailwind CSS v4** + `index.css`.
- **Деплой:** Docker Compose. Три контейнера:
  - **postgres** — БД
  - **backend** — NestJS на порту 3001 (внутри контейнера)
  - **web** — nginx:alpine + статика из `dist/` (Vite build). Порт 80 снаружи.
- **Доступ:** сайт по `http://45.66.118.144`, API проксируется через nginx (`/auth`, `/api`, `/health` и т.д. → backend:3001).

Сборка фронта: в образе `web` выполняется `npm run build`, в контейнер копируется `dist/` (index.html + папка `assets/` с хешированными JS/CSS). Nginx отдаёт их из `/usr/share/nginx/html`.

---

## В чём проблема

1. **Изначально:** страница открывалась, но в DOM оставался пустой `<div id="root"></div>` — React не монтировался.
2. **После диагностики:** при включённом тестовом компоненте ("APP WORKING") React монтируется, в консоли есть логи "React starting", "i18n loaded", "App module", "React render called". При полном приложении (`DEBUG_MINIMAL_APP = false`) — либо пустой root, либо страница рендерится, но **без стилей**: чёрный текст на белом фоне, как голый HTML. Иногда при наведении на элементы что-то "двигается" — видимо, частично срабатывают стили или браузер.
3. **Network:** запросы к HTML, JS и CSS возвращают **200**, файлы с сервера приходят (в т.ч. `index-*.js`, `index-*.css`, react, framer-motion, i18n). То есть проблема не в том, что файлы не отдаются.
4. **В DevTools → Issues:** ошибка **"Content Security Policy of your site blocks the use of 'eval' in JavaScript"**, директива **script-src** в статусе **blocked**. Часть зависимостей (framer-motion, i18next и др.) могут использовать `eval()` или `new Function()`; при строгом CSP браузер блокирует выполнение, скрипт падает.

---

## Что уже делали

- Добавили в nginx заголовок **Content-Security-Policy** с `script-src 'self' 'unsafe-eval'` — ошибка в Issues оставалась (возможно, расширение браузера или кэш добавляет/переопределяет CSP).
- **Отключили отправку CSP из nginx** (закомментировали `add_header Content-Security-Policy ...`), чтобы убрать нашу политику и проверить — проблема со стилями/рендером могла сохраняться.
- Точка входа **index.tsx**: асинхронная загрузка `import('./i18n')` и `import('./App')`, при ошибке — вывод в консоль и вывод текста ошибки в `#root`. Полное приложение экспортирует **AppWrapper** (HashRouter + роуты + lazy-страницы).
- В **App.tsx** есть флаг `DEBUG_MINIMAL_APP`: при `true` рендерится только тестовый `<div>APP WORKING</div>`, при `false` — полное приложение. Сейчас `false`.

---

## Текущее состояние конфигов

- **deploy/nginx.conf:** CSP не отправляется (строка с `add_header Content-Security-Policy` закомментирована). Есть `location /assets/` с `try_files $uri =404`, `location /` с `try_files $uri $uri/ /index.html`, проксирование API на backend.
- **docker-compose.yml:** для backend заданы `CORS_ORIGIN` и `FRONTEND_URL` с дефолтом `http://45.66.118.144` (из `.env` на сервере подставляются свои значения).
- **vite.config.ts:** `base: '/'`. Сборка выдаёт `dist/index.html` со ссылками вида `/assets/index-XXXXX.js` и `/assets/index-XXXXX.css`.

---

## Вопросы для консультации

1. Почему при успешной загрузке JS/CSS (200) и логах "React render called" страница отображается без стилей (или с пустым `#root`) — куда смотреть в первую очередь: CSP, MIME-типы ответов, порядок загрузки, что-то в коде (Tailwind, импорты)?
2. Ошибка "CSP blocks eval" в Issues — если наш nginx CSP уже отключён, это гарантированно расширение браузера или может быть ещё источник (хостинг, прокси)?
3. Есть ли смысл жёстко задавать в nginx для `location /assets/` заголовок `Content-Type` (например, для `.js` и `.css`), чтобы исключить отдачу как `text/html`?
4. Рекомендуемый минимальный CSP для SPA на React + Vite + framer-motion/i18next, чтобы не ломать приложение и при этом не ослаблять безопасность сверх меры.

---

## Что проверить (чеклист для диагностики)

1. **Response Headers для CSS (главное)**  
   В DevTools → Network найти запрос к `index-XXXXX.css`, кликнуть по нему → вкладка **Headers** → **Response Headers**.  
   Проверить **Content-Type**. Должно быть **`text/css`**. Если там **`text/html`** или что-то другое — nginx отдаёт не CSS (например index.html), и стили не применятся. Это частая причина «без стилей».

2. **Console после жёсткого обновления (Ctrl+Shift+R)**  
   Открыть сайт, нажать Ctrl+Shift+R, открыть DevTools → **Console**. Скинуть **все красные ошибки** (текст и стек). По ним видно, падает ли скрипт до/после рендера.

3. **Текущий deploy/nginx.conf целиком (как на сервере)**  
   Ниже в этом файле приведён актуальный конфиг из репозитория. На сервере после `git pull` он должен совпадать.

4. **view-source:http://45.66.118.144/**  
   В браузере открыть `view-source:http://45.66.118.144/` и проверить блок **`<head>`**.  
   Нет ли там **`<meta http-equiv="Content-Security-Policy" content="...">`**? Если есть — CSP задаётся из HTML (например при сборке), а не только из nginx; тогда политика может блокировать eval и ломать приложение.

---

## deploy/nginx.conf (полностью, актуальный)

```nginx
server {
    listen 80;
    server_name localhost;
    root /usr/share/nginx/html;
    index index.html;

    # CSP отключён: при включении блокировался eval, ломая React/стили. Расширения браузера могут добавлять свой CSP.
    # Чтобы снова включить: раскомментируй строку ниже (script-src с 'unsafe-eval' для framer-motion и др.).
    # add_header Content-Security-Policy "default-src 'self'; script-src 'self' 'unsafe-eval'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data: https:; connect-src 'self'; frame-ancestors 'self'; base-uri 'self';" always;

    # Важно: статика ДО fallback, иначе при отсутствии файла nginx отдаёт index.html (text/html) вместо 404 — браузер получает HTML вместо JS/CSS и ломается (MIME type error)
    # CSS, JS, hashed assets — только с диска; если файла нет — 404, не index.html
    location /assets/ {
        try_files $uri =404;
        add_header Cache-Control "public, max-age=31536000, immutable";
    }

    # Файлы из public/ в корне (favicon, placeholder)
    location ~ ^/(vite\.svg|placeholder\.svg)$ {
        try_files $uri =404;
    }

    # index.html — не кэшировать, чтобы после деплоя всегда подтягивалась новая версия с актуальными хешами assets
    location = /index.html {
        add_header Cache-Control "no-cache, no-store, must-revalidate";
    }

    # API — только эти пути в бэкенд
    location ~ ^/(auth|health|api|admin|events|moderation|org-verification|hours|certificates|files|notifications|conversations|organizations|opportunities|users|applications) {
        proxy_pass http://backend:3001;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
    }

    # SPA: все остальные GET — сначала файл, потом index.html (клиентский роутинг)
    location / {
        try_files $uri $uri/ /index.html;
    }
}
```

В репозитории **нет** `<meta http-equiv="Content-Security-Policy">` в `index.html` — только обычные meta charset, viewport и ссылки на шрифты/иконку. Если в view-source на проде в `<head>` появится такой meta — он мог быть добавлен плагином Vite или другим шагом сборки.

---

## Результаты проверки (по скриншотам)

- **Network:** `index-BSWZqL8R.css` — Status 200, Type stylesheet, 37.9 kB. Файл запрашивается и отдаётся. **Нужно уточнить:** кликнуть по этому запросу → Headers → Response Headers → значение **Content-Type** (должно быть `text/css`; если `text/html` — причина «без стилей»).
- **Console после Ctrl+Shift+R:** красных ошибок в логе нет. Есть только сообщения: React starting, root element, i18n loaded, App module, React render called.
- **Issues:** 1 ошибка — «Content Security Policy of your site blocks the use of 'eval' in JavaScript»; 1 предупреждение — «Deprecated feature used».
- **view-source `<head>`:** тега **`<meta http-equiv="Content-Security-Policy">` нет**. В `<head>` есть `<link rel="stylesheet" href="/assets/index-BSWZqL8R.css">` и `<script type="module" src="/assets/index-CmY60WOU.js">` — разметка корректная. Есть теги `<style id="mttstyle">` — скорее всего от расширения браузера (не из нашего кода).

**Вывод:** CSP в HTML мы не отдаём; nginx CSP отключён. Ошибка «CSP blocks eval» в Issues с большой вероятностью идёт от **расширения браузера** (например, то же, что добавляет `lockdown-install.js` / SES). Имеет смысл проверить сайт в **режиме инкогнито** или в другом браузере без расширений — если там стили появятся и ошибка CSP пропадёт, причина в расширении. Остаётся проверить **Content-Type** у `index-BSWZqL8R.css` (см. выше).

---

## Network → index-BSWZqL8R.css → вкладка Response (что внутри CSS)

Файл на проде — это **собранный** вывод Vite: в него попадают `index.css` (включая `@import "tailwindcss"` и стили leaflet) плюс сгенерированные Tailwind-классы по `content` из `tailwind.config.ts`. Исходный `index.css` и конфиги — ниже. Чтобы увидеть точное содержимое билда в браузере: Network → клик по `index-BSWZqL8R.css` → вкладка **Response** — там будет один большой минифицированный CSS (десятки килобайт). Если там пусто или HTML — nginx отдаёт не тот файл.

---

## index.css (главный файл стилей, целиком)

```css
@import "tailwindcss";
@import "leaflet/dist/leaflet.css";

/* Global styles and utilities.
   This file is linked in index.html as /index.css */

@layer base {
  html {
    scroll-behavior: smooth;
  }
}

@layer utilities {
  .no-scrollbar::-webkit-scrollbar {
    display: none;
  }
  .no-scrollbar {
    -ms-overflow-style: none;
    scrollbar-width: none;
  }

  .cursor-ew-resize {
    cursor: ew-resize;
  }
}

@layer utilities {
  .app-shell {
    background: linear-gradient(180deg, rgba(250, 250, 249, 1) 0%, rgba(245, 245, 244, 1) 60%, rgba(241, 245, 249, 1) 100%);
  }
}

@layer utilities {
  .leaflet-control-attribution {
    font-size: 9px;
    line-height: 1.1;
    color: #57534e;
    background: rgba(255, 255, 255, 0.7);
    border: 1px solid rgba(214, 211, 209, 0.45);
    border-radius: 999px;
    padding: 1px 6px;
    margin: 6px;
    box-shadow: none;
  }
}

@layer utilities {
  .range-slider {
    -webkit-appearance: none;
    appearance: none;
    height: 6px;
    border-radius: 999px;
    background: linear-gradient(
      90deg,
      #111827 0%,
      #111827 var(--range-value, 50%),
      #e7e5e4 var(--range-value, 50%),
      #e7e5e4 100%
    );
    outline: none;
    transition: background 180ms ease;
  }
  .range-slider::-webkit-slider-thumb {
    -webkit-appearance: none;
    appearance: none;
    width: 18px;
    height: 18px;
    border-radius: 50%;
    background: #111827;
    border: 3px solid #f5f5f4;
    box-shadow: 0 2px 6px rgba(15, 23, 42, 0.2);
    cursor: pointer;
    transition: transform 120ms ease, box-shadow 120ms ease, background 120ms ease;
  }
  .range-slider:active::-webkit-slider-thumb {
    transform: scale(1.05);
    box-shadow: 0 4px 10px rgba(15, 23, 42, 0.25);
  }
  .range-slider::-moz-range-thumb {
    width: 18px;
    height: 18px;
    border-radius: 50%;
    background: #111827;
    border: 3px solid #f5f5f4;
    box-shadow: 0 2px 6px rgba(15, 23, 42, 0.2);
    cursor: pointer;
    transition: transform 120ms ease, box-shadow 120ms ease, background 120ms ease;
  }
  .range-slider:active::-moz-range-thumb {
    transform: scale(1.05);
    box-shadow: 0 4px 10px rgba(15, 23, 42, 0.25);
  }
  .range-slider::-moz-range-track {
    height: 6px;
    border-radius: 999px;
    background: #e7e5e4;
  }
}

/* Consistent custom scrollbar (used via `custom-scrollbar`) */
@layer utilities {
  .custom-scrollbar {
    scrollbar-gutter: stable both-edges;
  }

  .custom-scrollbar::-webkit-scrollbar {
    width: 10px;
    height: 10px;
  }

  .custom-scrollbar::-webkit-scrollbar-track {
    background: rgba(0, 0, 0, 0.04);
    border-radius: 999px;
  }

  .custom-scrollbar::-webkit-scrollbar-thumb {
    background: rgba(0, 0, 0, 0.2);
    border-radius: 999px;
    border: 2px solid rgba(255, 255, 255, 0.8);
  }

  .custom-scrollbar::-webkit-scrollbar-thumb:hover {
    background: rgba(0, 0, 0, 0.32);
  }
}

/* Lightweight "thin" scrollbar utility (used via `scrollbar-thin`) */
@layer utilities {
  .scrollbar-thin::-webkit-scrollbar {
    width: 6px;
    height: 6px;
  }

  .scrollbar-thin::-webkit-scrollbar-track {
    background: transparent;
  }

  .scrollbar-thin::-webkit-scrollbar-thumb {
    background: rgba(0, 0, 0, 0.22);
    border-radius: 999px;
  }

  .scrollbar-thin:hover::-webkit-scrollbar-thumb {
    background: rgba(0, 0, 0, 0.35);
  }
}

/* Edge fade for horizontal scrollers (used via `mask-linear-gradient`) */
@layer utilities {
  .mask-linear-gradient {
    -webkit-mask-image: linear-gradient(
      90deg,
      transparent 0%,
      #000 8%,
      #000 92%,
      transparent 100%
    );
    mask-image: linear-gradient(
      90deg,
      transparent 0%,
      #000 8%,
      #000 92%,
      transparent 100%
    );
  }
}

/* Respect reduced motion preference */
@media (prefers-reduced-motion: reduce) {
  html {
    scroll-behavior: auto;
  }
}
```

---

## tailwind.config.ts (целиком)

```ts
import type { Config } from 'tailwindcss';

export default {
  content: [
    './index.html',
    './**/*.{ts,tsx}',
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'sans-serif'],
        serif: ['Playfair Display', 'serif'],
      },
    },
  },
  plugins: [],
} satisfies Config;
```

---

## postcss.config.cjs (целиком)

```js
module.exports = {
  plugins: {
    '@tailwindcss/postcss': {},
    autoprefixer: {},
  },
};
```

(В проекте нет `tailwind.config.js` — используется только `tailwind.config.ts`.)

---

## index.tsx — первые строки (импорты и запуск)

```tsx
import React from 'react';
import ReactDOM from 'react-dom/client';
import './index.css';

console.log('React starting');
const rootElement = document.getElementById('root');
console.log('root element', rootElement);

import('./i18n')
  .then(() => {
    console.log('i18n loaded');
    return import('./App');
  })
  .then(({ default: App }) => {
    console.log('App module', App);
    if (!rootElement) throw new Error('Could not find root element to mount to');
    const root = ReactDOM.createRoot(rootElement);
    root.render(
      <React.StrictMode>
        <App />
      </React.StrictMode>
    );
    console.log('React render called');
  })
  .catch((err) => {
    console.error('React bootstrap error', err);
    if (rootElement) {
      rootElement.innerHTML = `<pre style="color:red;padding:1rem">Error: ${err?.message ?? err}</pre>`;
    }
  });
```

---

## vite.config.ts (целиком)

```ts
import path from 'path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(() => ({
      base: '/',
      server: {
        port: 3000,
        host: '0.0.0.0',
      },
      plugins: [react()],
      test: {
        environment: 'jsdom',
        globals: true,
        setupFiles: './tests/setup.ts',
      },
      build: {
        rollupOptions: {
          output: {
            manualChunks: {
              react: ['react', 'react-dom', 'react-router-dom'],
              motion: ['framer-motion'],
              charts: ['recharts'],
              state: ['zustand'],
              icons: ['lucide-react'],
            },
          },
        },
      },
      resolve: {
        alias: {
          '@': path.resolve(__dirname, '.'),
        }
      }
}));
```

---

## Файлы для ориентира

- Точка входа: `index.tsx` (корень проекта)
- Корневой компонент: `App.tsx` (экспорт по умолчанию — AppWrapper или TestApp при DEBUG_MINIMAL_APP)
- HTML: `index.html` в корне, внутри `<div id="root"></div>` и `<script type="module" src="/index.tsx">` (в сборке Vite подменяет на /assets/index-XXX.js)
- Nginx: `deploy/nginx.conf`
- Сборка фронта в Docker: `Dockerfile.frontend`, образ `web` в `docker-compose.yml`
