import { readFile, writeFile, mkdir } from "node:fs/promises";
import { join, dirname } from "node:path";
import { createHash } from "node:crypto";

export interface AgentState {
  lastContent: string | null;
  lastContentHash: string | null;
  lastRunAt: string | null;
  lastNotifiedAt: string | null;
  runCount: number;
  notifyCount: number;
}

interface StoreData {
  agents: Record<string, AgentState>;
}

const DEFAULT_STATE: AgentState = {
  lastContent: null,
  lastContentHash: null,
  lastRunAt: null,
  lastNotifiedAt: null,
  runCount: 0,
  notifyCount: 0,
};

export class StateStore {
  private data: StoreData = { agents: {} };
  private dirty = false;

  constructor(private filePath: string) {}

  async load(): Promise<void> {
    try {
      const raw = await readFile(this.filePath, "utf-8");
      this.data = JSON.parse(raw);
    } catch {
      this.data = { agents: {} };
    }
  }

  async save(): Promise<void> {
    if (!this.dirty) return;
    await mkdir(dirname(this.filePath), { recursive: true });
    await writeFile(this.filePath, JSON.stringify(this.data, null, 2));
    this.dirty = false;
  }

  getAgentState(agentName: string): AgentState {
    return this.data.agents[agentName] ?? { ...DEFAULT_STATE };
  }

  updateAgentState(
    agentName: string,
    content: string,
    notified: boolean
  ): void {
    const current = this.getAgentState(agentName);
    const hash = createHash("sha256").update(content).digest("hex");

    this.data.agents[agentName] = {
      lastContent: content.slice(0, 10_000), // cap stored content
      lastContentHash: hash,
      lastRunAt: new Date().toISOString(),
      lastNotifiedAt: notified
        ? new Date().toISOString()
        : current.lastNotifiedAt,
      runCount: current.runCount + 1,
      notifyCount: current.notifyCount + (notified ? 1 : 0),
    };
    this.dirty = true;
  }

  hasContentChanged(agentName: string, newContent: string): boolean {
    const state = this.getAgentState(agentName);
    if (!state.lastContentHash) return true;
    const newHash = createHash("sha256").update(newContent).digest("hex");
    return newHash !== state.lastContentHash;
  }
}
