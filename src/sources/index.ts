import type { Source } from "../config/schema.js";
import type { SourceAdapter } from "./types.js";
import { WebPageAdapter } from "./web-page.js";
import { ApiAdapter } from "./api.js";
import { RssAdapter } from "./rss.js";

export function createSourceAdapter(source: Source): SourceAdapter {
  switch (source.type) {
    case "web-page":
      return new WebPageAdapter(source);
    case "api":
      return new ApiAdapter(source);
    case "rss":
      return new RssAdapter(source);
  }
}

export type { FetchedContent, SourceAdapter } from "./types.js";
