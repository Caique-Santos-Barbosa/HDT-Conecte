import { useTemplates, useCreateTemplate, useDeleteTemplate } from "@/hooks/use-templates";
import { useState } from "react";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Loader2, Plus, Trash2, Eye } from "lucide-react";

function CreateTemplateDialog() {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [subject, setSubject] = useState("");
  const [content, setContent] = useState("");
  const createTemplate = useCreateTemplate();
  const { toast } = useToast();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    createTemplate.mutate({ name, subject, htmlContent: content }, {
      onSuccess: () => {
        setOpen(false);
        setName(""); setSubject(""); setContent("");
        toast({ title: "Template Created" });
      },
      onError: () => toast({ variant: "destructive", title: "Failed to create template" }),
    });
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

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button className="gap-2 bg-primary hover:bg-primary/90 text-primary-foreground shadow-lg shadow-primary/20">
          <Plus className="w-4 h-4" /> New Template
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[600px]">
        <DialogHeader>
          <DialogTitle>Create Email Template</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid gap-2">
            <Label>Template Name</Label>
            <Input value={name} onChange={e => setName(e.target.value)} required placeholder="e.g. Monthly Newsletter" />
          </div>
          <div className="grid gap-2">
            <Label>Email Subject</Label>
            <Input value={subject} onChange={e => setSubject(e.target.value)} required placeholder="Subject line..." />
          </div>
          <div className="grid gap-2">
            <Label>HTML Content</Label>
            <div className="flex items-center gap-2 mb-2">
              <Input type="file" accept=".html" onChange={handleFileUpload} className="text-xs" />
            </div>
            <Textarea 
              value={content} 
              onChange={e => setContent(e.target.value)} 
              required 
              className="font-mono text-xs h-[200px]" 
              placeholder="<html>...</html>"
            />
          </div>
          <Button type="submit" className="w-full" disabled={createTemplate.isPending}>
            {createTemplate.isPending ? <Loader2 className="animate-spin mr-2 w-4 h-4" /> : "Save Template"}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function PreviewDialog({ content }: { content: string }) {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" className="gap-2"><Eye className="w-4 h-4" /> Preview</Button>
      </DialogTrigger>
      <DialogContent className="max-w-[800px] h-[80vh]">
        <DialogHeader>
          <DialogTitle>Template Preview</DialogTitle>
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

  const handleDelete = (id: number) => {
    if (confirm("Delete this template?")) {
      deleteTemplate.mutate(id, {
        onSuccess: () => toast({ title: "Deleted" }),
      });
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-3xl font-bold font-display text-gradient-primary">Templates</h2>
          <p className="text-muted-foreground mt-2">Manage your HTML email designs.</p>
        </div>
        <CreateTemplateDialog />
      </div>

      {isLoading ? (
        <div className="grid gap-6 md:grid-cols-3">
          {[1,2,3].map(i => <div key={i} className="h-64 bg-card/50 rounded-xl animate-pulse" />)}
        </div>
      ) : (
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {templates?.map(template => (
            <Card key={template.id} className="border-border/40 bg-card/50 backdrop-blur-sm hover:border-primary/50 transition-colors group">
              <CardHeader>
                <CardTitle>{template.name}</CardTitle>
                <p className="text-sm text-muted-foreground line-clamp-1">{template.subject}</p>
              </CardHeader>
              <CardContent className="h-32 bg-background/50 m-6 mt-0 rounded border border-border/30 overflow-hidden relative">
                 <div className="absolute inset-0 p-2 text-[10px] text-muted-foreground font-mono opacity-50 overflow-hidden">
                   {template.htmlContent.slice(0, 300)}...
                 </div>
              </CardContent>
              <CardFooter className="flex justify-between">
                <PreviewDialog content={template.htmlContent} />
                <Button 
                  variant="ghost" 
                  size="sm" 
                  className="text-muted-foreground hover:text-destructive"
                  onClick={() => handleDelete(template.id)}
                >
                  <Trash2 className="w-4 h-4" />
                </Button>
              </CardFooter>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
