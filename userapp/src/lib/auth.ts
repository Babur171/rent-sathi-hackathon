"use client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { MeResponse } from "@rentsathi/shared";
import type { FieldValues, Path, UseFormSetError } from "react-hook-form";
import { api, ApiRequestError } from "./api";

/** Current user, or null when signed out. Source of truth is the server session. */
export function useMe() {
  return useQuery({
    queryKey: ["me"],
    retry: false,
    staleTime: 60_000,
    queryFn: async () => {
      try {
        return await api<MeResponse>("/me");
      } catch (e) {
        if (e instanceof ApiRequestError && e.status === 401) return null;
        throw e;
      }
    },
  });
}

export function useRefreshMe() {
  const qc = useQueryClient();
  return () => qc.invalidateQueries({ queryKey: ["me"] });
}

/** Copies server field errors onto the form; returns the general message. */
export function applyServerErrors<T extends FieldValues>(e: unknown, setError: UseFormSetError<T>): string {
  if (e instanceof ApiRequestError) {
    for (const [field, msgs] of Object.entries(e.body?.fieldErrors ?? {})) {
      setError(field as Path<T>, { message: msgs[0] });
    }
    return e.body?.message ?? e.message;
  }
  return "Network error. Check your connection and retry.";
}

/** Only allow same-site relative redirects after sign-in. */
export function safeNext(next: string | null) {
  return next && next.startsWith("/") && !next.startsWith("//") ? next : "/";
}
