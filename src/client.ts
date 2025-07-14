import { computeBackoffMs, type RetryPolicy } from "./retries.js";

export interface ClientOptions {
  apiKey: string;
  baseUrl?: string;
  timeoutMs?: number;
  retry?: RetryPolicy;
}

export interface CatalogItem {
  sku: string;
  title: string;
  availableUnits: number;
}

export class SunbrookClient {
  private readonly baseUrl: string;
  private readonly apiKey: string;
  private readonly timeoutMs: number;
  private readonly retry: RetryPolicy;

  constructor(opts: ClientOptions) {
    this.baseUrl = (opts.baseUrl ?? "https://api.sunbrook.example/v1").replace(/\/$/, "");
    this.apiKey = opts.apiKey;
    this.timeoutMs = opts.timeoutMs ?? 8000;
    this.retry = opts.retry ?? { maxAttempts: 3, baseDelayMs: 200, maxDelayMs: 4000 };
  }

  async listCatalogItems(params: { limit?: number; cursor?: string } = {}): Promise<CatalogItem[]> {
    const qs = new URLSearchParams();
    if (params.limit) qs.set("limit", String(params.limit));
    if (params.cursor) qs.set("cursor", params.cursor);
    const url = `${this.baseUrl}/catalog/items?${qs.toString()}`;
    for (let attempt = 1; attempt <= this.retry.maxAttempts; attempt++) {
      const res = await fetch(url, {
        headers: { Authorization: `Bearer ${this.apiKey}`, Accept: "application/json" },
        signal: AbortSignal.timeout(this.timeoutMs),
      });
      if (res.ok) return (await res.json()) as CatalogItem[];
      if (res.status < 500 || attempt === this.retry.maxAttempts) {
        throw new Error(`Sunbrook API error ${res.status}`);
      }
      await new Promise((r) => setTimeout(r, computeBackoffMs(attempt, this.retry)));
    }
    return [];
  }
}
