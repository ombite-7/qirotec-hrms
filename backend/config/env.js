import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const backendRoot = path.resolve(__dirname, "..");

const isProduction = process.env.NODE_ENV === "production";
const devEnvPath = path.join(backendRoot, ".env.development");
const defaultEnvPath = path.join(backendRoot, ".env");

// In non-production runs, prefer .env.development so local dev never picks up production .env credentials.
const envPath = !isProduction && fs.existsSync(devEnvPath) ? devEnvPath : defaultEnvPath;

dotenv.config({ path: envPath });
