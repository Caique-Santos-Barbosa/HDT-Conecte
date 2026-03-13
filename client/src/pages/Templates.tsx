import { useTemplates, useCreateTemplate, useUpdateTemplate, useDeleteTemplate } from "@/hooks/use-templates";
import { useState, useEffect } from "react";
import { useLocation } from "wouter";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Loader2, Plus, Trash2, Eye, Pencil, Info, Copy, Palette, FileCode } from "lucide-react";
import type { Template, EmailDesign, EmailBlock } from "@shared/schema";

function gid() { return Math.random().toString(36).slice(2, 10); }

function renderBlockHtml(block: EmailBlock, contentWidth: number): string {
  const p = block.props;
  switch (block.type) {
    case "header":
      return `<table width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:${p.backgroundColor || '#ffffff'};"><tr><td style="padding:${p.padding || 20}px;text-align:${p.align || 'center'};">${p.logoUrl ? `<img src="${p.logoUrl}" alt="Logo" width="${p.logoWidth || 150}" style="max-width:100%;height:auto;" />` : `<span style="font-size:24px;font-weight:bold;color:#333;">Sua Logo</span>`}</td></tr></table>`;
    case "text":
      return `<table width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td style="padding:${p.padding || 20}px;color:${p.color || '#333333'};font-size:${p.fontSize || 16}px;line-height:${p.lineHeight || 1.6};text-align:${p.align || 'left'};">${p.content || ''}</td></tr></table>`;
    case "image": {
      const imgTag = p.src ? `<img src="${p.src}" alt="${p.alt || ''}" style="max-width:100%;width:${p.width || '100%'};height:auto;display:block;border-radius:${p.borderRadius || 0}px;" />` : `<div style="background:#e5e7eb;padding:40px;text-align:center;color:#9ca3af;border-radius:${p.borderRadius || 0}px;">Imagem</div>`;
      return `<table width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td style="padding:${p.padding || 10}px;text-align:${p.align || 'center'};">${p.href ? `<a href="${p.href}">${imgTag}</a>` : imgTag}</td></tr></table>`;
    }
    case "button":
      return `<table width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td style="padding:${p.padding || 20}px;text-align:${p.align || 'center'};"><a href="${p.href || '#'}" style="display:inline-block;${p.fullWidth ? 'width:100%;' : ''}background-color:${p.bgColor || '#cc2020'};color:${p.textColor || '#ffffff'};font-size:${p.fontSize || 16}px;font-weight:bold;padding:${p.paddingV || 14}px ${p.paddingH || 32}px;border-radius:${p.borderRadius || 6}px;text-decoration:none;text-align:center;">${p.text || 'Botão'}</a></td></tr></table>`;
    case "divider":
      return `<table width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td style="padding:${p.padding || 15}px 0;"><div style="border-top:${p.thickness || 1}px solid ${p.color || '#e5e7eb'};"></div></td></tr></table>`;
    case "spacer":
      return `<table width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td style="height:${p.height || 30}px;">&nbsp;</td></tr></table>`;
    case "columns": {
      const lw = p.leftWidth || 50;
      return `<table width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td style="padding:${p.padding || 20}px;"><table width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td width="${lw}%" style="vertical-align:top;padding-right:${(p.gap || 20) / 2}px;color:${p.color || '#333'};font-size:${p.fontSize || 14}px;line-height:1.5;">${p.leftContent || ''}</td><td width="${100 - lw}%" style="vertical-align:top;padding-left:${(p.gap || 20) / 2}px;color:${p.color || '#333'};font-size:${p.fontSize || 14}px;line-height:1.5;">${p.rightContent || ''}</td></tr></table></td></tr></table>`;
    }
    case "footer":
      return `<table width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:${p.backgroundColor || '#f9fafb'};"><tr><td style="padding:${p.padding || 20}px;color:${p.color || '#999999'};font-size:${p.fontSize || 12}px;text-align:${p.align || 'center'};line-height:1.5;">${(p.content || '').replace(/\n/g, '<br/>')}</td></tr></table>`;
    default: return '';
  }
}

