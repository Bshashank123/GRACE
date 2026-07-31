import React, { useState } from 'react';
import { Package, AlertTriangle, ArrowUpRight, Zap, RefreshCw, Layers, ShieldCheck, CheckCircle2, Edit3, Trash2, X, Save } from 'lucide-react';
import { api } from '../api';

export default function Dashboard({ items, summary, onRefresh, onTriggerOrder }) {
  const [triggeringId, setTriggeringId] = useState(null);
  const [notification, setNotification] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const [editData, setEditData] = useState({});
  const [deletingId, setDeletingId] = useState(null);

  const handleAutoReorder = async (item) => {
    setTriggeringId(item.item_id);
    try {
      const res = await api.triggerProcurement(item.item_id);
      if (res.status === 'no_reorder_needed') {
        setNotification({ type: 'info', text: res.message });
      } else {
        setNotification({
          type: 'success',
          text: `Auto-Reorder initiated for ${item.name}! Order #${String(res.order_id || '').slice(0, 8)} sent to Discord (${res.vendor_name}).`
        });
        if (onTriggerOrder) onTriggerOrder(res.order_id);
      }
      onRefresh();
    } catch (err) {
      setNotification({ type: 'error', text: `Failed to trigger reorder: ${err.message}` });
    } finally {
      setTriggeringId(null);
    }
  };

  const startEditing = (item) => {
    setEditingId(item.item_id);
    setEditData({
      name: item.name,
      unit: item.unit,
      min_threshold: item.min_threshold || 10.0,
    });
  };

  const cancelEditing = () => {
    setEditingId(null);
    setEditData({});
  };

  const handleSaveEdit = async (itemId) => {
    try {
      await api.updateItem(itemId, editData);
      setNotification({ type: 'success', text: `Item updated successfully!` });
      setEditingId(null);
      setEditData({});
      onRefresh();
    } catch (err) {
      setNotification({ type: 'error', text: `Failed to update item: ${err.message}` });
    }
  };

  const handleDelete = async (itemId, itemName) => {
    try {
      await api.deleteItem(itemId);
      setNotification({ type: 'success', text: `"${itemName}" deleted from inventory.` });
      setDeletingId(null);
      onRefresh();
    } catch (err) {
      setNotification({ type: 'error', text: `Failed to delete: ${err.message}` });
    }
  };

  return (
    <div className="space-y-8">
      {/* Toast Notification */}
      {notification && (
        <div className={`p-4 rounded-xl flex items-center justify-between border ${
          notification.type === 'success' ? 'bg-emerald-950/60 border-emerald-500/30 text-emerald-300' :
          notification.type === 'info' ? 'bg-cyan-950/60 border-cyan-500/30 text-cyan-300' :
          'bg-rose-950/60 border-rose-500/30 text-rose-300'
        }`}>
          <div className="flex items-center space-x-2">
            <CheckCircle2 className="w-5 h-5 flex-shrink-0" />
            <span className="text-sm font-medium">{notification.text}</span>
          </div>
          <button onClick={() => setNotification(null)} className="text-xs hover:underline opacity-80">Dismiss</button>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deletingId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
          <div className="bg-slate-900 border border-slate-700 rounded-2xl p-6 max-w-sm w-full mx-4 shadow-2xl">
            <h3 className="text-lg font-bold text-white mb-2">Delete Item?</h3>
            <p className="text-sm text-slate-400 mb-6">
              This will permanently delete <strong className="text-rose-400">{deletingId.name}</strong> and all its batches, consumption logs, and history. This cannot be undone.
            </p>
            <div className="flex justify-end space-x-3">
              <button
                onClick={() => setDeletingId(null)}
                className="px-4 py-2 text-sm font-semibold rounded-lg bg-slate-800 text-slate-300 hover:bg-slate-700 transition"
              >
                Cancel
              </button>
              <button
                onClick={() => handleDelete(deletingId.id, deletingId.name)}
                className="px-4 py-2 text-sm font-semibold rounded-lg bg-rose-600 hover:bg-rose-500 text-white transition"
              >
                Delete Forever
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Stock Table */}
      <div className="glass-card rounded-2xl p-6">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h2 className="text-xl font-bold text-white flex items-center space-x-2">
              <Package className="w-5 h-5 text-emerald-400" />
              <span>Real-Time Inventory & FEFO Status</span>
            </h2>
            <p className="text-xs text-slate-400 mt-1">Live stock tracked per batch. FEFO logic automatically burns down earliest expiring stock first.</p>
          </div>
          <button
            onClick={onRefresh}
            className="flex items-center space-x-2 text-xs font-semibold px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 transition"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Refresh</span>
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-slate-300">
            <thead className="bg-slate-900/80 text-xs uppercase font-semibold text-slate-400 border-b border-slate-800">
              <tr>
                <th className="py-3 px-4">Item Name</th>
                <th className="py-3 px-4">Current Stock</th>
                <th className="py-3 px-4">Min Target / Reorder Base</th>
                <th className="py-3 px-4">Active Batches</th>
                <th className="py-3 px-4">Nearest Expiry</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {items.map((item) => {
                const nearestBatch = item.batches && item.batches[0];
                const minThresh = item.min_threshold || 10.0;
                const isLow = item.current_stock <= minThresh;
                const isTriggering = triggeringId === item.item_id;
                const isEditing = editingId === item.item_id;

                return (
                  <tr key={item.item_id} className="hover:bg-slate-800/40 transition">
                    <td className="py-4 px-4 font-semibold text-white">
                      {isEditing ? (
                        <input
                          type="text"
                          value={editData.name}
                          onChange={(e) => setEditData({ ...editData, name: e.target.value })}
                          className="w-full bg-slate-900 border border-emerald-500/40 rounded px-2 py-1 text-sm text-white focus:outline-none focus:border-emerald-400"
                        />
                      ) : (
                        <div>
                          <div>{item.name}</div>
                          <span className="text-[11px] text-slate-400 font-normal">ID: {item.item_id}</span>
                        </div>
                      )}
                    </td>
                    <td className="py-4 px-4">
                      <div className="flex items-center space-x-2">
                        <span className={`text-base font-bold ${isLow ? 'text-rose-400' : 'text-emerald-400'}`}>
                          {item.current_stock}
                        </span>
                        {isEditing ? (
                          <input
                            type="text"
                            value={editData.unit}
                            onChange={(e) => setEditData({ ...editData, unit: e.target.value })}
                            className="w-12 bg-slate-900 border border-emerald-500/40 rounded px-1 py-0.5 text-xs text-white focus:outline-none focus:border-emerald-400"
                          />
                        ) : (
                          <span className="text-xs text-slate-400">{item.unit}</span>
                        )}
                        {isLow && (
                          <span className="text-[10px] px-2 py-0.5 rounded bg-rose-500/10 text-rose-400 border border-rose-500/20 font-semibold">
                            LOW STOCK
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-4 px-4">
                      <div className="flex items-center space-x-1.5">
                        {isEditing ? (
                          <input
                            type="number"
                            step="0.5"
                            min="1"
                            value={editData.min_threshold}
                            onChange={(e) => setEditData({ ...editData, min_threshold: parseFloat(e.target.value) || 0 })}
                            className="w-16 bg-slate-900 border border-emerald-500/40 rounded px-2 py-1 text-xs text-white focus:outline-none focus:border-emerald-400 font-mono"
                          />
                        ) : (
                          <input
                            key={`${item.item_id}-${minThresh}`}
                            type="number"
                            step="0.5"
                            min="1"
                            defaultValue={minThresh}
                            onBlur={async (e) => {
                              const val = parseFloat(e.target.value);
                              if (val > 0 && val !== minThresh) {
                                try {
                                  await api.updateThreshold(item.item_id, val);
                                  onRefresh();
                                } catch (err) {
                                  console.error('Failed to update threshold:', err);
                                }
                              }
                            }}
                            className="w-16 bg-slate-900 border border-slate-700 rounded px-2 py-1 text-xs text-white focus:outline-none focus:border-emerald-500 font-mono"
                          />
                        )}
                        <span className="text-xs text-slate-400">{item.unit}</span>
                      </div>
                    </td>
                    <td className="py-4 px-4">
                      <span className="px-2.5 py-1 rounded-full text-xs bg-slate-800 text-slate-300 border border-slate-700 font-medium">
                        {item.batches?.length || 0} batches
                      </span>
                    </td>
                    <td className="py-4 px-4">
                      {nearestBatch ? (
                        <div className="text-xs">
                          <span className="font-semibold text-amber-400">{nearestBatch.expiry_date}</span>
                          <span className="text-slate-400 ml-1">({nearestBatch.quantity}{item.unit})</span>
                        </div>
                      ) : (
                        <span className="text-xs text-slate-500">No active batch</span>
                      )}
                    </td>
                    <td className="py-4 px-4 text-right">
                      <div className="flex items-center justify-end space-x-2">
                        {isEditing ? (
                          <>
                            <button
                              onClick={cancelEditing}
                              className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-400 transition"
                              title="Cancel"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => handleSaveEdit(item.item_id)}
                              className="inline-flex items-center space-x-1 px-2.5 py-1.5 text-xs font-semibold rounded-lg bg-gradient-to-r from-emerald-600 to-teal-600 text-white shadow-md shadow-emerald-600/20 transition"
                            >
                              <Save className="w-3.5 h-3.5" />
                              <span>Save</span>
                            </button>
                          </>
                        ) : (
                          <>
                            <button
                              onClick={() => startEditing(item)}
                              className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-cyan-400 transition"
                              title="Edit Item"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => setDeletingId({ id: item.item_id, name: item.name })}
                              className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-rose-400 transition"
                              title="Delete Item"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => handleAutoReorder(item)}
                              disabled={isTriggering}
                              className="inline-flex items-center space-x-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white shadow-md shadow-emerald-600/20 transition disabled:opacity-50"
                            >
                              <Zap className="w-3.5 h-3.5" />
                              <span>{isTriggering ? 'Running...' : 'Auto-Reorder'}</span>
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Expiry Alerts Section */}
      {summary?.items_near_expiry && summary.items_near_expiry.length > 0 && (
        <div className="glass-card rounded-2xl p-6 border-amber-500/30 bg-gradient-to-r from-amber-950/20 via-slate-900 to-slate-900">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-bold text-amber-400 flex items-center space-x-2">
              <AlertTriangle className="w-5 h-5 text-amber-400" />
              <span>FEFO Expiry Warnings — Immediate Stock Rescue Needed</span>
            </h3>
            <span className="text-xs text-amber-300 font-semibold px-2.5 py-1 rounded-full bg-amber-500/10 border border-amber-500/20">
              {summary.items_near_expiry.length} Batches Near Expiry
            </span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {summary.items_near_expiry.map((alert) => (
              <div key={alert.batch_id} className="p-4 rounded-xl bg-slate-950/80 border border-amber-500/30 flex justify-between items-center">
                <div>
                  <h4 className="font-bold text-white text-sm">{alert.name}</h4>
                  <p className="text-xs text-slate-400 mt-0.5">Batch ID: <code className="text-emerald-400">{alert.batch_id}</code></p>
                  <p className="text-xs font-semibold text-amber-400 mt-2">
                    Expires in {alert.days_left} days ({alert.expiry_date})
                  </p>
                </div>
                <div className="text-right">
                  <span className="text-lg font-extrabold text-amber-400">{alert.quantity}</span>
                  <span className="text-xs text-slate-400 block">{alert.unit}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Comprehensive Sustainability & Carbon Emissions Ledger Section */}
      <div className="glass-card rounded-2xl p-6 border-emerald-500/20 bg-gradient-to-br from-slate-900 via-slate-950 to-emerald-950/20">
        <h3 className="text-lg font-bold text-white mb-2 flex items-center space-x-2">
          <Layers className="w-5 h-5 text-emerald-400" />
          <span>Agentic Carbon Footprint & Zero-Waste Impact Audit</span>
        </h3>
        <p className="text-xs text-slate-400 mb-6 max-w-3xl">
          GRACE enforces carbon-aware vendor selection and zero-waste inventory routing. Here is how your agents prevent emissions and food waste:
        </p>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* CELA Agent */}
          <div className="p-4 rounded-xl bg-slate-900/90 border border-emerald-500/20 space-y-2">
            <span className="text-xs font-bold text-emerald-400 uppercase tracking-wider block">1. CELA Logistics Agent</span>
            <h4 className="text-sm font-semibold text-white">Vendor Emission Factor Scoring</h4>
            <p className="text-xs text-slate-400">
              Evaluates electric vs diesel vehicle fleets, distance, and transit speeds to prioritize suppliers with lower kg CO₂ per delivery route.
            </p>
          </div>

          {/* IMA FEFO Agent */}
          <div className="p-4 rounded-xl bg-slate-900/90 border border-teal-500/20 space-y-2">
            <span className="text-xs font-bold text-teal-400 uppercase tracking-wider block">2. IMA & DFA Agents</span>
            <h4 className="text-sm font-semibold text-white">FEFO Inventory & Precision Forecasting</h4>
            <p className="text-xs text-slate-400">
              Rotates stock based on First-Expired-First-Out rules and calculates dynamic reorder points to eliminate safety-stock over-ordering.
            </p>
          </div>

          {/* FRA Agent */}
          <div className="p-4 rounded-xl bg-slate-900/90 border border-cyan-500/20 space-y-2">
            <span className="text-xs font-bold text-cyan-400 uppercase tracking-wider block">3. FRA Food Rescue Agent</span>
            <h4 className="text-sm font-semibold text-white">Daily Menu Specials & Charity Routing</h4>
            <p className="text-xs text-slate-400">
              Converts near-expiry ingredients into discounted menu specials or dispatches food bank donations to prevent landfill methane decay.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

