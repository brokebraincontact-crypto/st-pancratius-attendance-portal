"use client";

import { useEffect, useState, useCallback } from "react";
import { supabase } from "./supabase";
import type { Teacher, Admin, Profile } from "./types";

export interface AuthState {
  loading: boolean;
  userId: string | null;
  email: string | null;
  profile: Profile | null;
  teacher: Teacher | null;
  admin: Admin | null;
  refresh: () => Promise<void>;
  signOut: () => Promise<void>;
}

export function useAuth(): AuthState {
  const [loading, setLoading] = useState(true);
  const [userId, setUserId] = useState<string | null>(null);
  const [email, setEmail] = useState<string | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [teacher, setTeacher] = useState<Teacher | null>(null);
  const [admin, setAdmin] = useState<Admin | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        setUserId(null);
        setEmail(null);
        setProfile(null);
        setTeacher(null);
        setAdmin(null);
        return;
      }
      setUserId(user.id);
      setEmail(user.email ?? null);

      const { data: p } = await supabase.rpc("my_profile");
      const prof = (p as Profile | null) ?? null;
      setProfile(prof);

      if (prof?.role === "teacher") {
        const { data: t } = await supabase
          .from("teachers")
          .select("*")
          .eq("user_id", user.id)
          .maybeSingle();
        // fallback by email
        if (!t && user.email) {
          const { data: t2 } = await supabase
            .from("teachers")
            .select("*")
            .ilike("email", user.email)
            .maybeSingle();
          setTeacher((t2 as Teacher) ?? null);
        } else {
          setTeacher((t as Teacher) ?? null);
        }
        setAdmin(null);
      } else if (prof?.role === "admin" || prof?.role === "secondary_admin" || prof?.role === "super_admin") {
        const { data: a } = await supabase
          .from("admins")
          .select("*")
          .ilike("email", user.email ?? "")
          .maybeSingle();
        setAdmin((a as Admin) ?? null);
        setTeacher(null);
      } else {
        setTeacher(null);
        setAdmin(null);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
    const { data: sub } = supabase.auth.onAuthStateChange(() => {
      load();
    });
    return () => { sub.subscription.unsubscribe(); };
  }, [load]);

  const signOut = async () => {
    await supabase.auth.signOut();
    window.location.href = "/";
  };

  return { loading, userId, email, profile, teacher, admin, refresh: load, signOut };
}
