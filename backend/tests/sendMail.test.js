import assert from "node:assert/strict";
import test from "node:test";
import { getTransporter } from "../config/nodemailer.js";
import { sendMail } from "../utils/sendMail.js";

const testMailUser = process.env.MAIL_USER || "test@example.com";
const testMailPassword = process.env.MAIL_PASS || "test-password";
process.env.MAIL_USER = testMailUser;
process.env.MAIL_PASS = testMailPassword;

test("sendMail reports missing SMTP credentials before attempting delivery", async () => {
  process.env.MAIL_USER = "";
  process.env.MAIL_PASS = "";

  try {
    await assert.rejects(
      sendMail("candidate@example.com", "Subject", "Text", "HTML"),
      { code: "EMAIL_NOT_CONFIGURED" },
    );
  } finally {
    process.env.MAIL_USER = testMailUser;
    process.env.MAIL_PASS = testMailPassword;
  }
});

test("sendMail propagates SMTP errors to its caller", async () => {
  const transporter = getTransporter();
  const originalSendMail = transporter.sendMail;
  const smtpError = new Error("SMTP authentication failed");

  transporter.sendMail = async () => {
    throw smtpError;
  };

  try {
    await assert.rejects(sendMail("candidate@example.com", "Subject", "Text", "HTML"), smtpError);
  } finally {
    transporter.sendMail = originalSendMail;
  }
});

test("sendMail returns the SMTP result after successful delivery", async () => {
  const transporter = getTransporter();
  const originalSendMail = transporter.sendMail;
  const mailResult = { accepted: ["candidate@example.com"] };

  transporter.sendMail = async () => mailResult;

  try {
    assert.equal(await sendMail("candidate@example.com", "Subject", "Text", "HTML"), mailResult);
  } finally {
    transporter.sendMail = originalSendMail;
  }
});
