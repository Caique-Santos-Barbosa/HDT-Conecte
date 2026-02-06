import { useState, useEffect, useCallback } from "react";
import { useParams, useLocation } from "wouter";
import { useTemplate, useUpdateTemplate } from "@/hooks/use-templates";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Switch } from "@/components/ui/switch";
import {
  ArrowLeft, Save, Eye, Plus, Trash2, GripVertical,
  Type, ImageIcon, MousePointerClick, Minus, MoveVertical,
  Columns, MailIcon, ChevronUp, ChevronDown, Loader2
} from "lucide-react";
import type { EmailDesign, EmailBlock, Template } from "@shared/schema";

function generateId() {
  return Math.random().toString(36).slice(2, 10);
}

const DEFAULT_DESIGN: EmailDesign = {
  global: {
    backgroundColor: "#f4f4f5",
    contentWidth: 600,
    fontFamily: "Arial, Helvetica, sans-serif",
    contentBgColor: "#ffffff",
  },
  blocks: [],
};

function getDesign(saved: any): EmailDesign {
  if (!saved) return { ...DEFAULT_DESIGN, blocks: [] };
  return {
    global: { ...DEFAULT_DESIGN.global, ...saved.global },
    blocks: saved.blocks || [],
  };
}

const BLOCK_TYPES = [
  { type: "header", label: "Cabeçalho", icon: MailIcon, description: "Logo e faixa" },
  { type: "text", label: "Texto", icon: Type, description: "Bloco de texto" },
  { type: "image", label: "Imagem", icon: ImageIcon, description: "Imagem com link" },
  { type: "button", label: "Botão CTA", icon: MousePointerClick, description: "Botão de ação" },
  { type: "divider", label: "Divisor", icon: Minus, description: "Linha divisória" },
  { type: "spacer", label: "Espaçador", icon: MoveVertical, description: "Espaço em branco" },
  { type: "columns", label: "Colunas", icon: Columns, description: "Duas colunas de texto" },
  { type: "footer", label: "Rodapé", icon: MailIcon, description: "Rodapé do email" },
] as const;

function createBlock(type: string): EmailBlock {
  const id = generateId();
  switch (type) {
    case "header":
      return { id, type: "header", props: { logoUrl: "", logoWidth: 150, backgroundColor: "#ffffff", padding: 20, align: "center" } };
    case "text":
      return { id, type: "text", props: { content: "Digite seu texto aqui. Use <b>negrito</b>, <i>itálico</i> e <a href='#'>links</a>.", color: "#333333", fontSize: 16, lineHeight: 1.6, padding: 20, align: "left" } };
    case "image":
      return { id, type: "image", props: { src: "", alt: "Imagem", width: "100%", href: "", padding: 10, align: "center", borderRadius: 0 } };
    case "button":
      return { id, type: "button", props: { text: "Clique Aqui", href: "#", bgColor: "#cc2020", textColor: "#ffffff", fontSize: 16, borderRadius: 6, paddingV: 14, paddingH: 32, align: "center", fullWidth: false, padding: 20 } };
    case "divider":
      return { id, type: "divider", props: { color: "#e5e7eb", thickness: 1, padding: 15, width: "100%" } };
    case "spacer":
      return { id, type: "spacer", props: { height: 30 } };
    case "columns":
      return { id, type: "columns", props: { leftContent: "Coluna esquerda", rightContent: "Coluna direita", color: "#333333", fontSize: 14, padding: 20, gap: 20, leftWidth: 50 } };
    case "footer":
      return { id, type: "footer", props: { content: "© 2026 Sua Empresa. Todos os direitos reservados.\nVocê recebeu este email porque se inscreveu em nossa lista.", color: "#999999", backgroundColor: "#f9fafb", fontSize: 12, padding: 20, align: "center" } };
    default:
      return { id, type: "text", props: { content: "", color: "#333333", fontSize: 16, lineHeight: 1.6, padding: 20, align: "left" } };
  }
}

