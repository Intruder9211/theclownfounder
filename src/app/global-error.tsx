"use client";

// Last-resort boundary: replaces the root layout, so it must render its own <html>/<body>.
export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="en">
      <body style={{ background: "#09090b", color: "#fafafa", fontFamily: "system-ui, sans-serif", display: "flex", minHeight: "100vh", alignItems: "center", justifyContent: "center" }}>
        <div style={{ textAlign: "center", maxWidth: 360 }}>
          <h1 style={{ fontSize: 20 }}>Something went wrong</h1>
          <p style={{ fontSize: 12, color: "#a1a1aa" }}>{error.digest ? `Reference: ${error.digest}` : "Please try again."}</p>
          <button onClick={reset} style={{ marginTop: 12, padding: "8px 16px", borderRadius: 8, background: "#4f46e5", color: "#fff", border: 0, cursor: "pointer" }}>
            Try again
          </button>
        </div>
      </body>
    </html>
  );
}
