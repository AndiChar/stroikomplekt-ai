# DEV_GUIDE — Стройкомплект ИИ

Единый документ для продолжения работы в этой или новой беседе с ИИ.
Прикрепляй этот файл и дамп кода (`project_dump.txt` или `project_dump_code.txt`). Читать сверху вниз.

---

## 1. Быстрый старт

Запуск / перезапуск:
```bash
cd ~/stroikomplekt-ai
# если сервер запущен — Ctrl + C
rm -rf .next && npm run dev
```

Открыть: `http://localhost:3000`  
Жёсткое обновление: `Cmd + Shift + R` (Mac) / `Ctrl + F5` (Windows).

Первый запуск на новом компьютере:
```bash
git clone https://github.com/AndiChar/stroikomplekt-ai.git
cd stroikomplekt-ai
npm install
npm run dev
```

Windows вместо `rm -rf .next`:
- PowerShell: `Remove-Item -Recurse -Force .next`
- cmd: `rmdir /s /q .next`

---

## 2. Ollama

```bash
ollama list
ollama serve
curl http://localhost:11434/api/tags
```

Модели проекта:
- `qwen3:14b` — основная, режим размышлений (`think: true`), контекст 40960.
- `qwen2.5-coder:14b` — для кода и технических задач.
- `minicpm-v:latest` — vision (экспериментально, OCR отложен).
- `qwen2.5vl:7b` — в Ollama 0.40.21 падает с `unknown model architecture: qwen25vl`, не использовать.

Параметры запросов:
- `options.num_ctx = 40960`
- `options.temperature = 0.3` (для документов допускается 0)
- таймаут до 10 минут
- стриминг событий: `thinking`, `content`, `done`

---

## 3. Git и работа с двух компьютеров

Remote: `https://github.com/AndiChar/stroikomplekt-ai.git`, ветка `main`.

Ежедневный цикл:
```bash
git pull
# правки
git add .
git commit -m "feat: описание на русском"
git push
```

Проверки:
```bash
git remote -v
git status
git log --oneline -5
```

Ожидаемый remote:
```text
origin  https://github.com/AndiChar/stroikomplekt-ai.git (fetch)
origin  https://github.com/AndiChar/stroikomplekt-ai.git (push)
```

Если remote неправильный:
```bash
git remote set-url origin https://github.com/AndiChar/stroikomplekt-ai.git
```

---

## 4. Шпаргалка частых команд

Запуск / перезапуск:
```bash
rm -rf .next && npm run dev
```

Остановить сервер:
```text
Ctrl + C
```

Проверить модели:
```bash
ollama list
```

Проверить Ollama:
```bash
curl http://localhost:11434/api/tags
```

Проверить remote:
```bash
git remote -v
```

Коммит и пуш:
```bash
git add .
git commit -m "feat: что сделал"
git push
```

Конец чек-листа:
```bash
tail -20 CHECKLIST.md
```

Проверить документацию:
```bash
ls docs
wc -l docs/DEV_GUIDE.md
```

Поиск по коду:
```bash
grep -rn "строка" src/app/page.tsx
```

---

## 5. Как собрать дамп кода для ИИ

Полный дамп (UTF-8, без бинарников):
```bash
node - << 'EOF'
const fs=require("fs"),path=require("path");
function walk(d,o=[]){for(const e of fs.readdirSync(d,{withFileTypes:true})){const f=path.join(d,e.name);e.isDirectory()?walk(f,o):o.push(f);}return o;}
const skip=new Set([".ico",".png",".jpg",".jpeg",".webp",".woff",".woff2",".ttf"]);
const files=["package.json","tsconfig.json","next.config.ts","CHECKLIST.md","README.md","docs/TZ_STROIKOMPLEKT_AI.md","docs/DEV_GUIDE.md",...walk("src").sort()].filter(f=>fs.existsSync(f)&&!skip.has(path.extname(f).toLowerCase()));
fs.writeFileSync("project_dump.txt",["=== PROJECT TREE ===",...files,"",...files.flatMap(f=>[`===== FILE: ${f} =====`,fs.readFileSync(f,"utf8"),""])].join("\n"),"utf8");
console.log("✅ project_dump.txt:",files.length);
EOF
```

