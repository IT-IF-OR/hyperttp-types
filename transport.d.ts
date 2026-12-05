import type { HyperProtocolName } from "./protocol.js";
/**
 * @ru Роль транспорта, для которой проверяется возможность.
 * @en Transport role for which a capability is checked.
 */
export type TransportRole = "client" | "server";
/**
 * @ru Реестр дополнительных возможностей, расширяемый пакетами транспортов через module augmentation.
 * @en Additional capability registry extended by transport packages through module augmentation.
 * Registry keys name capabilities; declarations do not guarantee support by an individual instance.
 */
export interface TransportCapabilityMap {
}
/**
 * @ru Прикладной протокол или возможность, объявленная пакетом транспорта.
 * @en Application protocol or capability declared by a transport package.
 */
export type TransportCapability = HyperProtocolName | keyof TransportCapabilityMap;
/**
 * @ru Запрос, выполняемый транспортом: минимальный сетевой конверт с методом, URL, заголовками, телом и контекстом выполнения.
 * @en Request executed by a transport: a minimal network envelope with method, URL, headers, body, and execution context.
 */
export interface TransportRequest {
    /**
     * @ru HTTP-метод (GET, POST и т.д.).
     * @en HTTP method (GET, POST, etc.).
     */
    readonly method: string;
    /**
     * @ru Полный целевой URL.
     * @en Full target URL.
     */
    readonly url: string;
    /**
     * @ru Заголовки запроса.
     * @en Request headers.
     */
    readonly headers: Readonly<Record<string, string | string[]>>;
    /**
     * @ru Тело запроса.
     * @en Request body.
     */
    readonly body?: unknown;
    /**
     * @ru Сигнал прерывания для отмены операции.
     * @en Abort signal to cancel the operation.
     */
    readonly signal?: AbortSignal;
    /**
     * @ru Идентификатор протокола, от имени которого выполняется запрос.
     * @en Protocol identifier on behalf of which the request is executed.
     */
    readonly protocol: HyperProtocolName;
    /**
     * @ru Предоставлять тело ответа в виде потока, если транспорт это поддерживает.
     * @en Whether to expose the response body as a stream when supported by the transport.
     */
    readonly stream?: boolean;
    /**
     * @ru Следовать перенаправлениям, если транспорт это поддерживает.
     * @en Whether to follow redirects when supported by the transport.
     */
    readonly followRedirects?: boolean;
    /**
     * @ru Максимальное число перенаправлений при включённом следовании им.
     * @en Maximum number of redirects when redirect following is enabled.
     */
    readonly maxRedirects?: number;
}
/**
 * @ru Сырой ответ транспорта: статус, заголовки и тело.
 * @en Raw transport response: status, headers, and body.
 */
export interface TransportResponse {
    /**
     * @ru Числовой код статуса ответа.
     * @en Numeric response status code.
     */
    readonly status: number;
    /**
     * @ru Текстовое описание статуса.
     * @en Status text associated with the status code.
     */
    readonly statusText?: string;
    /**
     * @ru Заголовки ответа.
     * @en Response headers.
     */
    readonly headers: Readonly<Record<string, string | string[]>>;
    /**
     * @ru Завершающие заголовки (HTTP/2 trailers), например `grpc-status` и `grpc-message`.
     * @en Trailing headers (HTTP/2 trailers), e.g. `grpc-status` and `grpc-message`.
     */
    readonly trailers?: Readonly<Record<string, string | string[]>>;
    /**
     * @ru Финальный URL ответа.
     * @en Final response URL.
     */
    readonly url?: string;
    /**
     * @ru Сырое тело ответа (ReadableStream, Buffer или другой формат рантайма).
     * @en Raw response body (ReadableStream, Buffer, or another runtime format).
     */
    readonly body: unknown;
    /**
     * @ru Сигнал, отмену которого транспорт гарантированно передаёт потоковому телу после возврата ответа.
     * @en Signal whose cancellation the transport guarantees to propagate to the streaming body after returning the response.
     * An optional per-response assertion, not a capability inferred from the transport name.
     * While the body is active, abort must reject pending and subsequent reads with this signal's
     * exact reason and cancel the underlying I/O. Consumer cancellation must release the underlying
     * I/O, including transforms; completion, failure, and cancellation must release body-owned resources.
     * Only declare this for the actual returned body. Omit it if these guarantees are unavailable.
     * This does not transfer ownership of caller-created timers or cleanup callbacks to the transport.
     */
    readonly bodySignal?: AbortSignal;
}
/**
 * @ru Доверенный результат авторизации приложения, а не идентификационные данные из сетевых метаданных.
 * @en Trusted application authorization result, never identity accepted directly from wire metadata.
 */
export interface SignalingAuthorization {
    /**
     * @ru Идентификатор владельца, установленный приложением после авторизации.
     * @en Owner identifier established by the application after authorization.
     */
    readonly ownerId: string;
    /**
     * @ru Дополнительные данные приложения, связанные с авторизацией.
     * @en Additional application data associated with authorization.
     */
    readonly context?: unknown;
}
/**
 * @ru Логический результат авторизации или доверенные данные авторизованного владельца.
 * @en Boolean authorization result or trusted authorized-owner data.
 */
