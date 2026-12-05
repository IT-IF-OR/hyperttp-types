# @hyperttp/types

[English](https://github.com/IT-IF-OR/hyperttp-types) · [Русский](https://github.com/IT-IF-OR/hyperttp-types/blob/main/lang/ru/README.md)

> Универсальные, независимые от протокола типы для экосистемы Hyperttp.

`@hyperttp/types` — пакет, содержащий только декларации типов. Он определяет общие контракты
для среды выполнения Hyperttp, пакетов протоколов и транспортов, не завися от REST, gRPC, HTTP
или какого-либо другого конкретного протокола.

## Архитектура

```text
@hyperttp/types
  Универсальные контракты: IHyperCore, HyperSender, HyperReceiver, HyperProtocol,
  SendRequest, UniversalResponse, RequestContext, HyperTransport и реестры
          ▲
          │ расширение модуля (module augmentation)
          │
Пакеты протоколов
  @hyperttp/rest, @hyperttp/grpc, ...
  Семантика протоколов, типы входных/выходных данных и вспомогательные методы
          ▲
          │ используют HyperTransport
          │
Пакеты транспортов
  Транспорты для Node, Bun, браузера или собственные реализации
  Независимый от протокола сетевой ввод-вывод
```

В пакете выделяются три концептуальных уровня:

1. **Типы ядра** — универсальные контракты отправки запросов, жизненного цикла, плагинов,
   повторных попыток, метрик, ошибок и транспортов.
2. **Пакеты протоколов** — отправители, получатели, типы входных/выходных данных и
   необязательные методы `IHyperCore`, специфичные для протокола.
3. **Транспорты** — низкоуровневые реализации ввода-вывода. Транспорт выполняет нормализованные
   запросы и возвращает необработанные ответы; он не разбирает содержимое сообщений протокола.

## Установка

```sh
npm install @hyperttp/types
```

Приложения обычно получают этот пакет как транзитивную зависимость через `@hyperttp/core`.
Пакетам протоколов и транспортов следует объявлять его как peer-зависимость, когда это уместно.

## Основные контракты

### Отправка клиентских запросов

`IHyperCore` предоставляет независимые от протокола операции отправки запросов и работы с реестрами:

```ts
import type { IHyperCore, SendRequest, UniversalResponse } from "@hyperttp/types";

async function request(core: IHyperCore) {
  const response: UniversalResponse = await core.send({
    protocol: "custom",
    input: { value: 42 },
  });

  return response.data;
}
```

Ядро также предоставляет методы получения информации во время выполнения:

```ts
await core.getProtocolName();
await core.getSenderName();
await core.getReceiverName();
await core.getTransportName();
```

Эти методы входят в универсальный интерфейс и возвращают имена, предоставленные или определённые
реализацией среды выполнения.

### Вывод типа входных данных протокола

Пакеты протоколов расширяют `ProtocolInputMap` и, при необходимости, `ProtocolMetadataMap`:

```ts
// внутри пакета протокола
import type { RestInput } from "./rest-input.js";
import type { RestMetadata } from "./rest-metadata.js";

declare module "@hyperttp/types" {
  interface ProtocolInputMap {
    rest: RestInput;
  }

  interface ProtocolMetadataMap {
    rest: RestMetadata;
  }
}
```

После подключения расширения тип входных данных можно вывести по известному имени протокола
при вызове `send()`:

```ts
core.send({
  protocol: "rest",
  input: {
    method: "GET",
    url: "/users",
  },
});
```

Для собственных или динамически загружаемых протоколов остаётся доступна резервная обобщённая перегрузка.
Используйте `InferProtocolInput<P>`, если переиспользуемая вспомогательная функция должна предоставлять такое же поведение.

### Вывод типов серверного запроса и ответа

Серверные пакеты протоколов используют соответствующие серверные карты типов:

```ts
import type { RestServerInput, RestServerResponse } from "./server-types.js";

declare module "@hyperttp/types" {
  interface ProtocolServerRequestMap {
    rest: RestServerInput;
  }

  interface ProtocolServerResponseMap {
    rest: RestServerResponse;
  }
}
```

`HyperServerListenOptions` использует эти карты для значений по умолчанию, поэтому известный протокол
может предоставлять типизированные серверные обработчики без повторного указания параметров типов:

```ts
core.listen({
  protocol: "rest",
  handler(request, context) {
    request.path;
    request.query;
    request.body;

    return { status: 200, body: { ok: true } };
  },
});
```

В этом пакете карты намеренно оставлены пустыми. Конкретные типы запросов и ответов принадлежат
пакету протокола, который определяет их семантику.

## Отправители и получатели

Отправитель протокола реализует трёхфазный клиентский жизненный цикл:

```text
prepare → send → parse
```

Получатель протокола реализует трёхфазный серверный жизненный цикл:

```text
receive → handle → respond
```

Отправитель может дополнительно предоставлять динамический набор вспомогательных методов протокола:

```ts
const sender = {
  protocol: "rest",
  methods: {
    get,
    post,
    put,
  },
  prepare(request, context) {
    // нормализовать входные данные протокола
  },
  send(prepared, transport, context) {
    // выполнить запрос через HyperTransport
  },
  parse(raw, context) {
    // нормализовать ответ транспорта
  },
};
```

`HyperMethod` и `HyperMethodSurface` описывают эту динамическую границу взаимодействия с плагинами.
Конкретные сигнатуры методов остаются специфичными для протокола и должны объявляться его пакетом.

### Завершение запроса

`RequestContext` может предоставлять два необязательных хука, реализуемых средой выполнения:

- `onSettled(callback)` регистрирует синхронный или асинхронный обратный вызов, выполняемый один раз
  для каждого логического запроса после завершения всех блокирующих обработчиков ответа и восстановления
  после ошибки. Регистрация во время или после финализации отклоняется. Ошибки обратных вызовов имеют
  только диагностическое значение и не могут изменить окончательный результат запроса.
- `acceptFinalResponse(response)` принимает уже финализированный ответ для следующего за исходным
  запроса без повторного выполнения блокирующих или фоновых преобразований ответа. Он сохраняет
  тип данных ответа и не выполняет сетевой ввод-вывод.

Обратные вызовы завершения получают экспортируемое дискриминируемое объединение `RequestOutcome`:
`{ readonly ok: true; readonly response: UniversalResponse }` или
`{ readonly ok: false; readonly error: unknown }`. Дискриминант `ok` указывает, завершился ли
логический запрос успешно или с отклонением, а не отражает специфичное для протокола значение `response.ok`.
Оба хука необязательны, поэтому существующие реализации контекста сохраняют совместимость; перед
использованием вызывающий код должен проверить их наличие.

## Контракт транспорта

`HyperTransport` намеренно не зависит от протокола:

```ts
import type { HyperTransport, TransportRequest, TransportResponse } from "@hyperttp/types";

const transport: HyperTransport = {
  async execute(request: TransportRequest): Promise<TransportResponse> {
    // Выполнить здесь ввод-вывод, специфичный для среды выполнения.
    throw new Error("not implemented");
  },
};
```

`TransportRequest` содержит нормализованные заголовки и универсальные параметры возможностей транспорта, такие как:

- `stream` — предоставление тела ответа в виде потока, если это поддерживается;
- `followRedirects` — обработка перенаправлений, если она поддерживается;
- `maxRedirects` — ограничение числа перенаправлений, когда их обработка включена.

Гибкие формы входных данных уровня протокола следует нормализовать до передачи в транспорт. Например,
пакет REST может принимать `Headers`, кортежи или объект-запись, тогда как транспорт получает
переносимую нормализованную форму объекта-записи.

### Выбор по возможностям

Транспорты могут предоставлять `supports(capability, role?)`, чтобы среда выполнения могла различать
поддержку прикладных протоколов и возможности сетевого уровня, а также поддержку на стороне клиента и сервера:

```ts
import type { HyperTransport, TransportCapability, TransportRole } from "@hyperttp/types";

function supportsClient(transport: HyperTransport, capability: TransportCapability): boolean {
  return transport.supports?.(capability, "client") === true;
}

function supportsServer(transport: HyperTransport, capability: TransportCapability): boolean {
  const role: TransportRole = "server";
  return transport.supports?.(capability, role) === true;
}
```

Если `role` не указан, проверяется возможность на стороне клиента. `supports` необязателен; его отсутствие
не подтверждает ни поддержку, ни её отсутствие. Среда выполнения определяет резервное поведение для совместимости.

`TransportCapability` объединяет `HyperProtocolName` с ключами, объявленными в пустой
`TransportCapabilityMap`. Объявления вроде `"http/1.1"` и `"http/2"` принадлежат пакетам транспортов;
этот пакет не фиксирует версии HTTP. Объявление делает возможность известной TypeScript,
но только результат `supports()` конкретного экземпляра описывает её поддержку в
определённой роли. Свойство `protocols` перечисляет прикладные протоколы, а не версии сетевых протоколов.
Поскольку `HyperProtocolName` также допускает произвольные строки, это расширяемый набор обозначений,
а не замкнутое объединение, отклоняющее неизвестные строки возможностей.

Эти контракты позволяют организовать выбор по возможностям; сами по себе они не реализуют выбор
транспорта и не включают HTTP/2. Настройка и резервное поведение относятся к ответственности среды
выполнения и пакетов транспортов.

### Жизненный цикл остановки

Транспорты могут реализовывать и `close()`, и `destroy()`:

- `close()` выполняет корректную остановку и может ожидать завершения текущих операций;
- `destroy()` выполняет немедленную остановку.

Аргумент `graceful` метода `IHyperCore.destroy()` передаётся в жизненный цикл среды выполнения там,
где это поддерживается. Фактическое ожидание завершения запросов зависит от транспорта. При принудительной
остановке средам выполнения следует предпочитать `destroy()`, если он доступен; при корректной
остановке — `close()`.

## Расширение модулей

Пакеты протоколов расширяют ядро, не добавляя в этот пакет зависимости от протоколов:

```ts
// @hyperttp/rest/src/types.ts
import type { IHyperCore, HyperClientOptions } from "@hyperttp/types";
import type { RestInput, RestResponse } from "./types.js";

declare module "@hyperttp/types" {
  interface IHyperCore {
    get<T = unknown>(url: string): Promise<RestResponse<T>>;
  }

  interface HyperClientOptions {
    rest?: {
      baseUrl?: string;
    };
  }

  interface ProtocolInputMap {
    rest: RestInput;
  }

  interface ProtocolServerRequestMap {
    rest: RestInput;
  }
}
```

Расширение модуля добавляет только контракты времени компиляции. Пакет среды выполнения должен
предоставить фактические реализации отправителя, получателя и вспомогательных методов.

Чтобы активировать расширение, импортируйте пакет протокола или его точку входа с расширением:

```ts
import "@hyperttp/protocol-rest";
```

Пакеты транспортов могут таким же образом расширять набор обозначений возможностей:

```ts
// Внутри пакета транспорта, после импорта @hyperttp/types выше.
declare module "@hyperttp/types" {
  interface TransportCapabilityMap {
    "http/1.1": true;
    "http/2": true;
  }
}
```

Значения реестра служат маркерами деклараций; тип возможностей использует его ключи. Импортируйте
пакет транспорта, чтобы загрузить его расширение. Это не гарантирует, что каждый экземпляр транспорта
поддерживает все объявленные возможности или обе роли; проверяйте `supports()` во время выполнения.

## Создание пакета протокола

1. Определите специфичные для протокола типы входных и выходных данных, метаданных, серверных запросов и ответов.
2. Реализуйте `HyperSender`, `HyperReceiver` или оба интерфейса.
3. Расширьте `ProtocolInputMap` и другие подходящие карты типов через расширение модуля.
4. Добавьте необязательные расширения `IHyperCore` и `HyperClientOptions`.
5. Экспортируйте отправитель/получатель протокола и обеспечьте их регистрацию средой выполнения.
6. Оставляйте разбор и сериализацию протокола в пакете протокола, а не в транспорте.

## Что не относится к этому пакету

За пределами `@hyperttp/types` остаются:

- модели запросов и ответов REST;
- методы HTTP и вспомогательные API REST;
- параметры транспортов, специфичные для fetch или Node;
- параметры разбора JSON;
- специфичные для протокола структуры ошибок и метаданных.

Они принадлежат соответствующим пакетам протоколов или транспортов и при необходимости могут
передаваться в ядро через расширение модуля.

## Справочник публичного API

Все перечисленные ниже декларации реэкспортируются из `@hyperttp/types`.

### `IHyperCore` и `HyperProtocols`

`HyperProtocols` — пустой контейнер расширения для пространств имён протоколов, таких как
`core.rest` или `core.grpc`.

`IHyperCore extends HyperProtocols` предоставляет:

| Член                         | Тип                                                                                  | Назначение                            |
| ---------------------------- | ------------------------------------------------------------------------------------ | ------------------------------------- |
| `config`                     | `HyperClientOptions`                                                                 | Неизменяемая конфигурация клиента.     |
| `getProtocolName(protocol?)` | `<P extends HyperProtocolName = HyperProtocolName>(protocol?: P) => Promise<string>` | Получить имя зарегистрированного протокола. |
| `getSenderName(protocol?)`   | `<P extends HyperProtocolName = HyperProtocolName>(protocol?: P) => Promise<string>` | Получить имя отправителя.             |
| `getReceiverName(protocol?)` | `<P extends HyperProtocolName = HyperProtocolName>(protocol?: P) => Promise<string>` | Получить имя получателя.              |
| `getTransportName()`         | `() => Promise<string>`                                                              | Получить имя транспорта.              |
| `send(request)`              | Типизированные перегрузки                                                            | Отправить запрос протокола.            |
| `getSender(protocol)`        | `<P>(protocol: P) => AnyHyperSender<P> \| undefined`                                 | Найти отправитель.                    |
| `registerSender(sender)`     | `<P>(sender: AnyHyperSender<P>) => this`                                             | Зарегистрировать отправитель.         |
| `getReceiver(protocol)`      | `<P>(protocol: P) => AnyHyperReceiver<P> \| undefined`                               | Найти получатель.                     |
| `registerReceiver(receiver)` | `<P>(receiver: AnyHyperReceiver<P>) => this`                                         | Зарегистрировать получатель.          |
| `getProtocol(protocol)`      | `<P>(protocol: P) => AnyHyperProtocol<P> \| undefined`                               | Найти модуль протокола.               |
| `registerProtocol(protocol)` | `<P>(protocol: AnyHyperProtocol<P>) => this`                                         | Зарегистрировать модуль протокола.    |
| `listen(options)`            | `<P>(options: HyperServerListenOptions<P>) => Promise<TransportServer>`              | Запустить сервер протокола.           |
| `use(plugin)`                | `(plugin: HyperPlugin) => this`                                                      | Зарегистрировать плагин.              |
| `extend(options)`            | `(options: Partial<HyperClientOptions>) => IHyperCore`                               | Создать клиент с объединёнными параметрами. |
| `create(options)`            | `(options: Partial<HyperClientOptions>) => IHyperCore`                               | Создать новый клиент.                 |
| `destroy(graceful?)`         | `(graceful?: boolean) => Promise<void>`                                              | Остановить клиент.                    |

Основная перегрузка `send()`:

```ts
send<TOutput = unknown, P extends HyperProtocolName = HyperProtocolName>(
  request: SendRequest<InferProtocolInput<P>, P>,
): Promise<UniversalResponse<TOutput>>;
```

Также доступна резервная обобщённая перегрузка:

```ts
send<TInput = unknown, TOutput = unknown, P extends HyperProtocolName = HyperProtocolName>(
  request: SendRequest<TInput, P>,
): Promise<UniversalResponse<TOutput>>;
```

### Типы отправителей

#### `HyperProtocolName`

```ts
type HyperProtocolName = keyof ProtocolInputMap | (string & {});
```

Допускает как известные ключи протоколов из расширений, так и произвольные пользовательские строки.

#### `SenderProtocol` (устарел)

```ts
/** @deprecated Use HyperProtocolName instead. */
type SenderProtocol = HyperProtocolName;
```

`HyperProtocolName` — основной идентификатор протокола, общий для отправителей, получателей, модулей
протоколов и транспортов. `SenderProtocol` остаётся доступным как устаревший псевдоним для совместимости.

#### `ProtocolInputMap` и `ProtocolMetadataMap`

Пустые интерфейсы, предназначенные для расширения модуля:

```ts
declare module "@hyperttp/types" {
  interface ProtocolInputMap {
    custom: CustomInput;
  }

  interface ProtocolMetadataMap {
    custom: CustomMetadata;
  }
}
```

Вспомогательные типы:

```ts
type InferProtocolInput<P extends string> = P extends keyof ProtocolInputMap
  ? ProtocolInputMap[P]
  : unknown;

type InferProtocolMetadata<P extends string> = P extends keyof ProtocolMetadataMap
  ? ProtocolMetadataMap[P]
  : Record<string, unknown>;
```

#### `RequestContext`

Общий контекст жизненного цикла запроса:

| Свойство    | Тип                        | Описание                             |
| ----------- | -------------------------- | ------------------------------------ |
| `requestId` | `string`                   | Уникальный идентификатор запроса.     |
| `startTime` | `number`                   | Временная отметка начала запроса.     |
| `signal`    | `AbortSignal \| undefined` | Сигнал отмены.                        |
| `meta`      | `Record<string, unknown>`  | Общие метаданные жизненного цикла.    |
| `state`     | `Record<string, unknown>`  | Изменяемое состояние, общее для фаз. |

#### `SendRequest<TInput, P>`

Универсальная оболочка запроса:

| Свойство   | Тип                                               | Описание                      |
| ---------- | ------------------------------------------------- | ----------------------------- |
| `protocol` | `P`                                               | Идентификатор протокола.       |
| `input`    | `TInput` или `InferProtocolInput<P>`              | Входные данные протокола.     |
| `signal`   | `AbortSignal \| undefined`                        | Необязательный сигнал отмены. |
| `metadata` | `Readonly<InferProtocolMetadata<P>> \| undefined` | Метаданные протокола.         |

#### `UniversalResponse<TOutput, TExtra>`

Нормализованный, независимый от протокола ответ:

| Свойство     | Тип                                            | Описание                           |
| ------------ | ---------------------------------------------- | ---------------------------------- |
| `protocol`   | `HyperProtocolName`                            | Протокол, обработавший запрос.      |
| `ok`         | `boolean`                                      | Признак успеха, определяемый протоколом. |
| `status`     | `number`                                       | Числовой статус.                    |
| `statusText` | `string \| undefined`                          | Описание статуса.                   |
| `headers`    | `Readonly<Record<string, string \| string[]>>` | Нормализованные заголовки ответа.   |
| `url`        | `string \| undefined`                          | Конечный URL ответа.                |
| `data`       | `TOutput`                                      | Нормализованные данные ответа.      |
| `metadata`   | `Readonly<TExtra> \| undefined`                | Дополнительные метаданные ответа.   |
| `raw`        | `unknown \| undefined`                         | Необработанный ответ до нормализации. |

#### `HyperMethod` и `HyperMethodSurface`

```ts
type HyperMethod = (...args: any[]) => unknown;
type HyperMethodSurface = Readonly<Record<string, HyperMethod>>;
```

Эти типы описывают динамическую границу взаимодействия через методы, используемую отправителями
протоколов. Конкретные пакеты протоколов должны предоставлять точные сигнатуры методов своих API.

#### `HyperSender<TInput, TOutput, TPrepared, TRaw, P>`

Отправитель содержит следующие члены:

| Член       | Тип                                                                                                     | Описание                             |
| ---------- | ------------------------------------------------------------------------------------------------------- | ------------------------------------ |
| `protocol` | `P`                                                                                                     | Протокол, обслуживаемый отправителем. |
| `methods`  | `HyperMethodSurface \| undefined`                                                                       | Необязательный набор вспомогательных методов. |
| `prepare`  | `(request: SendRequest<TInput, P>, ctx: RequestContext) => TPrepared`                                   | Подготовить запрос.                  |
| `send`     | `(prepared: TPrepared, transport: HyperTransport, ctx: RequestContext) => Promise<TRaw>`                | Выполнить запрос через транспорт.    |
| `parse`    | `(raw: TRaw, ctx: RequestContext) => UniversalResponse<TOutput> \| Promise<UniversalResponse<TOutput>>` | Нормализовать необработанный ответ.   |

#### `AnyHyperSender<P>`

```ts
type AnyHyperSender<P extends HyperProtocolName = HyperProtocolName> = HyperSender<
  any,
  any,
  any,
  any,
  P
>;
```

Используйте этот псевдоним для совместимости на границах регистрации и конфигурации, когда отправитель
имеет конкретные, специфичные для протокола типы жизненного цикла. Он сохраняет идентификатор протокола,
избегая несовместимости из-за строгой проверки вариантности функций при типах входных и необработанных данных `unknown`.

#### `SenderRegistry`

```ts
interface SenderRegistry {
  register<P extends HyperProtocolName>(sender: AnyHyperSender<P>): void;
  get<P extends HyperProtocolName>(protocol: P): AnyHyperSender<P> | undefined;
  has(protocol: HyperProtocolName): boolean;
  readonly size: number;
}
```

### Типы получателей и сервера

#### Карты типов серверных протоколов

`ProtocolServerRequestMap` и `ProtocolServerResponseMap` — пустые точки расширения.
Их вспомогательные типы извлекают известные записи или используют `unknown` как резервный тип:

```ts
type InferProtocolServerRequest<P extends string> = P extends keyof ProtocolServerRequestMap
  ? ProtocolServerRequestMap[P]
  : unknown;

type InferProtocolServerResponse<P extends string> = P extends keyof ProtocolServerResponseMap
  ? ProtocolServerResponseMap[P]
  : unknown;
```

#### `ServerRequestContext`

Расширяет `RequestContext` серверной информацией, зависящей от транспорта:

| Свойство     | Тип                                              |
| ------------ | ------------------------------------------------ |
| `connection` | `Readonly<Record<string, unknown>> \| undefined` |
| `peer`       | `Readonly<Record<string, unknown>> \| undefined` |

#### `HyperServerListenOptions<P, TRequest, TResponse>`

| Свойство   | Тип                                                                                              |
| ---------- | ------------------------------------------------------------------------------------------------ |
| `protocol` | `P`                                                                                              |
| `host`     | `string \| undefined`                                                                            |
| `port`     | `number \| undefined`                                                                            |
| `signal`   | `AbortSignal \| undefined`                                                                       |
| `handler`  | `(request: TRequest, ctx: ServerRequestContext) => TResponse \| Promise<TResponse> \| undefined` |

По умолчанию `TRequest` и `TResponse` соответствуют записям карт типов серверного протокола.

#### `HyperReceiver<TRequest, TResponse, TRawRequest, TRawResponse, P>`

| Член       | Тип                                                                                         | Описание                         |
| ---------- | ------------------------------------------------------------------------------------------- | -------------------------------- |
| `protocol` | `P`                                                                                         | Протокол, обслуживаемый получателем. |
| `receive`  | `(request: TRawRequest, ctx: ServerRequestContext) => TRequest \| Promise<TRequest>`        | Разобрать необработанные входные данные транспорта. |
| `handle`   | `(request: TRequest, ctx: ServerRequestContext) => TResponse \| Promise<TResponse>`         | Выполнить прикладную логику.      |
| `respond`  | `(response: TResponse, ctx: ServerRequestContext) => TRawResponse \| Promise<TRawResponse>` | Сериализовать ответ протокола.    |

#### `AnyHyperReceiver<P>`

```ts
type AnyHyperReceiver<P extends HyperProtocolName = HyperProtocolName> = HyperReceiver<
  any,
  any,
  any,
  any,
  P
>;
```

`IHyperCore.registerReceiver()` и `BaseHyperClientOptions.receivers` используют этот псевдоним,
чтобы принимать получатели с конкретными типами запросов и ответов протокола.

#### `ReceiverRegistry`

`ReceiverRegistry` повторяет структуру `SenderRegistry`: `register`, `get`, `has` и доступное только для чтения `size`.
Методы `register()` и `get()` используют `AnyHyperReceiver<P>`, чтобы сохранять совместимость присваивания
для получателей с конкретными типами запросов, ответов и необработанных данных транспорта.

### Модули протоколов

#### `HyperProtocolName`

```ts
type HyperProtocolName = keyof ProtocolInputMap | (string & {});
```

Независимое от протокола имя общего идентификатора протокола, используемого контрактами отправителя,
получателя и транспорта. Используйте его в новых межуровневых или серверных API вместо прямого
использования псевдонима, ориентированного на отправителей.

#### `HyperProtocol<TInput, TOutput, TReq, TRes, P>`

Модуль протокола содержит:

- `protocol: P`;
- необязательное отображаемое имя `name`;
- `sender`, `receiver` или оба компонента.

Поля `sender` и `receiver` сохраняют конкретные типы подготовленных и необработанных данных транспорта,
поэтому модули протоколов с полностью типизированными компонентами остаются совместимыми при регистрации.

#### `AnyHyperProtocol<P>`

```ts
type AnyHyperProtocol<P extends HyperProtocolName = HyperProtocolName> = HyperProtocol<
  any,
  any,
  any,
  any,
  P
>;
```

Этот псевдоним для совместимости используется методами регистрации и поиска `IHyperCore`,
полем `BaseHyperClientOptions.protocols` и реестром `ProtocolRegistry`. `ProtocolRegistry` предоставляет
методы `register`, `get`, `has` и доступное только для чтения свойство `size`.

### Параметры клиента

#### `LogLevel`

```ts
type LogLevel = "debug" | "info" | "warn" | "error";
```

#### `BaseHyperClientOptions` / `HyperClientOptions`

| Параметр          | Тип                                                          | Описание                          |
| ----------------- | ------------------------------------------------------------ | --------------------------------- |
| `protocols`       | `AnyHyperProtocol[] \| undefined`                            | Модули протоколов для регистрации. |
| `senders`         | `AnyHyperSender[] \| undefined`                              | Отправители для регистрации.       |
| `receivers`       | `AnyHyperReceiver[] \| undefined`                            | Получатели для регистрации.        |
| `customTransport` | `HyperTransport \| undefined`                                | Собственный низкоуровневый транспорт. |
| `customSender`    | `AnyHyperSender \| undefined`                                | Собственный отправитель.           |
| `retry`           | `Partial<RetryOptions> \| undefined`                         | Переопределения настроек повторных попыток. |
| `logger`          | `(level: LogLevel, message: string, meta?: unknown) => void` | Собственный обработчик журналирования. |
| `verbose`         | `boolean \| undefined`                                       | Включить подробное журналирование. |
| `pluginDirs`      | `string[] \| undefined`                                      | Каталоги плагинов.                 |
| `plugins`         | `(HyperPlugin \| string)[] \| undefined`                     | Экземпляры плагинов или пути к модулям. |
| `trackMetrics`    | `boolean \| undefined`                                       | Включить сбор метрик.              |

`HyperClientOptions` в настоящее время расширяет `BaseHyperClientOptions` и служит точкой расширения
для конфигурации, специфичной для протокола.

### Плагины

#### `PluginPhase` и `PluginExecutionMode`

```ts
type PluginPhase = "START" | "PREPARE" | "CONTROL" | "FORMAT" | "NETWORK" | "DATA";
type PluginExecutionMode = "blocking" | "background";
```

#### `PluginContext`

```ts
interface PluginContext {
  readonly config: HyperClientOptions;
  readonly core: IHyperCore;
}

interface ServerPluginContext extends ServerRequestContext {
  readonly protocol: HyperProtocolName;
}
```

`ServerPluginContext` передаётся серверным хукам жизненного цикла. Его `protocol` указывает на протокол,
привязанный вызовом `listen()`, а не на свойство, выведенное из необработанных входных данных транспорта.

#### `PluginOnRequestResult<TInput, TOutput>`

```ts
type PluginOnRequestResult<TInput = unknown, TOutput = unknown> =
  UniversalResponse<TOutput> | SendRequest<TInput> | void;
```

#### `HyperPlugin<TInput, TOutput>`

Плагин имеет `name`, необязательные `phase` и `mode`, а также необязательные хуки:

| Хук          | Сигнатура                                                                                                           |
| ------------ | ------------------------------------------------------------------------------------------------------------------- |
| `enabled`    | `(config: HyperClientOptions) => boolean`                                                                           |
| `setup`      | `(ctx: PluginContext) => void`                                                                                      |
| `onRequest`  | `(req, ctx?, reqCtx?) => Promise<PluginOnRequestResult<TInput, TOutput>> \| PluginOnRequestResult<TInput, TOutput>` |
| `onResponse` | `(res, req?, ctx?, reqCtx?) => Promise<UniversalResponse<TOutput> \| void> \| UniversalResponse<TOutput> \| void`   |
| `onError`    | `(err, req?, ctx?, reqCtx?) => Promise<UniversalResponse<TOutput> \| void> \| UniversalResponse<TOutput> \| void`   |

`reqCtx` — это `RequestContext` отдельного запроса, позволяющий плагинам совместно использовать `state`
и `meta` на разных фазах жизненного цикла.

#### Серверные хуки плагинов

`ServerPluginContext extends ServerRequestContext` добавляет `readonly protocol: HyperProtocolName`.
Протокол берётся из привязки `listen()`, а не из недоверенных необработанных входных данных. Этот же
контекст предоставляет общие `state` и `meta` на протяжении жизненного цикла входящего запроса.

`ServerRequestOutcome` — экспортируемое дискриминируемое объединение, использующее **необработанный
ответ транспорта**, а не `UniversalResponse`:

```ts
type ServerRequestOutcome =
  | { readonly ok: true; readonly response: TransportResponse }
  | { readonly ok: false; readonly error: unknown };
```

`HyperPlugin` также предоставляет следующие необязательные серверные хуки. При вызове хука все аргументы
обязательны; `MaybePromise<T>` ниже означает `T | Promise<T>` (внутренний псевдоним типа).

| Хук                | Сигнатура                                                                                                                                                  |
| ------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `onServerRequest`  | `(request: TransportRequest, ctx: PluginContext, requestCtx: ServerPluginContext) => MaybePromise<TransportRequest \| void>`                               |
| `onServerResponse` | `(response: TransportResponse, request: TransportRequest, ctx: PluginContext, requestCtx: ServerPluginContext) => MaybePromise<TransportResponse \| void>` |
| `onServerError`    | `(error: unknown, request: TransportRequest, ctx: PluginContext, requestCtx: ServerPluginContext) => MaybePromise<TransportResponse \| void>`              |
| `onServerSettled`  | `(outcome: ServerRequestOutcome, request: TransportRequest, ctx: PluginContext, requestCtx: ServerPluginContext) => MaybePromise<void>`                    |

- Серверные хуки всегда выполняются с ожиданием завершения и блокируют дальнейшую обработку независимо
  от клиентского `mode` плагина. Каждый серверный хук выполняется в прямом порядке фаз:
  `START → PREPARE → CONTROL → FORMAT → NETWORK → DATA`, включая хуки ответа, ошибки
  и завершения (без обратного обхода).
- `onServerRequest` получает необработанные входящие данные до `receiver.receive()` и может заменить их.
- `onServerResponse` получает сериализованный необработанный результат после `receiver.respond()` и до
  передачи транспорту; хук может заменить этот результат.
- Предпринимается вызов всех хуков `onServerError`; первый возвращённый необработанный `TransportResponse`
  обеспечивает восстановление после ошибки. Возврат `void` не обеспечивает восстановления.
- `onServerSettled` выполняется ровно один раз для каждого входящего запроса после подготовки ответа или
  восстановления после ошибки, в том числе при неустранённой ошибке. Он **не** подтверждает фактическую доставку
  другой стороне. Ошибки завершения имеют только диагностическое значение и не могут изменить результат.
- Клиентские хуки и клиентская аутентификация не применяются автоматически к входящим запросам;
  реализуйте серверную аутентификацию явно в серверном жизненном цикле.

### Повторные попытки и ошибки

#### `RetryOptions`

| Параметр     | Тип                    |
| ------------ | ---------------------- |
| `maxRetries` | `number \| undefined`  |
| `baseDelay`  | `number \| undefined`  |
| `maxDelay`   | `number \| undefined`  |
| `jitter`     | `boolean \| undefined` |

#### `HyperttpError<TReq, TRes>`

Расширяет `Error` следующими свойствами:

| Свойство     | Тип                                                                                                                       |
| ------------ | ------------------------------------------------------------------------------------------------------------------------- |
| `code`       | `string`                                                                                                                  |
| `cause`      | `unknown \| undefined`                                                                                                    |
| `request`    | `TReq \| undefined`                                                                                                       |
| `response`   | `TRes \| undefined`                                                                                                       |
| `status`     | `number \| undefined`                                                                                                     |
| `statusCode` | `number \| undefined`                                                                                                     |
| `meta`       | `{ retryCount: number; isRetryable: boolean; duration?: number; timings?: { start: number; end?: number } } \| undefined` |

### Метрики

#### `HyperStats`

Необязательные встроенные счётчики включают `inflightRequests`, `cacheSize`, `queuedRequests`,
`activeQueue` и `rateLimitHits`. Интерфейс также содержит строковую индексную сигнатуру для
пользовательских метрик: `[key: string]: unknown`.

#### `RequestMetrics`

Обязательные поля:

- `startTime`, `endTime` и `duration` — временные отметки и длительность запроса в миллисекундах;
- `bytesReceived` и `bytesSent`;
- `retries`;
- `cached`.

Необязательные поля: `statusCode`, `url`, `method`, `bodyHash`, `plugins` и `stages`.
`stages` может содержать `serializationMs`, `networkMs` и `parsingMs`.

### Адаптеры

#### `HyperAdapter<T>`

```ts
interface HyperAdapter<T> {
  readonly name: string;
  readonly version?: string;
  adapt(core: IHyperCore): T;
}
```

Адаптеры преобразуют `IHyperCore` в интерфейс стороннего клиента, например Axios, Ky или Got.

### Типы транспортов

#### `TransportRole`, `TransportCapabilityMap` и `TransportCapability`

```ts
type TransportRole = "client" | "server";
interface TransportCapabilityMap {}
type TransportCapability = HyperProtocolName | keyof TransportCapabilityMap;
```

Пакеты транспортов дополняют пустую карту через расширение модуля. Ключи карты обозначают дополнительные
возможности; значения не настраивают и не реализуют их. Поддержка зависит от экземпляра и роли
и сообщается необязательным методом `HyperTransport.supports()`.

#### `TransportRequest`

| Свойство          | Тип                                            |
| ----------------- | ---------------------------------------------- |
| `method`          | `string`                                       |
| `url`             | `string`                                       |
| `headers`         | `Readonly<Record<string, string \| string[]>>` |
| `body`            | `unknown \| undefined`                         |
| `signal`          | `AbortSignal \| undefined`                     |
| `protocol`        | `HyperProtocolName`                            |
| `stream`          | `boolean \| undefined`                         |
| `followRedirects` | `boolean \| undefined`                         |
| `maxRedirects`    | `number \| undefined`                          |

На этом уровне заголовки уже нормализованы. Пакеты протоколов могут принимать заголовки в более гибких
формах и нормализовать их перед созданием `TransportRequest`.

#### `TransportResponse`

| Свойство     | Тип                                            |
| ------------ | ---------------------------------------------- |
| `status`     | `number`                                       |
| `statusText` | `string \| undefined`                          |
| `headers`    | `Readonly<Record<string, string \| string[]>>` |
| `trailers`   | `Readonly<Record<string, string \| string[]>> \| undefined` |
| `url`        | `string \| undefined`                          |
| `body`       | `unknown`                                      |

#### `TransportListenOptions`

| Свойство    | Тип                                                                                           |
| ----------- | --------------------------------------------------------------------------------------------- |
| `host`      | `string \| undefined`                                                                         |
| `port`      | `number \| undefined`                                                                         |
| `signal`    | `AbortSignal \| undefined`                                                                    |
| `signaling` | `TransportSignalingOptions \| undefined`                                                      |
| `onRequest` | `((request: TransportRequest) => Promise<TransportResponse> \| TransportResponse) \| undefined` |

`onError` намеренно не входит в этот универсальный контракт; обратные вызовы ошибок, специфичные
для транспорта, принадлежат конкретному пакету транспорта.

#### Авторизация сигнализации

```ts
interface SignalingAuthorization {
  readonly ownerId: string;
  readonly context?: unknown;
}

type SignalingAuthorizationResult = boolean | SignalingAuthorization;

interface TransportSignalingOptions {
  readonly path: string;
  readonly authorize?: (
    request: TransportRequest,
  ) => SignalingAuthorizationResult | Promise<SignalingAuthorizationResult>;
}
```

`TransportListenOptions.signaling` задаёт путь к конечной точке сигнализации и необязательный
синхронный или асинхронный обратный вызов авторизации. Объект `SignalingAuthorization` — это
доверенный результат работы приложения, а не идентификационные данные, принимаемые напрямую из сетевых метаданных.
`ownerId` идентифицирует авторизованного владельца; `context` может содержать данные приложения.
Конкретный транспорт определяет обработку булевых результатов и отсутствующего обратного вызова.
Эти декларации не предоставляют реализацию авторизации.

#### `TransportServer`

```ts
interface TransportServer {
  close(): Promise<void> | void;
}
```

#### `HyperTransport`

| Член        | Тип                                                                        |
| ----------- | -------------------------------------------------------------------------- |
| `protocols` | `readonly HyperProtocolName[] \| undefined`                                |
| `supports`  | `(capability: TransportCapability, role?: TransportRole) => boolean` (необязательный) |
| `execute`   | `(request: TransportRequest) => Promise<TransportResponse>`                |
| `listen`    | `(options: TransportListenOptions) => Promise<TransportServer>` (необязательный) |
| `close`     | `() => Promise<void> \| void` (необязательный)                              |
| `destroy`   | `() => Promise<void> \| void` (необязательный)                              |

## Разработка

```sh
npm install
npm run build
npm run lint
npm run typecheck
npm run format:check
```

Пакет публикует сгенерированные файлы деклараций из `dist/` и не содержит исполняемого кода.

## Высокоуровневые серверные контракты

Контракты серверного фасада находятся в `@hyperttp/types`: `ServerOptions`, `RouteParams`,
`RouteContext`, `RouteHandler`, `ServerMiddleware`, `ProtocolRouteContext`,
`ProtocolRouteHandler`, `ProtocolSignalOptions`, `ProtocolSignalMethods`,
`ProtocolServerHost`, `ProtocolServerFactory` и `HyperServerProtocols`.

Типы запросов и ответов маршрутов REST выводятся из `ProtocolServerRequestMap`
и `ProtocolServerResponseMap`; импортируйте реализацию REST из
`@hyperttp/protocol-rest` (или `hyperttp`), чтобы загрузить её расширение. `types` не
импортирует реализации протоколов.

Например, протокол сигнализации может объявить своё серверное пространство имён:

```ts
import type { ProtocolSignalMethods } from "@hyperttp/types";

declare module "@hyperttp/types" {
  interface HyperServerProtocols<_Services, _Server> {
    readonly custom: ProtocolSignalMethods<"custom", _Services, _Server>;
  }
}
```

Зарегистрируйте карты типов запросов и ответов протокола и предоставьте фабрику `server` в
модуле протокола для реализации поведения во время выполнения. Специфичные для протокола имена,
такие как `WebRtcRouteContext`, остаются вспомогательными псевдонимами в соответствующем пакете протокола.

## Лицензия

MIT
