import "./../config/env.js";
import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import { emitKeypressEvents } from "node:readline";
import { createInterface } from "node:readline/promises";
import { stdin as input, stdout as output } from "node:process";
import User from "../models/User.js";

const prompt = createInterface({ input, output });

const readHiddenPassword = () =>
  new Promise((resolve, reject) => {
    if (!input.isTTY || typeof input.setRawMode !== "function") {
      reject(new Error("Run this command in an interactive terminal"));
      return;
    }

    output.write("New admin password (minimum 8 characters): ");
    emitKeypressEvents(input);
    input.setRawMode(true);

    let password = "";
    const cleanup = () => {
      input.off("keypress", onKeypress);
      input.setRawMode(false);
      output.write("\n");
    };
    const onKeypress = (character, key) => {
      if (key.ctrl && key.name === "c") {
        cleanup();
        reject(new Error("Password change cancelled"));
      } else if (key.name === "return" || key.name === "enter") {
        cleanup();
        resolve(password);
      } else if (key.name === "backspace") {
        password = Array.from(password).slice(0, -1).join("");
      } else if (character && !key.ctrl && !key.meta) {
        password += character;
      }
    };

    input.on("keypress", onKeypress);
    input.resume();
  });

const main = async () => {
  if (!process.env.MONGO_URI) {
    throw new Error("MONGO_URI is not set in backend/.env");
  }

  const email = (await prompt.question("Admin email: ")).trim().toLowerCase();
  if (!email) {
    throw new Error("Admin email is required");
  }

  prompt.close();
  const password = await readHiddenPassword();
  if (password.length < 8) {
    throw new Error("Password must be at least 8 characters");
  }

  await mongoose.connect(process.env.MONGO_URI);

  const escapedEmail = email.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const user = await User.findOne({
    email: new RegExp(`^${escapedEmail}$`, "i"),
    role: "admin",
  });
  if (!user) {
    throw new Error(`No admin account found for ${email}`);
  }

  user.password = await bcrypt.hash(password, 10);
  await user.save();
  console.log(`Password updated for admin ${email}`);
};

main()
  .catch((error) => {
    console.error(`Admin password reset failed: ${error.message}`);
    process.exitCode = 1;
  })
  .finally(async () => {
    prompt.close();
    if (mongoose.connection.readyState !== 0) {
      await mongoose.disconnect();
    }
  });
