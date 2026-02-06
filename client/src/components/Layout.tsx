import { Link, useLocation } from "wouter";
import { cn } from "@/lib/utils";
import { 
  LayoutDashboard, 
  Users, 
  Mail, 
  Megaphone, 
  Settings,
  Menu,
  X
} from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";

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
          : "text-muted-foreground hover:bg-white/5 hover:text-white"
      )}
      onClick={onClick}
    >
      <Icon className={cn("w-5 h-5", active ? "text-primary-foreground" : "text-muted-foreground group-hover:text-white")} />
      <span>{children}</span>
    </Link>
  );
}

export function Layout({ children }: { children: React.ReactNode }) {
  const [location] = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems = [
    { href: "/", icon: LayoutDashboard, label: "Dashboard" },
    { href: "/leads", icon: Users, label: "Contacts & Leads" },
    { href: "/templates", icon: Mail, label: "Email Templates" },
    { href: "/campaigns", icon: Megaphone, label: "Campaigns" },
    { href: "/config", icon: Settings, label: "Settings" },
  ];

  const Sidebar = () => (
    <div className="flex flex-col h-full bg-card border-r border-border/40">
      <div className="p-6">
        <h1 className="text-2xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-blue-400 to-purple-400 font-display">
          Base44
        </h1>
        <p className="text-xs text-muted-foreground mt-1 font-medium">Marketing Automation</p>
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

      <div className="p-4 border-t border-border/40">
        <div className="bg-gradient-to-br from-primary/20 to-purple-500/20 p-4 rounded-xl border border-primary/10">
          <p className="text-sm font-medium text-white">Need Help?</p>
          <p className="text-xs text-muted-foreground mt-1">Check our documentation for guides.</p>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#0a0f1e] text-foreground flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 fixed inset-y-0 z-50">
        <Sidebar />
      </aside>

      {/* Mobile Header */}
      <div className="lg:hidden fixed top-0 left-0 right-0 z-50 bg-[#0a0f1e]/80 backdrop-blur-md border-b border-border/40 p-4 flex items-center justify-between">
        <h1 className="text-xl font-bold font-display">Base44</h1>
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
