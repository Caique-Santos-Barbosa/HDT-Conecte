import { useConfig, useUpdateConfig, useTestConnection } from "@/hooks/use-config";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { insertConfigSchema } from "@shared/schema";
import { z } from "zod";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage, FormDescription } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Loader2, CheckCircle2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useEffect, useState } from "react";
import { motion } from "framer-motion";

export default function Config() {
  const { data: config, isLoading } = useConfig();
  const updateConfig = useUpdateConfig();
  const testConnection = useTestConnection();
  const { toast } = useToast();
  const [method, setMethod] = useState<"smtp" | "graph">("graph");

  const form = useForm<z.infer<typeof insertConfigSchema>>({
    resolver: zodResolver(insertConfigSchema),
    defaultValues: {
      method: "graph",
      userName: "",
      senderName: "",
      senderEmail: "",
      smtpHost: "",
      smtpPort: 587,
      smtpSecure: true,
      smtpPassword: "",
      graphTenantId: "",
      graphClientId: "",
      graphClientSecret: "",
    },
  });

  useEffect(() => {
    if (config) {
      form.reset({
        method: config.method as "smtp" | "graph",
        userName: config.userName || "",
        senderName: config.senderName,
        senderEmail: config.senderEmail,
        smtpHost: config.smtpHost || "",
        smtpPort: config.smtpPort || 587,
        smtpSecure: config.smtpSecure ?? true,
        smtpPassword: config.smtpPassword || "",
        graphTenantId: config.graphTenantId || "",
        graphClientId: config.graphClientId || "",
        graphClientSecret: config.graphClientSecret || "",
      });
      setMethod(config.method as "smtp" | "graph");
    }
  }, [config, form]);

  const onSubmit = (data: z.infer<typeof insertConfigSchema>) => {
    updateConfig.mutate(data, {
      onSuccess: () => {
        toast({
          title: "Configuração salva",
          description: "Suas configurações foram atualizadas com sucesso.",
        });
      },
      onError: (err) => {
        toast({
          variant: "destructive",
          title: "Erro",
          description: err.message,
        });
      },
    });
  };

  const handleTest = () => {
    const email = form.getValues("senderEmail");
    if (!email) {
      toast({ variant: "destructive", title: "Email ausente", description: "Salve um email de remetente primeiro." });
      return;
    }
    testConnection.mutate({ email }, {
      onSuccess: (data) => {
        if (data.success) {
          toast({ title: "Sucesso", description: data.message });
        } else {
          toast({ variant: "destructive", title: "Falha", description: data.message });
        }
      },
      onError: (err) => toast({ variant: "destructive", title: "Falha", description: err.message }),
    });
  };

  if (isLoading) return <Loader2 className="h-8 w-8 animate-spin text-primary mx-auto mt-20" />;

  return (
    <div className="max-w-3xl mx-auto space-y-8">
      <div>
        <h2 className="text-3xl font-bold font-display text-gradient-primary">Configurações</h2>
        <p className="text-muted-foreground mt-2">Configure seu provedor de email e credenciais de conexão.</p>
      </div>

      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-8">
          <Card className="border-border/40 bg-card/50 backdrop-blur-sm">
            <CardHeader>
              <CardTitle>Identificação do Usuário</CardTitle>
              <CardDescription>Seu nome será registrado automaticamente ao disparar campanhas.</CardDescription>
            </CardHeader>
            <CardContent>
              <FormField
                control={form.control}
                name="userName"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Seu Nome</FormLabel>
                    <FormControl>
                      <Input placeholder="Ex: João Silva" {...field} value={field.value || ''} data-testid="input-user-name" />
                    </FormControl>
                    <FormDescription>Este nome será usado para identificar quem disparou cada campanha.</FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </CardContent>
          </Card>

          <Card className="border-border/40 bg-card/50 backdrop-blur-sm">
            <CardHeader>
              <CardTitle>Informações do Remetente</CardTitle>
              <CardDescription>Como você aparecerá para os destinatários.</CardDescription>
            </CardHeader>
            <CardContent className="grid gap-6 md:grid-cols-2">
              <FormField
                control={form.control}
                name="senderName"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Nome do Remetente</FormLabel>
                    <FormControl>
                      <Input placeholder="Sua Empresa" {...field} data-testid="input-sender-name" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="senderEmail"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Email do Remetente</FormLabel>
                    <FormControl>
                      <Input placeholder="newsletter@suaempresa.com" {...field} data-testid="input-sender-email" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </CardContent>
          </Card>

          <Card className="border-border/40 bg-card/50 backdrop-blur-sm">
            <CardHeader>
              <CardTitle>Método de Envio</CardTitle>
              <CardDescription>Escolha como os emails serão enviados.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <FormField
                control={form.control}
                name="method"
                render={({ field }) => (
                  <FormItem className="space-y-3">
                    <FormControl>
                      <RadioGroup
                        onValueChange={(val) => {
                          field.onChange(val);
                          setMethod(val as "smtp" | "graph");
                        }}
                        defaultValue={field.value}
                        className="flex flex-col space-y-1"
                      >
                        <FormItem className="flex items-center space-x-3 space-y-0 rounded-xl border border-border p-4">
                          <FormControl>
                            <RadioGroupItem value="smtp" data-testid="radio-smtp" />
                          </FormControl>
                          <FormLabel className="font-normal cursor-pointer flex-1">
                            <span className="font-semibold block mb-1">SMTP Relay</span>
                            <span className="text-muted-foreground text-xs">Protocolo padrão de email. Funciona com qualquer provedor (Gmail, Outlook, etc).</span>
                          </FormLabel>
                        </FormItem>
                        <FormItem className="flex items-center space-x-3 space-y-0 rounded-xl border border-border p-4">
                          <FormControl>
                            <RadioGroupItem value="graph" data-testid="radio-graph" />
                          </FormControl>
                          <FormLabel className="font-normal cursor-pointer flex-1">
                            <span className="font-semibold block mb-1">Microsoft Graph API</span>
                            <span className="text-muted-foreground text-xs">Para contas Office 365. Maior entregabilidade via OAuth.</span>
                          </FormLabel>
                        </FormItem>
                      </RadioGroup>
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <motion.div
                initial={false}
                animate={{ height: "auto", opacity: 1 }}
                key={method}
                transition={{ duration: 0.3 }}
              >
                {method === "smtp" ? (
                  <div className="space-y-4 pt-4 border-t border-border/40">
                    <div className="grid gap-4 md:grid-cols-2">
                      <FormField
                        control={form.control}
                        name="smtpHost"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Servidor SMTP</FormLabel>
                            <FormControl><Input placeholder="smtp.gmail.com" {...field} value={field.value || ''} data-testid="input-smtp-host" /></FormControl>
                            <FormDescription>Ex: smtp.gmail.com, smtp.office365.com</FormDescription>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={form.control}
                        name="smtpPort"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Porta</FormLabel>
                            <FormControl>
                              <Input 
                                type="number" 
                                placeholder="587" 
                                {...field} 
                                value={field.value || 587}
                                onChange={e => field.onChange(parseInt(e.target.value) || 587)}
                                data-testid="input-smtp-port" 
                              />
                            </FormControl>
                            <FormDescription>587 (TLS) ou 465 (SSL)</FormDescription>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </div>
                    <div className="rounded-xl border border-border p-4 bg-muted/30">
                      <p className="text-sm text-muted-foreground">
                        A segurança da conexão é configurada automaticamente: porta <strong>465</strong> usa SSL direto, porta <strong>587</strong> usa STARTTLS. Ambas são seguras.
                      </p>
                    </div>
                    <FormField
                      control={form.control}
                      name="smtpPassword"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Senha / Senha de Aplicativo</FormLabel>
                          <FormControl><Input type="password" {...field} value={field.value || ''} data-testid="input-smtp-password" /></FormControl>
                          <FormDescription>Use senhas de aplicativo se estiver usando Gmail ou Outlook.</FormDescription>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                ) : (
                  <div className="space-y-4 pt-4 border-t border-border/40">
                    <FormField
                      control={form.control}
                      name="graphTenantId"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Tenant ID</FormLabel>
                          <FormControl><Input {...field} value={field.value || ''} data-testid="input-tenant-id" /></FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="graphClientId"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Client ID</FormLabel>
                          <FormControl><Input {...field} value={field.value || ''} data-testid="input-client-id" /></FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="graphClientSecret"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Client Secret</FormLabel>
                          <FormControl><Input type="password" {...field} value={field.value || ''} data-testid="input-client-secret" /></FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                )}
              </motion.div>
            </CardContent>
          </Card>

          <div className="flex items-center gap-4">
            <Button type="submit" disabled={updateConfig.isPending} data-testid="button-save-config">
              {updateConfig.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Salvar Configuração
            </Button>
            
            <Button 
              type="button" 
              variant="outline" 
              onClick={handleTest}
              disabled={testConnection.isPending}
              data-testid="button-test-connection"
            >
              {testConnection.isPending ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <CheckCircle2 className="mr-2 h-4 w-4" />
              )}
              Testar Conexão
            </Button>
          </div>
        </form>
      </Form>
    </div>
  );
}
