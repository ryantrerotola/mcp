import Parser from "rss-parser";
import type { RssSource } from "../config/schema.js";
import type { FetchedContent, SourceAdapter } from "./types.js";

const parser = new Parser();

export class RssAdapter implements SourceAdapter {
  constructor(private config: RssSource) {}

  async fetch(): Promise<FetchedContent> {
    const feed = await parser.parseURL(this.config.url);

    const items = feed.items.slice(0, this.config.maxItems).map((item) => ({
      title: item.title ?? "(no title)",
      link: item.link ?? "",
      date: item.pubDate ?? item.isoDate ?? "",
      summary:
        item.contentSnippet?.slice(0, 500) ??
        item.content?.slice(0, 500) ??
        "",
    }));

    const text = items
      .map(
        (item, i) =>
          `[${i + 1}] ${item.title}\n    Link: ${item.link}\n    Date: ${item.date}\n    ${item.summary}`
      )
      .join("\n\n");

    return {
      text: `Feed: ${feed.title ?? this.config.url}\n\n${text}`,
      sourceUrl: this.config.url,
      fetchedAt: new Date(),
      metadata: {
        feedTitle: feed.title,
        itemCount: items.length,
      },
    };
  }
}
