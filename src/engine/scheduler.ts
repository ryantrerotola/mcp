import cron from "node-cron";
import type { AgentConfig } from "../config/schema.js";
import type { StateStore } from "../state/store.js";
import { runAgent } from "./agent-runner.js";

interface ScheduledAgent {
  config: AgentConfig;
  task: cron.ScheduledTask;
}

export class Scheduler {
  private agents: ScheduledAgent[] = [];
  private running = false;

  constructor(private store: StateStore) {}

  register(config: AgentConfig): void {
    if (!config.enabled) {
      console.log(`[scheduler] Skipping disabled agent: ${config.name}`);
      return;
    }

    if (!cron.validate(config.schedule)) {
      console.error(
        `[scheduler] Invalid cron schedule for ${config.name}: ${config.schedule}`
      );
      return;
    }

    const task = cron.schedule(
      config.schedule,
      async () => {
        console.log(
          `\n[scheduler] Running agent: ${config.name} (${new Date().toISOString()})`
        );
        const result = await runAgent(config, this.store);
        console.log(
          `[scheduler] ${config.name} finished: ${result.success ? "OK" : "FAIL"}${result.summary ? ` — ${result.summary}` : ""}${result.error ? ` — ${result.error}` : ""}`
        );
      },
      { scheduled: false }
    );

    this.agents.push({ config, task });
    console.log(
      `[scheduler] Registered agent: ${config.name} (${config.schedule})`
    );
  }

  start(): void {
    if (this.running) return;
    this.running = true;
    console.log(`[scheduler] Starting ${this.agents.length} agent(s)...`);
    for (const agent of this.agents) {
      agent.task.start();
    }
  }

  stop(): void {
    if (!this.running) return;
    this.running = false;
    console.log("[scheduler] Stopping all agents...");
    for (const agent of this.agents) {
      agent.task.stop();
    }
  }

  /** Run all agents once immediately (useful for testing) */
  async runAllOnce(): Promise<void> {
    console.log(
      `[scheduler] Running all ${this.agents.length} agent(s) once...`
    );
    for (const agent of this.agents) {
      console.log(`\n[scheduler] Running: ${agent.config.name}`);
      const result = await runAgent(agent.config, this.store);
      console.log(
        `[scheduler] ${agent.config.name}: ${result.success ? "OK" : "FAIL"}${result.summary ? ` — ${result.summary}` : ""}${result.error ? ` — ${result.error}` : ""}`
      );
    }
  }
}
