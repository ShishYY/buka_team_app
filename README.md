# BUKOVEL: NO BRAKES

Telegram Mini App для компании друзей в Буковеле: соревновательный квест с безумными, смешными и алкогольными (по желанию) испытаниями, очками и общим рейтингом в реальном времени.

## Архитектура

Статический сайт без сборки: HTML5, CSS3, Vanilla JS (ES Modules). Telegram WebApp SDK и Supabase JS SDK v2 подключаются через CDN. Данные хранятся в Supabase PostgreSQL, обновления приходят через Supabase Realtime. Хостинг — GitHub Pages. Собственного backend, бота-процесса, Edge Functions и Supabase Auth нет.

Два режима, переключаются `DEV_MODE` в `js/config.js`:

- `DEV_MODE: true` — демо. Данные в `localStorage`, Supabase не используется, внутри Telegram тоже.
- `DEV_MODE: false` — продакшен. Нужны Telegram и настроенный Supabase.

## Структура

```text
index.html            каркас страницы
css/style.css         стили (mobile-first, от 320px)
js/config.js          конфигурация
js/app.js             состояние, навигация, шапка, запуск
js/telegram.js        Telegram SDK, haptic
js/supabase.js        реальный бэкенд (Supabase + Realtime)
js/demo.js            демо-бэкенд на localStorage (тот же интерфейс)
js/quests.js          каталог испытаний
js/quest-list.js      экран заданий
js/roulette.js        рулетка
js/leaderboard.js     рейтинг и история начислений
js/admin.js           админка
js/ui.js              DOM-хелперы, тосты, диалоги
sql/init.sql          таблицы, view, RLS, grants, Realtime
sql/migration_days.sql дни игры, подтверждения, штрафы (выполнять после init.sql)
```

## Локальный запуск

```bash
python3 -m http.server 8080
```

Откройте `http://localhost:8080`. По умолчанию `DEV_MODE: true`.

В демо-режиме вверху есть переключатель игроков. «Андрей (админ)» видит вкладку «Админка», остальные нет. Кнопка «Сброс» возвращает исходные данные. Демо-данные в Supabase никогда не пишутся.

## Настройка Supabase

1. Создайте проект на [supabase.com](https://supabase.com).
2. Откройте **SQL Editor**, вставьте весь `sql/init.sql` и выполните. Скрипт можно запускать повторно.
   Затем так же выполните `sql/migration_days.sql` (дни, подтверждения двумя игроками, штрафы).
3. В **Project Settings → API** скопируйте Project URL и **publishable key** (или legacy `anon` key).
4. Впишите их в `js/config.js`:

```javascript
SUPABASE_URL: 'https://xxxx.supabase.co',
SUPABASE_KEY: 'sb_publishable_...',
ADMIN_IDS: [123456789],
DEV_MODE: false
```

Нельзя использовать `service_role` key и токен бота: файл публичный.

## Telegram ID администратора

Напишите боту `@userinfobot` (или аналогичному): он ответит вашим числовым ID. Добавьте его в `ADMIN_IDS`. Игрок появится в базе после первого запуска приложения.

## Испытания

Правьте только `js/quests.js`. Поля:

```javascript
{ id: 'unique_id', title: 'Название', description: '...', points: 30,
  category: 'snow', // snow | alcohol | social | crazy | team
  emoji: '🏔️', alt: 'Безалкогольная версия (необязательно)' }
```

`id` не меняйте после старта игры, иначе выполненные задания «отвяжутся» от каталога. Очки берутся из каталога при выполнении.

## Деплой на GitHub Pages

1. Создайте репозиторий и загрузите содержимое папки.
2. **Settings → Pages**: Source — ветка `main`, папка `/ (root)`.
3. Получите URL вида `https://<user>.github.io/<repo>/`. Все пути в проекте относительные.

## Telegram Mini App через BotFather

1. `/newbot` — создайте бота.
2. `/newapp` — выберите бота и укажите HTTPS URL с GitHub Pages (или `/mybots → Bot Settings → Menu Button`).
3. Проверьте запуск из Telegram: кнопка меню или ссылка на Mini App.

## Известные ограничения безопасности

Приложение сделано для небольшой компании друзей, это сознательный компромисс ради отсутствия backend:

- Любой, кто получил публичные параметры Supabase (URL и ключ видны в коде), технически может подделать игрока, выполнить задание или создать административную операцию.
- Используется `initDataUnsafe`: подпись Telegram `initData` не проверяется.
- Роль администратора проверяется только на фронтенде.
- RLS открывает роли `anon` только нужные операции: SELECT/INSERT/UPDATE для `players`, SELECT/INSERT для `completed_quests` и `score_adjustments`, SELECT для `leaderboard`. DELETE не выдан.
- Чувствительные данные не хранятся.

Игра строится на доверии. Очки за алкогольные задания не зависят от количества выпитого, у каждого есть безалкогольная версия.

## Troubleshooting

- **«Открой через Telegram»** — `DEV_MODE: false`, а страница открыта в обычном браузере. Откройте через бота или включите демо.
- **«Не настроен Supabase»** — пустые `SUPABASE_URL` / `SUPABASE_KEY`.
- **«Не удалось зарегистрироваться» / ошибка подключения** — не выполнен `sql/init.sql`, неверный ключ или нет интернета. Проверьте консоль и политики RLS.
- **Рейтинг не обновляется мгновенно** — Realtime не включён для таблиц. Скрипт делает это сам; проверьте **Database → Replication**. Данные всё равно обновляются раз в `LEADERBOARD_REFRESH_MS`.
- **Нет вкладки «Админка»** — ваш Telegram ID не в `ADMIN_IDS` (число, не строка с `@`).
- **Правки не видны в Telegram** — кэш GitHub Pages/клиента, подождите минуту и перезапустите Mini App.
