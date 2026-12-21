"use client";

import React, { useState, useRef, useEffect, useCallback } from "react";
import { Sidebar } from "@/components/Sidebar";
import { ProposalList, ProposalItem } from "@/components/ProposalList";
import { WorkArea } from "@/components/WorkArea";
import { MockTriggers } from "@/components/MockTriggers";
import { BrainView } from "@/components/BrainView";
import { CommandBar } from "@/components/CommandBar";
import { RejectionPanel } from "@/components/RejectionPanel";
import { AgentView, AgentProfile, LogEntry } from "@/components/AgentView";
import { useKeyboard } from "@/hooks/useKeyboard";
import { DashboardView } from "@/components/DashboardView";
import { MeetingRoom } from "@/components/MeetingRoom";
import { ClientsView } from "@/components/ClientsView";
import {
  getProposals,
  updateProposalDraft,
  approveProposal,
  rejectProposal,
  triggerMockProposal
} from "@/app/actions/proposals";
import { getAgents, toggleAgentActive, saveAgentDirectives, runAgentAutonomousTask } from "@/app/actions/agents";
import { getWorkspaceState, completeOnboarding, saveBrainContent } from "@/app/actions/workspace";
import { signOut } from "@/app/actions/auth";
import { OnboardingWizard } from "@/components/OnboardingWizard";
import { TourProvider, useTour } from "@/components/tour/TourProvider";

interface Notice {
  kind: "info" | "error";
  text: string;
}

