# Установка окружения на Windows

**Быстрый вариант:** из корня проекта выполните `scripts\install-dev-tools.ps1` (winget: Node, Python 3.11, k6 + `SSL_CERT_FILE` через certifi). Скрипт пишет лог на **`D:\Dev\Dobro-setup`** (если диска D: нет — на `C:\Dev\Dobro-setup`). Подробности — в [DEV-ENV-CHECKLIST.md](./DEV-ENV-CHECKLIST.md).

Ниже — ручная установка при необходимости.

## Где что лежит

| Что | Где обычно | Примечание |
|-----|------------|------------|
| Лог скрипта установки | `D:\Dev\Dobro-setup` | Создаётся автоматически; **D:** не забивает системный диск |
| Клон репозитория | Любой диск, напр. `D:\projects\dobro` | Удобно держать рядом с большими `node_modules` |
| venv ML / experiments | В каталоге `ml-service\venv` или `D:\venvs\dobro-ml` | По желанию |
| Node / Python / k6 (winget) | `Program Files` (часто **C:**) | Так устанавливает Windows — это нормально |
| PostgreSQL | `Program Files` или Docker | См. [DEPLOYMENT.md](./DEPLOYMENT.md) |

Пример venv на **D:** (если хотите вынести с диска с проектом):

```powershell
cd D:\path\to\dobro\ml-service
py -3.11 -m venv D:\venvs\dobro-ml
D:\venvs\dobro-ml\Scripts\Activate.ps1
pip install -r requirements.txt
```

## Node / зависимости проекта

```powershell
cd D:\path\to\dobro
npm install
cd backend
npm install
npx prisma generate
```

## SSL и Hugging Face (BERT / sentiment)

Если при загрузке моделей ошибка про **CA bundle** и путь указывает на **PostgreSQL** `ssl\certs\...`:

```powershell
Remove-Item Env:SSL_CERT_FILE -ErrorAction SilentlyContinue
Remove-Item Env:REQUESTS_CA_BUNDLE -ErrorAction SilentlyContinue
```

Либо задайте корректный CA (через `certifi` в Python):

```powershell
$env:SSL_CERT_FILE = (py -c "import certifi; print(certifi.where())")
```

Подробнее — `docs/DEV-ENV-CHECKLIST.md`.
