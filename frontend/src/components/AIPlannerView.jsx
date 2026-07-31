import React, { useState, useEffect, useRef } from 'react';
import { 
  Cpu, 
  Sparkles, 
  Brain, 
  Truck, 
  Leaf, 
  DollarSign, 
  CheckCircle2, 
  ArrowRight, 
  Play, 
  RefreshCw, 
  ShieldCheck, 
  Zap, 
  Activity 
} from 'lucide-react';
import { api } from '../api';

export default function AIPlannerView({ onTriggerProcurement }) {
  const [activeStep, setActiveStep] = useState(0);
  const [isRunning, setIsRunning] = useState(false);
  const [selectedItem, setSelectedItem] = useState('itm_tomatoes');
  const [items, setItems] = useState([]);
  const [vendors, setVendors] = useState([]);
  const [recommendation, setRecommendation] = useState(null);
  const intervalRef = useRef(null);

  const steps = [
    { label: "Planning...", detail: "Parsing demand forecasts & safety stock constraints", icon: Brain },
    { label: "Comparing Suppliers...", detail: "Evaluating vendor lead times, pricing & reliability", icon: Truck },
    { label: "Calculating Carbon...", detail: "Computing fuel emissions & transport CO₂ impact", icon: Leaf },
    { label: "Generating Recommendation...", detail: "Synthesizing multi-agent optimal procurement strategy", icon: Sparkles }
  ];

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      const [itemList, vendorList] = await Promise.all([api.getItems(), api.getVendors()]);
      setItems(itemList || []);
      setVendors(vendorList || []);
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, []);

  const runPlannerSimulation = () => {
    setIsRunning(true);
    setActiveStep(0);
    setRecommendation(null);

    const interval = setInterval(() => {
      setActiveStep((prev) => {
        if (prev < steps.length - 1) {
          return prev + 1;
        } else {
          clearInterval(interval);
          intervalRef.current = null;
          setIsRunning(false);
          setRecommendation({
            vendor_name: "Green Grocer Ltd",
            vehicle_type: "Electric Cargo Van (Zero Direct Tailpipe)",
            price_per_unit: "$2.40 / kg",
            lead_time: "0.72 hours",
            carbon_score: "96.4 / 100",
            emissions_kg: "3.9 kg CO₂e",
            badge: "Top Eco Choice",
            reasoning: "Groq LLM selected Green Grocer Ltd: 64% lower carbon footprint than diesel suppliers with 100% on-time fulfillment history."
          });
          return prev;
        }
      });
    }, 1100);
    intervalRef.current = interval;
  };

  return (
    <div className="space-y-8 animate-blur-in">
      {/* Hero Section */}
      <div className="relative overflow-hidden glass-card p-8 md:p-12 rounded-3xl border border-cyan-500/30 bg-gradient-to-r from-[#0B314A]/60 via-[#005F73]/30 to-[#060A12]/80">
        <div className="absolute -right-16 -top-16 w-80 h-80 bg-cyan-500/15 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -left-16 -bottom-16 w-80 h-80 bg-teal-500/15 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 max-w-3xl space-y-5">
          <div className="inline-flex items-center space-x-2 px-3.5 py-1.5 rounded-full bg-cyan-500/10 border border-cyan-500/30 text-cyan-300 text-xs font-semibold uppercase tracking-wider">
            <Sparkles className="w-3.5 h-3.5 animate-spin" style={{ animationDuration: '6s' }} />
            <span>Autonomous Multi-Agent Procurement System</span>
          </div>

          <h1 className="text-4xl md:text-6xl font-extrabold text-white tracking-tight leading-tight">
            Procure Smarter. <br />
            <span className="gradient-text-cyan">Emit Less.</span>
          </h1>

          <p className="text-slate-300 text-base md:text-lg font-light leading-relaxed max-w-2xl">
            GRACE autonomously analyzes suppliers, prices, delivery routes, and carbon emissions to recommend the most sustainable procurement strategy in real time.
          </p>

          <div className="pt-2 flex flex-wrap items-center gap-4">
            <button
              onClick={runPlannerSimulation}
              disabled={isRunning}
              className="btn-glass-primary px-7 py-3.5 flex items-center space-x-2 text-sm uppercase tracking-wider font-bold"
            >
              <Zap className="w-4 h-4 text-[#040912] fill-current" />
              <span>{isRunning ? steps[activeStep].label : "Optimize Procurement"}</span>
            </button>

            <select
              value={selectedItem}
              onChange={(e) => setSelectedItem(e.target.value)}
              className="px-4 py-3 rounded-full bg-slate-900/80 text-cyan-300 border border-cyan-500/30 text-sm font-semibold focus:outline-none focus:border-cyan-400"
            >
              {items.map((i) => (
                <option key={i.item_id} value={i.item_id}>
                  {i.name} ({i.unit})
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* AI Thinking Animation Progress Bar */}
      {isRunning && (
        <div className="glass-card-spotlight p-6 rounded-2xl border-cyan-500/40 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <div className="w-4 h-4 rounded-full bg-cyan-400 animate-ping" />
              <span className="text-base font-bold text-white tracking-wide">
                {steps[activeStep].label}
              </span>
            </div>
            <span className="text-xs font-mono text-cyan-400">Step {activeStep + 1} of 4</span>
          </div>

          <p className="text-xs text-slate-300 font-mono">{steps[activeStep].detail}</p>

          {/* Progress bar */}
          <div className="w-full bg-slate-950 h-2 rounded-full overflow-hidden border border-slate-800">
            <div
              className="bg-gradient-to-r from-teal-500 to-cyan-400 h-full transition-all duration-700 ease-out shadow-[0_0_12px_rgba(4,228,216,0.8)]"
              style={{ width: `${((activeStep + 1) / 4) * 100}%` }}
            />
          </div>
        </div>
      )}

      {/* Multi-Agent Node Graph Workflow Visualizer */}
      <div className="glass-card-spotlight p-8 rounded-3xl space-y-6">
        <div className="flex items-center justify-between pb-4 border-b border-slate-800">
          <div>
            <h2 className="text-xl font-extrabold text-white flex items-center space-x-2.5">
              <Cpu className="w-5 h-5 text-cyan-400" />
              <span>Multi-Agent Procurement Workflow Graph</span>
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              Cooperating LangGraph nodes executing baseline inventory, forecasting, logistics scoring, and rescue logic.
            </p>
          </div>
          <span className="px-3 py-1 bg-cyan-500/10 border border-cyan-500/30 text-cyan-400 text-xs font-mono rounded-full">
            LangGraph Active
          </span>
        </div>

        {/* Nodes Grid */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 relative">
          {/* Node 1: Planner */}
          <div className={`p-5 rounded-2xl border transition-all ${activeStep >= 0 ? 'bg-[#0B314A]/40 border-cyan-400 shadow-lg shadow-cyan-500/10' : 'bg-slate-900/40 border-slate-800 opacity-60'}`}>
            <div className="flex items-center justify-between mb-2">
              <span className="text-[10px] font-mono text-cyan-300 uppercase tracking-widest">NODE 01</span>
              <Brain className="w-4 h-4 text-cyan-400" />
            </div>
            <h4 className="font-bold text-white text-sm">Planner Agent</h4>
            <p className="text-xs text-slate-400 mt-1">Formulates ordering goal & safety constraints</p>
          </div>

          {/* Node 2: Supplier & CELA */}
          <div className={`p-5 rounded-2xl border transition-all ${activeStep >= 1 ? 'bg-[#0B314A]/40 border-cyan-400 shadow-lg shadow-cyan-500/10' : 'bg-slate-900/40 border-slate-800 opacity-60'}`}>
            <div className="flex items-center justify-between mb-2">
              <span className="text-[10px] font-mono text-cyan-300 uppercase tracking-widest">NODE 02</span>
              <Truck className="w-4 h-4 text-teal-400" />
            </div>
            <h4 className="font-bold text-white text-sm">Supplier Agent (CELA)</h4>
            <p className="text-xs text-slate-400 mt-1">Scores vehicle emissions & transit times</p>
          </div>

          {/* Node 3: Carbon & FRA */}
          <div className={`p-5 rounded-2xl border transition-all ${activeStep >= 2 ? 'bg-[#0B314A]/40 border-cyan-400 shadow-lg shadow-cyan-500/10' : 'bg-slate-900/40 border-slate-800 opacity-60'}`}>
            <div className="flex items-center justify-between mb-2">
              <span className="text-[10px] font-mono text-cyan-300 uppercase tracking-widest">NODE 03</span>
              <Leaf className="w-4 h-4 text-emerald-400" />
            </div>
            <h4 className="font-bold text-white text-sm">Carbon Agent (FRA)</h4>
            <p className="text-xs text-slate-400 mt-1">Calculates CO₂e methane diversion & food rescue</p>
          </div>

          {/* Node 4: Reasoning Engine */}
          <div className={`p-5 rounded-2xl border transition-all ${activeStep >= 3 ? 'bg-[#0B314A]/40 border-cyan-400 shadow-lg shadow-cyan-500/10' : 'bg-slate-900/40 border-slate-800 opacity-60'}`}>
            <div className="flex items-center justify-between mb-2">
              <span className="text-[10px] font-mono text-cyan-300 uppercase tracking-widest">NODE 04</span>
              <Sparkles className="w-4 h-4 text-[#7FEDDF]" />
            </div>
            <h4 className="font-bold text-white text-sm">Reasoning Engine</h4>
            <p className="text-xs text-slate-400 mt-1">Groq LLM synthesizes optimal strategy</p>
          </div>
        </div>
      </div>

      {/* Supplier Comparison Glass Cards */}
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-xl font-bold text-white">Supplier Comparison Matrix</h3>
            <p className="text-xs text-slate-400">Live AI evaluation across pricing, transit carbon emissions, and reliability.</p>
          </div>
          <span className="text-xs text-cyan-400 font-mono">3 Qualified Suppliers</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* Optimal Supplier Card - Highlighted */}
          <div className="glass-card-glow glass-card-spotlight p-6 rounded-2xl relative overflow-hidden bg-gradient-to-b from-[#0B314A]/70 to-[#005F73]/30">
            <div className="absolute top-3 right-3 px-2.5 py-0.5 rounded-full bg-cyan-400/20 border border-cyan-400/50 text-cyan-300 text-[10px] font-bold uppercase tracking-wider">
              ✨ Recommended Optimal
            </div>

            <h4 className="text-lg font-extrabold text-white">Green Grocer Ltd</h4>
            <p className="text-xs text-slate-300 font-mono mt-0.5">Vehicle: Electric Cargo Van</p>

            <div className="mt-5 space-y-3 text-xs">
              <div className="flex justify-between pb-2 border-b border-slate-800">
                <span className="text-slate-400">Unit Price</span>
                <span className="font-bold text-white">$2.40 / kg</span>
              </div>
              <div className="flex justify-between pb-2 border-b border-slate-800">
                <span className="text-slate-400">Est. Lead Time</span>
                <span className="font-bold text-white">0.72 hours</span>
              </div>
              <div className="flex justify-between pb-2 border-b border-slate-800">
                <span className="text-slate-400">Carbon Footprint</span>
                <span className="font-bold text-cyan-300">3.9 kg CO₂e</span>
              </div>
              <div className="flex justify-between pb-2 border-b border-slate-800">
                <span className="text-slate-400">Logistics Score</span>
                <span className="font-bold text-emerald-400">96.4 / 100</span>
              </div>
            </div>

            <button
              onClick={() => onTriggerProcurement && onTriggerProcurement(selectedItem)}
              className="mt-6 w-full btn-glass-primary py-2.5 text-xs font-bold uppercase tracking-wider flex items-center justify-center space-x-2"
            >
              <span>Trigger PVA Auto-Order</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Supplier 2 */}
          <div className="glass-card-spotlight p-6 rounded-2xl">
            <div className="flex justify-between items-start">
              <div>
                <h4 className="text-lg font-bold text-white">Fresh Farms Co</h4>
                <p className="text-xs text-slate-400 font-mono mt-0.5">Vehicle: Hybrid Freight Truck</p>
              </div>
            </div>

            <div className="mt-5 space-y-3 text-xs">
              <div className="flex justify-between pb-2 border-b border-slate-800">
                <span className="text-slate-400">Unit Price</span>
                <span className="font-bold text-white">$2.25 / kg</span>
              </div>
              <div className="flex justify-between pb-2 border-b border-slate-800">
                <span className="text-slate-400">Est. Lead Time</span>
                <span className="font-bold text-white">1.10 hours</span>
              </div>
              <div className="flex justify-between pb-2 border-b border-slate-800">
                <span className="text-slate-400">Carbon Footprint</span>
                <span className="font-bold text-teal-300">6.2 kg CO₂e</span>
              </div>
              <div className="flex justify-between pb-2 border-b border-slate-800">
                <span className="text-slate-400">Logistics Score</span>
                <span className="font-bold text-slate-300">82.0 / 100</span>
              </div>
            </div>
          </div>

          {/* Supplier 3 */}
          <div className="glass-card-spotlight p-6 rounded-2xl">
            <div className="flex justify-between items-start">
              <div>
                <h4 className="text-lg font-bold text-white">Bulk Supply Direct</h4>
                <p className="text-xs text-slate-400 font-mono mt-0.5">Vehicle: Standard Diesel Semi</p>
              </div>
            </div>

            <div className="mt-5 space-y-3 text-xs">
              <div className="flex justify-between pb-2 border-b border-slate-800">
                <span className="text-slate-400">Unit Price</span>
                <span className="font-bold text-white">$2.10 / kg</span>
              </div>
              <div className="flex justify-between pb-2 border-b border-slate-800">
                <span className="text-slate-400">Est. Lead Time</span>
                <span className="font-bold text-white">2.40 hours</span>
              </div>
              <div className="flex justify-between pb-2 border-b border-slate-800">
                <span className="text-slate-400">Carbon Footprint</span>
                <span className="font-bold text-rose-400">14.8 kg CO₂e</span>
              </div>
              <div className="flex justify-between pb-2 border-b border-slate-800">
                <span className="text-slate-400">Logistics Score</span>
                <span className="font-bold text-slate-400">61.5 / 100</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* AI Recommendation Output Banner */}
      {recommendation && (
        <div className="glass-card-spotlight p-6 rounded-2xl border-cyan-500/40 bg-gradient-to-r from-[#0B314A]/80 to-[#00A0A9]/30">
          <div className="flex items-center space-x-3 mb-2">
            <ShieldCheck className="w-5 h-5 text-cyan-400" />
            <h3 className="text-base font-extrabold text-white uppercase tracking-wider">
              AI Multi-Agent Final Strategy Recommendation
            </h3>
          </div>
          <p className="text-xs text-slate-200 leading-relaxed font-mono">
            {recommendation.reasoning}
          </p>
        </div>
      )}
    </div>
  );
}
