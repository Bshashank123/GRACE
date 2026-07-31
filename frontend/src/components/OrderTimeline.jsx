import React from 'react';
import { CheckCircle2, Clock, AlertTriangle, RefreshCw, Send, FileText, XCircle } from 'lucide-react';

export default function OrderTimeline({ timeline }) {
  if (!timeline || timeline.length === 0) {
    return <p className="text-xs text-slate-500 italic">No timeline events recorded yet.</p>;
  }

  const getEventIcon = (eventType) => {
    switch (eventType) {
      case 'drafted':
        return <FileText className="w-4 h-4 text-cyan-400" />;
      case 'sent':
        return <Send className="w-4 h-4 text-indigo-400" />;
      case 'vendor_replied':
        return <RefreshCw className="w-4 h-4 text-purple-400 animate-spin-slow" />;
      case 'renegotiating':
        return <RefreshCw className="w-4 h-4 text-amber-400" />;
      case 'alternate_vendor_found':
        return <Send className="w-4 h-4 text-teal-400" />;
      case 'confirmed':
        return <CheckCircle2 className="w-4 h-4 text-emerald-400" />;
      case 'escalated':
        return <AlertTriangle className="w-4 h-4 text-rose-400" />;
      case 'rejected':
        return <XCircle className="w-4 h-4 text-rose-500" />;
      default:
        return <Clock className="w-4 h-4 text-slate-400" />;
    }
  };

  const getEventBadgeColor = (eventType) => {
    switch (eventType) {
      case 'confirmed':
        return 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30';
      case 'escalated':
      case 'rejected':
        return 'bg-rose-500/10 text-rose-400 border-rose-500/30';
      case 'renegotiating':
        return 'bg-amber-500/10 text-amber-400 border-amber-500/30';
      default:
        return 'bg-slate-800 text-slate-300 border-slate-700';
    }
  };

  return (
    <div className="relative pl-6 border-l-2 border-slate-800 space-y-6">
      {timeline.map((item, idx) => (
        <div key={idx} className="relative group">
          {/* Node Icon Circle */}
          <div className="absolute -left-[31px] top-0.5 w-6 h-6 rounded-full bg-slate-900 border border-slate-700 flex items-center justify-center">
            {getEventIcon(item.event)}
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between">
            <div className="flex items-center space-x-2">
              <span className={`px-2 py-0.5 text-[11px] font-bold rounded-md uppercase border ${getEventBadgeColor(item.event)}`}>
                {item.event.replace(/_/g, ' ')}
              </span>
              <span className="text-xs text-slate-400 font-mono">
                {new Date(item.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
              </span>
            </div>
          </div>

          {item.note && (
            <p className="text-sm text-slate-300 mt-1.5 font-sans bg-slate-900/60 p-2.5 rounded-lg border border-slate-800/80">
              {item.note}
            </p>
          )}
        </div>
      ))}
    </div>
  );
}
