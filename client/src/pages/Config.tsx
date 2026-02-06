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
import { Loader2, CheckCircle2, AlertCircle } from "lucide-react";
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
      senderName: "",
      senderEmail: "",
      smtpPassword: "",
      graphTenantId: "",
      graphClientId: "",
      graphClientSecret: "",
    },
  });

  // Sync form with data
  useEffect(() => {
    if (config) {
      form.reset({
        method: config.method as "smtp" | "graph",
        senderName: config.senderName,
        senderEmail: config.senderEmail,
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
          title: "Configuration Saved",
          description: "Your settings have been updated successfully.",
        });
      },
      onError: (err) => {
        toast({
          variant: "destructive",
          title: "Error",
          description: err.message,
        });
      },
    });
  };

  const handleTest = () => {
    const email = form.getValues("senderEmail");
    if (!email) {
      toast({ variant: "destructive", title: "Missing Email", description: "Please save a sender email first." });
      return;
    }
    testConnection.mutate({ email }, {
      onSuccess: () => toast({ title: "Success", description: "Test email sent successfully!" }),
      onError: (err) => toast({ variant: "destructive", title: "Failed", description: err.message }),
    });
  };

  if (isLoading) return <Loader2 className="h-8 w-8 animate-spin text-primary mx-auto mt-20" />;

  return (
    <div className="max-w-3xl mx-auto space-y-8">
      <div>
        <h2 className="text-3xl font-bold font-display text-gradient-primary">Settings</h2>
        <p className="text-muted-foreground mt-2">Configure your email provider and connection settings.</p>
      </div>

      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-8">
          <Card className="border-border/40 bg-card/50 backdrop-blur-sm">
            <CardHeader>
              <CardTitle>Sender Information</CardTitle>
              <CardDescription>How you will appear to recipients.</CardDescription>
            </CardHeader>
            <CardContent className="grid gap-6 md:grid-cols-2">
              <FormField
                control={form.control}
                name="senderName"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Sender Name</FormLabel>
                    <FormControl>
                      <Input placeholder="Acme Corp" {...field} />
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
                    <FormLabel>Sender Email</FormLabel>
                    <FormControl>
                      <Input placeholder="newsletter@acme.com" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </CardContent>
          </Card>

          <Card className="border-border/40 bg-card/50 backdrop-blur-sm">
            <CardHeader>
              <CardTitle>Delivery Method</CardTitle>
              <CardDescription>Choose how emails will be sent.</CardDescription>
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
                        <FormItem className="flex items-center space-x-3 space-y-0 rounded-xl border border-border p-4 hover:bg-muted/50 transition-colors">
                          <FormControl>
                            <RadioGroupItem value="graph" />
                          </FormControl>
                          <FormLabel className="font-normal cursor-pointer flex-1">
                            <span className="font-semibold block mb-1">Microsoft Graph API (Recommended)</span>
                            <span className="text-muted-foreground text-xs">Best for Office 365 accounts. Higher deliverability.</span>
                          </FormLabel>
                        </FormItem>
                        <FormItem className="flex items-center space-x-3 space-y-0 rounded-xl border border-border p-4 hover:bg-muted/50 transition-colors">
                          <FormControl>
                            <RadioGroupItem value="smtp" />
                          </FormControl>
                          <FormLabel className="font-normal cursor-pointer flex-1">
                            <span className="font-semibold block mb-1">SMTP Relay</span>
                            <span className="text-muted-foreground text-xs">Standard email protocol. Works with any provider.</span>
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
                {method === "graph" ? (
                  <div className="space-y-4 pt-4 border-t border-border/40">
                    <FormField
                      control={form.control}
                      name="graphTenantId"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Tenant ID</FormLabel>
                          <FormControl><Input {...field} value={field.value || ''} /></FormControl>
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
                          <FormControl><Input {...field} value={field.value || ''} /></FormControl>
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
                          <FormControl><Input type="password" {...field} value={field.value || ''} /></FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                ) : (
                  <div className="space-y-4 pt-4 border-t border-border/40">
                    <FormField
                      control={form.control}
                      name="smtpPassword"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>SMTP Password</FormLabel>
                          <FormControl><Input type="password" {...field} value={field.value || ''} /></FormControl>
                          <FormDescription>Use App Passwords if using Gmail/Outlook.</FormDescription>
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
            <Button type="submit" disabled={updateConfig.isPending} className="bg-primary hover:bg-primary/90 text-primary-foreground shadow-lg shadow-primary/20">
              {updateConfig.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Save Configuration
            </Button>
            
            <Button 
              type="button" 
              variant="outline" 
              onClick={handleTest}
              disabled={testConnection.isPending}
            >
              {testConnection.isPending ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <CheckCircle2 className="mr-2 h-4 w-4" />
              )}
              Test Connection
            </Button>
          </div>
        </form>
      </Form>
    </div>
  );
}
