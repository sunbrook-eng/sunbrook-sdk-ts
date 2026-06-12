/**
 * @fileoverview Middleware chain architecture for Sunbrook SDK HTTP requests.
 * 
 * This module provides a composable middleware pattern (similar to Koa or Redux)
 * allowing consumers and internal SDK components to hook into the request/response
 * lifecycle. This is primarily used for cross-cutting concerns such as request ID
 * generation, logging, execution timing, and centralized error normalization.
 */

// -----------------------------------------------------------------------------
// Core Types & Interfaces
// -----------------------------------------------------------------------------

/**
 * Metadata context passed along the middleware chain.
 * Middlewares can mutate this context to share data (e.g., timings, identifiers).
 */
export interface MiddlewareContext {
  /** A unique identifier for the current request execution. */
  requestId?: string;
  /** High-resolution timestamp representing when the request started. */
  startTimeMs?: number;
  /** High-resolution timestamp representing when the request completed. */
  endTimeMs?: number;
  /** Total duration of the middleware execution in milliseconds. */
  durationMs?: number;
  /** Extensible dictionary for custom middleware metadata. */
  metadata: Record<string, unknown>;
}

/**
 * A function that proceeds to the next middleware in the chain, or executes
 * the terminal fetch operation if this is the last middleware.
 */
export type NextMiddleware = (req: Request) => Promise<Response>;

/**
 * A middleware function capable of intercepting, modifying, or bypassing
 * HTTP requests and responses.
 */
export type Middleware = (
  req: Request,
  next: NextMiddleware,
  ctx: MiddlewareContext
) => Promise<Response>;

// -----------------------------------------------------------------------------
// Error Hierarchy
// -----------------------------------------------------------------------------

/**
 * Base error class for all Sunbrook SDK operational errors.
 */
export abstract class SunbrookError extends Error {
  public readonly isSunbrookError = true;

