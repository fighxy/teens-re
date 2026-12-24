# Точки для модов: «режим призрака» и аналитика

Все адреса получены прямо из метаданных Objective-C расшифрованного дампа (`ru.teens.app`, build `704`, `MY_CUSTOM_VERSION` `26.41.0`).

- `VA` — виртуальный адрес в Mach-O (`__TEXT` главного бинарника базируется на `0x100000000`, у фреймворка `__TEXT` база `0`).
- `file_offset` — точное смещение внутри Mach-O файла (удобно для поиска/патчинга в HEX или импорта в Ghidra/IDA).
- Символы/имена классов в бинарниках **не обфусцированы**, Logos/Frida/ObjC runtime видят классы по именам.

## 1. Карта конкретных методов

| Бинарь | Метод | Type encoding | VA | file_offset |
|---|---|---|---|---|
| `messenger_common` | `-[TEENSChatHandler markAsReadTo:messageId:]` | `v32@0:8@16@24` | `0x5f1e40` | `0x5f1e40` |
| `messenger_common` | `-[TEENSChatHandler sendTypingNotificationIfNeeded:]` | `v24@0:8q16` | `0x5f1cdc` | `0x5f1cdc` |
| `messenger_common` | `-[TEENSChatHandler setIgnoreReadmarks:]` | `v20@0:8B16` | `0x5f95b4` | `0x5f95b4` |
| `messenger_common` | `-[TEENSChatService markChat:asReadTo:messageId:]` | `v40@0:8@16@24@32` | `0x61cf4c` | `0x61cf4c` |
| `messenger_common` | `-[TEENSChatService markChatsAsReadWithChats:readType:]` | `v32@0:8@16Q24` | `0x61bcc0` | `0x61bcc0` |
| `messenger_common` | `-[TEENSChatService markReactionInChat:asReadTo:messageId:]` | `v40@0:8@16@24@32` | `0x61dd18` | `0x61dd18` |
| `messenger_common` | `-[TEENSMessengerClient _canUpdateInteractive]` | `B16@0:8` | `0x5c1394` | `0x5c1394` |
| `messenger_common` | `-[TEENSMessengerClient sendData:withCommand:callback:]` | `v36@0:8@16S24@?28` | `0x5c2960` | `0x5c2960` |
| `messenger_common` | `-[TEENSMessengerClient sendData:withCommand:mapResultTo:]` | `@36@0:8@16S24#28` | `0x5c4820` | `0x5c4820` |
| `messenger_common` | `-[TEENSMessengerClient sendData:withCommand:retry:callback:]` | `v40@0:8@16S24B28@?32` | `0x5c2ce4` | `0x5c2ce4` |
| `messenger_common` | `-[TEENSMessengerClient sendData:withCommand:retry:mapResultTo:]` | `@40@0:8@16S24B28#32` | `0x5c482c` | `0x5c482c` |
| `messenger_common` | `-[TEENSMessengerClient sendData:withCommand:serializeBlock:resultBlock:]` | `v44@0:8@16S24@?28@?36` | `0x5c2ae8` | `0x5c2ae8` |
| `messenger_common` | `-[TEENSMessengerClient sendPingIfNeeded]` | `v16@0:8` | `0x5c15a0` | `0x5c15a0` |
| `messenger_common` | `-[TEENSMessengerClient setInteractive:]` | `v20@0:8B16` | `0x5c115c` | `0x5c115c` |
| `messenger_common` | `-[TEENSReadMarkTask forceSend]` | `B16@0:8` | `0x6a148c` | `0x6a148c` |
| `messenger_common` | `-[TEENSReadMarkTask initWithChatPk:readMark:messageId:batchReadId:markType:]` | `@56@0:8@16Q24@32@40Q48` | `0x6a020c` | `0x6a020c` |
| `messenger_common` | `-[TEENSReadMarkTask performWorkSignal]` | `@16@0:8` | `0x6a03d8` | `0x6a03d8` |
| `messenger_common` | `-[TEENSStatisticsService _internalQueueLogEntries:logImmediately:completion:]` | `v36@0:8@16B24@?28` | `0x578090` | `0x578090` |
| `messenger_common` | `-[TEENSStatisticsService _sendEntriesWithFilterKeys:completion:]` | `v32@0:8@16@?24` | `0x578cf0` | `0x578cf0` |
| `messenger_common` | `-[TEENSStatisticsService _sendPendingEntriesWithFilterKeys:]` | `v24@0:8@16` | `0x578a24` | `0x578a24` |
| `messenger_common` | `-[TEENSStatisticsService setupHooksWithLogsEnabled:]` | `v20@0:8B16` | `0x57e4a4` | `0x57e4a4` |
| `messenger_common` | `-[TEENSTypingService initWithTypingSendEnabled:]` | `@20@0:8B16` | `0x6b83c4` | `0x6b83c4` |
| `messenger_common` | `-[TEENSTypingService suppressTyping]` | `B16@0:8` | `0x6b962c` | `0x6b962c` |
| `messenger_common` | `-[TEENSTypingService typingSendEnabled]` | `B16@0:8` | `0x6b96cc` | `0x6b96cc` |
| `messenger_common` | `-[TEENSTypingService userDidTypeInChat:type:]` | `v32@0:8@16q24` | `0x6b8604` | `0x6b8604` |

