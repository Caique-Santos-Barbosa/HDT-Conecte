import { useCampaigns, useCreateCampaign, useUpdateCampaign, useDeleteCampaign, useCampaignAction } from "@/hooks/use-campaigns";
import { useTemplates } from "@/hooks/use-templates";
import { useAllTags, useLeads } from "@/hooks/use-leads";
import { useConfig } from "@/hooks/use-config";
import { useState, useEffect, useRef } from "react";
import { useToast } from "@/hooks/use-toast";
import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Loader2, Plus, Play, Pause, ChevronRight, Pencil, Trash2, X, Tag, Search, RefreshCw, User, AlertTriangle, Clock, Calendar } from "lucide-react";
import { format } from "date-fns";
import { Progress } from "@/components/ui/progress";
import type { Campaign } from "@shared/schema";

const statusLabels: Record<string, string> = {
  draft: "Rascunho",
  scheduled: "Agendada",
  running: "Em andamento",
  paused: "Pausada",
  completed: "Concluída",
  failed: "Com erros",
};

function CountdownTimer({ scheduledFor }: { scheduledFor: string | Date }) {
  const [timeLeft, setTimeLeft] = useState("");

  useEffect(() => {
    const update = () => {
      const now = new Date().getTime();
      const target = new Date(scheduledFor).getTime();
      const diff = target - now;

      if (diff <= 0) {
        setTimeLeft("Iniciando...");
        return;
      }

      const days = Math.floor(diff / (1000 * 60 * 60 * 24));
      const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
      const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
      const seconds = Math.floor((diff % (1000 * 60)) / 1000);

      const parts = [];
      if (days > 0) parts.push(`${days}d`);
      if (hours > 0) parts.push(`${hours}h`);
      parts.push(`${minutes}m`);
      parts.push(`${String(seconds).padStart(2, '0')}s`);
      setTimeLeft(parts.join(" "));
    };

    update();
    const interval = setInterval(update, 1000);
    return () => clearInterval(interval);
  }, [scheduledFor]);

  return (
    <span className="font-mono text-sm" data-testid="text-countdown">{timeLeft}</span>
  );
}

