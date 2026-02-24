import * as cheerio from "cheerio";
import type { WebPageSource } from "../config/schema.js";
import type { FetchedContent, SourceAdapter } from "./types.js";

export class WebPageAdapter implements SourceAdapter {
  constructor(private config: WebPageSource) {}

  async fetch(): Promise<FetchedContent> {
    const response = await globalThis.fetch(this.config.url, {
      headers: {
        "User-Agent": "MonitoringAgent/0.1",
        ...this.config.headers,
      },
    });

    if (!response.ok) {
      throw new Error(
        `HTTP ${response.status} fetching ${this.config.url}: ${response.statusText}`
      );
    }

    const html = await response.text();
    let text: string;

    if (this.config.selector) {
      const $ = cheerio.load(html);
      const selected = $(this.config.selector);
      text = selected
        .map((_, el) => $(el).text().trim())
        .get()
        .join("\n");

      if (!text) {
        text = `[No content matched selector: ${this.config.selector}]`;
      }
    } else {
      // Extract text content, stripping scripts/styles
      const $ = cheerio.load(html);
      $("script, style, nav, footer, header").remove();
      text = $("body").text().replace(/\s+/g, " ").trim();
    }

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
