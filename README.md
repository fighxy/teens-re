# teens-re — разобранный дамп Teens (ru.teens.app)

Полный линейный дизассемблинг ARM64 всех Mach-O из расшифрованного IPA `Teens_v1.0-AppAssassin.ipa`, заголовки классов Objective-C, карта адресов методов и заметки для модов («режим призрака» и отключение аналитики).

> **Внимание:** это сторонний проприетарный клиент (бандл `ru.teens.app`, внутри OneMe/messaging-platform стек). Материалы выложены для исследования и обратной инженерии. Сами `.ipa` и бинарники в репозитории **не хранятся**.

## Проверка дампа (коротко)
- Во всех 6 Mach-O `cryptid = 0` — шифрование FairPlay снято.
- Расхождение хэшей страниц CodeDirectory идёт **только** внутри `cryptoff..cryptsize` и в странице заголовка с полем `cryptid`; вне него код совпадает с оригиналом App Store побайтово.
- Оригинальная CMS-подпись Apple (`Apple iPhone OS Application Signing`) криптографически валидна по SHA-1 CodeDirectory (`openssl cms -binary -verify ...` -> OK).
- Для установки IPA нужна **повторная подпись**: после расшифровки страничные хэши и `CodeResources` больше не совпадают, `embedded.mobileprovision` отсутствует.
- Подробности и таблица: [`notes/VERIFICATION.md`](notes/VERIFICATION.md).

## Структура репозитория
- `disasm/<module>/part_XXXX.s` — линейный дизассемблинг исполняемых секций (`__text`, `__stubs`, `__objc_stubs` и др.), части **до 20 МиБ** (проходят лимит браузерной загрузки GitHub 25 МиБ). Метки `objc_...` / `sym_...` проставлены по адресам `IMP` из ObjC-метаданных и таблицы символов Mach-O.
  - Модули: `Teens` (18 частей), `messenger_common` (6 частей), `share`, `broadcast-extension`, `start-call-intent-extension`, `notification-service` (по 1 части). Итого 28 файлов `.s`.
  - Формат строки: `  VA: raw_bytes  mnemonic operands`. Перед каждым известным методом стоит метка и комментарий `; ==> -[Class selector] types=...`.
- `headers/<module>/group_XXX.h` — сводные ObjC-заголовки (4 806 классов, 36 865 методов в индексе): типы сигнатур, VA и точный `file_offset`.
- `headers/key_hook_classes.h` — выжимка классов, которые нужны для «призрака» и аналитики.
- `index/methods.csv` — полный машиночитаемый индекс: `module, kind, class, selector, type_encoding, va, va_hex, file_offset, file_offset_hex`.
- `index/build_summary.json` — сводка по частям, секциям и проверке страниц.
- `notes/MOD_TARGETS.md` — адреса точек хуков и разбор того, что можно/нельзя скрыть в «режиме призрака» и как отключить аналитику.
- `tools/generate_disasm.py` — скрипт генерации разбора (лежит в архиве с заголовками/индексом, можно перезапустить на своей распаковке `.app`).
- `tools/frida_trace_protocol.js` — трейсер протокольных opcode, чтений, typing и статистики для живого устройства / FridaGadget.

## Как смотреть адреса в Ghidra / IDA / Hopper
Линейный `.s` не строит граф потока управления и псевдокод — он нужен для быстрого grep и чтения инструкций с метками. Для псевдокода, cross-reference и декомпиляции Swift импортируйте Mach-O в **Ghidra** (File -> Import File, затем Auto Analysis с дефолтными опциями ARM64).

Чтобы найти метод из `index/methods.csv` или `notes/MOD_TARGETS.md`:
- Для `messenger_common.framework` база `__TEXT` = `0`: `VA` почти всегда совпадает с `file_offset`.
- Для главного `Teens` `__TEXT` имеет `vmaddr = 0x100000000` (`fileoff = 0`), то есть `VA = 0x100000000 + file_offset` для секции `__text`.
- В CSV даны обе колонки (`va_hex` и `file_offset_hex`), пересчитывать вручную не нужно.

## Как залить большие `.s` в этот репозиторий
Большие текстовые части (около 469 МБ текста, 28 файлов по 20 МиБ) лежат в zip-архивах от владельца.

### Вариант 1 — через `git` локально (быстрее всего, один коммит)
```bash
git clone https://github.com/fighxy/teens-re.git
cd teens-re
unzip -o /path/to/Teens_разобранный_дамп_1_главный_бинарь.zip
unzip -o /path/to/Teens_разобранный_дамп_2_фреймворк_и_расширения.zip
unzip -o /path/to/Teens_разобранный_дамп_3_заголовки_индекс_документация.zip
git add disasm headers index notes tools
git commit -m "Add full ARM64 disassembly, ObjC headers and method index"
git push origin main
```
Каждый файл меньше 25 МиБ — ни лимит 50 МиБ, ни Git LFS не нужны. Assembly-текст хорошо жмётся git pack (примерно в 5–7 раз).

### Вариант 2 — прямо через браузер (без установки git)
1. На странице репозитория: **Add file → Upload files**.
2. Сначала перетащите содержимое папок `index/`, `headers/`, `notes/`, `tools/` и закоммитьте. (GitHub в веб-просмотре показывает только начало файлов >1 МБ — скачиваются они целиком через Raw.)
3. Затем перетащите содержимое папок `disasm/<module>/` **партиями по 4–5 файлов**, сохраняя пути `disasm/<module>/...`, и нажимайте Commit. Каждый `.s` ≤20 МиБ, что ниже браузерного лимита 25 МиБ.

## Дисклеймер по линейному дизассемблированию
Дизассемблирование выполнено линейным проходом Capstone по исполняемым секциям ARM64 с `skipdata=true`. Метки берутся из метаданных ObjC и `LC_SYMTAB`, а не из рекурсивного CFG-анализа: тело после последней метки может продолжаться до следующей метки, а встроенные таблицы переходов могут выглядеть как данные. Для точной декомпиляции используйте Ghidra/IDA.
