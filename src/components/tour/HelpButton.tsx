"use client";

import React from "react";
import { HelpCircle } from "lucide-react";

interface HelpButtonProps {
  sectionId: string;
  onClick: (sectionId: string) => void;
  className?: string;
}

export function HelpButton({ sectionId, onClick, className = "" }: HelpButtonProps) {
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onClick(sectionId);
      }}
      className={`inline-flex items-center justify-center w-5 h-5 rounded-full bg-[#211e1b] border border-[#2f2a26] text-[#8a7f70] hover:text-orange-400 hover:border-orange-500/50 hover:bg-orange-500/10 transition-all cursor-pointer shadow-xs ${className}`}
      title="Click to view explanation for this section"
      aria-label="Section explanation help"
    >
      <HelpCircle size={12} />
    </button>
  );
}
