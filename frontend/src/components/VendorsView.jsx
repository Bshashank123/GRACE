import React, { useState, useEffect } from 'react';
import { Truck, Save, MapPin, Gauge, Leaf, Zap } from 'lucide-react';
import { api } from '../api';

export default function VendorsView() {
  const [vendors, setVendors] = useState([]);
  const [editingId, setEditingId] = useState(null);
  const [editData, setEditData] = useState({});
  const [saving, setSaving] = useState(false);
  const [notification, setNotification] = useState(null);

  const fetchVendors = async () => {
    try {
      const data = await api.getVendors();
      setVendors(data);
    } catch (err) {
      console.error('Error fetching vendors:', err);
    }
  };

  useEffect(() => {
    fetchVendors();
  }, []);

  const startEditing = (vendor) => {
    setEditingId(vendor.vendor_id);
    setEditData({
      distance_km: vendor.distance_km,
      vehicle_type: vendor.vehicle_type,
      emission_factor: vendor.emission_factor,
      avg_speed_kmh: vendor.avg_speed_kmh,
    });
  };

  const cancelEditing = () => {
    setEditingId(null);
    setEditData({});
  };

  const handleSave = async (vendorId) => {
    setSaving(true);
    try {
      await api.updateVendor(vendorId, editData);
      setNotification({ type: 'success', text: 'Vendor logistics parameters updated successfully!' });
      setEditingId(null);
      setEditData({});
      fetchVendors();
    } catch (err) {
      setNotification({ type: 'error', text: `Failed to update: ${err.message}` });
    } finally {
      setSaving(false);
    }
  };

  const vehicleTypes = [
    'electric_van',
    'small_diesel_van',
    'diesel_truck',
    'hybrid_van',
    'bicycle_courier',
    'ev_truck',
  ];

  const getVehicleBadge = (type) => {
    const map = {
      electric_van: { color: 'emerald', label: 'Electric Van' },
      small_diesel_van: { color: 'amber', label: 'Diesel Van' },
      diesel_truck: { color: 'rose', label: 'Diesel Truck' },
      hybrid_van: { color: 'cyan', label: 'Hybrid Van' },
      bicycle_courier: { color: 'emerald', label: 'Bicycle' },
      ev_truck: { color: 'teal', label: 'EV Truck' },
    };
    const info = map[type] || { color: 'slate', label: type };
    return (
      <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold bg-${info.color}-500/10 text-${info.color}-400 border border-${info.color}-500/20`}>
        {info.label}
      </span>
    );
  };

  return (
    <div className="space-y-6">
      {/* Notification */}
      {notification && (
        <div className={`p-4 rounded-xl flex items-center justify-between border ${
          notification.type === 'success' ? 'bg-emerald-950/60 border-emerald-500/30 text-emerald-300' :
          'bg-rose-950/60 border-rose-500/30 text-rose-300'
        }`}>
          <span className="text-sm font-medium">{notification.text}</span>
          <button onClick={() => setNotification(null)} className="text-xs hover:underline opacity-80">Dismiss</button>
        </div>
      )}

      <div className="glass-card rounded-2xl p-6">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h2 className="text-xl font-bold text-white flex items-center space-x-2">
              <Truck className="w-5 h-5 text-emerald-400" />
              <span>Vendor Logistics Parameters</span>
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              Configure distance, vehicle type, emission factor, and speed for each vendor. These values directly control the Carbon & Logistics Agent (CELA) routing decisions.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-5">
          {vendors.map((vendor) => {
            const isEditing = editingId === vendor.vendor_id;

            return (
              <div key={vendor.vendor_id} className={`rounded-xl p-5 border transition-all ${
                isEditing 
                  ? 'bg-slate-800/90 border-emerald-500/40 shadow-lg shadow-emerald-500/10' 
                  : 'bg-slate-900/60 border-slate-800 hover:border-slate-700'
              }`}>
                {/* Vendor Header */}
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <h3 className="text-base font-bold text-white">{vendor.name}</h3>
                    <span className="text-[11px] text-slate-400 font-mono">
                      Discord: {vendor.discord_channel}
                    </span>
                  </div>
                  <div className="flex items-center space-x-2">
                    {!isEditing ? getVehicleBadge(vendor.vehicle_type) : null}
                    {isEditing ? (
                      <div className="flex space-x-2">
                        <button
                          onClick={cancelEditing}
                          className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-slate-700 text-slate-300 hover:bg-slate-600 transition"
                        >
                          Cancel
                        </button>
                        <button
                          onClick={() => handleSave(vendor.vendor_id)}
                          disabled={saving}
                          className="inline-flex items-center space-x-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white shadow-md shadow-emerald-600/20 transition disabled:opacity-50"
                        >
                          <Save className="w-3.5 h-3.5" />
                          <span>{saving ? 'Saving...' : 'Save Changes'}</span>
                        </button>
                      </div>
                    ) : (
                      <button
                        onClick={() => startEditing(vendor)}
                        className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 transition"
                      >
                        Edit Parameters
                      </button>
                    )}
                  </div>
                </div>

                {/* Parameters Grid */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  {/* Distance */}
                  <div className="space-y-1.5">
                    <label className="flex items-center space-x-1.5 text-[11px] text-slate-400 uppercase font-semibold tracking-wider">
                      <MapPin className="w-3.5 h-3.5" />
                      <span>Distance (km)</span>
                    </label>
                    {isEditing ? (
                      <input
                        type="number"
                        step="0.1"
                        min="0.1"
                        value={editData.distance_km}
                        onChange={(e) => setEditData({ ...editData, distance_km: parseFloat(e.target.value) || 0 })}
                        className="w-full bg-slate-900 border border-emerald-500/40 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-emerald-400 font-mono transition"
                      />
                    ) : (
                      <div className="bg-slate-950/60 rounded-lg px-3 py-2 border border-slate-800">
                        <span className="text-sm font-bold text-white font-mono">{vendor.distance_km}</span>
                        <span className="text-xs text-slate-400 ml-1">km</span>
                      </div>
                    )}
                  </div>

                  {/* Vehicle Type */}
                  <div className="space-y-1.5">
                    <label className="flex items-center space-x-1.5 text-[11px] text-slate-400 uppercase font-semibold tracking-wider">
                      <Truck className="w-3.5 h-3.5" />
                      <span>Vehicle Type</span>
                    </label>
                    {isEditing ? (
                      <select
                        value={editData.vehicle_type}
                        onChange={(e) => setEditData({ ...editData, vehicle_type: e.target.value })}
                        className="w-full bg-slate-900 border border-emerald-500/40 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-emerald-400 transition"
                      >
                        {vehicleTypes.map((vt) => (
                          <option key={vt} value={vt}>{vt.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase())}</option>
                        ))}
                      </select>
                    ) : (
                      <div className="bg-slate-950/60 rounded-lg px-3 py-2 border border-slate-800">
                        <span className="text-sm font-bold text-white">{vendor.vehicle_type.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase())}</span>
                      </div>
                    )}
                  </div>

                  {/* Emission Factor */}
                  <div className="space-y-1.5">
                    <label className="flex items-center space-x-1.5 text-[11px] text-slate-400 uppercase font-semibold tracking-wider">
                      <Leaf className="w-3.5 h-3.5" />
                      <span>Emission Factor</span>
                    </label>
                    {isEditing ? (
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        value={editData.emission_factor}
                        onChange={(e) => setEditData({ ...editData, emission_factor: parseFloat(e.target.value) || 0 })}
                        className="w-full bg-slate-900 border border-emerald-500/40 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-emerald-400 font-mono transition"
                      />
                    ) : (
                      <div className="bg-slate-950/60 rounded-lg px-3 py-2 border border-slate-800">
                        <span className="text-sm font-bold text-white font-mono">{vendor.emission_factor}</span>
                        <span className="text-xs text-slate-400 ml-1">kg CO₂/kg/km</span>
                      </div>
                    )}
                  </div>

                  {/* Avg Speed */}
                  <div className="space-y-1.5">
                    <label className="flex items-center space-x-1.5 text-[11px] text-slate-400 uppercase font-semibold tracking-wider">
                      <Gauge className="w-3.5 h-3.5" />
                      <span>Avg Speed (km/h)</span>
                    </label>
                    {isEditing ? (
                      <input
                        type="number"
                        step="1"
                        min="1"
                        value={editData.avg_speed_kmh}
                        onChange={(e) => setEditData({ ...editData, avg_speed_kmh: parseFloat(e.target.value) || 0 })}
                        className="w-full bg-slate-900 border border-emerald-500/40 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-emerald-400 font-mono transition"
                      />
                    ) : (
                      <div className="bg-slate-950/60 rounded-lg px-3 py-2 border border-slate-800">
                        <span className="text-sm font-bold text-white font-mono">{vendor.avg_speed_kmh}</span>
                        <span className="text-xs text-slate-400 ml-1">km/h</span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Computed Preview */}
                {!isEditing && (
                  <div className="mt-4 pt-3 border-t border-slate-800/60 flex items-center space-x-6 text-xs text-slate-400">
                    <span>
                      Est. Delivery: <strong className="text-cyan-400">{((vendor.distance_km / (vendor.avg_speed_kmh || 35)) + 0.5).toFixed(1)} hrs</strong>
                    </span>
                    <span>
                      Emissions for 10kg: <strong className="text-amber-400">{(vendor.distance_km * 10 * vendor.emission_factor).toFixed(2)} kg CO₂</strong>
                    </span>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
