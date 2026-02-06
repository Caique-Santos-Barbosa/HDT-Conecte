import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import type { LeadForm } from "@shared/schema";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { CheckCircle2, Calendar, Loader2, AlertCircle } from "lucide-react";

const FIELD_LABELS: Record<string, { label: string; placeholder: string; type: string }> = {
  name: { label: "Nome Completo", placeholder: "Seu nome completo", type: "text" },
  email: { label: "E-mail", placeholder: "seu@email.com", type: "email" },
  phone: { label: "Celular / WhatsApp", placeholder: "(11) 99999-9999", type: "tel" },
  company: { label: "Empresa", placeholder: "Nome da empresa", type: "text" },
  howFound: { label: "Como nos conheceu?", placeholder: "Google, indicação, redes sociais...", type: "text" },
};

export default function PublicForm({ params }: { params: { slug: string } }) {
  const slug = params.slug;
  const [formData, setFormData] = useState<Record<string, string>>({});
  const [submitted, setSubmitted] = useState(false);

  const { data: form, isLoading, error } = useQuery<LeadForm>({
    queryKey: ["/api/f", slug],
    queryFn: async () => {
      const res = await fetch(`/api/f/${slug}`);
      if (!res.ok) throw new Error("Not found");
      return res.json();
    },
  });

  const submitMutation = useMutation({
    mutationFn: async (data: Record<string, string>) => {
      const res = await apiRequest("POST", `/api/f/${slug}`, data);
      return res.json();
    },
    onSuccess: () => {
      setSubmitted(true);
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.email) return;
    submitMutation.mutate(formData);
  };

  const updateField = (key: string, value: string) => {
    setFormData(prev => ({ ...prev, [key]: value }));
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#0a0f1e] flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-white/50" />
      </div>
    );
  }

  if (error || !form) {
    return (
      <div className="min-h-screen bg-[#0a0f1e] flex items-center justify-center p-4">
        <Card className="max-w-md w-full">
          <CardContent className="flex flex-col items-center py-12 text-center">
            <AlertCircle className="w-12 h-12 text-destructive mb-4" />
            <h2 className="text-xl font-bold mb-2">Formulário não encontrado</h2>
            <p className="text-muted-foreground text-sm">
              Este formulário não existe ou foi desativado.
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  const accentColor = form.accentColor || "#cc2020";
  const fields = (form.fields as string[]) || ["name", "email"];

  if (submitted) {
    return (
      <div className="min-h-screen bg-[#0a0f1e] flex items-center justify-center p-4">
        <Card className="max-w-md w-full">
          <CardContent className="flex flex-col items-center py-12 text-center">
            <div 
              className="w-16 h-16 rounded-full flex items-center justify-center mb-4"
              style={{ backgroundColor: `${accentColor}20` }}
            >
              <CheckCircle2 className="w-8 h-8" style={{ color: accentColor }} />
            </div>
            <h2 className="text-2xl font-bold mb-2" data-testid="text-success-title">Inscrição Confirmada!</h2>
            <p className="text-muted-foreground">
              Sua inscrição foi realizada com sucesso. Você receberá mais informações por e-mail.
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0a0f1e]">
      <div 
        className="w-full py-12 px-4"
        style={{ 
          background: `linear-gradient(135deg, ${accentColor}22 0%, #0a0f1e 60%)` 
        }}
      >
        <div className="max-w-lg mx-auto">
          {form.eventTitle && (
            <div className="text-center mb-8">
              <h1 
                className="text-3xl md:text-4xl font-bold text-white mb-3"
                data-testid="text-event-title"
              >
                {form.eventTitle}
              </h1>
              {form.eventDate && (
                <div className="flex items-center justify-center gap-2 text-white/70">
                  <Calendar className="w-4 h-4" />
                  <span className="text-sm font-medium">{form.eventDate}</span>
                </div>
              )}
              {form.eventDetails && (
                <p className="text-white/60 mt-3 text-sm leading-relaxed">
                  {form.eventDetails}
                </p>
              )}
            </div>
          )}

          {!form.eventTitle && (
            <div className="text-center mb-8">
              <h1 className="text-3xl font-bold text-white mb-2" data-testid="text-form-title">
                {form.name}
              </h1>
              {form.description && (
                <p className="text-white/60 text-sm">{form.description}</p>
              )}
            </div>
          )}

          <Card className="border-border/30">
            <CardContent className="p-6 md:p-8">
              <div className="mb-6">
                <h2 className="text-xl font-semibold mb-1">
                  {form.eventTitle ? "Inscreva-se" : form.name}
                </h2>
                {form.description && form.eventTitle && (
                  <p className="text-sm text-muted-foreground">{form.description}</p>
                )}
              </div>

              <form onSubmit={handleSubmit} className="space-y-4">
                {fields.map(fieldKey => {
                  const fieldInfo = FIELD_LABELS[fieldKey];
                  if (!fieldInfo) return null;
                  return (
                    <div key={fieldKey} className="space-y-1.5">
                      <Label htmlFor={fieldKey}>
                        {fieldInfo.label}
                        {fieldKey === "email" && <span className="text-destructive ml-1">*</span>}
                      </Label>
                      <Input
                        id={fieldKey}
                        type={fieldInfo.type}
                        placeholder={fieldInfo.placeholder}
                        value={formData[fieldKey] || ""}
                        onChange={(e) => updateField(fieldKey, e.target.value)}
                        required={fieldKey === "email"}
                        data-testid={`input-public-${fieldKey}`}
                      />
                    </div>
                  );
                })}

                <Button 
                  type="submit" 
                  className="w-full text-base py-5 mt-2"
                  style={{ backgroundColor: accentColor, borderColor: accentColor }}
                  disabled={submitMutation.isPending || !formData.email}
                  data-testid="button-submit-public-form"
                >
                  {submitMutation.isPending ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      Enviando...
                    </>
                  ) : (
                    "Confirmar Inscrição"
                  )}
                </Button>

                {submitMutation.isError && (
                  <p className="text-destructive text-sm text-center" data-testid="text-error-message">
                    Erro ao processar inscrição. Verifique seus dados e tente novamente.
                  </p>
                )}
              </form>
            </CardContent>
          </Card>

          <p className="text-center text-white/30 text-xs mt-6">
            Powered by Mail Marketing
          </p>
        </div>
      </div>
    </div>
  );
}
