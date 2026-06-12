/**
 * @fileoverview Legacy V1 Compatibility Adapter
 * @deprecated This module is provided solely for backwards compatibility with the V1 SDK.
 * It wraps the new V2 SunbrookClient to emulate the old behavior, error classes, and callback patterns.
 * New projects should use SunbrookClient from "../client.js" directly.
 * 
 * TODO: Remove this entire file and all legacy types once the V1 deprecation window concludes.
 */

import { SunbrookClient, type CatalogItem, type ClientOptions } from "../client.js";
import { type RetryPolicy } from "../retries.js";

/**
 * Defines a standard Node.js style callback used extensively in the V1 SDK.
 * @deprecated Migrate to Promise-based methods instead.
 */
export type LegacyV1Callback<T> = (error: LegacyV1Error | null, result?: T) => void;

/**
 * The old logger interface accepted by the V1 client.
 * @deprecated Rely on external logging or interception in V2.
 */
export interface LegacyV1Logger {
    debug(message: string, meta?: Record<string, unknown>): void;
    info(message: string, meta?: Record<string, unknown>): void;
    warn(message: string, meta?: Record<string, unknown>): void;
    error(message: string, meta?: Record<string, unknown>): void;
}

/**
 * Client initialization options for the legacy V1 SDK.
 * @deprecated Use ClientOptions from "../client.js" instead.
 */
export interface LegacyV1ClientOptions {
    /** The authentication token (V2 refers to this as apiKey) */
    token: string;
    /** The base URL of the V1 API. If provided, we pass it down to V2. */
    endpointUrl?: string;
    /** Legacy logger instance */
    logger?: LegacyV1Logger;
    /** Legacy configuration for retries */
    retryPolicy?: RetryPolicy;
    /** If true, swallows unmapped errors and returns empty results. */
    suppressErrors?: boolean;
}

/**
 * The V1 representation of a catalog item.
 * Casing and property names differ from the V2 CatalogItem.
 * @deprecated Use CatalogItem from "../client.js".
 */
export interface LegacyV1CatalogItem {
    Item_SKU: string;
    Item_Name: string;
    Units_In_Stock: number;
    Is_Available: boolean;
    V1_Metadata_Attached: boolean;
}

/**
 * Options for querying items in the legacy SDK.
 * @deprecated
 */
export interface LegacyV1QueryOptions {
    maxResults?: number;
    startCursor?: string;
    includeDepleted?: boolean;
}

/* ==========================================================================
 * LEGACY ERROR CLASSES
 * ========================================================================== */

/**
 * Base error class for all V1 SDK operations.
 * @deprecated Catch standard Error instances thrown by the V2 client.
 */
export class LegacyV1Error extends Error {
    public readonly originalError?: unknown;

    constructor(message: string, originalError?: unknown) {
        super(message);
        this.name = "LegacyV1Error";
        this.originalError = originalError;
        Object.setPrototypeOf(this, LegacyV1Error.prototype);
    }
}

/**
 * Thrown when the provided token is rejected.
 * @deprecated
 */
export class LegacyV1AuthenticationError extends LegacyV1Error {
    constructor(message: string, originalError?: unknown) {
        super(message, originalError);
        this.name = "LegacyV1AuthenticationError";
        Object.setPrototypeOf(this, LegacyV1AuthenticationError.prototype);
    }
}

/**
 * Thrown when the token lacks permissions for the requested resource.
 * @deprecated
 */
export class LegacyV1AuthorizationError extends LegacyV1Error {
    constructor(message: string, originalError?: unknown) {
        super(message, originalError);
        this.name = "LegacyV1AuthorizationError";
        Object.setPrototypeOf(this, LegacyV1AuthorizationError.prototype);
    }
}

/**
 * Thrown when a specific catalog item cannot be found.
 * @deprecated
 */
export class LegacyV1NotFoundError extends LegacyV1Error {
    constructor(message: string, originalError?: unknown) {
        super(message, originalError);
        this.name = "LegacyV1NotFoundError";
        Object.setPrototypeOf(this, LegacyV1NotFoundError.prototype);
    }
}

/**
 * Thrown when too many requests are made in a short period.
 * @deprecated
 */
export class LegacyV1RateLimitError extends LegacyV1Error {
    constructor(message: string, originalError?: unknown) {
        super(message, originalError);
        this.name = "LegacyV1RateLimitError";
        Object.setPrototypeOf(this, LegacyV1RateLimitError.prototype);
    }
}

/**
 * Thrown when the Sunbrook API experiences an internal server issue.
 * @deprecated
 */
export class LegacyV1InternalServerError extends LegacyV1Error {
    constructor(message: string, originalError?: unknown) {
        super(message, originalError);
        this.name = "LegacyV1InternalServerError";
        Object.setPrototypeOf(this, LegacyV1InternalServerError.prototype);
    }
}

/**
 * Thrown when there is an issue with intermediary proxies or gateways.
 * @deprecated
 */
export class LegacyV1BadGatewayError extends LegacyV1Error {
    constructor(message: string, originalError?: unknown) {
        super(message, originalError);
        this.name = "LegacyV1BadGatewayError";
        Object.setPrototypeOf(this, LegacyV1BadGatewayError.prototype);
    }
}

