import { getTransporter } from "../config/nodemailer.js";

export const sendMail = async (to, subject, text, html, attachments = []) => {
  try {
    if (!process.env.MAIL_USER || !process.env.MAIL_PASS) {
      const error = new Error("Email service is not configured. Set MAIL_USER and MAIL_PASS in the backend environment.");
      error.code = "EMAIL_NOT_CONFIGURED";
      throw error;
    }

    const transporter = getTransporter();
    const info = await transporter.sendMail({
      from: `"Qirotech Innovation Pvt. Ltd." <${process.env.MAIL_USER}>`,
      to,
      subject,
      text,
      html,
      attachments,
    });
    console.log(`✅ Email sent to ${to}`);
    return info;
  } catch (error) {
    console.error("❌ Error sending email:", error.message);
    throw error;
  }
};
