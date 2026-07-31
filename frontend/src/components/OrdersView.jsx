import React, { useState, useEffect, useRef } from 'react';
import { ShoppingCart, Clock, CheckCircle, AlertTriangle, XCircle, ArrowRight, RefreshCw, Leaf } from 'lucide-react';
import { api } from '../api';
import OrderTimeline from './OrderTimeline';

export default function OrdersView({ selectedOrderId }) {
  const [orders, setOrders] = useState([]);
  const [activeOrder, setActiveOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const activeOrderRef = useRef(null);

  const fetchOrders = async (targetOrderId = null) => {
    setRefreshing(true);
    try {
      const data = await api.getOrders();
      setOrders(data);
      if (data.length > 0) {
        const currentId = targetOrderId || activeOrderRef.current || selectedOrderId;
        const found = data.find((o) => o.order_id === currentId) || data[0];
        try {
          const detail = await api.getOrderDetail(found.order_id);
          setActiveOrder(detail);
          activeOrderRef.current = detail.order_id;
        } catch {
          setActiveOrder(found);
          activeOrderRef.current = found.order_id;
        }
      } else {
        setActiveOrder(null);
        activeOrderRef.current = null;
      }
    } catch (err) {
      console.error('Error fetching orders:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchOrders(selectedOrderId);
    const interval = setInterval(() => {
      fetchOrders();
    }, 4000);
    return () => clearInterval(interval);
  }, [selectedOrderId]);

  const handleSelectOrder = async (orderId) => {
    try {
      const detail = await api.getOrderDetail(orderId);
      setActiveOrder(detail);
      activeOrderRef.current = detail.order_id;
    } catch (err) {
      console.error(err);
    }
  };

  const getStatusBadge = (status) => {
    switch (status) {
      case 'confirmed':
        return <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">CONFIRMED</span>;
      case 'pending':
        return <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-cyan-500/10 text-cyan-400 border border-cyan-500/20">PENDING</span>;
      case 'escalated':
        return <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-rose-500/10 text-rose-400 border border-rose-500/20">ESCALATED</span>;
      default:
        return <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-slate-800 text-slate-400 border border-slate-700">{status?.toUpperCase()}</span>;
    }
  };

  if (loading) {
    return <div className="text-center py-12 text-slate-400 font-medium animate-pulse">Loading PVA Orders & LangGraph Timelines...</div>;
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
      {/* Left List Pane */}
      <div className="lg:col-span-5 space-y-4">
        <div className="flex items-center justify-between mb-2">
          <h2 className="text-lg font-bold text-white flex items-center space-x-2">
            <ShoppingCart className="w-5 h-5 text-emerald-400" />
            <span>PVA Orders ({orders.length})</span>
          </h2>
          <button 
            onClick={() => fetchOrders(activeOrder?.order_id)} 
            disabled={refreshing}
            className="flex items-center space-x-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 text-xs font-semibold transition disabled:opacity-50"
            title="Refresh PVA Orders & Timeline"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin text-emerald-400' : ''}`} />
            <span>{refreshing ? 'Refreshing...' : 'Refresh Orders'}</span>
          </button>
        </div>

        <div className="space-y-3">
          {orders.map((o) => {
            const isSelected = activeOrder?.order_id === o.order_id;
            return (
              <div
                key={o.order_id}
                onClick={() => handleSelectOrder(o.order_id)}
                className={`p-4 rounded-xl cursor-pointer transition border ${
                  isSelected
                    ? 'bg-slate-800/90 border-emerald-500/40 shadow-lg shadow-emerald-500/10'
                    : 'glass-card glass-card-hover border-slate-800'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs text-slate-400">#{String(o.order_id || '').slice(0, 8)}</span>
                  {getStatusBadge(o.status)}
                </div>

                <div className="mt-2 flex items-baseline justify-between">
                  <h3 className="font-bold text-white text-base">{o.item_name}</h3>
                  <span className="text-sm font-semibold text-emerald-400">{o.requested_qty} units</span>
                </div>

                <div className="mt-2 flex items-center justify-between text-xs text-slate-400 border-t border-slate-800/60 pt-2">
                  <span>Vendor: <strong className="text-slate-300">{o.vendor_name}</strong></span>
                  <div className="flex items-center space-x-1 text-emerald-400">
                    <Leaf className="w-3 h-3" />
                    <span>{o.emissions_kg || 1.8}kg CO₂</span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Right Detail Pane */}
      <div className="lg:col-span-7 space-y-6">
        {activeOrder ? (
          <div className="space-y-6">
            {/* Header Detail Card */}
            <div className="glass-card rounded-2xl p-6">
              <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-800">
                <div>
                  <span className="text-xs font-mono text-slate-400">ORDER ID: {activeOrder.order_id}</span>
                  <h2 className="text-2xl font-extrabold text-white mt-0.5">{activeOrder.item_name}</h2>
                </div>
                <div>{getStatusBadge(activeOrder.status)}</div>
              </div>

              <div className="grid grid-cols-3 gap-4 mt-4 text-center">
                <div className="p-3 bg-slate-900/60 rounded-xl border border-slate-800">
                  <span className="text-[11px] text-slate-400 uppercase font-semibold block">Requested Qty</span>
                  <span className="text-lg font-bold text-white">{activeOrder.requested_qty}</span>
                </div>
                <div className="p-3 bg-slate-900/60 rounded-xl border border-slate-800">
                  <span className="text-[11px] text-slate-400 uppercase font-semibold block">Final Confirmed</span>
                  <span className="text-lg font-bold text-emerald-400">{activeOrder.final_qty || 'Pending'}</span>
                </div>
                <div className="p-3 bg-slate-900/60 rounded-xl border border-slate-800">
                  <span className="text-[11px] text-slate-400 uppercase font-semibold block">Carbon Footprint</span>
                  <span className="text-lg font-bold text-teal-400">{activeOrder.emissions_kg || 1.8}kg CO₂</span>
                </div>
              </div>
            </div>

            {/* Live Discord Integration Info Box */}
            <div className="glass-card rounded-2xl p-5 border-emerald-500/20 bg-slate-950/80">
              <div className="flex items-center justify-between pb-3 border-b border-slate-800">
                <div className="flex items-center space-x-2">
                  <div className="w-3 h-3 rounded-full bg-emerald-500 animate-pulse" />
                  <h3 className="text-sm font-bold text-emerald-400 uppercase tracking-wider flex items-center space-x-1.5">
                    <ShoppingCart className="w-4 h-4" />
                    <span>Live Discord Server Integration</span>
                  </h3>
                </div>
                <span className="text-[11px] text-slate-400 font-mono px-2 py-0.5 bg-slate-900 rounded border border-slate-800">
                  #{activeOrder.vendor_name ? activeOrder.vendor_name.toLowerCase().replace(/\s+/g, '-') : 'vendor-channel'}
                </span>
              </div>
              <div className="mt-3 text-xs text-slate-300 space-y-2">
                <p>
                  🚀 This order was posted directly to your live Discord server in channel <strong className="text-emerald-400 font-mono">#{activeOrder.vendor_name ? activeOrder.vendor_name.toLowerCase().replace(/\s+/g, '-') : 'vendor-channel'}</strong> via GRACE PVA Bot.
                </p>
                <p className="text-slate-400 text-[11px]">
                  When vendors reply in the Discord server channel, GRACE's Discord bot webhook automatically ingests their response and advances the LangGraph procurement state in real time.
                </p>
              </div>
            </div>

            {/* Stepper Timeline */}
            <div className="glass-card rounded-2xl p-6">
              <h3 className="text-sm font-bold text-white uppercase tracking-wider mb-4 flex items-center space-x-2">
                <Clock className="w-4 h-4 text-emerald-400" />
                <span>LangGraph Agent State Transition Timeline</span>
              </h3>
              <OrderTimeline timeline={activeOrder.timeline} />
            </div>
          </div>
        ) : (
          <div className="glass-card rounded-2xl p-12 text-center text-slate-400">
            Select an order on the left to inspect PVA LangGraph timeline and live Discord status.
          </div>
        )}
      </div>
    </div>
  );
}

