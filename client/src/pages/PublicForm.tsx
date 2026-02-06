import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import type { LeadForm, FormDesign } from "@shared/schema";
import { CheckCircle2, Loader2, AlertCircle } from "lucide-react";

const FIELD_LABELS: Record<string, { label: string; placeholder: string; type: string }> = {
  name: { label: "Nome Completo", placeholder: "Seu nome completo", type: "text" },
  email: { label: "E-mail", placeholder: "seu@email.com", type: "email" },
  phone: { label: "Celular / WhatsApp", placeholder: "(11) 99999-9999", type: "tel" },
  company: { label: "Empresa", placeholder: "Nome da empresa", type: "text" },
  howFound: { label: "Como nos conheceu?", placeholder: "Selecione uma opção...", type: "select" },
};

const HOW_FOUND_OPTIONS = [
  { value: "", label: "Selecione uma opção..." },
  { value: "Google", label: "Google" },
  { value: "Facebook", label: "Facebook" },
  { value: "Instagram", label: "Instagram" },
  { value: "LinkedIn", label: "LinkedIn" },
  { value: "YouTube", label: "YouTube" },
  { value: "TikTok", label: "TikTok" },
  { value: "Indicação", label: "Indicação de amigo/colega" },
  { value: "Evento", label: "Evento / Feira" },
  { value: "Email Marketing", label: "E-mail Marketing" },
  { value: "Site da Empresa", label: "Site da Empresa" },
  { value: "WhatsApp", label: "WhatsApp" },
  { value: "Outros", label: "Outros" },
];

function getDesign(form: LeadForm): FormDesign {
  const saved = form.design as FormDesign | null;
  const accent = form.accentColor || "#cc2020";
  const defaults: FormDesign = {
    page: { backgroundColor: "#0a0f1e", fontFamily: "Inter, sans-serif" },
    header: { show: true, align: "center" },
    title: { color: "#ffffff", fontSize: 36, fontWeight: "bold", textAlign: "center" },
    subtitle: { color: "rgba(255,255,255,0.6)", fontSize: 14 },
    formCard: {
      backgroundColor: undefined,
      borderColor: "rgba(255,255,255,0.1)",
      borderRadius: 12,
      padding: 32,
      labelColor: undefined,
      inputBg: undefined,
      inputBorder: undefined,
      inputTextColor: undefined,
      inputRadius: 8,
    },
    button: { text: "Confirmar Inscrição", bgColor: accent, textColor: "#ffffff", borderRadius: 8, fontSize: 16 },
    footer: { show: true, text: "Powered by Mail Marketing", color: "rgba(255,255,255,0.3)" },
  };
  if (!saved) return defaults;
  return {
    page: { ...defaults.page, ...saved.page },
    header: { ...defaults.header, ...saved.header },
    title: { ...defaults.title, ...saved.title },
    subtitle: { ...defaults.subtitle, ...saved.subtitle },
    formCard: { ...defaults.formCard, ...saved.formCard },
    button: { ...defaults.button, ...saved.button },
    footer: { ...defaults.footer, ...saved.footer },
  };
}

