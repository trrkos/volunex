# Whitelist для входа и регистрации

**По умолчанию** (если в `.env` ничего не задано) **вход и регистрация отключены для всех** — whitelist считается включённым с пустым списком.

- Чтобы **разрешить вход только перечисленным** email: задай `WHITELIST_EMAILS=email1@...,email2@...` (переменную `WHITELIST_ENABLED` можно не ставить — она по умолчанию включена).
- Чтобы **открыть вход для всех**: задай `WHITELIST_ENABLED=false`.

Формат в `.env`:
```env
WHITELIST_ENABLED=true
WHITELIST_EMAILS=email1@example.com,email2@example.com,email3@example.com
```

Список через запятую, пробелы вокруг email не важны, регистр не важен.

---

## Список по ролям (для справки)

Добавляй сюда email по ролям. В `.env` всё равно один список `WHITELIST_EMAILS` — перечисляй через запятую все разрешённые email (из всех ролей).

| Роль        | Email (пример)        | Примечание     |
|------------|------------------------|----------------|
| Волонтёр   |                        |                |
| Организатор|                        |                |
| Модератор  |                        |                |
| Админ      |                        |                |

Пример заполнения:
| Роль        | Email (пример)        |
|------------|------------------------|
| Волонтёр   | volunteer@example.com |
| Организатор| org@greenearth.org    |
| Модератор  | moderator@volunex.dev |
| Админ      | admin@volunex.dev     |

В `.env`:  
`WHITELIST_EMAILS=volunteer@example.com,org@greenearth.org,moderator@volunex.dev,admin@volunex.dev`
