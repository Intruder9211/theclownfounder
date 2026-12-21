"use client";

import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { 
  ArrowRight, 
  Play, 
  X,
  Menu
} from "lucide-react";
import { ClownAiLogoMark } from "./components/ClownAiLogoMark";
import { ThemeToggle } from "@/components/ThemeToggle";
import { signIn, signUp, startDemo } from "@/app/actions/auth";

// Intersection Observer Scroll Reveal Wrapper
function ScrollReveal({ children, className = "", delay = 0 }: { children: React.ReactNode; className?: string; delay?: number }) {
  const [isVisible, setIsVisible] = useState(false);
  const domRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          setIsVisible(true);
        }
      });
    }, { threshold: 0.15 });

    if (domRef.current) {
      observer.observe(domRef.current);
    }
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={domRef}
      className={`transition-all duration-700 ease-out transform ${
        isVisible ? "opacity-100 translate-y-0 scale-100" : "opacity-0 translate-y-8 scale-95"
      } ${className}`}
      style={{ transitionDelay: `${delay}ms` }}
    >
      {children}
    </div>
  );
}

// Continuous Moving Starfield Loop Component
function StarfieldBackground() {
  const [starsLayer1, setStarsLayer1] = useState<Array<{ id: number; top: number; left: number; size: number; duration: number; delay: number }>>([]);
  const [starsLayer2, setStarsLayer2] = useState<Array<{ id: number; top: number; left: number; size: number; duration: number; delay: number }>>([]);

  useEffect(() => {
    const layer1 = Array.from({ length: 45 }).map((_, i) => ({
      id: i,
      top: Math.random() * 150 - 20,
      left: Math.random() * 130 - 15,
      size: Math.random() * 2 + 1.5,
      duration: Math.random() * 3 + 2,
      delay: Math.random() * 4
    }));
    const layer2 = Array.from({ length: 45 }).map((_, i) => ({
      id: i + 100,
      top: Math.random() * 150 - 20,
      left: Math.random() * 130 - 15,
      size: Math.random() * 1.5 + 0.8,
      duration: Math.random() * 4 + 3,
      delay: Math.random() * 5
    }));
    setStarsLayer1(layer1);
    setStarsLayer2(layer2);
  }, []);

  return (
    <div className="fixed inset-0 pointer-events-none overflow-hidden z-0">
      {/* Ambient background glow halos */}
      <div className="ambient-light-beam -top-40 left-1/4"></div>
      <div className="ambient-light-beam top-1/2 -right-40" style={{ animationDelay: '-7s' }}></div>

      {/* Layer 1 - Faster Drift */}
      <div className="star-container-loop" style={{ '--drift-speed': '30s' } as React.CSSProperties}>
        {starsLayer1.map((star) => (
          <div
            key={star.id}
            className="star-particle"
            style={{
              top: `${star.top}%`,
              left: `${star.left}%`,
              width: `${star.size}px`,
              height: `${star.size}px`,
              '--twinkle-duration': `${star.duration}s`,
              '--twinkle-delay': `${star.delay}s`
            } as React.CSSProperties}
          />
        ))}
      </div>

      {/* Layer 2 - Slower Parallax Drift */}
      <div className="star-container-loop" style={{ '--drift-speed': '55s', animationDelay: '-12s' } as React.CSSProperties}>
        {starsLayer2.map((star) => (
          <div
            key={star.id}
            className="star-particle opacity-70"
            style={{
              top: `${star.top}%`,
              left: `${star.left}%`,
              width: `${star.size}px`,
              height: `${star.size}px`,
              '--twinkle-duration': `${star.duration}s`,
              '--twinkle-delay': `${star.delay}s`
            } as React.CSSProperties}
          />
        ))}
      </div>
    </div>
  );
}

