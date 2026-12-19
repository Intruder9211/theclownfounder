export default function Loading() {
  return (
    <main
      className="min-h-screen bg-[#0f0e0c] text-[#f7f2ea] flex items-center justify-center p-6"
      role="status"
      aria-live="polite"
    >
      <div className="flex flex-col items-center gap-3 text-center">
        <div className="w-8 h-8 rounded-full border-2 border-[#2f2a26] border-t-orange-500 animate-spin" />
        <p className="text-xs text-[#b3a899]">Loading your workspace…</p>
      </div>
    </main>
  );
}
