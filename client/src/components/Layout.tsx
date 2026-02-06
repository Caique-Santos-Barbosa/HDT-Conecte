import { Link, useLocation } from "wouter";
import { cn } from "@/lib/utils";
import { 
  LayoutDashboard, 
  Users, 
  Mail, 
  Megaphone, 
  Settings,
  Menu,
  X,
  FileInput,
  LogOut
} from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { useAuth } from "@/hooks/use-auth";
import hdtConecteLogo from "@assets/image-removebg-preview_1770391880119.png";

interface NavItemProps {
  href: string;
  icon: React.ElementType;
  children: React.ReactNode;
  active: boolean;
  onClick?: () => void;
}

function NavItem({ href, icon: Icon, children, active, onClick }: NavItemProps) {
  return (
    <Link 
      href={href} 
      className={cn(
        "flex items-center gap-3 px-4 py-3 rounded-xl transition-all duration-200 group",
        active 
          ? "bg-primary text-primary-foreground shadow-lg shadow-primary/25 font-semibold" 
          : "text-muted-foreground hover-elevate"
      )}
      onClick={onClick}
      data-testid={`link-nav-${href.replace('/', '') || 'dashboard'}`}
    >
      <Icon className={cn("w-5 h-5", active ? "text-primary-foreground" : "text-muted-foreground")} />
      <span>{children}</span>
    </Link>
  );
}

export function Layout({ children }: { children: React.ReactNode }) {
  const [location] = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const { user, logout } = useAuth();

  const allNavItems = [
    { href: "/", icon: LayoutDashboard, label: "Painel" },
    { href: "/leads", icon: Users, label: "Leads" },
    { href: "/templates", icon: Mail, label: "Modelos de Email" },
    { href: "/campaigns", icon: Megaphone, label: "Campanhas" },
    { href: "/lead-forms", icon: FileInput, label: "Captura de Leads" },
    { href: "/config", icon: Settings, label: "Configurações" },
  ];

  const navItems = allNavItems.filter(
    (item) => item.href !== "/config" || user?.role === "admin"
  );

  const userInitials = user
    ? `${(user.firstName || "").charAt(0)}${(user.lastName || "").charAt(0)}`.toUpperCase() || "U"
    : "U";

  const userName = user
    ? `${user.firstName || ""} ${user.lastName || ""}`.trim() || "Usuário"
    : "Usuário";

  const Sidebar = () => (
    <div className="flex flex-col h-full bg-card border-r border-border/40">
      <div className="p-5">
        <img src={hdtConecteLogo} alt="HDT Conecte" className="h-10 object-contain" data-testid="img-hdt-logo" />
        <p className="text-xs text-muted-foreground mt-2 font-medium">Plataforma de Comunicação Inteligente</p>
      </div>
      
      <nav className="flex-1 px-4 space-y-2 py-4">
        {navItems.map((item) => (
          <NavItem 
            key={item.href} 
            href={item.href} 
            icon={item.icon}
            active={location === item.href}
            onClick={() => setMobileOpen(false)}
          >
            {item.label}
          </NavItem>
        ))}
      </nav>

      {user && (
        <div className="px-4 py-3 border-t border-border/40">
          <div className="flex items-center gap-3">
            <Avatar className="h-9 w-9" data-testid="img-user-avatar">
              {user.profileImageUrl && (
                <AvatarImage src={user.profileImageUrl} alt={userName} />
              )}
              <AvatarFallback className="text-xs font-medium">{userInitials}</AvatarFallback>
            </Avatar>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium truncate" data-testid="text-user-name">{userName}</p>
              <p className="text-xs text-muted-foreground capitalize">{user.role || "user"}</p>
            </div>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => logout()}
              data-testid="button-logout"
            >
              <LogOut className="w-4 h-4" />
            </Button>
          </div>
        </div>
      )}

      <div className="p-4 border-t border-border/40">
        <div className="bg-gradient-to-br from-primary/20 to-purple-500/20 p-4 rounded-xl border border-primary/10">
          <p className="text-sm font-medium text-white">Precisa de Ajuda?</p>
          <p className="text-xs text-muted-foreground mt-1">Consulte a documentação para guias.</p>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#0a0f1e] text-foreground flex">
      <aside className="hidden lg:block w-64 fixed inset-y-0 z-50">
        <Sidebar />
      </aside>

      <div className="lg:hidden fixed top-0 left-0 right-0 z-50 bg-[#0a0f1e]/80 backdrop-blur-md border-b border-border/40 p-4 flex items-center justify-between">
        <img src={hdtConecteLogo} alt="HDT Conecte" className="h-8 object-contain" />
        <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
          <SheetTrigger asChild>
            <Button variant="ghost" size="icon">
              <Menu className="w-6 h-6" />
            </Button>
          </SheetTrigger>
          <SheetContent side="left" className="p-0 border-r border-border/40 bg-card w-64">
            <Sidebar />
          </SheetContent>
        </Sheet>
      </div>

      <main className="flex-1 lg:ml-64 p-4 lg:p-8 pt-20 lg:pt-8 animate-in fade-in duration-500">
        <div className="max-w-7xl mx-auto space-y-8">
          {children}
        </div>
      </main>
    </div>
  );
}
