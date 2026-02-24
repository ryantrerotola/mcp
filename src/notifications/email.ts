import { createTransport, type Transporter } from "nodemailer";
import type { EmailNotification } from "../config/schema.js";
import type { AnalysisResult } from "../analysis/claude.js";

let transporter: Transporter | null = null;

function getTransporter(): Transporter {
  if (!transporter) {
    transporter = createTransport({
      host: process.env.SMTP_HOST ?? "smtp.gmail.com",
      port: Number(process.env.SMTP_PORT ?? 587),
      secure: Number(process.env.SMTP_PORT ?? 587) === 465,
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
    });
  }
  return transporter;
}

export async function sendEmailNotification(
  notification: EmailNotification,
  agentName: string,
  analysis: AnalysisResult,
  sourceUrl: string
): Promise<void> {
  const subject =
    notification.subject?.replace("{name}", agentName) ??
    `[Monitor] ${agentName}: ${analysis.summary}`;

  const html = `
    <h2>${agentName}</h2>
    <p><strong>Summary:</strong> ${escapeHtml(analysis.summary)}</p>
    <p><strong>Confidence:</strong> ${analysis.confidence}</p>
    <hr>
    <div>${escapeHtml(analysis.details).replace(/\n/g, "<br>")}</div>
    <hr>
    <p><small>Source: <a href="${escapeHtml(sourceUrl)}">${escapeHtml(sourceUrl)}</a></small></p>
    <p><small>Sent by monitoring-agents</small></p>
  `;

  const transport = getTransporter();
  await transport.sendMail({
    from: process.env.EMAIL_FROM ?? process.env.SMTP_USER,
    to: notification.to,
    subject,
    html,
    text: `${agentName}\n\nSummary: ${analysis.summary}\nConfidence: ${analysis.confidence}\n\n${analysis.details}\n\nSource: ${sourceUrl}`,
  });
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
