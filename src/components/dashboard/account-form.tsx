"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Loader2, Mail } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ClientApiError, parseApiError } from "@/lib/client-api";
import type { Dictionary } from "@/lib/i18n/dictionaries/ar";

export function AccountForm({
  dict,
  initialName,
  email,
}: {
  dict: Dictionary;
  initialName: string;
  email: string;
}) {
  const router = useRouter();
  const [name, setName] = useState(initialName);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const dirty = name.trim() !== initialName.trim();

  async function save() {
    if (!name.trim() || pending) return;
    setPending(true);
    setError(null);
    try {
      const response = await fetch("/api/account", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ full_name: name.trim() }),
      });
      if (!response.ok) throw await parseApiError(response);
      toast.success(dict.dashboard.saved);
      router.refresh();
    } catch (caught) {
      if (caught instanceof ClientApiError) {
        const messages = dict.errors as Record<string, string>;
        setError(messages[caught.code] ?? caught.message);
      } else {
        setError(dict.common.unexpectedError);
      }
    } finally {
      setPending(false);
    }
  }

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        void save();
      }}
      className="space-y-4"
    >
      <div className="space-y-1.5">
        <Label htmlFor="account-name">{dict.auth.name}</Label>
        <Input
          id="account-name"
          value={name}
          onChange={(event) => setName(event.target.value.slice(0, 120))}
          maxLength={120}
          autoComplete="name"
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="account-email">{dict.common.email}</Label>
        <div className="relative">
          <Input
            id="account-email"
            value={email}
            readOnly
            disabled
            dir="ltr"
            className="pe-10 text-start"
          />
          <Mail
            className="pointer-events-none absolute end-3.5 top-1/2 size-4 -translate-y-1/2 text-muted"
            aria-hidden="true"
          />
        </div>
        <p className="text-[11px] text-muted">{dict.dashboard.emailReadonly}</p>
      </div>
      {error ? (
        <p role="alert" className="rounded-xl bg-danger-soft px-3 py-2 text-[12px] text-danger">
          {error}
        </p>
      ) : null}
      <div className="flex items-center gap-2 pt-1">
        <Button type="submit" disabled={pending || !dirty || !name.trim()}>
          {pending ? (
            <Loader2 className="animate-spin" aria-hidden="true" />
          ) : (
            <Check aria-hidden="true" />
          )}
          {dict.common.save}
        </Button>
        {dirty ? (
          <Button
            type="button"
            variant="ghost"
            onClick={() => {
              setName(initialName);
              setError(null);
            }}
          >
            {dict.common.cancel}
          </Button>
        ) : null}
      </div>
    </form>
  );
}
