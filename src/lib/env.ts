import { ConfigurationError } from "./errors";

export type SupabaseConfig = {
  url: string;
  anonKey: string;
  serviceRoleKey: string | null;
};

function clean(value: string | undefined): string | null {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
}

const DEFAULT_GEMINI_MODEL = "gemini-3.8-flash";

/**
 * The Netlify environment still pins GEMINI_MODEL=gemini-flash-latest from the
 * previous setup. Treat that legacy alias (and an empty value) as the new
 * default so deployments pick up gemini-3.8-flash without changing Netlify env.
 */
export function getGeminiModel(): string {
  const configured = clean(process.env.GEMINI_MODEL);
  return !configured || configured === "gemini-flash-latest"
    ? DEFAULT_GEMINI_MODEL
    : configured;
}

const DEFAULT_TRANSCRIBE_MODELS = [
  "gemini-3.1-flash-lite",
  "gemini-flash-lite-latest",
  "gemini-3.5-flash",
] as const;

/**
 * Ordered models for voice-note transcription. Fast flash-lite models come
 * first so a short note usually finishes in a few seconds; override the first
 * model with GEMINI_TRANSCRIBE_MODEL without touching code.
 */
export function getTranscribeModels(): string[] {
  const preferred = clean(process.env.GEMINI_TRANSCRIBE_MODEL);
  const models = preferred
    ? [preferred, ...DEFAULT_TRANSCRIBE_MODELS]
    : [...DEFAULT_TRANSCRIBE_MODELS];
  return [...new Set(models)];
}

export function getSupabaseConfig(): SupabaseConfig | null {
  const url = clean(process.env.NEXT_PUBLIC_SUPABASE_URL);
  const anonKey = clean(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
  if (!url || !anonKey) return null;
  if (!/^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(url)) {
    return null;
  }
  return {
    url,
    anonKey,
    serviceRoleKey: clean(process.env.SUPABASE_SERVICE_ROLE_KEY),
  };
}

export function requireSupabaseConfig(): SupabaseConfig {
  const config = getSupabaseConfig();
  if (!config) {
    throw new ConfigurationError(
      "Supabase is not configured. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY.",
    );
  }
  return config;
}

export function requireSupabaseAdmin(): SupabaseConfig & { serviceRoleKey: string } {
  const config = requireSupabaseConfig();
  if (!config.serviceRoleKey) {
    throw new ConfigurationError(
      "SUPABASE_SERVICE_ROLE_KEY is required for this operation.",
    );
  }
  return { ...config, serviceRoleKey: config.serviceRoleKey };
}

export function getAnthropicConfig(): { apiKey: string; model: string } | null {
  const apiKey = clean(process.env.ANTHROPIC_API_KEY);
  if (!apiKey) return null;
  return {
    apiKey,
    model: clean(process.env.ANTHROPIC_MODEL) || "claude-sonnet-4-5",
  };
}

export function requireAnthropicConfig(): { apiKey: string; model: string } {
  const config = getAnthropicConfig();
  if (!config) {
    throw new ConfigurationError(
      "AI generation is not configured. Set ANTHROPIC_API_KEY on the server.",
    );
  }
  return config;
}

export function getGeminiConfig(): { apiKey: string; model: string } | null {
  const apiKey = clean(process.env.GEMINI_API_KEY);
  if (!apiKey) return null;
  return {
    apiKey,
    model: getGeminiModel(),
  };
}

export function requireGeminiConfig(): { apiKey: string; model: string } {
  const config = getGeminiConfig();
  if (!config) {
    throw new ConfigurationError(
      "AI generation is not configured. Set GEMINI_API_KEY on the server.",
    );
  }
  return config;
}

export function getAppUrl(): string {
  return (clean(process.env.APP_URL) || "http://localhost:3000").replace(/\/+$/, "");
}

export function getSalesEmail(): string | null {
  return clean(process.env.NEXT_PUBLIC_SALES_EMAIL);
}

export function getAIProviderId(): string {
  const explicit = clean(process.env.AI_PROVIDER)?.toLowerCase();
  if (explicit) return explicit;
  if (clean(process.env.GEMINI_API_KEY)) return "gemini";
  if (clean(process.env.ANTHROPIC_API_KEY)) return "anthropic";
  return "gemini";
}

export type ConfigurationStatus = {
  supabaseUrl: boolean;
  supabaseAnonKey: boolean;
  supabaseServiceRole: boolean;
  anthropicKey: boolean;
  geminiKey: boolean;
  aiKey: boolean;
  appUrl: string;
  model: string;
  provider: string;
  salesEmail: string | null;
};

/** Non-secret configuration summary, safe for the setup screen. */
export function getConfigurationStatus(): ConfigurationStatus {
  const provider = getAIProviderId();
  const anthropicKey = Boolean(clean(process.env.ANTHROPIC_API_KEY));
  const geminiKey = Boolean(clean(process.env.GEMINI_API_KEY));
  const model =
    provider === "gemini"
      ? getGeminiModel()
      : clean(process.env.ANTHROPIC_MODEL) || "claude-sonnet-4-5";
  return {
    supabaseUrl: Boolean(clean(process.env.NEXT_PUBLIC_SUPABASE_URL)),
    supabaseAnonKey: Boolean(clean(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY)),
    supabaseServiceRole: Boolean(clean(process.env.SUPABASE_SERVICE_ROLE_KEY)),
    anthropicKey,
    geminiKey,
    aiKey: provider === "gemini" ? geminiKey : anthropicKey,
    appUrl: getAppUrl(),
    model,
    provider,
    salesEmail: getSalesEmail(),
  };
}
