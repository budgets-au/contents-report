"use client";

import { useState } from "react";
import { Sidebar } from "./sidebar";
import { BottomNav } from "./bottom-nav";
import type { InventoryOption } from "./inventory-panel";

export function Shell({ children, isAdmin = false, inventories = null, activeInventory = null }: {
  children: React.ReactNode;
  isAdmin?: boolean;
  inventories?: InventoryOption[] | null;
  activeInventory?: string | null;
}) {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  return (
    <div className="flex min-h-screen bg-stone-50 dark:bg-gray-950">
      <Sidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} isAdmin={isAdmin} inventories={inventories} activeInventory={activeInventory} />

      {/* Main content — offset by sidebar on desktop only (no offset when printing) */}
      <div className="flex-1 lg:ms-64 print:ms-0 flex flex-col min-h-screen min-w-0 overflow-x-clip">
        {/* Inject onMenuClick into children via context would be complex;
            instead we pass it via a slot prop pattern using a wrapper */}
        <ShellContext.Provider value={{ openSidebar: () => setSidebarOpen(true) }}>
          {children}
        </ShellContext.Provider>
      </div>

      {/* Mobile bottom tab bar */}
      <BottomNav />
    </div>
  );
}

import { createContext, useContext } from "react";

interface ShellContextValue {
  openSidebar: () => void;
}

export const ShellContext = createContext<ShellContextValue>({ openSidebar: () => {} });
export const useShell = () => useContext(ShellContext);
