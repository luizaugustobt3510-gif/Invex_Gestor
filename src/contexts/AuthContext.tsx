import { createContext, useContext, useState, useEffect, useCallback, useRef, ReactNode } from 'react';
import { supabase } from '@/integrations/supabase/client';
import type { User as SupabaseUser } from '@supabase/supabase-js';
import { inactivityTimeoutFor } from '@/lib/sessionInactivity';
import { authSessionId, personalAppLoginPath, verifyPersonalSession } from '@/lib/personalSession';
import { toast } from 'sonner';
import { useLocation, useNavigate } from 'react-router-dom';

// eslint-disable-next-line react-refresh/only-export-components
export const USERNAME_DOMAIN = 'usuarios.invexgestor.local';

// DB roles from app_role enum
type DbRole = 'super_admin' | 'admin_empresa' | 'usuario_almox' | 'solicitante' | 'logistica' | 'rh' | 'financeiro' | 'visualizador' | 'manutencao' | 'fitness_user' | 'clinica' | 'enfermagem' | 'enfermeiro' | 'recepcionista';

// UI roles used throughout the app
export type UserRole = 'superadm' | 'admin' | 'usuario almox' | 'solicitante' | 'logistica' | 'rh' | 'financeiro' | 'visualizador' | 'manutencao' | 'fitness' | 'clinica' | 'enfermagem' | 'enfermeiro' | 'recepcionista';

const dbToUiRole: Record<DbRole, UserRole> = {
  super_admin: 'superadm',
  admin_empresa: 'admin',
  usuario_almox: 'usuario almox',
  solicitante: 'solicitante',
  logistica: 'logistica',
  rh: 'rh',
  financeiro: 'financeiro',
  visualizador: 'visualizador',
  manutencao: 'manutencao',
  fitness_user: 'fitness',
  clinica: 'clinica',
  enfermagem: 'enfermagem',
  enfermeiro: 'enfermeiro',
  recepcionista: 'recepcionista',
};

interface User {
  nome: string;
  email: string;
  role: UserRole;
  companyId: string | null;
  mustChangePassword?: boolean;
  /** false = conta pessoal (ex.: Invex Rotina) sem perfil no Invex Gestor */
  hasGestorRole?: boolean;
}

interface AuthContextType {
  user: User | null;
  login: (email: string, senha: string) => Promise<{ success: boolean; message: string }>;
  logout: () => void;
  isLoading: boolean;
  hasPermission: (allowedRoles: UserRole[]) => boolean;
  setAfkBlocked: (blocked: boolean) => void;
}

// eslint-disable-next-line react-refresh/only-export-components
const AuthContext = createContext<AuthContextType | undefined>(undefined);

async function loadUserProfile(supabaseUser: SupabaseUser): Promise<User | null> {
  // Get profile
  const { data: profile } = await supabase
    .from('profiles')
    .select('nome, email, company_id')
    .eq('user_id', supabaseUser.id)
    .single();

  // Get role
  const { data: roleData } = await supabase
    .from('user_roles')
    .select('role, company_id')
    .eq('user_id', supabaseUser.id)
    .limit(1)
    .single();

  const dbRole = (roleData?.role as DbRole) || 'solicitante';

  return {
    nome: profile?.nome || supabaseUser.user_metadata?.nome || supabaseUser.email?.split('@')[0] || 'Usuário',
    email: profile?.email || supabaseUser.email || '',
    role: dbToUiRole[dbRole] || 'solicitante',
    companyId: roleData?.company_id || profile?.company_id || null,
    mustChangePassword: supabaseUser.user_metadata?.must_change_password === true,
    hasGestorRole: !!roleData?.role,
  };
}

const OAUTH_CHECK_KEY = 'invex_gestor_oauth_check';

/**
 * Login social iniciado na tela do Gestor: confere, já conectado, se a empresa
 * da conta permite esse método. Retorna false quando a sessão foi encerrada.
 */
