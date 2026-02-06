import nodemailer from "nodemailer";
import type { Config } from "@shared/schema";

export interface EmailOptions {
  to: string;
  subject: string;
  html: string;
  senderName: string;
  senderEmail: string;
}

let cachedTransporter: nodemailer.Transporter | null = null;
let cachedConfigHash: string | null = null;

function configHash(config: Config): string {
  return JSON.stringify({
    method: config.method,
    smtpHost: config.smtpHost,
    smtpPort: config.smtpPort,
    senderEmail: config.senderEmail,
    smtpPassword: config.smtpPassword,
    graphTenantId: config.graphTenantId,
    graphClientId: config.graphClientId,
    graphClientSecret: config.graphClientSecret,
  });
}

export async function createTransporter(config: Config) {
  if (config.method === "smtp") {
    if (!config.smtpHost || !config.senderEmail || !config.smtpPassword) {
      throw new Error("Configuração SMTP incompleta. Verifique host, email e senha.");
    }

    const port = config.smtpPort || 587;
    const secure = port === 465;

    return nodemailer.createTransport({
      host: config.smtpHost,
      port,
      secure,
      auth: {
        user: config.senderEmail,
        pass: config.smtpPassword,
      },
      tls: {
        rejectUnauthorized: false,
      },
      pool: true,
      maxConnections: 5,
      maxMessages: 100,
      rateLimit: 10,
    });
  }

  if (config.method === "graph") {
    if (!config.graphTenantId || !config.graphClientId || !config.graphClientSecret) {
      throw new Error("Configuração Graph API incompleta. Verifique tenant, client ID e secret.");
    }

    return nodemailer.createTransport({
      host: "smtp.office365.com",
      port: 587,
      secure: false,
      auth: {
        type: "OAuth2" as any,
        user: config.senderEmail,
        clientId: config.graphClientId,
        clientSecret: config.graphClientSecret,
        tenantId: config.graphTenantId,
      },
      pool: true,
      maxConnections: 3,
      maxMessages: 50,
    } as any);
  }

  throw new Error("Método de envio não configurado.");
}

export async function getOrCreateTransporter(config: Config): Promise<nodemailer.Transporter> {
  const hash = configHash(config);
  if (cachedTransporter && cachedConfigHash === hash) {
    return cachedTransporter;
  }
  if (cachedTransporter) {
    cachedTransporter.close();
  }
  cachedTransporter = await createTransporter(config);
  cachedConfigHash = hash;
  return cachedTransporter;
}

export function closeTransporter() {
  if (cachedTransporter) {
    cachedTransporter.close();
    cachedTransporter = null;
    cachedConfigHash = null;
  }
}

export async function sendEmail(config: Config, options: EmailOptions): Promise<void> {
  const transporter = await getOrCreateTransporter(config);

  await transporter.sendMail({
    from: `"${options.senderName}" <${options.senderEmail}>`,
    to: options.to,
    subject: options.subject,
    html: options.html,
  });
}

export async function testConnection(config: Config): Promise<{ success: boolean; message: string }> {
  try {
    const transporter = await createTransporter(config);
    await transporter.verify();
    transporter.close();
    return { success: true, message: "Conexão verificada com sucesso!" };
  } catch (err: any) {
    return { success: false, message: `Falha na conexão: ${err.message}` };
  }
}

export async function sendTestEmail(config: Config, toEmail: string): Promise<{ success: boolean; message: string }> {
  try {
    await sendEmail(config, {
      to: toEmail,
      subject: "Teste de Conexão - Mail Marketing",
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
          <h2 style="color: #333;">Teste de Conexão</h2>
          <p>Este é um email de teste enviado pelo sistema Mail Marketing.</p>
          <p>Se você recebeu este email, sua configuração está funcionando corretamente!</p>
          <hr style="border: none; border-top: 1px solid #eee; margin: 20px 0;">
          <p style="color: #999; font-size: 12px;">Enviado via ${config.method === 'smtp' ? 'SMTP' : 'Microsoft Graph API'}</p>
        </div>
      `,
      senderName: config.senderName,
      senderEmail: config.senderEmail,
    });
    return { success: true, message: "Email de teste enviado com sucesso!" };
  } catch (err: any) {
    return { success: false, message: `Falha ao enviar: ${err.message}` };
  }
}
