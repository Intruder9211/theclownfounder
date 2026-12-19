import Link from "next/link";
import { getInviteInfo } from "@/app/actions/auth";
import { InviteForm } from "./InviteForm";

export const dynamic = "force-dynamic";
export const metadata = { title: "Client portal invitation", robots: { index: false, follow: false } };

export default async function InvitePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const info = await getInviteInfo(token);

  return (
    <main className="min-h-screen bg-[#0f0e0c] text-[#f7f2ea] flex items-center justify-center p-6">
      <div className="w-full max-w-md rounded-2xl bg-[#181614] border border-[#2f2a26] p-8 space-y-6">
        {info.valid ? (
          <>
            <div className="space-y-1">
              <div className="text-[10px] font-mono text-emerald-400 uppercase tracking-wider">Client portal</div>
              <h1 className="text-xl font-bold">Welcome{info.clientName ? `, ${info.clientName}` : ""}</h1>
              <p className="text-xs text-[#b3a899]">
                {info.companyName} invited you to their client portal. Choose a password to finish setting up your account.
              </p>
            </div>
            <InviteForm token={token} />
          </>
        ) : (
          <div className="space-y-3 text-center">
            <h1 className="text-xl font-bold">Invitation not valid</h1>
            <p className="text-xs text-[#b3a899]">
              This link has expired or was already used. Ask your account manager to send a new one.
            </p>
            <Link href="/" className="inline-block text-xs text-orange-400 underline">
              Go to sign in
            </Link>
          </div>
        )}
      </div>
    </main>
  );
}