async function companyAllowsOAuthLogin(profile: { hasGestorRole?: boolean }): Promise<boolean> {
  let provider: string | null = null;
  try {
    provider = window.sessionStorage.getItem(OAUTH_CHECK_KEY);
    if (provider) window.sessionStorage.removeItem(OAUTH_CHECK_KEY);
  } catch { return true; }
  if (!provider || !profile.hasGestorRole) return true;
  try {
    const { data } = await supabase.rpc('get_auth_methods_for_email', { _email: '' });
    const allowed = (data && typeof data === 'object' ? data : {}) as Record<string, unknown>;
    if (allowed[provider] === false) {
      await supabase.auth.signOut();
      toast.error('Sua empresa não permite este método de login.');
      return false;
    }
  } catch { /* em caso de falha na consulta, mantém a sessão */ }
  return true;
}

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [user, setUser] = useState<User | null>(null);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [verifiedSessionId, setVerifiedSessionId] = useState<string | null>(null);
  const [sessionCheckError, setSessionCheckError] = useState(false);
  const [sessionRetry, setSessionRetry] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [, setAfkBlocked] = useState(false);
  const inactivityTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const performLogout = useCallback(async () => {
    await supabase.auth.signOut();
    setUser(null);
  }, []);

  const personalLoginPath = personalAppLoginPath(pathname);
  useEffect(() => {
    if (!user || !sessionId || !personalLoginPath) return;
    let cancelled = false;
    let running = false;
    const check = async (claim = false) => {
      if (running) return;
      running = true;
      const status = await verifyPersonalSession(claim, name => supabase.rpc(name));
      running = false;
      if (cancelled) return;
      if (status === 'replaced') {
        cancelled = true;
        setUser(null);
        setVerifiedSessionId(null);
        await supabase.auth.signOut({ scope: 'local' });
        toast.info('Sua conta entrou em outro aparelho. Entre novamente para usar neste.');
        navigate(personalLoginPath, { replace: true });
      } else if (status === 'active') {
        setVerifiedSessionId(sessionId);
        setSessionCheckError(false);
      } else if (claim) {
        setSessionCheckError(true);
      }
    };
    setSessionCheckError(false);
    void check(true);
    const interval = setInterval(() => { if (!document.hidden) void check(); }, 15_000);
    const onFocus = () => { void check(); };
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onFocus);
    return () => {
      cancelled = true;
      clearInterval(interval);
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onFocus);
    };
  }, [user?.email, sessionId, personalLoginPath, navigate, sessionRetry]);

  // Apps pessoais mantêm a sessão; o Gestor conserva sua política de inatividade.
  useEffect(() => {
    const timeout = user ? inactivityTimeoutFor(user, pathname) : null;
    if (timeout === null) {
      if (inactivityTimer.current) clearTimeout(inactivityTimer.current);
      return;
    }

    const resetTimer = () => {
      if (inactivityTimer.current) clearTimeout(inactivityTimer.current);
      inactivityTimer.current = setTimeout(() => {
        performLogout();
      }, timeout);
    };

    const events = ['mousedown', 'keydown', 'touchstart', 'scroll', 'mousemove'];
    events.forEach(e => window.addEventListener(e, resetTimer));
    resetTimer();

    return () => {
      if (inactivityTimer.current) clearTimeout(inactivityTimer.current);
      events.forEach(e => window.removeEventListener(e, resetTimer));
    };
  }, [user, pathname, performLogout]);

  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (event, session) => {
      setSessionId(session ? authSessionId(session.access_token) : null);
      if (session?.user) {
        setTimeout(async () => {
          const profile = await loadUserProfile(session.user);
          if (!(await companyAllowsOAuthLogin(profile))) { setUser(null); setIsLoading(false); return; }
          setUser(profile);
          setIsLoading(false);
        }, 0);
      } else {
        setUser(null);
        setIsLoading(false);
      }
    });

    supabase.auth.getSession().then(async ({ data: { session } }) => {
      setSessionId(session ? authSessionId(session.access_token) : null);
      if (session?.user) {
        const profile = await loadUserProfile(session.user);
        setUser(profile);
      }
      setIsLoading(false);
    });

    return () => subscription.unsubscribe();
  }, []);

  const login = async (email: string, senha: string): Promise<{ success: boolean; message: string }> => {
    let emailNormalizado = email.trim().toLowerCase();
    const senhaNormalizada = String(senha).trim();

    if (!emailNormalizado) return { success: false, message: 'Por favor, informe o e-mail ou usuário.' };
    if (!senhaNormalizada) return { success: false, message: 'Por favor, informe a senha.' };

    // Login por nome de usuário: mapeia para o e-mail interno
    if (!emailNormalizado.includes('@')) {
      if (!/^[a-z0-9._-]{3,40}$/.test(emailNormalizado)) {
        return { success: false, message: 'Usuário inválido.' };
      }
      emailNormalizado = `${emailNormalizado}@${USERNAME_DOMAIN}`;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(emailNormalizado)) return { success: false, message: 'Por favor, informe um e-mail válido.' };

    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: emailNormalizado,
        password: senhaNormalizada,
      });

      if (error) {
        if (error.message.includes('Invalid login credentials')) {
          return { success: false, message: 'E-mail ou senha incorretos.' };
        }
        if (error.message.includes('Email not confirmed')) {
          return { success: false, message: 'E-mail não confirmado. Verifique sua caixa de entrada.' };
        }
        return { success: false, message: error.message };
      }

      if (data.user) {
        const profile = await loadUserProfile(data.user);

        // Subscription block check (skip super admin)
        if (profile && profile.role !== 'superadm' && profile.companyId) {
          try {
            const { data: statusData } = await supabase.rpc('evaluate_subscription_status', {
              _company_id: profile.companyId,
            });
            if (statusData === 'bloqueada') {
              await supabase.auth.signOut();
              return {
                success: false,
                message: 'Assinatura da empresa vencida. Entre em contato com o administrador para regularizar o acesso.',
              };
            }
          } catch { /* silent — do not block login on RPC error */ }
        }

        setUser(profile);
        return { success: true, message: `Bem-vindo, ${profile?.nome || 'Usuário'}!` };
      }

      return { success: false, message: 'Erro inesperado no login.' };
    } catch {
      return { success: false, message: 'Erro ao realizar login. Verifique sua conexão.' };
    }
  };

  const logout = performLogout;

  const hasPermission = (allowedRoles: UserRole[]): boolean => {
    if (!user) return false;
    return allowedRoles.includes(user.role);
  };

  return (
    <AuthContext.Provider value={{ user, login, logout, isLoading, hasPermission, setAfkBlocked }}>
      {personalLoginPath && (isLoading || (user && (!sessionId || verifiedSessionId !== sessionId))) ? (
        <div className="min-h-[100dvh] flex flex-col items-center justify-center gap-4 p-6">
          <p>{sessionCheckError ? 'Não foi possível verificar seu acesso. Confira sua conexão.' : 'Verificando seu acesso...'}</p>
          {sessionCheckError && <button className="font-semibold underline" onClick={() => setSessionRetry(value => value + 1)}>Tentar novamente</button>}
        </div>
      ) : children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
