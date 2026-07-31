import React, { useState, useEffect } from 'react';
import { PlusCircle, MinusCircle, Trash2, Calendar, User, FileText, CheckCircle } from 'lucide-react';
import { api } from '../api';

export default function LogForm({ items = [], onLogAdded }) {
  const [activeMode, setActiveMode] = useState('log'); // 'log' or 'new_item'
  const [itemId, setItemId] = useState(items[0]?.item_id || 'itm_tomatoes');
  const [actionType, setActionType] = useState('used'); // used, wasted, received
  const [quantity, setQuantity] = useState('');
  const [expiryDate, setExpiryDate] = useState('');
  const [note, setNote] = useState('');
  const [employeeId, setEmployeeId] = useState('emp_01');
  const [submitting, setSubmitting] = useState(false);
  const [successMsg, setSuccessMsg] = useState(null);

  // New item form state
  const [newItemId, setNewItemId] = useState('');
  const [newItemName, setNewItemName] = useState('');
  const [newItemUnit, setNewItemUnit] = useState('kg');
  const [newItemCategory, setNewItemCategory] = useState('Produce');
  const [newItemMinThreshold, setNewItemMinThreshold] = useState('10.0');

  useEffect(() => {
    if (items.length > 0 && !items.find(i => i.item_id === itemId)) {
      setItemId(items[0].item_id);
    }
  }, [items]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!quantity || parseFloat(quantity) <= 0) return;

    setSubmitting(true);
    setSuccessMsg(null);

    try {
      await api.createLog({
        item_id: itemId,
        employee_id: employeeId,
        action_type: actionType,
        quantity: parseFloat(quantity),
        batch_expiry_date: actionType === 'received' ? expiryDate : null,
        note
      });

      setSuccessMsg(`Stock ${actionType} event recorded successfully! FEFO inventory updated.`);
      setQuantity('');
      setNote('');
      setExpiryDate('');
      if (onLogAdded) onLogAdded();
    } catch (err) {
      alert(`Error logging stock: ${err.message}`);
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreateItemSubmit = async (e) => {
    e.preventDefault();
    if (!newItemId || !newItemName) return;

    setSubmitting(true);
    setSuccessMsg(null);

    try {
      await api.createItem({
        id: newItemId.toLowerCase().startsWith('itm_') ? newItemId.toLowerCase() : `itm_${newItemId.toLowerCase().replace(/\s+/g, '_')}`,
        name: newItemName,
        unit: newItemUnit,
        category: newItemCategory,
        min_threshold: parseFloat(newItemMinThreshold) || 10.0
      });

      setSuccessMsg(`New Raw Material "${newItemName}" added to inventory catalog successfully!`);
      setNewItemId('');
      setNewItemName('');
      setNewItemMinThreshold('10.0');
      if (onLogAdded) onLogAdded();
    } catch (err) {
      alert(`Error creating item: ${err.message}`);
    } finally {
      setSubmitting(false);
    }
  };

  const selectedItem = items.find((i) => i.item_id === itemId);

  return (
    <div className="max-w-2xl mx-auto glass-card rounded-2xl p-6 sm:p-8">
      {/* Mode Switcher Header */}
      <div className="flex items-center justify-between mb-6 pb-4 border-b border-slate-800">
        <h2 className="text-xl font-bold text-white flex items-center space-x-2">
          <PlusCircle className="w-5 h-5 text-emerald-400" />
          <span>{activeMode === 'log' ? 'Manual Stock Event Logging' : 'Add New Item to Inventory'}</span>
        </h2>
        <div className="flex space-x-1 bg-slate-900 p-1 rounded-xl border border-slate-800">
          <button
            type="button"
            onClick={() => { setActiveMode('log'); setSuccessMsg(null); }}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition ${
              activeMode === 'log' ? 'bg-emerald-600 text-white' : 'text-slate-400 hover:text-white'
            }`}
          >
            Log Usage/Stock
          </button>
          <button
            type="button"
            onClick={() => { setActiveMode('new_item'); setSuccessMsg(null); }}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition ${
              activeMode === 'new_item' ? 'bg-emerald-600 text-white' : 'text-slate-400 hover:text-white'
            }`}
          >
            + Create New Item
          </button>
        </div>
      </div>

      {successMsg && (
        <div className="mb-6 p-4 rounded-xl bg-emerald-950/60 border border-emerald-500/30 text-emerald-300 flex items-center space-x-2 text-sm">
          <CheckCircle className="w-5 h-5 flex-shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {activeMode === 'log' ? (
        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Item Dropdown */}
          <div>
            <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-2">
              Select Raw Material Item
            </label>
            <select
              value={itemId}
              onChange={(e) => setItemId(e.target.value)}
              className="w-full bg-slate-900 border border-slate-700 text-white rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-emerald-500"
            >
              {items.map((i) => (
                <option key={i.item_id} value={i.item_id}>
                  {i.name} (Current Stock: {i.current_stock} {i.unit})
                </option>
              ))}
            </select>
          </div>

          {/* Action Type Segmented Control */}
          <div>
            <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-2">
              Stock Event Type
            </label>
            <div className="grid grid-cols-3 gap-2 p-1 bg-slate-900 rounded-xl border border-slate-800">
              <button
                type="button"
                onClick={() => setActionType('used')}
                className={`flex items-center justify-center space-x-2 py-2.5 rounded-lg text-sm font-semibold transition ${
                  actionType === 'used' ? 'bg-emerald-600 text-white shadow-md' : 'text-slate-400 hover:text-white'
                }`}
              >
                <MinusCircle className="w-4 h-4" />
                <span>Used (Kitchen)</span>
              </button>
              <button
                type="button"
                onClick={() => setActionType('wasted')}
                className={`flex items-center justify-center space-x-2 py-2.5 rounded-lg text-sm font-semibold transition ${
                  actionType === 'wasted' ? 'bg-rose-600 text-white shadow-md' : 'text-slate-400 hover:text-white'
                }`}
              >
                <Trash2 className="w-4 h-4" />
                <span>Wasted / Spoiled</span>
              </button>
              <button
                type="button"
                onClick={() => setActionType('received')}
                className={`flex items-center justify-center space-x-2 py-2.5 rounded-lg text-sm font-semibold transition ${
                  actionType === 'received' ? 'bg-teal-600 text-white shadow-md' : 'text-slate-400 hover:text-white'
                }`}
              >
                <PlusCircle className="w-4 h-4" />
                <span>Received Batch</span>
              </button>
            </div>
          </div>

          {/* Quantity Input */}
          <div>
            <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-2">
              Quantity ({selectedItem?.unit || 'units'})
            </label>
            <input
              type="number"
              step="0.1"
              min="0.1"
              required
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              placeholder={`Enter quantity in ${selectedItem?.unit || 'units'}`}
              className="w-full bg-slate-900 border border-slate-700 text-white rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-emerald-500"
            />
          </div>

          {/* Expiry Date Input (Only when received) */}
          {actionType === 'received' && (
            <div>
              <label className="block text-xs font-semibold text-amber-400 uppercase tracking-wider mb-2 flex items-center space-x-1">
                <Calendar className="w-4 h-4 mr-1" />
                <span>Batch Expiry Date (Required for FEFO)</span>
              </label>
              <input
                type="date"
                required
                value={expiryDate}
                onChange={(e) => setExpiryDate(e.target.value)}
                className="w-full bg-slate-900 border border-amber-500/40 text-white rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-amber-400"
              />
            </div>
          )}

          {/* Employee & Notes */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-2">Logged By</label>
              <select
                value={employeeId}
                onChange={(e) => setEmployeeId(e.target.value)}
                className="w-full bg-slate-900 border border-slate-700 text-white rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-emerald-500"
              >
                <option value="emp_01">Chef Mario (Head Chef)</option>
                <option value="emp_02">Sarah Jenkins (General Manager)</option>
                <option value="emp_03">Alex Rivera (Kitchen Assistant)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-2">Note / Reason</label>
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="e.g. Lunch service prep"
                className="w-full bg-slate-900 border border-slate-700 text-white rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-emerald-500"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3.5 px-6 rounded-xl bg-gradient-to-r from-emerald-600 via-teal-600 to-cyan-600 text-white font-bold text-sm shadow-lg shadow-emerald-600/25 hover:from-emerald-500 hover:to-cyan-500 transition disabled:opacity-50"
          >
            {submitting ? 'Updating FEFO Inventory...' : 'Submit Stock Event'}
          </button>
        </form>
      ) : (
        <form onSubmit={handleCreateItemSubmit} className="space-y-6">
          <div>
            <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-2">
              Item Unique Code / ID
            </label>
            <input
              type="text"
              required
              value={newItemId}
              onChange={(e) => setNewItemId(e.target.value)}
              placeholder="e.g. itm_avocado or avocado"
              className="w-full bg-slate-900 border border-slate-700 text-white rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-emerald-500"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-2">
              Item Display Name
            </label>
            <input
              type="text"
              required
              value={newItemName}
              onChange={(e) => setNewItemName(e.target.value)}
              placeholder="e.g. Hass Avocados"
              className="w-full bg-slate-900 border border-slate-700 text-white rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-emerald-500"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-2">Unit</label>
              <select
                value={newItemUnit}
                onChange={(e) => setNewItemUnit(e.target.value)}
                className="w-full bg-slate-900 border border-slate-700 text-white rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-emerald-500"
              >
                <option value="kg">kg (Kilograms)</option>
                <option value="L">L (Liters)</option>
                <option value="pcs">pcs (Pieces)</option>
                <option value="boxes">boxes</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-2">Category</label>
              <select
                value={newItemCategory}
                onChange={(e) => setNewItemCategory(e.target.value)}
                className="w-full bg-slate-900 border border-slate-700 text-white rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-emerald-500"
              >
                <option value="Produce">Produce</option>
                <option value="Poultry">Poultry</option>
                <option value="Grains">Grains</option>
                <option value="Dairy">Dairy</option>
                <option value="Oils">Oils</option>
                <option value="Meat">Meat</option>
                <option value="Beverages">Beverages</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-2">Base Min Target</label>
              <input
                type="number"
                step="0.5"
                min="0.5"
                required
                value={newItemMinThreshold}
                onChange={(e) => setNewItemMinThreshold(e.target.value)}
                className="w-full bg-slate-900 border border-slate-700 text-white rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-emerald-500"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3.5 px-6 rounded-xl bg-gradient-to-r from-emerald-600 via-teal-600 to-cyan-600 text-white font-bold text-sm shadow-lg shadow-emerald-600/25 hover:from-emerald-500 hover:to-cyan-500 transition disabled:opacity-50"
          >
            {submitting ? 'Creating Item...' : '+ Create Raw Material Item'}
          </button>
        </form>
      )}
    </div>
  );
}
