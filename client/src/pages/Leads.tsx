import { useLeads, useCreateLead, useUpdateLead, useDeleteLead, useAllTags } from "@/hooks/use-leads";
import { useState, useEffect, useRef, useCallback } from "react";
import { useToast } from "@/hooks/use-toast";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Progress } from "@/components/ui/progress";
import { Card, CardContent } from "@/components/ui/card";
import { Loader2, Plus, Upload, Trash2, Search, Filter, Pencil, X, Tag, Download, ChevronLeft, ChevronRight, CheckCircle2, XCircle, AlertTriangle, FileUp, Clock } from "lucide-react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { insertLeadSchema, type Lead } from "@shared/schema";
import { api } from "@shared/routes";
import { z } from "zod";

function toTitleCase(str: string | null | undefined): string {
  if (!str) return '';
  return str.toLowerCase().replace(/(?:^|\s)\S/g, (match) => match.toUpperCase());
}

type ImportPhase = 'idle' | 'uploading' | 'parsing' | 'validating' | 'importing' | 'completed' | 'error';

interface ImportProgress {
  phase: ImportPhase;
  message?: string;
  total: number;
  processed: number;
  imported: number;
  duplicates: number;
  percentage: number;
  estimatedSecondsLeft: number;
  errors: string[];
  totalRows?: number;
}

