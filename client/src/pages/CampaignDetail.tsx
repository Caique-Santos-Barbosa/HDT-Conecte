import { useCampaign, useCampaignAction } from "@/hooks/use-campaigns";
import { useParams, Link } from "wouter";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ArrowLeft, Loader2, RefreshCw, Tag } from "lucide-react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Progress } from "@/components/ui/progress";
import { useToast } from "@/hooks/use-toast";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

const statusLabels: Record<string, string> = {
  draft: "Rascunho",
  running: "Em andamento",
  paused: "Pausada",
  completed: "Concluída",
  failed: "Com erros",
  pending: "Pendente",
  sent: "Enviado",
};

export default function CampaignDetail() {
  const { id } = useParams();
  const { data, isLoading } = useCampaign(Number(id));
  const campaignAction = useCampaignAction();
  const { toast } = useToast();

  if (isLoading) return <Loader2 className="w-8 h-8 animate-spin mx-auto mt-20 text-primary" />;
  if (!data) return <div className="text-center mt-20 text-muted-foreground">Campanha não encontrada</div>;

  const { campaign, logs } = data;
  const total = campaign.totalLeads || 0;
  const sent = campaign.sentCount || 0;
  const failed = campaign.failedCount || 0;
  const progress = total > 0 ? Math.round(((sent + failed) / total) * 100) : 0;

  const canRetry = failed > 0 && campaign.status !== 'running';

  function handleRetry() {
    campaignAction.mutate(
      { id: Number(id), action: 'retry' },
      {
        onSuccess: () => {
          toast({
            title: "Reenvio iniciado",
            description: `Reenviando para ${failed} lead(s) que falharam.`,
          });
        },
        onError: (err: any) => {
          toast({
            title: "Erro ao reenviar",
            description: err.message || "Não foi possível iniciar o reenvio.",
            variant: "destructive",
          });
        },
      }
    );
  }

  return (
    <div className="space-y-8">
      <div className="flex items-center gap-4 flex-wrap">
        <Link href="/campaigns">
          <Button variant="ghost" size="icon" data-testid="button-back-campaigns"><ArrowLeft className="w-4 h-4" /></Button>
        </Link>
        <div className="flex-1">
          <h2 className="text-3xl font-bold font-display text-gradient-primary">{campaign.name}</h2>
          <div className="flex gap-2 mt-2 flex-wrap">
            <Badge variant="outline">{statusLabels[campaign.status] || campaign.status}</Badge>
            <span className="text-sm text-muted-foreground">{campaign.subject}</span>
          </div>
          {campaign.targetTags && campaign.targetTags.length > 0 && (
            <div className="flex items-center gap-1.5 flex-wrap mt-2">
              <Tag className="w-3.5 h-3.5 text-muted-foreground" />
              {campaign.targetTags.map((tag: string) => (
                <Badge key={tag} variant="secondary" className="text-xs" data-testid={`badge-detail-tag-${tag}`}>{tag}</Badge>
              ))}
            </div>
          )}
        </div>
        {canRetry && (
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button
                variant="outline"
                data-testid="button-retry-failed"
                disabled={campaignAction.isPending}
              >
                {campaignAction.isPending ? (
                  <Loader2 className="w-4 h-4 animate-spin mr-2" />
                ) : (
                  <RefreshCw className="w-4 h-4 mr-2" />
                )}
                Reenviar Falhas ({failed})
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Reenviar emails com falha?</AlertDialogTitle>
                <AlertDialogDescription>
                  O sistema vai tentar reenviar para os {failed} lead(s) que tiveram falha no envio anterior. Os registros de falha serão limpos e uma nova tentativa será feita.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel data-testid="button-cancel-retry">Cancelar</AlertDialogCancel>
                <AlertDialogAction onClick={handleRetry} data-testid="button-confirm-retry">
                  Confirmar Reenvio
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        )}
      </div>

      <div className="grid gap-6 md:grid-cols-3">
        <Card className="border-border/40 bg-card/50 backdrop-blur-sm">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm text-muted-foreground">Total de Destinatários</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold font-display">{total}</div>
          </CardContent>
        </Card>
        <Card className="border-border/40 bg-card/50 backdrop-blur-sm">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm text-muted-foreground">Enviados com Sucesso</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold font-display text-emerald-500">{sent}</div>
          </CardContent>
        </Card>
        <Card className="border-border/40 bg-card/50 backdrop-blur-sm">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm text-muted-foreground">Falhas</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold font-display text-red-500">{failed}</div>
          </CardContent>
        </Card>
      </div>

      <Card className="border-border/40 bg-card/50 backdrop-blur-sm">
        <CardHeader>
          <CardTitle>Progresso de Entrega</CardTitle>
        </CardHeader>
        <CardContent>
           <Progress value={progress} className="h-4" />
           <p className="text-center text-sm text-muted-foreground mt-2">{progress}% Concluído</p>
        </CardContent>
      </Card>

      <div className="rounded-xl border border-border/40 overflow-hidden bg-card/50 backdrop-blur-sm">
        <div className="p-4 border-b border-border/40">
          <h3 className="font-semibold">Registro de Envios</h3>
        </div>
        <Table>
          <TableHeader>
            <TableRow className="border-border/40 hover:bg-transparent">
              <TableHead>Email</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Tentativa</TableHead>
              <TableHead>Enviado em</TableHead>
              <TableHead>Erro</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {logs.length === 0 ? (
              <TableRow>
                <TableCell colSpan={5} className="text-center py-8 text-muted-foreground">Nenhum registro gerado ainda.</TableCell>
              </TableRow>
            ) : (
              logs.map(log => (
                <TableRow key={log.id} className="border-border/40 hover:bg-white/5" data-testid={`row-log-${log.id}`}>
                  <TableCell>{log.email}</TableCell>
                  <TableCell>
                    <Badge variant={
                      log.status === 'sent' ? 'default' : 
                      log.status === 'failed' ? 'destructive' : 'secondary'
                    } className={
                      log.status === 'sent' ? 'bg-emerald-500/10 text-emerald-500 border-emerald-500/20' : ''
                    }>
                      {statusLabels[log.status] || log.status}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-sm text-muted-foreground">{log.attemptCount || 1}</TableCell>
                  <TableCell>{log.sentAt ? new Date(log.sentAt).toLocaleString('pt-BR') : '-'}</TableCell>
                  <TableCell className="text-red-400 text-xs">{log.errorMsg || '-'}</TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
