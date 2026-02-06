import { useTemplates, useCreateTemplate, useUpdateTemplate, useDeleteTemplate } from "@/hooks/use-templates";
import { useState, useEffect } from "react";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Loader2, Plus, Trash2, Eye, Pencil } from "lucide-react";
import type { Template } from "@shared/schema";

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
  const [content, setContent] = useState("");
  const createTemplate = useCreateTemplate();
  const updateTemplate = useUpdateTemplate();
  const { toast } = useToast();
  const isEditing = !!editTemplate;

  useEffect(() => {
    if (editTemplate) {
      setName(editTemplate.name);
      setSubject(editTemplate.subject);
      setContent(editTemplate.htmlContent);
    } else {
      setName("");
      setSubject("");
      setContent("");
    }
  }, [editTemplate, open]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isEditing) {
      updateTemplate.mutate({ id: editTemplate.id, name, subject, htmlContent: content }, {
        onSuccess: () => {
          onOpenChange(false);
          toast({ title: "Modelo atualizado" });
        },
        onError: (err) => toast({ variant: "destructive", title: "Erro", description: err.message }),
      });
    } else {
      createTemplate.mutate({ name, subject, htmlContent: content }, {
        onSuccess: () => {
          onOpenChange(false);
          setName(""); setSubject(""); setContent("");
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
        if (typeof text === 'string') setContent(text);
      };
      reader.readAsText(file);
    }
  };

  const isPending = createTemplate.isPending || updateTemplate.isPending;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[600px]">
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

function PreviewDialog({ content }: { content: string }) {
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
        <div className="w-full h-full bg-white rounded-lg overflow-hidden border">
          <iframe 
            srcDoc={content} 
            className="w-full h-full" 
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
            <Card key={template.id} className="border-border/40 bg-card/50 backdrop-blur-sm hover:border-primary/50 transition-colors group" data-testid={`card-template-${template.id}`}>
              <CardHeader>
                <CardTitle>{template.name}</CardTitle>
                <p className="text-sm text-muted-foreground line-clamp-1">{template.subject}</p>
              </CardHeader>
              <CardContent className="h-32 bg-background/50 m-6 mt-0 rounded border border-border/30 overflow-hidden relative">
                 <div className="absolute inset-0 p-2 text-[10px] text-muted-foreground font-mono opacity-50 overflow-hidden">
                   {template.htmlContent.slice(0, 300)}...
                 </div>
              </CardContent>
              <CardFooter className="flex justify-between gap-2">
                <PreviewDialog content={template.htmlContent} />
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