Компактный дамп только кода (без CSS и документации):
```bash
node - << 'EOF'
const fs=require("fs"),path=require("path");
function walk(d,o=[]){for(const e of fs.readdirSync(d,{withFileTypes:true})){const f=path.join(d,e.name);e.isDirectory()?walk(f,o):o.push(f);}return o;}
const skip=new Set([".ico",".png",".jpg",".jpeg",".webp",".css",".md",".woff",".woff2",".ttf"]);
const files=["package.json","tsconfig.json","next.config.ts",...walk("src").sort()].filter(f=>fs.existsSync(f)&&!skip.has(path.extname(f).toLowerCase()));
fs.writeFileSync("project_dump_code.txt",["=== CODE DUMP ===",...files,"",...files.flatMap(f=>[`===== FILE: ${f} =====`,fs.readFileSync(f,"utf8"),""])].join("\n"),"utf8");
console.log("✅ project_dump_code.txt:",files.length);
EOF
```

Для больших дампов отключать «🧠 Размышления», иначе контекст уходит на thinking.

---

## 6. Старт новой беседы с ИИ

1. Прикрепить `project_dump.txt` или `project_dump_code.txt`.
2. Прикрепить `docs/DEV_GUIDE.md`.
3. Прикрепить при необходимости `CHECKLIST.md`.
4. Написать:

```text
Прочитай DEV_GUIDE и дамп проекта. Работаем в паре.
Правила: маленькие шаги, без больших рефакторингов, кроссплатформенно, цифры считает код.
Продолжаем с пункта: <укажи пункт>.
```

---

## 7. Типичные ошибки и решения

- `dquote>` / `heredoc>` в терминале — незакрытая кавычка/heredoc. Нажать `Ctrl + C` несколько раз до `%`.
- `Can't resolve './...'` — файл не в той папке (`src/app/...`, `src/components/...`). Не должно быть `src/app/src/...`.
- `Route segment config "dynamic"/"runtime" is not compatible with nextConfig.cacheComponents` — в Next.js 16 с `cacheComponents: true` удалить `export const dynamic` и `export const runtime`.
- `@import rules must precede all rules` — `@import` должен быть в начале CSS или импортироваться в `layout.tsx`.
- `Connection refused` — Ollama не запущена (`ollama serve` или приложение).
- Ответ оборвался — лимит контекста или таймаут. Есть кнопка «▶ Продолжить», бейдж токенов.
- `Repository not found` — проверить `git remote -v`.
- `QuotaExceededError` — переполнен `localStorage`; в бэклоге переход на IndexedDB.

Диагностика:
```bash
git status
git remote -v
ollama list
curl http://localhost:11434/api/tags
tail -20 CHECKLIST.md
ls docs
```

---

## 8. Правила работы с Андреем (обязательно для ИИ)

1. Андрей — новичок. Объяснять пошагово, указывать точные файлы и куда вставлять.
2. Один шаг — одна проверка — один коммит. Не сваливать всё сразу.
3. Перед вставкой команд остановить `npm run dev` (`Ctrl + C`), дождаться приглашения `%`.
4. Большие файлы создавать и редактировать в VS Code, а не через длинные `cat << EOF` в терминале.
5. После правок: `Cmd + S` → `rm -rf .next && npm run dev` → `Cmd + Shift + R`.
6. Не удалять рабочее без подтверждения. Сомнение → коммит или бэкап.
7. Никаких нативных движков конкретной ОС (Apple Vision/Swift). Только кроссплатформенно: macOS / Windows / Linux / AMD.
8. Цифры, суммы и итоги считает код, а не ИИ. ИИ — только тексты и формулировки по шаблонам.
9. Запрет выдумывать данные. Если OCR или документ не распознан — писать `[неразборчиво]`, не придумывать ФИО, адреса, номера и даты.
10. Локальный ИИ: Ollama на `localhost:11434`, без облачных ключей.
11. Коммиты на русском: `feat:`, `fix:`, `docs:`, `chore:`.
12. При ошибке сначала диагностика (`grep`, `ollama list`, `git remote -v`, скриншот), затем точечное исправление.
13. Не делать большой рефакторинг без причины. Сначала рабочий функционал, потом чистота.
14. Если пользователь говорит «не понял» — не повторять простыню, а дать один следующий шаг и проверку.
15. Все договорённости и бэклог хранить в `docs/DEV_GUIDE.md` и `CHECKLIST.md`, чтобы не терять контекст между беседами.

