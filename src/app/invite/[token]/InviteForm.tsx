"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { acceptInvite } from "@/app/actions/auth";

export function InviteForm({ token }: { token: string }) {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError("");
    if (password !== confirm) {
      setError("Passwords don't match.");
      return;
    }
    setBusy(true);
    try {
      const res = await acceptInvite({ token, password });
      if (res.ok) {
        router.push(res.redirectTo);
        router.refresh();
      } else {
        setError(res.error);
      }
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  const input =
    "w-full px-4 py-3 rounded-xl bg-[#0f0e0c] border border-[#2f2a26] text-xs text-[#f7f2ea] focus:outline-hidden focus:border-emerald-500 transition-colors";

  return (
    <form onSubmit={submit} className="space-y-4">
      {error && <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-xs text-red-300">{error}</div>}
      <div className="space-y-1.5">
        <label htmlFor="pw" className="text-xs font-mono text-[#b3a899]">Password (min. 10 characters)</label>
        <input id="pw" type="password" required minLength={10} maxLength={128} autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} className={input} />
      </div>
      <div className="space-y-1.5">
        <label htmlFor="pw2" className="text-xs font-mono text-[#b3a899]">Confirm password</label>
        <input id="pw2" type="password" required minLength={10} maxLength={128} autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} className={input} />
      </div>
      <button
        type="submit"
        disabled={busy}
        className="w-full py-3 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs rounded-xl transition-all cursor-pointer disabled:opacity-50"
      >
        {busy ? "Setting up..." : "Create my account"}
      </button>
    </form>
  );
}
