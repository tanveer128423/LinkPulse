"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api-client";
import type {
  AuthUser,
  InsightsResponse,
  LinkCategory,
  LinkDto,
  LinkQueryFilters,
  OverviewStats,
  PaginatedLinksResponse,
} from "@/types";

export const queryKeys = {
  me: ["auth", "me"] as const,
  overview: ["links", "overview"] as const,
  insights: ["insights"] as const,
  links: (filters: LinkQueryFilters) => ["links", "list", filters] as const,
};

export function useCurrentUser() {
  return useQuery({
    queryKey: queryKeys.me,
    queryFn: () => apiFetch<{ user: AuthUser }>("/api/v1/auth/me"),
    select: (data) => data.user,
  });
}

export function useOverview() {
  return useQuery({
    queryKey: queryKeys.overview,
    queryFn: () => apiFetch<OverviewStats>("/api/v1/links/overview"),
  });
}

export function useInsights() {
  return useQuery({
    queryKey: queryKeys.insights,
    queryFn: () => apiFetch<InsightsResponse>("/api/v1/insights"),
  });
}

export function useLinks(filters: LinkQueryFilters) {
  const params = new URLSearchParams();
  if (filters.search) params.set("search", filters.search);
  if (filters.status !== "all") params.set("status", filters.status);
  if (filters.expiringSoon) params.set("expiringSoon", "true");
  if (filters.neverOpened) params.set("neverOpened", "true");
  if (filters.category !== "all") params.set("category", filters.category);
  params.set("sortBy", filters.sortBy);
  params.set("sortOrder", filters.sortOrder);
  params.set("page", String(filters.page));
  params.set("limit", String(filters.limit));

  return useQuery({
    queryKey: queryKeys.links(filters),
    queryFn: () => apiFetch<PaginatedLinksResponse>(`/api/v1/links?${params.toString()}`),
    placeholderData: (prev) => prev,
  });
}

export function useCreateLink() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: {
      originalUrl: string;
      title?: string | null;
      category?: LinkCategory | null;
      expiresAt?: string | null;
    }) =>
      apiFetch<LinkDto>("/api/v1/links", {
        method: "POST",
        body: JSON.stringify(payload),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["links"] });
      queryClient.invalidateQueries({ queryKey: queryKeys.insights });
    },
  });
}

export function useUpdateLink() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: string;
      payload: {
        originalUrl?: string;
        title?: string | null;
        category?: LinkCategory | null;
        expiresAt?: string | null;
      };
    }) =>
      apiFetch<LinkDto>(`/api/v1/links/${id}`, {
        method: "PATCH",
        body: JSON.stringify(payload),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["links"] });
      queryClient.invalidateQueries({ queryKey: queryKeys.insights });
    },
  });
}

export function useDeleteLink() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      apiFetch<{ ok: true; id: string }>(`/api/v1/links/${id}`, {
        method: "DELETE",
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["links"] });
      queryClient.invalidateQueries({ queryKey: queryKeys.insights });
    },
  });
}
