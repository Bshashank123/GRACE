import React, { useState, useEffect } from 'react';
import { 
  Sparkles, 
  Utensils, 
  Heart, 
  Leaf, 
  DollarSign, 
  AlertTriangle, 
  CheckCircle2, 
  Send, 
  RefreshCw, 
  Building2, 
  Tag, 
  Flame 
} from 'lucide-react';
import { api } from '../api';

export default function FoodRescueView() {
  const [scanData, setScanData] = useState({ total_expiring_batches: 0, expiring_items: [] });
  const [stats, setStats] = useState({ total_rescued_kg: 0, total_meals_saved: 0, total_co2e_prevented_kg: 0, total_dollars_saved: 0, actions_count: 0 });
  const [actionsLog, setActionsLog] = useState([]);
  const [loading, setLoading] = useState(true);
  const [processingId, setProcessingId] = useState(null);
  const [feedbackMsg, setFeedbackMsg] = useState(null);

  // Form states per item
  const [itemForms, setItemForms] = useState({});

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setLoading(true);
    try {
      const [scanned, rescueStats, history] = await Promise.all([
        api.scanExpiringStock(),
        api.getRescueStats(),
        api.getRescueActions()
      ]);
      setScanData(scanned || { total_expiring_batches: 0, expiring_items: [] });
      setStats(rescueStats || { total_rescued_kg: 0, total_meals_saved: 0, total_co2e_prevented_kg: 0, total_dollars_saved: 0, actions_count: 0 });
      setActionsLog(history || []);

      // Initialize form defaults per expiring item
      setItemForms((prevForms) => {
        const updatedForms = { ...prevForms };
        (scanned?.expiring_items || []).forEach((item) => {
          if (!updatedForms[item.batch_id]) {
            updatedForms[item.batch_id] = {
              action_type: item.recommended_action || 'special',
              special_dish_name: item.special_dish_name || `Chef's Special: Roasted ${item.item_name}`,
              discount_percent: item.discount_percent || 20,
              donation_partner: item.donation_partner || 'City Harvest Food Rescue',
              quantity: item.at_risk_qty,
              post_to_discord: false
            };
          }
        });
        return updatedForms;
      });
    } catch (err) {
      console.error('Error loading food rescue data:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleFormChange = (batchId, field, value) => {
    setItemForms((prev) => ({
      ...prev,
      [batchId]: {
        ...prev[batchId],
        [field]: value
      }
    }));
  };

  const executeAction = async (item, batchId) => {
    const formData = itemForms[batchId];
    if (!formData) return;

    setProcessingId(batchId);
    setFeedbackMsg(null);

    try {
      const payload = {
        item_id: item.item_id,
        batch_id: item.batch_id,
        action_type: formData.action_type,
        quantity: parseFloat(formData.quantity),
        special_dish_name: formData.special_dish_name,
        discount_percent: parseFloat(formData.discount_percent),
        donation_partner: formData.donation_partner,
        notes: `Executed via Food Rescue Dashboard (${formData.action_type})`,
        post_to_discord: Boolean(formData.post_to_discord)
      };

      const res = await api.executeRescueAction(payload);
      setFeedbackMsg({
        type: 'success',
        text: `Successfully executed rescue action for ${item.item_name}! (${res.co2e_prevented_kg ?? 0}kg CO₂e prevented)`
      });
      
      // Refresh scan data and audit log
      await loadData();
    } catch (err) {
      setFeedbackMsg({
        type: 'error',
        text: err.message || 'Failed to execute rescue action'
      });
    } finally {
      setProcessingId(null);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <RefreshCw className="w-8 h-8 text-emerald-500 animate-spin" />
        <span className="ml-3 text-slate-300 font-medium">Scanning inventory for expiring stock...</span>
      </div>
    );
  }

  return (
    <div className="space-y-8 pb-12">
      {/* Header & Banner */}
      <div className="bg-gradient-to-r from-emerald-900/40 via-teal-900/30 to-slate-900 border border-emerald-500/20 rounded-2xl p-6 backdrop-blur-md">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-emerald-400 font-semibold text-sm tracking-wider uppercase">
              <Sparkles className="w-4 h-4" />
              <span>FRA — Food Rescue Agent</span>
            </div>
            <h1 className="text-3xl font-bold text-white mt-1">Zero-Waste Stock Rescue Engine</h1>
            <p className="text-slate-300 text-sm mt-1 max-w-2xl">
              Prevents food waste by identifying stock near expiry and automatically generating 
              daily menu specials or routing surplus to food banks over Discord.
            </p>
          </div>
          <button
            onClick={loadData}
            className="flex items-center gap-2 bg-emerald-600 hover:bg-emerald-500 text-white font-medium px-4 py-2.5 rounded-xl transition-all shadow-lg shadow-emerald-900/40 self-start md:self-auto"
          >
            <RefreshCw className="w-4 h-4" />
            <span>Scan Expiring Inventory</span>
          </button>
        </div>

        {/* Real-Time Impact Counters */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mt-6">
          <div className="bg-slate-950/60 border border-emerald-500/30 rounded-xl p-4">
            <div className="flex items-center justify-between text-slate-400 text-xs font-medium">
              <span>Food Weight Rescued</span>
              <Leaf className="w-4 h-4 text-emerald-400" />
            </div>
            <div className="text-2xl font-bold text-emerald-400 mt-1">
              {stats.total_rescued_kg} <span className="text-xs font-normal text-slate-400">kg</span>
            </div>
            <span className="text-[11px] text-emerald-500/80 mt-1 block">Diverted from landfills</span>
          </div>

          <div className="bg-slate-950/60 border border-teal-500/30 rounded-xl p-4">
            <div className="flex items-center justify-between text-slate-400 text-xs font-medium">
              <span>Nutritious Meals Saved</span>
              <Heart className="w-4 h-4 text-teal-400" />
            </div>
            <div className="text-2xl font-bold text-teal-400 mt-1">
              ~{stats.total_meals_saved}
            </div>
            <span className="text-[11px] text-teal-500/80 mt-1 block">Provided to community</span>
          </div>

          <div className="bg-slate-950/60 border border-cyan-500/30 rounded-xl p-4">
            <div className="flex items-center justify-between text-slate-400 text-xs font-medium">
              <span>Landfill Methane Prevented</span>
              <Flame className="w-4 h-4 text-cyan-400" />
            </div>
            <div className="text-2xl font-bold text-cyan-400 mt-1">
              {stats.total_co2e_prevented_kg} <span className="text-xs font-normal text-slate-400">kg CO₂e</span>
            </div>
            <span className="text-[11px] text-cyan-500/80 mt-1 block">Emissions reduction</span>
          </div>

          <div className="bg-slate-950/60 border border-amber-500/30 rounded-xl p-4">
            <div className="flex items-center justify-between text-slate-400 text-xs font-medium">
              <span>Value Recovered</span>
              <DollarSign className="w-4 h-4 text-amber-400" />
            </div>
            <div className="text-2xl font-bold text-amber-400 mt-1">
              ${stats.total_dollars_saved}
            </div>
            <span className="text-[11px] text-amber-500/80 mt-1 block">Cost savings</span>
          </div>
        </div>
      </div>

      {feedbackMsg && (
        <div className={`p-4 rounded-xl border flex items-center gap-3 ${
          feedbackMsg.type === 'success' 
            ? 'bg-emerald-950/80 border-emerald-500/50 text-emerald-200' 
            : 'bg-rose-950/80 border-rose-500/50 text-rose-200'
        }`}>
          <CheckCircle2 className="w-5 h-5 flex-shrink-0" />
          <span className="text-sm font-medium">{feedbackMsg.text}</span>
        </div>
      )}

      {/* Active Expiring Inventory Rescue Cards */}
      <div>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-xl font-bold text-white flex items-center gap-2">
            <AlertTriangle className="w-5 h-5 text-amber-400" />
            <span>Items Near Expiry Requiring Immediate Action ({scanData.total_expiring_batches})</span>
          </h2>
        </div>

        {scanData.expiring_items.length === 0 ? (
          <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-8 text-center">
            <CheckCircle2 className="w-12 h-12 text-emerald-400 mx-auto mb-3" />
            <h3 className="text-lg font-medium text-white">All Stock Fresh!</h3>
            <p className="text-slate-400 text-sm mt-1">No items expiring within the next 3 days. Excellent inventory rotation.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {scanData.expiring_items.map((item) => {
              const batchId = item.batch_id;
              const form = itemForms[batchId] || {};
              const isProcessing = processingId === batchId;

              return (
                <div key={batchId} className="bg-slate-900/80 border border-slate-800 hover:border-slate-700 rounded-2xl p-6 transition-all space-y-5">
                  {/* Top info */}
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-lg font-bold text-white">{item.item_name}</span>
                        <span className={`text-xs font-semibold px-2.5 py-0.5 rounded-full ${
                          item.days_until_expiry <= 1 
                            ? 'bg-rose-500/20 text-rose-400 border border-rose-500/30' 
                            : 'bg-amber-500/20 text-amber-400 border border-amber-500/30'
                        }`}>
                          {item.days_until_expiry === 0 ? 'Expires TODAY' : `Expires in ${item.days_until_expiry} day(s)`}
                        </span>
                      </div>
                      <p className="text-xs text-slate-400 mt-1">
                        Batch: <code className="bg-slate-950 px-1.5 py-0.5 rounded text-emerald-400">{batchId}</code> • 
                        Expiry Date: {item.expiry_date}
                      </p>
                    </div>
                    <div className="text-right">
                      <span className="text-xl font-bold text-emerald-400">{item.at_risk_qty}</span>
                      <span className="text-xs text-slate-400 ml-1">{item.unit}</span>
                      <span className="text-[11px] text-slate-400 block">Surplus at risk</span>
                    </div>
                  </div>

                  {/* AI Recommendation Banner */}
                  <div className="bg-slate-950/80 border border-emerald-500/20 rounded-xl p-3 text-xs space-y-1.5">
                    <div className="flex items-center gap-1.5 text-emerald-400 font-semibold">
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>FRA Agent Recommendation:</span>
                    </div>
                    <p className="text-slate-300">
                      {item.recipe_notes || `Item has ${item.days_until_expiry} days left. Recommended to ${item.recommended_action === 'special' ? 'put on special menu' : 'donate to local food bank'}.`}
                    </p>
                  </div>

                  {/* Action Selector Tabs */}
                  <div className="space-y-4">
                    <div className="flex bg-slate-950 p-1 rounded-xl border border-slate-800">
                      <button
                        onClick={() => handleFormChange(batchId, 'action_type', 'special')}
                        className={`flex-1 py-2 text-xs font-semibold rounded-lg flex items-center justify-center gap-1.5 transition-all ${
                          form.action_type === 'special'
                            ? 'bg-emerald-600 text-white shadow-md'
                            : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        <Utensils className="w-3.5 h-3.5" />
                        <span>Put on Special Menu</span>
                      </button>
                      <button
                        onClick={() => handleFormChange(batchId, 'action_type', 'donation')}
                        className={`flex-1 py-2 text-xs font-semibold rounded-lg flex items-center justify-center gap-1.5 transition-all ${
                          form.action_type === 'donation'
                            ? 'bg-teal-600 text-white shadow-md'
                            : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        <Building2 className="w-3.5 h-3.5" />
                        <span>Donate to Food Bank</span>
                      </button>
                    </div>

                    {/* Action Form Inputs */}
                    {form.action_type === 'special' ? (
                      <div className="space-y-3 bg-slate-950/40 p-4 rounded-xl border border-slate-800/80 text-xs">
                        <div>
                          <label className="block text-slate-300 font-medium mb-1">Chef's Special Dish Title</label>
                          <input
                            type="text"
                            value={form.special_dish_name ?? ''}
                            onChange={(e) => handleFormChange(batchId, 'special_dish_name', e.target.value)}
                            className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-white focus:outline-none focus:border-emerald-500"
                            placeholder="e.g. Heirloom Tomato & Garlic Bisque"
                          />
                        </div>
                        <div className="grid grid-cols-2 gap-3">
                          <div>
                            <label className="block text-slate-300 font-medium mb-1">Discount %</label>
                            <input
                              type="number"
                              min="10"
                              max="50"
                              value={form.discount_percent ?? 20}
                              onChange={(e) => handleFormChange(batchId, 'discount_percent', e.target.value)}
                              className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-white focus:outline-none focus:border-emerald-500"
                            />
                          </div>
                          <div>
                            <label className="block text-slate-300 font-medium mb-1">Quantity to Use ({item.unit})</label>
                            <input
                              type="number"
                              step="0.5"
                              value={form.quantity ?? item.at_risk_qty}
                              onChange={(e) => handleFormChange(batchId, 'quantity', e.target.value)}
                              className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-white focus:outline-none focus:border-emerald-500"
                            />
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-3 bg-slate-950/40 p-4 rounded-xl border border-slate-800/80 text-xs">
                        <div>
                          <label className="block text-slate-300 font-medium mb-1">Food Bank / Charity Partner</label>
                          <select
                            value={form.donation_partner ?? 'City Harvest Food Rescue'}
                            onChange={(e) => handleFormChange(batchId, 'donation_partner', e.target.value)}
                            className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-white focus:outline-none focus:border-teal-500"
                          >
                            <option value="City Harvest Food Rescue">City Harvest Food Rescue</option>
                            <option value="Second Harvest Food Bank">Second Harvest Food Bank</option>
                            <option value="Community Shelter Pantry">Community Shelter Pantry</option>
                            <option value="Rescue Alliance Kitchen">Rescue Alliance Kitchen</option>
                          </select>
                        </div>
                        <div>
                          <label className="block text-slate-300 font-medium mb-1">Donation Weight ({item.unit})</label>
                          <input
                            type="number"
                            step="0.5"
                            value={form.quantity ?? item.at_risk_qty}
                            onChange={(e) => handleFormChange(batchId, 'quantity', e.target.value)}
                            className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-white focus:outline-none focus:border-teal-500"
                          />
                        </div>
                      </div>
                    )}

                    {/* Discord Broadcast Checkbox */}
                    <div className="flex items-center gap-2 text-xs text-slate-400">
                      <input
                        type="checkbox"
                        id={`discord-${batchId}`}
                        checked={Boolean(form.post_to_discord)}
                        onChange={(e) => handleFormChange(batchId, 'post_to_discord', e.target.checked)}
                        className="rounded bg-slate-900 border-slate-700 text-emerald-500 focus:ring-0"
                      />
                      <label htmlFor={`discord-${batchId}`} className="cursor-pointer">
                        Post announcement to Discord Food Rescue Channel
                      </label>
                    </div>

                    {/* Submit Button */}
                    <button
                      disabled={isProcessing}
                      onClick={() => executeAction(item, batchId)}
                      className={`w-full py-2.5 px-4 rounded-xl font-medium text-xs flex items-center justify-center gap-2 transition-all ${
                        form.action_type === 'special'
                          ? 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-lg shadow-emerald-900/30'
                          : 'bg-teal-600 hover:bg-teal-500 text-white shadow-lg shadow-teal-900/30'
                      } ${isProcessing ? 'opacity-50 cursor-not-allowed' : ''}`}
                    >
                      {isProcessing ? (
                        <>
                          <RefreshCw className="w-4 h-4 animate-spin" />
                          <span>Executing Rescue Action...</span>
                        </>
                      ) : (
                        <>
                          <Send className="w-4 h-4" />
                          <span>
                            {form.action_type === 'special' ? 'Publish Menu Special & Deduct Stock' : 'Dispatch Food Donation & Notify Partner'}
                          </span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Historical Rescue Audit Trail */}
      <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-6">
        <h3 className="text-lg font-bold text-white mb-4 flex items-center gap-2">
          <Utensils className="w-5 h-5 text-emerald-400" />
          <span>Food Rescue Audit Log</span>
        </h3>

        {actionsLog.length === 0 ? (
          <p className="text-slate-400 text-sm">No historical rescue actions recorded yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-slate-300">
              <thead className="bg-slate-950 text-slate-400 uppercase tracking-wider font-semibold border-b border-slate-800">
                <tr>
                  <th className="p-3">Action ID</th>
                  <th className="p-3">Item</th>
                  <th className="p-3">Action Type</th>
                  <th className="p-3">Rescued Qty</th>
                  <th className="p-3">Details / Partner</th>
                  <th className="p-3">Methane Prevented</th>
                  <th className="p-3">Logged At</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {actionsLog.map((act) => (
                  <tr key={act.action_id} className="hover:bg-slate-800/40 transition-colors">
                    <td className="p-3 font-mono text-emerald-400">{String(act.action_id || '').slice(0, 8)}</td>
                    <td className="p-3 font-medium text-white">{act.item_name}</td>
                    <td className="p-3">
                      <span className={`px-2 py-0.5 rounded-full font-semibold ${
                        act.action_type === 'special'
                          ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                          : 'bg-teal-500/20 text-teal-400 border border-teal-500/30'
                      }`}>
                        {act.action_type === 'special' ? 'Menu Special' : 'Donation'}
                      </span>
                    </td>
                    <td className="p-3 font-bold text-white">{act.quantity} {act.unit}</td>
                    <td className="p-3 text-slate-300">{act.special_dish_name || act.donation_partner || 'Kitchen Prep'}</td>
                    <td className="p-3 text-emerald-400 font-semibold">+{act.co2e_prevented_kg} kg CO₂e</td>
                    <td className="p-3 text-slate-400">{new Date(act.created_at).toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