export default function DashboardPage() {
  const [tab, setTab] = useState<string>("dashboard");
  const [proposals, setProposals] = useState<ProposalItem[]>([]);
  const pendingProposals = proposals.filter((p) => p.status === "PENDING");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [dismissingId, setDismissingId] = useState<string | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [cmdKOpen, setCmdKOpen] = useState(false);
  const [rejectionId, setRejectionId] = useState<string | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);

  // Workspace state comes from the server (it used to be kept in localStorage, which any visitor could edit).
  const [isDemo, setIsDemo] = useState(false);
  const [onboardingCompleted, setOnboardingCompleted] = useState<boolean | null>(null);
  const [tourCompleted, setTourCompleted] = useState(true);
  const [workspaceName, setWorkspaceName] = useState("");
  const [integrations, setIntegrations] = useState({ ai: false, email: false });

  const [agents, setAgents] = useState<AgentProfile[]>([]);
  const [knowledgeBase, setKnowledgeBase] = useState("");
  const editorRef = useRef<HTMLTextAreaElement | null>(null);
  const brainSaveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Theme is a pure UI preference, so localStorage is the right home for it.
  const [themeMode, setThemeMode] = useState<"dark" | "light" | "system">("dark");

  useEffect(() => {
    const saved = localStorage.getItem("clownfounder_theme") as "dark" | "light" | "system" | null;
    if (saved) setThemeMode(saved);
  }, []);

  useEffect(() => {
    localStorage.setItem("clownfounder_theme", themeMode);
    if (themeMode === "light") {
      document.documentElement.setAttribute("data-theme", "light");
    } else if (themeMode === "dark") {
      document.documentElement.setAttribute("data-theme", "dark");
    } else {
      const prefersLight = window.matchMedia("(prefers-color-scheme: light)").matches;
      document.documentElement.setAttribute("data-theme", prefersLight ? "light" : "dark");
    }
  }, [themeMode]);

  const showNotice = useCallback((n: Notice) => {
    setNotice(n);
    setTimeout(() => setNotice((cur) => (cur === n ? null : cur)), 6000);
  }, []);

  const goToSignIn = useCallback(() => {
    window.location.href = "/?auth=signin";
  }, []);

  const refreshData = useCallback(async () => {
    try {
      const [pList, aList] = await Promise.all([getProposals(), getAgents()]);
      setProposals(pList.map((p) => ({ ...p, createdAt: new Date(p.createdAt) })));
      setAgents(
        aList.map((a) => ({
          ...a,
          logs: (a.logs || []).map((l) => ({
            ...l,
            status: (l.status as LogEntry["status"]) || "success"
          }))
        }))
      );
    } catch (err) {
      console.error("Failed loading workspace data:", err);
      showNotice({ kind: "error", text: "Couldn't load your data. Please refresh, or sign in again if your session expired." });
    }
  }, [showNotice]);

  // Initial load: ask the server who/what this session is.
  useEffect(() => {
    (async () => {
      try {
        const ws = await getWorkspaceState();
        setIsDemo(ws.isDemo);
        setWorkspaceName(ws.name);
        setOnboardingCompleted(ws.onboardingCompleted);
        setTourCompleted(ws.tourCompleted);
        setKnowledgeBase(ws.brainContent);
        setIntegrations(ws.integrations);
        if (ws.onboardingCompleted) await refreshData();
      } catch (err) {
        console.error(err);
        goToSignIn();
      }
    })();
  }, [refreshData, goToSignIn]);

  const handleOnboardingComplete = async (setupData: Parameters<typeof completeOnboarding>[0]) => {
    try {
      await completeOnboarding(setupData);
      const ws = await getWorkspaceState();
      setWorkspaceName(ws.name);
      setKnowledgeBase(ws.brainContent);
      setOnboardingCompleted(true);
      setTourCompleted(false);
      await refreshData();
    } catch (err) {
      console.error("Error completing onboarding:", err);
      showNotice({ kind: "error", text: "Couldn't save your company setup. Please try again." });
    }
  };

  const handleSignOut = async () => {
    await signOut();
    window.location.href = "/";
  };

  // Company Brain edits are saved to the server (debounced) instead of living only in page state.
  const handleKnowledgeBaseChange = (value: string) => {
    setKnowledgeBase(value);
    if (brainSaveTimer.current) clearTimeout(brainSaveTimer.current);
    brainSaveTimer.current = setTimeout(() => {
      saveBrainContent(value).catch(() => showNotice({ kind: "error", text: "Couldn't save Company Brain changes." }));
    }, 800);
  };

  const handleToggleActive = async (id: string) => {
    const target = agents.find((a) => a.id === id);
    if (!target) return;
    try {
      setAgents((prev) => prev.map((a) => (a.id === id ? { ...a, isActive: !a.isActive } : a)));
      await toggleAgentActive(id, !target.isActive);
      await refreshData();
    } catch (err) {
      console.error(err);
      await refreshData();
    }
  };

  const handleSaveDirectives = async (id: string, text: string) => {
    try {
      await saveAgentDirectives(id, text);
      await refreshData();
    } catch (err) {
      console.error(err);
      showNotice({ kind: "error", text: "Couldn't save directives." });
    }
  };

  const handleRunAgentTask = async (id: string, customInstruction?: string) => {
    try {
      await runAgentAutonomousTask(id, customInstruction);
      await refreshData();
    } catch (err) {
      console.error("Failed running agent task:", err);
      showNotice({ kind: "error", text: err instanceof Error ? err.message : "The task couldn't be run." });
    }
  };

  // Auto-select first item if selection becomes invalid
  useEffect(() => {
    if (pendingProposals.length > 0 && (!selectedId || !pendingProposals.find((p) => p.id === selectedId))) {
      setSelectedId(pendingProposals[0].id);
    } else if (pendingProposals.length === 0) {
      setSelectedId(null);
    }
  }, [proposals, selectedId]);

  const handleNext = () => {
    if (pendingProposals.length === 0 || tab !== "inbox") return;
    const currentIndex = pendingProposals.findIndex((p) => p.id === selectedId);
    if (currentIndex < pendingProposals.length - 1) setSelectedId(pendingProposals[currentIndex + 1].id);
  };

  const handlePrev = () => {
    if (pendingProposals.length === 0 || tab !== "inbox") return;
    const currentIndex = pendingProposals.findIndex((p) => p.id === selectedId);
    if (currentIndex > 0) setSelectedId(pendingProposals[currentIndex - 1].id);
  };

  // Approving now really sends the email, so the outcome (sent / not configured / failed) is shown to the founder.
  const dismissProposal = async (id: string, nextStatus: "APPROVED" | "REJECTED", feedback?: string) => {
    setDismissingId(id);

    setTimeout(async () => {
      try {
        if (nextStatus === "APPROVED") {
          const result = await approveProposal(id);
          showNotice(result.success ? { kind: "info", text: result.message } : { kind: "error", text: result.error });
        } else {
          await rejectProposal(id, feedback || "Archived by user");
        }
      } catch (err) {
        console.error(err);
        showNotice({ kind: "error", text: "That action failed. Please try again." });
      } finally {
        await refreshData();
        setDismissingId(null);
      }
    }, 250);
  };

  const handleApprove = () => {
    if (!selectedId || tab !== "inbox") return;
    dismissProposal(selectedId, "APPROVED");
  };

  const handleReject = () => {
    if (!selectedId || tab !== "inbox") return;
    setRejectionId(selectedId);
  };

  const handleConfirmRejection = (feedback: string) => {
    if (!rejectionId) return;
    dismissProposal(rejectionId, "REJECTED", feedback);
    setRejectionId(null);
  };

  useKeyboard({
    onApprove: handleApprove,
    onReject: handleReject,
    onNext: handleNext,
    onPrev: handlePrev,
    isEditing,
    onFocusEditor: () => {
      if (tab === "inbox" && selectedId) {
        setIsEditing(true);
        setTimeout(() => editorRef.current?.focus(), 50);
      }
    },
    onCloseSettings: () => setCmdKOpen(false),
    onToggleCmdK: () => setCmdKOpen((prev) => !prev)
  });

  const updateDraft = async (text: string) => {
    if (!selectedId) return;
    try {
      await updateProposalDraft(selectedId, text);
      await refreshData();
    } catch (err) {
      console.error(err);
      showNotice({ kind: "error", text: "Couldn't save the draft: it may already have been processed." });
      await refreshData();
    }
  };

  // Simulated inbound emails exist only in the demo workspace (enforced on the server too).
  const handleTriggerMock = async (template: string) => {
    if (!isDemo) return;
    try {
      const created = await triggerMockProposal(template);
      await refreshData();
      setSelectedId(created.id);
    } catch (err) {
      console.error("Failed triggering simulated email:", err);
    }
  };

  const selectedProposal = proposals.find((p) => p.id === selectedId) || null;
  const activeAgent =
    tab && typeof tab === "string" && (tab.startsWith("agent-") || tab.startsWith("agent_"))
      ? agents.find((a) => a.id === tab.replace("agent-", "").replace("agent_", "")) ||
        agents.find((a) => a.id === tab)
      : null;

  if (onboardingCompleted === null) {
    return (
      <div className="min-h-screen bg-[#0f0e0c] flex items-center justify-center text-xs text-[#b3a899] font-mono">
        Loading workspace...
      </div>
    );
  }

  if (onboardingCompleted === false) {
    return <OnboardingWizard onComplete={handleOnboardingComplete} />;
  }

  return (
    <TourProvider setTab={setTab} currentTab={tab}>
      <TourAutoStarter autoStart={!tourCompleted && !isDemo} />
      <div className="flex flex-col h-screen w-screen overflow-hidden bg-[#0f0e0c]">
        {isDemo && (
          <div className="bg-amber-500/10 border-b border-amber-500/30 px-4 py-2 text-xs text-amber-300 font-mono flex items-center justify-between z-40 shrink-0">
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse"></span>
              <span>DEMO WORKSPACE: shared sample data. Nothing here is real and no emails are sent.</span>
            </div>
            <button
              onClick={handleSignOut}
              className="px-2.5 py-1 rounded bg-amber-500 text-black font-bold text-[11px] hover:bg-amber-400 transition-colors cursor-pointer"
            >
              Leave demo & create your own workspace →
            </button>
          </div>
        )}

        <div className="app-container flex-1 overflow-hidden">
          <Sidebar
            currentTab={tab}
            setTab={setTab}
            pendingCount={pendingProposals.length}
            agents={agents}
            userLabel={workspaceName}
            onSignOut={handleSignOut}
          />

          {tab === "dashboard" && <DashboardView proposals={proposals} agents={agents} setTab={setTab} />}

          {tab === "inbox" && (
            <>
              <ProposalList
                proposals={pendingProposals}
                selectedId={selectedId}
                setSelectedId={setSelectedId}
                dismissingId={dismissingId}
              />
              <WorkArea
                proposal={selectedProposal}
                onApprove={handleApprove}
                onReject={handleReject}
                isEditing={isEditing}
                setIsEditing={setIsEditing}
                updateDraft={updateDraft}
                editorRef={editorRef}
              />
            </>
          )}

          {tab === "clients" && <ClientsView setTab={setTab} />}

          {tab === "brain" && <BrainView knowledgeBase={knowledgeBase} setKnowledgeBase={handleKnowledgeBaseChange} />}

          {(tab === "meeting" || tab === "meetings") && <MeetingRoom agents={agents} />}

          {tab === "settings" && (
            <MockTriggers
              onTriggerMock={handleTriggerMock}
              integrations={integrations}
              isDemo={isDemo}
              themeMode={themeMode}
              setThemeMode={setThemeMode}
            />
          )}

          {tab && typeof tab === "string" && (tab.startsWith("agent-") || tab.startsWith("agent_")) && activeAgent && (
            <AgentView
              agent={activeAgent}
              onToggleActive={handleToggleActive}
              onSaveDirectives={handleSaveDirectives}
              onRunTask={handleRunAgentTask}
            />
          )}

          <CommandBar
            isOpen={cmdKOpen}
            onClose={() => setCmdKOpen(false)}
            setTab={setTab}
            onTriggerMock={handleTriggerMock}
          />

          <RejectionPanel
            isOpen={rejectionId !== null}
            onClose={() => setRejectionId(null)}
            onSubmit={handleConfirmRejection}
            onSkip={() => handleConfirmRejection("Skipped explanation")}
          />
        </div>

        {notice && (
          <div
            role="status"
            className={`fixed bottom-6 right-6 z-[999] max-w-sm px-4 py-3 rounded-lg border text-xs shadow-xl ${
              notice.kind === "error"
                ? "bg-red-500/10 border-red-500/40 text-red-200"
                : "bg-[#181614] border-[#2f2a26] text-[#f7f2ea]"
            }`}
          >
            {notice.text}
          </div>
        )}
      </div>
    </TourProvider>
  );
}

function TourAutoStarter({ autoStart }: { autoStart: boolean }) {
  const { startTour } = useTour();
  useEffect(() => {
    if (autoStart) {
      const timer = setTimeout(() => startTour(), 400);
      return () => clearTimeout(timer);
    }
  }, [autoStart, startTour]);

  return null;
}
