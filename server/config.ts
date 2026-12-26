import "dotenv/config";

function cleanEnv(val: string | undefined): string {
  const trimmed = (val ?? "").trim();
  if (!trimmed || trimmed.includes("your-")) return "";
  return trimmed;
}

export const serverConfig = {
  port: Number(process.env.PORT || 3001),
  authSecret:
    cleanEnv(process.env.AUTH_SECRET) || "mediavault-v2-dev-secret-change-in-prod",
  tmdbApiKey: cleanEnv(process.env.TMDB_API_KEY) || cleanEnv(process.env.VITE_TMDB_API_KEY),
  rawgApiKey: cleanEnv(process.env.RAWG_API_KEY) || cleanEnv(process.env.VITE_RAWG_API_KEY),
  omdbApiKey: cleanEnv(process.env.OMDB_API_KEY) || cleanEnv(process.env.VITE_OMDB_API_KEY),
  supabaseUrl: cleanEnv(process.env.SUPABASE_URL) || cleanEnv(process.env.VITE_SUPABASE_URL),
  supabaseAnonKey:
    cleanEnv(process.env.SUPABASE_ANON_KEY) || cleanEnv(process.env.VITE_SUPABASE_ANON_KEY),
  supabaseServiceRoleKey: cleanEnv(process.env.SUPABASE_SERVICE_ROLE_KEY),
};

export const hasTmdb = Boolean(serverConfig.tmdbApiKey);
export const hasRawg = Boolean(serverConfig.rawgApiKey);
export const hasOmdb = Boolean(serverConfig.omdbApiKey);
export const hasSupabase =
  Boolean(serverConfig.supabaseUrl) &&
  Boolean(serverConfig.supabaseAnonKey || serverConfig.supabaseServiceRoleKey);