// Travelling Floating AI Robot Mascot Guide
function ScrollingFloatingMascot({ onOpenAuth }: { onOpenAuth: () => void }) {
  const [activeSection, setActiveSection] = useState<{ id: string; label: string; icon: string }>({
    id: "problem",
    label: "AUDITING TAX",
    icon: "🔍"
  });
  const [scrollPercent, setScrollPercent] = useState(0);

  useEffect(() => {
    const handleScroll = () => {
      const totalHeight = document.documentElement.scrollHeight - window.innerHeight;
      if (totalHeight > 0) {
        const currentProgress = (window.scrollY / totalHeight) * 100;
        setScrollPercent(currentProgress);
      }

      const sections = [
        { id: "problem", label: "AUDITING TAX", icon: "🔍" },
        { id: "how-it-works", label: "COMPILING LOOPS", icon: "⚡" },
        { id: "team", label: "SYNCING UNITS", icon: "🤖" },
        { id: "brief", label: "MORNING BRIEF", icon: "📊" },
        { id: "walkthrough", label: "STEPPING THRU", icon: "🚀" },
        { id: "reviews", label: "VERIFYING PASS", icon: "✓" },
        { id: "trust", label: "ENCRYPTING DATA", icon: "🔒" },
        { id: "cta", label: "LAUNCH DASHBOARD", icon: "✨" }
      ];

      for (let i = sections.length - 1; i >= 0; i--) {
        const el = document.getElementById(sections[i].id);
        if (el) {
          const rect = el.getBoundingClientRect();
          if (rect.top <= window.innerHeight * 0.6) {
            setActiveSection(sections[i]);
            break;
          }
        }
      }
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  if (scrollPercent < 12) return null;

  return (
    <div 
      className="fixed z-40 bottom-8 right-6 md:right-10 flex flex-col items-end gap-2 transition-all duration-300 pointer-events-auto group cursor-pointer"
      onClick={onOpenAuth}
    >
      {/* Floating Speech / Status Pill */}
      <div className="px-3 py-1.5 rounded-full bg-[#181614]/95 border border-[#2f2a26] hover:border-orange-500/50 backdrop-blur-md shadow-[0_0_20px_rgba(249, 115, 22,0.3)] flex items-center gap-2 group-hover:scale-105 transition-all">
        <span className="text-xs">{activeSection.icon}</span>
        <span className="font-mono text-[10px] font-bold text-orange-300 uppercase tracking-wider">
          {activeSection.label}
        </span>
        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping"></span>
      </div>

      {/* Travelling AI Robot Mascot Character Body */}
      <div className="relative w-12 h-12 rounded-xl bg-[#0f0e0c] border-2 border-orange-500/70 shadow-[0_0_25px_rgba(249, 115, 22,0.4)] flex items-center justify-center animate-bot-bob overflow-hidden group-hover:border-orange-400">
        {/* Pulsing thruster light underneath */}
        <div className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-6 h-1.5 bg-orange-400 blur-xs rounded-full animate-pulse"></div>

        {/* Visor scan beam */}
        <div className="absolute inset-x-0 h-0.5 bg-orange-400 shadow-[0_0_8px_#f97316] animate-laser-scan"></div>

        {/* Robot Face & Eyes */}
        <div className="flex gap-1.5 items-center z-10">
          <div className="w-2 h-2 rounded-full bg-orange-400 shadow-[0_0_6px_#f97316] animate-pulse"></div>
          <div className="w-2 h-2 rounded-full bg-emerald-400 shadow-[0_0_6px_#10b981]"></div>
        </div>
      </div>
    </div>
  );
}

// Compact AI Scan Bot SVG Character
function MiniScanBot({ status = "ACTIVE SCAN" }: { status?: string }) {
  return (
    <div className="relative inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#181614] border border-orange-500/40 shadow-[0_0_15px_rgba(249, 115, 22,0.2)] animate-bot-bob">
      {/* Radar pulse ring */}
      <div className="absolute -inset-1 rounded-full border border-orange-500/30 animate-radar-pulse pointer-events-none"></div>

      {/* SVG Robot Visor */}
      <div className="relative w-7 h-7 rounded-md bg-[#0f0e0c] border border-orange-400/60 flex items-center justify-center overflow-hidden shrink-0 shadow-inner">
        {/* Laser scan line */}
        <div className="absolute inset-x-0 h-0.5 bg-orange-400 shadow-[0_0_8px_#f97316] animate-laser-scan"></div>
        {/* Robot Visor Eye Dots */}
        <div className="flex gap-1 items-center z-10">
          <div className="w-1.5 h-1.5 rounded-full bg-orange-400 animate-ping"></div>
          <div className="w-1.5 h-1.5 rounded-full bg-emerald-400"></div>
        </div>
      </div>

      {/* Status Label */}
      <span className="font-mono text-[10px] font-bold text-orange-300 uppercase tracking-wider">{status}</span>
    </div>
  );
}

// Compact AI Code Bot Character
function MiniCodeBot() {
  return (
    <div className="relative inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#181614] border border-blue-500/40 shadow-[0_0_15px_rgba(59,130,246,0.2)] animate-bot-bob">
      {/* Satellite orbit ring */}
      <div className="absolute -inset-1.5 rounded-lg border border-dashed border-blue-400/30 animate-orbit-spin pointer-events-none"></div>

      <div className="w-7 h-7 rounded bg-[#0f0e0c] border border-blue-400/60 flex items-center justify-center text-blue-400 font-mono text-xs shadow-inner">
        &gt;_
      </div>
      <div className="flex flex-col text-left">
        <span className="font-mono text-[9px] text-blue-400 font-bold uppercase">CODE UNIT BOT</span>
        <span className="text-[10px] text-[#f7f2ea] font-mono">PR #8402 Ready</span>
      </div>
    </div>
  );
}

// Compact AI Finance Bot Character
function MiniFinanceBot() {
  return (
    <div className="relative inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#181614] border border-emerald-500/40 shadow-[0_0_15px_rgba(16,185,129,0.2)] animate-bot-bob">
      <div className="w-7 h-7 rounded bg-[#0f0e0c] border border-emerald-400/60 flex items-center justify-center text-emerald-400 font-mono text-xs font-bold shadow-inner">
        $
      </div>
      <div className="flex flex-col text-left">
        <span className="font-mono text-[9px] text-emerald-400 font-bold uppercase">FINANCE BOT</span>
        <span className="text-[10px] text-[#f7f2ea] font-mono">94% Net Margin</span>
      </div>
    </div>
  );
}

export default function LandingPage() {
  const router = useRouter();
  const [activeWtStep, setActiveWtStep] = useState(0);
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [authMode, setAuthMode] = useState<"signup" | "signin">("signup");
  const [authEmail, setAuthEmail] = useState("");
  const [authPassword, setAuthPassword] = useState("");
  const [authCompany, setAuthCompany] = useState("");
  const [authError, setAuthError] = useState("");
  const [isAuthenticating, setIsAuthenticating] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [approvedPreview, setApprovedPreview] = useState(false);

  // proxy.ts sends signed-out visitors here as /?auth=signin
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("auth") === "signin") {
      setAuthMode("signin");
      setShowAuthModal(true);
    }
  }, []);

  const handleOpenAuth = (mode: "signup" | "signin") => {
    setAuthMode(mode);
    setAuthError("");
    setShowAuthModal(true);
  };

  // Real authentication: the server checks the password and sets a signed, httpOnly session cookie.
  // Nothing about identity is stored in (or trusted from) the browser.
  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError("");
    setIsAuthenticating(true);
    try {
      const result =
        authMode === "signin"
          ? await signIn({ email: authEmail, password: authPassword })
          : await signUp({ email: authEmail, password: authPassword, company: authCompany });
      if (result.ok) {
        router.push(result.redirectTo);
        router.refresh();
      } else {
        setAuthError(result.error);
      }
    } catch {
      setAuthError("Something went wrong. Please try again.");
    } finally {
      setIsAuthenticating(false);
    }
  };

  const handleStartDemo = async () => {
    setIsAuthenticating(true);
    try {
      const result = await startDemo();
      if (result.ok) {
        router.push(result.redirectTo);
        router.refresh();
      } else {
        setAuthError(result.error);
        setShowAuthModal(true);
      }
    } catch {
      setAuthError("Couldn't start the demo. Please try again.");
      setShowAuthModal(true);
    } finally {
      setIsAuthenticating(false);
    }
  };


  const stepsData = [
    {
      num: "01",
      title: "Inbound Client Request",
      tag: "INBOUND TRIGGER",
      body: "Client (Acme Corp) emails: 'We need custom OAuth SAML single sign-on integration by next Friday for enterprise rollout.'",
      status: "Event Received"
    },
    {
      num: "02",
      title: "Scope & Impact Calculation",
      tag: "DEPARTMENTS COLLABORATING",
      body: "Engineering checks codebase (14 hrs effort). Finance calculates margin ($4,500 quote yields 94% net margin).",
      status: "Analysis Complete"
    },
    {
      num: "03",
      title: "Change Order Generated",
      tag: "FINANCE & LEGAL UNIT",
      body: "A standard enterprise Change Order addendum is drafted automatically with 14-day SLA and milestone payment terms.",
      status: "Draft Ready"
    },
    {
      num: "04",
      title: "Founder 1-Click Approval",
      tag: "FOUNDER DECISION POINT",
      body: "Founder receives mobile notification: 'Approve $4,500 SAML Change Order for Acme Corp?' Founder taps Approve.",
      status: "Authorized"
    },
    {
      num: "05",
      title: "Execution & Settlement",
      tag: "AUTOMATED EXECUTION",
      body: "Live email response dispatched via Resend API. GitHub PR #8402 and Stripe Change Order recorded directly into company audit logs.",
      status: "Executed"
    }
  ];

  return (
    <div className="landing relative min-h-screen bg-[#0f0e0c] text-[#f7f2ea] font-sans antialiased selection:bg-orange-500/30 selection:text-orange-200 overflow-x-hidden">
      
      {/* Continuous Starfield Loop Background */}
      <StarfieldBackground />

      {/* Travelling Floating AI Robot Mascot Guide (Section 2 to End) */}
      <ScrollingFloatingMascot onOpenAuth={() => handleOpenAuth("signup")} />

      {/* 1. SINGLE-LINE HIGH-VISIBILITY NAVIGATION */}
      <header className="fixed top-0 left-0 right-0 z-50 bg-[#0f0e0c]/90 backdrop-blur-lg border-b border-[#2f2a26] transition-all duration-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-20 flex items-center justify-between gap-4 flex-nowrap">
          
          {/* Logo with Clown AI Emblem */}
          <Link href="/" className="flex items-center gap-3 shrink-0 group">
            <ClownAiLogoMark />
            <span className="font-bold text-sm sm:text-base md:text-lg tracking-tight text-[#f7f2ea]">clownfounder</span>
          </Link>

          {/* Single-line Desktop Links */}
          <nav className="hidden lg:flex items-center gap-5 xl:gap-7 text-xs xl:text-sm font-medium text-[#dcd3c4] whitespace-nowrap flex-nowrap">
            <a href="#problem" className="hover:text-white transition-colors hover:scale-105">Why clownfounder</a>
            <a href="#how-it-works" className="hover:text-white transition-colors hover:scale-105">How it Works</a>
            <a href="#team" className="hover:text-white transition-colors hover:scale-105">Executive Team</a>
            <a href="#brief" className="hover:text-white transition-colors hover:scale-105">Morning Brief</a>
            <a href="#walkthrough" className="hover:text-white transition-colors hover:scale-105">Walkthrough</a>
            <a href="#trust" className="hover:text-white transition-colors hover:scale-105">Security</a>
          </nav>

          {/* Auth Actions (Strictly Single Line) */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0 whitespace-nowrap">
            <div className="hidden min-[420px]:block"><ThemeToggle /></div>
            <button
              type="button"
              aria-label={mobileNavOpen ? "Close menu" : "Open menu"}
              aria-expanded={mobileNavOpen}
              onClick={() => setMobileNavOpen((o) => !o)}
              className="lg:hidden p-2 rounded-md text-[#e9e2d6] hover:bg-[#211e1b] transition-colors"
            >
              {mobileNavOpen ? <X size={18} /> : <Menu size={18} />}
            </button>
            <button 
              onClick={() => handleOpenAuth("signin")} 
              className="text-xs sm:text-sm font-semibold text-[#e9e2d6] hover:text-white px-3 py-2 rounded-md hover:bg-[#211e1b] transition-all hover:scale-105"
            >
              Sign In
            </button>
            <button 
              onClick={() => handleOpenAuth("signup")} 
              className="btn-primary text-xs sm:text-sm font-semibold px-3.5 sm:px-4 py-2 rounded-md flex items-center gap-1.5 cursor-pointer"
            >
              <span>Sign Up Free</span>
              <ArrowRight size={14} />
            </button>
          </div>
        </div>
        {mobileNavOpen && (
          <nav className="lg:hidden border-t border-[#2f2a26] bg-[#0f0e0c]/95 px-4 py-3 flex flex-col text-sm font-medium text-[#dcd3c4]" aria-label="Mobile">
            {[
              ["#problem", "Why clownfounder"],
              ["#how-it-works", "How it Works"],
              ["#team", "Executive Team"],
              ["#brief", "Morning Brief"],
              ["#walkthrough", "Walkthrough"],
              ["#trust", "Security"],
            ].map(([href, label]) => (
              <a key={href} href={href} onClick={() => setMobileNavOpen(false)} className="py-3 border-b border-[#2f2a26]/60 last:border-0 hover:text-white">
                {label}
              </a>
            ))}
          </nav>
        )}
      </header>

      <div className="landing-grid pointer-events-none absolute inset-x-0 top-0 h-[720px] z-0" aria-hidden="true" />

      <main className="relative z-10 pt-28">

        {/* 2. HERO SECTION */}
        <section className="pt-12 sm:pt-20 pb-20 px-6 max-w-7xl mx-auto text-center">
          <ScrollReveal>
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-orange-500/10 border border-orange-500/30 text-xs text-orange-300 font-medium">
              <span className="w-1.5 h-1.5 rounded-full bg-orange-400"></span>
              <span>You approve everything. They do the legwork.</span>
            </div>
          </ScrollReveal>

          <ScrollReveal delay={100}>
            <h1 className="mt-7 text-5xl sm:text-6xl md:text-7xl text-[#f7f2ea] leading-[1.05] max-w-4xl mx-auto">
              Run a company like you have a team of fourteen. <span className="hero-accent">Because you do.</span>
            </h1>
          </ScrollReveal>

          <ScrollReveal delay={200}>
            <p className="mt-6 text-base sm:text-lg text-[#b3a899] max-w-2xl mx-auto leading-relaxed">
              Sales, engineering, QA, finance and support work through your inbox and your projects, then bring you a short proposal with the reasoning attached. Nothing leaves the building until you say yes.
            </p>
          </ScrollReveal>

          <ScrollReveal delay={300}>
            <div className="mt-9 flex flex-col sm:flex-row items-center justify-center gap-3">
              <button
                onClick={() => handleOpenAuth("signup")}
                className="btn-primary w-full sm:w-auto px-7 py-3.5 font-semibold text-sm rounded-lg flex items-center justify-center gap-2 cursor-pointer"
              >
                <span>Create your workspace</span>
                <ArrowRight size={16} />
              </button>
              <button
                type="button"
                onClick={handleStartDemo}
                disabled={isAuthenticating}
                className="btn-ghost w-full sm:w-auto px-6 py-3.5 font-semibold text-sm rounded-lg flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <Play size={14} />
                {isAuthenticating ? "Opening demo…" : "Try the live demo"}
              </button>
            </div>
            <p className="mt-4 text-xs text-[#8a7f70]">No card needed. The demo uses sample data and never emails real people.</p>
          </ScrollReveal>

          <ScrollReveal delay={400}>
            <ul className="mt-12 grid grid-cols-1 sm:grid-cols-3 gap-3 max-w-3xl mx-auto text-left">
              {[
                ["Founder in the loop", "Every client email waits for your approval."],
                ["Reasoning attached", "Each proposal shows why, not just what."],
                ["Private by default", "Every workspace is isolated from the rest."],
              ].map(([t, d]) => (
                <li key={t} className="rounded-lg border border-[#2f2a26] bg-[#181614]/70 px-4 py-3">
                  <div className="text-xs font-semibold text-[#f7f2ea]">{t}</div>
                  <div className="mt-0.5 text-[11px] leading-snug text-[#b3a899]">{d}</div>
                </li>
              ))}
            </ul>
          </ScrollReveal>

          {/* REAL PRODUCT PREVIEW MOCKUP */}
          <ScrollReveal delay={400}>
            <div id="preview" className="mt-16 max-w-6xl mx-auto rounded-xl bg-[#181614] border border-[#2f2a26] overflow-hidden shadow-2xl text-left card-hover-effect">
              <div className="h-10 px-4 bg-[#0f0e0c] border-b border-[#2f2a26] flex items-center justify-between text-xs text-[#8a7f70] font-mono">
                <div className="flex items-center gap-2">
                  <div className="w-3 h-3 rounded-full bg-red-500/20 border border-red-500/40"></div>
                  <div className="w-3 h-3 rounded-full bg-yellow-500/20 border border-yellow-500/40"></div>
                  <div className="w-3 h-3 rounded-full bg-green-500/20 border border-green-500/40"></div>
                  <span className="ml-2 text-[#b3a899]">clownfounder // Command Center (sample data)</span>
                </div>
                <button onClick={() => handleOpenAuth("signin")} className="text-emerald-400 flex items-center gap-1.5 hover:underline">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400"></span> Launch Full Dashboard →
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-12 min-h-[480px] bg-[#0f0e0c] text-xs">
                
                <div className="md:col-span-3 border-r border-[#2f2a26] p-4 bg-[#181614]/40 space-y-4">
                  <div className="text-[10px] font-mono text-[#8a7f70] uppercase">Executive Units</div>
                  <div className="space-y-1">
                    <div className="p-2 rounded bg-[#211e1b] border border-[#2f2a26] text-[#f7f2ea] font-medium flex justify-between">
                      <span>Command Overview</span>
                      <span className="text-[10px] font-mono text-[#8a7f70]">LIVE</span>
                    </div>
                    <div className="p-2 rounded text-[#b3a899] hover:bg-[#181614] transition-colors flex justify-between cursor-pointer">
                      <span>Sales & Revenue</span>
                      <span className="text-[10px] font-mono text-[#8a7f70]">2 pending</span>
                    </div>
                    <div className="p-2 rounded text-[#b3a899] hover:bg-[#181614] transition-colors flex justify-between cursor-pointer">
                      <span>Engineering & Infra</span>
                      <span className="text-[10px] font-mono text-[#8a7f70]">Active</span>
                    </div>
                    <div className="p-2 rounded text-[#b3a899] hover:bg-[#181614] transition-colors flex justify-between cursor-pointer">
                      <span>Finance & Ops</span>
                      <span className="text-[10px] font-mono text-[#8a7f70]">Audit OK</span>
                    </div>
                  </div>
                </div>

                <div className="md:col-span-4 border-r border-[#2f2a26] p-4 space-y-3">
                  <div className="font-mono text-[10px] text-[#8a7f70] uppercase mb-2">Pending Proposals (1 Awaiting Action)</div>
                  <div className="p-3 rounded-lg bg-[#181614] border border-orange-500/40 space-y-1 cursor-pointer hover:border-orange-400 transition-colors shadow-sm">
                    <div className="flex justify-between text-[11px] font-mono">
                      <span className="text-orange-400 font-semibold">#proposal-1</span>
                      <span className="text-[#8a7f70]">Just now</span>
                    </div>
                    <div className="font-medium text-[#f7f2ea] line-clamp-1">Urgent: Checkout flow redesign & multi-currency Stripe webhooks</div>
                    <div className="text-[11px] text-[#b3a899] line-clamp-2">
                      Sarah Jenkins (Acme Corp): Multi-Currency (IN-SCOPE [DEV-104]) | Checkout Redesign (OUT-OF-SCOPE Change Order $1,200).
                    </div>
                    <div className="pt-2 border-t border-[#2f2a26] flex justify-between text-[10px] text-[#8a7f70]">
                      <span>Confidence: <strong className="text-emerald-400">98%</strong></span>
                      <span>Project Coordinator AI</span>
                    </div>
                  </div>
                </div>

                <div className="md:col-span-5 p-5 bg-[#181614]/20 flex flex-col justify-between">
                  <div className="space-y-3">
                    <div className="flex justify-between border-b border-[#2f2a26] pb-3">
                      <div>
                        <span className="text-[10px] font-mono text-orange-400">RECOMMENDATION DETAILS</span>
                        <h3 className="text-sm font-semibold text-[#f7f2ea]">Acme Corp Scope & Change Order</h3>
                      </div>
                      <span className="px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-400 font-mono text-[10px] border border-emerald-500/20">+$1,200 Change Order</span>
                    </div>
                    <p className="text-[11px] text-[#b3a899] leading-relaxed">
                      Multi-Currency Stripe Webhooks tagged as IN-SCOPE (DEV-104). Checkout redesign exceeds Sprint 4 allocation ($1,200 Change Order prepared).
                    </p>
                    <div className="p-3 rounded bg-[#181614] border border-[#2f2a26] space-y-1 text-[10px] font-mono text-[#b3a899]">
                      <div>• Linear Ticket: [DEV-104] created</div>
                      <div>• Customer LTV: $148 (Stripe Connected)</div>
                      <div>• Resend Email: Drafted & ready for dispatch</div>
                    </div>
                  </div>

                  <div className="pt-4 border-t border-[#2f2a26] space-y-2">
                    {!approvedPreview ? (
                      <div className="grid grid-cols-2 gap-2">
                        <button 
                          onClick={() => setApprovedPreview(true)} 
                          className="py-2 bg-orange-600 hover:bg-orange-500 text-white font-medium text-xs rounded transition-all shadow-sm hover:scale-105 active:scale-95"
                        >
                          Approve proposal-1
                        </button>
                        <button 
                          onClick={() => handleOpenAuth("signin")} 
                          className="py-2 bg-[#181614] border border-[#2f2a26] text-[#b3a899] hover:text-[#f7f2ea] font-medium text-xs rounded hover:border-[#473f39]"
                        >
                          Open Full Dashboard
                        </button>
                      </div>
                    ) : (
                      <div className="text-center text-[11px] text-emerald-400 font-mono py-2 bg-emerald-500/10 rounded border border-emerald-500/20">
                        ✓ Approved proposal-1. Resend email dispatched & DEV-104 logged to audit timeline.
                      </div>
                    )}
                  </div>
                </div>

              </div>
            </div>
          </ScrollReveal>
        </section>

        {/* 3. PROBLEM SECTION WITH SCROLL ANIMATED ROBOT */}
        <section id="problem" className="py-24 border-t border-[#2f2a26]/60 bg-[#0f0e0c]">
          <div className="max-w-5xl mx-auto px-6 space-y-16">
            
            <ScrollReveal className="flex flex-col md:flex-row md:items-end justify-between gap-6">
              <div className="max-w-2xl space-y-4">
                <div className="font-mono text-xs text-orange-400 uppercase tracking-wider">The Solo Founder Reality</div>
                <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-[#f7f2ea]">
                  You started a company to build product. Not to manage operational chaos.
                </h2>
              </div>

              {/* Scroll Animated Mini Scan Robot */}
              <div className="shrink-0">
                <MiniScanBot status="OPERATIONAL AUDIT" />
              </div>
            </ScrollReveal>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <ScrollReveal delay={100}>
                <div className="p-6 rounded-xl bg-[#181614] border border-[#2f2a26] space-y-3 card-hover-effect h-full">
                  <div className="w-8 h-8 rounded bg-[#211e1b] border border-[#2f2a26] flex items-center justify-center font-mono text-xs text-[#b3a899]">01</div>
                  <h3 className="text-base font-semibold text-[#f7f2ea]">Context Switching Kills Velocity</h3>
                  <p className="text-xs text-[#b3a899] leading-relaxed">
                    Toggling between Stripe, GitHub, support tickets, and email threads destroys 6 hours of deep work every day.
                  </p>
                </div>
              </ScrollReveal>

              <ScrollReveal delay={200}>
                <div className="p-6 rounded-xl bg-[#181614] border border-[#2f2a26] space-y-3 card-hover-effect h-full">
                  <div className="w-8 h-8 rounded bg-[#211e1b] border border-[#2f2a26] flex items-center justify-center font-mono text-xs text-[#b3a899]">02</div>
                  <h3 className="text-base font-semibold text-[#f7f2ea]">Decisions Get Buried</h3>
                  <p className="text-xs text-[#b3a899] leading-relaxed">
                    Important trade-offs get buried in unorganized chat logs. Weeks later, you re-examine the same pricing model.
                  </p>
                </div>
              </ScrollReveal>

              <ScrollReveal delay={300}>
                <div className="p-6 rounded-xl bg-[#181614] border border-[#2f2a26] space-y-3 card-hover-effect h-full">
                  <div className="w-8 h-8 rounded bg-[#211e1b] border border-[#2f2a26] flex items-center justify-center font-mono text-xs text-[#b3a899]">03</div>
                  <h3 className="text-base font-semibold text-[#f7f2ea]">Management Overhead</h3>
                  <p className="text-xs text-[#b3a899] leading-relaxed">
                    Hiring managers introduces meetings, hand-offs, and alignment friction. You end up managing people instead of outcomes.
                  </p>
                </div>
              </ScrollReveal>
            </div>

            <ScrollReveal delay={400}>
              <div className="p-8 rounded-xl bg-[#181614]/40 border border-[#2f2a26] flex flex-col md:flex-row items-start md:items-center justify-between gap-6 card-hover-effect">
                <div className="space-y-1 max-w-2xl">
                  <div className="text-xs font-mono text-[#8a7f70]">THE GOAL</div>
                  <div className="text-sm text-[#f7f2ea] font-medium">
                    Every hour spent on coordination is an hour not spent on <span className="text-orange-400 font-semibold">product and customers</span>. clownfounder takes the coordination work and leaves the decisions to you.
                  </div>
                </div>
                <div className="font-mono text-xs text-[#b3a899] md:whitespace-nowrap">
                  You decide. The team does the legwork.
                </div>
              </div>
            </ScrollReveal>
          </div>
        </section>

        {/* 4. EXECUTION LOOP WITH CODE BOT */}
        <section id="how-it-works" className="py-24 border-t border-[#2f2a26]/60 bg-[#0f0e0c]">
          <div className="max-w-5xl mx-auto px-6 space-y-16">
            <ScrollReveal className="text-center max-w-2xl mx-auto space-y-4">
              <div className="inline-flex justify-center mb-2">
                <MiniCodeBot />
              </div>
              <div className="font-mono text-xs text-orange-400 uppercase tracking-wider">Execution Architecture</div>
              <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-[#f7f2ea]">
                From event trigger to executed outcome in seconds.
              </h2>
              <p className="text-sm text-[#b3a899]">
                No daily standups. No status pinging. A continuous execution loop designed for absolute clarity.
              </p>
            </ScrollReveal>

            <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
              {[
                { label: "STEP 01", title: "Event Triggers", desc: "Webhook, client email, or alert arrives." },
                { label: "STEP 02", title: "Departments Sync", desc: "Sales, Eng, QA, Finance analyze in parallel." },
                { label: "STEP 03", title: "Recommendation", desc: "A 3-sentence proposal is drafted with evidence." },
                { label: "STEP 04", title: "Founder Approves", desc: "1-tap mobile or desktop approval.", highlight: true },
                { label: "STEP 05", title: "Work Completes", desc: "Approved email is sent via Resend and the action is logged to the timeline." }
              ].map((step, i) => (
                <ScrollReveal key={i} delay={i * 100}>
                  <div className={`p-4 rounded-lg border ${step.highlight ? "bg-orange-950/20 border-orange-500/50" : "bg-[#181614] border-[#2f2a26]"} space-y-2 card-hover-effect h-full`}>
                    <div className="text-[10px] font-mono text-orange-400">{step.label}</div>
                    <div className="text-xs font-semibold text-[#f7f2ea]">{step.title}</div>
                    <p className="text-[11px] text-[#b3a899] leading-normal">{step.desc}</p>
                  </div>
                </ScrollReveal>
              ))}
            </div>
          </div>
        </section>

        {/* 5. EXECUTIVE TEAM WITH MINI BOTS */}
        <section id="team" className="py-24 border-t border-[#2f2a26]/60 bg-[#0f0e0c]">
          <div className="max-w-6xl mx-auto px-6 space-y-16">
            <ScrollReveal className="flex flex-col md:flex-row md:items-end justify-between gap-6">
              <div className="max-w-2xl space-y-4">
                <div className="font-mono text-xs text-orange-400 uppercase tracking-wider">No Robots. No Avatars.</div>
                <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-[#f7f2ea]">
                  Meet your autonomous business units.
                </h2>
              </div>
              <div className="shrink-0">
                <MiniFinanceBot />
              </div>
            </ScrollReveal>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {[
                { name: "Sales & Expansion", tag: "REVENUE UNIT", color: "text-emerald-400", desc: "Monitors inbound interest, drafts enterprise pricing proposals, and identifies expansion opportunities." },
                { name: "Engineering & Infra", tag: "CODE UNIT", color: "text-blue-400", desc: "Converts approved recommendations into clean pull requests. Monitors server health." },
                { name: "QA & Security Audit", tag: "AUDIT UNIT", color: "text-amber-400", desc: "Audits code changes, checks dependency vulnerabilities, and enforces security standards." },
                { name: "Finance & Operations", tag: "FINANCE UNIT", color: "text-purple-400", desc: "Manages automated invoicing, flags unused subscriptions, and models burn rate." },
                { name: "Customer Support", tag: "SUCCESS UNIT", color: "text-pink-400", desc: "Drafts replies to customer questions from your verified product context, and waits for your approval." },
                { name: "Marketing & Growth", tag: "POSITIONING UNIT", color: "text-orange-400", desc: "Drafts product changelogs, synthesizes user feedback, and keeps docs updated." }
              ].map((unit, idx) => (
                <ScrollReveal key={idx} delay={idx * 80}>
                  <div className="p-6 rounded-xl bg-[#181614] border border-[#2f2a26] space-y-4 flex flex-col justify-between card-hover-effect h-full">
                    <div className="space-y-2">
                      <span className={`text-xs font-mono font-medium ${unit.color}`}>{unit.tag}</span>
                      <h3 className="text-lg font-semibold text-[#f7f2ea]">{unit.name}</h3>
                      <p className="text-xs text-[#b3a899] leading-relaxed">{unit.desc}</p>
                    </div>
                  </div>
                </ScrollReveal>
              ))}
            </div>
          </div>
        </section>

        {/* 6. MORNING BRIEF WITH SCROLL ANIMATED BOT */}
        <section id="brief" className="py-24 border-t border-[#2f2a26]/60 bg-[#0f0e0c]">
          <div className="max-w-4xl mx-auto px-6 space-y-12">
            <ScrollReveal className="text-center space-y-4 max-w-2xl mx-auto">
              <div className="inline-flex justify-center mb-2">
                <MiniScanBot status="OVERNIGHT EXECUTIVE BRIEF" />
              </div>
              <div className="font-mono text-xs text-orange-400 uppercase tracking-wider">Signature Feature</div>
              <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-[#f7f2ea]">
                Start your day with quiet clarity.
              </h2>
            </ScrollReveal>

            <ScrollReveal delay={150}>
              <div className="rounded-xl bg-[#181614] border border-[#2f2a26] p-6 md:p-8 space-y-6 shadow-xl card-hover-effect">
                <div className="flex justify-between items-center border-b border-[#2f2a26] pb-4">
                  <div>
                    <div className="font-mono text-xs text-[#8a7f70]">MORNING EXECUTIVE BRIEF (SAMPLE)</div>
                    <div className="text-lg font-semibold text-[#f7f2ea]">Overnight Operations Summary</div>
                  </div>
                  <span className="text-xs font-mono text-emerald-400 bg-emerald-500/10 px-2.5 py-1 rounded border border-emerald-500/20">All Units Nominal</span>
                </div>
                <p className="text-xs text-[#b3a899] leading-relaxed">
                  Over the last 8 hours while you slept, 24 customer tickets were triaged and resolved with a 99.1% satisfaction score. Engineering merged 4 bug fixes. Finance identified $1,400 in unutilized staging infrastructure.
                </p>
              </div>
            </ScrollReveal>
          </div>
        </section>

        {/* 7. WALKTHROUGH WITH SCROLL ANIMATIONS */}
        <section id="walkthrough" className="py-24 border-t border-[#2f2a26]/60 bg-[#0f0e0c]">
          <div className="max-w-5xl mx-auto px-6 space-y-16">
            <ScrollReveal className="text-center max-w-2xl mx-auto space-y-4">
              <div className="font-mono text-xs text-orange-400 uppercase tracking-wider">End-to-End Story</div>
              <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-[#f7f2ea]">
                From client email to paid invoice.
              </h2>
            </ScrollReveal>

            <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-center">
              <div className="md:col-span-5 space-y-3">
                {stepsData.map((step, idx) => (
                  <ScrollReveal key={idx} delay={idx * 70}>
                    <button
                      onClick={() => setActiveWtStep(idx)}
                      className={`w-full text-left p-4 rounded-xl border transition-all ${activeWtStep === idx ? "border-orange-500 bg-[#181614] text-[#f7f2ea] shadow-[0_0_20px_rgba(249, 115, 22,0.15)]" : "border-[#2f2a26] bg-[#181614]/40 text-[#b3a899] hover:border-[#473f39]"}`}
                    >
                      <div className="font-mono text-[10px] text-orange-400 mb-1">{step.num}. {step.tag}</div>
                      <div className="font-semibold text-xs mb-1">{step.title}</div>
                    </button>
                  </ScrollReveal>
                ))}
              </div>

              <div className="md:col-span-7">
                <ScrollReveal delay={200}>
                  <div className="rounded-xl bg-[#181614] border border-[#2f2a26] p-6 min-h-[340px] flex flex-col justify-between card-hover-effect">
                    <div className="space-y-3">
                      <div className="flex justify-between text-xs font-mono">
                        <span className="text-orange-400">{stepsData[activeWtStep].tag}</span>
                        <span className="text-[#8a7f70]">{stepsData[activeWtStep].status}</span>
                      </div>
                      <h3 className="text-base font-semibold text-[#f7f2ea]">{stepsData[activeWtStep].title}</h3>
                      <p className="text-xs text-[#b3a899] leading-relaxed">{stepsData[activeWtStep].body}</p>
                    </div>
                    <div className="pt-4 border-t border-[#2f2a26] flex justify-between text-xs font-mono text-[#8a7f70]">
                      <span>STEP {activeWtStep + 1} OF 5</span>
                      <button onClick={() => setActiveWtStep((activeWtStep + 1) % 5)} className="text-orange-400 hover:underline">Next Step →</button>
                    </div>
                  </div>
                </ScrollReveal>
              </div>
            </div>
          </div>
        </section>

        {/* 8. GET STARTED */}
        <section id="get-started" className="py-24 border-t border-[#2f2a26]/60 bg-[#0f0e0c]">
          <div className="max-w-3xl mx-auto px-6 text-center space-y-6">
            <ScrollReveal className="space-y-4">
              <div className="font-mono text-xs text-orange-400 uppercase tracking-wider">Try it yourself</div>
              <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-[#f7f2ea]">
                See the executive team work before you sign up.
              </h2>
              <p className="text-sm text-[#b3a899] leading-relaxed">
                Open the sandbox workspace with sample data, or create your own private workspace. Nothing is sent to real clients from the demo.
              </p>
            </ScrollReveal>
            <ScrollReveal delay={100}>
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3">
                <button
                  onClick={handleStartDemo}
                  disabled={isAuthenticating}
                  className="btn-primary px-6 py-3 font-semibold text-sm rounded-lg disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer"
                >
                  {isAuthenticating ? "Opening demo…" : "Open the demo"}
                </button>
                <button
                  onClick={() => handleOpenAuth("signup")}
                  className="btn-ghost px-6 py-3 font-medium text-sm rounded-lg cursor-pointer"
                >
                  Create a workspace
                </button>
              </div>
            </ScrollReveal>
          </div>
        </section>

        {/* 9. TRUST */}
        <section id="trust" className="py-24 border-t border-[#2f2a26]/60 bg-[#0f0e0c]">
          <div className="max-w-5xl mx-auto px-6 space-y-16">
            <ScrollReveal className="text-center max-w-2xl mx-auto space-y-4">
              <div className="font-mono text-xs text-orange-400 uppercase tracking-wider">Built for Control</div>
              <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-[#f7f2ea]">
                No black boxes. Absolute transparency.
              </h2>
            </ScrollReveal>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <ScrollReveal delay={100}>
                <div className="p-6 rounded-xl bg-[#181614] border border-[#2f2a26] space-y-3 card-hover-effect h-full">
                  <h3 className="text-base font-semibold text-[#f7f2ea]">Founder Always in Control</h3>
                  <p className="text-xs text-[#b3a899] leading-relaxed">
                    Nothing goes out to a client until you approve it. Proposals wait in your queue and are only sent after you tap approve.
                  </p>
                </div>
              </ScrollReveal>

              <ScrollReveal delay={200}>
                <div className="p-6 rounded-xl bg-[#181614] border border-[#2f2a26] space-y-3 card-hover-effect h-full">
                  <h3 className="text-base font-semibold text-[#f7f2ea]">Evidence-Based Rationale</h3>
                  <p className="text-xs text-[#b3a899] leading-relaxed">
                    Every proposal is written with its reasoning attached, so you can see why before you approve.
                  </p>
                </div>
              </ScrollReveal>

              <ScrollReveal delay={300}>
                <div className="p-6 rounded-xl bg-[#181614] border border-[#2f2a26] space-y-3 card-hover-effect h-full">
                  <h3 className="text-base font-semibold text-[#f7f2ea]">Isolated by Design</h3>
                  <p className="text-xs text-[#b3a899] leading-relaxed">
                    Each workspace is isolated from the others. Only the text needed for a task is sent to the AI model, and its output never triggers actions on its own.
                  </p>
                </div>
              </ScrollReveal>
            </div>
          </div>
        </section>

        {/* 10. FINAL CTA */}
        <section id="cta" className="py-24 border-t border-[#2f2a26]/60 bg-[#0f0e0c]">
          <ScrollReveal className="max-w-3xl mx-auto px-6 text-center space-y-8">
            <h2 className="text-3xl sm:text-4xl md:text-5xl font-bold tracking-tight text-[#f7f2ea]">
              Run a company. Not a circus.
            </h2>
            <p className="text-base text-[#b3a899]">
              Authenticate to open your dedicated AI Executive Team dashboard.
            </p>

            <div className="flex flex-col sm:flex-row items-center justify-center gap-4 max-w-md mx-auto">
              <button 
                onClick={() => handleOpenAuth("signup")} 
                className="w-full sm:w-auto px-7 py-3 bg-[#f7f2ea] text-[#0f0e0c] font-semibold text-xs rounded-md hover:bg-white/90 transition-all flex items-center justify-center gap-2 hover:scale-105 active:scale-95 shadow-lg"
              >
                <span>Sign Up & Enter Dashboard</span>
                <ArrowRight size={14} />
              </button>
              <button 
                onClick={() => handleOpenAuth("signin")} 
                className="w-full sm:w-auto px-6 py-3 bg-[#181614] border border-[#2f2a26] hover:border-[#473f39] text-[#b3a899] hover:text-[#f7f2ea] font-medium text-xs rounded-md transition-all hover:scale-105"
              >
                Sign In Existing Account
              </button>
            </div>
          </ScrollReveal>
        </section>

      </main>

      {/* AUTH MODAL */}
      {showAuthModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 md:p-8 bg-black/85 backdrop-blur-md animate-in fade-in duration-200">
          <div className="w-full max-w-2xl lg:w-[55vw] rounded-2xl bg-[#181614] border border-[#2f2a26] p-6 sm:p-8 md:p-10 space-y-6 relative shadow-2xl">
            <button 
              onClick={() => setShowAuthModal(false)} 
              className="absolute top-5 right-5 p-1.5 rounded-lg text-[#8a7f70] hover:text-[#f7f2ea] hover:bg-[#211e1b] transition-colors cursor-pointer"
            >
              <X size={18} />
            </button>

            <div className="space-y-3">
              <div className="flex border-b border-[#2f2a26] gap-4 pb-2">
                <button
                  type="button"
                  onClick={() => { setAuthMode("signup"); setAuthError(""); }}
                  className={`pb-2.5 px-3 text-xs font-mono font-bold tracking-wider transition-all border-b-2 cursor-pointer ${
                    authMode === "signup"
                      ? "border-orange-500 text-orange-400"
                      : "border-transparent text-[#8a7f70] hover:text-[#b3a899]"
                  }`}
                >
                  SIGN UP (New Users)
                </button>
                <button
                  type="button"
                  onClick={() => { setAuthMode("signin"); setAuthError(""); }}
                  className={`pb-2.5 px-3 text-xs font-mono font-bold tracking-wider transition-all border-b-2 cursor-pointer ${
                    authMode === "signin"
                      ? "border-orange-500 text-orange-400"
                      : "border-transparent text-[#8a7f70] hover:text-[#b3a899]"
                  }`}
                >
                  SIGN IN (Returning Users)
                </button>
              </div>

              <h3 className="text-xl sm:text-2xl font-bold text-[#f7f2ea] tracking-tight">
                {authMode === "signup" ? "Create Your Workspace Account" : "Welcome Back to Workspace"}
              </h3>
            </div>

            {authError && (
              <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-300 space-y-2">
                <div>{authError}</div>
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode(authMode === "signup" ? "signin" : "signup");
                    setAuthError("");
                  }}
                  className="font-mono text-xs underline text-orange-400 hover:text-orange-300 block cursor-pointer"
                >
                  Switch to {authMode === "signup" ? "Sign In Mode" : "Sign Up Mode"} →
                </button>
              </div>
            )}

            <form onSubmit={handleAuthSubmit} className="space-y-6">
              <div className="space-y-4">
                <div className="space-y-1.5 text-left">
                  <label htmlFor="auth-email" className="text-xs font-mono text-[#b3a899]">Work Email</label>
                  <input
                    id="auth-email"
                    type="email"
                    required
                    autoComplete="email"
                    value={authEmail}
                    onChange={(e) => setAuthEmail(e.target.value)}
                    placeholder="you@company.com"
                    className="w-full px-4 py-3 rounded-xl bg-[#0f0e0c] border border-[#2f2a26] text-xs text-[#f7f2ea] focus:outline-hidden focus:border-orange-500 transition-colors"
                  />
                </div>

                <div className="space-y-1.5 text-left">
                  <label htmlFor="auth-password" className="text-xs font-mono text-[#b3a899]">
                    Password{authMode === "signup" ? " (min. 10 characters)" : ""}
                  </label>
                  <input
                    id="auth-password"
                    type="password"
                    required
                    minLength={authMode === "signup" ? 10 : 1}
                    maxLength={128}
                    autoComplete={authMode === "signup" ? "new-password" : "current-password"}
                    value={authPassword}
                    onChange={(e) => setAuthPassword(e.target.value)}
                    className="w-full px-4 py-3 rounded-xl bg-[#0f0e0c] border border-[#2f2a26] text-xs text-[#f7f2ea] focus:outline-hidden focus:border-orange-500 transition-colors"
                  />
                </div>

                {authMode === "signup" && (
                  <div className="space-y-1.5 text-left">
                    <label htmlFor="auth-company" className="text-xs font-mono text-[#b3a899]">Company Name</label>
                    <input
                      id="auth-company"
                      type="text"
                      required
                      maxLength={100}
                      autoComplete="organization"
                      value={authCompany}
                      onChange={(e) => setAuthCompany(e.target.value)}
                      placeholder="Acme Corp"
                      className="w-full px-4 py-3 rounded-xl bg-[#0f0e0c] border border-[#2f2a26] text-xs text-[#f7f2ea] focus:outline-hidden focus:border-orange-500 transition-colors"
                    />
                  </div>
                )}

                {authMode === "signin" && (
                  <p className="text-[11px] text-[#8a7f70] text-left leading-relaxed">
                    Client of an agency? Sign in with the email they invited. If you haven&apos;t set a password yet, use the invitation link they sent you.
                  </p>
                )}
              </div>

              <button
                type="submit"
                disabled={isAuthenticating}
                className="w-full py-3.5 bg-orange-600 hover:bg-orange-500 text-white font-semibold text-xs rounded-xl transition-all shadow-md flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                {isAuthenticating ? "Please wait..." : authMode === "signup" ? "Create Account" : "Sign In"}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* FOOTER */}
      <footer className="relative z-10 border-t border-[#2f2a26]/60 bg-[#0f0e0c] py-12 px-6 text-xs text-[#b3a899]">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="flex items-center gap-3">
            <ClownAiLogoMark className="w-6 h-6" />
            <span className="font-semibold text-[#f7f2ea]">clownfounder</span>
            <span className="text-[#8a7f70]">•</span>
            <span className="text-[#8a7f70]">The Free AI Executive Team</span>
          </div>

          <div className="flex items-center gap-6 font-mono text-[11px] text-[#8a7f70]">
            <a href="#trust" className="hover:text-[#b3a899]">Privacy</a>
            <a href="#trust" className="hover:text-[#b3a899]">Terms</a>
          </div>
        </div>
      </footer>

    </div>
  );
}
