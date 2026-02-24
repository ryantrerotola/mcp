import { join } from "node:path";
import { loadAgentConfigs } from "./config/loader.js";
import { StateStore } from "./state/store.js";
import { Scheduler } from "./engine/scheduler.js";

const AGENTS_DIR = join(process.cwd(), "agents");
const STATE_FILE = join(process.cwd(), "data", "state.json");

async function main() {
  const runOnce = process.argv.includes("--once");

  console.log("=== Monitoring Agents ===\n");

  // Load agent configurations
  console.log(`Loading agents from: ${AGENTS_DIR}`);
  const configs = await loadAgentConfigs(AGENTS_DIR);

  if (configs.length === 0) {
    console.error("No valid agent configs found. Add YAML files to agents/");
    process.exit(1);
  }

  console.log(`Found ${configs.length} agent(s)\n`);

  // Initialize state store
  const store = new StateStore(STATE_FILE);
  await store.load();

  // Set up scheduler
  const scheduler = new Scheduler(store);
  for (const config of configs) {
    scheduler.register(config);
  }

  if (runOnce) {
    // Run all agents once and exit
    await scheduler.runAllOnce();
    console.log("\nDone.");
  } else {
    // Start cron-based scheduling
    scheduler.start();
    console.log("\nAgents running. Press Ctrl+C to stop.\n");

    // Graceful shutdown
    const shutdown = () => {
      console.log("\nShutting down...");
      scheduler.stop();
      process.exit(0);
    };
    process.on("SIGINT", shutdown);
    process.on("SIGTERM", shutdown);
  }
}

main().catch((err) => {
  console.error("Fatal error:", err);
  process.exit(1);
});
