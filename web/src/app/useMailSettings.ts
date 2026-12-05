import { useQuery } from "@tanstack/react-query";
import { api } from "../api/client";
import { unwrap } from "../api/unwrap";

/** The delivery mode is set for the whole deployment and is also readable before sign-in. */
export function useMailSettings(enabled = true) {
  return useQuery({
    queryKey: ["mail-settings"],
    queryFn: async () => unwrap(await api.GET("/api/v1/mail-settings")),
    enabled,
    staleTime: 60_000,
    retry: false,
  });
}
