import { useTemplates, useCreateTemplate, useUpdateTemplate, useDeleteTemplate } from "@/hooks/use-templates";
import { useState, useEffect } from "react";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Loader2, Plus, Trash2, Eye, Pencil, Info, Copy } from "lucide-react";
import type { Template } from "@shared/schema";

const AVAILABLE_VARIABLES = [
  { key: "{{name}}", label: "Nome", description: "Nome do contato" },
  { key: "{{email}}", label: "Email", description: "Email do contato" },
  { key: "{{company}}", label: "Empresa", description: "Empresa do contato" },
  { key: "{{template_name}}", label: "Modelo", description: "Nome do modelo de email" },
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
        Use estas variáveis no HTML ou no texto de pré-visualização. Serão substituídas pelos dados de cada contato no envio.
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

function TemplateDialog({ 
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
      setContent(editTemplate.htmlContent);
    } else {
      setName("");
      setSubject("");
      setPreheader("");
      setContent("");
    }
  }, [editTemplate, open]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const payload = { name, subject, preheader: preheader || null, htmlContent: content };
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
          setName(""); setSubject(""); setPreheader(""); setContent("");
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
          if (titleEl?.textContent?.trim() && !subject) {
            setSubject(titleEl.textContent.trim());
          }

          const preheaderEl = doc.querySelector('div[style*="display:none"], div[style*="display: none"], span[style*="display:none"], span[style*="display: none"]');
          if (preheaderEl?.textContent?.trim() && !preheader) {
            setPreheader(preheaderEl.textContent.trim());
          }

          if (!preheader && !preheaderEl) {
            const metaPreheader = doc.querySelector('meta[name="preheader"], meta[name="preview"]');
            if (metaPreheader?.getAttribute("content")?.trim()) {
              setPreheader(metaPreheader.getAttribute("content")!.trim());
            }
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
          <DialogTitle>{isEditing ? "Editar Modelo de Email" : "Criar Modelo de Email"}</DialogTitle>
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
            srcDoc={content} 
            className="w-full h-full" 
            style={{ minHeight: "400px" }}
            title="Preview" 
            sandbox="allow-same-origin"
          />
        </div>
      </DialogContent>
    </Dialog>
  );
}

export default function Templates() {
  const { data: templates, isLoading } = useTemplates();
  const deleteTemplate = useDeleteTemplate();
  const { toast } = useToast();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingTemplate, setEditingTemplate] = useState<Template | null>(null);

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
    setDialogOpen(true);
  };

  const handleNew = () => {
    setEditingTemplate(null);
    setDialogOpen(true);
  };

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-3xl font-bold font-display text-gradient-primary">Modelos de Email</h2>
          <p className="text-muted-foreground mt-2">Gerencie seus modelos de email HTML.</p>
        </div>
        <Button className="gap-2" onClick={handleNew} data-testid="button-new-template">
          <Plus className="w-4 h-4" /> Novo Modelo
        </Button>
      </div>

      <TemplateDialog 
        editTemplate={editingTemplate} 
        open={dialogOpen} 
        onOpenChange={(open) => { setDialogOpen(open); if (!open) setEditingTemplate(null); }} 
      />

      {isLoading ? (
        <div className="grid gap-6 md:grid-cols-3">
          {[1,2,3].map(i => <div key={i} className="h-64 bg-card/50 rounded-xl animate-pulse" />)}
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
                <CardTitle className="truncate">{template.name}</CardTitle>
                <p className="text-sm text-muted-foreground line-clamp-1">{template.subject}</p>
                {template.preheader && (
                  <p className="text-xs text-muted-foreground/70 line-clamp-1 italic" data-testid={`text-preheader-${template.id}`}>
                    {template.preheader}
                  </p>
                )}
              </CardHeader>
              <CardContent className="flex-1 h-36 m-6 mt-0 rounded border border-border/30 overflow-hidden relative bg-white">
                <iframe
                  srcDoc={template.htmlContent}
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
                    onClick={() => handleEdit(template)}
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
