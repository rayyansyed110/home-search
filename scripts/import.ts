/** First full import. Run from a computer because it can take hours: npm run mls:import. Safe to stop and rerun. */
import "dotenv/config";
import { syncMls } from "../src/lib/mlsgrid";

(async () => {
  for (;;) {
    const r = await syncMls({ maxSeconds: 300, log: true });
    console.log(r);
    if (r.status === "off") console.log("Set MLSGRID_TOKEN in .env first.");
    if (r.status === "busy") console.log("Another sync is running. Try again in 10 minutes.");
    if (r.status !== "more") process.exit(r.status === "done" ? 0 : 1);
  }
})().catch((e) => { console.error(e); process.exit(1); });
