export default function Loading() {
  return (
    <main
      className="min-h-screen bg-[#09090b] text-[#fafafa] flex items-center justify-center p-6"
      role="status"
      aria-live="polite"
    >
      <div className="flex flex-col items-center gap-3 text-center">
        <div className="w-8 h-8 rounded-full border-2 border-[#27272a] border-t-indigo-500 animate-spin" />
        <p className="text-xs text-[#a1a1aa]">Loading your workspace…</p>
      </div>
    </main>
  );
}
