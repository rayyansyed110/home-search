/** npm run db:sample */
import "dotenv/config";
(async () => { await (await import("./sample-data")).addSamples(); process.exit(0); })().catch((e) => { console.error(e.message); process.exit(1); });