function ScheduleDialog({ campaign, open, onOpenChange }: { campaign: Campaign; open: boolean; onOpenChange: (open: boolean) => void }) {
  const campaignAction = useCampaignAction();
  const { data: config } = useConfig();
  const { toast } = useToast();
  const [dateTime, setDateTime] = useState("");

  useEffect(() => {
    if (open) {
      const now = new Date();
      now.setMinutes(now.getMinutes() + 30);
      const local = new Date(now.getTime() - now.getTimezoneOffset() * 60000);
      setDateTime(local.toISOString().slice(0, 16));
    }
  }, [open]);

  const handleSchedule = () => {
    if (!config?.userName) {
      toast({ variant: "destructive", title: "Nome n\u00e3o configurado", description: "V\u00e1 em Configura\u00e7\u00f5es e preencha seu nome antes de agendar." });
      return;
    }
    if (!dateTime) {
      toast({ variant: "destructive", title: "Data obrigat\u00f3ria", description: "Selecione a data e hora para o envio." });
      return;
    }
    const scheduledDate = new Date(dateTime);
    if (scheduledDate <= new Date()) {
      toast({ variant: "destructive", title: "Data inv\u00e1lida", description: "A data de agendamento deve ser no futuro." });
      return;
    }
    campaignAction.mutate({ id: campaign.id, action: 'schedule', body: { scheduledFor: scheduledDate.toISOString() } }, {
      onSuccess: () => {
        onOpenChange(false);
        toast({ title: "Campanha agendada", description: `Envio programado para ${format(scheduledDate, 'dd/MM/yyyy HH:mm')}` });
      },
      onError: (err) => toast({ variant: "destructive", title: "Erro", description: err.message }),
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Agendar Campanha</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <p className="text-sm text-muted-foreground">
            Selecione a data e hora para o envio autom\u00e1tico da campanha "<span className="font-semibold">{campaign.name}</span>".
          </p>
          <div className="space-y-2">
            <Label>Data e Hora de Envio</Label>
            <Input
              type="datetime-local"
              value={dateTime}
              onChange={e => setDateTime(e.target.value)}
              data-testid="input-schedule-datetime"
            />
          </div>
          <div className="flex gap-2">
            <Button variant="outline" className="flex-1" onClick={() => onOpenChange(false)} data-testid="button-cancel-schedule">
              Cancelar
            </Button>
            <Button className="flex-1" onClick={handleSchedule} disabled={campaignAction.isPending} data-testid="button-confirm-schedule">
              {campaignAction.isPending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              <Calendar className="w-4 h-4 mr-2" /> Agendar
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

interface CampaignFormData {
  name: string;
  subject: string;
  templateId: number;
  targetTags: string[];
  batchSize: number;
  batchInterval: number;
}

function TagSearchDropdown({ allTags, selectedTags, onSelect }: { allTags: string[]; selectedTags: string[]; onSelect: (tag: string) => void }) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const dropdownRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const availableTags = allTags.filter(t => !selectedTags.includes(t));
  const filteredTags = availableTags.filter(t => t.toLowerCase().includes(search.toLowerCase()));

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  return (
    <div className="relative" ref={dropdownRef}>
      <Button
        type="button"
        variant="outline"
        className="flex items-center gap-2 w-full justify-start"
        onClick={() => { setOpen(!open); setTimeout(() => inputRef.current?.focus(), 50); }}
        data-testid="tag-search-dropdown-trigger"
      >
        <Search className="w-3.5 h-3.5 text-muted-foreground" />
        <span className="text-sm text-muted-foreground">
          {availableTags.length === 0 ? "Todas as tags selecionadas" : "Pesquisar tags..."}
        </span>
      </Button>
      {open && availableTags.length > 0 && (
        <div className="absolute z-50 w-full mt-1 border rounded-md bg-popover shadow-md" data-testid="tag-search-dropdown-list">
          <div className="p-2 border-b">
            <Input
              ref={inputRef}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filtrar tags..."
              data-testid="input-search-tags"
            />
          </div>
          <div className="max-h-40 overflow-y-auto p-1">
            {filteredTags.length === 0 ? (
              <p className="text-xs text-muted-foreground text-center py-2">Nenhuma tag encontrada</p>
            ) : (
              filteredTags.map(tag => (
                <Button
                  key={tag}
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="flex items-center gap-2 w-full justify-start text-sm"
                  onClick={() => { onSelect(tag); setSearch(""); }}
                  data-testid={`button-add-tag-${tag}`}
                >
                  <Tag className="w-3.5 h-3.5 text-muted-foreground" />
                  {tag}
                </Button>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function CampaignDialog({ 
  editCampaign, 
  open, 
  onOpenChange 
}: { 
  editCampaign?: Campaign | null; 
  open: boolean; 
  onOpenChange: (open: boolean) => void;
}) {
  const [step, setStep] = useState(1);
  const { data: templates } = useTemplates();
  const { data: allTags } = useAllTags();
  const createCampaign = useCreateCampaign();
  const updateCampaign = useUpdateCampaign();
  const { toast } = useToast();

  const [formData, setFormData] = useState<CampaignFormData>({
    name: "",
    subject: "",
    templateId: 0,
    targetTags: [],
    batchSize: 50,
    batchInterval: 60,
  });
  const [leadCount, setLeadCount] = useState<number | null>(null);

  useEffect(() => {
    if (editCampaign) {
      setFormData({
        name: editCampaign.name,
        subject: editCampaign.subject,
        templateId: editCampaign.templateId,
        targetTags: editCampaign.targetTags || [],
        batchSize: editCampaign.batchSize || 50,
        batchInterval: editCampaign.batchInterval || 60,
      });
    } else {
      setFormData({ name: "", subject: "", templateId: 0, targetTags: [], batchSize: 50, batchInterval: 60 });
    }
    setStep(1);
    setLeadCount(null);
  }, [editCampaign, open]);

  useEffect(() => {
    if (step === 3 || step === 2) {
      const fetchCount = async () => {
        try {
          const tagsParam = formData.targetTags.length > 0 ? `?tags=${formData.targetTags.join(',')}` : "";
          const res = await fetch(`/api/leads/count${tagsParam}`, { credentials: "include" });
          if (res.ok) {
            const data = await res.json();
            setLeadCount(data.count);
          }
        } catch {}
      };
      fetchCount();
    }
  }, [step, formData.targetTags]);

  const handleSave = () => {
    if (editCampaign) {
      updateCampaign.mutate({ id: editCampaign.id, data: formData }, {
        onSuccess: () => {
          onOpenChange(false);
          toast({ title: "Campanha atualizada" });
        },
        onError: (err) => toast({ variant: "destructive", title: "Erro", description: err.message }),
      });
    } else {
      createCampaign.mutate(formData, {
        onSuccess: () => {
          onOpenChange(false);
          toast({ title: "Campanha criada" });
        },
        onError: (err) => toast({ variant: "destructive", title: "Erro", description: err.message }),
      });
    }
  };

  const isPending = createCampaign.isPending || updateCampaign.isPending;
  const isEditing = !!editCampaign;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{isEditing ? "Editar Campanha" : "Criar Campanha"} - Etapa {step} de 3</DialogTitle>
        </DialogHeader>
        
        {step === 1 && (
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Nome da Campanha</Label>
              <Input value={formData.name} onChange={e => setFormData({...formData, name: e.target.value})} placeholder="Ex: Newsletter Q3" data-testid="input-campaign-name" />
            </div>
            <div className="space-y-2">
              <Label>Assunto do Email</Label>
              <Input value={formData.subject} onChange={e => setFormData({...formData, subject: e.target.value})} placeholder="Grandes novidades..." data-testid="input-campaign-subject" />
            </div>
            <div className="space-y-2">
              <Label>Modelo de Email</Label>
              <Select value={formData.templateId ? String(formData.templateId) : undefined} onValueChange={v => setFormData({...formData, templateId: Number(v)})}>
                <SelectTrigger data-testid="select-campaign-template">
                  <SelectValue placeholder="Selecione um modelo" />
                </SelectTrigger>
                <SelectContent>
                  {templates?.map(t => (
                    <SelectItem key={t.id} value={String(t.id)}>{t.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <Button className="w-full" onClick={() => setStep(2)} data-testid="button-campaign-next-1">Pr&#xF3;ximo</Button>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Tags de Destino</Label>
              <p className="text-xs text-muted-foreground">Selecione as tags dos leads que receber&#xe3;o esta campanha. Deixe vazio para enviar a todos.</p>
              {formData.targetTags && formData.targetTags.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {formData.targetTags.map(tag => (
                    <div key={tag} className="flex items-center gap-1" data-testid={`badge-selected-tag-${tag}`}>
                      <Badge variant="default">{tag}</Badge>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() => setFormData({...formData, targetTags: formData.targetTags.filter(t => t !== tag)})}
                        data-testid={`button-remove-tag-${tag}`}
                      >
                        <X className="w-3 h-3" />
                      </Button>
                    </div>
                  ))}
                </div>
              )}
              {allTags && allTags.length > 0 ? (
                <TagSearchDropdown
                  allTags={allTags}
                  selectedTags={formData.targetTags || []}
                  onSelect={(tag) => setFormData({...formData, targetTags: [...(formData.targetTags || []), tag]})}
                />
              ) : (
                <p className="text-xs text-muted-foreground">Nenhuma tag cadastrada nos leads.</p>
              )}
            </div>
            {leadCount !== null && (
              <p className="text-sm text-muted-foreground" data-testid="text-step2-lead-count">
                {leadCount.toLocaleString("pt-BR")} lead(s) ser&#xe3;o inclu&#xed;dos nesta campanha
              </p>
            )}
            <div className="space-y-2">
              <Label>Tamanho do Lote (emails por lote)</Label>
              <Input 
                type="number" 
                value={formData.batchSize} 
                onChange={e => setFormData({...formData, batchSize: Number(e.target.value)})} 
                data-testid="input-campaign-batch-size"
              />
            </div>
            <div className="space-y-2">
              <Label>Intervalo (segundos entre lotes)</Label>
              <Input 
                type="number" 
                value={formData.batchInterval} 
                onChange={e => setFormData({...formData, batchInterval: Number(e.target.value)})} 
                data-testid="input-campaign-batch-interval"
              />
            </div>
            <div className="flex gap-2">
              <Button variant="outline" onClick={() => setStep(1)} className="flex-1" data-testid="button-campaign-back-1">Voltar</Button>
              <Button onClick={() => setStep(3)} className="flex-1" data-testid="button-campaign-next-2">Revisar</Button>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-4">
            <div className="bg-muted/50 p-4 rounded-lg space-y-3 text-sm">
              <p><span className="font-semibold">Nome:</span> {formData.name}</p>
              <p><span className="font-semibold">Assunto:</span> {formData.subject}</p>
              <p><span className="font-semibold">Modelo:</span> {templates?.find(t => t.id === formData.templateId)?.name || formData.templateId}</p>
              <p><span className="font-semibold">Controle de envio:</span> {formData.batchSize} emails a cada {formData.batchInterval}s</p>
              <div>
                <span className="font-semibold">Tags de Destino:</span>{" "}
                {formData.targetTags && formData.targetTags.length > 0 ? (
                  <div className="flex flex-wrap gap-1.5 mt-1">
                    {formData.targetTags.map(tag => (
                      <Badge key={tag} variant="default" data-testid={`confirm-tag-${tag}`}>{tag}</Badge>
                    ))}
                  </div>
                ) : (
                  <span className="text-muted-foreground">Todos os leads</span>
                )}
              </div>
              <div className="pt-2 border-t border-border/40">
                <span className="font-semibold">Total de Leads:</span>{" "}
                <span className="text-lg font-bold" data-testid="text-lead-count">
                  {leadCount !== null ? leadCount.toLocaleString("pt-BR") : <Loader2 className="inline w-4 h-4 animate-spin" />}
                </span>
                <span className="text-muted-foreground ml-1">destinat&#xe1;rios</span>
              </div>
            </div>
            <div className="flex gap-2">
              <Button variant="outline" onClick={() => setStep(2)} className="flex-1" data-testid="button-campaign-back-2">Voltar</Button>
              <Button 
                onClick={handleSave} 
                className="flex-1"
                disabled={isPending}
                data-testid="button-campaign-save"
              >
                {isPending && <Loader2 className="animate-spin mr-2 w-4 h-4" />}
                {isEditing ? "Salvar Altera\u00e7\u00f5es" : "Criar Campanha"}
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

export default function Campaigns() {
  const { data: campaigns, isLoading } = useCampaigns();
  const { data: config } = useConfig();
  const campaignAction = useCampaignAction();
  const deleteCampaign = useDeleteCampaign();
  const { toast } = useToast();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingCampaign, setEditingCampaign] = useState<Campaign | null>(null);
  const [resendConfirm, setResendConfirm] = useState<Campaign | null>(null);
  const [scheduleCampaign, setScheduleCampaign] = useState<Campaign | null>(null);

  const handleAction = (id: number, action: 'pause' | 'cancel') => {
    const actionLabels: Record<string, string> = { pause: 'pausada', cancel: 'cancelada' };
    campaignAction.mutate({ id, action }, {
      onSuccess: () => toast({ title: `Campanha ${actionLabels[action]}` }),
      onError: (err) => toast({ variant: "destructive", title: "Erro", description: err.message }),
    });
  };

  const handleStartCampaign = (campaign: Campaign) => {
    if (!config?.userName) {
      toast({ variant: "destructive", title: "Nome n\u00e3o configurado", description: "V\u00e1 em Configura\u00e7\u00f5es e preencha seu nome antes de disparar campanhas." });
      return;
    }
    campaignAction.mutate({ id: campaign.id, action: 'start' }, {
      onSuccess: () => toast({ title: "Campanha iniciada" }),
      onError: (err) => toast({ variant: "destructive", title: "Erro", description: err.message }),
    });
  };

  const handleResend = (campaign: Campaign) => {
    if (!config?.userName) {
      toast({ variant: "destructive", title: "Nome n\u00e3o configurado", description: "V\u00e1 em Configura\u00e7\u00f5es e preencha seu nome antes de reenviar campanhas." });
      return;
    }
    setResendConfirm(campaign);
  };

  const confirmResend = () => {
    if (!resendConfirm) return;
    campaignAction.mutate({ id: resendConfirm.id, action: 'resend' }, {
      onSuccess: () => {
        toast({ title: "Campanha reenviada" });
        setResendConfirm(null);
      },
      onError: (err) => {
        toast({ variant: "destructive", title: "Erro", description: err.message });
      },
    });
  };

  const handleDelete = (id: number) => {
    if (confirm("Tem certeza que deseja excluir esta campanha e todos os seus logs de envio?")) {
      deleteCampaign.mutate(id, {
        onSuccess: () => toast({ title: "Campanha exclu\u00edda" }),
        onError: (err) => toast({ variant: "destructive", title: "Erro", description: err.message }),
      });
    }
  };

  const handleEdit = (campaign: Campaign) => {
    setEditingCampaign(campaign);
    setDialogOpen(true);
  };

  const handleNew = () => {
    setEditingCampaign(null);
    setDialogOpen(true);
  };

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-3xl font-bold font-display text-gradient-primary">Campanhas</h2>
          <p className="text-muted-foreground mt-2">Crie, agende e acompanhe seus envios de email.</p>
        </div>
        <Button 
          className="gap-2"
          onClick={handleNew}
          data-testid="button-new-campaign"
        >
          <Plus className="w-4 h-4" /> Nova Campanha
        </Button>
      </div>

      <CampaignDialog 
        editCampaign={editingCampaign} 
        open={dialogOpen} 
        onOpenChange={setDialogOpen} 
      />

      {isLoading ? (
         <div className="space-y-4">
           {[1,2,3].map(i => <div key={i} className="h-24 bg-card/50 rounded-xl animate-pulse" />)}
         </div>
      ) : campaigns?.length === 0 ? (
        <div className="text-center py-16 text-muted-foreground">
          Nenhuma campanha encontrada. Crie sua primeira campanha para come\u00e7ar.
        </div>
      ) : (
        <div className="grid gap-4">
          {campaigns?.map(campaign => {
            const progress = campaign.totalLeads && campaign.totalLeads > 0 
              ? Math.round(((campaign.sentCount || 0) + (campaign.failedCount || 0)) / campaign.totalLeads * 100) 
              : 0;

            return (
              <Card key={campaign.id} className="border-border/40 bg-card/50 backdrop-blur-sm overflow-hidden" data-testid={`card-campaign-${campaign.id}`}>
                <CardContent className="p-6">
                  <div className="flex flex-col md:flex-row gap-6 md:items-center">
                    <div className="flex-1 space-y-1">
                      <div className="flex items-center gap-3 flex-wrap">
                        <h3 className="font-semibold text-lg">{campaign.name}</h3>
                        <Badge variant={
                          campaign.status === 'running' ? 'default' : 
                          campaign.status === 'scheduled' ? 'default' :
                          campaign.status === 'completed' ? 'secondary' : 'outline'
                        }>
                          {statusLabels[campaign.status] || campaign.status}
                        </Badge>
                      </div>
                      <p className="text-sm text-muted-foreground">
                        Assunto: {campaign.subject} &bull; Criada em {format(new Date(campaign.createdAt!), 'dd/MM/yyyy')}
                      </p>
                      {campaign.targetTags && campaign.targetTags.length > 0 && (
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <Tag className="w-3 h-3 text-muted-foreground" />
                          {campaign.targetTags.map(tag => (
                            <Badge key={tag} variant="secondary" className="text-xs" data-testid={`badge-campaign-tag-${campaign.id}-${tag}`}>{tag}</Badge>
                          ))}
                        </div>
                      )}
                      {campaign.sentBy && (
                        <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                          <User className="w-3 h-3" />
                          <span data-testid={`text-sentby-${campaign.id}`}>Disparado por: <span className="font-medium text-foreground">{campaign.sentBy}</span></span>
                        </div>
                      )}
                      {campaign.status === 'scheduled' && campaign.scheduledFor && (
                        <div className="flex items-center gap-2 text-xs" data-testid={`text-schedule-info-${campaign.id}`}>
                          <Clock className="w-3 h-3 text-primary" />
                          <span className="text-muted-foreground">
                            Agendada para {format(new Date(campaign.scheduledFor), 'dd/MM/yyyy HH:mm')}
                          </span>
                          <span className="text-primary font-medium">
                            <CountdownTimer scheduledFor={campaign.scheduledFor} />
                          </span>
                        </div>
                      )}
                    </div>

                    <div className="flex-1 md:max-w-xs space-y-2">
                      <div className="flex justify-between text-xs text-muted-foreground">
                        <span>Progresso</span>
                        <span>{progress}% ({campaign.sentCount}/{campaign.totalLeads})</span>
                      </div>
                      <Progress value={progress} className="h-2" />
                    </div>

                    <div className="flex items-center gap-2">
                      {(campaign.status === 'draft' || campaign.status === 'scheduled') && (
                        <Button 
                          size="sm" 
                          variant="outline" 
                          onClick={() => handleEdit(campaign)} 
                          data-testid={`button-edit-campaign-${campaign.id}`}
                        >
                          <Pencil className="w-4 h-4 mr-2" /> Editar
                        </Button>
                      )}
                      {(campaign.status === 'draft' || campaign.status === 'paused') && (
                        <>
                          <Button size="sm" onClick={() => handleStartCampaign(campaign)} disabled={campaignAction.isPending} data-testid={`button-start-campaign-${campaign.id}`}>
                            <Play className="w-4 h-4 mr-2" /> Iniciar
                          </Button>
                          <Button size="sm" variant="outline" onClick={() => setScheduleCampaign(campaign)} disabled={campaignAction.isPending} data-testid={`button-schedule-campaign-${campaign.id}`}>
                            <Calendar className="w-4 h-4 mr-2" /> Agendar
                          </Button>
                        </>
                      )}
                      {campaign.status === 'scheduled' && (
                        <Button size="sm" variant="outline" onClick={() => {
                          campaignAction.mutate({ id: campaign.id, action: 'cancel' }, {
                            onSuccess: () => {
                              toast({ title: "Agendamento cancelado" });
                              campaignAction.reset();
                            },
                          });
                        }} disabled={campaignAction.isPending} data-testid={`button-cancel-schedule-${campaign.id}`}>
                          <X className="w-4 h-4 mr-2" /> Cancelar
                        </Button>
                      )}
                      {campaign.status === 'running' && (
                        <Button size="sm" variant="outline" onClick={() => handleAction(campaign.id, 'pause')} disabled={campaignAction.isPending} data-testid={`button-pause-campaign-${campaign.id}`}>
                          <Pause className="w-4 h-4 mr-2" /> Pausar
                        </Button>
                      )}
                      {(campaign.status === 'completed' || campaign.status === 'failed') && (
                        <Button size="sm" variant="outline" onClick={() => handleResend(campaign)} disabled={campaignAction.isPending} data-testid={`button-resend-campaign-${campaign.id}`}>
                          <RefreshCw className="w-4 h-4 mr-2" /> Reenviar
                        </Button>
                      )}

                      <Button 
                        size="sm" 
                        variant="ghost" 
                        className="text-muted-foreground"
                        onClick={() => handleDelete(campaign.id)} 
                        disabled={deleteCampaign.isPending}
                        data-testid={`button-delete-campaign-${campaign.id}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                      
                      <Link href={`/campaigns/${campaign.id}`}>
                        <Button variant="ghost" size="icon" data-testid={`button-detail-campaign-${campaign.id}`}>
                          <ChevronRight className="w-4 h-4" />
                        </Button>
                      </Link>
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {scheduleCampaign && (
        <ScheduleDialog
          campaign={scheduleCampaign}
          open={!!scheduleCampaign}
          onOpenChange={(open) => { if (!open) setScheduleCampaign(null); }}
        />
      )}

      <Dialog open={!!resendConfirm} onOpenChange={(open) => { if (!open) setResendConfirm(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Reenviar Campanha</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="flex items-start gap-3 p-3 rounded-md bg-destructive/10 border border-destructive/20">
              <AlertTriangle className="w-5 h-5 text-destructive mt-0.5 shrink-0" />
              <div className="space-y-1">
                <p className="text-sm font-medium">Esta campanha j&#xe1; foi enviada!</p>
                <p className="text-xs text-muted-foreground">
                  A campanha "<span className="font-semibold">{resendConfirm?.name}</span>" j&#xe1; foi enviada para{" "}
                  <span className="font-semibold">{resendConfirm?.sentCount?.toLocaleString("pt-BR")}</span> destinat&#xe1;rio(s).
                  {resendConfirm?.sentBy && (
                    <> Disparada por <span className="font-semibold">{resendConfirm.sentBy}</span>.</>
                  )}
                </p>
                <p className="text-xs text-muted-foreground">
                  Ao reenviar, todos os logs anteriores ser&#xe3;o apagados e a campanha ser&#xe1; enviada novamente para todos os leads.
                </p>
              </div>
            </div>
            <div className="flex gap-2">
              <Button variant="outline" className="flex-1" onClick={() => setResendConfirm(null)} data-testid="button-cancel-resend">
                Cancelar
              </Button>
              <Button variant="destructive" className="flex-1" onClick={confirmResend} disabled={campaignAction.isPending} data-testid="button-confirm-resend">
                {campaignAction.isPending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                <RefreshCw className="w-4 h-4 mr-2" /> Confirmar Reenvio
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
