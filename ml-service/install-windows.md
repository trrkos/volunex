# Установка зависимостей ML-сервиса на Windows

## Проблема: TLS-ошибка pip

При установке пакетов появляется:

```
Could not find a suitable TLS CA certificate bundle,
invalid path: C:\Program Files\PostgreSQL\16\ssl\certs\ca-bundle.crt
```

Установка PostgreSQL 16 может подменить системные SSL-сертификаты для Python, из‑за чего pip не доверяет PyPI.

---

## Обходной вариант: trusted-host

Установите зависимости, явно указав доверенные хосты:

```powershell
cd ml-service
pip install -r requirements.txt --trusted-host pypi.org --trusted-host files.pythonhosted.org
```

Запуск тестов:

```powershell
python -m pytest tests/ -v
```

Или одной строкой (если pytest уже установлен):

```powershell
python -m pytest tests/ -v
```

---

## Альтернатива: починить сертификаты

1. Установить пакет с корневыми сертификатами:

   ```powershell
   pip install certifi --trusted-host pypi.org --trusted-host files.pythonhosted.org
   ```

2. Настроить pip на использование certifi:

   ```powershell
   python -m pip config set global.cert (python -c "import certifi; print(certifi.where())")
   ```

3. Дальше обычная установка:

   ```powershell
   pip install -r requirements.txt
   pip install pytest
   python -m pytest tests/ -v
   ```

---

## Запуск тестов через Docker (без локального pip)

Если локальный pip не нужен, тесты можно запускать в контейнере:

```powershell
cd ml-service
docker run --rm -v "${PWD}:/app" -w /app python:3.11-slim sh -c "pip install -q -r requirements-test.txt && python -m pytest tests/ -v"
```

Файл `requirements-test.txt` содержит только зависимости для тестов (без torch/transformers), сборка быстрая.
