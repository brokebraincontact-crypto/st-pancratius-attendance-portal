"use client";

import { createContext, useContext } from "react";
import type { AuthState } from "./useAuth";

export const AuthContext = createContext<AuthState | null>(null);

export function useAuthContext() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuthContext must be used within AuthContext.Provider");
  return ctx;
}
