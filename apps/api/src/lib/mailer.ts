import nodemailer from "nodemailer";

type OtpPurpose = "verify" | "reset";

export function createMailerTransport() {
  const host = process.env.SMTP_HOST || "smtp-relay.brevo.com";
  const port = Number(process.env.SMTP_PORT || 587);
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;
  const sender = process.env.SMTP_FROM;

  if (!user || !pass || !sender) {
    throw new Error("SMTP_USER, SMTP_PASS, or SMTP_FROM is missing in apps/api/.env");
  }

  return {
    from: `"Vyntage" <${sender}>`,
    transporter: nodemailer.createTransport({
      host,
      port,
      secure: port === 465,
      auth: { user, pass },
    }),
  };
}

export async function sendOtpEmail(
  to: string,
  otp: string,
  purpose: OtpPurpose = "verify",
) {
  const { from, transporter } = createMailerTransport();
  const isReset = purpose === "reset";
  const subject = isReset
    ? "Reset Your Vyntage Password"
    : "Verify Your Vyntage Account";
  const html = isReset
    ? `<p>Your password reset code is <strong>${otp}</strong>. It expires in 10 minutes. If you didn't request this, ignore this email.</p>`
    : `<p>Your 6-digit verification code is <strong>${otp}</strong>. It expires in 10 minutes.</p>`;

  const info = await transporter.sendMail({ from, to, subject, html });
  console.log(`OTP (${purpose}) sent to ${to}: ${info.messageId}`);
}
