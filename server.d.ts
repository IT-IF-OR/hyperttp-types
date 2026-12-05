import type { HyperProtocolName } from "./protocol.js";
import type { HyperServerListenOptions, InferProtocolServerRequest, InferProtocolServerResponse, ServerRequestContext } from "./receiver.js";
/**
 * @ru Реестр пространств имён серверных протоколов, расширяемый пакетами протоколов через module augmentation.
 * @en Registry of server protocol namespaces extended by protocol packages through module augmentation.
 * @typeParam _Services - Application service type available to protocol extensions.
 * @typeParam _Server - Server type available to protocol extensions.
 */
export interface HyperServerProtocols<_Services, _Server> {
}
/**
 * @ru Контекст обработчика с запросом выбранного протокола и сервисами приложения.
 * @en Handler context containing the selected protocol's request and application services.
 * @typeParam P - Protocol name used to infer the request type.
 * @typeParam Services - Application service type.
 */
export interface ProtocolRouteContext<P extends HyperProtocolName, Services> {
    /**
     * @ru Запрос, тип которого определяется выбранным протоколом.
     * @en Request whose type is inferred from the selected protocol.
     */
    readonly request: InferProtocolServerRequest<P>;
    /**
     * @ru Сервисы приложения, доступные обработчику.
     * @en Application services available to the handler.
     */
    readonly services: Services;
    /**
     * @ru Серверный контекст текущего запроса.
     * @en Server context for the current request.
     */
    readonly context: ServerRequestContext;
}
/**
 * @ru Обработчик запроса выбранного протокола с синхронным или асинхронным ответом.
 * @en Request handler for the selected protocol with a synchronous or asynchronous response.
 * @typeParam P - Protocol name used to infer request and response types.
 * @typeParam Services - Application service type.
 * @param context - Protocol request, application services, and server request context.
 * @returns The protocol response or a promise resolving to it.
 */
export type ProtocolRouteHandler<P extends HyperProtocolName, Services> = (context: ProtocolRouteContext<P, Services>) => InferProtocolServerResponse<P> | Promise<InferProtocolServerResponse<P>>;
/**
 * @ru Методы, допускаемые при регистрации REST-маршрутов, включая QUERY.
 * @en Methods accepted when registering REST routes, including QUERY.
 */
export type RestRouteMethod = "GET" | "POST" | "PUT" | "DELETE" | "PATCH" | "HEAD" | "OPTIONS" | "QUERY";
/**
 * @ru Возможности сервера, предоставляемые фабрике протокольного расширения.
 * @en Server capabilities provided to a protocol extension factory.
 * @typeParam Services - Application service type.
 * @typeParam Server - Server type returned by configuration and registration methods.
 */
export interface ProtocolServerHost<Services, Server> {
    /**
     * @ru Сервисы приложения, доступные протокольному расширению.
     * @en Application services available to the protocol extension.
     */
    readonly services: Services;
    /**
     * @ru Настраивает протокол без передачи порта, адреса хоста или сигнала отмены.
     * @en Configures a protocol without supplying a port, host address, or abort signal.
     * @typeParam P - Protocol name selecting the configuration type.
     * @param options - Protocol configuration excluding port, host, and signal.
     * @returns The server exposed by the host.
     */
    configure<P extends HyperProtocolName>(options: Omit<HyperServerListenOptions<P>, "port" | "host" | "signal">): Server;
    /**
     * @ru Регистрирует обработчик REST-маршрута для указанных методов и шаблона пути.
     * @en Registers a REST route handler for the supplied methods and path pattern.
     * @typeParam P - Path pattern used to infer route parameter names.
     * @param methods - REST methods associated with the route.
     * @param path - Route path pattern.
     * @param handler - Handler receiving the route context and inferred path parameters.
     * @returns The server exposed by the host.
     */
    registerRestRoutes<P extends string>(methods: readonly RestRouteMethod[], path: P, handler: RouteHandler<Services, P>): Server;
}
/**
 * @ru Фабрика объекта протокольного расширения на основе возможностей сервера.
 * @en Factory for a protocol extension object using the server host's capabilities.
 * @typeParam Services - Application service type supplied by the host.
 * @typeParam Server - Server type exposed by the host.
 * @param host - Application services and protocol configuration and route registration capabilities.
 * @returns The protocol extension object.
 */
export type ProtocolServerFactory = <Services, Server>(host: ProtocolServerHost<Services, Server>) => object;
/**
 * @ru Параметры пути только для чтения, выводимые из имён после двоеточия; для общего string имена произвольны. Значения декодируются один раз после сопоставления сегментов пути.
 * @en Readonly path parameters inferred from colon-prefixed names, with arbitrary names for a general string. Values are decoded once after matching path segments.
 * @typeParam Path - Route path pattern used to infer parameter names.
 */
export type RouteParams<Path extends string> = string extends Path ? Readonly<Record<string, string>> : Path extends `${string}:${infer Param}/${infer Rest}` ? Readonly<Record<Param, string>> & RouteParams<Rest> : Path extends `${string}:${infer Param}` ? Readonly<Record<Param, string>> : Readonly<Record<never, string>>;
/**
 * @ru Контекст REST-маршрута с параметрами пути, сервисами и серверным контекстом; поля запроса определяются расширением зарегистрированного протокола.
 * @en REST route context with path parameters, services, and server context; request fields come from the registered protocol's augmentation.
 * @typeParam Services - Application service type.
 * @typeParam Path - Route path pattern used to infer parameter names; defaults to string.
 */
