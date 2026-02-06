import { useCampaign } from "@/hooks/use-campaigns";
import { useParams, Link } from "wouter";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ArrowLeft, Loader2 } from "lucide-react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Progress } from "@/components/ui/progress";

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

  if (isLoading) return <Loader2 className="w-8 h-8 animate-spin mx-auto mt-20 text-primary" />;
  if (!data) return <div className="text-center mt-20 text-muted-foreground">Campanha não encontrada</div>;

  const { campaign, logs } = data;
  const total = campaign.totalLeads || 0;
  const sent = campaign.sentCount || 0;
  const failed = campaign.failedCount || 0;
  const progress = total > 0 ? Math.round(((sent + failed) / total) * 100) : 0;

  return (
    <div className="space-y-8">
      <div className="flex items-center gap-4">
        <Link href="/campaigns">
          <Button variant="ghost" size="icon" data-testid="button-back-campaigns"><ArrowLeft className="w-4 h-4" /></Button>
        </Link>
        <div>
          <h2 className="text-3xl font-bold font-display text-gradient-primary">{campaign.name}</h2>
          <div className="flex gap-2 mt-2 flex-wrap">
            <Badge variant="outline">{statusLabels[campaign.status] || campaign.status}</Badge>
            <span className="text-sm text-muted-foreground">{campaign.subject}</span>
          </div>
        </div>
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
              <TableHead>Enviado em</TableHead>
              <TableHead>Erro</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {logs.length === 0 ? (
              <TableRow>
                <TableCell colSpan={4} className="text-center py-8 text-muted-foreground">Nenhum registro gerado ainda.</TableCell>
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
