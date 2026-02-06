import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api, type InsertConfig, type TestConnectionRequest } from "@shared/routes";

export function useConfig() {
  return useQuery({
    queryKey: [api.config.get.path],
    queryFn: async () => {
      const res = await fetch(api.config.get.path, { credentials: "include" });
      if (res.status === 404) return null;
      if (!res.ok) throw new Error("Failed to fetch config");
      return api.config.get.responses[200].parse(await res.json());
    },
  });
}

export function useUpdateConfig() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (data: InsertConfig) => {
      const res = await fetch(api.config.update.path, {
        method: api.config.update.method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
        credentials: "include",
      });
      if (!res.ok) throw new Error("Failed to update config");
      return api.config.update.responses[200].parse(await res.json());
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: [api.config.get.path] }),
  });
}

export function useTestConnection() {
  return useMutation({
    mutationFn: async (data: TestConnectionRequest) => {
      const res = await fetch(api.config.test.path, {
        method: api.config.test.method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
        credentials: "include",
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || "Falha no teste de conexão");
      return api.config.test.responses[200].parse(json);
    },
  });
}
