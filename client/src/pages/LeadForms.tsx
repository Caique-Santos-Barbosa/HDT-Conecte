import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useLocation } from "wouter";
import type { LeadForm } from "@shared/schema";
import { Card, CardContent, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import { Skeleton } from "@/components/ui/skeleton";
import { 
  Plus, Trash2, Copy, ExternalLink, Users, 
  Calendar, Tag, FileInput, Pencil, Palette
} from "lucide-react";

const AVAILABLE_FIELDS = [
  { key: "name", label: "Nome", required: false },
  { key: "email", label: "E-mail", required: true },
  { key: "phone", label: "Celular", required: false },
  { key: "company", label: "Empresa", required: false },
  { key: "howFound", label: "Como conheceu", required: false },
];

function generateSlug(name: string): string {
  return name
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .substring(0, 50);
}

function FormDialog({ 
  open, 
  onClose, 
  editForm 
}: { 
  open: boolean; 
  onClose: () => void; 
  editForm?: LeadForm | null;
}) {
  const { toast } = useToast();
  const isEdit = !!editForm;
  const [name, setName] = useState(editForm?.name || "");
  const [tag, setTag] = useState(editForm?.tag || "");
  const [eventTitle, setEventTitle] = useState(editForm?.eventTitle || "");
  const [eventDate, setEventDate] = useState(editForm?.eventDate || "");
  const [eventDetails, setEventDetails] = useState(editForm?.eventDetails || "");
  const [description, setDescription] = useState(editForm?.description || "");
  const [accentColor, setAccentColor] = useState(editForm?.accentColor || "#cc2020");
  const [selectedFields, setSelectedFields] = useState<string[]>(
    (editForm?.fields as string[]) || ["name", "email", "phone", "company"]
  );

  const createMutation = useMutation({
    mutationFn: async (data: any) => {
      const res = await apiRequest("POST", "/api/lead-forms", data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/lead-forms"] });
      toast({ title: "Formulário criado com sucesso!" });
      onClose();
    },
    onError: () => {
      toast({ title: "Erro ao criar formulário", variant: "destructive" });
    },
  });

  const updateMutation = useMutation({
    mutationFn: async (data: any) => {
      const res = await apiRequest("PUT", `/api/lead-forms/${editForm!.id}`, data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/lead-forms"] });
      toast({ title: "Formulário atualizado com sucesso!" });
      onClose();
    },
    onError: () => {
      toast({ title: "Erro ao atualizar formulário", variant: "destructive" });
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !tag.trim()) return;
    
    const data: any = {
      name: name.trim(),
      tag: tag.trim(),
      eventTitle: eventTitle.trim() || null,
      eventDate: eventDate.trim() || null,
      eventDetails: eventDetails.trim() || null,
      description: description.trim() || null,
      accentColor,
      fields: selectedFields,
      active: editForm?.active ?? true,
    };

    if (isEdit) {
      updateMutation.mutate(data);
    } else {
      data.slug = generateSlug(name);
      createMutation.mutate(data);
    }
  };

  const toggleField = (key: string) => {
    if (key === "email") return;
    setSelectedFields(prev =>
      prev.includes(key) ? prev.filter(f => f !== key) : [...prev, key]
    );
  };

  const isPending = createMutation.isPending || updateMutation.isPending;

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-[550px] max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{isEdit ? "Editar Formulário" : "Novo Formulário de Captura"}</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label>Nome do Formulário *</Label>
            <Input 
              value={name} 
              onChange={(e) => setName(e.target.value)} 
              placeholder="Ex: Webinar BESS 2026"
              data-testid="input-form-name"
            />
          </div>

          <div className="space-y-2">
            <Label>Tag dos Contatos *</Label>
            <Input 
              value={tag} 
              onChange={(e) => setTag(e.target.value)} 
              placeholder="Ex: webinar-bess-2026"
              data-testid="input-form-tag"
            />
            <p className="text-xs text-muted-foreground">
              Os contatos capturados receberão esta tag automaticamente
            </p>
          </div>

          <div className="space-y-2">
            <Label>Descrição</Label>
            <Textarea 
              value={description} 
              onChange={(e) => setDescription(e.target.value)} 
              placeholder="Descrição breve do formulário"
              data-testid="input-form-description"
            />
          </div>

          <div className="border-t border-border/50 pt-4">
            <Label className="text-base font-semibold">Detalhes do Evento</Label>
          </div>

          <div className="space-y-2">
            <Label>Título do Evento</Label>
            <Input 
              value={eventTitle} 
              onChange={(e) => setEventTitle(e.target.value)} 
              placeholder="Ex: Trilhas de Conhecimento - BESS"
              data-testid="input-event-title"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Data do Evento</Label>
              <Input 
                value={eventDate} 
                onChange={(e) => setEventDate(e.target.value)} 
                placeholder="Ex: 12 de Fevereiro, 19h"
                data-testid="input-event-date"
              />
            </div>
            <div className="space-y-2">
              <Label>Cor de Destaque</Label>
              <div className="flex items-center gap-2">
                <input 
                  type="color" 
                  value={accentColor} 
                  onChange={(e) => setAccentColor(e.target.value)}
                  className="w-10 h-9 rounded-md border border-border cursor-pointer"
                  data-testid="input-accent-color"
                />
                <Input value={accentColor} onChange={(e) => setAccentColor(e.target.value)} className="flex-1" />
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <Label>Detalhes Adicionais</Label>
            <Textarea 
              value={eventDetails} 
              onChange={(e) => setEventDetails(e.target.value)} 
              placeholder="Informações adicionais sobre o evento"
              data-testid="input-event-details"
            />
          </div>

          <div className="border-t border-border/50 pt-4 space-y-3">
            <Label className="text-base font-semibold">Campos do Formulário</Label>
            <div className="space-y-2">
              {AVAILABLE_FIELDS.map(field => (
                <div key={field.key} className="flex items-center justify-between">
                  <span className="text-sm">{field.label} {field.required && <span className="text-destructive">*</span>}</span>
                  <Switch 
                    checked={selectedFields.includes(field.key)} 
                    onCheckedChange={() => toggleField(field.key)}
                    disabled={field.required}
                    data-testid={`switch-field-${field.key}`}
                  />
                </div>
              ))}
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={onClose} data-testid="button-cancel-form">
              Cancelar
            </Button>
            <Button 
              type="submit" 
              disabled={!name.trim() || !tag.trim() || isPending}
              data-testid="button-save-form"
            >
              {isPending ? "Salvando..." : isEdit ? "Salvar Alterações" : "Criar Formulário"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export default function LeadForms() {
  const { toast } = useToast();
  const [, setLocation] = useLocation();
  const [createOpen, setCreateOpen] = useState(false);
  const [editForm, setEditForm] = useState<LeadForm | null>(null);

  const { data: forms, isLoading } = useQuery<LeadForm[]>({
    queryKey: ["/api/lead-forms"],
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: number) => {
      await apiRequest("DELETE", `/api/lead-forms/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/lead-forms"] });
      toast({ title: "Formulário excluído" });
    },
  });

  const toggleActiveMutation = useMutation({
    mutationFn: async ({ id, active }: { id: number; active: boolean }) => {
      const res = await apiRequest("PUT", `/api/lead-forms/${id}`, { active });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/lead-forms"] });
    },
  });

  const copyLink = (slug: string) => {
    const url = `${window.location.origin}/f/${slug}`;
    navigator.clipboard.writeText(url);
    toast({ title: "Link copiado!", description: url });
  };

  const openPublicForm = (slug: string) => {
    window.open(`/f/${slug}`, "_blank");
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight" data-testid="text-page-title">
            Captura de Leads
          </h1>
          <p className="text-muted-foreground mt-1">
            Crie formulários de inscrição para capturar contatos automaticamente
          </p>
        </div>
        <Button className="gap-2" onClick={() => setCreateOpen(true)} data-testid="button-create-form">
          <Plus className="w-4 h-4" /> Novo Formulário
        </Button>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3].map(i => (
            <Card key={i}>
              <CardContent className="p-6 space-y-3">
                <Skeleton className="h-6 w-3/4" />
                <Skeleton className="h-4 w-1/2" />
                <Skeleton className="h-4 w-full" />
              </CardContent>
            </Card>
          ))}
        </div>
      ) : forms?.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-16 text-center">
            <FileInput className="w-12 h-12 text-muted-foreground/50 mb-4" />
            <h3 className="text-lg font-semibold mb-2">Nenhum formulário criado</h3>
            <p className="text-muted-foreground text-sm mb-4">
              Crie seu primeiro formulário para começar a capturar leads
            </p>
            <Button onClick={() => setCreateOpen(true)} data-testid="button-create-first-form">
              <Plus className="w-4 h-4 mr-2" /> Criar Formulário
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {forms?.map(form => (
            <Card key={form.id} data-testid={`card-form-${form.id}`}>
              <CardHeader className="flex flex-row items-start justify-between gap-2 pb-3">
                <div className="space-y-1 min-w-0">
                  <CardTitle className="text-lg truncate" data-testid={`text-form-name-${form.id}`}>
                    {form.name}
                  </CardTitle>
                  {form.eventTitle && (
                    <p className="text-xs text-muted-foreground truncate">{form.eventTitle}</p>
                  )}
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <Switch 
                    checked={form.active} 
                    onCheckedChange={(checked) => toggleActiveMutation.mutate({ id: form.id, active: checked })}
                    data-testid={`switch-active-${form.id}`}
                  />
                </div>
              </CardHeader>
              <CardContent className="space-y-3 pb-3">
                <div className="flex items-center gap-2 flex-wrap">
                  <Badge variant="secondary" className="gap-1">
                    <Tag className="w-3 h-3" />
                    {form.tag}
                  </Badge>
                  <Badge variant={form.active ? "default" : "outline"}>
                    {form.active ? "Ativo" : "Inativo"}
                  </Badge>
                </div>

                <div className="flex items-center gap-4 text-sm text-muted-foreground">
                  <span className="flex items-center gap-1">
                    <Users className="w-3.5 h-3.5" />
                    {form.submissions || 0} inscrições
                  </span>
                  {form.eventDate && (
                    <span className="flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5" />
                      {form.eventDate}
                    </span>
                  )}
                </div>

                {form.description && (
                  <p className="text-xs text-muted-foreground overflow-hidden" style={{ display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical' }}>{form.description}</p>
                )}
              </CardContent>
              <CardFooter className="flex items-center justify-between gap-2 pt-2 border-t border-border/30">
                <div className="flex items-center gap-1">
                  <Button 
                    variant="ghost" 
                    size="icon"
                    onClick={() => setEditForm(form)}
                    data-testid={`button-edit-form-${form.id}`}
                  >
                    <Pencil className="w-4 h-4" />
                  </Button>
                  <Button 
                    variant="ghost" 
                    size="icon"
                    onClick={() => setLocation(`/lead-forms/${form.id}/editor`)}
                    data-testid={`button-design-form-${form.id}`}
                  >
                    <Palette className="w-4 h-4" />
                  </Button>
                  <Button 
                    variant="ghost" 
                    size="icon"
                    onClick={() => copyLink(form.slug)}
                    data-testid={`button-copy-link-${form.id}`}
                  >
                    <Copy className="w-4 h-4" />
                  </Button>
                  <Button 
                    variant="ghost" 
                    size="icon"
                    onClick={() => openPublicForm(form.slug)}
                    data-testid={`button-open-form-${form.id}`}
                  >
                    <ExternalLink className="w-4 h-4" />
                  </Button>
                </div>
                <Button 
                  variant="ghost" 
                  size="icon"
                  onClick={() => deleteMutation.mutate(form.id)}
                  data-testid={`button-delete-form-${form.id}`}
                >
                  <Trash2 className="w-4 h-4 text-destructive" />
                </Button>
              </CardFooter>
            </Card>
          ))}
        </div>
      )}

      {createOpen && (
        <FormDialog open={createOpen} onClose={() => setCreateOpen(false)} />
      )}

      {editForm && (
        <FormDialog open={!!editForm} onClose={() => setEditForm(null)} editForm={editForm} />
      )}
    </div>
  );
}
