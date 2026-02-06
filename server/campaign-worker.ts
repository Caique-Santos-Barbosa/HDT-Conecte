import { storage } from "./storage";
import { sendEmail } from "./email";
import type { Config, Campaign } from "@shared/schema";

const runningCampaigns = new Map<number, NodeJS.Timeout>();

export function stopCampaign(campaignId: number) {
  const interval = runningCampaigns.get(campaignId);
  if (interval) {
    clearTimeout(interval);
    runningCampaigns.delete(campaignId);
  }
}

export async function startCampaignWorker(campaignId: number) {
  stopCampaign(campaignId);

  const config = await storage.getConfig();
  if (!config) {
    await storage.updateCampaign(campaignId, { status: "failed" });
    return;
  }

  const campaign = await storage.getCampaign(campaignId);
  if (!campaign) return;

  const template = await storage.getTemplate(campaign.templateId);
  if (!template) {
    await storage.updateCampaign(campaignId, { status: "failed" });
    return;
  }

  const leads = await storage.getLeads(
    campaign.targetTags && campaign.targetTags.length > 0
      ? { tag: campaign.targetTags[0] }
      : {}
  );

  const activeLeads = leads.filter(l => l.status === "active");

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

  const batchSize = campaign.batchSize || 30;
  const batchInterval = (campaign.batchInterval || 60) * 1000;
  let offset = 0;

  async function processBatch() {
    const currentCampaign = await storage.getCampaign(campaignId);
    if (!currentCampaign || currentCampaign.status !== "running") {
      stopCampaign(campaignId);
      return;
    }

    const batch = pendingLeads.slice(offset, offset + batchSize);
    if (batch.length === 0) {
      await storage.updateCampaign(campaignId, { status: "completed" });
      stopCampaign(campaignId);
      return;
    }

    for (const lead of batch) {
      let htmlContent = template.htmlContent;
      htmlContent = htmlContent.replace(/\{\{name\}\}/gi, lead.name || "");
      htmlContent = htmlContent.replace(/\{\{email\}\}/gi, lead.email);
      htmlContent = htmlContent.replace(/\{\{company\}\}/gi, lead.company || "");
      htmlContent = htmlContent.replace(/\{\{template_name\}\}/gi, template.name);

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
      } catch (err: any) {
        await storage.addCampaignLog({
          campaignId: campaign.id,
          leadId: lead.id,
          email: lead.email,
          status: "failed",
          errorMsg: err.message || "Erro desconhecido",
          sentAt: new Date(),
          attemptCount: 1,
        });
      }
    }

    offset += batchSize;

    if (offset < pendingLeads.length) {
      const timeout = setTimeout(processBatch, batchInterval);
      runningCampaigns.set(campaignId, timeout);
    } else {
      await storage.updateCampaign(campaignId, { status: "completed" });
      stopCampaign(campaignId);
    }
  }

  await processBatch();
}
