"use client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
  type ReactNode,
} from "react";
import { usePathname } from "next/navigation";
import { Toaster } from "sonner";
import { apiJSON, ApiError, clearCsrfToken } from "@/lib/api";
import type { User } from "@/lib/types";
type Session = {
  user: User | null;
  loading: boolean;
  error: Error | null;
  login: (user: User) => void;
  expire: () => void;
  retry: () => void;
  logout: () => Promise<void>;
};
const Context = createContext<Session | null>(null);
export function useSession() {
  return useContext(Context)!;
}
export function Providers({ children }: { children: ReactNode }) {
  const publicPage = usePathname() === "/share";
  const [client] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            retry: false,
            refetchOnWindowFocus: false,
            staleTime: 30_000,
            gcTime: 0,
          },
          mutations: { retry: false },
        },
      }),
  );
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);
  async function bootstrap() {
    setLoading(true);
    setError(null);
    try {
      setUser(await apiJSON<User>("/auth/me"));
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) {
        setUser(null);
        client.clear();
      } else setError(e as Error);
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => {
    // Public link visitors do not need an account lookup; avoid racing its 401 against CSRF bootstrap.
    if (publicPage) {
      setLoading(false);
      return;
    }
    void bootstrap();
  }, [publicPage]);
  const expire = useCallback(() => {
    clearCsrfToken();
    setUser(null);
    client.clear();
  }, [client]);
  return (
    <QueryClientProvider client={client}>
      <Context.Provider
        value={{
          user,
          loading,
          error,
          expire,
          retry: bootstrap,
          login: (u) => {
            clearCsrfToken();
            client.clear();
            setUser(u);
            setError(null);
          },
          logout: async () => {
            await apiJSON("/auth/logout", { method: "POST" });
            expire();
          },
        }}
      >
        {children}
        <Toaster richColors position="bottom-right" />
      </Context.Provider>
    </QueryClientProvider>
  );
}
