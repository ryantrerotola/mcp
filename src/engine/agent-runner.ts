import type { AgentConfig } from "../config/schema.js";
import { createSourceAdapter } from "../sources/index.js";
import { analyzeContent } from "../analysis/claude.js";
import { sendEmailNotification } from "../notifications/email.js";
import type { StateStore } from "../state/store.js";

export interface RunResult {
  agentName: string;
  success: boolean;
  contentChanged: boolean;
  notified: boolean;
  error?: string;
  summary?: string;
}

export async function runAgent(
  config: AgentConfig,
  store: StateStore
): Promise<RunResult> {
  const log = (msg: string) =>
    console.log(`[${config.name}] ${msg}`);

  try {
    // 1. Check guardrails: allowed domains
    if (config.guardrails.allowedDomains?.length) {
      const url = new URL(config.source.url);
      const allowed = config.guardrails.allowedDomains.some((d) =>
        url.hostname.endsWith(d)
      );
      if (!allowed) {
        return {
          agentName: config.name,
          success: false,
          contentChanged: false,
          notified: false,
          error: `Domain ${url.hostname} not in allowed list`,
        };
      }
    }

    // 2. Fetch content
    log("Fetching content...");
    const adapter = createSourceAdapter(config.source);
    const content = await adapter.fetch();

    // 3. Check guardrails: blocked keywords
    if (config.guardrails.blockedKeywords?.length) {
      const lower = content.text.toLowerCase();
      for (const keyword of config.guardrails.blockedKeywords) {
        if (lower.includes(keyword.toLowerCase())) {
          log(`Blocked keyword found: "${keyword}". Skipping analysis.`);
          store.updateAgentState(config.name, content.text, false);
          await store.save();
          return {
            agentName: config.name,
            success: true,
            contentChanged: false,
            notified: false,
            summary: `Blocked keyword "${keyword}" found, skipped`,
          };
        }
      }
    }

    // 4. Check if content changed
    const changed = store.hasContentChanged(config.name, content.text);
    if (!changed) {
      log("Content unchanged, skipping analysis.");
      store.updateAgentState(config.name, content.text, false);
      await store.save();
      return {
        agentName: config.name,
        success: true,
        contentChanged: false,
        notified: false,
        summary: "No changes detected",
      };
    }

    // 5. Analyze with Claude
    log("Content changed, analyzing with Claude...");
    const previousContent = store.getAgentState(config.name).lastContent;
    const analysis = await analyzeContent(config, content, previousContent);

    log(
      `Analysis: shouldNotify=${analysis.shouldNotify}, confidence=${analysis.confidence}`
    );

    // 6. Notify if warranted
    let notified = false;
    if (analysis.shouldNotify) {
      log("Sending notifications...");
      for (const notification of config.notifications) {
        try {
          if (notification.type === "email") {
            await sendEmailNotification(
              notification,
              config.name,
              analysis,
              content.sourceUrl
            );
            log(`Email sent to ${notification.to}`);
          }
          notified = true;
        } catch (err) {
          log(
            `Notification error: ${err instanceof Error ? err.message : String(err)}`
          );
        }
      }
    }

    // 7. Update state
    store.updateAgentState(config.name, content.text, notified);
    await store.save();

    return {
      agentName: config.name,
      success: true,
      contentChanged: true,
      notified,
      summary: analysis.summary,
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    log(`Error: ${message}`);
    return {
      agentName: config.name,
      success: false,
      contentChanged: false,
      notified: false,
      error: message,
    };
  }
}
