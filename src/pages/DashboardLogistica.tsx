import { useState, useMemo, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Package, AlertTriangle, ShieldCheck, ShieldAlert, XCircle, RefreshCw, Search, DollarSign, CheckCircle, ArrowUpCircle, ArrowDownCircle, ClipboardCheck, Edit, TrendingUp, Trash2, Printer, Layers, Factory, Tag, Gauge, MapPin } from "lucide-react";

import { printList } from "@/lib/printUtils";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { compraSugeridaAtual, compraSugeridaItem } from '@/lib/logistica/compraSugerida';
import { useCurvaABCData, ABCResult } from "@/hooks/useCurvaABCData";
import { useInventoryData, InventoryItem } from "@/hooks/useInventoryData";
import { getValidadeInfo } from "@/lib/validade";
import { CalendarClock } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { MainLayout } from "@/components/MainLayout";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { toast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { EditMaterialDialog } from "@/components/EditMaterialDialog";
import { ProductionStockCard, ProductionActionsDialog, MPInfo, PFInfo, StockRow } from "@/components/producao/ProductionStockCard";
import { useModuleAccess } from "@/hooks/useModuleAccess";
import { rendimento } from "@/pages/producao/producaoCalc";


const moneyBRL = (n: number) => n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

const DashboardLogistica = () => {
  const navigate = useNavigate();
  const { data: inventoryData, summary, loading, error, refetch } = useInventoryData();
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string | null>(null);
  const [groupFilter, setGroupFilter] = useState<string | null>(null);
  const [editItem, setEditItem] = useState<InventoryItem | null>(null);
  const [editOpen, setEditOpen] = useState(false);
  const [deleteItem, setDeleteItem] = useState<InventoryItem | null>(null);
  const [deleting, setDeleting] = useState(false);
  const { hasPermission, user } = useAuth();
  const isAdmin = hasPermission(['superadm', 'admin', 'logistica', 'usuario almox']);
  const { canAccessModule } = useModuleAccess();
  const canProduce = canAccessModule('producao');
  const canSell = canAccessModule('vendas');
  // Cartões completos de matéria-prima / produto final só aparecem para quem tem Produção e Vendas.
  const useProductionCards = canProduce && canSell;
  const [tipoFilter, setTipoFilter] = useState<'todos' | 'materia_prima' | 'produto_final' | 'comum'>('todos');
  const [actionItem, setActionItem] = useState<InventoryItem | null>(null);
  const [mpInfo, setMpInfo] = useState<Record<string, MPInfo>>({});
  const [pfInfo, setPfInfo] = useState<Record<string, PFInfo>>({});

  // Dados de produção para os cartões de matéria-prima e produto final
  useEffect(() => {
    const companyId = user?.companyId;
    if (!companyId || !useProductionCards || !inventoryData.some(i => i.tipo !== 'comum')) { setMpInfo({}); setPfInfo({}); return; }
    let cancel = false;
    (async () => {
      const [e, o] = await Promise.all([
        supabase.from('raw_material_entries').select('material_id, quantidade, quantidade_restante, custo_total, created_at, procedencia, temperatura, validade, numero_controle').eq('company_id', companyId).order('created_at', { ascending: false }),
        supabase.from('production_orders').select('produto_material_id, quantidade_consumida, quantidade_produzida, lote_produto, created_at, validade').eq('company_id', companyId).order('created_at', { ascending: false }),
      ]);
      if (cancel || e.error || o.error) return;
      const mp: Record<string, MPInfo> = {};
      const custoAcc: Record<string, { c: number; q: number }> = {};
      (e.data || []).forEach((r) => {
        const id = r.material_id;
        const cur = mp[id] ?? { lotesComSaldo: 0, saldoLotes: 0, ultimoControle: r.numero_controle, ultimaEntrada: r.created_at, procedencia: r.procedencia, temperatura: r.temperatura != null ? Number(r.temperatura) : null, custoMedio: 0, validadeProxima: null };
        const rest = Number(r.quantidade_restante) || 0;
        if (rest > 0) {
          cur.lotesComSaldo += 1; cur.saldoLotes += rest;
          if (r.validade && (!cur.validadeProxima || r.validade < cur.validadeProxima)) cur.validadeProxima = r.validade;
        }
        const acc = custoAcc[id] ?? { c: 0, q: 0 };
        acc.c += Number(r.custo_total) || 0; acc.q += Number(r.quantidade) || 0; custoAcc[id] = acc;
        mp[id] = cur;
      });
      Object.keys(mp).forEach((id) => { const a = custoAcc[id]; mp[id].custoMedio = a.q > 0 ? a.c / a.q : 0; });
      const pf: Record<string, PFInfo> = {};
      const rendAcc: Record<string, { c: number; p: number }> = {};
      (o.data || []).forEach((r) => {
        const id = r.produto_material_id;
        const cur = pf[id] ?? { producoes: 0, ultimoLote: r.lote_produto, ultimaProducao: r.created_at, rendimento: null, validadeProxima: null };
        cur.producoes += 1;
        if (r.validade && (!cur.validadeProxima || r.validade < cur.validadeProxima)) cur.validadeProxima = r.validade;
        const acc = rendAcc[id] ?? { c: 0, p: 0 };
        acc.c += Number(r.quantidade_consumida) || 0; acc.p += Number(r.quantidade_produzida) || 0; rendAcc[id] = acc;
        pf[id] = cur;
      });
      Object.keys(pf).forEach((id) => { const a = rendAcc[id]; pf[id].rendimento = a.c > 0 ? rendimento(a.c, a.p).rendimento : null; });
      setMpInfo(mp); setPfInfo(pf);
    })();
    return () => { cancel = true; };
  }, [inventoryData, user?.companyId, useProductionCards]);

  const tipoCounts = useMemo(() => ({
    materia_prima: inventoryData.filter(i => i.tipo === 'materia_prima').length,
    produto_final: inventoryData.filter(i => i.tipo === 'produto_final').length,
    comum: inventoryData.filter(i => i.tipo === 'comum').length,
  }), [inventoryData]);

  const handleDelete = async () => {
    if (!deleteItem) return;
    setDeleting(true);
    try {
      const { error } = await supabase.from('materials').delete().eq('id', deleteItem.id);
      if (error) throw error;
      toast({ title: 'Material excluído', description: deleteItem.material });
      setDeleteItem(null);
      refetch();
    } catch (e: any) {
      toast({ title: 'Erro ao excluir', description: e?.message || 'Tente novamente', variant: 'destructive' });
    } finally {
      setDeleting(false);
    }
  };

  // Conciliation summary
  const [concSummary, setConcSummary] = useState({ ok: 0, sobra: 0, falta: 0, semDado: 0, valorDiv: 0 });
  
  // Curva ABC from database
  const { results: abcResults } = useCurvaABCData();
  
  const abcMap = useMemo(() => {
    const map = new Map<string, ABCResult>();
    abcResults.forEach(r => map.set(r.material.toUpperCase().trim(), r));
    return map;
  }, [abcResults]);
  
  const abcSummary = useMemo(() => ({
    qtdA: abcResults.filter(r => r.classe === 'A').length,
    qtdB: abcResults.filter(r => r.classe === 'B').length,
    qtdC: abcResults.filter(r => r.classe === 'C').length,
    totalCompra: inventoryData.reduce(
      (s, i) => s + compraSugeridaAtual(abcMap.get(i.material.toUpperCase().trim()), i.quantidade), 0),
  }), [abcResults, abcMap, inventoryData]);

  useEffect(() => {
    const fetchConciliation = async () => {
      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) return;
        const { data: roleData } = await supabase
          .from('user_roles')
          .select('company_id')
          .eq('user_id', user.id)
          .not('company_id', 'is', null)
          .limit(1)
          .single();
        if (!roleData?.company_id) return;

        const { data: mats } = await supabase
          .from('materials')
          .select('id, quantidade, preco')
          .eq('company_id', roleData.company_id);

        const { data: saldos } = await supabase
          .from('saldo_sistema_importado')
          .select('material_id, saldo_sistema, created_at')
          .eq('company_id', roleData.company_id)
          .order('created_at', { ascending: false });

        if (!mats) return;

        const latestSaldo = new Map<string, number>();
        (saldos || []).forEach(s => {
          if (!latestSaldo.has(s.material_id)) {
            latestSaldo.set(s.material_id, Number(s.saldo_sistema));
          }
        });

        let ok = 0, sobra = 0, falta = 0, semDado = 0, valorDiv = 0;
        mats.forEach(m => {
          const saldoInvex = Number(m.quantidade);
          if (!latestSaldo.has(m.id)) { semDado++; return; }
          const saldoSis = latestSaldo.get(m.id)!;
          const div = saldoInvex - saldoSis;
          if (div === 0) ok++;
          else if (div > 0) { sobra++; valorDiv += Math.abs(div) * Number(m.preco); }
          else { falta++; valorDiv += Math.abs(div) * Number(m.preco); }
        });
        setConcSummary({ ok, sobra, falta, semDado, valorDiv });

      } catch { /* silent */ }
    };
    fetchConciliation();
  }, [inventoryData]);

  const filteredData = useMemo(() => {
    let filtered = inventoryData;
    if (searchQuery) {
      filtered = filtered.filter(item =>
        item.material.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.codigo.toString().includes(searchQuery)
      );
    }
    if (statusFilter) {
      filtered = filtered.filter(item => {
        if (statusFilter === "OK") return item.status.includes("OK");
        if (statusFilter === "Alerta") return item.status.includes("Abaixo");
        if (statusFilter === "Crítico") return item.status.includes("Zerado");
        return true;
      });
    }
    if (groupFilter) {
      filtered = filtered.filter(item => (item.groupName || 'Sem grupo') === groupFilter);
    }
    if (tipoFilter !== 'todos') {
      filtered = filtered.filter(item => item.tipo === tipoFilter);
    }
    return filtered;
  }, [inventoryData, searchQuery, statusFilter, groupFilter, tipoFilter]);

  // Lista de grupos disponíveis (para o filtro)
  const groupList = useMemo(() => {
    const map = new Map<string, number>();
    inventoryData.forEach(i => {
      const nome = i.groupName || 'Sem grupo';
      map.set(nome, (map.get(nome) || 0) + 1);
    });
    return [...map.entries()].sort((a, b) => b[1] - a[1]);
  }, [inventoryData]);

  const validadeStats = (() => {
    let vencido = 0, critico = 0, atencao = 0;
    inventoryData.forEach(i => {
      const st = getValidadeInfo(i.validade).status;
      if (st === 'vencido') vencido++;
      else if (st === 'critico') critico++;
      else if (st === 'atencao') atencao++;
    });
    return { vencido, critico, atencao };
  })();

  const alertCount = summary.total_abaixo;
  const criticalCount = summary.total_zerado;
  const isHealthy = alertCount === 0 && criticalCount === 0;

  const csvCell = (v: unknown) => {
    let t = String(v ?? '');
    if (/^[=+\-@\t\r]/.test(t)) t = "'" + t;
    return /[;"\n]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t;
  };

  const handleExportReport = () => {
    try {
      const csvContent = [
        ['Código', 'Material', 'Quantidade', 'Valor Unitário', 'Valor Total', 'Status'],
        ...inventoryData.map(item => [
          item.codigo, item.material, item.quantidade,
          item.preco.toFixed(2), item.valorTotal.toFixed(2), item.status
        ])
      ].map(row => row.map(csvCell).join(';')).join('\n');

      const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' });
      const link = document.createElement('a');
      const url = URL.createObjectURL(blob);
      const now = new Date();
      link.setAttribute('href', url);
      link.setAttribute('download', `Relatorio_Invex_${now.toLocaleDateString('pt-BR').replace(/\//g, '-')}.csv`);
      link.style.visibility = 'hidden';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      toast({ title: "Relatório exportado com sucesso!" });
    } catch {
      toast({ title: "Erro ao exportar", variant: "destructive" });
    }
  };

  const getStatusInfo = (item: InventoryItem) => {
    if (item.status.includes("Zerado")) return { label: "Crítico", color: "bg-destructive/15 text-destructive border-destructive/30", dot: "bg-destructive" };
    if (item.status.includes("Abaixo")) return { label: "Alerta", color: "bg-warning/15 text-warning border-warning/30", dot: "bg-warning" };
    return { label: "OK", color: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/30", dot: "bg-emerald-500" };
  };

  return (
    <MainLayout onExportReport={handleExportReport} showExport={true} showQRCode={true} showScanQR={true}>
      {loading ? (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {[...Array(3)].map((_, i) => <Skeleton key={i} className="h-28 rounded-xl" />)}
          </div>
          <Skeleton className="h-96 rounded-xl" />
        </div>
      ) : error ? (
        <div className="text-center py-12">
          <p className="text-destructive mb-4">Erro ao carregar dados: {error}</p>
          <Button onClick={refetch} variant="outline">
            <RefreshCw className="w-4 h-4 mr-2" /> Tentar Novamente
          </Button>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Curva ABC Summary */}
          {abcResults.length > 0 && (
            <Card className="border-2 border-primary/30 bg-primary/5 cursor-pointer hover:shadow-md transition-all" onClick={() => navigate('/curva-abc')}>
              <CardContent className="p-4 md:p-6">
                <div className="flex items-center gap-3 mb-3">
                  <div className="p-3 rounded-full bg-primary/20">
                    <TrendingUp className="w-6 h-6 text-primary" />
                  </div>
                  <div>
                    <h2 className="text-lg font-bold text-foreground">Curva ABC Inteligente</h2>
                    <p className="text-sm text-muted-foreground">{abcResults.length} materiais classificados</p>
                  </div>
                </div>
                <div className="grid grid-cols-4 gap-3 text-center">
                  <div>
                    <p className="text-xs text-muted-foreground">Classe A</p>
                    <p className="text-lg font-bold text-destructive">{abcSummary.qtdA}</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Classe B</p>
                    <p className="text-lg font-bold text-warning">{abcSummary.qtdB}</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Classe C</p>
                    <p className="text-lg font-bold text-emerald-600 dark:text-emerald-400">{abcSummary.qtdC}</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Compras Sugeridas</p>
                    <p className="text-lg font-bold text-primary">{abcSummary.totalCompra}</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}
          <Card className={`border-2 ${isHealthy ? 'border-emerald-500/40 bg-emerald-500/5' : criticalCount > 0 ? 'border-destructive/40 bg-destructive/5' : 'border-warning/40 bg-warning/5'}`}>
            <CardContent className="p-4 md:p-6 flex flex-col sm:flex-row items-start sm:items-center gap-3">
              <div className={`p-3 rounded-full ${isHealthy ? 'bg-emerald-500/20' : criticalCount > 0 ? 'bg-destructive/20' : 'bg-warning/20'}`}>
                {isHealthy ? <ShieldCheck className="w-6 h-6 text-emerald-600 dark:text-emerald-400" /> :
                  criticalCount > 0 ? <ShieldAlert className="w-6 h-6 text-destructive" /> :
                    <AlertTriangle className="w-6 h-6 text-warning" />}
              </div>
              <div className="flex-1">
                <h2 className="text-lg font-bold text-foreground">
                  {isHealthy ? '✅ Estoque 100% Saudável' :
                    criticalCount > 0 ? `🔴 ${criticalCount} ${criticalCount === 1 ? 'item crítico' : 'itens críticos'}` :
                      `🟡 ${alertCount} ${alertCount === 1 ? 'item em alerta' : 'itens em alerta'}`}
                </h2>
                <p className="text-sm text-muted-foreground">
                  {isHealthy ? 'Todos os itens estão com estoque dentro do esperado.' :
                    `${criticalCount > 0 ? `${criticalCount} zerado(s)` : ''}${criticalCount > 0 && alertCount > 0 ? ' e ' : ''}${alertCount > 0 ? `${alertCount} abaixo do mínimo` : ''} — atenção necessária.`}
                </p>
              </div>
            </CardContent>
          </Card>

          {/* Conciliation Alerts */}
          {(concSummary.sobra > 0 || concSummary.falta > 0) && (
            <Card
              className={`border-2 cursor-pointer hover:shadow-md transition-all ${concSummary.falta > 0 ? 'border-destructive/40 bg-destructive/5' : 'border-warning/40 bg-warning/5'}`}
              onClick={() => navigate('/conciliacao?filtro=falta')}
            >
              <CardContent className="p-4 md:p-6 flex flex-col sm:flex-row items-start sm:items-center gap-3">
                <div className={`p-3 rounded-full ${concSummary.falta > 0 ? 'bg-destructive/20' : 'bg-warning/20'}`}>
                  <ClipboardCheck className={`w-6 h-6 ${concSummary.falta > 0 ? 'text-destructive' : 'text-warning'}`} />
                </div>
                <div className="flex-1">
                  <h2 className="text-lg font-bold text-foreground">
                    Conciliação: {concSummary.falta > 0 ? `🔴 ${concSummary.falta} com falta` : ''}{concSummary.falta > 0 && concSummary.sobra > 0 ? ' e ' : ''}{concSummary.sobra > 0 ? `🟡 ${concSummary.sobra} com sobra` : ''}
                  </h2>
                  <p className="text-sm text-muted-foreground">
                    Valor total das divergências: R$ {concSummary.valorDiv.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                  </p>
                </div>
              </CardContent>
            </Card>
          )}

          {(validadeStats.vencido > 0 || validadeStats.critico > 0 || validadeStats.atencao > 0) && (
            <Card
              className={`border-2 cursor-pointer hover:shadow-md transition-all ${validadeStats.vencido > 0 ? 'border-destructive/40 bg-destructive/5' : 'border-warning/40 bg-warning/5'}`}
              onClick={() => navigate('/controle-validades')}
            >
              <CardContent className="p-4 flex items-center gap-4">
                <div className="p-3 rounded-full bg-warning/10">
                  <CalendarClock className="w-6 h-6 text-warning" />
                </div>
                <div className="flex-1">
                  <h2 className="text-sm font-bold text-foreground mb-1">Alertas de validade</h2>
                  <div className="flex flex-wrap gap-3 text-sm">
                    <span className="text-destructive">{validadeStats.vencido} vencido(s)</span>
                    <span className="text-destructive">{validadeStats.critico} vence(m) em 30 dias</span>
                    <span className="text-warning">{validadeStats.atencao} vence(m) em 90 dias</span>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Stats Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4">
            <Card className="cursor-pointer hover:shadow-md transition-shadow" onClick={() => setStatusFilter(statusFilter === "OK" ? null : "OK")}>
              <CardContent className="p-4">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-medium text-muted-foreground uppercase tracking-wide">OK</span>
                  <div className="p-2 rounded-lg bg-emerald-500/10"><Package className="w-4 h-4 text-emerald-600 dark:text-emerald-400" /></div>
                </div>
                <p className="text-2xl md:text-3xl font-bold text-foreground">{summary.total_ok}</p>
              </CardContent>
            </Card>
            <Card className="cursor-pointer hover:shadow-md transition-shadow" onClick={() => setStatusFilter(statusFilter === "Alerta" ? null : "Alerta")}>
              <CardContent className="p-4">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Alerta</span>
                  <div className="p-2 rounded-lg bg-warning/10"><AlertTriangle className="w-4 h-4 text-warning" /></div>
                </div>
                <p className="text-2xl md:text-3xl font-bold text-foreground">{summary.total_abaixo}</p>
              </CardContent>
            </Card>
            <Card className="cursor-pointer hover:shadow-md transition-shadow" onClick={() => setStatusFilter(statusFilter === "Crítico" ? null : "Crítico")}>
              <CardContent className="p-4">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Críticos</span>
                  <div className="p-2 rounded-lg bg-destructive/10"><XCircle className="w-4 h-4 text-destructive" /></div>
                </div>
                <p className="text-2xl md:text-3xl font-bold text-foreground">{summary.total_zerado}</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Valor Total</span>
                  <div className="p-2 rounded-lg bg-primary/10"><DollarSign className="w-4 h-4 text-primary" /></div>
                </div>
                <p className="text-xl md:text-2xl font-bold text-foreground">
                  R$ {summary.total_estoque_valor.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </p>
              </CardContent>
            </Card>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4">
            <Card className="cursor-pointer hover:shadow-md transition-shadow" onClick={() => navigate('/conciliacao?filtro=ok')}>
              <CardContent className="p-4">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Conc. OK</span>
                  <div className="p-2 rounded-lg bg-emerald-500/10"><CheckCircle className="w-4 h-4 text-emerald-600 dark:text-emerald-400" /></div>
                </div>
                <p className="text-2xl md:text-3xl font-bold text-foreground">{concSummary.ok}</p>
              </CardContent>
            </Card>
            <Card className="cursor-pointer hover:shadow-md transition-shadow" onClick={() => navigate('/conciliacao?filtro=sobra')}>
              <CardContent className="p-4">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Sobra</span>
                  <div className="p-2 rounded-lg bg-warning/10"><ArrowUpCircle className="w-4 h-4 text-warning" /></div>
                </div>
                <p className="text-2xl md:text-3xl font-bold text-foreground">{concSummary.sobra}</p>
              </CardContent>
            </Card>
            <Card className="cursor-pointer hover:shadow-md transition-shadow" onClick={() => navigate('/conciliacao?filtro=falta')}>
              <CardContent className="p-4">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Falta</span>
                  <div className="p-2 rounded-lg bg-destructive/10"><ArrowDownCircle className="w-4 h-4 text-destructive" /></div>
                </div>
                <p className="text-2xl md:text-3xl font-bold text-foreground">{concSummary.falta}</p>
              </CardContent>
            </Card>
            <Card className="cursor-pointer hover:shadow-md transition-shadow" onClick={() => navigate('/conciliacao')}>
              <CardContent className="p-4">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Valor Diverg.</span>
                  <div className="p-2 rounded-lg bg-primary/10"><DollarSign className="w-4 h-4 text-primary" /></div>
                </div>
                <p className="text-xl md:text-2xl font-bold text-foreground">
                  R$ {concSummary.valorDiv.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                </p>
              </CardContent>
            </Card>
          </div>

          {/* Filtro por tipo: matéria-prima / produto final / material */}
          {(tipoCounts.materia_prima > 0 || tipoCounts.produto_final > 0) && (
            <div className="flex flex-wrap gap-2">
              {([
                ['todos', `Todos (${inventoryData.length})`],
                ['materia_prima', `Matérias-primas (${tipoCounts.materia_prima})`],
                ['produto_final', `Produtos finais (${tipoCounts.produto_final})`],
                ['comum', `Outros materiais (${tipoCounts.comum})`],
              ] as const).map(([k, label]) => (
                <Button key={k} size="sm" variant={tipoFilter === k ? 'default' : 'outline'} onClick={() => setTipoFilter(k)}>{label}</Button>
              ))}
            </div>
          )}

          {/* Filtro por grupo de materiais */}
          {groupList.length > 1 && (
            <Card>
              <CardContent className="p-4">
                <div className="flex items-center gap-2 mb-3">
                  <Layers className="w-4 h-4 text-primary" />
                  <h2 className="text-sm font-bold text-foreground">Filtrar por grupo</h2>
                  {groupFilter && (
                    <Button size="sm" variant="ghost" className="h-6 text-xs ml-auto" onClick={() => setGroupFilter(null)}>
                      Limpar ✕
                    </Button>
                  )}
                </div>
                <div className="flex flex-wrap gap-2">
                  {groupList.map(([nome, qtd]) => (
                    <Badge
                      key={nome}
                      variant={groupFilter === nome ? 'default' : 'outline'}
                      className="cursor-pointer select-none"
                      onClick={() => setGroupFilter(groupFilter === nome ? null : nome)}
                    >
                      {nome} ({qtd})
                    </Badge>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          {/* Active Filters */}
          {(statusFilter || groupFilter) && (
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-sm text-muted-foreground">Filtro:</span>
              {statusFilter && (
                <Badge variant="secondary" className="cursor-pointer" onClick={() => setStatusFilter(null)}>
                  {statusFilter} ✕
                </Badge>
              )}
              {groupFilter && (
                <Badge variant="secondary" className="cursor-pointer" onClick={() => setGroupFilter(null)}>
                  Grupo: {groupFilter} ✕
                </Badge>
              )}
            </div>
          )}

          {/* Search + Refresh */}
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <h2 className="text-lg md:text-xl font-bold text-foreground">
              Materiais ({filteredData.length})
            </h2>
            <div className="flex items-center gap-2 w-full sm:w-auto">
              <div className="relative flex-1 sm:flex-initial">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input
                  placeholder="Buscar material..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-10 w-full sm:w-64"
                />
              </div>
              <Button
                variant="outline"
                size="sm"
                className="shrink-0 gap-1"
                disabled={filteredData.length === 0}
                onClick={() => {
                  const filtros: string[] = [];
                  if (searchQuery) filtros.push(`Busca: "${searchQuery}"`);
                  if (statusFilter) filtros.push(`Status: ${statusFilter}`);
                  if (groupFilter) filtros.push(`Grupo: ${groupFilter}`);
                  printList<InventoryItem>({
                    title: 'Materiais — Logística',
                    subtitle: filtros.join(' · '),
                    rows: filteredData,
                    columns: [
                      { header: 'Código', accessor: i => i.codigo },
                      { header: 'Material', accessor: i => i.material },
                      { header: 'Qtd', accessor: i => i.quantidade, align: 'right' },
                      { header: 'Unidade', accessor: i => i.unidade },
                      { header: 'Valor Unit.', accessor: i => `R$ ${i.preco.toFixed(2)}`, align: 'right' },
                      { header: 'Valor Total', accessor: i => `R$ ${i.valorTotal.toFixed(2)}`, align: 'right' },
                      { header: 'Status', accessor: i => i.status },
                    ],
                  });
                }}
              >
                <Printer className="w-4 h-4" />
                <span className="hidden sm:inline">Imprimir</span>
              </Button>
              <Button onClick={refetch} variant="outline" size="icon" className="shrink-0">
                <RefreshCw className="w-4 h-4" />
              </Button>
            </div>
          </div>

          {/* Material Cards Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 gap-3 md:gap-4">
            {filteredData.map((item) => {
              const status = getStatusInfo(item);
              const abc = abcMap.get(item.material.toUpperCase().trim());
              const compraSugerida = compraSugeridaItem(abc, item.quantidade, item.minimo);
              if (useProductionCards && (item.tipo === 'materia_prima' || item.tipo === 'produto_final')) {
                return (
                  <ProductionStockCard
                    key={item.id}
                    item={item}
                    status={status}
                    mp={mpInfo[item.id]}
                    compraSugerida={compraSugerida}
                    pf={pfInfo[item.id]}
                    canEdit={isAdmin}
                    onOpen={() => setActionItem(item)}
                    onEdit={() => { setEditItem(item); setEditOpen(true); }}
                    onDelete={() => setDeleteItem(item)}
                  />
                );
              }
              return (
                <Card key={item.codigo} className={`h-full flex flex-col border ${status.color} transition-all hover:shadow-md`}>
                  <CardContent className="p-4 space-y-3 flex-1 flex flex-col">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        {item.tipo !== 'comum' && (
                          <Badge variant="outline" className="mb-1 text-[10px] gap-1">
                            {item.tipo === 'materia_prima' ? <Factory className="w-3 h-3" /> : <Tag className="w-3 h-3" />}
                            {item.tipo === 'materia_prima' ? 'Matéria-prima' : 'Produto final'}
                          </Badge>
                        )}
                        <p className="text-xs font-mono text-muted-foreground">{item.codigo}</p>
                        <p className="font-semibold text-sm text-foreground leading-snug break-words line-clamp-2" title={item.material}>
                          {item.material}
                        </p>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        {abc && (
                          <Badge variant="outline" className={`text-xs ${abc.classe === 'A' ? 'bg-destructive/10 text-destructive border-destructive/30' : abc.classe === 'B' ? 'bg-warning/10 text-warning border-warning/30' : 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/30'}`}>
                            {abc.classe}
                          </Badge>
                        )}
                        <Badge variant="outline" className={`text-xs ${status.color}`}>
                          <span className={`w-1.5 h-1.5 rounded-full mr-1.5 ${status.dot}`} />
                          {status.label}
                        </Badge>
                      </div>
                    </div>
                    <div className="flex items-end justify-between">
                      <div>
                        <p className="text-2xl font-bold text-foreground">{item.quantidade}</p>
                        <p className="text-xs text-muted-foreground">{item.unidade}</p>
                      </div>
                      <div className="flex items-end gap-2">
                        {isAdmin && (
                          <>
                            <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => { setEditItem(item); setEditOpen(true); }}>
                              <Edit className="w-3.5 h-3.5" />
                            </Button>
                            <Button size="icon" variant="ghost" className="h-7 w-7 text-destructive hover:text-destructive hover:bg-destructive/10" onClick={() => setDeleteItem(item)}>
                              <Trash2 className="w-3.5 h-3.5" />
                            </Button>
                          </>
                        )}
                        <p className="text-xs text-muted-foreground text-right">
                          R$ {item.valorTotal.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                        </p>
                      </div>
                    </div>
                    <div className="mt-auto space-y-1 rounded-md border bg-background/70 p-2">
                      <StockRow icon={<Tag className="w-3 h-3" />} label="Valor unitário" value={moneyBRL(item.preco)} />
                      <StockRow icon={<Gauge className="w-3 h-3" />} label="Estoque mínimo" value={`${item.minimo} ${item.unidade}`} />
                      <StockRow icon={<Package className="w-3 h-3" />} label="Estoque máximo" value={`${item.maximo} ${item.unidade}`} />
                      <StockRow icon={<Layers className="w-3 h-3" />} label="Grupo" value={item.groupName || '-'} />
                      <StockRow icon={<MapPin className="w-3 h-3" />} label="Localização" value={item.localizacao || '-'} />
                      <StockRow icon={<CalendarClock className="w-3 h-3" />} label="Validade" value={item.validade ? new Date(item.validade.length <= 10 ? item.validade + 'T12:00:00' : item.validade).toLocaleDateString('pt-BR') : '-'} />
                    </div>
                    <div className={`flex items-center gap-2 p-2 rounded-md border ${compraSugerida > 0 ? 'bg-primary/5 border-primary/20 text-primary' : 'bg-muted/40 border-border text-muted-foreground'}`}>
                      <TrendingUp className="w-3.5 h-3.5 shrink-0" />
                      <p className="text-xs font-medium">
                        Compra sugerida: <span className="font-bold">{compraSugerida.toLocaleString('pt-BR')}</span> {item.unidade}
                      </p>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>

          {filteredData.length === 0 && (
            <div className="text-center py-12 text-muted-foreground">
              Nenhum material encontrado.
            </div>
          )}
        </div>
      )}

      <EditMaterialDialog
        item={editItem}
        open={editOpen}
        onOpenChange={setEditOpen}
        onSaved={refetch}
      />

      <ProductionActionsDialog
        item={actionItem}
        canProduce={canProduce}
        canSell={canSell}
        onClose={() => setActionItem(null)}
        onEdit={(it) => { setEditItem(it); setEditOpen(true); }}
      />

      <AlertDialog open={!!deleteItem} onOpenChange={(o) => !o && setDeleteItem(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir material?</AlertDialogTitle>
            <AlertDialogDescription>
              Tem certeza que deseja excluir <strong>{deleteItem?.material}</strong> (cód. {deleteItem?.codigo})? Esta ação não pode ser desfeita.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} disabled={deleting} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              {deleting ? 'Excluindo...' : 'Excluir'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </MainLayout>
  );
};

export default DashboardLogistica;
