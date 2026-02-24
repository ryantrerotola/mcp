import { readdir, readFile } from "node:fs/promises";
import { join, extname } from "node:path";
import { parse as parseYaml } from "yaml";
import { AgentConfigSchema, type AgentConfig } from "./schema.js";

export async function loadAgentConfigs(
  directory: string
): Promise<AgentConfig[]> {
  const entries = await readdir(directory);
  const configs: AgentConfig[] = [];

  for (const entry of entries) {
    const ext = extname(entry);
    if (ext !== ".yaml" && ext !== ".yml") continue;

    const filePath = join(directory, entry);
    const raw = await readFile(filePath, "utf-8");
    const parsed = parseYaml(raw);
    const result = AgentConfigSchema.safeParse(parsed);

    if (!result.success) {
      console.error(`Invalid config in ${entry}:`, result.error.format());
      continue;
    }

    configs.push(result.data);
  }

  return configs;
}
