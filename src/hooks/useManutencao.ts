import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import type { Tables } from '@/integrations/supabase/types';

export type MaintClient = Tables<'maintenance_clients'>;
export type MaintMachine = Tables<'maintenance_machines'>;
export type MaintTicket = Tables<'maintenance_tickets'>;
export type PmocRecord = Tables<'pmoc_records'>;

/** Empresas atendidas da empresa do usuário. */
export function useMaintClients() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ['maint-clients', user?.companyId],
    enabled: !!user?.companyId,
    queryFn: async () => {
      const { data, error } = await supabase.from('maintenance_clients').select('*')
        .eq('company_id', user!.companyId!).order('nome');
      if (error) throw error;
      return data as MaintClient[];
    },
  });
}

/** Máquinas da empresa do usuário (todas as empresas atendidas). */
export function useMaintMachines() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ['maint-machines', user?.companyId],
    enabled: !!user?.companyId,
    queryFn: async () => {
      const { data, error } = await supabase.from('maintenance_machines').select('*')
        .eq('company_id', user!.companyId!).order('tag');
      if (error) throw error;
      return data as MaintMachine[];
    },
  });
}

/** Chamados da empresa do usuário (mais recentes primeiro). */
export function useMaintTickets() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ['maint-tickets', user?.companyId],
    enabled: !!user?.companyId,
    queryFn: async () => {
      const { data, error } = await supabase.from('maintenance_tickets').select('*')
        .eq('company_id', user!.companyId!).order('created_at', { ascending: false }).limit(500);
      if (error) throw error;
      return data as MaintTicket[];
    },
  });
}

const PMOC_COLS = 'id, company_id, client_id, machine_id, ticket_id, tipo, executado_em, tecnico_id, tecnico_nome, checklist, observacoes, proxima_data, signature_id, created_at';

/** Registros de PMOC (mais recentes primeiro). */
export function usePmocRecords() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ['pmoc-records', user?.companyId],
    enabled: !!user?.companyId,
    queryFn: async () => {
      const { data, error } = await supabase.from('pmoc_records').select(PMOC_COLS)
        .eq('company_id', user!.companyId!).order('executado_em', { ascending: false }).limit(1000);
      if (error) throw error;
      return data as PmocRecord[];
    },
  });
}

export const fmtDateTime = (iso?: string | null) =>
  iso ? new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—';
export const fmtDate = (iso?: string | null) =>
  iso ? new Date(iso.length === 10 ? `${iso}T12:00:00` : iso).toLocaleDateString('pt-BR') : '—';
