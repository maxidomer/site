# Telegram-бот для управления проектами сайта

Бот изменяет только `projects.json` в репозитории `maxidomer/site`. Он не получает доступ к остальным файлам сайта. GitHub Pages публикует обновлённый список проектов автоматически.

## 1. Создай бота Telegram

1. Открой [@BotFather](https://t.me/BotFather).
2. Выполни `/newbot`, задай имя и username.
3. Сохрани токен. **Не отправляй его в чат и не добавляй в GitHub.**

## 2. Создай GitHub-токен с минимальными правами

1. GitHub → Settings → Developer settings → Personal access tokens → Fine-grained tokens.
2. Создай токен только для репозитория `maxidomer/site`.
3. Repository permissions → Contents: **Read and write**. Остальные разрешения не нужны.
4. Сохрани токен как секрет Cloudflare, не публикуй его.

## 3. Разверни Cloudflare Worker

1. Открой [Cloudflare Dashboard](https://dash.cloudflare.com/) → Workers & Pages → Create → Worker.
2. Назови Worker, например `malahitt-site-bot`.
3. Открой Edit code, замени шаблон содержимым файла `telegram-worker.js` из этого репозитория и нажми Deploy.
4. Скопируй адрес Worker вида `https://malahitt-site-bot.<account>.workers.dev`.

## 4. Добавь переменные и секреты Worker

В Worker → Settings → Variables and Secrets добавь:

| Имя | Тип | Значение |
|---|---|---|
| `GITHUB_OWNER` | Variable | `maxidomer` |
| `GITHUB_REPO` | Variable | `site` |
| `GITHUB_BRANCH` | Variable | `main` |
| `TG_BOT_TOKEN` | Secret | токен от BotFather |
| `GITHUB_TOKEN` | Secret | fine-grained GitHub token |
| `TG_ADMIN_CHAT_ID` | Secret | твой Telegram chat ID (число) |
| `WEBHOOK_SECRET` | Secret | случайная строка из 32–64 символов: латинские буквы и цифры |

После добавления секретов повторно выполни Deploy.

## 5. Узнай свой Telegram chat ID

1. Напиши созданному боту сообщение `/start`.
2. В браузере открой адрес, подставив токен бота:
   `https://api.telegram.org/bot<ТОКЕН>/getUpdates`
3. Найди `message → chat → id` в своём сообщении. Это личный chat ID. Не публикуй ответ getUpdates: в нём есть личные данные и токен в адресной строке браузера.
4. Запиши ID в секрет `TG_ADMIN_CHAT_ID` в Cloudflare.

Если getUpdates возвращает пустой список, отправь боту ещё одно сообщение и обнови страницу.

## 6. Подключи Telegram webhook

В PowerShell выполни, подставив свои значения. Токен и секрет вводи локально, не присылай их сюда:

```powershell
$BOT_TOKEN = "ТОКЕН_ОТ_BOTFATHER"
$WORKER_URL = "https://ИМЯ.WORKERS.DEV"
$WEBHOOK_SECRET = "ТА_ЖЕ_СТРОКА_ЧТО_В_CLOUDFLARE"

$body = @{
  url = "$WORKER_URL"
  secret_token = $WEBHOOK_SECRET
  allowed_updates = @("message")
} | ConvertTo-Json

Invoke-RestMethod -Method Post -Uri "https://api.telegram.org/bot$BOT_TOKEN/setWebhook" -ContentType "application/json" -Body $body
```

В ответе должно быть `ok = true`. Теперь напиши боту `/help`.

## Команды

### Добавить проект

```
/add Название | Категория | Описание | Тег | URL или none | Иконка
```

Пример:

```
/add Мой редактор | PYTHON / TOOLS | Редактор пиксельной графики. | OPEN SOURCE | https://github.com/maxidomer/windowpixel | code
```

URL должен начинаться с `https://`. Для проекта без ссылки укажи `none`. Иконка — имя значка Material Symbols, например `code`, `construction`, `smart_toy`, `grid_on`.

### Изменить проект

```
/edit id | Название | Категория | Описание | Тег | URL | Иконка
```

Получить ID можно через `/list`. Символ `-` оставляет поле без изменений, `none` в поле URL удаляет ссылку.

### Удалить и переместить

```
/delete id
/move id | номер
```

Удаление выполняется сразу. Перед удалением проверь ID командой `/list`.

Другие команды: `/list`, `/site`, `/help`.

## Безопасность

- Worker принимает webhook только с правильным Telegram secret token.
- Изменять сайт может только chat ID, записанный в `TG_ADMIN_CHAT_ID`.
- GitHub token ограничен одним репозиторием и правом Contents read/write.
- Не вставляй токены в исходный код, сообщения бота, GitHub или этот чат.
- Если токен бота или GitHub-токен случайно раскрыт, отзови его и создай новый.