function generateFullHtml(design: EmailDesign): string {
  const g = design.global;
  const blocksHtml = design.blocks.map(b => renderBlockHtml(b, g.contentWidth)).join('\n');
  return `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1.0"/><title>Email</title></head><body style="margin:0;padding:0;background-color:${g.backgroundColor};font-family:${g.fontFamily};"><table width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:${g.backgroundColor};"><tr><td align="center" style="padding:20px 0;"><table width="${g.contentWidth}" cellpadding="0" cellspacing="0" border="0" style="max-width:${g.contentWidth}px;width:100%;background-color:${g.contentBgColor};">${blocksHtml}</table></td></tr></table></body></html>`;
}

const PRESET_TEMPLATES: { key: string; name: string; subject: string; preheader: string; description: string; design: EmailDesign }[] = [
  {
    key: "newsletter",
    name: "Newsletter",
    subject: "Newsletter - {{template_name}}",
    preheader: "Confira as novidades da semana",
    description: "Layout clássico de newsletter com cabeçalho, artigos e rodapé",
    design: {
      global: { backgroundColor: "#f0f0f0", contentWidth: 600, fontFamily: "Arial, Helvetica, sans-serif", contentBgColor: "#ffffff" },
      blocks: [
        { id: gid(), type: "header", props: { logoUrl: "", logoWidth: 160, backgroundColor: "#1a1a2e", padding: 25, align: "center" } },
        { id: gid(), type: "text", props: { content: "<h1 style='margin:0;color:#1a1a2e;'>Novidades da Semana</h1><p style='color:#666;margin-top:8px;'>Olá {{name}}, confira o que preparamos para você.</p>", color: "#333333", fontSize: 16, lineHeight: 1.6, padding: 25, align: "left" } },
        { id: gid(), type: "divider", props: { color: "#e5e7eb", thickness: 1, padding: 5, width: "100%" } },
        { id: gid(), type: "image", props: { src: "", alt: "Destaque", width: "100%", href: "", padding: 20, align: "center", borderRadius: 8 } },
        { id: gid(), type: "text", props: { content: "<h2 style='margin:0 0 10px 0;color:#1a1a2e;'>Artigo em Destaque</h2><p>Lorem ipsum dolor sit amet, consectetur adipiscing elit. Sed do eiusmod tempor incididunt ut labore et dolore magna aliqua. Ut enim ad minim veniam.</p>", color: "#333333", fontSize: 15, lineHeight: 1.6, padding: 20, align: "left" } },
        { id: gid(), type: "button", props: { text: "Leia Mais", href: "#", bgColor: "#1a1a2e", textColor: "#ffffff", fontSize: 15, borderRadius: 6, paddingV: 12, paddingH: 28, align: "center", fullWidth: false, padding: 10 } },
        { id: gid(), type: "divider", props: { color: "#e5e7eb", thickness: 1, padding: 15, width: "100%" } },
        { id: gid(), type: "columns", props: { leftContent: "<h3 style='margin:0 0 8px 0;color:#1a1a2e;'>Dica da Semana</h3><p style='margin:0;color:#555;font-size:14px;'>Descubra como otimizar seus resultados com estas estratégias comprovadas.</p>", rightContent: "<h3 style='margin:0 0 8px 0;color:#1a1a2e;'>Próximo Evento</h3><p style='margin:0;color:#555;font-size:14px;'>Não perca nosso próximo webinar sobre tendências do mercado.</p>", color: "#333333", fontSize: 14, padding: 20, gap: 20, leftWidth: 50 } },
        { id: gid(), type: "footer", props: { content: "© 2026 Sua Empresa. Todos os direitos reservados.\nVocê recebeu este email porque se inscreveu em nossa lista.\n\nPara cancelar sua inscrição, clique aqui.", color: "#999999", backgroundColor: "#f5f5f5", fontSize: 12, padding: 20, align: "center" } },
      ],
    },
  },
  {
    key: "promotional",
    name: "Promocional",
    subject: "Oferta Especial - Não Perca!",
    preheader: "Desconto exclusivo por tempo limitado",
    description: "Email promocional com destaque para oferta e call-to-action",
    design: {
      global: { backgroundColor: "#f8f8f8", contentWidth: 600, fontFamily: "Arial, Helvetica, sans-serif", contentBgColor: "#ffffff" },
      blocks: [
        { id: gid(), type: "header", props: { logoUrl: "", logoWidth: 140, backgroundColor: "#cc2020", padding: 20, align: "center" } },
        { id: gid(), type: "spacer", props: { height: 10 } },
        { id: gid(), type: "text", props: { content: "<h1 style='margin:0;color:#cc2020;font-size:28px;'>OFERTA ESPECIAL</h1><p style='color:#666;font-size:18px;margin-top:5px;'>Somente esta semana!</p>", color: "#333333", fontSize: 16, lineHeight: 1.4, padding: 25, align: "center" } },
        { id: gid(), type: "image", props: { src: "", alt: "Produto em destaque", width: "100%", href: "#", padding: 15, align: "center", borderRadius: 8 } },
        { id: gid(), type: "text", props: { content: "<h2 style='margin:0;text-align:center;'><span style='color:#cc2020;font-size:36px;font-weight:bold;'>50% OFF</span></h2><p style='text-align:center;color:#555;margin-top:10px;'>Em todos os produtos selecionados. Use o cupom <b>PROMO50</b> no checkout.</p>", color: "#333333", fontSize: 16, lineHeight: 1.5, padding: 20, align: "center" } },
        { id: gid(), type: "button", props: { text: "APROVEITE AGORA", href: "#", bgColor: "#cc2020", textColor: "#ffffff", fontSize: 18, borderRadius: 8, paddingV: 16, paddingH: 40, align: "center", fullWidth: true, padding: 20 } },
        { id: gid(), type: "text", props: { content: "<p style='text-align:center;color:#999;font-size:13px;'>Oferta válida até 31/03/2026. Sujeita à disponibilidade.</p>", color: "#999999", fontSize: 13, lineHeight: 1.4, padding: 10, align: "center" } },
        { id: gid(), type: "footer", props: { content: "© 2026 Sua Empresa\nNão quer mais receber ofertas? Cancele aqui.", color: "#aaaaaa", backgroundColor: "#f0f0f0", fontSize: 11, padding: 15, align: "center" } },
      ],
    },
  },
  {
    key: "welcome",
    name: "Boas-vindas",
    subject: "Bem-vindo(a), {{name}}!",
    preheader: "Estamos felizes em ter você conosco",
    description: "Email de boas-vindas para novos leads ou clientes",
    design: {
      global: { backgroundColor: "#eef2ff", contentWidth: 600, fontFamily: "'Helvetica Neue', Helvetica, sans-serif", contentBgColor: "#ffffff" },
      blocks: [
        { id: gid(), type: "header", props: { logoUrl: "", logoWidth: 150, backgroundColor: "#4f46e5", padding: 25, align: "center" } },
        { id: gid(), type: "text", props: { content: "<h1 style='margin:0;color:#4f46e5;'>Bem-vindo(a)! 🎉</h1>", color: "#333333", fontSize: 28, lineHeight: 1.3, padding: 30, align: "center" } },
        { id: gid(), type: "text", props: { content: "<p>Olá <b>{{name}}</b>,</p><p>Estamos muito felizes em ter você conosco! A partir de agora você receberá nossas melhores dicas, novidades e conteúdos exclusivos.</p><p>Para começar, aqui estão algumas coisas que você pode fazer:</p>", color: "#333333", fontSize: 16, lineHeight: 1.7, padding: 20, align: "left" } },
        { id: gid(), type: "columns", props: { leftContent: "<div style='text-align:center;padding:15px;'><div style='font-size:32px;margin-bottom:8px;'>📚</div><b>Explore</b><p style='margin:5px 0 0;font-size:13px;color:#666;'>Descubra nossos recursos</p></div>", rightContent: "<div style='text-align:center;padding:15px;'><div style='font-size:32px;margin-bottom:8px;'>💬</div><b>Conecte-se</b><p style='margin:5px 0 0;font-size:13px;color:#666;'>Fale com nossa equipe</p></div>", color: "#333333", fontSize: 14, padding: 10, gap: 15, leftWidth: 50 } },
        { id: gid(), type: "button", props: { text: "Comece Agora", href: "#", bgColor: "#4f46e5", textColor: "#ffffff", fontSize: 16, borderRadius: 8, paddingV: 14, paddingH: 36, align: "center", fullWidth: false, padding: 25 } },
        { id: gid(), type: "divider", props: { color: "#e5e7eb", thickness: 1, padding: 10, width: "80%" } },
        { id: gid(), type: "text", props: { content: "<p style='text-align:center;color:#888;font-size:14px;'>Precisa de ajuda? Responda este email e nossa equipe entrará em contato.</p>", color: "#888888", fontSize: 14, lineHeight: 1.5, padding: 15, align: "center" } },
        { id: gid(), type: "footer", props: { content: "© 2026 Sua Empresa. Todos os direitos reservados.", color: "#999999", backgroundColor: "#f5f5ff", fontSize: 12, padding: 20, align: "center" } },
      ],
    },
  },
  {
    key: "event",
    name: "Evento / Convite",
    subject: "Você está convidado(a)!",
    preheader: "Participe do nosso próximo evento",
    description: "Convite para evento ou webinar com detalhes e inscrição",
    design: {
      global: { backgroundColor: "#faf5ff", contentWidth: 600, fontFamily: "Georgia, serif", contentBgColor: "#ffffff" },
      blocks: [
        { id: gid(), type: "header", props: { logoUrl: "", logoWidth: 140, backgroundColor: "#7c3aed", padding: 25, align: "center" } },
        { id: gid(), type: "text", props: { content: "<h1 style='margin:0;color:#7c3aed;font-size:26px;'>Você está Convidado(a)!</h1>", color: "#333", fontSize: 26, lineHeight: 1.3, padding: 25, align: "center" } },
        { id: gid(), type: "divider", props: { color: "#ddd6fe", thickness: 2, padding: 5, width: "60%" } },
        { id: gid(), type: "text", props: { content: "<div style='text-align:center;'><p style='font-size:20px;color:#333;margin:0;'><b>Webinar: Tendências 2026</b></p><p style='color:#7c3aed;font-size:16px;margin:8px 0;'>15 de Março, 2026 | 19h (Horário de Brasília)</p><p style='color:#666;font-size:15px;margin:0;'>Online via Zoom</p></div>", color: "#333333", fontSize: 16, lineHeight: 1.6, padding: 20, align: "center" } },
        { id: gid(), type: "text", props: { content: "<p>Olá <b>{{name}}</b>,</p><p>Temos o prazer de convidá-lo(a) para nosso próximo webinar exclusivo. Vamos explorar as principais tendências do mercado e como você pode se preparar para aproveitá-las.</p><p><b>O que você vai aprender:</b></p><ul><li>Estratégias comprovadas para crescimento</li><li>Ferramentas essenciais para 2026</li><li>Cases de sucesso inspiradores</li></ul>", color: "#333333", fontSize: 15, lineHeight: 1.7, padding: 20, align: "left" } },
        { id: gid(), type: "button", props: { text: "INSCREVA-SE GRATUITAMENTE", href: "#", bgColor: "#7c3aed", textColor: "#ffffff", fontSize: 16, borderRadius: 8, paddingV: 14, paddingH: 32, align: "center", fullWidth: false, padding: 20 } },
        { id: gid(), type: "text", props: { content: "<p style='text-align:center;color:#888;font-size:13px;'>Vagas limitadas. Garanta sua participação!</p>", color: "#888888", fontSize: 13, lineHeight: 1.4, padding: 5, align: "center" } },
        { id: gid(), type: "footer", props: { content: "© 2026 Sua Empresa\nEste email foi enviado para {{email}}.", color: "#999999", backgroundColor: "#f5f0ff", fontSize: 12, padding: 20, align: "center" } },
      ],
    },
  },
  {
    key: "simple",
    name: "Texto Simples",
    subject: "Assunto do Email",
    preheader: "",
    description: "Email simples e limpo, ideal para comunicações diretas",
    design: {
      global: { backgroundColor: "#f4f4f5", contentWidth: 600, fontFamily: "Arial, Helvetica, sans-serif", contentBgColor: "#ffffff" },
      blocks: [
        { id: gid(), type: "header", props: { logoUrl: "", logoWidth: 120, backgroundColor: "#ffffff", padding: 20, align: "left" } },
        { id: gid(), type: "text", props: { content: "<p>Olá <b>{{name}}</b>,</p><p>Espero que esteja bem. Escrevo para informá-lo(a) sobre...</p><p>Lorem ipsum dolor sit amet, consectetur adipiscing elit. Sed do eiusmod tempor incididunt ut labore et dolore magna aliqua.</p><p>Atenciosamente,<br/><b>Sua Equipe</b></p>", color: "#333333", fontSize: 16, lineHeight: 1.7, padding: 25, align: "left" } },
        { id: gid(), type: "divider", props: { color: "#e5e7eb", thickness: 1, padding: 10, width: "100%" } },
        { id: gid(), type: "footer", props: { content: "© 2026 Sua Empresa", color: "#aaaaaa", backgroundColor: "#ffffff", fontSize: 11, padding: 15, align: "center" } },
      ],
    },
  },
  {
    key: "blank",
    name: "Em Branco",
    subject: "",
    preheader: "",
    description: "Comece do zero com um template vazio",
    design: {
      global: { backgroundColor: "#f4f4f5", contentWidth: 600, fontFamily: "Arial, Helvetica, sans-serif", contentBgColor: "#ffffff" },
      blocks: [],
    },
  },
];

