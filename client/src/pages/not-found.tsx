import { Card, CardContent } from "@/components/ui/card";
import { AlertCircle } from "lucide-react";

export default function NotFound() {
  return (
    <div className="min-h-[60vh] w-full flex items-center justify-center">
      <Card className="w-full max-w-md border-border/40 bg-card/50">
        <CardContent className="pt-6">
          <div className="flex mb-4 gap-2">
            <AlertCircle className="h-8 w-8 text-red-500" />
            <h1 className="text-2xl font-bold">404 - Página não encontrada</h1>
          </div>
          <p className="mt-4 text-sm text-muted-foreground">
            A página que você procura não existe ou foi movida.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
