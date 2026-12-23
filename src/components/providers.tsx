"use client";

import { useState } from "react";
import { MutationCache, QueryCache, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { Toaster, toast } from "sonner";
import { ApiClientError } from "@/lib/api-client";

export function Providers({ children }: { children: React.ReactNode }) {
  const router = useRouter();

  const [queryClient] = useState(() => {
    const handleUnauthorized = (error: unknown) => {
      if (
        error instanceof ApiClientError &&
        error.status === 401 &&
        typeof window !== "undefined" &&
        !window.location.pathname.startsWith("/login") &&
        !window.location.pathname.startsWith("/register")
      ) {
        toast.error("Your session expired. Please sign in again.");
        router.push("/login");
      }
    };

    return new QueryClient({
      queryCache: new QueryCache({ onError: handleUnauthorized }),
      mutationCache: new MutationCache({ onError: handleUnauthorized }),
      defaultOptions: {
        queries: {
          staleTime: 15_000,
          refetchOnWindowFocus: true,
          retry: (failureCount, error) => {
            if (
              typeof error === "object" &&
              error !== null &&
              "status" in error &&
              ((error as { status: number }).status === 401 ||
                (error as { status: number }).status === 404)
            ) {
              return false;
            }
            return failureCount < 1;
          },
        },
      },
    });
  });

  return (
    <QueryClientProvider client={queryClient}>
      {children}
      <Toaster
        position="bottom-right"
        richColors
        closeButton
        toastOptions={{
          duration: 2800,
          className: "font-sans text-sm",
        }}
      />
    </QueryClientProvider>
  );
}
