import React from 'react';
import { Leaf, Trash2, Clock, AlertTriangle, TrendingUp, Sparkles, Flame, ShieldAlert, Heart } from 'lucide-react';

export default function SustainabilityStats({ summary }) {
  const carbonSaved = summary?.carbon_saved_kg_month || 0;
  const wasteTracked = summary?.waste_kg_month || 0;
  const foodRescued = summary?.food_rescued_kg_month || 0;
  const mealsSaved = summary?.meals_saved_month || 0;
  const pendingOrders = summary?.pending_orders_count || 0;
  const expiringCount = summary?.items_near_expiry?.length || 0;
  const methanePrevented = (foodRescued * 2.5).toFixed(1);

  return (
    <div className="space-y-4 mb-8">
      {/* Featured Sustainability Header Banner */}
      <div className="bg-gradient-to-r from-emerald-950/80 via-teal-950/60 to-slate-950 border border-emerald-500/30 rounded-2xl p-5 shadow-xl relative overflow-hidden">
        <div className="absolute top-0 right-0 w-96 h-96 bg-emerald-500/10 rounded-full blur-3xl -mr-20 -mt-20 pointer-events-none" />
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 relative z-10">
          <div className="flex items-center space-x-3">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-emerald-500 via-teal-400 to-cyan-400 flex items-center justify-center shadow-lg shadow-emerald-500/30">
              <Leaf className="w-6 h-6 text-slate-950 font-bold" />
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <span className="text-xs font-bold uppercase tracking-widest text-emerald-400">Carbon & Waste Impact Ledger</span>
                <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 text-[10px] font-semibold border border-emerald-500/30">
                  REAL-TIME SAVINGS
                </span>
              </div>
              <h2 className="text-xl font-bold text-white mt-0.5">Automated Carbon Footprint & Zero-Waste Engine</h2>
            </div>
          </div>

          <div className="flex items-center space-x-6 bg-slate-900/80 border border-slate-800 rounded-xl px-4 py-2 text-xs">
            <div>
              <span className="text-slate-400 block text-[10px]">Combined CO₂e Saved</span>
              <span className="text-emerald-400 font-extrabold text-base">{(carbonSaved + parseFloat(methanePrevented)).toFixed(1)} kg</span>
            </div>
            <div className="w-px h-8 bg-slate-800" />
            <div>
              <span className="text-slate-400 block text-[10px]">Zero-Waste Yield</span>
              <span className="text-teal-400 font-extrabold text-base">~{mealsSaved} meals</span>
            </div>
          </div>
        </div>
      </div>

      {/* 4 Key Metric Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Carbon Saved Card */}
        <div className="glass-card glass-card-hover p-5 rounded-2xl relative overflow-hidden group border-emerald-500/30 bg-emerald-950/10">
          <div className="absolute -right-4 -bottom-4 w-24 h-24 bg-emerald-500/10 rounded-full blur-xl group-hover:bg-emerald-500/20 transition-all" />
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-bold text-emerald-400 uppercase tracking-wider">Logistics CO₂ Saved</span>
            <div className="p-2.5 rounded-xl bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
              <Leaf className="w-5 h-5" />
            </div>
          </div>
          <div className="flex items-baseline space-x-2">
            <span className="text-3xl font-extrabold text-white tracking-tight">{carbonSaved}</span>
            <span className="text-sm font-semibold text-emerald-400">kg CO₂</span>
          </div>
          <div className="mt-3 flex items-center text-xs text-slate-300">
            <TrendingUp className="w-3.5 h-3.5 text-emerald-400 mr-1 flex-shrink-0" />
            <span>CELA Agent low-emission routing</span>
          </div>
        </div>

        {/* Food Rescued Card */}
        <div className="glass-card glass-card-hover p-5 rounded-2xl relative overflow-hidden group border-teal-500/30 bg-teal-950/10">
          <div className="absolute -right-4 -bottom-4 w-24 h-24 bg-teal-500/10 rounded-full blur-xl group-hover:bg-teal-500/20 transition-all" />
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-bold text-teal-400 uppercase tracking-wider">Food Rescued from Waste</span>
            <div className="p-2.5 rounded-xl bg-teal-500/20 text-teal-300 border border-teal-500/30">
              <Sparkles className="w-5 h-5" />
            </div>
          </div>
          <div className="flex items-baseline space-x-2">
            <span className="text-3xl font-extrabold text-white tracking-tight">{foodRescued}</span>
            <span className="text-sm font-semibold text-teal-400">kg rescued</span>
          </div>
          <div className="mt-3 flex items-center text-xs text-slate-300">
            <Heart className="w-3.5 h-3.5 text-teal-400 mr-1 flex-shrink-0" />
            <span>~{mealsSaved} meals provided to community</span>
          </div>
        </div>

        {/* Landfill Methane Prevented Card */}
        <div className="glass-card glass-card-hover p-5 rounded-2xl relative overflow-hidden group border-cyan-500/30 bg-cyan-950/10">
          <div className="absolute -right-4 -bottom-4 w-24 h-24 bg-cyan-500/10 rounded-full blur-xl group-hover:bg-cyan-500/20 transition-all" />
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-bold text-cyan-400 uppercase tracking-wider">Landfill Methane Diverted</span>
            <div className="p-2.5 rounded-xl bg-cyan-500/20 text-cyan-300 border border-cyan-500/30">
              <Flame className="w-5 h-5" />
            </div>
          </div>
          <div className="flex items-baseline space-x-2">
            <span className="text-3xl font-extrabold text-white tracking-tight">{methanePrevented}</span>
            <span className="text-sm font-semibold text-cyan-400">kg CO₂e</span>
          </div>
          <div className="mt-3 flex items-center text-xs text-slate-300">
            <ShieldAlert className="w-3.5 h-3.5 text-cyan-400 mr-1 flex-shrink-0" />
            <span>FRA Agent zero-landfill diversion</span>
          </div>
        </div>

        {/* Expiry & Pending Status */}
        <div className="glass-card glass-card-hover p-5 rounded-2xl relative overflow-hidden group border-amber-500/30 bg-amber-950/10">
          <div className="absolute -right-4 -bottom-4 w-24 h-24 bg-amber-500/10 rounded-full blur-xl group-hover:bg-amber-500/20 transition-all" />
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-bold text-amber-400 uppercase tracking-wider">Expiring Batches</span>
            <div className="p-2.5 rounded-xl bg-amber-500/20 text-amber-300 border border-amber-500/30">
              <AlertTriangle className="w-5 h-5" />
            </div>
          </div>
          <div className="flex items-baseline space-x-2">
            <span className="text-3xl font-extrabold text-white tracking-tight">{expiringCount}</span>
            <span className="text-sm font-semibold text-amber-400">batches (&lt;3d)</span>
          </div>
          <div className="mt-3 flex items-center text-xs text-slate-300">
            <Clock className="w-3.5 h-3.5 text-amber-400 mr-1 flex-shrink-0" />
            <span>{pendingOrders} active POs pending</span>
          </div>
        </div>
      </div>
    </div>
  );
}

