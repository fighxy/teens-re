# Отчёт проверки дампа `Teens_v1.0-AppAssassin.ipa`
- Bundle ID: `ru.teens.app`, display name `Teens`, version `1.0.0` (`CFBundleVersion` `704`), `MY_CUSTOM_VERSION` = `26.41.0`, `MinimumOSVersion` = `15.5`, только `arm64`.
- В `Info.plist` стоит метка дампера: `DecryptedBy: @FastDecryptBot` (`https://t.me/FastDecryptBot`).
- Состав Mach-O: главный `Teens` (~50.8 МБ), `Frameworks/messenger_common.framework/messenger_common` (~16.1 МБ) и 4 App Extension (`share`, `broadcast-extension`, `start-call-intent-extension`, `notification-service`).
- **Все 6 файлов имеют `LC_ENCRYPTION_INFO_64` с `cryptid = 0`** и ненулевым расшифрованным содержимым в диапазоне `cryptoff..cryptsize`.
- **Исходная подпись Apple App Store сохранена и криптографически верна**: в SuperBlob присутствует CMS-подпись с сертификатом `Apple iPhone OS Application Signing` (цепочка до Apple Root CA). Команда `openssl cms -binary -verify -inform DER -in cms.der -content CodeDirectory_sha1 -noverify` завершается успешно (`CMS Verification successful`) для SHA-1 CodeDirectory (type `0`).
- Несовпадение страничных хэшей CodeDirectory происходит **строго** внутри расшифрованного диапазона `cryptoff..cryptsize` плюс страница заголовка Mach-O, где изменили слово `cryptid` (страница 0 или 1 в зависимости от размера load commands). Вне этих страниц ни один байт относительно App Store сборки не менялся — это подтверждает чистую расшифровку из памяти без вшитых модов.
- Подпись как целого пакета **невалидна для установки**: после расшифровки страницы перестали совпадать с хэшами CodeDirectory и с хэшами вложенных исполняемых файлов в `_CodeSignature/CodeResources`. Файл `embedded.mobileprovision` в IPA отсутствует. Это ожидаемо для decrypted IPA: на устройство без jailbreak его нужно переподписывать своим сертификатом/provisioning profile (и при необходимости подменять entitlements), на jailbreak — подписать/залить средствами джейлбрейка.
- Entitlements в бинарниках остались оригинальными: `application-identifier` / team `9S4K58APPT`, `aps-environment = production`, `com.apple.security.application-groups = group.ru.teens.app`, associated domains `messaging-platform.org`, `teens-team.ru`, VoIP/calling/messaging/Siri/iCloud entitlements. При переподписи чужим developer-сертификатом часть privileged capabilities (Push с production-токеном оригинального bundle ID, App Groups, Associated Domains, VoIP) работать не будет без замены значений и bundle ID.
- Код не обфусцирован: суммарно распознано **4 806 классов Objective-C** и **36 865 валидных методов** в индексе (плюс Swift-символы и локальные метки функций).

## Статистика проверки страниц и частей дизассемблирования

| Модуль | Размер бинаря | `cryptid` | Диапазон `cryptoff..cryptsize` | Страниц не совпало | Из них вне crypt-диапазона | Частей `.s` | Классов |
|---|---:|---:|---|---:|---|---:|---:|
| `Teens` | 50,799,968 | 0 | 0x4000..0x2838000 | 10293 / 12091 | 1 | 18 | 3069 |
| `messenger_common` | 16,067,760 | 0 | 0x4000..0xb6c000 | 2921 / 3822 | 1 | 6 | 1612 |
| `share` | 1,307,776 | 0 | 0x4000..0xe4000 | 225 / 307 | 1 | 1 | 87 |
| `broadcast-extension` | 160,464 | 0 | 0x4000..0x14000 | 17 / 34 | 0 | 1 | 9 |
| `start-call-intent-extension` | 90,480 | 0 | 0x4000..0x8000 | 5 / 17 | 0 | 1 | 1 |
| `notification-service` | 434,176 | 0 | 0x4000..0x44000 | 65 / 99 | 1 | 1 | 28 |