function renderBlockHtml(block: EmailBlock, contentWidth: number): string {
  const p = block.props;
  switch (block.type) {
    case "header":
      return `<table width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:${p.backgroundColor || '#ffffff'};">
        <tr><td style="padding:${p.padding || 20}px;text-align:${p.align || 'center'};">
          ${p.logoUrl ? `<img src="${p.logoUrl}" alt="Logo" width="${p.logoWidth || 150}" style="max-width:100%;height:auto;display:inline-block;" />` : `<span style="font-size:24px;font-weight:bold;color:#333;">Sua Logo</span>`}
        </td></tr>
      </table>`;
    case "text":
      return `<table width="100%" cellpadding="0" cellspacing="0" border="0">
        <tr><td style="padding:${p.padding || 20}px;color:${p.color || '#333333'};font-size:${p.fontSize || 16}px;line-height:${p.lineHeight || 1.6};text-align:${p.align || 'left'};">
          ${p.content || ''}
        </td></tr>
      </table>`;
    case "image":
      const imgTag = p.src ? `<img src="${p.src}" alt="${p.alt || ''}" style="max-width:100%;width:${p.width || '100%'};height:auto;display:block;border-radius:${p.borderRadius || 0}px;" />` : `<div style="background:#e5e7eb;padding:40px;text-align:center;color:#9ca3af;border-radius:${p.borderRadius || 0}px;">Adicione uma imagem</div>`;
      const wrapped = p.href ? `<a href="${p.href}" target="_blank">${imgTag}</a>` : imgTag;
      return `<table width="100%" cellpadding="0" cellspacing="0" border="0">
        <tr><td style="padding:${p.padding || 10}px;text-align:${p.align || 'center'};">${wrapped}</td></tr>
      </table>`;
    case "button": {
      const btnWidth = p.fullWidth ? `width:100%;` : '';
      return `<table width="100%" cellpadding="0" cellspacing="0" border="0">
        <tr><td style="padding:${p.padding || 20}px;text-align:${p.align || 'center'};">
          <a href="${p.href || '#'}" target="_blank" style="display:inline-block;${btnWidth}background-color:${p.bgColor || '#cc2020'};color:${p.textColor || '#ffffff'};font-size:${p.fontSize || 16}px;font-weight:bold;padding:${p.paddingV || 14}px ${p.paddingH || 32}px;border-radius:${p.borderRadius || 6}px;text-decoration:none;text-align:center;mso-padding-alt:0;">
            ${p.text || 'Botão'}
          </a>
        </td></tr>
      </table>`;
    }
    case "divider":
      return `<table width="100%" cellpadding="0" cellspacing="0" border="0">
        <tr><td style="padding:${p.padding || 15}px 0;">
          <div style="border-top:${p.thickness || 1}px solid ${p.color || '#e5e7eb'};width:${p.width || '100%'};margin:0 auto;"></div>
        </td></tr>
      </table>`;
    case "spacer":
      return `<table width="100%" cellpadding="0" cellspacing="0" border="0">
        <tr><td style="height:${p.height || 30}px;line-height:${p.height || 30}px;">&nbsp;</td></tr>
      </table>`;
    case "columns": {
      const lw = p.leftWidth || 50;
      const rw = 100 - lw;
      return `<table width="100%" cellpadding="0" cellspacing="0" border="0">
        <tr><td style="padding:${p.padding || 20}px;">
          <table width="100%" cellpadding="0" cellspacing="0" border="0">
            <tr>
              <td width="${lw}%" style="vertical-align:top;padding-right:${(p.gap || 20) / 2}px;color:${p.color || '#333333'};font-size:${p.fontSize || 14}px;line-height:1.5;">${p.leftContent || ''}</td>
              <td width="${rw}%" style="vertical-align:top;padding-left:${(p.gap || 20) / 2}px;color:${p.color || '#333333'};font-size:${p.fontSize || 14}px;line-height:1.5;">${p.rightContent || ''}</td>
            </tr>
          </table>
        </td></tr>
      </table>`;
    }
    case "footer":
      return `<table width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:${p.backgroundColor || '#f9fafb'};">
        <tr><td style="padding:${p.padding || 20}px;color:${p.color || '#999999'};font-size:${p.fontSize || 12}px;text-align:${p.align || 'center'};line-height:1.5;">
          ${(p.content || '').replace(/\n/g, '<br/>')}
        </td></tr>
      </table>`;
    default:
      return '';
  }
}

