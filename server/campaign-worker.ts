import { storage } from "./storage";
import { sendEmail, getOrCreateTransporter, closeTransporter } from "./email";
import type { Campaign } from "@shared/schema";
import { convertBase64ImagesToHosted, getAppBaseUrl } from "./image-utils";

const runningCampaigns = new Map<number, NodeJS.Timeout>();

const MS365_EMAILS_PER_MINUTE = 28;
const MS365_DELAY_BETWEEN_EMAILS_MS = Math.ceil(60000 / MS365_EMAILS_PER_MINUTE);
const MS365_MAX_RECIPIENTS_PER_DAY = 10000;

function delay(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

export function stopCampaign(campaignId: number) {
  const interval = runningCampaigns.get(campaignId);
  if (interval) {
    clearTimeout(interval);
    runningCampaigns.delete(campaignId);
  }
  if (runningCampaigns.size === 0) {
    closeTransporter();
  }
}

export async function startCampaignWorker(campaignId: number) {
  stopCampaign(campaignId);

  const configResult = await storage.getConfig();
  if (!configResult) {
    await storage.updateCampaign(campaignId, { status: "failed" });
    return;
  }
  const config = configResult;

  const campaignResult = await storage.getCampaign(campaignId);
  if (!campaignResult) return;
  const campaign = campaignResult;

  const templateResult = await storage.getTemplate(campaign.templateId);
  if (!templateResult) {
    await storage.updateCampaign(campaignId, { status: "failed" });
    return;
  }
  const template = templateResult;

  const baseUrl = getAppBaseUrl();
  let baseHtmlContent = convertBase64ImagesToHosted(template.htmlContent, baseUrl);

  const targetTags = campaign.targetTags && campaign.targetTags.length > 0
    ? campaign.targetTags
    : undefined;
  const activeLeads = await storage.getLeadsForCampaign(targetTags);

  await storage.updateCampaign(campaignId, {
    totalLeads: activeLeads.length,
    status: "running",
  });

  const existingLogs = await storage.getCampaignLogs(campaignId);
  const sentEmails = new Set(existingLogs.filter(l => l.status === "sent").map(l => l.email));
  const pendingLeads = activeLeads.filter(l => !sentEmails.has(l.email));

  if (pendingLeads.length === 0) {
    await storage.updateCampaign(campaignId, { status: "completed" });
    return;
  }

  if (pendingLeads.length > MS365_MAX_RECIPIENTS_PER_DAY) {
    console.warn(`Campanha ${campaignId}: ${pendingLeads.length} leads excede o limite diário de ${MS365_MAX_RECIPIENTS_PER_DAY}. Prosseguindo com controle de taxa.`);
  }

  await getOrCreateTransporter(config);

  const isGraphApi = config.method === "graph";
  const emailDelayMs = isGraphApi ? MS365_DELAY_BETWEEN_EMAILS_MS : 500;
  const safeBatchSize = isGraphApi ? MS365_EMAILS_PER_MINUTE : (campaign.batchSize || 50);
  const batchInterval = (campaign.batchInterval || 60) * 1000;
  let offset = 0;

  async function processBatch() {
    const currentCampaign = await storage.getCampaign(campaignId);
    if (!currentCampaign || currentCampaign.status !== "running") {
      stopCampaign(campaignId);
      return;
    }

    const batch = pendingLeads.slice(offset, offset + safeBatchSize);
    if (batch.length === 0) {
      await storage.updateCampaign(campaignId, { status: "completed" });
      stopCampaign(campaignId);
      return;
    }

    let batchSent = 0;
    let batchFailed = 0;

    for (const lead of batch) {
      const checkCampaign = await storage.getCampaign(campaignId);
      if (!checkCampaign || checkCampaign.status !== "running") {
        console.log(`Campanha ${campaignId}: interrompida (status final: ${checkCampaign?.status})`);
        stopCampaign(campaignId);
        return;
      }

      let htmlContent = baseHtmlContent;
      htmlContent = htmlContent.replace(/\{\{name\}\}/gi, lead.name || "");
      htmlContent = htmlContent.replace(/\{\{email\}\}/gi, lead.email);
      htmlContent = htmlContent.replace(/\{\{company\}\}/gi, lead.company || "");
      htmlContent = htmlContent.replace(/\{\{template_name\}\}/gi, template.name);
      if (template.buttonLink) {
        htmlContent = htmlContent.replace(/\{\{button_link\}\}/gi, template.buttonLink);
      }

      if (template.preheader) {
        htmlContent = htmlContent.replace(/<div[^>]*style="[^"]*display:\s*none[^"]*"[^>]*>[\s\S]*?<\/div>/i, "");
        htmlContent = htmlContent.replace(/<span[^>]*style="[^"]*display:\s*none[^"]*"[^>]*>[\s\S]*?<\/span>/i, "");

        const preheaderText = template.preheader
          .replace(/\{\{name\}\}/gi, lead.name || "")
          .replace(/\{\{email\}\}/gi, lead.email)
          .replace(/\{\{company\}\}/gi, lead.company || "")
          .replace(/\{\{template_name\}\}/gi, template.name);
        const preheaderHtml = `<div style="display:none;font-size:1px;color:#ffffff;line-height:1px;max-height:0px;max-width:0px;opacity:0;overflow:hidden;">${preheaderText}</div>`;
        htmlContent = htmlContent.replace(/<body[^>]*>/i, (match) => `${match}${preheaderHtml}`);
      }

      try {
        await sendEmail(config, {
          to: lead.email,
          subject: campaign.subject,
          html: htmlContent,
          senderName: campaign.senderName || config.senderName,
          senderEmail: config.senderEmail,
        });

        await storage.addCampaignLog({
          campaignId: campaign.id,
          leadId: lead.id,
          email: lead.email,
          status: "sent",
          errorMsg: null,
          sentAt: new Date(),
          attemptCount: 1,
        });
        batchSent++;
      } catch (err: any) {
        const errorMsg = err.message || "Erro desconhecido";
        const isThrottled = errorMsg.includes("throttl") || errorMsg.includes("rate") || errorMsg.includes("limit") || err.responseCode === 421 || err.responseCode === 429;

        if (isThrottled) {
          console.warn(`Campanha ${campaignId}: throttling detectado para ${lead.email}. Aguardando 30s...`);
          await delay(30000);

          try {
            await sendEmail(config, {
              to: lead.email,
              subject: campaign.subject,
              html: htmlContent,
              senderName: campaign.senderName || config.senderName,
              senderEmail: config.senderEmail,
            });

            await storage.addCampaignLog({
              campaignId: campaign.id,
              leadId: lead.id,
              email: lead.email,
              status: "sent",
              errorMsg: null,
              sentAt: new Date(),
              attemptCount: 2,
            });
            batchSent++;
          } catch (retryErr: any) {
            await storage.addCampaignLog({
              campaignId: campaign.id,
              leadId: lead.id,
              email: lead.email,
              status: "failed",
              errorMsg: retryErr.message || "Erro desconhecido (retry)",
              sentAt: new Date(),
              attemptCount: 2,
            });
            batchFailed++;
          }
        } else {
          await storage.addCampaignLog({
            campaignId: campaign.id,
            leadId: lead.id,
            email: lead.email,
            status: "failed",
            errorMsg: errorMsg,
            sentAt: new Date(),
            attemptCount: 1,
          });
          batchFailed++;
        }
      }

      await delay(emailDelayMs);
    }

    console.log(`Campanha ${campaignId}: lote ${Math.floor(offset / safeBatchSize) + 1} - ${batchSent} enviados, ${batchFailed} falhas (${offset + batch.length}/${pendingLeads.length}) [delay: ${emailDelayMs}ms/email]`);

    offset += safeBatchSize;

    if (offset < pendingLeads.length) {
      const timeout = setTimeout(processBatch, batchInterval);
      runningCampaigns.set(campaignId, timeout);
    } else {
      await storage.updateCampaign(campaignId, { status: "completed" });
      stopCampaign(campaignId);
      console.log(`Campanha ${campaignId}: concluída!`);
    }
  }

  await processBatch();
}
