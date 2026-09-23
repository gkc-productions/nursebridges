import Constants from "expo-constants";
import type { Session } from "@supabase/supabase-js";
import { requestJson } from "./request";

export const apiBaseUrl = String(Constants.expoConfig?.extra?.envTunnelBase ?? "https://api.nursebridges.com").replace(/\/$/, "");

export async function api<T>(session: Session, path: string, init: RequestInit = {}) {
  const headers = new Headers(init.headers);
  headers.set("Authorization", `Bearer ${session.access_token}`);
  headers.set("x-request-id", `care-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`);
  if (init.body) headers.set("Content-Type", "application/json");
  return requestJson<T>(`${apiBaseUrl}${path}`, { ...init, headers });
}
