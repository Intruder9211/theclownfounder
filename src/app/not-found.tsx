import Link from "next/link";

export default function NotFound() {
  return (
    <main className="min-h-screen bg-[#09090b] text-[#fafafa] flex items-center justify-center p-6">
      <div className="max-w-sm text-center space-y-3">
        <h1 className="text-xl font-bold">Page not found</h1>
        <p className="text-xs text-[#a1a1aa]">The page you're looking for doesn't exist or was moved.</p>
        <Link href="/" className="inline-block text-xs text-indigo-400 underline">
          Back to home
        </Link>
      </div>
    </main>
  );
}