export type SignalingAuthorizationResult = boolean | SignalingAuthorization;
/**
 * @ru Параметры сигнального канала; реализация и обработка результатов авторизации определяются транспортом.
 * @en Signaling endpoint options; implementation and authorization-result handling are transport-defined.
 */
export interface TransportSignalingOptions {
    /**
     * @ru Путь сигнального канала.
     * @en Signaling endpoint path.
     */
    readonly path: string;
    /**
     * @ru Авторизует входящий запрос синхронно или асинхронно.
     * @en Authorizes an incoming request synchronously or asynchronously.
     * @param request - The incoming transport request.
     * @returns An authorization result or a promise resolving to it.
     */
    readonly authorize?: (request: TransportRequest) => SignalingAuthorizationResult | Promise<SignalingAuthorizationResult>;
}
/**
 * @ru Универсальные параметры приёма входящих запросов транспортом.
 * @en Universal options for accepting incoming requests through a transport.
 */
export interface TransportListenOptions {
    /**
     * @ru Адрес интерфейса; значение по умолчанию определяется транспортом.
     * @en Interface address; the default is transport-defined.
     */
    readonly host?: string;
    /**
     * @ru Порт прослушивания; значение по умолчанию определяется транспортом.
     * @en Listening port; the default is transport-defined.
     */
    readonly port?: number;
    /**
     * @ru Сигнал отмены серверной операции.
     * @en Cancellation signal for the server operation.
     */
    readonly signal?: AbortSignal;
    /**
     * @ru Параметры сигнального канала для поддерживающих его транспортов.
     * @en Signaling endpoint options for transports that support them.
     */
    readonly signaling?: TransportSignalingOptions;
    /**
     * @ru Колбэк доставки входящих запросов. Транспорт не знает о протоколах: это сырой ввод/вывод.
     * Ядро оборачивает ресивер в этот колбэк. Если колбэк не передан, входящие запросы отклоняются.
     * @en Callback delivering incoming requests. The transport knows nothing about protocols: this is raw I/O.
     * The core wraps a receiver into this callback. If omitted, incoming requests are rejected.
     * @param request - The raw incoming transport request.
     * @returns The raw transport response.
     */
    readonly onRequest?: (request: TransportRequest) => Promise<TransportResponse> | TransportResponse;
}
/**
 * @ru Дескриптор запущенного транспортного сервера с операцией остановки.
 * @en Handle for a running transport server with a shutdown operation.
 */
export interface TransportServer {
    /**
     * @ru Мягко останавливает сервер, дожидаясь незавершённых запросов.
     * @en Gracefully stops the server, waiting for pending requests.
     */
    close(): Promise<void> | void;
}
/**
 * @ru Транспорт — «тупой» слой сетевого ввода/вывода. Не знает про семантику протоколов и не парсит тело.
 * @en Transport — a "dumb" network I/O layer. It knows nothing about protocol semantics and does not parse bodies.
 */
export interface HyperTransport {
    /**
     * @ru Список протоколов, поддерживаемых транспортом.
     * @en List of protocols supported by the transport.
     */
    readonly protocols?: readonly HyperProtocolName[];
    /**
     * @ru Проверяет поддержку прикладного протокола или возможности транспорта
     * в заданной роли. Если роль не указана, проверяется клиентская возможность.
     * @en Checks support for an application protocol or transport capability
     * in the given role. When omitted, the role defaults to client capability.
     * @param capability - The application protocol identifier or transport capability.
     * @param role - The client or server role to check. Defaults to `"client"`.
     * @returns true if the capability is supported in the requested role.
     */
    supports?(capability: TransportCapability, role?: TransportRole): boolean;
    /**
     * @ru Выполняет запрос и возвращает сырой ответ.
     * @en Executes the request and returns the raw response.
     * @param request - The request to execute.
     * @returns A promise resolving to the raw transport response.
     */
    execute(request: TransportRequest): Promise<TransportResponse>;
    /**
     * @ru Серверная операция транспорта, запускающая приём входящих запросов или сообщений.
     * @en Server-side transport operation that starts listening for incoming requests or messages.
     */
    listen?(options: TransportListenOptions): Promise<TransportServer>;
    /**
     * @ru Мягко закрывает транспорт, дожидаясь незавершённых операций.
     * @en Gracefully closes the transport, waiting for pending operations.
     * If both `close` and `destroy` are available, graceful shutdown prefers `close`.
     */
    close?(): Promise<void> | void;
    /**
     * @ru Немедленно уничтожает транспорт и освобождает ресурсы.
     * @en Immediately destroys the transport and releases resources.
     * If both `destroy` and `close` are available, forced shutdown prefers `destroy`.
     */
    destroy?(): Promise<void> | void;
}
