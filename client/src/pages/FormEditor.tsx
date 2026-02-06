import { useState, useEffect, useCallback } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useLocation } from "wouter";
import type { LeadForm, FormDesign } from "@shared/schema";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Separator } from "@/components/ui/separator";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import {
  ArrowLeft, Save, Eye, Upload, Trash2, Image, Type,
  Palette, Square, MousePointerClick, LayoutTemplate
} from "lucide-react";

const DEFAULT_DESIGN: FormDesign = {
  page: {
    backgroundColor: "#0a0f1e",
    backgroundImage: undefined,
    fontFamily: "Inter, sans-serif",
  },
  header: {
    show: true,
    logoImage: undefined,
    bannerImage: undefined,
    bannerHeight: 200,
    backgroundColor: "transparent",
    align: "center",
  },
  title: {
    color: "#ffffff",
    fontSize: 36,
    fontWeight: "bold",
    textAlign: "center",
  },
  subtitle: {
    color: "rgba(255,255,255,0.6)",
    fontSize: 14,
  },
  formCard: {
    backgroundColor: "#1a1f2e",
    borderColor: "rgba(255,255,255,0.1)",
    borderRadius: 12,
    padding: 32,
    labelColor: "#e2e8f0",
    inputBg: "#0f1420",
    inputBorder: "rgba(255,255,255,0.15)",
    inputTextColor: "#ffffff",
    inputRadius: 8,
  },
  button: {
    text: "Confirmar Inscrição",
    bgColor: "#cc2020",
    textColor: "#ffffff",
    borderRadius: 8,
    fontSize: 16,
  },
  footer: {
    show: true,
    text: "Powered by Mail Marketing",
    color: "rgba(255,255,255,0.3)",
  },
};

function mergeDesign(saved: FormDesign | null | undefined): FormDesign {
  if (!saved) return { ...DEFAULT_DESIGN };
  return {
    page: { ...DEFAULT_DESIGN.page, ...saved.page },
    header: { ...DEFAULT_DESIGN.header, ...saved.header },
    title: { ...DEFAULT_DESIGN.title, ...saved.title },
    subtitle: { ...DEFAULT_DESIGN.subtitle, ...saved.subtitle },
    formCard: { ...DEFAULT_DESIGN.formCard, ...saved.formCard },
    button: { ...DEFAULT_DESIGN.button, ...saved.button },
    footer: { ...DEFAULT_DESIGN.footer, ...saved.footer },
  };
}

function ColorInput({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  const hexValue = value?.startsWith("rgba") || value?.startsWith("transparent")
    ? "#000000"
    : value || "#000000";
  const testId = `color-${label.toLowerCase().replace(/\s+/g, '-')}`;

  return (
    <div className="flex items-center gap-2">
      <input
        type="color"
        value={hexValue}
        onChange={(e) => onChange(e.target.value)}
        className="w-8 h-8 rounded-md border border-border cursor-pointer shrink-0"
        data-testid={`${testId}-picker`}
      />
      <div className="flex-1">
        <p className="text-xs text-muted-foreground">{label}</p>
        <Input
          value={value || ""}
          onChange={(e) => onChange(e.target.value)}
          className="h-7 text-xs mt-0.5"
          data-testid={`${testId}-input`}
        />
      </div>
    </div>
  );
}

function ImageUpload({
  label,
  value,
  onChange,
  accept = "image/*",
}: {
  label: string;
  value?: string;
  onChange: (v: string | undefined) => void;
  accept?: string;
}) {
  const handleFile = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      onChange(reader.result as string);
    };
    reader.readAsDataURL(file);
  }, [onChange]);

  return (
    <div className="space-y-2">
      <p className="text-xs text-muted-foreground">{label}</p>
      {value ? (
        <div className="relative group">
          <img
            src={value}
            alt={label}
            className="w-full rounded-md border border-border object-cover"
            style={{ maxHeight: 120 }}
          />
          <Button
            variant="ghost"
            size="icon"
            className="absolute top-1 right-1"
            onClick={() => onChange(undefined)}
            data-testid={`button-remove-${label.toLowerCase().replace(/\s+/g, '-')}`}
          >
            <Trash2 className="w-3.5 h-3.5 text-destructive" />
          </Button>
        </div>
      ) : (
        <label className="flex items-center gap-2 border border-dashed border-border rounded-md p-3 cursor-pointer hover-elevate transition-colors">
          <Upload className="w-4 h-4 text-muted-foreground" />
          <span className="text-xs text-muted-foreground">Enviar imagem ou GIF</span>
          <input
            type="file"
            accept={accept}
            onChange={handleFile}
            className="hidden"
            data-testid={`input-upload-${label.toLowerCase().replace(/\s+/g, '-')}`}
          />
        </label>
      )}
    </div>
  );
}