function generateFullHtml(design: EmailDesign): string {
  const g = design.global;
  const blocksHtml = design.blocks.map(b => renderBlockHtml(b, g.contentWidth)).join('\n');
  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="utf-8"/>
<meta name="viewport" content="width=device-width, initial-scale=1.0"/>
<title>Email</title>
</head>
<body style="margin:0;padding:0;background-color:${g.backgroundColor};font-family:${g.fontFamily};">
<table width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:${g.backgroundColor};">
<tr><td align="center" style="padding:20px 0;">
<table width="${g.contentWidth}" cellpadding="0" cellspacing="0" border="0" style="max-width:${g.contentWidth}px;width:100%;background-color:${g.contentBgColor};">
${blocksHtml}
</table>
</td></tr>
</table>
</body>
</html>`;
}

function ColorInput({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  const hexValue = value?.startsWith("rgba") || value?.startsWith("transparent") ? "#000000" : value || "#000000";
  const testId = `color-${label.toLowerCase().replace(/\s+/g, '-')}`;
  return (
    <div className="flex items-center gap-2">
      <input type="color" value={hexValue} onChange={(e) => onChange(e.target.value)} className="w-8 h-8 rounded-md border border-border cursor-pointer shrink-0" data-testid={`${testId}-picker`} />
      <div className="flex-1">
        <p className="text-xs text-muted-foreground">{label}</p>
        <Input value={value || ""} onChange={(e) => onChange(e.target.value)} className="h-7 text-xs mt-0.5" data-testid={`${testId}-input`} />
      </div>
    </div>
  );
}

function NumberSlider({ label, value, onChange, min = 0, max = 100, step = 1, unit = "px" }: {
  label: string; value: number; onChange: (v: number) => void; min?: number; max?: number; step?: number; unit?: string;
}) {
  const testId = `slider-${label.toLowerCase().replace(/\s+/g, '-')}`;
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between">
        <p className="text-xs text-muted-foreground">{label}</p>
        <span className="text-xs font-mono text-muted-foreground" data-testid={`${testId}-value`}>{value}{unit}</span>
      </div>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} className="w-full accent-primary h-1.5" data-testid={testId} />
    </div>
  );
}

function ImageUpload({ label, value, onChange }: { label: string; value?: string; onChange: (v: string) => void }) {
  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (ev) => {
        if (typeof ev.target?.result === 'string') onChange(ev.target.result);
      };
      reader.readAsDataURL(file);
    }
  };
  return (
    <div className="space-y-1.5">
      <p className="text-xs text-muted-foreground">{label}</p>
      {value && (
        <div className="relative rounded-md border border-border overflow-hidden bg-white">
          <img src={value} alt={label} className="w-full h-16 object-contain" />
          <Button variant="ghost" size="icon" className="absolute top-0 right-0 h-6 w-6" onClick={() => onChange("")} data-testid={`button-remove-${label.toLowerCase().replace(/\s+/g, '-')}`}>
            <Trash2 className="w-3 h-3" />
          </Button>
        </div>
      )}
      <Input type="file" accept="image/*" onChange={handleFile} className="text-xs h-8" data-testid={`input-upload-${label.toLowerCase().replace(/\s+/g, '-')}`} />
    </div>
  );
}

function BlockEditor({ block, onChange }: { block: EmailBlock; onChange: (b: EmailBlock) => void }) {
  const updateProp = (key: string, value: any) => {
    onChange({ ...block, props: { ...block.props, [key]: value } });
  };
  const p = block.props;

  switch (block.type) {
    case "header":
      return (
        <div className="space-y-3">
          <ImageUpload label="Logo" value={p.logoUrl} onChange={(v) => updateProp("logoUrl", v)} />
          <NumberSlider label="Largura da Logo" value={p.logoWidth || 150} onChange={(v) => updateProp("logoWidth", v)} min={50} max={400} />
          <ColorInput label="Cor de Fundo" value={p.backgroundColor || "#ffffff"} onChange={(v) => updateProp("backgroundColor", v)} />
          <NumberSlider label="Padding" value={p.padding || 20} onChange={(v) => updateProp("padding", v)} max={60} />
          <div>
            <Label className="text-xs">Alinhamento</Label>
            <Select value={p.align || "center"} onValueChange={(v) => updateProp("align", v)}>
              <SelectTrigger className="h-8 text-xs mt-1" data-testid="select-header-align"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="left">Esquerda</SelectItem>
                <SelectItem value="center">Centro</SelectItem>
                <SelectItem value="right">Direita</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
      );
    case "text":
      return (
        <div className="space-y-3">
          <div>
            <Label className="text-xs">Conteúdo (HTML permitido)</Label>
            <Textarea value={p.content || ""} onChange={(e) => updateProp("content", e.target.value)} className="text-xs mt-1 min-h-[80px]" data-testid="textarea-block-text" />
          </div>
          <ColorInput label="Cor do Texto" value={p.color || "#333333"} onChange={(v) => updateProp("color", v)} />
          <NumberSlider label="Tamanho da Fonte" value={p.fontSize || 16} onChange={(v) => updateProp("fontSize", v)} min={10} max={36} />
          <NumberSlider label="Altura da Linha" value={p.lineHeight || 1.6} onChange={(v) => updateProp("lineHeight", v)} min={1} max={2.5} step={0.1} unit="" />
          <NumberSlider label="Padding" value={p.padding || 20} onChange={(v) => updateProp("padding", v)} max={60} />
          <div>
            <Label className="text-xs">Alinhamento</Label>
            <Select value={p.align || "left"} onValueChange={(v) => updateProp("align", v)}>
              <SelectTrigger className="h-8 text-xs mt-1" data-testid="select-text-align"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="left">Esquerda</SelectItem>
                <SelectItem value="center">Centro</SelectItem>
                <SelectItem value="right">Direita</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
      );
    case "image":
      return (
        <div className="space-y-3">
          <ImageUpload label="Imagem" value={p.src} onChange={(v) => updateProp("src", v)} />
          <div>
            <Label className="text-xs">Texto alternativo</Label>
            <Input value={p.alt || ""} onChange={(e) => updateProp("alt", e.target.value)} className="h-8 text-xs mt-1" data-testid="input-image-alt" />
          </div>
          <div>
            <Label className="text-xs">Link (opcional)</Label>
            <Input value={p.href || ""} onChange={(e) => updateProp("href", e.target.value)} className="h-8 text-xs mt-1" placeholder="https://..." data-testid="input-image-href" />
          </div>
          <NumberSlider label="Arredondamento" value={p.borderRadius || 0} onChange={(v) => updateProp("borderRadius", v)} max={30} />
          <NumberSlider label="Padding" value={p.padding || 10} onChange={(v) => updateProp("padding", v)} max={60} />
        </div>
      );
    case "button":
      return (
        <div className="space-y-3">
          <div>
            <Label className="text-xs">Texto do Botão</Label>
            <Input value={p.text || ""} onChange={(e) => updateProp("text", e.target.value)} className="h-8 text-xs mt-1" data-testid="input-button-text" />
          </div>
          <div>
            <Label className="text-xs">Link</Label>
            <Input value={p.href || ""} onChange={(e) => updateProp("href", e.target.value)} className="h-8 text-xs mt-1" placeholder="https://..." data-testid="input-button-href" />
          </div>
          <ColorInput label="Cor do Botão" value={p.bgColor || "#cc2020"} onChange={(v) => updateProp("bgColor", v)} />
          <ColorInput label="Cor do Texto" value={p.textColor || "#ffffff"} onChange={(v) => updateProp("textColor", v)} />
          <NumberSlider label="Tamanho da Fonte" value={p.fontSize || 16} onChange={(v) => updateProp("fontSize", v)} min={12} max={24} />
          <NumberSlider label="Arredondamento" value={p.borderRadius || 6} onChange={(v) => updateProp("borderRadius", v)} max={30} />
          <NumberSlider label="Padding Vertical" value={p.paddingV || 14} onChange={(v) => updateProp("paddingV", v)} max={30} />
          <NumberSlider label="Padding Horizontal" value={p.paddingH || 32} onChange={(v) => updateProp("paddingH", v)} max={60} />
          <div className="flex items-center gap-2">
            <Switch checked={p.fullWidth || false} onCheckedChange={(v) => updateProp("fullWidth", v)} data-testid="switch-button-fullwidth" />
            <Label className="text-xs">Largura total</Label>
          </div>
          <div>
            <Label className="text-xs">Alinhamento</Label>
            <Select value={p.align || "center"} onValueChange={(v) => updateProp("align", v)}>
              <SelectTrigger className="h-8 text-xs mt-1" data-testid="select-button-align"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="left">Esquerda</SelectItem>
                <SelectItem value="center">Centro</SelectItem>
                <SelectItem value="right">Direita</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
      );
    case "divider":
      return (
        <div className="space-y-3">
          <ColorInput label="Cor" value={p.color || "#e5e7eb"} onChange={(v) => updateProp("color", v)} />
          <NumberSlider label="Espessura" value={p.thickness || 1} onChange={(v) => updateProp("thickness", v)} min={1} max={5} />
          <NumberSlider label="Padding" value={p.padding || 15} onChange={(v) => updateProp("padding", v)} max={40} />
        </div>
      );
    case "spacer":
      return (
        <div className="space-y-3">
          <NumberSlider label="Altura" value={p.height || 30} onChange={(v) => updateProp("height", v)} min={5} max={100} />
        </div>
      );
    case "columns":
      return (
        <div className="space-y-3">
          <div>
            <Label className="text-xs">Coluna Esquerda (HTML)</Label>
            <Textarea value={p.leftContent || ""} onChange={(e) => updateProp("leftContent", e.target.value)} className="text-xs mt-1 min-h-[60px]" data-testid="textarea-col-left" />
          </div>
          <div>
            <Label className="text-xs">Coluna Direita (HTML)</Label>
            <Textarea value={p.rightContent || ""} onChange={(e) => updateProp("rightContent", e.target.value)} className="text-xs mt-1 min-h-[60px]" data-testid="textarea-col-right" />
          </div>
          <ColorInput label="Cor do Texto" value={p.color || "#333333"} onChange={(v) => updateProp("color", v)} />
          <NumberSlider label="Tamanho da Fonte" value={p.fontSize || 14} onChange={(v) => updateProp("fontSize", v)} min={10} max={24} />
          <NumberSlider label="Proporção Esquerda" value={p.leftWidth || 50} onChange={(v) => updateProp("leftWidth", v)} min={20} max={80} unit="%" />
          <NumberSlider label="Espaço entre colunas" value={p.gap || 20} onChange={(v) => updateProp("gap", v)} max={40} />
          <NumberSlider label="Padding" value={p.padding || 20} onChange={(v) => updateProp("padding", v)} max={60} />
        </div>
      );
    case "footer":
      return (
        <div className="space-y-3">
          <div>
            <Label className="text-xs">Conteúdo</Label>
            <Textarea value={p.content || ""} onChange={(e) => updateProp("content", e.target.value)} className="text-xs mt-1 min-h-[60px]" data-testid="textarea-footer" />
          </div>
          <ColorInput label="Cor do Texto" value={p.color || "#999999"} onChange={(v) => updateProp("color", v)} />
          <ColorInput label="Cor de Fundo" value={p.backgroundColor || "#f9fafb"} onChange={(v) => updateProp("backgroundColor", v)} />
          <NumberSlider label="Tamanho da Fonte" value={p.fontSize || 12} onChange={(v) => updateProp("fontSize", v)} min={10} max={18} />
          <NumberSlider label="Padding" value={p.padding || 20} onChange={(v) => updateProp("padding", v)} max={60} />
          <div>
            <Label className="text-xs">Alinhamento</Label>
            <Select value={p.align || "center"} onValueChange={(v) => updateProp("align", v)}>
              <SelectTrigger className="h-8 text-xs mt-1" data-testid="select-footer-align"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="left">Esquerda</SelectItem>
                <SelectItem value="center">Centro</SelectItem>
                <SelectItem value="right">Direita</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
      );
    default:
      return null;
  }
}

function LivePreview({ design }: { design: EmailDesign }) {
  const html = generateFullHtml(design);
  return (
    <div className="w-full bg-white rounded-lg overflow-hidden border border-border" style={{ minHeight: 400 }}>
      <iframe srcDoc={html} className="w-full" style={{ minHeight: 600, border: 'none' }} title="Email Preview" sandbox="allow-same-origin" data-testid="iframe-email-preview" />
    </div>
  );
}

export default function TemplateEditor() {
  const params = useParams<{ id: string }>();
  const id = parseInt(params.id || "0");
  const [, setLocation] = useLocation();
  const { data: template, isLoading } = useTemplate(id);
  const updateTemplate = useUpdateTemplate();
  const { toast } = useToast();

  const [design, setDesign] = useState<EmailDesign>(DEFAULT_DESIGN);
  const [selectedBlockId, setSelectedBlockId] = useState<string | null>(null);
  const [initialized, setInitialized] = useState(false);

  useEffect(() => {
    if (template && !initialized) {
      setDesign(getDesign(template.design));
      setInitialized(true);
    }
  }, [template, initialized]);

  const updateBlock = useCallback((blockId: string, updated: EmailBlock) => {
    setDesign(prev => ({
      ...prev,
      blocks: prev.blocks.map(b => b.id === blockId ? updated : b),
    }));
  }, []);

  const addBlock = (type: string) => {
    const block = createBlock(type);
    setDesign(prev => ({ ...prev, blocks: [...prev.blocks, block] }));
    setSelectedBlockId(block.id);
  };

  const removeBlock = (blockId: string) => {
    setDesign(prev => ({ ...prev, blocks: prev.blocks.filter(b => b.id !== blockId) }));
    if (selectedBlockId === blockId) setSelectedBlockId(null);
  };

  const moveBlock = (blockId: string, direction: 'up' | 'down') => {
    setDesign(prev => {
      const blocks = [...prev.blocks];
      const idx = blocks.findIndex(b => b.id === blockId);
      if (idx < 0) return prev;
      const targetIdx = direction === 'up' ? idx - 1 : idx + 1;
      if (targetIdx < 0 || targetIdx >= blocks.length) return prev;
      [blocks[idx], blocks[targetIdx]] = [blocks[targetIdx], blocks[idx]];
      return { ...prev, blocks };
    });
  };

  const handleSave = () => {
    const htmlContent = generateFullHtml(design);
    updateTemplate.mutate(
      { id, design, htmlContent },
      {
        onSuccess: () => toast({ title: "Modelo salvo com sucesso!" }),
        onError: (err) => toast({ variant: "destructive", title: "Erro ao salvar", description: err.message }),
      }
    );
  };

  const selectedBlock = design.blocks.find(b => b.id === selectedBlockId);
  const blockLabel = (type: string) => BLOCK_TYPES.find(bt => bt.type === type)?.label || type;

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-96">
        <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!template) {
    return (
      <div className="text-center py-16 text-muted-foreground">
        Modelo não encontrado.
        <Button variant="ghost" onClick={() => setLocation("/templates")}>Voltar</Button>
      </div>
    );
  }

  const hasDesign = !!template.design;

  if (!hasDesign && !initialized) {
    return (
      <div className="flex flex-col h-[calc(100vh-4rem)]">
        <div className="flex items-center gap-3 p-3 border-b border-border bg-card/50">
          <Button variant="ghost" size="icon" onClick={() => setLocation("/templates")} data-testid="button-back-templates">
            <ArrowLeft className="w-4 h-4" />
          </Button>
          <div>
            <h2 className="font-semibold text-sm" data-testid="text-editor-title">{template.name}</h2>
            <p className="text-xs text-muted-foreground">{template.subject}</p>
          </div>
        </div>
        <div className="flex flex-col items-center justify-center flex-1 gap-6 p-8">
          <div className="max-w-md text-center space-y-3">
            <MailIcon className="w-12 h-12 mx-auto text-muted-foreground" />
            <h3 className="text-lg font-semibold">Modelo com HTML Personalizado</h3>
            <p className="text-sm text-muted-foreground">
              Este modelo foi criado com HTML personalizado. Você pode iniciar o editor visual com um template em branco (o HTML original será preservado até você salvar).
            </p>
          </div>
          <div className="flex gap-3">
            <Button variant="outline" onClick={() => setLocation("/templates")} data-testid="button-cancel-convert">
              Voltar
            </Button>
            <Button onClick={() => { setDesign(DEFAULT_DESIGN); setInitialized(true); }} data-testid="button-start-visual">
              Iniciar Editor Visual
            </Button>
          </div>
          <div className="w-full max-w-2xl mt-4">
            <p className="text-xs text-muted-foreground mb-2">Preview do HTML atual:</p>
            <div className="bg-white rounded-lg border overflow-hidden" style={{ height: 300 }}>
              <iframe srcDoc={template.htmlContent} className="w-full h-full" title="Preview" sandbox="allow-same-origin" />
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-[calc(100vh-4rem)]">
      <div className="flex items-center justify-between gap-2 p-3 border-b border-border bg-card/50">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon" onClick={() => setLocation("/templates")} data-testid="button-back-templates">
            <ArrowLeft className="w-4 h-4" />
          </Button>
          <div>
            <h2 className="font-semibold text-sm" data-testid="text-editor-title">{template.name}</h2>
            <p className="text-xs text-muted-foreground">{template.subject}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" className="gap-1.5" onClick={() => {
            const w = window.open('', '_blank');
            if (w) { w.document.write(generateFullHtml(design)); w.document.close(); }
          }} data-testid="button-preview-fullscreen">
            <Eye className="w-3.5 h-3.5" /> Preview
          </Button>
          <Button size="sm" className="gap-1.5" onClick={handleSave} disabled={updateTemplate.isPending} data-testid="button-save-template-design">
            {updateTemplate.isPending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />} Salvar
          </Button>
        </div>
      </div>

      <div className="flex flex-1 overflow-hidden">
        <div className="w-80 shrink-0 border-r border-border overflow-y-auto bg-card/30">
          <Accordion type="multiple" defaultValue={["global", "blocks", "selected"]} className="px-3">
            <AccordionItem value="global">
              <AccordionTrigger className="text-xs font-semibold py-2" data-testid="accordion-global">Configurações Gerais</AccordionTrigger>
              <AccordionContent className="space-y-3 pb-4">
                <ColorInput label="Fundo do Email" value={design.global.backgroundColor} onChange={(v) => setDesign(prev => ({ ...prev, global: { ...prev.global, backgroundColor: v } }))} />
                <ColorInput label="Fundo do Conteúdo" value={design.global.contentBgColor} onChange={(v) => setDesign(prev => ({ ...prev, global: { ...prev.global, contentBgColor: v } }))} />
                <NumberSlider label="Largura do Conteúdo" value={design.global.contentWidth} onChange={(v) => setDesign(prev => ({ ...prev, global: { ...prev.global, contentWidth: v } }))} min={400} max={800} />
                <div>
                  <Label className="text-xs">Fonte</Label>
                  <Select value={design.global.fontFamily} onValueChange={(v) => setDesign(prev => ({ ...prev, global: { ...prev.global, fontFamily: v } }))}>
                    <SelectTrigger className="h-8 text-xs mt-1" data-testid="select-font-family"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Arial, Helvetica, sans-serif">Arial</SelectItem>
                      <SelectItem value="'Helvetica Neue', Helvetica, sans-serif">Helvetica Neue</SelectItem>
                      <SelectItem value="Georgia, serif">Georgia</SelectItem>
                      <SelectItem value="'Times New Roman', Times, serif">Times New Roman</SelectItem>
                      <SelectItem value="Verdana, Geneva, sans-serif">Verdana</SelectItem>
                      <SelectItem value="Tahoma, Geneva, sans-serif">Tahoma</SelectItem>
                      <SelectItem value="'Trebuchet MS', sans-serif">Trebuchet MS</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </AccordionContent>
            </AccordionItem>

            <AccordionItem value="blocks">
              <AccordionTrigger className="text-xs font-semibold py-2" data-testid="accordion-blocks">Blocos ({design.blocks.length})</AccordionTrigger>
              <AccordionContent className="space-y-1 pb-4">
                {design.blocks.length === 0 && (
                  <p className="text-xs text-muted-foreground text-center py-2">Nenhum bloco. Adicione blocos abaixo.</p>
                )}
                {design.blocks.map((block, idx) => (
                  <div
                    key={block.id}
                    className={`flex items-center gap-1 p-1.5 rounded-md cursor-pointer text-xs transition-colors ${selectedBlockId === block.id ? 'bg-primary/10 border border-primary/30' : 'hover-elevate border border-transparent'}`}
                    onClick={() => setSelectedBlockId(block.id)}
                    data-testid={`block-item-${block.id}`}
                  >
                    <GripVertical className="w-3 h-3 text-muted-foreground shrink-0" />
                    <span className="flex-1 truncate">{blockLabel(block.type)}</span>
                    <Button variant="ghost" size="icon" className="h-5 w-5 shrink-0" onClick={(e) => { e.stopPropagation(); moveBlock(block.id, 'up'); }} disabled={idx === 0} data-testid={`button-move-up-${block.id}`}>
                      <ChevronUp className="w-3 h-3" />
                    </Button>
                    <Button variant="ghost" size="icon" className="h-5 w-5 shrink-0" onClick={(e) => { e.stopPropagation(); moveBlock(block.id, 'down'); }} disabled={idx === design.blocks.length - 1} data-testid={`button-move-down-${block.id}`}>
                      <ChevronDown className="w-3 h-3" />
                    </Button>
                    <Button variant="ghost" size="icon" className="h-5 w-5 shrink-0 text-muted-foreground" onClick={(e) => { e.stopPropagation(); removeBlock(block.id); }} data-testid={`button-remove-${block.id}`}>
                      <Trash2 className="w-3 h-3" />
                    </Button>
                  </div>
                ))}

                <div className="pt-2 border-t border-border/50 mt-2">
                  <p className="text-xs text-muted-foreground mb-2">Adicionar Bloco</p>
                  <div className="grid grid-cols-2 gap-1.5">
                    {BLOCK_TYPES.map(bt => (
                      <Button key={bt.type} variant="outline" size="sm" className="gap-1.5 text-xs justify-start h-8" onClick={() => addBlock(bt.type)} data-testid={`button-add-${bt.type}`}>
                        <bt.icon className="w-3 h-3 shrink-0" /> {bt.label}
                      </Button>
                    ))}
                  </div>
                </div>
              </AccordionContent>
            </AccordionItem>

            {selectedBlock && (
              <AccordionItem value="selected">
                <AccordionTrigger className="text-xs font-semibold py-2" data-testid="accordion-selected">
                  Editar: {blockLabel(selectedBlock.type)}
                </AccordionTrigger>
                <AccordionContent className="pb-4">
                  <BlockEditor block={selectedBlock} onChange={(b) => updateBlock(selectedBlock.id, b)} />
                </AccordionContent>
              </AccordionItem>
            )}
          </Accordion>
        </div>

        <div className="flex-1 overflow-y-auto p-6" style={{ backgroundColor: design.global.backgroundColor }}>
          <div className="mx-auto" style={{ maxWidth: design.global.contentWidth + 40 }}>
            <LivePreview design={design} />
          </div>
        </div>
      </div>
    </div>
  );
}