  constructor(message: string) {
    super(message);
    this.name = this.constructor.name;
    // Restore prototype chain for instanceof checks
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

/**
 * Thrown when the SDK fails to construct a request or encounters a local
 * environmental issue prior to establishing a network connection.
 */
export class SunbrookClientError extends SunbrookError {
  constructor(message: string, public readonly cause?: unknown) {
    super(message);
  }
}

/**
 * Thrown when the network request fails entirely (e.g., DNS resolution failed,
 * connection refused, or the request was aborted).
 */
export class SunbrookNetworkError extends SunbrookError {
  constructor(message: string, public readonly originalError?: Error) {
    super(message);
  }
}

/**
 * Thrown when the Sunbrook API responds with a non-success HTTP status code.
 * Normalizes the error response body into structured fields.
 */
export class SunbrookApiError extends SunbrookError {
  public readonly status: number;
  public readonly requestId?: string;
  public readonly rawBody?: unknown;
  public readonly headers: Record<string, string>;

  constructor(
    message: string,
    status: number,
    headers: Record<string, string>,
    rawBody?: unknown,
    requestId?: string
  ) {
    super(message);
    this.status = status;
    this.headers = headers;
    this.rawBody = rawBody;
    this.requestId = requestId;
  }
}

/**
 * Type guard to safely check if an unknown error is a Sunbrook API Error.
 */
export function isSunbrookApiError(error: unknown): error is SunbrookApiError {
  return error instanceof SunbrookApiError;
}

// -----------------------------------------------------------------------------
// Middleware Pipeline Engine
// -----------------------------------------------------------------------------

/**
 * Chains multiple middleware functions together and coordinates execution.
 */
export class MiddlewarePipeline {
  private readonly middlewares: Middleware[] = [];

  /**
   * Appends a new middleware to the end of the chain.
   */
  public use(mw: Middleware): this {
    if (typeof mw !== "function") {
      throw new SunbrookClientError("Middleware must be a function.");
    }
    this.middlewares.push(mw);
    return this;
  }

  /**
   * Executes the pipeline against a given request and a terminal handler.
   * 
   * @param req The initial HTTP Request object.
   * @param terminal The final handler that executes the actual network fetch.
   * @returns A promise resolving to the final HTTP Response.
   */
  public async execute(req: Request, terminal: NextMiddleware): Promise<Response> {
    const ctx: MiddlewareContext = { metadata: {} };
    let lastCalledIndex = -1;

    const dispatch = async (index: number, currentReq: Request): Promise<Response> => {
      if (index <= lastCalledIndex) {
        throw new SunbrookClientError("next() called multiple times within the same middleware.");
      }
      lastCalledIndex = index;

      if (index === this.middlewares.length) {
        // Reached the end of the pipeline, invoke the terminal operation
        return terminal(currentReq);
      }

      const middleware = this.middlewares[index];
      try {
        return await middleware(
          currentReq,
          (nextReq: Request) => dispatch(index + 1, nextReq),
          ctx
        );
      } catch (err) {
        // Ensure unknown errors thrown by middleware or terminal are wrapped
        // if they haven't been normalized yet.
        if (err instanceof SunbrookError) {
          throw err;
        }
        throw new SunbrookClientError("Unhandled exception in middleware pipeline", err);
      }
    };

    return dispatch(0, req);
  }
}

// -----------------------------------------------------------------------------
// Standard Middleware Implementations
// -----------------------------------------------------------------------------

/**
 * Middleware: Request ID Injection
 * 
 * Ensures every request has a unique identifier attached to the `X-Request-Id` header.
 * This ID is also stored in the middleware context for subsequent middlewares to use.
 */
export function requestIdMiddleware(): Middleware {
  return async (req, next, ctx) => {
    let requestId = req.headers.get("X-Request-Id") ?? req.headers.get("x-request-id");
    
    if (!requestId) {
      // Use crypto.randomUUID if available, fallback to Math.random
      if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
        requestId = crypto.randomUUID();
      } else {
        requestId = `req-${Math.random().toString(36).substring(2, 15)}`;
      }
      req.headers.set("X-Request-Id", requestId);
    }

    ctx.requestId = requestId;
    
    // We must clone the request because headers might have been modified,
    // though native Request headers mutation depends on Request mode.
    // To be safe and compliant with all fetch polyfills, creating a new Request is best.
    const newReq = new Request(req, {
      headers: req.headers
    });

    return next(newReq);
  };
}

/**
 * Middleware: Execution Timing
 * 
 * Captures high-resolution timings for the request lifecycle.
 */
export function timingMiddleware(): Middleware {
  return async (req, next, ctx) => {
    // FIXME: performance.now() is preferable for accurate sub-millisecond 
    // timings, but Date.now() is more universally available without imports.
    // Consider injecting a timing provider for better accuracy.
    ctx.startTimeMs = Date.now();
    
    try {
      const response = await next(req);
      return response;
    } finally {
      ctx.endTimeMs = Date.now();
      ctx.durationMs = ctx.endTimeMs - (ctx.startTimeMs ?? ctx.endTimeMs);
    }
  };
}

export interface Logger {
  debug(message: string, meta?: Record<string, unknown>): void;
  info(message: string, meta?: Record<string, unknown>): void;
  warn(message: string, meta?: Record<string, unknown>): void;
  error(message: string, meta?: Record<string, unknown>): void;
}

/**
 * Helper to safely extract and redact headers for logging.
 */
function redactHeaders(headers: Headers): Record<string, string> {
  const redacted: Record<string, string> = {};
  headers.forEach((value, key) => {
    const lowerKey = key.toLowerCase();
    if (lowerKey === "authorization" || lowerKey === "cookie" || lowerKey === "set-cookie") {
      redacted[key] = "[REDACTED]";
    } else {
      redacted[key] = value;
    }
  });
  return redacted;
}

/**
 * Middleware: Logging
 * 
 * Logs outgoing requests and incoming responses. Redacts sensitive headers.
 * 
 * @param logger The logger instance to use.
 */
export function loggingMiddleware(logger: Logger): Middleware {
  return async (req, next, ctx) => {
    const url = req.url;
    const method = req.method;
    const reqId = ctx.requestId ?? "unknown";

    logger.debug(`[${reqId}] Outgoing request`, {
      method,
      url,
      headers: redactHeaders(req.headers),
    });

    try {
      const response = await next(req);
      
      const logFn = response.ok ? logger.info : logger.warn;
      logFn.call(logger, `[${reqId}] Received response`, {
        method,
        url,
        status: response.status,
        durationMs: ctx.durationMs,
        headers: redactHeaders(response.headers),
      });

      return response;
    } catch (err) {
      logger.error(`[${reqId}] Request failed`, {
        method,
        url,
        durationMs: ctx.durationMs,
        error: err instanceof Error ? err.message : String(err),
      });
      throw err;
    }
  };
}

/**
 * Middleware: Error Normalization
 * 
 * Intercepts network-level errors and non-2xx HTTP responses, normalizing them
 * into typed Sunbrook SDK errors (e.g., SunbrookApiError).
 */
export function errorNormalizationMiddleware(): Middleware {
  return async (req, next, ctx) => {
    let response: Response;
    
    try {
      response = await next(req);
    } catch (err) {
      // If the error is already a normalized SunbrookError, bubble it up.
      if (err instanceof SunbrookError) {
        throw err;
      }
      
      // Handle native DOMExceptions (like AbortError) or TypeErrors from fetch
      const message = err instanceof Error ? err.message : "Unknown network error occurred";
      throw new SunbrookNetworkError(
        `Network request failed: ${message}`,
        err instanceof Error ? err : undefined
      );
    }

    if (response.ok) {
      return response;
    }

    // Response is not OK (status outside 200-299 range)
    // Extract body and headers for the error instance.
    const responseHeaders: Record<string, string> = {};
    response.headers.forEach((val, key) => {
      responseHeaders[key] = val;
    });

    let rawBody: unknown = undefined;
    
    // TODO: Support reading non-JSON error payloads safely.
    // FIXME: The cloning of responses here can be memory intensive for large payloads.
    // We should consider checking the Content-Length or Content-Type first.
    const contentType = response.headers.get("content-type") ?? "";
    if (contentType.includes("application/json")) {
      try {
        const clonedRes = response.clone();
        rawBody = await clonedRes.json();
      } catch (parseErr) {
        // Silently ignore parse errors for the body, rawBody remains undefined
      }
    } else {
      try {
        const clonedRes = response.clone();
        rawBody = await clonedRes.text();
      } catch (parseErr) {
        // Silently ignore parse errors
      }
    }

    const errorMsg = `Sunbrook API responded with status ${response.status} ${response.statusText}`;
    throw new SunbrookApiError(
      errorMsg,
      response.status,
      responseHeaders,
      rawBody,
      ctx.requestId
    );
  };
}

// -----------------------------------------------------------------------------
// Legacy Support
// -----------------------------------------------------------------------------

/**
 * Legacy request interceptor interface from v1.x of the SDK.
 * 
 * @deprecated Use the new `Middleware` pipeline architecture instead.
 * This interface is retained strictly for backwards compatibility with older 
 * client initializations and will be removed in v3.0.
 */
export interface LegacyRequestInterceptor {
  /** Called before the request is dispatched. */
  beforeRequest?: (req: Request) => Request | Promise<Request>;
  /** Called after a successful response is received. */
  afterResponse?: (res: Response) => Response | Promise<Response>;
  /** Called when a network error occurs. */
  onError?: (err: Error) => void;
}

/**
 * Adapter function to convert a deprecated LegacyRequestInterceptor into a 
 * modern Middleware function.
 * 
 * @param interceptor The legacy interceptor object.
 * @returns A compatible Middleware function.
 */
export function adaptLegacyInterceptor(interceptor: LegacyRequestInterceptor): Middleware {
  return async (req, next) => {
    let currentReq = req;

    if (typeof interceptor.beforeRequest === "function") {
      try {
        currentReq = await interceptor.beforeRequest(currentReq);
      } catch (err) {
        const error = err instanceof Error ? err : new Error(String(err));
        if (typeof interceptor.onError === "function") {
          interceptor.onError(error);
        }
        throw error;
      }
    }

    let response: Response;
    try {
      response = await next(currentReq);
    } catch (err) {
      const error = err instanceof Error ? err : new Error(String(err));
      if (typeof interceptor.onError === "function") {
        interceptor.onError(error);
      }
      throw error;
    }

    if (typeof interceptor.afterResponse === "function") {
      try {
        response = await interceptor.afterResponse(response);
      } catch (err) {
        const error = err instanceof Error ? err : new Error(String(err));
        if (typeof interceptor.onError === "function") {
          interceptor.onError(error);
        }
        throw error;
      }
    }

    return response;
  };
}
