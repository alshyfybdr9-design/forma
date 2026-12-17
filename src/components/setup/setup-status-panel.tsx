"use client";

import { useState } from "react";
import {
  AlertCircle,
  Check,
  CircleDashed,
  Database,
  KeyRound,
  Loader2,
  RefreshCw,
  ServerCog,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import type { Dictionary } from "@/lib/i18n/dictionaries/ar";
import type { Locale } from "@/lib/i18n/config";
import type { SetupStatus } from "@/lib/setup/status";
import { formatDateTime } from "@/lib/format";

export function SetupStatusPanel({
  initial,
  dict,
  locale,
}: {
  initial: SetupStatus;
  dict: Dictionary;
  locale: Locale;
}) {
  const [status, setStatus] = useState(initial);
  const [pending, setPending] = useState(false);

  async function recheck() {
    setPending(true);
    try {
      const response = await fetch("/api/setup/status", { cache: "no-store" });
      if (response.ok) setStatus((await response.json()) as SetupStatus);
    } catch {
      // Keep the previous status on network failure.
    } finally {
      setPending(false);
    }
  }

  const { configuration } = status;
  const aiKeyName =
    configuration.provider === "anthropic" ? "ANTHROPIC_API_KEY" : "GEMINI_API_KEY";
  const envRows = [
    {
      key: "NEXT_PUBLIC_SUPABASE_URL",
      ready: configuration.supabaseUrl,
      secret: false,
      value: configuration.supabaseUrl ? "••••.supabase.co" : "",
    },
    {
      key: "NEXT_PUBLIC_SUPABASE_ANON_KEY",
      ready: configuration.supabaseAnonKey,
      secret: true,
      value: "",
    },
    {
      key: "SUPABASE_SERVICE_ROLE_KEY",
      ready: configuration.supabaseServiceRole,
      secret: true,
      value: "",
    },
    {
      key: aiKeyName,
      ready: configuration.aiKey,
      secret: true,
      value: "",
    },
    {
      key: "APP_URL",
      ready: Boolean(configuration.appUrl),
      secret: false,
      value: configuration.appUrl,
    },
  ];

  const readyCount = envRows.filter((row) => row.ready).length;

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-line bg-surface">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4">
          <div className="flex items-center gap-2.5">
            <span className="grid size-7 place-items-center rounded-full bg-ink/[0.05]">
              <KeyRound className="size-3.5" aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-[13px] font-medium">{dict.setup.envTitle}</h2>
              <p className="text-[11px] text-muted">{dict.setup.envBody}</p>
            </div>
          </div>
          <Badge variant={readyCount === envRows.length ? "success" : "outline"}>
            {readyCount} / {envRows.length}
          </Badge>
        </div>
        <ul className="divide-y divide-line">
          {envRows.map((row) => (
            <li key={row.key} className="flex items-center justify-between gap-3 px-5 py-2.5">
              <div className="min-w-0">
                <code className="block truncate text-[11.5px] font-medium" dir="ltr">
                  {row.key}
                </code>
                {row.value ? (
                  <span className="mt-0.5 block truncate text-[10.5px] text-muted" dir="ltr">
                    {row.value}
                  </span>
                ) : row.secret && row.ready ? (
                  <span className="mt-0.5 block text-[10.5px] text-muted">
                    ••••••••••••••••
                  </span>
                ) : null}
              </div>
              <span
                className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[10px] ${
                  row.ready
                    ? "bg-success/10 text-success"
                    : "bg-danger-soft text-danger"
                }`}
              >
                {row.ready ? (
                  <Check className="size-3" aria-hidden="true" />
                ) : (
                  <AlertCircle className="size-3" aria-hidden="true" />
                )}
                {row.ready ? dict.setup.statusReady : dict.setup.statusMissing}
              </span>
            </li>
          ))}
        </ul>
        {readyCount < envRows.length ? (
          <p className="border-t border-line px-5 py-3 text-[11px] leading-relaxed text-muted">
            {dict.setup.envMissing}
          </p>
        ) : null}
      </div>

      <div className="rounded-2xl border border-line bg-surface">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4">
          <div className="flex items-center gap-2.5">
            <span className="grid size-7 place-items-center rounded-full bg-ink/[0.05]">
              <Database className="size-3.5" aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-[13px] font-medium">{dict.setup.databaseTitle}</h2>
              <p className="text-[11px] text-muted">{dict.setup.databaseBody}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Badge
              variant={
                status.database === "ready"
                  ? "success"
                  : status.database === "error"
                    ? "danger"
                    : "outline"
              }
            >
              {status.database === "ready" ? (
                <Check className="size-3" aria-hidden="true" />
              ) : status.database === "error" ? (
                <AlertCircle className="size-3" aria-hidden="true" />
              ) : (
                <CircleDashed className="size-3" aria-hidden="true" />
              )}
              {status.database === "ready"
                ? dict.setup.statusReady
                : status.database === "error"
                  ? dict.setup.statusError
                  : dict.setup.statusUnchecked}
            </Badge>
            <Button size="sm" variant="outline" onClick={() => void recheck()} disabled={pending}>
              {pending ? (
                <Loader2 className="animate-spin" aria-hidden="true" />
              ) : (
                <RefreshCw aria-hidden="true" />
              )}
              {dict.setup.checkConnection}
            </Button>
          </div>
        </div>
        <div className="flex items-start gap-2.5 px-5 py-4">
          <ServerCog className="mt-0.5 size-4 shrink-0 text-muted" aria-hidden="true" />
          <div>
            <p className="text-[12px] leading-relaxed">
              {status.database === "ready"
                ? dict.setup.connectionOk
                : status.database === "error"
                  ? dict.setup.schemaError
                  : dict.setup.connectionFailed}
            </p>
            <p className="mt-1 text-[10.5px] text-muted">
              {dict.setup.checkedAt}: {formatDateTime(status.checkedAt, locale)} ·{" "}
              {dict.setup.statusUnchecked}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