export type RouteContext<Services, Path extends string = string> = InferProtocolServerRequest<"rest"> & {
    /**
     * @ru Параметры пути только для чтения, тип которых выводится из шаблона маршрута.
     * @en Readonly path parameters whose type is inferred from the route pattern.
     */
    readonly params: RouteParams<Path>;
    /**
     * @ru Сервисы приложения, доступные обработчику REST-маршрута.
     * @en Application services available to the REST route handler.
     */
    readonly services: Services;
    /**
     * @ru Серверный контекст текущего REST-запроса.
     * @en Server context for the current REST request.
     */
    readonly context: ServerRequestContext;
};
/**
 * @ru Обработчик REST-маршрута с параметрами пути, выводимыми из его шаблона.
 * @en REST route handler with path parameters inferred from its path pattern.
 * @typeParam Services - Application service type.
 * @typeParam Path - Route path pattern used to infer parameter names; defaults to string.
 * @param context - REST request fields, path parameters, application services, and server request context.
 * @returns The REST response or a promise resolving to it.
 */
export type RouteHandler<Services, Path extends string = string> = (context: RouteContext<Services, Path>) => InferProtocolServerResponse<"rest"> | Promise<InferProtocolServerResponse<"rest">>;
/**
 * @ru Промежуточный обработчик REST-запроса, получающий контекст и асинхронное продолжение обработки.
 * @en REST middleware receiving the request context and an asynchronous processing continuation.
 * @typeParam Services - Application service type.
 * @param context - REST request fields, path parameters, application services, and server request context.
 * @param next - Continuation returning a promise of a REST response.
 * @returns The REST response or a promise resolving to it.
 */
export type ServerMiddleware<Services> = (context: RouteContext<Services>, next: () => Promise<InferProtocolServerResponse<"rest">>) => InferProtocolServerResponse<"rest"> | Promise<InferProtocolServerResponse<"rest">>;
/**
 * @ru Параметры сервера с необязательными сервисами, принадлежащими приложению.
 * @en Server options with optional application-owned services.
 * @typeParam Services - Application service type; defaults to a record with no keys.
 */
export interface ServerOptions<Services = Record<never, never>> {
    /**
     * @ru Порт для прослушивания сервером.
     * @en Port on which the server is to listen.
     */
    port: number;
    /**
     * @ru Необязательный адрес хоста для прослушивания.
     * @en Optional host address on which to listen.
     */
    host?: string;
    /**
     * @ru Необязательный сигнал отмены, передаваемый серверу.
     * @en Optional abort signal supplied to the server.
     */
    signal?: AbortSignal;
    /**
     * @ru Объекты, принадлежащие приложению; закрытие сервера не освобождает их ресурсы.
     * @en Application-owned objects; closing the server does not dispose them.
     */
    services?: Services;
}
/**
 * @ru Настройки сигнализации протокола; авторизация выполняется до выделения пиров транспортом сигнализации или чтения тела запроса.
 * @en Protocol signaling options; authorization runs before the signaling transport allocates peers or reads a body.
 * @typeParam P - Protocol name selecting the signaling handler's request and response types.
 * @typeParam Services - Application service type.
 */
export interface ProtocolSignalOptions<P extends HyperProtocolName, Services> {
    /**
     * @ru Необязательная синхронная или асинхронная проверка авторизации запроса сигнализации.
     * @en Optional synchronous or asynchronous authorization check for a signaling request.
     * @param context - Transport request and application services available for authorization.
     * @returns The signaling authorization result or a promise resolving to it.
     */
    readonly authorize?: (context: {
        /**
         * @ru Транспортный запрос, переданный для проверки авторизации.
         * @en Transport request supplied for authorization.
         */
        readonly request: import("./transport.js").TransportRequest;
        /**
         * @ru Сервисы приложения, доступные проверке авторизации.
         * @en Application services available to the authorization check.
         */
        readonly services: Services;
    }) => import("./transport.js").SignalingAuthorizationResult | Promise<import("./transport.js").SignalingAuthorizationResult>;
    /**
     * @ru Обработчик запросов выбранного протокола для маршрута сигнализации.
     * @en Request handler for the selected protocol's signaling route.
     */
    readonly handler: ProtocolRouteHandler<P, Services>;
}
/**
 * @ru Методы регистрации маршрутов сигнализации выбранного протокола.
 * @en Methods for registering signaling routes for the selected protocol.
 * @typeParam P - Protocol name selecting the signaling options type.
 * @typeParam Services - Application service type.
 * @typeParam Server - Server type returned by route registration.
 */
export interface ProtocolSignalMethods<P extends HyperProtocolName, Services, Server> {
    /**
     * @ru Регистрирует маршрут сигнализации с обработчиком и необязательной проверкой авторизации.
     * @en Registers a signaling route with a handler and an optional authorization check.
     * @param path - Signaling route path.
     * @param options - Protocol handler and optional signaling authorization check.
     * @returns The server associated with the route registration.
     */
    signal(path: string, options: ProtocolSignalOptions<P, Services>): Server;
}
