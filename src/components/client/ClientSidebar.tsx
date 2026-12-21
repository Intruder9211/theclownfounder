"use client";

import React from "react";
import { 
  Home, 
  Briefcase, 
  FileCheck2, 
  MessageSquare, 
  FolderDown, 
  Clock, 
  User, 
  LogOut,
  ShieldCheck
} from "lucide-react";
import { ClownAiLogoMark } from "@/app/components/ClownAiLogoMark";

interface ClientSidebarProps {
  currentTab: string;
  setTab: (tab: string) => void;
  clientEmail: string;
  clientCompany?: string;
  onSignOut: () => void;
}

export function ClientSidebar({ currentTab, setTab, clientEmail, clientCompany, onSignOut }: ClientSidebarProps) {
  const navItems = [
    { id: "home", label: "Home", icon: <Home size={15} /> },
    { id: "projects", label: "Projects", icon: <Briefcase size={15} /> },
    { id: "proposals", label: "Proposals", icon: <FileCheck2 size={15} /> },
    { id: "support", label: "Support Chat", icon: <MessageSquare size={15} /> },
    { id: "files", label: "Files", icon: <FolderDown size={15} /> },
    { id: "timeline", label: "Timeline", icon: <Clock size={15} /> },
    { id: "profile", label: "Profile", icon: <User size={15} /> },
  ];

  return (
    <aside className="w-60 bg-[#0f0e0c] border-r border-[#2f2a26] flex flex-col justify-between p-4 select-none shrink-0 font-sans text-xs text-[#f7f2ea]">
      
      {/* Top Section */}
      <div className="space-y-6">
        
        {/* Header Logo */}
        <div className="flex items-center gap-2.5 px-2 py-1">
          <ClownAiLogoMark className="w-6 h-6" />
          <div className="flex flex-col">
            <span className="font-bold text-sm tracking-tight text-[#f7f2ea]">clownfounder</span>
            <span className="text-[10px] font-mono text-emerald-400 font-semibold tracking-wide">
              CLIENT PORTAL
            </span>
          </div>
        </div>

        {/* Client Profile Badge */}
        <div className="p-3 rounded-lg bg-[#181614] border border-[#2f2a26] space-y-1">
          <span className="text-[10px] font-mono text-[#8a7f70] uppercase tracking-wider block">Connected Account</span>
          <span className="font-semibold text-xs text-[#f7f2ea] block truncate">
            {clientCompany || "Client Workspace"}
          </span>
          <span className="text-[11px] text-[#b3a899] block truncate">{clientEmail}</span>
        </div>

        {/* Small Navigation List */}
        <nav className="space-y-1">
          {navItems.map((item) => {
            const isActive = currentTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setTab(item.id)}
                className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-md font-medium text-xs transition-all cursor-pointer ${
                  isActive
                    ? "bg-[#211e1b] text-[#f7f2ea] border border-[#2f2a26] shadow-xs"
                    : "text-[#b3a899] hover:text-[#f7f2ea] hover:bg-[#181614]"
                }`}
              >
                <span className={isActive ? "text-emerald-400" : "text-[#8a7f70]"}>
                  {item.icon}
                </span>
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Footer System & Sign Out */}
      <div className="pt-4 border-t border-[#2f2a26] space-y-3">
        <div className="flex items-center gap-2 text-[10px] text-[#8a7f70] px-2">
          <ShieldCheck size={12} className="text-emerald-400" />
          <span>Encrypted Client Channel</span>
        </div>

        <button
          onClick={onSignOut}
          className="w-full flex items-center gap-2 px-3 py-2 rounded-md bg-[#181614] hover:bg-red-500/10 text-[#b3a899] hover:text-red-400 border border-[#2f2a26] hover:border-red-500/30 transition-all text-xs font-medium cursor-pointer"
        >
          <LogOut size={14} />
          <span>Sign Out Portal</span>
        </button>
      </div>

    </aside>
  );
}
