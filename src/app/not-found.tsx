import Link from "next/link";

export default function NotFound() {
  return (
    <main className="min-h-screen bg-[#0f0e0c] text-[#f7f2ea] flex items-center justify-center p-6">
      <div className="w-full max-w-sm rounded-xl bg-[#181614] border border-[#2f2a26] p-8 text-center space-y-4">
        <div className="font-mono text-4xl font-bold text-orange-400">404</div>
        <h1 className="text-lg font-bold">Page not found</h1>
        <p className="text-xs text-[#b3a899] leading-relaxed">The page you&apos;re looking for doesn&apos;t exist or was moved.</p>
        <Link href="/" className="inline-block px-4 py-2 rounded-lg bg-[#211e1b] border border-[#2f2a26] hover:border-[#473f39] text-xs transition-colors">
          Back to home
        </Link>
      </div>
    </main>
  );
}