const AVAILABLE_VARIABLES = [
  { key: "{{name}}", label: "Nome", description: "Nome do lead" },
  { key: "{{email}}", label: "Email", description: "Email do lead" },
  { key: "{{company}}", label: "Empresa", description: "Empresa do lead" },
  { key: "{{template_name}}", label: "Modelo", description: "Nome do modelo de email" },
  { key: "{{button_link}}", label: "Link do Botão", description: "Link do botão CTA" },
];

function VariablesReference() {
  const { toast } = useToast();

  const copyVariable = (key: string) => {
    navigator.clipboard.writeText(key);
    toast({ title: "Copiado!", description: `${key} copiado para a área de transferência` });
  };

  return (
    <div className="rounded-md border border-border/50 p-3 space-y-2" data-testid="variables-reference">
      <div className="flex items-center gap-1.5">
        <Info className="w-3.5 h-3.5 text-muted-foreground" />
        <span className="text-xs font-medium text-muted-foreground">Variáveis de Substituição</span>
      </div>
      <p className="text-xs text-muted-foreground">
        Use estas variáveis no HTML ou no texto de pré-visualização. Serão substituídas pelos dados de cada lead no envio.
      </p>
      <div className="flex flex-wrap gap-1.5">
        {AVAILABLE_VARIABLES.map(v => (
          <div key={v.key} className="flex items-center gap-1" data-testid={`variable-${v.label.toLowerCase()}`}>
            <Badge variant="secondary" className="font-mono text-xs">{v.key}</Badge>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="h-5 w-5"
              onClick={() => copyVariable(v.key)}
              title={`Copiar ${v.key}`}
              data-testid={`button-copy-variable-${v.label.toLowerCase()}`}
            >
              <Copy className="w-3 h-3" />
            </Button>
            <span className="text-xs text-muted-foreground">{v.description}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function HtmlTemplateDialog({
  editTemplate,
  open,
  onOpenChange
}: {
  editTemplate?: Template | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [name, setName] = useState("");
  const [subject, setSubject] = useState("");
  const [preheader, setPreheader] = useState("");
  const [buttonLink, setButtonLink] = useState("");
  const [content, setContent] = useState("");
  const createTemplate = useCreateTemplate();
  const updateTemplate = useUpdateTemplate();
  const { toast } = useToast();
  const isEditing = !!editTemplate;

  useEffect(() => {
    if (editTemplate) {
      setName(editTemplate.name);
      setSubject(editTemplate.subject);
      setPreheader(editTemplate.preheader || "");
      setButtonLink(editTemplate.buttonLink || "");
      setContent(editTemplate.htmlContent);
    } else {
      setName("");
      setSubject("");
      setPreheader("");
      setButtonLink("");
      setContent("");
    }
  }, [editTemplate, open]);

  const applyButtonLink = (html: string, link: string): string => {
    if (!link) return html;
    const oldLink = editTemplate?.buttonLink;
    if (oldLink) {
      return html.split(oldLink).join(link);
    }
    return html;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const finalContent = applyButtonLink(content, buttonLink);
    const payload = { name, subject, preheader: preheader || null, buttonLink: buttonLink || null, htmlContent: finalContent };
    if (isEditing) {
      updateTemplate.mutate({ id: editTemplate.id, ...payload }, {
        onSuccess: () => {
          onOpenChange(false);
          toast({ title: "Modelo atualizado" });
        },
        onError: (err) => toast({ variant: "destructive", title: "Erro", description: err.message }),
      });
    } else {
      createTemplate.mutate(payload, {
        onSuccess: () => {
          onOpenChange(false);
          setName(""); setSubject(""); setPreheader(""); setButtonLink(""); setContent("");
          toast({ title: "Modelo criado" });
        },
        onError: () => toast({ variant: "destructive", title: "Falha ao criar modelo" }),
      });
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (e) => {
        const text = e.target?.result;
        if (typeof text === 'string') {
          setContent(text);
          const parser = new DOMParser();
          const doc = parser.parseFromString(text, "text/html");
          const titleEl = doc.querySelector("title");
          if (titleEl?.textContent?.trim() && !subject) setSubject(titleEl.textContent.trim());
          const preheaderEl = doc.querySelector('div[style*="display:none"], div[style*="display: none"], span[style*="display:none"], span[style*="display: none"]');
          if (preheaderEl?.textContent?.trim() && !preheader) setPreheader(preheaderEl.textContent.trim());
          if (!preheader && !preheaderEl) {
            const metaPreheader = doc.querySelector('meta[name="preheader"], meta[name="preview"]');
            if (metaPreheader?.getAttribute("content")?.trim()) setPreheader(metaPreheader.getAttribute("content")!.trim());
          }
          if (!name && file.name) {
            const fileName = file.name.replace(/\.html?$/i, "").replace(/[-_]/g, " ");
            setName(fileName.charAt(0).toUpperCase() + fileName.slice(1));
          }
        }
      };
      reader.readAsText(file);
    }
  };

  const isPending = createTemplate.isPending || updateTemplate.isPending;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[700px] max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{isEditing ? "Editar Modelo de Email" : "Importar HTML"}</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid gap-2">
            <Label>Nome do Modelo</Label>
            <Input value={name} onChange={e => setName(e.target.value)} required placeholder="Ex: Newsletter Mensal" data-testid="input-template-name" />
          </div>
          <div className="grid gap-2">
            <Label>Assunto do Email</Label>
            <Input value={subject} onChange={e => setSubject(e.target.value)} required placeholder="Linha de assunto..." data-testid="input-template-subject" />
          </div>
          <div className="grid gap-2">
            <Label>Texto de Pré-visualização (Preheader)</Label>
            <p className="text-xs text-muted-foreground">Texto exibido na caixa de entrada ao lado do assunto (Gmail, Outlook, etc.)</p>
            <Input value={preheader} onChange={e => setPreheader(e.target.value)} placeholder="Ex: Confira as novidades deste mês..." data-testid="input-template-preheader" />
          </div>
          <div className="grid gap-2">
            <Label>Link do Botão (CTA)</Label>
            <p className="text-xs text-muted-foreground">URL que será usada nos botões de ação do email (ex: link de inscrição, página de destino).</p>
            <Input value={buttonLink} onChange={e => setButtonLink(e.target.value)} placeholder="https://exemplo.com/inscricao" type="url" data-testid="input-template-button-link" />
          </div>
          <VariablesReference />
          <div className="grid gap-2">
            <Label>Conteúdo HTML</Label>
            <div className="flex items-center gap-2 mb-2">
              <Input type="file" accept=".html" onChange={handleFileUpload} className="text-xs" data-testid="input-template-file" />
            </div>
            <Textarea
              value={content}
              onChange={e => setContent(e.target.value)}
              required
              className="font-mono text-xs h-[200px]"
              placeholder="<html>...</html>"
              data-testid="textarea-template-content"
            />
          </div>
          <Button type="submit" className="w-full" disabled={isPending} data-testid="button-save-template">
            {isPending ? <Loader2 className="animate-spin mr-2 w-4 h-4" /> : (isEditing ? "Salvar Alterações" : "Salvar Modelo")}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function PreviewDialog({ content, subject, preheader }: { content: string; subject?: string; preheader?: string | null }) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <Button variant="outline" size="sm" className="gap-2" onClick={() => setOpen(true)} data-testid="button-preview-template">
        <Eye className="w-4 h-4" /> Visualizar
      </Button>
      <DialogContent className="max-w-[800px] h-[80vh]">
        <DialogHeader>
          <DialogTitle>Pré-visualização do Modelo</DialogTitle>
        </DialogHeader>
        {(subject || preheader) && (
          <div className="rounded-md border border-border/50 p-3 space-y-1 bg-muted/30" data-testid="preview-inbox-info">
            {subject && (
              <div className="flex items-center gap-2">
                <span className="text-xs text-muted-foreground min-w-[60px]">Assunto:</span>
                <span className="text-sm font-medium truncate">{subject}</span>
              </div>
            )}
            {preheader && (
              <div className="flex items-start gap-2">
                <span className="text-xs text-muted-foreground min-w-[60px] shrink-0 pt-0.5">Preheader:</span>
                <span className="text-sm text-muted-foreground overflow-hidden" style={{ display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical' }}>{preheader}</span>
              </div>
            )}
          </div>
        )}
        <div className="w-full flex-1 bg-white rounded-lg overflow-hidden border">
          <iframe
            srcDoc={sanitizeHtml(content)}
            className="w-full h-full"
            style={{ minHeight: "400px" }}
            title="Preview"
            sandbox="allow-same-origin allow-popups allow-popups-to-escape-sandbox"
          />
        </div>
      </DialogContent>
    </Dialog>
  );
}

function NewTemplateGallery({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const createTemplate = useCreateTemplate();
  const { toast } = useToast();
  const [, setLocation] = useLocation();
  const [creating, setCreating] = useState<string | null>(null);

  const handleSelect = (preset: typeof PRESET_TEMPLATES[0]) => {
    setCreating(preset.key);
    const htmlContent = generateFullHtml(preset.design);
    createTemplate.mutate(
      {
        name: preset.name,
        subject: preset.subject,
        preheader: preset.preheader || null,
        htmlContent,
        design: preset.design as any,
      },
      {
        onSuccess: (created) => {
          onOpenChange(false);
          setCreating(null);
          toast({ title: `Modelo "${preset.name}" criado!` });
          setLocation(`/templates/${created.id}/editor`);
        },
        onError: () => {
          setCreating(null);
          toast({ variant: "destructive", title: "Falha ao criar modelo" });
        },
      }
    );
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[800px] max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Escolha um Modelo</DialogTitle>
        </DialogHeader>
        <p className="text-sm text-muted-foreground">Selecione um template pré-definido para começar ou importe seu próprio HTML.</p>
        <div className="grid grid-cols-2 md:grid-cols-3 gap-4 mt-4">
          {PRESET_TEMPLATES.map(preset => {
            const previewHtml = preset.design.blocks.length > 0 ? generateFullHtml(preset.design) : '';
            return (
              <Card
                key={preset.key}
                className="cursor-pointer border-border/40 hover:border-primary/50 transition-colors group flex flex-col"
                onClick={() => handleSelect(preset)}
                data-testid={`preset-${preset.key}`}
              >
                <CardContent className="p-0 h-36 overflow-hidden relative bg-white rounded-t-lg">
                  {previewHtml ? (
                    <iframe
                      srcDoc={previewHtml}
                      className="w-full h-full pointer-events-none"
                      title={preset.name}
                      sandbox=""
                      style={{ transform: "scale(0.35)", transformOrigin: "top left", width: "286%", height: "286%" }}
                    />
                  ) : (
                    <div className="flex items-center justify-center h-full bg-muted/30 text-muted-foreground text-sm">
                      <Plus className="w-8 h-8" />
                    </div>
                  )}
                  {creating === preset.key && (
                    <div className="absolute inset-0 flex items-center justify-center bg-background/60 backdrop-blur-sm">
                      <Loader2 className="w-6 h-6 animate-spin text-primary" />
                    </div>
                  )}
                </CardContent>
                <CardFooter className="flex flex-col items-start gap-1 p-3">
                  <p className="font-medium text-sm">{preset.name}</p>
                  <p className="text-xs text-muted-foreground line-clamp-2">{preset.description}</p>
                </CardFooter>
              </Card>
            );
          })}
        </div>
      </DialogContent>
    </Dialog>
  );
}

const sanitizeHtml = (html: string) => {
  if (!html) return '';

  // 1. Remove all script tags entirely
  let clean = html.replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '');

  // 2. Remove specific production-warning triggers
  clean = clean.replace(/https:\/\/cdn\.tailwindcss\.com/gi, '');

  // 3. Remove password inputs that trigger DOM warnings (email templates shouldn't have them)
  clean = clean.replace(/<input[^>]+type=["']password["'][^>]*>/gi, '<!-- password field removed -->');

  return `
    <script>
      (function() {
        try {
          window.onerror = function() { return true; };
          console.error = function() { };
          console.warn = function() { };
          const originalAppendChild = Node.prototype.appendChild;
          Node.prototype.appendChild = function(node) {
            if (node.tagName === 'SCRIPT') return node;
            return originalAppendChild.apply(this, arguments);
          };
        } catch(e) {}
      })();
    </script>
    ${clean}
  `;
};

export default function Templates() {
  const { data: templates, isLoading } = useTemplates();
  const deleteTemplate = useDeleteTemplate();
  const { toast } = useToast();
  const [, setLocation] = useLocation();
  const [htmlDialogOpen, setHtmlDialogOpen] = useState(false);
  const [editingTemplate, setEditingTemplate] = useState<Template | null>(null);
  const [galleryOpen, setGalleryOpen] = useState(false);

  const handleDelete = (id: number) => {
    if (confirm("Excluir este modelo?")) {
      deleteTemplate.mutate(id, {
        onSuccess: () => toast({ title: "Modelo excluído" }),
        onError: (err) => toast({ variant: "destructive", title: "Erro ao excluir", description: err.message }),
      });
    }
  };

  const handleEdit = (template: Template) => {
    setEditingTemplate(template);
    setHtmlDialogOpen(true);
  };

  const handleNew = () => {
    setGalleryOpen(true);
  };

  const handleImportHtml = () => {
    setGalleryOpen(false);
    setEditingTemplate(null);
    setHtmlDialogOpen(true);
  };

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div>
          <h2 className="text-3xl font-bold font-display text-gradient-primary">Modelos de Email</h2>
          <p className="text-muted-foreground mt-2">Gerencie seus modelos de email HTML.</p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" className="gap-2" onClick={handleImportHtml} data-testid="button-import-html">
            <FileCode className="w-4 h-4" /> Importar HTML
          </Button>
          <Button className="gap-2" onClick={handleNew} data-testid="button-new-template">
            <Plus className="w-4 h-4" /> Novo Modelo
          </Button>
        </div>
      </div>

      <NewTemplateGallery open={galleryOpen} onOpenChange={setGalleryOpen} />
      <HtmlTemplateDialog
        editTemplate={editingTemplate}
        open={htmlDialogOpen}
        onOpenChange={(open) => { setHtmlDialogOpen(open); if (!open) setEditingTemplate(null); }}
      />

      {isLoading ? (
        <div className="grid gap-6 md:grid-cols-3">
          {[1, 2, 3].map(i => <div key={i} className="h-64 bg-card/50 rounded-xl animate-pulse" />)}
        </div>
      ) : templates?.length === 0 ? (
        <div className="text-center py-16 text-muted-foreground">
          Nenhum modelo encontrado. Crie seu primeiro modelo para começar.
        </div>
      ) : (
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {templates?.map(template => (
            <Card key={template.id} className="border-border/40 bg-card/50 backdrop-blur-sm hover:border-primary/50 transition-colors group flex flex-col" data-testid={`card-template-${template.id}`}>
              <CardHeader>
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <CardTitle className="truncate">{template.name}</CardTitle>
                    <p className="text-sm text-muted-foreground line-clamp-1">{template.subject}</p>
                  </div>
                  {template.design && (
                    <Badge variant="secondary" className="text-xs shrink-0">Visual</Badge>
                  )}
                </div>
                {template.preheader && (
                  <p className="text-xs text-muted-foreground/70 line-clamp-1 italic" data-testid={`text-preheader-${template.id}`}>
                    {template.preheader}
                  </p>
                )}
              </CardHeader>
              <CardContent className="flex-1 h-36 m-6 mt-0 rounded border border-border/30 overflow-hidden relative bg-white">
                <iframe
                  srcDoc={sanitizeHtml(template.htmlContent)}
                  className="w-full h-full pointer-events-none"
                  title={`Preview ${template.name}`}
                  sandbox=""
                  style={{ transform: "scale(0.5)", transformOrigin: "top left", width: "200%", height: "200%" }}
                  data-testid={`iframe-preview-${template.id}`}
                />
              </CardContent>
              <CardFooter className="flex justify-between gap-2">
                <PreviewDialog content={template.htmlContent} subject={template.subject} preheader={template.preheader} />
                <div className="flex gap-1">
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => setLocation(`/templates/${template.id}/editor`)}
                    title="Editor Visual"
                    data-testid={`button-design-template-${template.id}`}
                  >
                    <Palette className="w-4 h-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => handleEdit(template)}
                    title="Editar HTML"
                    data-testid={`button-edit-template-${template.id}`}
                  >
                    <Pencil className="w-4 h-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="text-muted-foreground hover:text-destructive"
                    onClick={() => handleDelete(template.id)}
                    data-testid={`button-delete-template-${template.id}`}
                  >
                    <Trash2 className="w-4 h-4" />
                  </Button>
                </div>
              </CardFooter>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

