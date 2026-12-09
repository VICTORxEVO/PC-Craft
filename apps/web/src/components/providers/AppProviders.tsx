'use client';

import {
  createContext,
  useContext,
  useState,
  type ReactNode,
} from 'react';
import {
  QueryClient,
  QueryClientProvider,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { ThemeProvider } from 'next-themes';
import { Toaster, toast } from 'sonner';
import { apiFetch } from '@/lib/api-client';
import type { AuthMeResponse, UserDto } from '@/lib/types';

interface AuthContextValue {
  user: UserDto | null;
  activeSessionsCount: number;
  isLoading: boolean;
  isAdmin: boolean;
  refreshAuth: () => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function clearSessionQueryCaches(queryClient: QueryClient) {
  queryClient.setQueryData(['auth', 'me'], null);
  queryClient.removeQueries({ queryKey: ['wishlist'] });
  queryClient.removeQueries({ queryKey: ['builds', 'mine'] });
  queryClient.removeQueries({ queryKey: ['orders', 'mine'] });
  queryClient.removeQueries({ queryKey: ['admin'] });
}

function AuthProviderInner({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();

  const { data, isLoading } = useQuery<AuthMeResponse | null>({
    queryKey: ['auth', 'me'],
    queryFn: async () => {
      try {
        return await apiFetch<AuthMeResponse>('/auth/me');
      } catch {
        return null;
      }
    },
    staleTime: 60_000,
    retry: false,
  });

  const refreshAuth = async () => {
    await queryClient.invalidateQueries({ queryKey: ['auth', 'me'] });
  };

  const logout = async () => {
    try {
      await apiFetch('/auth/logout', { method: 'POST' });
      toast.success('Signed out cleanly');
    } catch {
      // Clear local session state even if cookie already expired
    } finally {
      clearSessionQueryCaches(queryClient);
      await queryClient.invalidateQueries({ queryKey: ['auth', 'me'] });
    }
  };

  const user = data?.user ?? null;

  return (
    <AuthContext.Provider
      value={{
        user,
        activeSessionsCount: data?.activeSessionsCount ?? 0,
        isLoading,
        isAdmin: user?.role === 'ADMIN',
        refreshAuth,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AppProviders');
  }
  return ctx;
}

export function AppProviders({ children }: { children: ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 30_000,
            refetchOnWindowFocus: false,
            retry: 1,
          },
        },
      })
  );

  return (
    <ThemeProvider attribute="class" defaultTheme="dark" enableSystem>
      <QueryClientProvider client={queryClient}>
        <AuthProviderInner>
          {children}
          <Toaster
            position="bottom-right"
            toastOptions={{
              style: {
                background: 'var(--bg-elevated)',
                color: 'var(--text-primary)',
                border: '1px solid var(--border-subtle)',
              },
            }}
          />
        </AuthProviderInner>
      </QueryClientProvider>
    </ThemeProvider>
  );
}
