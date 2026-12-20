import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import * as Linking from "expo-linking";
import { router } from "expo-router";
import type { Session } from "@supabase/supabase-js";
import { parseAuthRedirect } from "./auth-redirect";
import { supabase } from "./supabase";

interface AuthValue {
  session: Session | null;
  loading: boolean;
  /** True while a password-recovery link is being exchanged for a session. */
  recovering: boolean;
  /** Why the last auth link could not sign the user in, if it couldn't. */
  recoveryError: string | null;
  signIn: (email: string, password: string) => Promise<{ error: string | null }>;
  signUp: (email: string, password: string) => Promise<{ error: string | null }>;
  resetPassword: (email: string) => Promise<{ error: string | null }>;
  updatePassword: (password: string) => Promise<{ error: string | null }>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [recovering, setRecovering] = useState(false);
  const [recoveryError, setRecoveryError] = useState<string | null>(null);
  const [pendingRoute, setPendingRoute] = useState<string | null>(null);
  const handledUrl = useRef<string | null>(null);
  // Initial URL on a cold start plus every link opened while running.
  const incomingUrl = Linking.useLinkingURL();

  useEffect(() => {
    void supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setLoading(false);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_event, next) => {
      setSession(next);
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  // The password-reset email points back at our custom scheme with a PKCE
  // code (detectSessionInUrl is off on native, so nobody else consumes it).
  // Universal links would need the domain association files — out of scope.
  useEffect(() => {
    if (!incomingUrl || handledUrl.current === incomingUrl) return;
    const redirect = parseAuthRedirect(incomingUrl);
    if (!redirect) return;
    handledUrl.current = incomingUrl;

    if (redirect.kind === "error") {
      setRecoveryError(redirect.description ?? redirect.error);
      setPendingRoute("/update-password");
      return;
    }

    setRecoveryError(null);
    setRecovering(true);
    if (redirect.recovery) setPendingRoute("/update-password");
    void supabase.auth.exchangeCodeForSession(redirect.code).then(({ error }) => {
      if (error) setRecoveryError(error.message);
      setRecovering(false);
    });
  }, [incomingUrl]);

  // The root Stack only mounts once the session check is done; navigating
  // before that throws, so hold the route until then.
  useEffect(() => {
    if (loading || !pendingRoute) return;
    router.replace(pendingRoute);
    setPendingRoute(null);
  }, [loading, pendingRoute]);

  async function signIn(email: string, password: string) {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    return { error: error?.message ?? null };
  }

  async function signUp(email: string, password: string) {
    const { error } = await supabase.auth.signUp({ email, password });
    return { error: error?.message ?? null };
  }

  async function resetPassword(email: string) {
    const redirectTo = Linking.createURL("/update-password");
    const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo });
    return { error: error?.message ?? null };
  }

  async function updatePassword(password: string) {
    const { error } = await supabase.auth.updateUser({ password });
    return { error: error?.message ?? null };
  }

  async function signOut() {
    await supabase.auth.signOut();
  }

  return (
    <AuthContext.Provider
      value={{
        session,
        loading,
        recovering,
        recoveryError,
        signIn,
        signUp,
        resetPassword,
        updatePassword,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