export default function PublicForm({ params }: { params: { slug: string } }) {
  const slug = params.slug;
  const [formData, setFormData] = useState<Record<string, string>>({});
  const [submitted, setSubmitted] = useState(false);
  const [alreadyRegistered, setAlreadyRegistered] = useState(false);
  const [registeredLead, setRegisteredLead] = useState<{ name?: string; email?: string; phone?: string; company?: string } | null>(null);
  const [howFoundOther, setHowFoundOther] = useState(false);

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
      const res = await fetch(`/api/f/${slug}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      const json = await res.json();
      if (res.status === 409 && json.alreadyRegistered) {
        return { ...json, _blocked: true };
      }
      if (!res.ok) {
        throw new Error(json.message || "Erro ao processar inscrição");
      }
      return json;
    },
    onSuccess: (data: any) => {
      if (data._blocked) {
        setAlreadyRegistered(true);
        setRegisteredLead(data.lead || null);
      } else {
        setSubmitted(true);
      }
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
        <div className="max-w-md w-full rounded-xl border border-white/10 bg-[#1a1f2e] p-8">
          <div className="flex flex-col items-center text-center">
            <AlertCircle className="w-12 h-12 text-red-400 mb-4" />
            <h2 className="text-xl font-bold text-white mb-2">Formulário não encontrado</h2>
            <p className="text-white/50 text-sm">
              Este formulário não existe ou foi desativado.
            </p>
          </div>
        </div>
      </div>
    );
  }

  const d = getDesign(form);
  const fields = (form.fields as string[]) || ["name", "email"];

  if (submitted || alreadyRegistered) {
    const btnColor = d.button?.bgColor || form.accentColor || "#cc2020";
    const isAlready = alreadyRegistered;
    return (
      <div
        className="min-h-screen flex items-center justify-center p-4"
        style={{
          backgroundColor: d.page?.backgroundColor || "#0a0f1e",
          fontFamily: d.page?.fontFamily || "Inter, sans-serif",
        }}
      >
        <div
          style={{
            backgroundColor: d.formCard?.backgroundColor || "#1a1f2e",
            border: `1px solid ${d.formCard?.borderColor || "rgba(255,255,255,0.1)"}`,
            borderRadius: d.formCard?.borderRadius || 12,
            padding: d.formCard?.padding || 32,
            maxWidth: 440,
            width: "100%",
          }}
        >
          <div className="flex flex-col items-center text-center">
            <div
              className="w-16 h-16 rounded-full flex items-center justify-center mb-4"
              style={{ backgroundColor: isAlready ? "#f59e0b20" : `${btnColor}20` }}
            >
              {isAlready ? (
                <AlertCircle className="w-8 h-8" style={{ color: "#f59e0b" }} />
              ) : (
                <CheckCircle2 className="w-8 h-8" style={{ color: btnColor }} />
              )}
            </div>
            <h2
              className="text-2xl font-bold mb-2"
              style={{ color: d.title?.color || "#ffffff" }}
              data-testid="text-success-title"
            >
              {isAlready ? "Inscrição Já Realizada!" : "Inscrição Confirmada!"}
            </h2>
            <p style={{ color: d.subtitle?.color || "rgba(255,255,255,0.6)" }}>
              {isAlready
                ? "Seus dados já estão cadastrados para este evento."
                : "Sua inscrição foi realizada com sucesso. Você receberá mais informações por e-mail."}
            </p>
            {isAlready && registeredLead && (
              <div
                style={{
                  marginTop: 16,
                  padding: 16,
                  borderRadius: 8,
                  backgroundColor: "rgba(255,255,255,0.05)",
                  border: "1px solid rgba(255,255,255,0.1)",
                  width: "100%",
                  textAlign: "left",
                }}
              >
                <p style={{ color: d.subtitle?.color || "rgba(255,255,255,0.6)", fontSize: 12, marginBottom: 8, fontWeight: 600 }}>
                  Dados cadastrados:
                </p>
                {registeredLead.name && (
                  <p style={{ color: d.title?.color || "#ffffff", fontSize: 14, marginBottom: 4 }} data-testid="text-registered-name">
                    <strong>Nome:</strong> {registeredLead.name}
                  </p>
                )}
                {registeredLead.email && (
                  <p style={{ color: d.title?.color || "#ffffff", fontSize: 14, marginBottom: 4 }} data-testid="text-registered-email">
                    <strong>E-mail:</strong> {registeredLead.email}
                  </p>
                )}
                {registeredLead.phone && (
                  <p style={{ color: d.title?.color || "#ffffff", fontSize: 14, marginBottom: 4 }} data-testid="text-registered-phone">
                    <strong>Celular:</strong> {registeredLead.phone}
                  </p>
                )}
                {registeredLead.company && (
                  <p style={{ color: d.title?.color || "#ffffff", fontSize: 14 }} data-testid="text-registered-company">
                    <strong>Empresa:</strong> {registeredLead.company}
                  </p>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  const titleText = d.title?.text || form.eventTitle || form.name;
  const subtitleText = d.subtitle?.text || form.eventDate || "";

  return (
    <div
      className="min-h-screen"
      style={{
        backgroundColor: d.page?.backgroundColor || "#0a0f1e",
        backgroundImage: d.page?.backgroundImage ? `url(${d.page.backgroundImage})` : undefined,
        backgroundSize: "cover",
        backgroundPosition: "center",
        fontFamily: d.page?.fontFamily || "Inter, sans-serif",
      }}
    >
      {d.header?.show !== false && d.header?.bannerImage && (
        <div style={{ backgroundColor: d.header?.backgroundColor || "transparent" }}>
          <img
            src={d.header.bannerImage}
            alt="Banner"
            className="w-full object-cover"
            style={{ height: d.header?.bannerHeight || 200 }}
          />
        </div>
      )}

      <div
        className="w-full py-12 px-4"
        style={{
          background: !d.page?.backgroundImage
            ? `linear-gradient(135deg, ${d.button?.bgColor || form.accentColor || "#cc2020"}22 0%, transparent 60%)`
            : undefined,
        }}
      >
        <div style={{ maxWidth: 520, margin: "0 auto" }}>
          {d.header?.show !== false && d.header?.logoImage && (
            <div
              className="mb-6"
              style={{ textAlign: (d.header?.align as any) || "center" }}
            >
              <img
                src={d.header.logoImage}
                alt="Logo"
                style={{ maxHeight: 60, display: "inline-block" }}
              />
            </div>
          )}

          <div className="mb-8" style={{ textAlign: (d.title?.textAlign as any) || "center" }}>
            <h1
              data-testid="text-event-title"
              style={{
                color: d.title?.color || "#ffffff",
                fontSize: d.title?.fontSize || 36,
                fontWeight: d.title?.fontWeight || "bold",
                lineHeight: 1.2,
                margin: 0,
              }}
            >
              {titleText}
            </h1>
            {subtitleText && (
              <p
                style={{
                  color: d.subtitle?.color || "rgba(255,255,255,0.6)",
                  fontSize: d.subtitle?.fontSize || 14,
                  marginTop: 8,
                }}
              >
                {subtitleText}
              </p>
            )}
            {form.eventDetails && !d.subtitle?.text && (
              <p
                style={{
                  color: d.subtitle?.color || "rgba(255,255,255,0.6)",
                  fontSize: (d.subtitle?.fontSize || 14) - 1,
                  marginTop: 12,
                  lineHeight: 1.6,
                }}
              >
                {form.eventDetails}
              </p>
            )}
          </div>

          <div
            style={{
              backgroundColor: d.formCard?.backgroundColor || "#1a1f2e",
              border: `1px solid ${d.formCard?.borderColor || "rgba(255,255,255,0.1)"}`,
              borderRadius: d.formCard?.borderRadius || 12,
              padding: d.formCard?.padding || 32,
            }}
          >
            <div style={{ marginBottom: 20 }}>
              <h2
                style={{
                  fontSize: 20,
                  fontWeight: 600,
                  color: d.formCard?.labelColor || d.title?.color || "#e2e8f0",
                  margin: 0,
                }}
              >
                {form.eventTitle ? "Inscreva-se" : form.name}
              </h2>
              {form.description && form.eventTitle && (
                <p
                  style={{
                    color: d.subtitle?.color || "rgba(255,255,255,0.5)",
                    fontSize: 14,
                    marginTop: 4,
                  }}
                >
                  {form.description}
                </p>
              )}
            </div>

            <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: 16 }}>
              {fields.map(fieldKey => {
                const fieldInfo = FIELD_LABELS[fieldKey];
                if (!fieldInfo) return null;

                const inputStyle = {
                  backgroundColor: d.formCard?.inputBg || "#0f1420",
                  border: `1px solid ${d.formCard?.inputBorder || "rgba(255,255,255,0.15)"}`,
                  borderRadius: d.formCard?.inputRadius || 8,
                  color: d.formCard?.inputTextColor || "#ffffff",
                  padding: "10px 12px",
                  fontSize: 14,
                  width: "100%",
                  outline: "none",
                  fontFamily: "inherit",
                };

                if (fieldKey === "howFound") {
                  return (
                    <div key={fieldKey} style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                      <label
                        htmlFor={fieldKey}
                        style={{
                          color: d.formCard?.labelColor || "#e2e8f0",
                          fontSize: 14,
                          fontWeight: 500,
                        }}
                      >
                        {fieldInfo.label}
                      </label>
                      <select
                        id={fieldKey}
                        value={howFoundOther ? "Outros" : (formData[fieldKey] || "")}
                        onChange={(e) => {
                          const val = e.target.value;
                          if (val === "Outros") {
                            setHowFoundOther(true);
                            updateField(fieldKey, "");
                          } else {
                            setHowFoundOther(false);
                            updateField(fieldKey, val);
                          }
                        }}
                        data-testid="select-public-howFound"
                        style={{ ...inputStyle, appearance: "auto" as any }}
                      >
                        {HOW_FOUND_OPTIONS.map(opt => (
                          <option key={opt.value} value={opt.value} style={{ backgroundColor: d.formCard?.inputBg || "#0f1420", color: d.formCard?.inputTextColor || "#ffffff" }}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                      {howFoundOther && (
                        <input
                          type="text"
                          placeholder="Por favor, especifique..."
                          value={formData[fieldKey] || ""}
                          onChange={(e) => updateField(fieldKey, e.target.value)}
                          data-testid="input-public-howFound-other"
                          style={{ ...inputStyle, marginTop: 4 }}
                        />
                      )}
                    </div>
                  );
                }

                return (
                  <div key={fieldKey} style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                    <label
                      htmlFor={fieldKey}
                      style={{
                        color: d.formCard?.labelColor || "#e2e8f0",
                        fontSize: 14,
                        fontWeight: 500,
                      }}
                    >
                      {fieldInfo.label}
                      {fieldKey === "email" && <span style={{ color: "#ef4444", marginLeft: 4 }}>*</span>}
                    </label>
                    <input
                      id={fieldKey}
                      type={fieldInfo.type}
                      placeholder={fieldInfo.placeholder}
                      value={formData[fieldKey] || ""}
                      onChange={(e) => updateField(fieldKey, e.target.value)}
                      required={fieldKey === "email"}
                      data-testid={`input-public-${fieldKey}`}
                      style={inputStyle}
                    />
                  </div>
                );
              })}

              <button
                type="submit"
                disabled={submitMutation.isPending || !formData.email}
                data-testid="button-submit-public-form"
                style={{
                  backgroundColor: d.button?.bgColor || form.accentColor || "#cc2020",
                  color: d.button?.textColor || "#ffffff",
                  borderRadius: d.button?.borderRadius || 8,
                  fontSize: d.button?.fontSize || 16,
                  fontWeight: 600,
                  padding: "12px 24px",
                  border: "none",
                  cursor: submitMutation.isPending || !formData.email ? "not-allowed" : "pointer",
                  width: "100%",
                  marginTop: 8,
                  opacity: submitMutation.isPending || !formData.email ? 0.6 : 1,
                  fontFamily: "inherit",
                }}
              >
                {submitMutation.isPending ? "Enviando..." : (d.button?.text || "Confirmar Inscrição")}
              </button>

              {submitMutation.isError && (
                <p style={{ color: "#ef4444", fontSize: 14, textAlign: "center" }} data-testid="text-error-message">
                  Erro ao processar inscrição. Verifique seus dados e tente novamente.
                </p>
              )}
            </form>
          </div>

          {d.footer?.show !== false && (
            <p
              style={{
                color: d.footer?.color || "rgba(255,255,255,0.3)",
                fontSize: 12,
                textAlign: "center",
                marginTop: 24,
              }}
            >
              {d.footer?.text || "Powered by Mail Marketing"}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
