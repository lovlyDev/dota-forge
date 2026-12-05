# Dota Forge

Браузерная примерочная Dota 2. Примеряйте экипировку, стили и комплекты, сохраняйте сборки и делитесь ссылками.

[dota.lovlydev.ru](https://dota.lovlydev.ru/)

```powershell
npm ci
npm run dev
```

Редактор использует WebGL 2 и получает каталог, модели, анимации и эффекты с CDN dota-loadout. Клиент Steam для запуска не требуется. Чтобы использовать собственное зеркало с той же структурой файлов, задайте `VITE_LOADOUT_ASSETS` при сборке.

Движок находится в `vendor/dota-loadout`, под лицензией MIT. Игровые ресурсы принадлежат Valve и соответствующим правообладателям. Лицензионные уведомления включены в `public/THIRD-PARTY-NOTICES.txt`.

Для проверки выполните `npm run typecheck` и `npm run check:ui`. По умолчанию браузерная проверка не пишет изображения. Для записи укажите внешний каталог в `FORGE_SCREENSHOT_DIR`. Для проверки в Firefox дополнительно задайте `FORGE_FIREFOX` с путём к браузеру Playwright.

GitHub Actions проверяет сборку в pull request. Обновления ветки `main` автоматически публикуются на GitHub Pages.
