"use client";

import type { LoginInput, RegisterInput } from "@promptly/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ApiError, apiFetch } from "@/lib/api-client";
import { queryKeys } from "@/lib/query-keys";

export type AuthUser = {
  id: string;
  email: string;
  name: string;
  role: "user" | "admin";
};

type UserResponse = { user: AuthUser };

// Any component can call this: they all share one cached "who am I".
// Data is the user, or null when signed out. Real failures stay as errors.
export function useAuth() {
  return useQuery({
    queryKey: queryKeys.me,
    queryFn: async (): Promise<AuthUser | null> => {
      try {
        return (await apiFetch<UserResponse>("/auth/me")).user;
      } catch (error) {
        if (error instanceof ApiError && error.status === 401) return null;
        throw error;
      }
    },
    staleTime: 60_000,
  });
}

export function useLogin() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: LoginInput) => apiFetch<UserResponse>("/auth/login", { method: "POST", body: input }),
    onSuccess: ({ user }) => {
      queryClient.setQueryData(queryKeys.me, user);
    },
  });
}

export function useRegister() {
  const queryClient = useQueryClient();

  return useMutation({
    // Register does not log in, so do it right after.
    mutationFn: async (input: RegisterInput) => {
      await apiFetch("/auth/register", { method: "POST", body: input });

      return apiFetch<UserResponse>("/auth/login", {
        method: "POST",
        body: { email: input.email, password: input.password },
      });
    },
    onSuccess: ({ user }) => {
      queryClient.setQueryData(queryKeys.me, user);
    },
  });
}

export function useLogout() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: () => apiFetch("/auth/logout", { method: "POST" }),
    // Even if the request fails, forget everything about this user.
    onSettled: () => {
      queryClient.removeQueries({ predicate: (query) => query.queryKey[0] !== queryKeys.me[0] });
      queryClient.setQueryData(queryKeys.me, null);
    },
  });
}
