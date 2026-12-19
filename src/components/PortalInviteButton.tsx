"use client";

import React, { useState } from "react";
import { KeyRound, Copy, Check } from "lucide-react";
import { createClientInvite } from "@/app/actions/auth";

interface Props {
  clientId: string;
  hasPortalAccess: boolean;
}

/** Founder-side: creates a one-time, 7-day link the client uses to set their portal password. */
export function PortalInviteButton({ clientId, hasPortalAccess }: Props) {
  const [link, setLink] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);

  if (hasPortalAccess) {
    return (
      <span className="px-2.5 py-1 rounded bg-emerald-500/10 text-[11px] text-emerald-400 font-mono border border-emerald-500/20">
        Portal access active
      </span>
    );
  }

  const generate = async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await createClientInvite(clientId);
      if (res.ok) setLink(`${window.location.origin}${res.path}`);
      else setError(res.error);
    } catch {
      setError("Could not create invite.");
    } finally {
      setBusy(false);
    }
  };

  const copy = async () => {
    if (!link) return;
    await navigator.clipboard.writeText(link);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div className="flex flex-col items-end gap-1.5">
      {!link ? (
        <button
          onClick={generate}
          disabled={busy}
          className="px-3 py-1.5 rounded bg-[#18181b] hover:bg-[#27272a] text-[#d4d4d8] font-medium text-xs border border-[#27272a] transition-all flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
        >
          <KeyRound size={13} />
          <span>{busy ? "Creating…" : "Invite to client portal"}</span>
        </button>
      ) : (
        <div className="flex items-center gap-2 max-w-xs">
          <input
            readOnly
            value={link}
            onFocus={(e) => e.currentTarget.select()}
            className="flex-1 min-w-0 px-2 py-1.5 rounded bg-[#09090b] border border-[#27272a] text-[10px] text-[#a1a1aa] font-mono"
          />
          <button onClick={copy} className="p-1.5 rounded bg-indigo-600 hover:bg-indigo-500 text-white cursor-pointer" aria-label="Copy invite link">
            {copied ? <Check size={13} /> : <Copy size={13} />}
          </button>
        </div>
      )}
      {link && <span className="text-[10px] text-[#71717a]">One-time link, valid 7 days. Send it to the client yourself.</span>}
      {error && <span className="text-[10px] text-red-400">{error}</span>}
    </div>
  );
}
