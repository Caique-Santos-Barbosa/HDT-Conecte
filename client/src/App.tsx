import { Switch, Route } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Layout } from "@/components/Layout";
import { useAuth } from "@/hooks/use-auth";
import { Loader2 } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import hdtLogo from "@assets/image-removebg-preview_1770391880119.png";
import NotFound from "@/pages/not-found";

import Dashboard from "@/pages/Dashboard";
import Leads from "@/pages/Leads";
import Templates from "@/pages/Templates";
import Campaigns from "@/pages/Campaigns";
import CampaignDetail from "@/pages/CampaignDetail";
import Config from "@/pages/Config";
import LeadForms from "@/pages/LeadForms";
import FormEditor from "@/pages/FormEditor";
import TemplateEditor from "@/pages/TemplateEditor";
import PublicForm from "@/pages/PublicForm";

function LandingPage() {
  return (
    <div
      data-testid="landing-page"
      className="min-h-screen flex items-center justify-center"
      style={{
        background: "linear-gradient(135deg, #0a0f1e 0%, #111827 50%, #0a0f1e 100%)",
      }}
    >
      <Card
        data-testid="login-card"
        className="w-full max-w-md mx-4 p-8 border-0"
        style={{
          background: "rgba(17, 24, 39, 0.8)",
          backdropFilter: "blur(12px)",
          border: "1px solid rgba(255, 255, 255, 0.08)",
        }}
      >
        <div className="flex flex-col items-center gap-6 text-center">
          <img
            src={hdtLogo}
            alt="HDT Logo"
            data-testid="img-hdt-logo"
            className="h-20 w-auto object-contain"
          />
          <div className="flex flex-col gap-2">
            <h1
              data-testid="text-title"
              className="text-3xl font-bold tracking-tight"
              style={{ color: "#ffffff" }}
            >
              HDT Conecte
            </h1>
            <p
              data-testid="text-subtitle"
              className="text-sm"
              style={{ color: "rgba(255, 255, 255, 0.6)" }}
            >
              Plataforma de Comunicação Inteligente
            </p>
          </div>
          <Button
            data-testid="button-login"
            className="w-full mt-2"
            size="lg"
            onClick={() => {
              window.location.href = "/api/login";
            }}
          >
            Entrar
          </Button>
        </div>
      </Card>
    </div>
  );
}

function Router() {
  return (
    <Layout>
      <Switch>
        <Route path="/" component={Dashboard} />
        <Route path="/leads" component={Leads} />
        <Route path="/templates" component={Templates} />
        <Route path="/templates/:id/editor" component={TemplateEditor} />
        <Route path="/campaigns" component={Campaigns} />
        <Route path="/campaigns/:id" component={CampaignDetail} />
        <Route path="/lead-forms" component={LeadForms} />
        <Route path="/lead-forms/:id/editor" component={FormEditor} />
        <Route path="/config" component={Config} />
        <Route component={NotFound} />
      </Switch>
    </Layout>
  );
}

function AuthenticatedApp() {
  const { isLoading, isAuthenticated } = useAuth();

  if (isLoading) {
    return (
      <div
        data-testid="loading-spinner"
        className="min-h-screen flex items-center justify-center"
        style={{ background: "#0a0f1e" }}
      >
        <Loader2 className="h-8 w-8 animate-spin" style={{ color: "rgba(255, 255, 255, 0.6)" }} />
      </div>
    );
  }

  if (!isAuthenticated) {
    return <LandingPage />;
  }

  return <Router />;
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Toaster />
        <Switch>
          <Route path="/f/:slug" component={PublicForm} />
          <Route>
            <AuthenticatedApp />
          </Route>
        </Switch>
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