## 2. Как устроен «режим призрака» (что реально скрыть)

### Три разных слоя, их важно не путать
1. **Typing («печатает…»)** — самый простой и надёжный пункт. Отправка typing-уведомлений проходит через `TEENSTypingService` (`userDidTypeInChat:type:`, геттер `suppressTyping`, флаг `typingSendEnabled` также есть в `TEENSPMSConfigStorage`). Блокируется локально без влияния на доставку сообщений.
2. **Read receipts («прочитано»)** — чтение исходящего mark/read отправляется через `TEENSChatHandler` / `TEENSChatService` и очередь задач `TEENSReadMarkTask`. У `TEENSReadMarkTask` есть `forceSend` и `retryPolicy`: если просто «уронить» запрос глубоко в сети, задача может ретраиться и синхронизировать прочтение позже. Надёжнее перехватывать формирование/выполнение задачи ИЛИ отбрасывать исходящие команды в `TEENSMessengerClient sendData:withCommand:...` с подменой/фейком успешного ответа и проверить поведение локальной БД.
3. **Online / last seen («в сети», «был(а) в…»)** — здесь предел серверный, а не клиентский. Клиент поддерживает состояние соединения (`TEENSMessengerClient`: `setInteractive:`, `_canUpdateInteractive`, `sendPingIfNeeded`; в `TEENSMessengerCredentials` есть флаг `lastSeenSync`). Можно перехватывать исходящие команды обновления last-seen/online-статуса (точный opcode найти трейсом `sendData:withCommand:`, см. `tools/frida_trace_protocol.js`).
   - **Ограничение:** сервер всё равно видит факт вашего TLS-соединения, входящие/исходящие пакеты и любые отправленные вами сообщения. Поэтому 100% серверной «невидимки» чисто клиентским модом не бывает: если вы отправили сообщение в 03:00, сервер и собеседник это знают. Полноценный invisible обычно делает сервер (или официальная серверная фича), а мод лишь уменьшает явные сигналы присутствия.
   - Не путать: `TEENSPresenceServiceViewport` (`presenceForUser:`, `userOnlineStatus:`, `userLastSeen:`) и `TEENSPresenceHistoryStatistics` — это сторона **отображения/учёта чужого** presence на вашем устройстве, а не отправка вашего статуса. `TEENSMessageNotification invisible` — свойство push-уведомления, тоже не «режим призрака».

### Как найти точные числовые opcode
Строки протокола в дампе не обфусцированы: найдены `CHAT_MARK`, `MSG_TYPING`, `READ_MESSAGE`, `READ_REACTION`, а методы отправки имеют type encoding вида `v36@0:8@16S24@?28` — `command` имеет тип `unsigned short` (`S24`), то есть 16-битный opcode. Аргументы ObjC-вызова: `x0=self`, `x1=SEL`, `x2=data`, `w3/h3=command`. В Frida при перехвате метода: `args[0]=self`, `args[1]=SEL`, `args[2]=data`, `args[3]=command`. Запустите трейсер на живом устройстве (или с FridaGadget в переподписанном IPA), отправьте сообщение, откройте чат, понажимайте ввод — получите точные opcode без угадывания.

## 3. Отключение аналитики

В дампе выделяются несколько независимых контуров:

1. **Продуктовая статистика — `TEENSStatisticsService`** (`messenger_common`, 142 ObjC-метода): накопление событий и пакетная отправка (`_internalQueueLogEntries:logImmediately:completion:`, `_sendPendingEntriesWithFilterKeys:`, `_sendEntriesWithFilterKeys:completion:`) и десятки делегатных методов `...StatService:didLogEvent:params:`. Блокировать удобно либо на входе логирования, либо в `_sendEntries...` — ядро мессенджера от этого не зависит.
2. **OV-метрики — `OVMetricsService`** (`MetricsService`, `BatchRequestBuilder`, `MetricsNetworkService`) и `OVStatisticsOVSDKImplementation` (`OVSDKStatistics`) — в главном бинарнике `Teens`. Отдельный пайплайн метрик.
3. **Crash/perf-телеметрия — `TracerWrapper` / `OKTracer` / `OKCrashReporter`** (`messenger_common`): адрес `https://sdk-api.apptracer.ru` (домен `apptracer.ru` также в ATS-исключениях `Info.plist`). Это крэш-репорты, assert'ы и метрики производительности. Можно отключить `TracerWrapper` (`bootstrap`, `logPerformanceWithName:...`, `sendAssert...`) или закрыть `sdk-api.apptracer.ru` на уровне сети. Побочный эффект — разработчик перестанет получать ваши краш-репорты.
4. **Протокольная статистика:** в строках есть `opcode-stat-config`, `opcode-traffic-stats-enabled`, `proto.opcode` — стоит проверить, не выключается ли сбор opcode-телеметрии штатным конфигом/дефолтами.

**Не блокируйте целиком** `messaging-platform.org`, `oneme.ru`, `okcdn.ru` — там живут сессия мессенджера, API и медиа. Серверную аналитику (логи запросов на стороне сервера) клиентский мод отключить не может — он лишь не даёт устройству отправлять дополнительную телеметрию.
