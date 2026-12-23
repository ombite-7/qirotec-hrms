// DANGER: Deletes ALL data in the database, then creates one fresh admin.
// Usage: npm run db:reset   (interactive terminal required)
import "../config/env.js";
import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import { createInterface } from "node:readline/promises";
import { stdin as input, stdout as output } from "node:process";
import User from "../models/User.js";

const prompt = createInterface({ input, output });

const main = async () => {
  if (!process.env.MONGO_URI) {
    throw new Error("MONGO_URI is not set in backend/.env");
  }

  await mongoose.connect(process.env.MONGO_URI);
  const db = mongoose.connection.db;
  const dbName = db.databaseName;
  const host = mongoose.connection.host;
  const collections = await db.listCollections({}, { nameOnly: true }).toArray();

  console.log("\n================ DANGER ================");
  console.log(`Host:     ${host}`);
  console.log(`Database: ${dbName}`);
  console.log("Collections that will be EMPTIED:");
  for (const { name } of collections) {
    const count = await db.collection(name).countDocuments();
    console.log(`  - ${name} (${count} documents)`);
  }
  console.log("This CANNOT be undone. Take a backup first (mongodump).");
  console.log("========================================\n");

  const confirm = (await prompt.question(`Type the database name "${dbName}" to confirm: `)).trim();
  if (confirm !== dbName) {
    throw new Error("Confirmation did not match. Nothing was deleted.");
  }

  const name = (await prompt.question("New admin name: ")).trim();
  const email = (await prompt.question("New admin email: ")).trim().toLowerCase();
  const password = await prompt.question("New admin password (min 8 chars, input visible): ");

  if (!name || !email || !password) throw new Error("Name, email, and password are required");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error("Enter a valid email address");
  if (password.length < 8) throw new Error("Password must be at least 8 characters");

  // Empty every collection (keeps indexes intact)
  for (const { name: collName } of collections) {
    if (collName.startsWith("system.")) continue;
    const { deletedCount } = await db.collection(collName).deleteMany({});
    console.log(`Cleared ${collName}: ${deletedCount} deleted`);
  }

  const hashedPassword = await bcrypt.hash(password, 10);
  await User.create({ name, email, password: hashedPassword, role: "admin" });

  console.log(`\nDone. Database wiped. Admin created: ${email}`);
};

main()
  .catch((error) => {
    console.error(`Reset failed: ${error.message}`);
    process.exitCode = 1;
  })
  .finally(async () => {
    prompt.close();
    if (mongoose.connection.readyState !== 0) await mongoose.disconnect();
  });