function NumberInput({ label, value, onChange, min, max, step = 1 }: {
  label: string;
  value: number;
  onChange: (v: number) => void;
  min?: number;
  max?: number;
  step?: number;
}) {
  const testId = `slider-${label.toLowerCase().replace(/\s+/g, '-')}`;
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between">
        <p className="text-xs text-muted-foreground">{label}</p>
        <span className="text-xs font-mono text-muted-foreground" data-testid={`${testId}-value`}>{value}px</span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full accent-primary h-1.5"
        data-testid={testId}
      />
    </div>
  );
}

function LivePreview({ form, design }: { form: LeadForm; design: FormDesign }) {
  const d = design;
  const fields = (form.fields as string[]) || ["name", "email"];
  const FIELD_LABELS: Record<string, string> = {
    name: "Nome Completo",
    email: "E-mail",
    phone: "Celular / WhatsApp",
    company: "Empresa",
    howFound: "Como nos conheceu?",
  };

  return (
    <div
      className="w-full min-h-full"
      style={{
        backgroundColor: d.page?.backgroundColor || "#0a0f1e",
        backgroundImage: d.page?.backgroundImage ? `url(${d.page.backgroundImage})` : undefined,
        backgroundSize: "cover",
        backgroundPosition: "center",
        fontFamily: d.page?.fontFamily || "Inter, sans-serif",
      }}
    >
      {d.header?.show !== false && d.header?.bannerImage && (
        <div
          style={{
            backgroundColor: d.header?.backgroundColor || "transparent",
          }}
        >
          <img
            src={d.header.bannerImage}
            alt="Banner"
            className="w-full object-cover"
            style={{ height: d.header?.bannerHeight || 200 }}
          />
        </div>
      )}

      <div className="px-4 py-8" style={{ maxWidth: 520, margin: "0 auto" }}>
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

        <div
          className="mb-6"
          style={{ textAlign: (d.title?.textAlign as any) || "center" }}
        >
          <h1
            style={{
              color: d.title?.color || "#ffffff",
              fontSize: d.title?.fontSize || 36,
              fontWeight: d.title?.fontWeight || "bold",
              lineHeight: 1.2,
              margin: 0,
            }}
          >
            {d.title?.text || form.eventTitle || form.name}
          </h1>
          {(form.eventDate || d.subtitle?.text) && (
            <p
              style={{
                color: d.subtitle?.color || "rgba(255,255,255,0.6)",
                fontSize: d.subtitle?.fontSize || 14,
                marginTop: 8,
              }}
            >
              {d.subtitle?.text || form.eventDate || ""}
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
          <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            {fields.map((fieldKey) => {
              const previewInputStyle = {
                backgroundColor: d.formCard?.inputBg || "#0f1420",
                border: `1px solid ${d.formCard?.inputBorder || "rgba(255,255,255,0.15)"}`,
                borderRadius: d.formCard?.inputRadius || 8,
                color: d.formCard?.inputTextColor || "#ffffff",
                padding: "10px 12px",
                fontSize: 14,
                width: "100%",
                outline: "none",
                opacity: 0.8,
              };

              return (
                <div key={fieldKey} style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                  <label
                    style={{
                      color: d.formCard?.labelColor || "#e2e8f0",
                      fontSize: 14,
                      fontWeight: 500,
                    }}
                  >
                    {FIELD_LABELS[fieldKey] || fieldKey}
                    {fieldKey === "email" && (
                      <span style={{ color: "#ef4444", marginLeft: 4 }}>*</span>
                    )}
                  </label>
                  {fieldKey === "howFound" ? (
                    <select
                      disabled
                      style={{ ...previewInputStyle, appearance: "auto" as any }}
                    >
                      <option>Selecione uma opção...</option>
                      <option>Google</option>
                      <option>Facebook</option>
                      <option>Instagram</option>
                      <option>LinkedIn</option>
                      <option>Indicação de amigo/colega</option>
                      <option>Outros</option>
                    </select>
                  ) : (
                    <input
                      type="text"
                      disabled
                      placeholder={fieldKey === "email" ? "seu@email.com" : "..."}
                      style={previewInputStyle}
                    />
                  )}
                </div>
              );
            })}

            <button
              disabled
              style={{
                backgroundColor: d.button?.bgColor || "#cc2020",
                color: d.button?.textColor || "#ffffff",
                borderRadius: d.button?.borderRadius || 8,
                fontSize: d.button?.fontSize || 16,
                fontWeight: 600,
                padding: "12px 24px",
                border: "none",
                cursor: "default",
                width: "100%",
                marginTop: 8,
              }}
            >
              {d.button?.text || "Confirmar Inscrição"}
            </button>
          </div>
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
  );
}

export default function FormEditor({ params }: { params: { id: string } }) {
  const formId = parseInt(params.id);
  const { toast } = useToast();
  const [, setLocation] = useLocation();
  const [design, setDesign] = useState<FormDesign>(DEFAULT_DESIGN);
  const [hasChanges, setHasChanges] = useState(false);

  const { data: form, isLoading } = useQuery<LeadForm>({
    queryKey: ["/api/lead-forms", formId],
    queryFn: async () => {
      const res = await fetch(`/api/lead-forms/${formId}`);
      if (!res.ok) throw new Error("Not found");
      return res.json();
    },
  });

  useEffect(() => {
    if (form) {
      setDesign(mergeDesign(form.design as FormDesign | null));
    }
  }, [form]);

  const saveMutation = useMutation({
    mutationFn: async (designData: FormDesign) => {
      const res = await apiRequest("PUT", `/api/lead-forms/${formId}`, { design: designData });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/lead-forms"] });
      queryClient.invalidateQueries({ queryKey: ["/api/lead-forms", formId] });
      toast({ title: "Design salvo com sucesso!" });
      setHasChanges(false);
    },
    onError: () => {
      toast({ title: "Erro ao salvar design", variant: "destructive" });
    },
  });

  const updateDesign = useCallback((path: string, value: any) => {
    setDesign((prev) => {
      const next = JSON.parse(JSON.stringify(prev));
      const parts = path.split(".");
      let obj = next;
      for (let i = 0; i < parts.length - 1; i++) {
        if (!obj[parts[i]]) obj[parts[i]] = {};
        obj = obj[parts[i]];
      }
      obj[parts[parts.length - 1]] = value;
      return next;
    });
    setHasChanges(true);
  }, []);

  if (isLoading) {
    return (
      <div className="h-full flex items-center justify-center p-8">
        <Skeleton className="h-[600px] w-full" />
      </div>
    );
  }

  if (!form) {
    return (
      <div className="h-full flex items-center justify-center p-8">
        <p className="text-muted-foreground">Formulário não encontrado</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full overflow-hidden">
      <div className="flex items-center justify-between gap-4 p-3 border-b border-border bg-background shrink-0">
        <div className="flex items-center gap-3">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setLocation("/lead-forms")}
            data-testid="button-back-editor"
          >
            <ArrowLeft className="w-4 h-4" />
          </Button>
          <div>
            <h1 className="text-sm font-semibold" data-testid="text-editor-title">
              Editor Visual — {form.name}
            </h1>
            <p className="text-xs text-muted-foreground">
              Personalize a aparência do formulário público
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => window.open(`/f/${form.slug}`, "_blank")}
            data-testid="button-preview-form"
          >
            <Eye className="w-4 h-4 mr-1.5" />
            Visualizar
          </Button>
          <Button
            size="sm"
            disabled={!hasChanges || saveMutation.isPending}
            onClick={() => saveMutation.mutate(design)}
            data-testid="button-save-design"
          >
            <Save className="w-4 h-4 mr-1.5" />
            {saveMutation.isPending ? "Salvando..." : "Salvar"}
          </Button>
        </div>
      </div>

      <div className="flex flex-1 overflow-hidden">
        <ScrollArea className="w-80 shrink-0 border-r border-border">
          <div className="p-3">
            <Accordion type="multiple" defaultValue={["page", "header", "title", "form", "button"]} className="space-y-1">
              <AccordionItem value="page" className="border-b-0">
                <AccordionTrigger className="py-2 text-sm hover:no-underline" data-testid="accordion-page">
                  <span className="flex items-center gap-2">
                    <LayoutTemplate className="w-4 h-4" />
                    Página
                  </span>
                </AccordionTrigger>
                <AccordionContent className="space-y-3 pb-3">
                  <ColorInput
                    label="Cor de Fundo"
                    value={design.page?.backgroundColor || "#0a0f1e"}
                    onChange={(v) => updateDesign("page.backgroundColor", v)}
                  />
                  <ImageUpload
                    label="Imagem de Fundo"
                    value={design.page?.backgroundImage}
                    onChange={(v) => updateDesign("page.backgroundImage", v)}
                    accept="image/*,image/gif"
                  />
                  <div className="space-y-1">
                    <p className="text-xs text-muted-foreground">Fonte</p>
                    <select
                      value={design.page?.fontFamily || "Inter, sans-serif"}
                      onChange={(e) => updateDesign("page.fontFamily", e.target.value)}
                      className="w-full h-8 text-xs rounded-md border border-border bg-background px-2"
                      data-testid="select-font-family"
                    >
                      <option value="Inter, sans-serif">Inter</option>
                      <option value="Arial, sans-serif">Arial</option>
                      <option value="Georgia, serif">Georgia</option>
                      <option value="'Courier New', monospace">Courier New</option>
                      <option value="'Trebuchet MS', sans-serif">Trebuchet MS</option>
                      <option value="Verdana, sans-serif">Verdana</option>
                    </select>
                  </div>
                </AccordionContent>
              </AccordionItem>

              <AccordionItem value="header" className="border-b-0">
                <AccordionTrigger className="py-2 text-sm hover:no-underline" data-testid="accordion-header">
                  <span className="flex items-center gap-2">
                    <Image className="w-4 h-4" />
                    Cabeçalho
                  </span>
                </AccordionTrigger>
                <AccordionContent className="space-y-3 pb-3">
                  <ImageUpload
                    label="Logo"
                    value={design.header?.logoImage}
                    onChange={(v) => updateDesign("header.logoImage", v)}
                  />
                  <ImageUpload
                    label="Banner (imagem ou GIF)"
                    value={design.header?.bannerImage}
                    onChange={(v) => updateDesign("header.bannerImage", v)}
                    accept="image/*,image/gif"
                  />
                  {design.header?.bannerImage && (
                    <NumberInput
                      label="Altura do Banner"
                      value={design.header?.bannerHeight || 200}
                      onChange={(v) => updateDesign("header.bannerHeight", v)}
                      min={80}
                      max={500}
                    />
                  )}
                  <ColorInput
                    label="Cor de Fundo do Cabeçalho"
                    value={design.header?.backgroundColor || "transparent"}
                    onChange={(v) => updateDesign("header.backgroundColor", v)}
                  />
                  <div className="space-y-1">
                    <p className="text-xs text-muted-foreground">Alinhamento</p>
                    <div className="flex gap-1">
                      {["left", "center", "right"].map((align) => (
                        <Button
                          key={align}
                          variant={design.header?.align === align ? "default" : "outline"}
                          size="sm"
                          onClick={() => updateDesign("header.align", align)}
                          className="flex-1 text-xs toggle-elevate"
                          data-testid={`button-align-${align}`}
                        >
                          {align === "left" ? "Esq." : align === "center" ? "Centro" : "Dir."}
                        </Button>
                      ))}
                    </div>
                  </div>
                </AccordionContent>
              </AccordionItem>

              <AccordionItem value="title" className="border-b-0">
                <AccordionTrigger className="py-2 text-sm hover:no-underline" data-testid="accordion-title">
                  <span className="flex items-center gap-2">
                    <Type className="w-4 h-4" />
                    Título e Subtítulo
                  </span>
                </AccordionTrigger>
                <AccordionContent className="space-y-3 pb-3">
                  <div className="space-y-1">
                    <p className="text-xs text-muted-foreground">Texto do Título (vazio = usa o título do evento)</p>
                    <Input
                      value={design.title?.text || ""}
                      onChange={(e) => updateDesign("title.text", e.target.value)}
                      placeholder={form.eventTitle || form.name}
                      className="h-8 text-xs"
                      data-testid="input-title-text"
                    />
                  </div>
                  <ColorInput
                    label="Cor do Título"
                    value={design.title?.color || "#ffffff"}
                    onChange={(v) => updateDesign("title.color", v)}
                  />
                  <NumberInput
                    label="Tamanho do Título"
                    value={design.title?.fontSize || 36}
                    onChange={(v) => updateDesign("title.fontSize", v)}
                    min={16}
                    max={72}
                  />
                  <div className="space-y-1">
                    <p className="text-xs text-muted-foreground">Peso da Fonte</p>
                    <select
                      value={design.title?.fontWeight || "bold"}
                      onChange={(e) => updateDesign("title.fontWeight", e.target.value)}
                      className="w-full h-8 text-xs rounded-md border border-border bg-background px-2"
                      data-testid="select-title-weight"
                    >
                      <option value="normal">Normal</option>
                      <option value="500">Médio</option>
                      <option value="600">Semibold</option>
                      <option value="bold">Bold</option>
                      <option value="800">Extra Bold</option>
                    </select>
                  </div>
                  <Separator className="my-1" />
                  <div className="space-y-1">
                    <p className="text-xs text-muted-foreground">Texto do Subtítulo (vazio = usa a data do evento)</p>
                    <Input
                      value={design.subtitle?.text || ""}
                      onChange={(e) => updateDesign("subtitle.text", e.target.value)}
                      placeholder={form.eventDate || ""}
                      className="h-8 text-xs"
                      data-testid="input-subtitle-text"
                    />
                  </div>
                  <ColorInput
                    label="Cor do Subtítulo"
                    value={design.subtitle?.color || "rgba(255,255,255,0.6)"}
                    onChange={(v) => updateDesign("subtitle.color", v)}
                  />
                  <NumberInput
                    label="Tamanho do Subtítulo"
                    value={design.subtitle?.fontSize || 14}
                    onChange={(v) => updateDesign("subtitle.fontSize", v)}
                    min={10}
                    max={32}
                  />
                </AccordionContent>
              </AccordionItem>

              <AccordionItem value="form" className="border-b-0">
                <AccordionTrigger className="py-2 text-sm hover:no-underline" data-testid="accordion-form">
                  <span className="flex items-center gap-2">
                    <Square className="w-4 h-4" />
                    Formulário
                  </span>
                </AccordionTrigger>
                <AccordionContent className="space-y-3 pb-3">
                  <ColorInput
                    label="Cor de Fundo do Card"
                    value={design.formCard?.backgroundColor || "#1a1f2e"}
                    onChange={(v) => updateDesign("formCard.backgroundColor", v)}
                  />
                  <ColorInput
                    label="Cor da Borda"
                    value={design.formCard?.borderColor || "rgba(255,255,255,0.1)"}
                    onChange={(v) => updateDesign("formCard.borderColor", v)}
                  />
                  <NumberInput
                    label="Arredondamento do Card"
                    value={design.formCard?.borderRadius || 12}
                    onChange={(v) => updateDesign("formCard.borderRadius", v)}
                    min={0}
                    max={32}
                  />
                  <NumberInput
                    label="Espaçamento Interno"
                    value={design.formCard?.padding || 32}
                    onChange={(v) => updateDesign("formCard.padding", v)}
                    min={8}
                    max={64}
                  />
                  <Separator className="my-1" />
                  <ColorInput
                    label="Cor dos Rótulos"
                    value={design.formCard?.labelColor || "#e2e8f0"}
                    onChange={(v) => updateDesign("formCard.labelColor", v)}
                  />
                  <ColorInput
                    label="Fundo dos Inputs"
                    value={design.formCard?.inputBg || "#0f1420"}
                    onChange={(v) => updateDesign("formCard.inputBg", v)}
                  />
                  <ColorInput
                    label="Borda dos Inputs"
                    value={design.formCard?.inputBorder || "rgba(255,255,255,0.15)"}
                    onChange={(v) => updateDesign("formCard.inputBorder", v)}
                  />
                  <ColorInput
                    label="Cor do Texto dos Inputs"
                    value={design.formCard?.inputTextColor || "#ffffff"}
                    onChange={(v) => updateDesign("formCard.inputTextColor", v)}
                  />
                  <NumberInput
                    label="Arredondamento dos Inputs"
                    value={design.formCard?.inputRadius || 8}
                    onChange={(v) => updateDesign("formCard.inputRadius", v)}
                    min={0}
                    max={24}
                  />
                </AccordionContent>
              </AccordionItem>

              <AccordionItem value="button" className="border-b-0">
                <AccordionTrigger className="py-2 text-sm hover:no-underline" data-testid="accordion-button">
                  <span className="flex items-center gap-2">
                    <MousePointerClick className="w-4 h-4" />
                    Botão
                  </span>
                </AccordionTrigger>
                <AccordionContent className="space-y-3 pb-3">
                  <div className="space-y-1">
                    <p className="text-xs text-muted-foreground">Texto do Botão</p>
                    <Input
                      value={design.button?.text || ""}
                      onChange={(e) => updateDesign("button.text", e.target.value)}
                      placeholder="Confirmar Inscrição"
                      className="h-8 text-xs"
                      data-testid="input-button-text"
                    />
                  </div>
                  <ColorInput
                    label="Cor de Fundo"
                    value={design.button?.bgColor || "#cc2020"}
                    onChange={(v) => updateDesign("button.bgColor", v)}
                  />
                  <ColorInput
                    label="Cor do Texto"
                    value={design.button?.textColor || "#ffffff"}
                    onChange={(v) => updateDesign("button.textColor", v)}
                  />
                  <NumberInput
                    label="Arredondamento"
                    value={design.button?.borderRadius || 8}
                    onChange={(v) => updateDesign("button.borderRadius", v)}
                    min={0}
                    max={32}
                  />
                  <NumberInput
                    label="Tamanho da Fonte"
                    value={design.button?.fontSize || 16}
                    onChange={(v) => updateDesign("button.fontSize", v)}
                    min={12}
                    max={24}
                  />
                </AccordionContent>
              </AccordionItem>

              <AccordionItem value="footer" className="border-b-0">
                <AccordionTrigger className="py-2 text-sm hover:no-underline" data-testid="accordion-footer">
                  <span className="flex items-center gap-2">
                    <Palette className="w-4 h-4" />
                    Rodapé
                  </span>
                </AccordionTrigger>
                <AccordionContent className="space-y-3 pb-3">
                  <div className="space-y-1">
                    <p className="text-xs text-muted-foreground">Texto do Rodapé</p>
                    <Input
                      value={design.footer?.text || ""}
                      onChange={(e) => updateDesign("footer.text", e.target.value)}
                      placeholder="Powered by Mail Marketing"
                      className="h-8 text-xs"
                      data-testid="input-footer-text"
                    />
                  </div>
                  <ColorInput
                    label="Cor do Texto"
                    value={design.footer?.color || "rgba(255,255,255,0.3)"}
                    onChange={(v) => updateDesign("footer.color", v)}
                  />
                </AccordionContent>
              </AccordionItem>
            </Accordion>
          </div>
        </ScrollArea>

        <div className="flex-1 overflow-auto bg-muted/30">
          <div className="p-4">
            <div
              className="mx-auto border border-border rounded-lg overflow-hidden shadow-lg"
              style={{ maxWidth: 600, minHeight: 500 }}
            >
              <LivePreview form={form} design={design} />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
