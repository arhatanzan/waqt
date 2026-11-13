"use client";

import { createContext, useContext, useEffect, useState } from "react";
import { BookOpen, GraduationCap, Settings } from "lucide-react";

const QuranNavigationContext = createContext<{
  browseOpen: boolean;
  setBrowseOpen: React.Dispatch<React.SetStateAction<boolean>>;
  toolsOpen: boolean;
  setToolsOpen: React.Dispatch<React.SetStateAction<boolean>>;
  panel: "learn" | "settings";
  setPanel: React.Dispatch<React.SetStateAction<"learn" | "settings">>;
} | null>(null);

export function QuranNavigationProvider({ children }: { children: React.ReactNode }) {
  const [browseOpen, setBrowseOpen] = useState(false);
  const [toolsOpen, setToolsOpen] = useState(false);
  const [panel, setPanel] = useState<"learn" | "settings">("settings");
  useEffect(() => {
    const compactLayout = window.matchMedia("(max-width: 1200px)");
    function updatePanes() {
      setBrowseOpen(!compactLayout.matches);
      setToolsOpen(!compactLayout.matches);
    }
    updatePanes();
    compactLayout.addEventListener("change", updatePanes);
    return () => compactLayout.removeEventListener("change", updatePanes);
  }, []);
  return <QuranNavigationContext.Provider value={{ browseOpen, setBrowseOpen, toolsOpen, setToolsOpen, panel, setPanel }}>{children}</QuranNavigationContext.Provider>;
}

export function useQuranNavigation() {
  const context = useContext(QuranNavigationContext);
  if (!context) throw new Error("Quran navigation requires QuranNavigationProvider.");
  return context;
}

export function QuranNavigationMenu() {
  const { browseOpen, setBrowseOpen, toolsOpen, setToolsOpen, panel, setPanel } = useQuranNavigation();
  return <div className="quran-subnav" role="group" aria-label="Quran navigation">
    <button className={browseOpen ? "active" : ""} aria-expanded={browseOpen} aria-controls="quran-index" title="Browse" onClick={() => setBrowseOpen(!browseOpen)}><BookOpen size={16} /><span>Browse</span></button>
    <button className={toolsOpen && panel === "learn" ? "active" : ""} aria-expanded={toolsOpen && panel === "learn"} aria-controls="quran-settings" title="Learn" onClick={() => { setPanel("learn"); setToolsOpen(panel === "learn" ? !toolsOpen : true); }}><GraduationCap size={16} /><span>Learn</span></button>
    <button className={toolsOpen && panel === "settings" ? "active" : ""} aria-expanded={toolsOpen && panel === "settings"} aria-controls="quran-settings" title="Settings" onClick={() => { setPanel("settings"); setToolsOpen(panel === "settings" ? !toolsOpen : true); }}><Settings size={16} /><span>Settings</span></button>
  </div>;
}
