import React, { useState, useEffect } from 'react';
import Header from './components/Header';
import SustainabilityStats from './components/SustainabilityStats';
import Dashboard from './components/Dashboard';
import LogForm from './components/LogForm';
import OrdersView from './components/OrdersView';
import VendorsView from './components/VendorsView';
import FoodRescueView from './components/FoodRescueView';
import { api } from './api';

import AIPlannerView from './components/AIPlannerView';

export default function App() {
  const [activeTab, setActiveTab] = useState('dashboard');
  const [items, setItems] = useState([]);
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [selectedOrderId, setSelectedOrderId] = useState(null);

  const refreshData = async () => {
    try {
      const [itemsData, summaryData] = await Promise.all([
        api.getItems(),
        api.getSummary()
      ]);
      setItems(itemsData);
      setSummary(summaryData);
    } catch (err) {
      console.error('Error fetching data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    refreshData();
    const interval = setInterval(() => {
      refreshData();
    }, 4000);
    return () => clearInterval(interval);
  }, []);

  const handleTriggerOrder = (orderId) => {
    setSelectedOrderId(orderId);
    setActiveTab('orders');
  };

  const handleTriggerProcurementFromPlanner = async (itemId) => {
    try {
      const res = await api.triggerProcurement(itemId);
      if (res && res.order_id) {
        setSelectedOrderId(res.order_id);
        setActiveTab('orders');
      }
    } catch (err) {
      console.error(err);
    }
  };

  return (
    <div className="min-h-screen bg-[#060A12] text-slate-100 flex flex-col selection:bg-cyan-500/30 selection:text-cyan-300">
      <Header activeTab={activeTab} setActiveTab={setActiveTab} />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <SustainabilityStats summary={summary} />

        {loading ? (
          <div className="text-center py-20 text-cyan-400 font-medium animate-pulse">
            Connecting to GRACE Multi-Agent Services...
          </div>
        ) : (
          <>
            {activeTab === 'dashboard' && (
              <Dashboard
                items={items}
                summary={summary}
                onRefresh={refreshData}
                onTriggerOrder={handleTriggerOrder}
              />
            )}

            {activeTab === 'planner' && (
              <AIPlannerView onTriggerProcurement={handleTriggerProcurementFromPlanner} />
            )}

            {activeTab === 'log' && (
              <LogForm items={items} onLogAdded={refreshData} />
            )}

            {activeTab === 'rescue' && (
              <FoodRescueView />
            )}

            {activeTab === 'vendors' && (
              <VendorsView />
            )}

            {activeTab === 'orders' && (
              <OrdersView selectedOrderId={selectedOrderId} />
            )}
          </>
        )}
      </main>

      <footer className="border-t border-slate-800/80 bg-slate-950/60 py-6">
        <div className="max-w-7xl mx-auto px-4 text-center text-xs text-slate-500 flex flex-col sm:flex-row items-center justify-between gap-2">
          <span>GRACE — Green Restaurant Agentic Carbon Engine</span>
          <span>FEFO Engine + DFA Forecasting + CELA Carbon + PVA LangGraph + FRA Food Rescue</span>
        </div>
      </footer>
    </div>
  );
}

