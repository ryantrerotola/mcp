import Anthropic from "@anthropic-ai/sdk";
import type { AgentConfig } from "../config/schema.js";
import type { FetchedContent } from "../sources/types.js";

export interface AnalysisResult {
  shouldNotify: boolean;
  summary: string;
  details: string;
  confidence: "high" | "medium" | "low";
}

const client = new Anthropic();

export async function analyzeContent(
  config: AgentConfig,
  content: FetchedContent,
  previousContent: string | null
): Promise<AnalysisResult> {
  let truncatedText = content.text;
  if (truncatedText.length > config.guardrails.maxContentLength) {
    truncatedText =
      truncatedText.slice(0, config.guardrails.maxContentLength) +
      "\n\n[Content truncated]";
  }

  const systemPrompt = `You are an autonomous monitoring agent named "${config.name}".
Your job is to analyze fetched content and determine if the user should be notified.

You must respond with valid JSON matching this schema:
{
  "shouldNotify": boolean,   // true if this warrants a notification
  "summary": string,         // one-line summary suitable for an email subject
  "details": string,         // detailed explanation of what you found
  "confidence": "high" | "medium" | "low"  // how confident you are this is noteworthy
}

Guidelines:
- Only set shouldNotify to true if the content genuinely matches the user's monitoring criteria.
- Avoid false positives. When in doubt, set shouldNotify to false but explain what you see.
- If previous content is provided, focus on what has CHANGED.
- Be concise but thorough in your details.`;

  const userMessage = `## Agent Instructions

${config.prompt}

## Fetched Content

Source: ${content.sourceUrl}
Fetched at: ${content.fetchedAt.toISOString()}

${truncatedText}

${
  previousContent
    ? `## Previous Content (for comparison)\n\n${previousContent.slice(0, 10_000)}`
    : "## Note: This is the first time this source has been checked."
}

Analyze this content according to your instructions and respond with JSON.`;

  const response = await client.messages.create({
    model: "claude-sonnet-4-20250514",
    max_tokens: 1024,
    system: systemPrompt,
    messages: [{ role: "user", content: userMessage }],
  });

  const text =
    response.content[0].type === "text" ? response.content[0].text : "";

  // Extract JSON from the response (handle markdown code blocks)
  const jsonMatch = text.match(/\{[\s\S]*\}/);
  if (!jsonMatch) {
    return {
      shouldNotify: false,
      summary: "Failed to parse analysis",
      details: `Claude response did not contain valid JSON: ${text.slice(0, 200)}`,
      confidence: "low",
    };
  }

  try {
    const parsed = JSON.parse(jsonMatch[0]);
    return {
      shouldNotify: Boolean(parsed.shouldNotify),
      summary: String(parsed.summary ?? ""),
      details: String(parsed.details ?? ""),
      confidence: ["high", "medium", "low"].includes(parsed.confidence)
        ? parsed.confidence
        : "low",
    };
  } catch {
    return {
      shouldNotify: false,
      summary: "Failed to parse analysis",
      details: `JSON parse error from Claude response: ${text.slice(0, 200)}`,
      confidence: "low",
    };
  }
}
