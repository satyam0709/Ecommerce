import { env } from "../config/env.js";
import { EmailTemplate, Notification, Setting } from "../models/system.js";
import { AppError } from "./AppError.js";
import { decryptSecret } from "./secrets.js";
import { logger } from "./logger.js";
import nodemailer from "nodemailer";
const DEFAULT_TEMPLATES = {
  registration: {
    subject: `Welcome to {{siteName}}`,
    body: `Hello {{name}},\n\nYour account has been created. Verify your email with this code: {{otp}}\n\n{{siteName}}`,
  },
  verification: { subject: "Verify your email", body: "Your verification code is {{otp}}." },
  password_reset: { subject: "Reset your password", body: "Your password reset code is {{otp}}." },
  security_login_lockout: {
    subject: "Security alert: sign-in temporarily locked",
    body: "Hello {{name}}, repeated unsuccessful sign-in attempts temporarily locked your account until {{lockedUntil}}. If this was not you, reset your password.",
  },
  order_confirmation: {
    subject: "Order {{orderNumber}} confirmed",
    body: "Thank you {{name}}. Your order {{orderNumber}} for {{total}} has been placed.",
  },
  payment_confirmation: {
    subject: "Payment received for {{orderNumber}}",
    body: "We received your payment of {{total}} for order {{orderNumber}}.",
  },
  order_status: {
    subject: "Order {{orderNumber}} update",
    body: "Your order {{orderNumber}} is now: {{status}}.",
  },
  shipping: {
    subject: "Your order {{orderNumber}} has shipped",
    body: "Courier: {{courier}}. Tracking: {{trackingNumber}} {{trackingUrl}}",
  },
  delivery: {
    subject: "Order {{orderNumber}} delivered",
    body: "Your order was delivered. Thank you for shopping with us. We would love your review: {{reviewUrl}}",
  },
  review_reminder: {
    subject: "How was your order {{orderNumber}}?",
    body: "Hello {{name}}, please share your feedback on {{productName}}: {{reviewUrl}}",
  },
  invoice: {
    subject: "Invoice for order {{orderNumber}}",
    body: "Hello {{name}}, your invoice for order {{orderNumber}} is attached.",
  },
  cancellation: {
    subject: "Order {{orderNumber}} cancelled",
    body: "Your order {{orderNumber}} was cancelled.",
  },
  refund: {
    subject: "Refund update for {{orderNumber}}",
    body: "Refund status: {{status}}. Amount: {{total}}.",
  },
  new_order_admin: {
    subject: "New order {{orderNumber}}",
    body: "A new order worth {{total}} was placed by {{name}}.",
  },
};
export async function renderTemplate(key, values) {
  const template = await EmailTemplate.findOne({ key }).lean();
  const fallback = DEFAULT_TEMPLATES[key] ?? { subject: key, body: String(values.body ?? "") };
  const site = await Setting.findOne({ key: "site" }).lean();
  const siteValue = site?.value ?? {};
  const context = {
    siteName: String(siteValue.name ?? "Loom & Line"),
    ...values,
  };
  const replace = (text) =>
    text.replace(/\{\{(\w+)\}\}/g, (_whole, name) => String(context[name] ?? ""));
  return {
    subject: replace(template?.subject ?? fallback.subject),
    body: replace(template?.body ?? fallback.body),
  };
}

async function smtpConfig() {
  const useEnvironment = Boolean(env.SMTP_HOST);
  const setting = useEnvironment ? null : await Setting.findOne({ key: "smtp" }).lean();
  const stored = setting?.value ?? {};
  const host = useEnvironment ? env.SMTP_HOST : stored.host;
  const storedPort = Number(stored.port);
  const port = useEnvironment
    ? (env.SMTP_PORT ?? 587)
    : Number.isInteger(storedPort) && storedPort > 0 && storedPort <= 65535
      ? storedPort
      : 587;
  const user = useEnvironment ? env.SMTP_USER : stored.user;
  const password = useEnvironment
    ? env.SMTP_PASS || env.SMTP_PASSWORD || ""
    : stored.password
      ? decryptSecret(stored.password)
      : "";
  const secure = useEnvironment
    ? (env.SMTP_SECURE ?? port === 465)
    : (stored.secure ?? port === 465);
  const configuredForceTLS = useEnvironment ? env.SMTP_FORCE_TLS : stored.forceTls;
  const forceTLS = secure ? false : env.NODE_ENV === "production" || (configuredForceTLS ?? true);
  const storedTimeout = Number(stored.timeout);
  const timeout = useEnvironment
    ? (env.SMTP_TIMEOUT ?? 10_000)
    : Number.isInteger(storedTimeout) && storedTimeout >= 1000 && storedTimeout <= 120_000
      ? storedTimeout
      : 10_000;
  const from = useEnvironment
    ? env.SMTP_FROM || env.EMAIL_FROM || env.MAIL_FROM
    : env.SMTP_FROM || env.EMAIL_FROM || stored.from || env.MAIL_FROM;
  if (Boolean(user) !== Boolean(password)) {
    throw new AppError("SMTP username and password must both be configured", 503, {
      code: "EMAIL_CONFIGURATION_INVALID",
    });
  }
  return { host, port, user, password, secure, forceTLS, timeout, from };
}

function attachmentData(attachments = []) {
  return attachments.map(({ filename, content, contentType }) => ({
    filename,
    content,
    ...(typeof content === "string" ? { encoding: "base64" } : {}),
    ...(contentType ? { contentType } : {}),
  }));
}

