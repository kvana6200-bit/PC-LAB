# FABLE STRIKE 2 — аккаунты и онлайн-комнаты

## Уже есть
- Регистрация, вход, выход и восстановление сессии через Cloudflare D1.
- Создание комнаты 1v1 или 4v4 и вход по 6-значному коду.
- Durable Object хранит состав комнаты и рассылает WebSocket-события присутствия.
- Одноразовый билет для WebSocket вместо передачи пароля или постоянного токена в URL.
- Профили друзей с датой регистрации, присутствием и статистикой.
- Приглашения на дуэль 1v1, принятие/отклонение/отмена, история и результат матча.

## Настройка онлайн-сервера
Для комнат Worker должен иметь D1 binding `DB` и Durable Object binding `ROOMS`.

1. Открой D1 → `fable-strike-accounts` → Settings и скопируй **Database ID**.
2. В `cloudflare/wrangler.jsonc` замени `PASTE_YOUR_D1_DATABASE_ID_HERE` на этот ID.
3. Установи Node.js, затем в папке проекта выполни:
   `npx wrangler login`
   `npx wrangler deploy --config cloudflare/wrangler.jsonc`
4. При первом deploy Wrangler создаст SQLite-backed Durable Object class `MatchRoom` и binding `ROOMS`. Существующую D1-базу он подключит как `DB`.
5. Проверь `https://fable-strike-api.kvana6200.workers.dev/api/health`.

Если Worker уже настроен через Dashboard, не удаляй его и не создавай новую D1-базу. Конфигурация выше предназначена для обновления того же Worker с существующим Database ID.

## Обновление базы после добавления дуэлей
Из корневой папки репозитория сначала примени миграции к существующей удалённой D1-базе, затем разверни Worker:

`npx wrangler d1 migrations apply fable-strike-accounts --remote --config cloudflare/wrangler.jsonc`

`npx wrangler deploy --config cloudflare/wrangler.jsonc`

Миграция `0003_duels.sql` создаёт таблицу приглашений и полей истории. Не запускай её вручную повторно после успешного применения через migrations.

## Проверка
- Открой игру на GitHub Pages и войди в аккаунт.
- Нажми **СЕТЕВАЯ ИГРА**, создай комнату.
- На втором устройстве/в другом браузере войди в другой аккаунт и введи код комнаты.

На этом этапе проверяется вход в комнату и WebSocket-соединение. Передача игровых координат, стрельбы и запуск полноценного матча — следующий этап. Это пока не полноценный онлайн-матч.