---

## 9. Структура проекта

- `src/app/page.tsx` — основной UI и логика чата.
- `src/app/api/ollama/chat/route.ts` — стриминг Ollama, `think`, `num_ctx`, `done_reason`, токены.
- `src/app/api/ollama/models/route.ts` — список моделей.
- `src/app/api/documents/parse/route.ts` — парсинг XLSX/CSV/PDF/DOCX/TXT, определение формата.
- `src/app/api/documents/generate/route.ts` — генерация DOCX (АТГ, письмо, смета, ZIP).
- `src/app/api/objects/route.ts` — реестр объектов.
- `src/components/AutoSizeTextarea.tsx` — авто-растущее поле ввода.
- `src/components/DocumentPackageModal.tsx` — модалка пакета документов.
- `src/data/objects.json` — демо-реестр объектов.
- `src/app/stroikomplekt.css` — основные стили.
- `src/app/globals.css` — глобальные стили и импорт highlight.js.
- `CHECKLIST.md`, `docs/TZ_STROIKOMPLEKT_AI.md`, `docs/DEV_GUIDE.md` — документация.

---

## 10. Договорённости по продукту

- Интерфейс трёхколоночный: чаты / чат / агенты, без задачника.
- Левая панель: история чатов, поиск, «Работа с документами» прижата к низу, сворачивание панели стрелкой.
- Правая панель: плашка «Агенты отдела» внизу, раскрывается вверх.
- Тёмная и светлая тема, выбор сохраняется.
- Документы: АТГ, письмо о готовности СМР, смета по материалам; суммы считает код; экспорт `.docx` и `.zip`.
- Реестр объектов пока в `src/data/objects.json`; позже — редактирование через UI.
- Кадровый сценарий (приём на работу по паспорту/СНИЛС/ВУ) — в планах.
- Корпоративная база знаний (почта, мессенджеры, статусы объектов) — в планах.
- OCR сканов отложен, вернуться позже кроссплатформенно.
- Большие данные (тысячи строк, сотни страниц ИД) — отдельный блок в `CHECKLIST.md`.

---

## 11. Бэклог (полный — в CHECKLIST.md)

- IndexedDB (`idb`/Dexie) для чатов, документов, таблиц и чанков.
- Web Worker для парсинга больших XLSX/PDF/DOCX.
- Агрегация таблиц кодом; в LLM отправлять сводку, а не все строки.
- Пагинация/виртуализация таблицы в `DocumentPackageModal`.
- RAG для исполнительной документации (`nomic-embed-text` + IndexedDB).
- Кэш эмбеддингов и map-reduce суммаризация больших документов.
- Честные предупреждения в UI о размере, числе строк и переданных фрагментах.
- Кнопка «+ Добавить объект» в реестре.
- Мультиагентный оркестратор (Агент-Сметчик → Агент-Документатор).
- Конфиг документов `src/config/documentDefaults.ts`.
- Чистка CSS от дублирующих `!important`.

---

## 12. Что требуется от пользователя для развития

- Пример ведомости материалов (Excel/CSV) и точные названия колонок.
- Образцы/шаблоны АТГ, письма о готовности и сметы.
- Внутренние HR-шаблоны: трудовой договор, должностная инструкция, приказ.
- Уточнить, нужен ли НДС в смете и как округлять суммы.
- Данные для базы знаний: откуда брать почту и переписку (экспорт, API).

---

## 13. Чек-лист перед коммитом

1. `Cmd + Option + S` — сохранить всё.
2. `Ctrl + C` — остановить dev-сервер.
3. `git status`
4. `git add .`
5. `git commit -m "feat|fix|docs|chore: описание"`
6. `git push`