import fs from "node:fs/promises";
import path from "node:path";
import { dataDir } from "./database.js";

await fs.rm(path.join(dataDir, "hotel.json"), { force: true });
console.log("Seed reset complete. The database will be recreated on next server start.");
