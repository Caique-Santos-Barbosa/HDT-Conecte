import { useCampaigns, useCreateCampaign, useCampaignAction } from "@/hooks/use-campaigns";
import { useTemplates } from "@/hooks/use-templates";
import { useState } from "react";
import { useToast } from "@/hooks/use-toast";
import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Loader2, Plus, Play, Pause, ChevronRight } from "lucide-react";
import { format } from "date-fns";
import { Progress } from "@/components/ui/progress";

function CreateCampaignDialog() {
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState(1);
  const { data: templates } = useTemplates();
  const createCampaign = useCreateCampaign();
  const { toast } = useToast();

  const [formData, setFormData] = useState({
    name: "",
    subject: "",
    templateId: 0,
    targetTags: [] as string[],
    batchSize: 50,
    batchInterval: 60,
  });

  const handleCreate = () => {
    createCampaign.mutate(formData, {
      onSuccess: () => {
        setOpen(false);
        setStep(1);
        setFormData({ name: "", subject: "", templateId: 0, targetTags: [], batchSize: 50, batchInterval: 60 });
        toast({ title: "Campaign Created" });
      },
      onError: (err) => toast({ variant: "destructive", title: "Error", description: err.message }),
    });
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button className="gap-2 bg-primary hover:bg-primary/90 text-primary-foreground shadow-lg shadow-primary/20">
          <Plus className="w-4 h-4" /> New Campaign
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Create Campaign - Step {step} of 3</DialogTitle>
        </DialogHeader>
        
        {step === 1 && (
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Campaign Name</Label>
              <Input value={formData.name} onChange={e => setFormData({...formData, name: e.target.value})} placeholder="Q3 Newsletter" />
            </div>
            <div className="space-y-2">
              <Label>Subject Line</Label>
              <Input value={formData.subject} onChange={e => setFormData({...formData, subject: e.target.value})} placeholder="Big news inside..." />
            </div>
            <div className="space-y-2">
              <Label>Template</Label>
              <Select onValueChange={v => setFormData({...formData, templateId: Number(v)})}>
                <SelectTrigger>
                  <SelectValue placeholder="Select a template" />
                </SelectTrigger>
                <SelectContent>
                  {templates?.map(t => (
                    <SelectItem key={t.id} value={String(t.id)}>{t.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <Button className="w-full" onClick={() => setStep(2)}>Next</Button>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Target Tags (Comma separated)</Label>
              <Input 
                placeholder="vip, newsletter (leave empty for all)" 
                onChange={e => setFormData({...formData, targetTags: e.target.value.split(',').map(t => t.trim()).filter(Boolean)})}
              />
            </div>
            <div className="space-y-2">
              <Label>Batch Size (Emails per batch)</Label>
              <Input 
                type="number" 
                value={formData.batchSize} 
                onChange={e => setFormData({...formData, batchSize: Number(e.target.value)})} 
              />
            </div>
            <div className="space-y-2">
              <Label>Interval (Seconds between batches)</Label>
              <Input 
                type="number" 
                value={formData.batchInterval} 
                onChange={e => setFormData({...formData, batchInterval: Number(e.target.value)})} 
              />
            </div>
            <div className="flex gap-2">
              <Button variant="outline" onClick={() => setStep(1)} className="flex-1">Back</Button>
              <Button onClick={() => setStep(3)} className="flex-1">Review</Button>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-4">
            <div className="bg-muted/50 p-4 rounded-lg space-y-2 text-sm">
              <p><span className="font-semibold">Name:</span> {formData.name}</p>
              <p><span className="font-semibold">Subject:</span> {formData.subject}</p>
              <p><span className="font-semibold">Template ID:</span> {formData.templateId}</p>
              <p><span className="font-semibold">Throttling:</span> {formData.batchSize} emails every {formData.batchInterval}s</p>
            </div>
            <div className="flex gap-2">
              <Button variant="outline" onClick={() => setStep(2)} className="flex-1">Back</Button>
              <Button 
                onClick={handleCreate} 
                className="flex-1 bg-primary text-primary-foreground"
                disabled={createCampaign.isPending}
              >
                {createCampaign.isPending && <Loader2 className="animate-spin mr-2 w-4 h-4" />}
                Launch Campaign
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
  const campaignAction = useCampaignAction();
  const { toast } = useToast();

  const handleAction = (id: number, action: 'start' | 'pause' | 'cancel') => {
    campaignAction.mutate({ id, action }, {
      onSuccess: () => toast({ title: `Campaign ${action}ed` }),
      onError: (err) => toast({ variant: "destructive", title: "Error", description: err.message }),
    });
  };

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-3xl font-bold font-display text-gradient-primary">Campaigns</h2>
          <p className="text-muted-foreground mt-2">Create, schedule, and track your email blasts.</p>
        </div>
        <CreateCampaignDialog />
      </div>

      {isLoading ? (
         <div className="space-y-4">
           {[1,2,3].map(i => <div key={i} className="h-24 bg-card/50 rounded-xl animate-pulse" />)}
         </div>
      ) : (
        <div className="grid gap-4">
          {campaigns?.map(campaign => {
            const progress = campaign.totalLeads > 0 
              ? Math.round(((campaign.sentCount || 0) + (campaign.failedCount || 0)) / campaign.totalLeads * 100) 
              : 0;

            return (
              <Card key={campaign.id} className="border-border/40 bg-card/50 backdrop-blur-sm overflow-hidden">
                <CardContent className="p-6">
                  <div className="flex flex-col md:flex-row gap-6 md:items-center">
                    <div className="flex-1 space-y-1">
                      <div className="flex items-center gap-3">
                        <h3 className="font-semibold text-lg">{campaign.name}</h3>
                        <Badge variant={
                          campaign.status === 'running' ? 'default' : 
                          campaign.status === 'completed' ? 'secondary' : 'outline'
                        } className={
                          campaign.status === 'running' ? 'bg-blue-500/10 text-blue-400 border-blue-500/20' : ''
                        }>
                          {campaign.status}
                        </Badge>
                      </div>
                      <p className="text-sm text-muted-foreground">
                        Subject: {campaign.subject} • Created {format(new Date(campaign.createdAt!), 'MMM d, yyyy')}
                      </p>
                    </div>

                    <div className="flex-1 md:max-w-xs space-y-2">
                      <div className="flex justify-between text-xs text-muted-foreground">
                        <span>Progress</span>
                        <span>{progress}% ({campaign.sentCount}/{campaign.totalLeads})</span>
                      </div>
                      <Progress value={progress} className="h-2" />
                    </div>

                    <div className="flex items-center gap-2">
                      {campaign.status === 'draft' || campaign.status === 'paused' ? (
                        <Button size="sm" onClick={() => handleAction(campaign.id, 'start')} disabled={campaignAction.isPending}>
                          <Play className="w-4 h-4 mr-2" /> Start
                        </Button>
                      ) : campaign.status === 'running' ? (
                        <Button size="sm" variant="outline" onClick={() => handleAction(campaign.id, 'pause')} disabled={campaignAction.isPending}>
                          <Pause className="w-4 h-4 mr-2" /> Pause
                        </Button>
                      ) : null}
                      
                      <Link href={`/campaigns/${campaign.id}`}>
                        <Button variant="ghost" size="icon">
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
    </div>
  );
}