/**
 * Thrown when the Sunbrook API is temporarily down for maintenance or overloaded.
 * @deprecated
 */
export class LegacyV1ServiceUnavailableError extends LegacyV1Error {
    constructor(message: string, originalError?: unknown) {
        super(message, originalError);
        this.name = "LegacyV1ServiceUnavailableError";
        Object.setPrototypeOf(this, LegacyV1ServiceUnavailableError.prototype);
    }
}

/**
 * Thrown when a request to the Sunbrook API times out at the gateway level.
 * @deprecated
 */
export class LegacyV1GatewayTimeoutError extends LegacyV1Error {
    constructor(message: string, originalError?: unknown) {
        super(message, originalError);
        this.name = "LegacyV1GatewayTimeoutError";
        Object.setPrototypeOf(this, LegacyV1GatewayTimeoutError.prototype);
    }
}

/* ==========================================================================
 * ADAPTER UTILITIES
 * ========================================================================== */

/**
 * Maps standard Errors (potentially containing HTTP status strings) from the V2 client
 * to the corresponding LegacyV1Error subclasses.
 * 
 * FIXME: The new SDK just throws a generic Error with "Sunbrook API error <status>".
 * We must rely on fragile substring matching here to retain backwards compatibility
 * for consumers expecting precise error subclasses. If the upstream error message
 * formatting changes, this mapping will break.
 */
function mapErrorToLegacy(err: unknown): LegacyV1Error {
    if (err instanceof LegacyV1Error) {
        return err;
    }

    if (err instanceof Error) {
        const msg = err.message;
        
        if (msg.includes("401")) {
            return new LegacyV1AuthenticationError("Authentication failed in V2 client", err);
        }
        if (msg.includes("403")) {
            return new LegacyV1AuthorizationError("Authorization denied in V2 client", err);
        }
        if (msg.includes("404")) {
            return new LegacyV1NotFoundError("Resource not found in V2 client", err);
        }
        if (msg.includes("429")) {
            return new LegacyV1RateLimitError("Rate limit exceeded in V2 client", err);
        }
        if (msg.includes("500")) {
            return new LegacyV1InternalServerError("Internal server error in V2 client", err);
        }
        if (msg.includes("502")) {
            return new LegacyV1BadGatewayError("Bad gateway reported by V2 client", err);
        }
        if (msg.includes("503")) {
            return new LegacyV1ServiceUnavailableError("Service unavailable reported by V2 client", err);
        }
        if (msg.includes("504")) {
            return new LegacyV1GatewayTimeoutError("Gateway timeout reported by V2 client", err);
        }
        
        return new LegacyV1Error(`V2 Client Error: ${msg}`, err);
    }

    return new LegacyV1Error("An unknown error occurred during V2 client execution", err);
}

/**
 * Converts a modern V2 CatalogItem into the legacy V1 format.
 */
function mapCatalogItemToLegacy(item: CatalogItem): LegacyV1CatalogItem {
    return {
        Item_SKU: item.sku,
        Item_Name: item.title,
        Units_In_Stock: item.availableUnits,
        // The V1 SDK inferred availability simply by checking if units > 0.
        // We replicate that business logic here so consumers don't break.
        Is_Available: item.availableUnits > 0,
        // Hardcoded flag to indicate to downstream systems that this went through the adapter
        V1_Metadata_Attached: true,
    };
}

/**
 * Helper to execute a promise-based action and optionally invoke a legacy callback.
 */
async function invokeWithLegacyCallback<T>(
    action: () => Promise<T>,
    suppressErrors: boolean,
    logger?: LegacyV1Logger,
    cb?: LegacyV1Callback<T>
): Promise<T | undefined> {
    try {
        const result = await action();
        if (cb) {
            // V1 callbacks usually invoked asynchronously via setImmediate or process.nextTick.
            // Using Promise.resolve().then() is the closest modern equivalent that works everywhere.
            Promise.resolve().then(() => cb(null, result));
        }
        return result;
    } catch (err) {
        const legacyErr = mapErrorToLegacy(err);
        if (logger) {
            logger.error("Legacy wrapper caught error from V2 client", {
                errorMessage: legacyErr.message,
                name: legacyErr.name
            });
        }
        
        if (cb) {
            Promise.resolve().then(() => cb(legacyErr));
        }
        
        if (suppressErrors) {
            if (logger) {
                logger.warn("Suppressing error due to suppressErrors flag in LegacyV1ClientOptions");
            }
            return undefined;
        }
        
        throw legacyErr;
    }
}

/* ==========================================================================
 * LEGACY CLIENT ADAPTER
 * ========================================================================== */

/**
 * A compatibility wrapper that exposes the old V1 client interface while
 * utilizing the new V2 SunbrookClient under the hood.
 * 
 * @deprecated Switch to SunbrookClient from "../client.js".
 */
export class SunbrookLegacyV1Client {
    private readonly v2Client: SunbrookClient;
    private readonly logger?: LegacyV1Logger;
    private readonly suppressErrors: boolean;

