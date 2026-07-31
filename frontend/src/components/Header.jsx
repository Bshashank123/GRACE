import React from 'react';
import { Leaf, Layers, Package, ShoppingCart, Activity, ShieldCheck, Truck, Sparkles, Cpu } from 'lucide-react';

export default function Header({ activeTab, setActiveTab }) {
  const tabs = [
    { id: 'dashboard', label: 'Dashboard', icon: Layers },
    { id: 'planner', label: 'AI Planner', icon: Cpu },
    { id: 'rescue', label: 'Food Rescue', icon: Sparkles },
    { id: 'orders', label: 'PVA Orders', icon: ShoppingCart },
    { id: 'vendors', label: 'Vendors', icon: Truck },
    { id: 'log', label: 'Inventory', icon: Package },
  ];

  return (
    <header className="sticky top-0 z-50 bg-[#060A12]/90 backdrop-blur-xl border-b border-cyan-500/20 shadow-lg shadow-cyan-950/20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16 gap-4">
          {/* Brand Logo */}
          <div className="flex items-center space-x-3 cursor-pointer shrink-0" onClick={() => setActiveTab('dashboard')}>
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-[#005F73] via-[#00A0A9] to-[#04E4D8] flex items-center justify-center shadow-lg shadow-cyan-500/25">
              <Leaf className="w-5 h-5 text-[#040912] fill-current" />
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <span className="font-extrabold text-xl tracking-tight text-white font-['Geist']">GRACE</span>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-cyan-500/10 text-cyan-300 font-bold border border-cyan-500/30 uppercase tracking-wider whitespace-nowrap">
                  5-AGENT SYSTEM
                </span>
              </div>
              <p className="text-[11px] text-slate-400 hidden sm:block font-mono">Green Restaurant Agentic Carbon Engine</p>
            </div>
          </div>

          {/* Navigation Tabs - Straight single line with no line wraps */}
          <nav className="flex items-center space-x-1.5 bg-[#0B314A]/40 p-1.5 rounded-2xl border border-cyan-500/20 overflow-x-auto no-scrollbar shrink-0">
            {tabs.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex items-center space-x-2 px-3.5 py-2 text-xs sm:text-sm font-semibold rounded-xl whitespace-nowrap transition-all duration-200 shrink-0 ${
                    isActive
                      ? 'btn-glass-primary shadow-lg shadow-cyan-500/20'
                      : 'text-slate-300 hover:text-white hover:bg-cyan-500/10'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="whitespace-nowrap">{tab.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Agent System Status */}
          <div className="hidden lg:flex items-center space-x-2 bg-[#0B314A]/50 border border-cyan-500/30 px-3.5 py-2 rounded-2xl shrink-0 whitespace-nowrap">
            <span className="relative flex h-2.5 w-2.5">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-cyan-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-cyan-400"></span>
            </span>
            <span className="text-xs font-semibold text-cyan-300 whitespace-nowrap">5 Agents Active</span>
            <ShieldCheck className="w-4 h-4 text-cyan-400 shrink-0" />
          </div>
        </div>
      </div>
    </header>
  );
}


