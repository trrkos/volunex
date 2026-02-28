# Карта страниц Volunex

**Всего уникальных страниц: 42** | Разбивка по ролям ниже

---

## По ролям

### Гость (неавторизованный) — 10 страниц
| Путь | Страница |
|------|----------|
| `/` | Главная |
| `/opportunities` | Каталог инициатив |
| `/opportunities/:id` | Карточка инициативы |
| `/map` | Карта |
| `/profile/:id` | Публичный профиль |
| `/login` | Вход |
| `/signup` | Регистрация |
| `/forgot-password` | Восстановление пароля |
| `/reset-password` | Сброс пароля |
| `/join/:token` | Присоединиться к организации |

### Волонтёр — 6 страниц
| Путь | Страница |
|------|----------|
| `/app` | Дашборд волонтёра |
| `/app/completed` | Завершённые миссии |
| `/app/leaderboard` | Рейтинг |
| `/opportunities/:id/apply` | Отклик на инициативу |
| `/my-applications` | Мои заявки |
| `/hours` | Часы и сертификаты |

### Организатор — 11 страниц
| Путь | Страница |
|------|----------|
| `/org` | Дашборд организатора |
| `/org/flow` | Заявки |
| `/org/opportunities/:id/applicants` | Кандидаты |
| `/org/opportunities/:id/edit` | Редактировать инициативу |
| `/org/team` | Команда |
| `/org/inbox` | Входящие |
| `/org/verification` | Верификация организации |
| `/create-event` | Создать инициативу |
| `/my-initiatives` | Мои инициативы |

### Модератор — 3 страницы
| Путь | Страница |
|------|----------|
| `/moderation` | Очередь жалоб |
| `/moderation/stats` | Статистика модерации |
| `/moderation/my-actions` | Мои действия |

### Админ — 9 страниц
| Путь | Страница |
|------|----------|
| `/admin` | Обзор админки |
| `/admin/users` | Пользователи |
| `/admin/moderation` | Модерация (в админке) |
| `/admin/moderation-settings` | Настройки модерации |
| `/admin/org-verification` | Верификация организаций |
| `/admin/settings` | Настройки платформы |
| `/admin/audit` | Аудит |
| `/admin/analytics` | Аналитика |
| `/org/verification` | Верификация организации (также) |

### Общие (несколько ролей)
| Путь | Страница | Роли |
|------|----------|------|
| `/onboarding` | Онбординг | Волонтёр, Организатор |
| `/my-reports` | Мои жалобы | Волонтёр, Организатор |
| `/messages` | Сообщения | Волонтёр, Организатор |
| `/recommendations` | Рекомендации | Волонтёр, Организатор, Модератор, Админ |
| `/settings` | Настройки | Волонтёр, Организатор, Модератор, Админ |
| `/me` | Мой профиль | Волонтёр, Организатор, Модератор, Админ |
| `/my-projects` | Мои проекты (редирект) | Волонтёр, Организатор |

---

## Mermaid-диаграмма (вставьте на [mermaid.live](https://mermaid.live) или в Notion/GitHub)

```mermaid
flowchart TB
  subgraph Guest["Гость — 10 страниц"]
    Home["/ — Главная"]
    Opp["/opportunities — Каталог"]
    OppDetail["/opportunities/:id — Карточка"]
    Map["/map — Карта"]
    Profile["/profile/:id — Профиль"]
    Login["/login — Вход"]
    Signup["/signup — Регистрация"]
    Forgot["/forgot-password"]
    Reset["/reset-password"]
    Join["/join/:token"]
  end
  subgraph Volunteer["Волонтёр — 6 страниц"]
    App["/app — Дашборд"]
    Completed["/app/completed"]
    Leaderboard["/app/leaderboard"]
    Apply["/opportunities/:id/apply"]
    MyApps["/my-applications"]
    Hours["/hours"]
  end
  subgraph Organizer["Организатор — 11 страниц"]
    Org["/org — Дашборд"]
    Flow["/org/flow"]
    Applicants["/org/.../applicants"]
    Edit["/org/.../edit"]
    Team["/org/team"]
    Inbox["/org/inbox"]
    Verification["/org/verification"]
    Create["/create-event"]
    MyInit["/my-initiatives"]
  end
  subgraph Moderator["Модератор — 3 страницы"]
    Mod["/moderation"]
    ModStats["/moderation/stats"]
    ModActions["/moderation/my-actions"]
  end
  subgraph Admin["Админ — 9 страниц"]
    AdminHome["/admin"]
    AdminUsers["/admin/users"]
    AdminMod["/admin/moderation"]
    AdminModSettings["/admin/moderation-settings"]
    AdminVerif["/admin/org-verification"]
    AdminSettings["/admin/settings"]
    AdminAudit["/admin/audit"]
    AdminAnalytics["/admin/analytics"]
  end
  subgraph Shared["Общие"]
    Messages["/messages"]
    Settings["/settings"]
    Me["/me"]
    Recommendations["/recommendations"]
    MyReports["/my-reports"]
    Onboarding["/onboarding"]
    MyProjects["/my-projects"]
  end
  Home --> Opp
  Home --> Map
  Home --> Login
  Opp --> OppDetail
  OppDetail --> Apply
  Login --> App
  Login --> Org
  Login --> Mod
  Login --> AdminHome
  App --> Completed
  App --> Leaderboard
  Org --> Flow
  Org --> Create
  Flow --> Applicants
  Applicants --> Edit
  Mod --> ModStats
  AdminHome --> AdminUsers
  AdminHome --> AdminMod
```