    /**
     * Initializes a new legacy compatibility adapter.
     * @param options Legacy configuration options.
     */
    constructor(options: LegacyV1ClientOptions) {
        if (!options.token) {
            throw new LegacyV1Error("A token is required to initialize the legacy client");
        }

        this.logger = options.logger;
        this.suppressErrors = options.suppressErrors ?? false;

        const v2Opts: ClientOptions = {
            apiKey: options.token,
        };

        if (options.endpointUrl) {
            v2Opts.baseUrl = options.endpointUrl;
        }
        if (options.retryPolicy) {
            v2Opts.retry = options.retryPolicy;
        }

        if (this.logger) {
            this.logger.debug("Initializing V2 client within legacy adapter", { 
                hasEndpoint: !!options.endpointUrl,
                hasRetryPolicy: !!options.retryPolicy
            });
        }

        this.v2Client = new SunbrookClient(v2Opts);
    }

    /**
     * Retrieves a list of catalog items, emulating the old V1 query interface.
     * 
     * FIXME: The underlying V2 client does not currently expose the next page cursor
     * in its return payload. It only returns an array of items. Legacy clients relying
     * on deep pagination via `startCursor` will need to manually construct the cursor
     * if they know the format. Currently, we just pass the cursor down and return the
     * mapped array. True automatic pagination is impossible without upstream changes.
     * 
     * @param query Options for limiting and cursoring.
     * @param cb Optional legacy callback.
     * @returns A promise resolving to an array of legacy catalog items.
     */
    public async getCatalogItems(
        query: LegacyV1QueryOptions = {},
        cb?: LegacyV1Callback<LegacyV1CatalogItem[]>
    ): Promise<LegacyV1CatalogItem[] | undefined> {
        return invokeWithLegacyCallback(
            async () => {
                if (this.logger) {
                    this.logger.debug("Calling getCatalogItems via legacy adapter");
                }

                const params: { limit?: number; cursor?: string } = {};
                if (query.maxResults) {
                    params.limit = query.maxResults;
                }
                if (query.startCursor) {
                    params.cursor = query.startCursor;
                }

                const rawItems = await this.v2Client.listCatalogItems(params);
                let mappedItems = rawItems.map(mapCatalogItemToLegacy);

                // The V1 API could filter out out-of-stock items server-side.
                // V2 does not have this capability currently, so we polyfill it client-side.
                if (query.includeDepleted === false) {
                    if (this.logger) {
                        this.logger.info("Applying client-side filter to remove depleted items");
                    }
                    mappedItems = mappedItems.filter(item => item.Is_Available);
                }

                return mappedItems;
            },
            this.suppressErrors,
            this.logger,
            cb
        );
    }

    /**
     * Polyfill for the legacy findItemBySku method, which was natively supported
     * by the V1 API but was removed in V2.
     * 
     * The V2 API only supports listing items, so this method fetches the first page
     * of items and scans client-side.
     * 
     * TODO: If the catalog grows large, this client-side scan will become a severe
     * performance bottleneck because we are only scanning the first page unless a
     * cursor is provided. We advise legacy consumers to migrate to V2 and cache
     * the catalog or wait for a proper search endpoint.
     * 
     * @param sku The SKU to search for.
     * @param cb Optional legacy callback.
     */
    public async findItemBySku(
        sku: string,
        cb?: LegacyV1Callback<LegacyV1CatalogItem | null>
    ): Promise<LegacyV1CatalogItem | null | undefined> {
        return invokeWithLegacyCallback(
            async () => {
                if (this.logger) {
                    this.logger.info("Polyfilling findItemBySku via list scan", { targetSku: sku });
                }

                // We request a slightly larger batch hoping the SKU is on the first page.
                const rawItems = await this.v2Client.listCatalogItems({ limit: 100 });
                const found = rawItems.find(item => item.sku === sku);

                if (!found) {
                    if (this.logger) {
                        this.logger.warn("SKU not found in the first catalog page scan", { targetSku: sku });
                    }
                    return null;
                }

                return mapCatalogItemToLegacy(found);
            },
            this.suppressErrors,
            this.logger,
            cb
        );
    }

    /**
     * Checks if a specific SKU has available units.
     * Returns a boolean instead of the full item.
     * 
     * @param sku The SKU to check.
     * @param cb Optional legacy callback.
     */
    public async checkAvailability(
        sku: string,
        cb?: LegacyV1Callback<boolean>
    ): Promise<boolean | undefined> {
        return invokeWithLegacyCallback(
            async () => {
                const item = await this.findItemBySku(sku);
                if (!item) {
                    // In V1, missing items were treated as unavailable rather than throwing.
                    return false;
                }
                return item.Is_Available;
            },
            this.suppressErrors,
            this.logger,
            cb
        );
    }

    /**
     * Exposes the underlying V2 client for consumers who want to gradually
     * migrate their codebase without managing two separate client instances.
     * 
     * @returns The configured V2 SunbrookClient.
     */
    public getRawV2Client(): SunbrookClient {
        return this.v2Client;
    }
}