export async function sendBrevoEmail(
  input,
  { apiKey = env.EMAIL_API_KEY, from = env.EMAIL_FROM || env.SMTP_FROM || env.MAIL_FROM } = {},
) {
  if (!apiKey || !from) {
    throw new AppError("Brevo API key and sender address must be configured", 503, {
      code: "EMAIL_CONFIGURATION_INVALID",
    });
  }
  const match = from.match(/^\s*(.*?)\s*<([^<>]+)>\s*$/);
  const senderEmail = (match?.[2] ?? from).trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(senderEmail)) {
    throw new AppError("Brevo sender must contain a valid email address", 503, {
      code: "EMAIL_CONFIGURATION_INVALID",
    });
  }
  const senderName = (match?.[1] ?? "").replace(/^["']|["']$/g, "").trim();
  const response = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: {
      accept: "application/json",
      "api-key": apiKey,
      "content-type": "application/json",
    },
    body: JSON.stringify({
      sender: { email: senderEmail, ...(senderName ? { name: senderName } : {}) },
      to: [{ email: input.to }],
      subject: input.subject,
      textContent: input.body,
      ...(input.attachments?.length
        ? {
            attachment: input.attachments.map(({ filename, content }) => ({
              name: filename,
              content:
                typeof content === "string" ? content : Buffer.from(content).toString("base64"),
            })),
          }
        : {}),
    }),
    signal: AbortSignal.timeout(env.SMTP_TIMEOUT ?? 10_000),
  });
  if (!response.ok) {
    const error = new Error("Brevo rejected the email request");
    error.code = `BREVO_HTTP_${response.status}`;
    throw error;
  }
}

async function sendSmtpEmail(input, config) {
  if (!config.host) {
    throw new AppError("SMTP_HOST is required for SMTP delivery", 503, {
      code: "EMAIL_CONFIGURATION_INVALID",
    });
  }
  const transporter = nodemailer.createTransport({
    host: config.host,
    port: config.port,
    secure: config.secure,
    requireTLS: !config.secure && config.forceTLS,
    connectionTimeout: config.timeout,
    greetingTimeout: config.timeout,
    socketTimeout: config.timeout,
    tls: { minVersion: "TLSv1.2", rejectUnauthorized: true },
    ...(config.user ? { auth: { user: config.user, pass: config.password } } : {}),
  });
  await transporter.sendMail({
    from: config.from,
    to: input.to,
    subject: input.subject,
    text: input.body,
    attachments: attachmentData(input.attachments),
  });
}

/**
 * Queues a notification, attempts delivery, and records failures without exposing provider secrets.
 * Customer flows continue when delivery fails; admin test sends pass `strict` to surface the error.
 */
export async function sendMail(input, { strict = false } = {}) {
  const recipient = String(input.recipient ?? input.to ?? "").trim();
  if (!recipient) {
    throw new Error("sendMail requires a recipient address");
  }
  const { to: _to, recipient: _recipient, ...rest } = input;
  const body = ["registration", "verification", "password_reset"].includes(input.type)
    ? "[redacted]"
    : rest.body;
  const notification = await Notification.create({
    ...rest,
    body,
    recipient,
    channel: input.channel ?? "email",
    status: "queued",
  });
  let provider = env.EMAIL_PROVIDER;
  if (!provider) {
    provider = env.EMAIL_API_KEY ? "brevo" : env.EMAIL_WEBHOOK_URL ? "webhook" : "smtp";
  }
  try {
    if (provider === "smtp") {
      const config = await smtpConfig();
      await sendSmtpEmail({ ...input, to: recipient }, config);
    } else if (provider === "brevo") {
      await sendBrevoEmail({ ...input, to: recipient });
    } else if (provider === "webhook") {
      if (!env.EMAIL_WEBHOOK_URL) {
        throw new AppError("EMAIL_WEBHOOK_URL is required for webhook delivery", 503, {
          code: "EMAIL_CONFIGURATION_INVALID",
        });
      }
      const response = await fetch(env.EMAIL_WEBHOOK_URL, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          to: recipient,
          subject: input.subject,
          body: input.body,
          ...(input.attachments ? { attachments: input.attachments } : {}),
        }),
        signal: AbortSignal.timeout(env.SMTP_TIMEOUT ?? 10_000),
      });
      if (!response.ok) {
        const error = new Error("Email webhook rejected the request");
        error.code = `WEBHOOK_HTTP_${response.status}`;
        throw error;
      }
    } else {
      throw new AppError("Unsupported email delivery provider", 503, {
        code: "EMAIL_CONFIGURATION_INVALID",
      });
    }
    notification.provider = provider;
    notification.status = "sent";
  } catch (error) {
    notification.status = "failed";
    notification.provider = provider ?? "unconfigured";
    notification.error = "Email delivery failed";
    logger.warn(
      { provider: provider ?? "unconfigured", errorCode: error?.code ?? "UNKNOWN" },
      "Email delivery failed",
    );
    await notification.save();
    if (strict) {
      throw new AppError("Email delivery failed", 502, {
        code: "EMAIL_DELIVERY_FAILED",
      });
    }
    return { sent: false, provider };
  }
  await notification.save();
  return { sent: true, provider };
}
export async function sendTemplatedMail(key, to, values, relatedTo = "", options = {}) {
  const rendered = await renderTemplate(key, values);
  return sendMail(
    { to, subject: rendered.subject, body: rendered.body, type: key, relatedTo },
    options,
  );
}
