"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { getClientPortalData } from "@/app/actions/portal";
import { signOut } from "@/app/actions/auth";
import { ClientSidebar } from "@/components/client/ClientSidebar";
import { ClientHomeView } from "@/components/client/ClientHomeView";
import { ClientProjectsView } from "@/components/client/ClientProjectsView";
import { ClientProposalsView } from "@/components/client/ClientProposalsView";
import { ClientSupportChatView } from "@/components/client/ClientSupportChatView";
import { ClientFilesView } from "@/components/client/ClientFilesView";
import { ClientTimelineView } from "@/components/client/ClientTimelineView";
import { ClientProfileView } from "@/components/client/ClientProfileView";

export default function ClientPortalPage() {
  const router = useRouter();
  const [currentTab, setCurrentTab] = useState("home");
  const [clientData, setClientData] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);

  // Who you are comes from the signed session cookie on the server, never from the browser.
  const loadData = async () => {
    try {
      const data = await getClientPortalData();
      setClientData(data);
      setLoadFailed(false);
    } catch (err) {
      console.error(err);
      setLoadFailed(true);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleSignOut = async () => {
    await signOut();
    router.push("/");
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#09090b] flex items-center justify-center text-xs text-[#a1a1aa] font-mono">
        Loading Client Portal...
      </div>
    );
  }

  if (loadFailed || !clientData) {
    return (
      <div className="min-h-screen bg-[#09090b] flex flex-col gap-3 items-center justify-center text-xs text-[#a1a1aa] font-mono">
        <span>Your session has expired or the portal couldn&apos;t be loaded.</span>
        <button onClick={handleSignOut} className="px-3 py-1.5 rounded bg-indigo-600 text-white cursor-pointer">
          Sign in again
        </button>
      </div>
    );
  }

  const clientInfo = clientData.client || {};
  const clientEmail: string = clientInfo.email || "";

  return (
    <div className="flex h-screen bg-[#09090b] text-[#fafafa] overflow-hidden select-none font-sans">
      
      {/* Client Minimal Sidebar */}
      <ClientSidebar
        currentTab={currentTab}
        setTab={setCurrentTab}
        clientEmail={clientEmail}
        clientCompany={clientInfo.company || clientInfo.name}
        onSignOut={handleSignOut}
      />

      {/* Client Main Workspace */}
      <main className="flex-1 overflow-y-auto p-6 md:p-8">
        {currentTab === "home" && (
          <ClientHomeView
            clientName={clientInfo.name || "Client"}
            companyName={clientInfo.company}
            projects={clientData.projects}
            proposals={clientData.proposals}
            timeline={clientData.timeline}
            supportChat={clientData.supportChat}
            setTab={setCurrentTab}
          />
        )}

        {currentTab === "projects" && (
          <ClientProjectsView projects={clientData.projects} />
        )}

        {currentTab === "proposals" && (
          <ClientProposalsView
            proposals={clientData.proposals}
            onRefresh={() => loadData()}
            setTab={setCurrentTab}
          />
        )}

        {currentTab === "support" && (
          <ClientSupportChatView
            clientEmail={clientEmail}
            supportChat={clientData.supportChat}
            onRefresh={() => loadData()}
          />
        )}

        {currentTab === "files" && (
          <ClientFilesView files={clientData.files} />
        )}

        {currentTab === "timeline" && (
          <ClientTimelineView timeline={clientData.timeline} />
        )}

        {currentTab === "profile" && (
          <ClientProfileView
            client={clientInfo}
            clientEmail={clientEmail}
            onRefresh={() => loadData()}
          />
        )}
      </main>

    </div>
  );
}
