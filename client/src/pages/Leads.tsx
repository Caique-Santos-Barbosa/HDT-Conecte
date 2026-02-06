import { useLeads, useCreateLead, useUpdateLead, useDeleteLead, useImportLeads, useAllTags } from "@/hooks/use-leads";
import { useState, useEffect } from "react";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Badge } from "@/components/ui/badge";
import { Loader2, Plus, Upload, Trash2, Search, Filter, Pencil, X, Tag, Download, ChevronLeft, ChevronRight } from "lucide-react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { insertLeadSchema, type Lead } from "@shared/schema";
import { z } from "zod";

function ImportDialog() {
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const importLeads = useImportLeads();

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const formData = new FormData();
    formData.append("file", file);

    importLeads.mutate(formData, {
      onSuccess: (data) => {
        toast({ title: "Importação concluída", description: `${data.imported} contatos importados. ${data.duplicates} duplicados ignorados.` });
        setOpen(false);
      },
      onError: (err) => toast({ variant: "destructive", title: "Falha na importação", description: err.message }),
    });
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" className="gap-2" data-testid="button-import-leads">
          <Upload className="w-4 h-4" /> Importar
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Importar Contatos</DialogTitle>
        </DialogHeader>
        <div className="grid gap-4 py-4">
          <div className="flex items-center justify-center w-full">
            <label className="flex flex-col items-center justify-center w-full h-32 border-2 border-dashed rounded-xl cursor-pointer hover:bg-muted/50 transition-colors border-muted-foreground/25">
              <div className="flex flex-col items-center justify-center pt-5 pb-6">
                {importLeads.isPending ? (
                  <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
                ) : (
                  <>
                    <Upload className="w-8 h-8 mb-3 text-muted-foreground" />
                    <p className="mb-2 text-sm text-muted-foreground"><span className="font-semibold">Clique para enviar</span> ou arraste e solte</p>
                    <p className="text-xs text-muted-foreground">CSV, XLSX, TXT ou JSON</p>
                  </>
                )}
              </div>
              <input type="file" accept=".csv,.xlsx,.xls,.txt,.json" className="hidden" onChange={handleFile} disabled={importLeads.isPending} data-testid="input-import-file" />
            </label>
          </div>
          <div className="flex items-center justify-between pt-2 border-t border-border/40">
            <p className="text-xs text-muted-foreground">
              Colunas aceitas: TAG, NOME_COMPLETO, EMAIL, TELEFONE, EMPRESA, CIDADE, ESTADO, CPF_CNPJ
            </p>
            <Button variant="ghost" size="sm" className="gap-1.5 text-xs" asChild data-testid="button-download-csv-template">
              <a href="/api/leads/csv-template" download>
                <Download className="w-3.5 h-3.5" /> Baixar Modelo
              </a>
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function LeadDialog({ editLead, open, onOpenChange }: { editLead?: Lead | null; open: boolean; onOpenChange: (open: boolean) => void }) {
  const createLead = useCreateLead();
  const updateLead = useUpdateLead();
  const { toast } = useToast();
  const isEditing = !!editLead;

  const form = useForm<z.infer<typeof insertLeadSchema>>({
    resolver: zodResolver(insertLeadSchema),
    defaultValues: {
      name: editLead?.name || "",
      email: editLead?.email || "",
      company: editLead?.company || "",
      phone: editLead?.phone || "",
      city: editLead?.city || "",
      state: editLead?.state || "",
      document: editLead?.document || "",
      tags: editLead?.tags || [],
      status: editLead?.status || "active",
    },
  });

  const onSubmit = (data: z.infer<typeof insertLeadSchema>) => {
    if (isEditing) {
      updateLead.mutate({ id: editLead.id, ...data }, {
        onSuccess: () => {
          onOpenChange(false);
          toast({ title: "Contato atualizado" });
        },
        onError: (err) => toast({ variant: "destructive", title: "Erro", description: err.message }),
      });
    } else {
      createLead.mutate(data, {
        onSuccess: () => {
          onOpenChange(false);
          form.reset();
          toast({ title: "Contato criado", description: "Novo contato adicionado com sucesso." });
        },
        onError: (err) => toast({ variant: "destructive", title: "Erro", description: err.message }),
      });
    }
  };

  const isPending = createLead.isPending || updateLead.isPending;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{isEditing ? "Editar Contato" : "Adicionar Contato"}</DialogTitle>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Nome</FormLabel>
                  <FormControl><Input {...field} value={field.value || ''} data-testid="input-lead-name" /></FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="email"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Email</FormLabel>
                  <FormControl><Input {...field} data-testid="input-lead-email" /></FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="company"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Empresa</FormLabel>
                  <FormControl><Input {...field} value={field.value || ''} data-testid="input-lead-company" /></FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="phone"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Telefone</FormLabel>
                  <FormControl><Input {...field} value={field.value || ''} data-testid="input-lead-phone" /></FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <div className="grid grid-cols-2 gap-3">
              <FormField
                control={form.control}
                name="city"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Cidade</FormLabel>
                    <FormControl><Input {...field} value={field.value || ''} data-testid="input-lead-city" /></FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="state"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Estado</FormLabel>
                    <FormControl><Input {...field} value={field.value || ''} data-testid="input-lead-state" /></FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
            <FormField
              control={form.control}
              name="document"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>CPF/CNPJ</FormLabel>
                  <FormControl><Input {...field} value={field.value || ''} placeholder="000.000.000-00" data-testid="input-lead-document" /></FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="status"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Status</FormLabel>
                  <FormControl>
                    <select 
                      className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                      {...field}
                      data-testid="select-lead-status"
                    >
                      <option value="active">Ativo</option>
                      <option value="inactive">Inativo</option>
                    </select>
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <TagsField form={form} />
            <Button type="submit" className="w-full" disabled={isPending} data-testid="button-save-lead">
              {isPending && <Loader2 className="mr-2 w-4 h-4 animate-spin" />}
              {isEditing ? "Salvar Alterações" : "Salvar Contato"}
            </Button>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}

function TagsField({ form }: { form: any }) {
  const [newTag, setNewTag] = useState("");
  const tags: string[] = form.watch("tags") || [];

  const addTag = () => {
    const tag = newTag.trim();
    if (tag && !tags.includes(tag)) {
      form.setValue("tags", [...tags, tag]);
    }
    setNewTag("");
  };

  const removeTag = (tagToRemove: string) => {
    form.setValue("tags", tags.filter(t => t !== tagToRemove));
  };

  return (
    <div className="space-y-2">
      <label className="text-sm font-medium">Tags</label>
      <div className="flex gap-2">
        <Input 
          value={newTag} 
          onChange={e => setNewTag(e.target.value)} 
          placeholder="Adicionar tag..." 
          onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); addTag(); } }}
          data-testid="input-lead-tag"
        />
        <Button type="button" variant="outline" size="icon" onClick={addTag} data-testid="button-add-tag">
          <Tag className="w-4 h-4" />
        </Button>
      </div>
      {tags.length > 0 && (
        <div className="flex gap-1 flex-wrap">
          {tags.map(tag => (
            <Badge key={tag} variant="secondary" className="gap-1">
              {tag}
              <button type="button" onClick={() => removeTag(tag)} className="ml-1" data-testid={`button-remove-tag-${tag}`}>
                <X className="w-3 h-3" />
              </button>
            </Badge>
          ))}
        </div>
      )}
    </div>
  );
}

