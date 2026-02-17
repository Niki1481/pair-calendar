# Календарь для двоих (Никита + Агния) — PWA + Realtime Sync (Self-hosted)

## Что это
PWA-приложение (iOS/Android) + сервер (Node.js) с приватной синхронизацией пары.
Без VPN, без платных сервисов, без аккаунтов email/паролей.

## Быстрый старт на VPS (Ubuntu 22.04/24.04)
1) Подключитесь по SSH к серверу
2) Выполните одну команду:

curl -fsSL https://raw.githubusercontent.com/YOUR_GITHUB_USER/pair-calendar/main/install.sh | bash

После установки скрипт выведет:
- URL приложения (PWA)
- Invite code и Invite link для второго человека

## Если домена нет
Работает по IP через HTTP.
Чтобы позже добавить домен + HTTPS — ровно 2 шага:
1) Привязать A-запись домена к IP сервера
2) Выполнить: `sudo bash update.sh --domain yourdomain.ru`

## Обновление
`sudo bash update.sh`

## Бэкап
`sudo bash backup.sh`

## Где данные
Все данные в папке `./data/` на сервере:
- SQLite: `data/db/app.db`
- фото: `data/uploads/`

## Проверка пустоты
При первом запуске:
- заметок НЕТ
- формы пустые
- никакие примеры не создаются автоматически
