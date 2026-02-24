import type { ApiSource } from "../config/schema.js";
import type { FetchedContent, SourceAdapter } from "./types.js";

export class ApiAdapter implements SourceAdapter {
  constructor(private config: ApiSource) {}

  async fetch(): Promise<FetchedContent> {
    const init: RequestInit = {
      method: this.config.method,
      headers: {
        Accept: "application/json",
        ...this.config.headers,
      },
    };

    if (this.config.body && this.config.method === "POST") {
      init.body = JSON.stringify(this.config.body);
      (init.headers as Record<string, string>)["Content-Type"] =
        "application/json";
    }

    const response = await globalThis.fetch(this.config.url, init);

    if (!response.ok) {
      throw new Error(
        `HTTP ${response.status} fetching ${this.config.url}: ${response.statusText}`
      );
    }

    const data = await response.json();
    const text = JSON.stringify(data, null, 2);

    return {
      text,
      sourceUrl: this.config.url,
      fetchedAt: new Date(),
      metadata: {
        status: response.status,
        contentType: response.headers.get("content-type"),
      },
    };
  }
}
