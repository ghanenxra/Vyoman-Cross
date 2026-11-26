'use client';

import {
  Globe,
  Radio,
  Calendar,
  Compass,
  Settings,
  ShieldCheck,
} from 'lucide-react';

interface SidebarProps {
  activeTab: 'dashboard' | 'tracking' | 'forecast' | 'skyview' | 'settings';
  onTabChange: (tab: 'dashboard' | 'tracking' | 'forecast' | 'skyview' | 'settings') => void;
}

export default function Sidebar({ activeTab, onTabChange }: SidebarProps) {
  const navItems: {
    id: 'dashboard' | 'tracking' | 'forecast' | 'skyview' | 'settings';
    label: string;
    icon: typeof Globe;
  }[] = [
    { id: 'dashboard', label: 'Atlas Overview', icon: Globe },
    { id: 'tracking', label: '3D Orbit View', icon: Radio },
    { id: 'forecast', label: '7-Day Passes', icon: Calendar },
    { id: 'skyview', label: 'Polar Radar', icon: Compass },
    { id: 'settings', label: 'Parameters', icon: Settings },
  ];

  return (
    <aside className="w-14 md:w-52 bg-vc-surface border-r border-vc-border flex flex-col justify-between p-2 md:p-3 shrink-0 select-none">
      <nav aria-label="Primary navigation" className="space-y-1">
        <div className="text-[10px] font-mono uppercase tracking-wider text-vc-dim px-2.5 py-1 hidden md:block">
          Workspace
        </div>

        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onTabChange(item.id)}
              aria-current={isActive ? 'page' : undefined}
              title={item.label}
              className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs font-mono transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-vc-accent ${
                isActive
                  ? 'bg-vc-accent-soft text-vc-accent border border-vc-accent/30 font-semibold'
                  : 'text-vc-muted hover:text-vc-text hover:bg-vc-surface-alt border border-transparent'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span className="hidden md:inline truncate">{item.label}</span>
            </button>
          );
        })}
      </nav>

      <div className="border-t border-vc-border pt-3 space-y-2">
        <div className="bg-vc-bg border border-vc-border rounded-lg p-2.5 hidden md:block">
          <div className="flex items-center gap-1.5 text-[10px] font-mono text-vc-success font-semibold">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>LEO SHELL ENGINE</span>
          </div>
          <div className="text-[10px] font-mono text-vc-dim mt-1 leading-relaxed">
            ~9,000 Starlink (330-490 km)
            <br />
            ~1,000 Other LEO (~7.6 km/s)
          </div>
        </div>
      </div>
    </aside>
  );
}
