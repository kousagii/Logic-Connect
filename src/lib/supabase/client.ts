import { createBrowserClient } from "@supabase/ssr";
import type { Database } from "./database";
import { supabaseConfig } from "./config";
let client: ReturnType<typeof createBrowserClient<Database>> | null = null;
export function browserSupabase() {
  const config = supabaseConfig();
  if (!config) return null;
  client ??= createBrowserClient<Database>(config.url, config.key);
  return client;
}
