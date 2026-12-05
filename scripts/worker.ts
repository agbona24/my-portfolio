// Long-running worker: runs the orchestrator every minute and processes jobs continuously.
// Usage: npm run crm:worker   (loads .env via scripts/load-env)
import "./load-env";
import { hostname } from "os";
import { orchestratorTick } from "../lib/crm/agents/orchestrator";
import { processJobs } from "../lib/crm/dispatcher";

const id = `worker:${hostname()}:${process.pid}`;
let stopping = false;
process.on("SIGINT", () => (stopping = true));
process.on("SIGTERM", () => (stopping = true));

async function main() {
  console.log(`[${id}] started`);
  let lastTick = 0;
  while (!stopping) {
    try {
      if (Date.now() - lastTick > 60_000) {
        const t = await orchestratorTick();
        lastTick = Date.now();
        if (t.queued || t.recovered) console.log(`[tick] state=${t.state} queued=${t.queued} recovered=${t.recovered}`);
      }
      const ran = await processJobs(id, 55_000);
      if (ran) console.log(`[jobs] ran ${ran}`);
      else await new Promise((r) => setTimeout(r, 5_000));
    } catch (e) {
      console.error("[worker] error", e);
      await new Promise((r) => setTimeout(r, 15_000));
    }
  }
  console.log(`[${id}] stopped`);
  process.exit(0);
}
main();
