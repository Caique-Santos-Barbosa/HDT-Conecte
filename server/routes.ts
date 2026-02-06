
import type { Express, RequestHandler } from "express";
import type { Server } from "http";
import { storage } from "./storage";
import { api } from "@shared/routes";
import { z } from "zod";
import multer from "multer";
import { parse } from "csv-parse/sync";
import * as XLSX from "xlsx";
import * as fs from 'fs';
import * as path from 'path';
import * as crypto from 'crypto';
import { testConnection, sendTestEmail } from "./email";
import { startCampaignWorker, stopCampaign } from "./campaign-worker";
import { isAuthenticated } from "./replit_integrations/auth";
import { authStorage } from "./replit_integrations/auth";

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 50 * 1024 * 1024 } });

const isAdmin: RequestHandler = async (req: any, res, next) => {
  if (!req.isAuthenticated || !req.isAuthenticated()) {
    return res.status(401).json({ message: "Unauthorized" });
  }
  const userId = req.user?.claims?.sub;
  if (!userId) return res.status(401).json({ message: "Unauthorized" });
  const user = await authStorage.getUser(userId);
  if (!user || user.role !== "admin") {
    return res.status(403).json({ message: "Acesso restrito ao administrador" });
  }
  next();
};

function toTitleCase(str: string | null | undefined): string | null {
  if (!str) return null;
  const trimmed = str.trim();
  if (!trimmed) return null;
  return trimmed.toLowerCase().replace(/(?:^|\s)\S/g, (match) => match.toUpperCase());
}

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  
  app.get('/api/email-images/:filename', (req, res) => {
    const { filename } = req.params;
    if (!/^[a-zA-Z0-9_-]+\.[a-zA-Z]+$/.test(filename)) {
      return res.status(400).json({ message: "Invalid filename" });
    }
    const filePath = path.join(process.cwd(), 'uploads', 'email-images', filename);
    if (!fs.existsSync(filePath)) {
      return res.status(404).json({ message: "Image not found" });
    }
    res.setHeader('Cache-Control', 'public, max-age=31536000');
    res.sendFile(filePath);
  });

  app.post('/api/email-images/upload', upload.single('image'), async (req, res) => {
    try {
      const uploadDir = path.join(process.cwd(), 'uploads', 'email-images');
      if (!fs.existsSync(uploadDir)) {
        fs.mkdirSync(uploadDir, { recursive: true });
      }

      let buffer: Buffer;
      let ext: string;

      if (req.file) {
        buffer = req.file.buffer;
        ext = path.extname(req.file.originalname) || '.png';
      } else if (req.body.base64) {
        const base64Data = req.body.base64.replace(/^data:image\/\w+;base64,/, '');
        buffer = Buffer.from(base64Data, 'base64');
        const match = req.body.base64.match(/^data:image\/(\w+);/);
        ext = match ? `.${match[1] === 'jpeg' ? 'jpg' : match[1]}` : '.png';
      } else {
        return res.status(400).json({ message: "No image provided" });
      }

      const hash = crypto.createHash('md5').update(buffer).digest('hex');
      const filename = `${hash}${ext}`;
      const filePath = path.join(uploadDir, filename);

      if (!fs.existsSync(filePath)) {
        fs.writeFileSync(filePath, buffer);
      }

      res.json({ filename, path: `/api/email-images/${filename}` });
    } catch (err: any) {
      res.status(500).json({ message: err.message || "Upload failed" });
    }
  });

  // === CONFIG (admin only) ===
  app.get(api.config.get.path, isAuthenticated, async (req, res) => {
    const config = await storage.getConfig();
    res.json(config || null);
  });

  app.post(api.config.update.path, isAdmin, async (req, res) => {
    try {
      const input = api.config.update.input.parse(req.body);
      const config = await storage.updateConfig(input);
      res.json(config);
    } catch (err) {
      res.status(400).json({ message: "Validation error" });
    }
  });
  
  app.post(api.config.test.path, isAdmin, async (req, res) => {
    try {
      const config = await storage.getConfig();
      if (!config) {
        return res.status(400).json({ success: false, message: "Nenhuma configuração salva. Salve as configurações primeiro." });
      }
      
      const { email } = req.body;
      if (email) {
        const result = await sendTestEmail(config, email);
        if (!result.success) {
          return res.status(400).json(result);
        }
        return res.json(result);
      }
      
      const result = await testConnection(config);
      if (!result.success) {
        return res.status(400).json(result);
      }
      res.json(result);
    } catch (err: any) {
      res.status(500).json({ success: false, message: err.message || "Erro interno" });
    }
  });

  // === LEADS ===
  app.get(api.leads.tags.path, isAuthenticated, async (_req, res) => {
    const tags = await storage.getAllTags();
    res.json(tags);
  });

  app.get(api.leads.count.path, isAuthenticated, async (req, res) => {
    try {
      const tagsParam = req.query.tags as string | undefined;
      const tags = tagsParam ? tagsParam.split(',').filter(Boolean) : undefined;
      const leads = await storage.getLeadsForCampaign(tags);
      res.json({ count: leads.length });
    } catch (err: any) {
      res.status(500).json({ message: err.message });
    }
  });

  app.delete('/api/leads/all', isAdmin, async (_req, res) => {
    try {
      const count = await storage.deleteAllLeads();
      res.json({ message: `${count} contato(s) removido(s) com sucesso.`, count });
    } catch (err: any) {
      res.status(500).json({ message: "Erro ao limpar contatos: " + (err.message || "Erro interno") });
    }
  });

  app.get(api.leads.list.path, isAuthenticated, async (req, res) => {
    const search = req.query.search as string | undefined;
    const tag = req.query.tag as string | undefined;
    const status = req.query.status as string | undefined;
    const page = req.query.page ? parseInt(req.query.page as string) : 1;
    const pageSize = req.query.pageSize ? parseInt(req.query.pageSize as string) : 50;
    const result = await storage.getLeads({ search, tag, status, page, pageSize });
    res.json({ data: result.data, total: result.total, page, pageSize });
  });

  app.post(api.leads.create.path, isAuthenticated, async (req, res) => {
    try {
      const input = api.leads.create.input.parse(req.body);
      if (input.name) input.name = toTitleCase(input.name);
      const lead = await storage.createLead(input);
      res.status(201).json(lead);
    } catch (err) {
      if (err instanceof z.ZodError) {
        res.status(400).json({ message: err.errors[0].message });
      } else {
        res.status(400).json({ message: "Erro ao criar contato" });
      }
    }
  });

  app.put(api.leads.update.path, isAuthenticated, async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const input = api.leads.update.input.parse(req.body);
      if (input.name) input.name = toTitleCase(input.name);
      const lead = await storage.updateLead(id, input);
      res.json(lead);
    } catch (err) {
      res.status(400).json({ message: "Invalid update" });
    }
  });
  
  app.delete(api.leads.delete.path, isAuthenticated, async (req, res) => {
    const id = parseInt(req.params.id);
    await storage.deleteLead(id);
    res.status(204).send();
  });
  
  app.post(api.leads.bulk.path, isAuthenticated, async (req, res) => {
    try {
      const input = api.leads.bulk.input.parse(req.body);
      const count = await storage.bulkAction(input.ids, input.action, input.value);
      res.json({ count });
    } catch(err) {
      res.status(400).json({ message: "Invalid bulk action" });
    }
  });

  app.get('/api/leads/csv-template', (_req, res) => {
    const csvContent = 'TAG;NOME_COMPLETO;PRIMEIRO_NOME;SOBRENOME;EMAIL;TELEFONE;EMPRESA;CIDADE;ESTADO;CPF_CNPJ\nClientes;João da Silva;João;da Silva;joao@exemplo.com;11999887766;Empresa ABC;São Paulo;SP;123.456.789-00\nLeads;Maria Santos;Maria;Santos;maria@exemplo.com;21988776655;Empresa XYZ;Rio de Janeiro;RJ;987.654.321-00\n';
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="modelo_importacao_leads.csv"');
    res.send('\uFEFF' + csvContent);
  });

  app.post(api.leads.import.path, isAuthenticated, upload.single('file'), async (req, res) => {
    if (!req.file) return res.status(400).json({ message: "No file uploaded" });

    req.setTimeout(600000);
    res.setTimeout(600000);

    const useSSE = req.headers.accept?.includes('text/event-stream') || false;
    
    if (useSSE) {
      res.setHeader('Content-Type', 'text/event-stream');
      res.setHeader('Cache-Control', 'no-cache');
      res.setHeader('Connection', 'keep-alive');
      res.setHeader('X-Accel-Buffering', 'no');
      res.flushHeaders();
    }

    const sendEvent = (data: any) => {
      if (useSSE) {
        res.write(`data: ${JSON.stringify(data)}\n\n`);
      }
    };
    
    let rows: any[] = [];
    
    try {
      const mime = req.file.mimetype;
      const buffer = req.file.buffer;

      sendEvent({ phase: 'parsing', message: 'Lendo arquivo...' });
      
      if (mime.includes("csv") || req.file.originalname.endsWith(".csv") || req.file.originalname.endsWith(".txt")) {
        rows = parse(buffer, {
          columns: true,
          skip_empty_lines: true,
          trim: true,
          delimiter: [',', ';', '\t', '|']
        });
      } else if (mime.includes("sheet") || mime.includes("excel") || req.file.originalname.match(/\.xlsx?$/)) {
        const workbook = XLSX.read(buffer, { type: "buffer" });
        const sheetName = workbook.SheetNames[0];
        rows = XLSX.utils.sheet_to_json(workbook.Sheets[sheetName]);
      } else if (mime.includes("json")) {
        rows = JSON.parse(buffer.toString("utf-8"));
      }

      sendEvent({ phase: 'validating', message: 'Validando registros...', totalRows: rows.length });
      
      const errors: string[] = [];
      const leadsToUpsert: any[] = [];
      let skippedNoEmail = 0;

      for (let idx = 0; idx < rows.length; idx++) {
        const row = rows[idx];
        const email = row.email || row.Email || row.EMAIL || row.E_MAIL || row['E-MAIL'];
        const firstName = row.PRIMEIRO_NOME || row.primeiro_nome || row.firstName || row.first_name;
        const lastName = row.SOBRENOME || row.sobrenome || row.lastName || row.last_name;
        const fullName = row.NOME_COMPLETO || row.nome_completo || row.name || row.Name || row.nome || row.Nome || row.NOME;
        const rawName = fullName || (firstName && lastName ? `${firstName} ${lastName}` : firstName || lastName);
        const name = toTitleCase(rawName as string | null | undefined);
        const company = row.company || row.Company || row.empresa || row.Empresa || row.EMPRESA;
        const phone = row.phone || row.Phone || row.telefone || row.Telefone || row.TELEFONE || row.celular || row.CELULAR;
        const city = row.city || row.City || row.cidade || row.Cidade || row.CIDADE;
        const state = row.state || row.State || row.estado || row.Estado || row.ESTADO || row.uf || row.UF;
        const document = row.document || row.Document || row.cpf_cnpj || row.CPF_CNPJ || row.cpf || row.CPF || row.cnpj || row.CNPJ || row['CPF/CNPJ'];
        const tag = row.tag || row.Tag || row.TAG;
        
        if (!email) {
          skippedNoEmail++;
          continue;
        }
        
        const tags: string[] = [];
        if (tag) {
          const tagStr = tag.toString().trim();
          if (tagStr) tags.push(tagStr);
        }

        const str = (v: any) => v != null ? String(v).trim() : null;

        leadsToUpsert.push({
          email: str(email)!,
          name: str(name) || null,
          company: str(company) || null,
          phone: str(phone) || null,
          city: str(city) || null,
          state: str(state) || null,
          document: str(document) || null,
          tags,
          status: 'active'
        });
      }

      if (skippedNoEmail > 0) {
        errors.push(`${skippedNoEmail} linha(s) ignorada(s) por falta de email`);
      }

      const total = leadsToUpsert.length;
      sendEvent({ phase: 'importing', message: 'Importando contatos...', total, processed: 0, imported: 0, duplicates: 0 });

      const startTime = Date.now();

      const result = await storage.bulkUpsertLeads(leadsToUpsert, (processed, imported, duplicates) => {
        const elapsed = Date.now() - startTime;
        const rate = processed / (elapsed / 1000);
        const remaining = total - processed;
        const estimatedSecondsLeft = rate > 0 ? Math.ceil(remaining / rate) : 0;

        sendEvent({
          phase: 'importing',
          total,
          processed,
          imported,
          duplicates,
          estimatedSecondsLeft,
          percentage: Math.round((processed / total) * 100),
        });
      });

      const finalData = { imported: result.imported, duplicates: result.duplicates, errors };
      sendEvent({ phase: 'completed', ...finalData, total });

      if (useSSE) {
        res.write(`data: [DONE]\n\n`);
        res.end();
      } else {
        res.json(finalData);
      }
    } catch (err) {
      console.error(err);
      const errorMsg = err instanceof Error ? err.message : 'Erro desconhecido ao processar arquivo';
      if (useSSE) {
        sendEvent({ phase: 'error', message: errorMsg, errors: [errorMsg] });
        res.write(`data: [DONE]\n\n`);
        res.end();
      } else {
        res.status(500).json({ message: "Failed to parse file", imported: 0, duplicates: 0, errors: ["Parse error"] });
      }
    }
  });

  // === TEMPLATES ===
  app.get(api.templates.list.path, isAuthenticated, async (req, res) => {
    const templates = await storage.getTemplates();
    res.json(templates);
  });

  app.post(api.templates.create.path, isAuthenticated, async (req, res) => {
    try {
      const input = api.templates.create.input.parse(req.body);
      const template = await storage.createTemplate(input);
      res.status(201).json(template);
    } catch (err) {
      res.status(400).json({ message: "Invalid template" });
    }
  });

  app.get(api.templates.get.path, isAuthenticated, async (req, res) => {
    const id = parseInt(req.params.id);
    const template = await storage.getTemplate(id);
    if (!template) return res.status(404).json({ message: "Not found" });
    res.json(template);
  });
  
  app.put(api.templates.update.path, isAuthenticated, async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      if (isNaN(id)) {
        return res.status(400).json({ message: "ID inválido" });
      }
      const input = api.templates.update.input.parse(req.body);
      const template = await storage.updateTemplate(id, input);
      if (!template) {
        return res.status(404).json({ message: "Modelo não encontrado" });
      }
      res.json(template);
    } catch (err: any) {
      console.error("Template update error:", err);
      res.status(400).json({ message: err.message || "Dados inválidos para atualização do modelo" });
    }
  });

  app.delete(api.templates.delete.path, isAuthenticated, async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const usedByCampaigns = await storage.getTemplateUsage(id);
      if (usedByCampaigns > 0) {
        return res.status(400).json({ message: `Este modelo está em uso por ${usedByCampaigns} campanha(s). Exclua as campanhas primeiro.` });
      }
      await storage.deleteTemplate(id);
      res.status(204).send();
    } catch (err: any) {
      res.status(500).json({ message: "Falha ao excluir modelo" });
    }
  });

  // === CAMPAIGNS ===
  app.get(api.campaigns.list.path, isAuthenticated, async (req, res) => {
    const campaigns = await storage.getCampaigns();
    res.json(campaigns);
  });

  app.post(api.campaigns.create.path, isAuthenticated, async (req, res) => {
    try {
      const input = api.campaigns.create.input.parse(req.body);
      const campaign = await storage.createCampaign(input);
      res.status(201).json(campaign);
    } catch (err) {
      if (err instanceof z.ZodError) {
         console.log(err);
      }
      res.status(400).json({ message: "Invalid campaign" });
    }
  });

  app.get(api.campaigns.get.path, isAuthenticated, async (req, res) => {
    const id = parseInt(req.params.id);
    const campaign = await storage.getCampaign(id);
    if (!campaign) return res.status(404).json({ message: "Not found" });
    
    const logs = await storage.getCampaignLogs(id);
    res.json({ campaign, logs });
  });

  app.put(api.campaigns.update.path, isAuthenticated, async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const input = api.campaigns.update.input.parse(req.body);
      const campaign = await storage.updateCampaign(id, input);
      res.json(campaign);
    } catch (err) {
      res.status(400).json({ message: "Invalid campaign update" });
    }
  });

  app.delete("/api/campaigns/:id", isAuthenticated, async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      stopCampaign(id);
      await storage.deleteCampaignLogs(id);
      await storage.deleteCampaign(id);
      res.status(204).send();
    } catch (err: any) {
      res.status(500).json({ message: "Falha ao excluir campanha" });
    }
  });

  app.post(api.campaigns.action.path, isAuthenticated, async (req, res) => {
    const id = parseInt(req.params.id);
    const action = req.params.action;
    
    if (action === 'start') {
      const config = await storage.getConfig();
      const sentBy = req.body?.sentBy || config?.userName || null;
      const campaign = await storage.updateCampaign(id, { status: 'running', sentBy });
      startCampaignWorker(id).catch(err => {
        console.error(`Campaign ${id} worker error:`, err);
      });
      return res.json(campaign);
    }
    
    if (action === 'pause') {
      stopCampaign(id);
      const campaign = await storage.updateCampaign(id, { status: 'paused' });
      return res.json(campaign);
    }
    
    if (action === 'cancel') {
      const existing = await storage.getCampaign(id);
      if (existing?.status === 'scheduled') {
        const campaign = await storage.updateCampaign(id, { status: 'draft', scheduledFor: null });
        return res.json(campaign);
      }
      stopCampaign(id);
      const campaign = await storage.updateCampaign(id, { status: 'failed' });
      return res.json(campaign);
    }

    if (action === 'retry') {
      const failedLeads = await storage.getFailedLeadsForRetry(id);
      if (failedLeads.length === 0) {
        return res.status(400).json({ message: "Nenhuma falha para reenviar." });
      }
      await storage.deleteFailedCampaignLogs(id);
      const configForRetry = await storage.getConfig();
      const sentBy = req.body?.sentBy || configForRetry?.userName || null;
      const campaign = await storage.updateCampaign(id, { status: 'running', sentBy });
      startCampaignWorker(id).catch(err => {
        console.error(`Campaign ${id} retry worker error:`, err);
      });
      return res.json(campaign);
    }

    if (action === 'schedule') {
      const scheduledFor = req.body?.scheduledFor;
      if (!scheduledFor) {
        return res.status(400).json({ message: "Data de agendamento é obrigatória." });
      }
      const campaign = await storage.updateCampaign(id, { status: 'scheduled', scheduledFor: new Date(scheduledFor) });
      return res.json(campaign);
    }

    if (action === 'resend') {
      const existing = await storage.getCampaign(id);
      if (!existing) {
        return res.status(404).json({ message: "Campanha não encontrada" });
      }
      if (existing.status !== 'completed' && existing.status !== 'failed') {
        return res.status(400).json({ message: "Só é possível reenviar campanhas concluídas ou com erros." });
      }
      await storage.deleteCampaignLogs(id);
      const configForResend = await storage.getConfig();
      const sentBy = req.body?.sentBy || configForResend?.userName || null;
      const campaign = await storage.updateCampaign(id, { 
        status: 'running', 
        sentCount: 0, 
        failedCount: 0, 
        totalLeads: 0,
        sentBy 
      });
      startCampaignWorker(id).catch(err => {
        console.error(`Campaign ${id} resend worker error:`, err);
      });
      return res.json(campaign);
    }
    
    res.status(400).json({ message: "Ação inválida" });
  });

  // === LEAD FORMS ===
  app.get(api.leadForms.list.path, isAuthenticated, async (_req, res) => {
    const forms = await storage.getLeadForms();
    res.json(forms);
  });

  app.post(api.leadForms.create.path, isAuthenticated, async (req, res) => {
    try {
      const input = api.leadForms.create.input.parse(req.body);
      const form = await storage.createLeadForm(input);
      res.status(201).json(form);
    } catch (err) {
      res.status(400).json({ message: "Dados inválidos para o formulário" });
    }
  });

  app.get(api.leadForms.get.path, isAuthenticated, async (req, res) => {
    const id = parseInt(req.params.id);
    const form = await storage.getLeadForm(id);
    if (!form) return res.status(404).json({ message: "Formulário não encontrado" });
    res.json(form);
  });

  app.put(api.leadForms.update.path, isAuthenticated, async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const input = api.leadForms.update.input.parse(req.body);
      const form = await storage.updateLeadForm(id, input);
      res.json(form);
    } catch (err) {
      res.status(400).json({ message: "Dados inválidos" });
    }
  });

  app.delete(api.leadForms.delete.path, isAuthenticated, async (req, res) => {
    const id = parseInt(req.params.id);
    await storage.deleteLeadForm(id);
    res.status(204).send();
  });

  // Public form endpoints (no auth needed)
  app.get(api.leadForms.publicGet.path, async (req, res) => {
    const slug = req.params.slug;
    const form = await storage.getLeadFormBySlug(slug);
    if (!form || !form.active) return res.status(404).json({ message: "Formulário não encontrado" });
    res.json(form);
  });

  app.post(api.leadForms.publicSubmit.path, async (req, res) => {
    try {
      const slug = req.params.slug;
      const form = await storage.getLeadFormBySlug(slug);
      if (!form || !form.active) {
        return res.status(404).json({ message: "Formulário não encontrado ou inativo" });
      }

      const input = api.leadForms.publicSubmit.input.parse(req.body);

      // Check if lead already exists by email
      const existingLeadsResult = await storage.getLeads({ search: input.email, page: 1, pageSize: 1000 });
      const existingLead = existingLeadsResult.data.find(l => l.email.toLowerCase() === input.email.toLowerCase());

      if (existingLead) {
        const currentTags = existingLead.tags || [];
        if (currentTags.includes(form.tag)) {
          return res.status(409).json({ 
            success: false, 
            alreadyRegistered: true, 
            message: "Você já está inscrito(a) neste formulário!",
            lead: {
              name: existingLead.name,
              email: existingLead.email,
              phone: existingLead.phone,
              company: existingLead.company,
            }
          });
        }
        await storage.updateLead(existingLead.id, {
          tags: [...currentTags, form.tag],
          name: toTitleCase(input.name) || existingLead.name,
          phone: input.phone || existingLead.phone,
          company: input.company || existingLead.company,
          source: input.howFound || existingLead.source,
        });
      } else {
        await storage.createLead({
          name: toTitleCase(input.name) || null,
          email: input.email,
          phone: input.phone || null,
          company: input.company || null,
          source: input.howFound || null,
          tags: [form.tag],
          status: 'active',
        });
      }

      await storage.incrementFormSubmissions(form.id);

      res.status(201).json({ success: true, alreadyRegistered: false, message: "Inscrição realizada com sucesso!" });
    } catch (err: any) {
      if (err.name === 'ZodError') {
        return res.status(400).json({ message: "E-mail inválido" });
      }
      res.status(400).json({ message: "Erro ao processar inscrição" });
    }
  });

  // === DASHBOARD ===
  app.get(api.dashboard.stats.path, isAuthenticated, async (req, res) => {
    const stats = await storage.getStats();
    res.json(stats);
  });

  // === CAMPAIGN SCHEDULER ===
  setInterval(async () => {
    try {
      const scheduledCampaigns = await storage.getScheduledCampaigns();
      for (const campaign of scheduledCampaigns) {
        console.log(`Auto-starting scheduled campaign ${campaign.id}: ${campaign.name}`);
        const config = await storage.getConfig();
        const sentBy = config?.userName || null;
        await storage.updateCampaign(campaign.id, { status: 'running', sentBy });
        startCampaignWorker(campaign.id).catch(err => {
          console.error(`Scheduled campaign ${campaign.id} worker error:`, err);
        });
      }
    } catch (err) {
      console.error("Campaign scheduler error:", err);
    }
  }, 15000);

  return httpServer;
}
