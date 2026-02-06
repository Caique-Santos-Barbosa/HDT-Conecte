
import type { Express } from "express";
import type { Server } from "http";
import { storage } from "./storage";
import { api } from "@shared/routes";
import { z } from "zod";
import multer from "multer";
import { parse } from "csv-parse/sync";
import * as XLSX from "xlsx"; // Will need to install

// Configure upload storage (memory for parsing)
const upload = multer({ storage: multer.memoryStorage() });

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  
  // === CONFIG ===
  app.get(api.config.get.path, async (req, res) => {
    const config = await storage.getConfig();
    res.json(config || null);
  });

  app.post(api.config.update.path, async (req, res) => {
    try {
      const input = api.config.update.input.parse(req.body);
      const config = await storage.updateConfig(input);
      res.json(config);
    } catch (err) {
      res.status(400).json({ message: "Validation error" });
    }
  });
  
  app.post(api.config.test.path, async (req, res) => {
     // TODO: Implement actual email sending test with nodemailer/graph
     // For now, mock success to unblock UI dev
     res.json({ success: true, message: "Connection test successful (Mock)" });
  });

  // === LEADS ===
  app.get(api.leads.list.path, async (req, res) => {
    const filters = {
      search: req.query.search as string,
      tag: req.query.tag as string,
      status: req.query.status as string,
    };
    const leads = await storage.getLeads(filters);
    res.json(leads);
  });

  app.post(api.leads.create.path, async (req, res) => {
    try {
      const input = api.leads.create.input.parse(req.body);
      const lead = await storage.createLead(input);
      res.status(201).json(lead);
    } catch (err) {
      if (err instanceof z.ZodError) {
        res.status(400).json({ message: err.errors[0].message });
      }
    }
  });

  app.put(api.leads.update.path, async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const input = api.leads.update.input.parse(req.body);
      const lead = await storage.updateLead(id, input);
      res.json(lead);
    } catch (err) {
      res.status(400).json({ message: "Invalid update" });
    }
  });
  
  app.delete(api.leads.delete.path, async (req, res) => {
    const id = parseInt(req.params.id);
    await storage.deleteLead(id);
    res.status(204).send();
  });
  
  app.post(api.leads.bulk.path, async (req, res) => {
    try {
      const input = api.leads.bulk.input.parse(req.body);
      const count = await storage.bulkAction(input.ids, input.action, input.value);
      res.json({ count });
    } catch(err) {
      res.status(400).json({ message: "Invalid bulk action" });
    }
  });

  // File Import Endpoint
  app.post(api.leads.import.path, upload.single('file'), async (req, res) => {
    if (!req.file) return res.status(400).json({ message: "No file uploaded" });
    
    let rows: any[] = [];
    
    try {
      // Determine format
      const mime = req.file.mimetype;
      const buffer = req.file.buffer;
      
      if (mime.includes("csv") || req.file.originalname.endsWith(".csv") || req.file.originalname.endsWith(".txt")) {
        rows = parse(buffer, {
          columns: true,
          skip_empty_lines: true,
          trim: true,
          delimiter: [',', ';', '\t', '|'] // Auto-detect delimiter
        });
      } else if (mime.includes("sheet") || mime.includes("excel") || req.file.originalname.match(/\.xlsx?$/)) {
        const workbook = XLSX.read(buffer, { type: "buffer" });
        const sheetName = workbook.SheetNames[0];
        rows = XLSX.utils.sheet_to_json(workbook.Sheets[sheetName]);
      } else if (mime.includes("json")) {
        rows = JSON.parse(buffer.toString("utf-8"));
      }
      
      // Process rows
      let imported = 0;
      let duplicates = 0; // In our case createLead handles upsert, so effectively we count all valid ones
      const errors: string[] = [];

      for (const row of rows) {
        // Map common column names
        const email = row.email || row.Email || row.EMAIL;
        const name = row.name || row.Name || row.nome || row.Nome;
        const company = row.company || row.Company || row.empresa || row.Empresa;
        const phone = row.phone || row.Phone || row.telefone || row.Telefone || row.celular;
        
        if (!email) continue;
        
        try {
          await storage.createLead({
            email: email.trim(),
            name: name?.trim(),
            company: company?.trim(),
            phone: phone?.toString().trim(),
            tags: [],
            status: 'active'
          });
          imported++;
        } catch (e) {
          errors.push(`Failed to import ${email}`);
        }
      }
      
      res.json({ imported, duplicates, errors });
    } catch (err) {
      console.error(err);
      res.status(500).json({ message: "Failed to parse file", imported: 0, duplicates: 0, errors: ["Parse error"] });
    }
  });

  // === TEMPLATES ===
  app.get(api.templates.list.path, async (req, res) => {
    const templates = await storage.getTemplates();
    res.json(templates);
  });

  app.post(api.templates.create.path, async (req, res) => {
    try {
      const input = api.templates.create.input.parse(req.body);
      const template = await storage.createTemplate(input);
      res.status(201).json(template);
    } catch (err) {
      res.status(400).json({ message: "Invalid template" });
    }
  });

  app.get(api.templates.get.path, async (req, res) => {
    const id = parseInt(req.params.id);
    const template = await storage.getTemplate(id);
    if (!template) return res.status(404).json({ message: "Not found" });
    res.json(template);
  });
  
  app.delete(api.templates.delete.path, async (req, res) => {
    const id = parseInt(req.params.id);
    await storage.deleteTemplate(id);
    res.status(204).send();
  });

  // === CAMPAIGNS ===
  app.get(api.campaigns.list.path, async (req, res) => {
    const campaigns = await storage.getCampaigns();
    res.json(campaigns);
  });

  app.post(api.campaigns.create.path, async (req, res) => {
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

  app.get(api.campaigns.get.path, async (req, res) => {
    const id = parseInt(req.params.id);
    const campaign = await storage.getCampaign(id);
    if (!campaign) return res.status(404).json({ message: "Not found" });
    
    const logs = await storage.getCampaignLogs(id);
    res.json({ campaign, logs });
  });

  app.put(api.campaigns.update.path, async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const input = api.campaigns.update.input.parse(req.body);
      const campaign = await storage.updateCampaign(id, input);
      res.json(campaign);
    } catch (err) {
      res.status(400).json({ message: "Invalid campaign update" });
    }
  });

  app.post(api.campaigns.action.path, async (req, res) => {
    const id = parseInt(req.params.id);
    const action = req.params.action; // start, pause, cancel
    
    // Simple state machine logic
    let status = 'draft';
    if (action === 'start') status = 'running';
    if (action === 'pause') status = 'paused';
    if (action === 'cancel') status = 'failed'; // or completed?
    
    const campaign = await storage.updateCampaign(id, { status });
    
    // TODO: Trigger background worker if 'start'
    
    res.json(campaign);
  });

  // === DASHBOARD ===
  app.get(api.dashboard.stats.path, async (req, res) => {
    const stats = await storage.getStats();
    res.json(stats);
  });

  return httpServer;
}
