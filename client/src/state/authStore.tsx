import { createContext, useCallback, useContext, useEffect, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { type MeDTO, type Permission } from "@aeoncare/shared";
import { api, ApiError, AUTH_EXPIRED_EVENT } from "../lib/api.js";

interface AuthValue {
  me: MeDTO | null;
  loading: boolean;
  can: (permission: Permission) => boolean;
  /** Store the signed-in user returned by login/signup/accept-invite. */
  signedIn: (me: MeDTO) => void;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthValue | null>(null);
export const ME_KEY = ["auth", "me"];

export function AuthProvider({ children }: { children: ReactNode }) {
  const qc = useQueryClient();
  const { data, isLoading } = useQuery({
    queryKey: ME_KEY,
    queryFn: async () => {
      try {
        return await api.get<MeDTO>("/auth/me");
      } catch (err) {
        if (err instanceof ApiError && err.status === 401) return null;
        throw err;
      }
    },
    staleTime: 5 * 60 * 1000,
    retry: 1,
  });

  // Any 401 from the API means the session ended (expired, signed out elsewhere, deactivated).
  useEffect(() => {
    const onExpired = () => {
      qc.setQueryData(ME_KEY, null);
    };
    window.addEventListener(AUTH_EXPIRED_EVENT, onExpired);
    return () => window.removeEventListener(AUTH_EXPIRED_EVENT, onExpired);
  }, [qc]);

  // Drop everything cached for the previous user or business — except the "who am I" query this
  // provider is subscribed to (clearing that would detach it and look like a sign-out).
  const forgetData = useCallback(() => qc.removeQueries({ predicate: (q) => q.queryKey[0] !== ME_KEY[0] }), [qc]);

  const signedIn = useCallback(
    (me: MeDTO) => {
      forgetData();
      qc.setQueryData(ME_KEY, me);
    },
    [qc, forgetData],
  );

  const signOut = useCallback(async () => {
    await api.post("/auth/logout").catch(() => undefined);
    qc.setQueryData(ME_KEY, null);
    forgetData();
  }, [qc, forgetData]);

  const me = data ?? null;
  const value: AuthValue = {
    me,
    loading: isLoading,
    // The server sends the effective permissions (custom roles included).
    can: (p) => !!me?.permissions.includes(p),
    signedIn,
    signOut,
  };
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}

/** Initials for an avatar, e.g. "AeonCare" → "AE", "Demo Rentals" → "DR". */
export function initials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length >= 2) return (words[0][0] + words[1][0]).toUpperCase();
  return (words[0] ?? "?").slice(0, 2).toUpperCase();
}
