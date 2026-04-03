# Картинки и медиа: куда класть и как подставлять

## Кратко: что сгенерировать и куда вставить

| Куда положить | Что | Формат | Размер (ориент.) | Где используется |
|---------------|-----|--------|-------------------|------------------|
| `public/images/hero.jpg` | Фон главного экрана (волонтёры/добро) | JPG/WebP | 1920×1080 | Лендинг, герой-блок |
| `public/images/auth-bg.jpg` | Фон экранов входа/регистрации | JPG/WebP | 1200×800 | Auth.tsx (image=) |
| `public/logo.png` | Логотип сайта | PNG (прозрачность) | 200×60 | Navbar, footer |
| `public/avatars/default.png` | Аватар по умолчанию | PNG | 256×256 | Если нет avatar у user |
| `public/placeholder.svg` | Уже есть | SVG | — | Заглушка картинок, CreateEvent |

**Итого для старта:** 4 файла (hero, auth-bg, logo, avatars/default). Остальное — по желанию (обложки возможностей и аватарки юзеров можно грузить через S3 или подставлять URL из БД).

В коде потом: `/images/hero.jpg`, `/images/auth-bg.jpg`, `/logo.png`, `/avatars/default.png`. После добавления файлов: в **Landing.tsx** (герой) заменить `src="/placeholder.svg"` на `src="/images/hero.jpg"`; в **Auth.tsx** (AuthLayout) проп `image` — на `"/images/auth-bg.jpg"`; лого — в **Layouts.tsx** (Navbar) по необходимости.

---

## Сколько штук и промпты (для Higgfields / Hugging Face)

| Файл | Кол-во | Размер | Промпт (English) |
|------|--------|--------|-------------------|
| **hero.jpg** | **1** | 1920×1080 | `Wide landscape photo, diverse volunteers planting trees and cleaning a park together, golden hour sunlight, warm and hopeful mood, community, nature, no text, photorealistic, 16:9.` |
| **auth-bg.jpg** | **1** | 1200×800 | `Soft blurred background, warm neutral tones, abstract bokeh or gentle gradient, calm and minimal, suitable for login page overlay, no people, no text, 3:2.` |
| **logo.png** | **1** | 200×60 (или 512×512 для иконки) | Лого лучше сделать в Figma/Canva или: `Minimal flat logo mark, abstract hand and heart or plant symbol, warm amber or green, transparent background, simple vector style, no text.` Для текстового лого «Добро» — в редакторе. |
| **avatars/default.png** | **1** | 256×256 | `Neutral default avatar, soft silhouette of a person, gender-neutral, simple, warm gray or beige, round crop, no face details, placeholder style, square.` |

**Итого:** по **1 штуке** каждого (hero 1, auth-bg 1, logo 1, default avatar 1). Если хочешь варианты на выбор — сгенерируй по 2–3 на тип и выбери лучший.

**Альтернативные промпты (короткие):**
- Hero: `Volunteers helping community, outdoor, sunny, documentary style, wide angle.`
- Auth-bg: `Calm soft background, cream and beige, minimal, for website.`
- Default avatar: `Simple anonymous user icon, round, neutral, soft shadow.`

---

## Где хранить файлы

**Статика фронта (логотипы, фоны страниц, плейсхолдеры):**

- Папка **`public/`** в корне проекта. Всё, что лежит в `public/`, отдаётся по корню сайта.
- Примеры:
  - `public/logo.png` → в коде используйте путь **`/logo.png`**
  - `public/images/hero-bg.jpg` → **`/images/hero-bg.jpg`**
  - Сейчас там уже есть `placeholder.svg` — он используется на экранах входа/регистрации и как заглушка картинок.

**Аватарки пользователей и картинки вакансий в БД:**

- В базе хранятся **URL-строки**, а не файлы:
  - **User.avatar** — URL аватарки (или `null`).
  - **Opportunity.imageUrl** — URL обложки вакансии.
- Откуда брать URL:
  1. **Свои файлы:** положить в `public/`, например `public/avatars/user1.jpg`, и в БД указать `/avatars/user1.jpg`. Либо настроить S3 и загружать через приложение — тогда в БД попадёт полный URL от S3.
  2. **Внешние картинки:** подставить любой рабочий URL (например с picsum.photos или ui-avatars.com для аватарок).
  3. **Без картинки:** оставить поле пустым/null — в интерфейсе подставляется заглушка (`/placeholder.svg` или ui-avatars.com по имени).

## Рекомендуемая структура в `public/`

```
public/
  placeholder.svg     # уже есть
  logo.png            # логотип сайта
  images/
    hero.jpg          # фон главной/лендинга
    auth-bg.jpg       # фон экранов входа/регистрации
  avatars/            # локальные аватарки (если не используете S3)
    default.png
```

В коде и в сиде тогда можно использовать пути вида `/images/hero.jpg`, `/avatars/default.png`.

## Загрузка через приложение (S3)

Если настроен S3 (переменные `S3_BUCKET`, `S3_REGION` и т.д. в `backend/.env`):

- Пользователь загружает фото в профиле или при создании вакансии.
- Бэкенд отдаёт presigned URL, файл уходит в S3, после подтверждения в БД сохраняется итоговый URL картинки.
- Без S3 загрузка недоступна (в ответе API будет `s3Configured: false`), можно только вручную прописать URL в БД или положить файлы в `public/` и указать пути.

## Итог

- **Фоны, логотипы, статика** → класть в **`public/`**, в коде использовать пути от корня: `/images/...`, `/placeholder.svg`.
- **Аватарки и обложки вакансий** → в БД хранятся **URL**. Либо файлы в `public/...` и URL вида `/avatars/...`, либо URL от S3/внешних сервисов.
