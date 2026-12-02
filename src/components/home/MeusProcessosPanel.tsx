import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ChevronDown, PanelRightClose, Workflow, RotateCw } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { buscarProcessosColaborador } from "@/lib/colaboradorProcessos";
import { tipoInfo } from "@/lib/processosTipos";

export function MeusProcessosPanel() {
  const { user } = useAuth();
  const [expanded, setExpanded] = useState(() => window.matchMedia("(min-width: 1280px)").matches);
  const { data: processos = [], isLoading, isError, refetch } = useQuery({
    queryKey: ["responsabilidades-subprocessos", user?.id],
    enabled: !!user?.id,
    queryFn: () => buscarProcessosColaborador(user?.id ?? ""),
    refetchOnMount: "always",
  });

  if (!user) return null;

  return (
    <aside aria-label="Meus processos" className={`fixed right-4 top-24 z-30 rounded-lg border border-border bg-card/80 text-card-foreground shadow-xl backdrop-blur-xl xl:right-6 ${expanded ? "w-80 max-w-[calc(100vw-2rem)]" : "w-auto"}`}>
      <div className="flex items-center gap-2 p-3">
        <Workflow className="h-4 w-4 shrink-0 text-primary" />
        <h2 className="min-w-0 flex-1 text-sm font-semibold">Meus processos</h2>
        <span className="text-xs tabular-nums text-muted-foreground">{processos.length || ""}</span>
        <Button variant="ghost" size="icon" onClick={() => setExpanded(!expanded)}
          aria-label={expanded ? "Recolher processos" : "Expandir processos"}
          title={expanded ? "Recolher processos" : "Expandir processos"}
          aria-expanded={expanded} aria-controls="meus-processos-conteudo">
          {expanded ? <PanelRightClose /> : <ChevronDown />}
        </Button>
      </div>
      {expanded && (
        <div id="meus-processos-conteudo" className="max-h-[calc(100dvh-12rem)] overflow-y-auto border-t border-border px-4 py-3">
          {isLoading ? <p className="py-4 text-sm text-muted-foreground">Carregando processos...</p>
            : isError ? <div className="space-y-2 py-3"><p className="text-sm text-muted-foreground">Não foi possível carregar seus processos.</p><Button variant="outline" size="sm" onClick={() => refetch()}><RotateCw />Tentar novamente</Button></div>
            : processos.length === 0 ? <p className="py-4 text-sm text-muted-foreground">Nenhum processo vinculado a você.</p>
            : <div className="divide-y divide-border">
              {processos.map((processo) => (
                <details key={processo.id} open className="group py-3 first:pt-0 last:pb-0">
                  <summary className="flex cursor-pointer list-none items-start gap-2 rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                    <ChevronDown className="mt-0.5 h-4 w-4 shrink-0 text-primary transition-transform group-[[open]]:rotate-0 -rotate-90 motion-reduce:transition-none" />
                    <div className="min-w-0 flex-1"><h3 className="break-words text-sm font-medium">{processo.nome}</h3><span className="text-[10px] text-muted-foreground">{tipoInfo(processo.tipo).label}</span></div>
                  </summary>
                  <div className="mt-3 space-y-4 pl-6">
                    {processo.subs.map((sub) => (
                      <div key={sub.id}>
                        <p className="break-words text-xs font-semibold">{sub.titulo}</p>
                        {sub.etapas.length > 0 && <ol className="mt-2 space-y-1.5">
                          {sub.etapas.map((etapa, index) => <li key={etapa.id} className="flex gap-2 text-xs text-muted-foreground"><span className="w-4 shrink-0 tabular-nums">{index + 1}.</span><span className="min-w-0 break-words">{etapa.titulo}</span></li>)}
                        </ol>}
                      </div>
                    ))}
                  </div>
                </details>
              ))}
            </div>}
        </div>
      )}
    </aside>
  );
}