export default function Leads() {
  const [search, setSearch] = useState("");
  const [filterTag, setFilterTag] = useState("");
  const [page, setPage] = useState(1);
  const { data: leadsData, isLoading } = useLeads({ search, tag: filterTag || undefined, page, pageSize: 50 });
  const leads = leadsData?.data;
  const totalLeads = leadsData?.total || 0;
  const totalPages = Math.ceil(totalLeads / 50);
  const deleteLead = useDeleteLead();
  const { toast } = useToast();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingLead, setEditingLead] = useState<Lead | null>(null);
  const { data: allTags = [] } = useAllTags();

  useEffect(() => { setPage(1); }, [search, filterTag]);

  const handleDelete = (id: number) => {
    if (confirm("Tem certeza que deseja excluir este contato?")) {
      deleteLead.mutate(id, {
        onSuccess: () => toast({ title: "Contato excluído" }),
        onError: () => toast({ variant: "destructive", title: "Falha ao excluir" }),
      });
    }
  };

  const handleEdit = (lead: Lead) => {
    setEditingLead(lead);
    setDialogOpen(true);
  };

  const handleNew = () => {
    setEditingLead(null);
    setDialogOpen(true);
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-3xl font-bold font-display text-gradient-primary">Contatos</h2>
          <p className="text-muted-foreground mt-2">Gerencie sua lista de contatos e assinantes.</p>
        </div>
        <div className="flex items-center gap-2">
          <ImportDialog />
          <Button className="gap-2" onClick={handleNew} data-testid="button-add-lead">
            <Plus className="w-4 h-4" /> Novo Contato
          </Button>
        </div>
      </div>

      <LeadDialog editLead={editingLead} open={dialogOpen} onOpenChange={(open) => { setDialogOpen(open); if (!open) setEditingLead(null); }} />

      <div className="flex items-center gap-4 bg-card/50 p-4 rounded-xl border border-border/40 backdrop-blur-sm">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input 
            placeholder="Buscar contatos..." 
            className="pl-9 bg-background/50 border-border/50"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            data-testid="input-search-leads"
          />
        </div>
        {allTags.length > 0 && (
          <div className="flex gap-1 flex-wrap">
            <Badge 
              variant={!filterTag ? "default" : "outline"} 
              className="cursor-pointer"
              onClick={() => setFilterTag("")}
              data-testid="button-filter-all"
            >
              Todos
            </Badge>
            {allTags.map(tag => (
              <Badge 
                key={tag} 
                variant={filterTag === tag ? "default" : "outline"} 
                className="cursor-pointer"
                onClick={() => setFilterTag(filterTag === tag ? "" : tag)}
                data-testid={`button-filter-tag-${tag}`}
              >
                {tag}
              </Badge>
            ))}
          </div>
        )}
      </div>

      <div className="rounded-xl border border-border/40 overflow-hidden bg-card/50 backdrop-blur-sm">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent border-border/40">
              <TableHead>Nome</TableHead>
              <TableHead>Email</TableHead>
              <TableHead>Empresa</TableHead>
              <TableHead>Cidade/UF</TableHead>
              <TableHead>CPF/CNPJ</TableHead>
              <TableHead>Tags</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Ações</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow>
                <TableCell colSpan={8} className="text-center h-32">
                  <Loader2 className="w-8 h-8 animate-spin mx-auto text-muted-foreground" />
                </TableCell>
              </TableRow>
            ) : leads?.length === 0 ? (
              <TableRow>
                <TableCell colSpan={8} className="text-center h-32 text-muted-foreground">
                  Nenhum contato encontrado. Adicione ou importe contatos para começar.
                </TableCell>
              </TableRow>
            ) : (
              leads?.map((lead) => (
                <TableRow key={lead.id} className="hover:bg-white/5 border-border/40" data-testid={`row-lead-${lead.id}`}>
                  <TableCell className="font-medium">{lead.name || "-"}</TableCell>
                  <TableCell>{lead.email}</TableCell>
                  <TableCell>{lead.company || "-"}</TableCell>
                  <TableCell className="text-sm">
                    {lead.city || lead.state ? `${lead.city || ""}${lead.city && lead.state ? "/" : ""}${lead.state || ""}` : "-"}
                  </TableCell>
                  <TableCell className="text-sm">{lead.document || "-"}</TableCell>
                  <TableCell>
                    <div className="flex gap-1 flex-wrap">
                      {lead.tags?.map((tag: string) => (
                        <Badge key={tag} variant="secondary" className="text-xs">{tag}</Badge>
                      ))}
                    </div>
                  </TableCell>
                  <TableCell>
                    <Badge variant={lead.status === "active" ? "default" : "secondary"}>
                      {lead.status === "active" ? "Ativo" : "Inativo"}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex items-center justify-end gap-1">
                      <Button 
                        variant="ghost" 
                        size="icon" 
                        onClick={() => handleEdit(lead)}
                        data-testid={`button-edit-lead-${lead.id}`}
                      >
                        <Pencil className="w-4 h-4" />
                      </Button>
                      <Button 
                        variant="ghost" 
                        size="icon" 
                        className="text-muted-foreground hover:text-destructive"
                        onClick={() => handleDelete(lead.id)}
                        data-testid={`button-delete-lead-${lead.id}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
        {totalLeads > 0 && (
          <div className="flex items-center justify-between px-4 py-3 border-t border-border/40">
            <span className="text-sm text-muted-foreground">
              Mostrando {Math.min((page - 1) * 50 + 1, totalLeads)}-{Math.min(page * 50, totalLeads)} de {totalLeads} contatos
            </span>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPage(p => Math.max(1, p - 1))}
                disabled={page <= 1}
                data-testid="button-prev-page"
              >
                <ChevronLeft className="w-4 h-4" />
                Anterior
              </Button>
              <span className="text-sm text-muted-foreground px-2">
                Página {page} de {totalPages}
              </span>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                disabled={page >= totalPages}
                data-testid="button-next-page"
              >
                Próxima
                <ChevronRight className="w-4 h-4" />
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
