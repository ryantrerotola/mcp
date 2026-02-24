export interface FetchedContent {
  /** Raw text content from the source */
  text: string;
  /** Where the content came from */
  sourceUrl: string;
  /** When it was fetched */
  fetchedAt: Date;
  /** Optional metadata (headers, status codes, etc.) */
  metadata?: Record<string, unknown>;
}

export interface SourceAdapter {
  fetch(): Promise<FetchedContent>;
}