function formatTime(seconds: number): string {
  if (seconds <= 0) return 'calculando...';
  if (seconds < 60) return `${seconds}s`;
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins}m ${secs}s`;
}

function padNumber(n: number, width: number): string {
  return String(n).padStart(width, '0');
}

function ImportDialog() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [progress, setProgress] = useState<ImportProgress>({
    phase: 'idle',
    total: 0,
    processed: 0,
    imported: 0,
    duplicates: 0,
    percentage: 0,
    estimatedSecondsLeft: 0,
    errors: [],
  });
  const [fileName, setFileName] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);
  const abortRef = useRef<AbortController | null>(null);

  const resetState = useCallback(() => {
    setProgress({
      phase: 'idle',
      total: 0,
      processed: 0,
      imported: 0,
      duplicates: 0,
      percentage: 0,
      estimatedSecondsLeft: 0,
      errors: [],
    });
    setFileName('');
    if (fileInputRef.current) fileInputRef.current.value = '';
  }, []);

  const handleOpenChange = (isOpen: boolean) => {
    if (!isOpen && (progress.phase === 'importing' || progress.phase === 'uploading' || progress.phase === 'parsing' || progress.phase === 'validating')) {
      return;
    }
    setOpen(isOpen);
    if (!isOpen) resetState();
  };

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setFileName(file.name);
    setProgress(p => ({ ...p, phase: 'uploading', message: 'Enviando arquivo...' }));

    const formData = new FormData();
    formData.append("file", file);

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const response = await fetch(api.leads.import.path, {
        method: 'POST',
        body: formData,
        credentials: 'include',
        headers: { 'Accept': 'text/event-stream' },
        signal: controller.signal,
      });

      if (!response.ok) {
        const errData = await response.json().catch(() => ({ message: 'Erro desconhecido' }));
        throw new Error(errData.message || 'Falha na importação');
      }

      const reader = response.body?.getReader();
      if (!reader) throw new Error('Streaming não suportado');

      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';

        for (const line of lines) {
          if (!line.startsWith('data: ')) continue;
          const data = line.slice(6).trim();
          if (data === '[DONE]') continue;

          try {
            const event = JSON.parse(data);

            if (event.phase === 'parsing') {
              setProgress(p => ({ ...p, phase: 'parsing', message: event.message }));
            } else if (event.phase === 'validating') {
              setProgress(p => ({
                ...p,
                phase: 'validating',
                message: event.message,
                totalRows: event.totalRows,
              }));
            } else if (event.phase === 'importing') {
              setProgress(p => ({
                ...p,
                phase: 'importing',
                total: event.total,
                processed: event.processed,
                imported: event.imported ?? p.imported,
                duplicates: event.duplicates ?? p.duplicates,
                percentage: event.percentage ?? p.percentage,
                estimatedSecondsLeft: event.estimatedSecondsLeft ?? p.estimatedSecondsLeft,
              }));
            } else if (event.phase === 'completed') {
              setProgress(p => ({
                ...p,
                phase: 'completed',
                total: event.total,
                processed: event.total,
                imported: event.imported,
                duplicates: event.duplicates,
                percentage: 100,
                estimatedSecondsLeft: 0,
                errors: event.errors || [],
              }));
              queryClient.invalidateQueries({ queryKey: [api.leads.list.path] });
              queryClient.invalidateQueries({ queryKey: [api.leads.tags.path] });
            } else if (event.phase === 'error') {
              setProgress(p => ({
                ...p,
                phase: 'error',
                message: event.message,
                errors: event.errors || [event.message],
              }));
            }
          } catch {}
        }
      }
    } catch (err: any) {
      if (err.name !== 'AbortError') {
        setProgress(p => ({
          ...p,
          phase: 'error',
          message: err.message || 'Erro na importação',
          errors: [err.message || 'Erro desconhecido'],
        }));
      }
    }
  };

  const isProcessing = ['uploading', 'parsing', 'validating', 'importing'].includes(progress.phase);
  const digits = Math.max(String(progress.total).length, 1);

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        <Button variant="outline" className="gap-2" data-testid="button-import-leads">
          <Upload className="w-4 h-4" /> Importar
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Importar Leads</DialogTitle>
        </DialogHeader>
        <div className="grid gap-4 py-2">
          {progress.phase === 'idle' && (
            <>
              <div className="flex items-center justify-center w-full">
                <label className="flex flex-col items-center justify-center w-full h-32 border-2 border-dashed rounded-xl cursor-pointer hover:bg-muted/50 transition-colors border-muted-foreground/25">
                  <div className="flex flex-col items-center justify-center pt-5 pb-6">
                    <Upload className="w-8 h-8 mb-3 text-muted-foreground" />
                    <p className="mb-2 text-sm text-muted-foreground"><span className="font-semibold">Clique para enviar</span> ou arraste e solte</p>
                    <p className="text-xs text-muted-foreground">CSV, XLSX, TXT ou JSON</p>
                  </div>
                  <input ref={fileInputRef} type="file" accept=".csv,.xlsx,.xls,.txt,.json" className="hidden" onChange={handleFile} data-testid="input-import-file" />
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
            </>
          )}

          {isProcessing && (
            <div className="space-y-5" data-testid="import-progress-container">
              <div className="flex items-center gap-3">
                <div className="flex items-center justify-center w-10 h-10 rounded-lg bg-primary/10">
                  <FileUp className="w-5 h-5 text-primary animate-pulse" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium truncate" data-testid="text-import-filename">{fileName}</p>
                  <p className="text-xs text-muted-foreground" data-testid="text-import-phase">
                    {progress.phase === 'uploading' && 'Enviando arquivo...'}
                    {progress.phase === 'parsing' && 'Lendo arquivo...'}
                    {progress.phase === 'validating' && `Validando ${progress.totalRows?.toLocaleString('pt-BR') || ''} registros...`}
                    {progress.phase === 'importing' && 'Importando leads...'}
                  </p>
                </div>
              </div>

              {progress.phase === 'importing' && progress.total > 0 && (
                <>
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-sm">
                      <span className="font-mono font-medium tabular-nums" data-testid="text-import-counter">
                        {padNumber(progress.processed, digits)} de {padNumber(progress.total, digits)}
                      </span>
                      <span className="text-muted-foreground font-mono tabular-nums" data-testid="text-import-percentage">
                        {progress.percentage}%
                      </span>
                    </div>
                    <Progress value={progress.percentage} data-testid="progress-import-bar" />
                  </div>

                  <div className="grid grid-cols-3 gap-3">
                    <Card className="bg-muted/30">
                      <CardContent className="p-3 text-center">
                        <p className="text-lg font-bold font-mono tabular-nums" data-testid="text-import-imported">{progress.imported.toLocaleString('pt-BR')}</p>
                        <p className="text-xs text-muted-foreground">Novos</p>
                      </CardContent>
                    </Card>
                    <Card className="bg-muted/30">
                      <CardContent className="p-3 text-center">
                        <p className="text-lg font-bold font-mono tabular-nums" data-testid="text-import-duplicates">{progress.duplicates.toLocaleString('pt-BR')}</p>
                        <p className="text-xs text-muted-foreground">Atualizados</p>
                      </CardContent>
                    </Card>
                    <Card className="bg-muted/30">
                      <CardContent className="p-3 text-center">
                        <div className="flex items-center justify-center gap-1">
                          <Clock className="w-3.5 h-3.5 text-muted-foreground" />
                          <p className="text-sm font-medium font-mono tabular-nums" data-testid="text-import-eta">{formatTime(progress.estimatedSecondsLeft)}</p>
                        </div>
                        <p className="text-xs text-muted-foreground">Tempo restante</p>
                      </CardContent>
                    </Card>
                  </div>
                </>
              )}

              {(progress.phase === 'uploading' || progress.phase === 'parsing' || progress.phase === 'validating') && (
                <div className="flex justify-center">
                  <Loader2 className="w-8 h-8 animate-spin text-primary" />
                </div>
              )}
            </div>
          )}

          {progress.phase === 'completed' && (
            <div className="space-y-4" data-testid="import-completed-container">
              <div className="flex items-center gap-3">
                <div className="flex items-center justify-center w-12 h-12 rounded-full bg-green-500/10">
                  <CheckCircle2 className="w-6 h-6 text-green-500" />
                </div>
                <div>
                  <p className="text-base font-semibold" data-testid="text-import-success-title">Importação Concluída</p>
                  <p className="text-sm text-muted-foreground">{fileName}</p>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <Card className="bg-muted/30">
                  <CardContent className="p-3 text-center">
                    <p className="text-xl font-bold font-mono tabular-nums text-green-500" data-testid="text-final-imported">{progress.imported.toLocaleString('pt-BR')}</p>
                    <p className="text-xs text-muted-foreground">Novos leads</p>
                  </CardContent>
                </Card>
                <Card className="bg-muted/30">
                  <CardContent className="p-3 text-center">
                    <p className="text-xl font-bold font-mono tabular-nums" data-testid="text-final-duplicates">{progress.duplicates.toLocaleString('pt-BR')}</p>
                    <p className="text-xs text-muted-foreground">Atualizados</p>
                  </CardContent>
                </Card>
                <Card className="bg-muted/30">
                  <CardContent className="p-3 text-center">
                    <p className="text-xl font-bold font-mono tabular-nums" data-testid="text-final-total">{progress.total.toLocaleString('pt-BR')}</p>
                    <p className="text-xs text-muted-foreground">Total processado</p>
                  </CardContent>
                </Card>
              </div>

              {progress.errors.length > 0 && (
                <div className="flex items-start gap-2 p-3 rounded-lg bg-yellow-500/10 border border-yellow-500/20">
                  <AlertTriangle className="w-4 h-4 text-yellow-500 mt-0.5 shrink-0" />
                  <div className="text-sm">
                    {progress.errors.map((err, i) => (
                      <p key={i} className="text-yellow-600 dark:text-yellow-400" data-testid={`text-import-warning-${i}`}>{err}</p>
                    ))}
                  </div>
                </div>
              )}

              <Button className="w-full" onClick={() => handleOpenChange(false)} data-testid="button-import-close">
                Fechar
              </Button>
            </div>
          )}

          {progress.phase === 'error' && (
            <div className="space-y-4" data-testid="import-error-container">
              <div className="flex items-center gap-3">
                <div className="flex items-center justify-center w-12 h-12 rounded-full bg-destructive/10">
                  <XCircle className="w-6 h-6 text-destructive" />
                </div>
                <div>
                  <p className="text-base font-semibold text-destructive" data-testid="text-import-error-title">Falha na Importação</p>
                  <p className="text-sm text-muted-foreground">{fileName}</p>
                </div>
              </div>

              {progress.errors.length > 0 && (
                <div className="p-3 rounded-lg bg-destructive/10 border border-destructive/20 space-y-1">
                  {progress.errors.map((err, i) => (
                    <p key={i} className="text-sm text-destructive" data-testid={`text-import-error-${i}`}>{err}</p>
                  ))}
                </div>
              )}

              <div className="flex gap-2">
                <Button variant="outline" className="flex-1" onClick={resetState} data-testid="button-import-retry">
                  Tentar Novamente
                </Button>
                <Button variant="outline" className="flex-1" onClick={() => handleOpenChange(false)} data-testid="button-import-close-error">
                  Fechar
                </Button>
              </div>
            </div>
          )}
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
      name: "",
      email: "",
      company: "",
      phone: "",
      city: "",
      state: "",
      document: "",
      tags: [],
      status: "active",
    },
  });

  useEffect(() => {
    if (editLead) {
      form.reset({
        name: editLead.name || "",
        email: editLead.email || "",
        company: editLead.company || "",
        phone: editLead.phone || "",
        city: editLead.city || "",
        state: editLead.state || "",
        document: editLead.document || "",
        tags: editLead.tags || [],
        status: editLead.status || "active",
      });
    } else {
      form.reset({
        name: "",
        email: "",
        company: "",
        phone: "",
        city: "",
        state: "",
        document: "",
        tags: [],
        status: "active",
      });
    }
  }, [editLead, form]);

  const onSubmit = (rawData: z.infer<typeof insertLeadSchema>) => {
    const data = { ...rawData, name: toTitleCase(rawData.name) };
    if (isEditing) {
      updateLead.mutate({ id: editLead.id, ...data }, {
        onSuccess: () => {
          onOpenChange(false);
          toast({ title: "Lead atualizado" });
        },
        onError: (err) => toast({ variant: "destructive", title: "Erro", description: err.message }),
      });
    } else {
      createLead.mutate(data, {
        onSuccess: () => {
          onOpenChange(false);
          form.reset();
          toast({ title: "Lead criado", description: "Novo lead adicionado com sucesso." });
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
          <DialogTitle>{isEditing ? "Editar Lead" : "Adicionar Lead"}</DialogTitle>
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
              {isEditing ? "Salvar Alterações" : "Salvar Lead"}
            </Button>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}

function TagsField({ form }: { form: any }) {
  const [newTag, setNewTag] = useState("");
  const [showSuggestions, setShowSuggestions] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const suggestionsRef = useRef<HTMLDivElement>(null);
  const { data: allSystemTags = [] } = useAllTags();
  const tags: string[] = form.watch("tags") || [];

  const filteredSuggestions = allSystemTags.filter(
    (t) => !tags.includes(t) && t.toLowerCase().includes(newTag.toLowerCase())
  );

  const addTag = (tagValue?: string) => {
    const tag = (tagValue || newTag).trim();
    if (tag && !tags.includes(tag)) {
      form.setValue("tags", [...tags, tag]);
    }
    setNewTag("");
    setShowSuggestions(false);
  };

  const removeTag = (tagToRemove: string) => {
    form.setValue("tags", tags.filter(t => t !== tagToRemove));
  };

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (
        suggestionsRef.current && !suggestionsRef.current.contains(e.target as Node) &&
        inputRef.current && !inputRef.current.contains(e.target as Node)
      ) {
        setShowSuggestions(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  return (
    <div className="space-y-2">
      <label className="text-sm font-medium">Tags</label>
      <div className="relative">
        <div className="flex gap-2">
          <Input 
            ref={inputRef}
            value={newTag} 
            onChange={e => { setNewTag(e.target.value); setShowSuggestions(true); }} 
            placeholder="Adicionar tag..." 
            onFocus={() => setShowSuggestions(true)}
            onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); addTag(); } else if (e.key === 'Escape') { setShowSuggestions(false); } }}
            data-testid="input-lead-tag"
          />
          <Button type="button" variant="outline" size="icon" onClick={() => addTag()} data-testid="button-add-tag">
            <Tag className="w-4 h-4" />
          </Button>
        </div>
        {showSuggestions && filteredSuggestions.length > 0 && (
          <div
            ref={suggestionsRef}
            className="absolute z-50 top-full left-0 right-10 mt-1 max-h-40 overflow-y-auto rounded-md border border-border bg-popover shadow-md"
            data-testid="dropdown-tag-suggestions"
          >
            {filteredSuggestions.map(tag => (
              <button
                key={tag}
                type="button"
                className="w-full text-left px-3 py-2 text-sm hover-elevate cursor-pointer"
                onClick={() => addTag(tag)}
                data-testid={`suggestion-tag-${tag}`}
              >
                {tag}
              </button>
            ))}
          </div>
        )}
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
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [filterTag, setFilterTag] = useState("");
  const [page, setPage] = useState(1);
  const { data: leadsData, isLoading } = useLeads({ search: search || undefined, tag: filterTag || undefined, page, pageSize: 50 });

  useEffect(() => {
    const timer = setTimeout(() => setSearch(searchInput), 400);
    return () => clearTimeout(timer);
  }, [searchInput]);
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
    if (confirm("Tem certeza que deseja excluir este lead?")) {
      deleteLead.mutate(id, {
        onSuccess: () => toast({ title: "Lead excluído" }),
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
          <h2 className="text-3xl font-bold font-display text-gradient-primary">Leads</h2>
          <p className="text-muted-foreground mt-2">Gerencie sua lista de leads e assinantes.</p>
        </div>
        <div className="flex items-center gap-2">
          <ImportDialog />
          <Button className="gap-2" onClick={handleNew} data-testid="button-add-lead">
            <Plus className="w-4 h-4" /> Novo Lead
          </Button>
        </div>
      </div>

      <LeadDialog editLead={editingLead} open={dialogOpen} onOpenChange={(open) => { setDialogOpen(open); if (!open) setEditingLead(null); }} />

      <div className="relative max-w-md">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <Input 
          placeholder="Buscar leads..." 
          className="pl-9 bg-card/50 border-border/40"
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
          data-testid="input-search-leads"
        />
      </div>

      {allTags.length > 0 && (
        <div className="flex items-center gap-3">
          <div className="max-w-xs flex-1">
            <Select value={filterTag || "all"} onValueChange={(v) => setFilterTag(v === "all" ? "" : v)}>
              <SelectTrigger data-testid="select-filter-tag">
                <div className="flex items-center gap-2">
                  <Filter className="w-4 h-4 text-muted-foreground" />
                  <SelectValue placeholder={`Todas as tags (${allTags.length})`} />
                </div>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todas as tags ({allTags.length})</SelectItem>
                {allTags.map(tag => (
                  <SelectItem key={tag} value={tag}>{tag}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          {filterTag && (
            <div className="flex items-center gap-1.5">
              <Badge variant="default" data-testid={`badge-filter-tag-${filterTag}`}>{filterTag}</Badge>
              <Button variant="ghost" size="icon" onClick={() => setFilterTag("")} data-testid="button-clear-filter">
                <X className="w-3 h-3" />
              </Button>
            </div>
          )}
        </div>
      )}

      <div className="rounded-xl border border-border/40 overflow-hidden bg-card/50 backdrop-blur-sm">
        <div className="w-full overflow-x-auto">
        <Table className="table-fixed w-full min-w-[900px]">
          <TableHeader>
            <TableRow className="hover:bg-transparent border-border/40">
              <TableHead className="w-[12%]">Nome</TableHead>
              <TableHead className="w-[18%]">Email</TableHead>
              <TableHead className="w-[10%]">Telefone</TableHead>
              <TableHead className="w-[10%]">Empresa</TableHead>
              <TableHead className="w-[8%]">Cidade/UF</TableHead>
              <TableHead className="w-[10%]">CPF/CNPJ</TableHead>
              <TableHead className="w-[16%]">Tags</TableHead>
              <TableHead className="w-[7%]">Status</TableHead>
              <TableHead className="w-[9%] text-right">Ações</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow>
                <TableCell colSpan={9} className="text-center h-32">
                  <Loader2 className="w-8 h-8 animate-spin mx-auto text-muted-foreground" />
                </TableCell>
              </TableRow>
            ) : leads?.length === 0 ? (
              <TableRow>
                <TableCell colSpan={9} className="text-center h-32 text-muted-foreground">
                  Nenhum lead encontrado. Adicione ou importe leads para começar.
                </TableCell>
              </TableRow>
            ) : (
              leads?.map((lead) => (
                <TableRow key={lead.id} className="hover:bg-white/5 border-border/40" data-testid={`row-lead-${lead.id}`}>
                  <TableCell className="font-medium truncate" title={lead.name || "-"}>{lead.name || "-"}</TableCell>
                  <TableCell className="truncate text-sm" title={lead.email}>{lead.email}</TableCell>
                  <TableCell className="whitespace-nowrap text-sm">{lead.phone || "-"}</TableCell>
                  <TableCell className="truncate text-sm" title={lead.company || "-"}>{lead.company || "-"}</TableCell>
                  <TableCell className="text-sm truncate">
                    {lead.city || lead.state ? `${lead.city || ""}${lead.city && lead.state ? "/" : ""}${lead.state || ""}` : "-"}
                  </TableCell>
                  <TableCell className="text-sm truncate">{lead.document || "-"}</TableCell>
                  <TableCell>
                    <div className="flex gap-1 flex-wrap max-h-[3rem] overflow-hidden">
                      {lead.tags?.map((tag: string) => (
                        <Badge key={tag} variant="secondary" className="text-xs">{tag}</Badge>
                      ))}
                    </div>
                  </TableCell>
                  <TableCell>
                    <Badge variant={lead.status === "active" ? "default" : "secondary"} className="text-xs">
                      {lead.status === "active" ? "Ativo" : "Inativo"}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex items-center justify-end gap-0.5">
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
        </div>
        {totalLeads > 0 && (
          <div className="flex items-center justify-between px-4 py-3 border-t border-border/40">
            <span className="text-sm text-muted-foreground">
              Mostrando {Math.min((page - 1) * 50 + 1, totalLeads)}-{Math.min(page * 50, totalLeads)} de {totalLeads} leads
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
