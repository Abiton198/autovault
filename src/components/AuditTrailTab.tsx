import React, { useState } from 'react';
import { ShieldCheck, ChevronDown, ChevronUp } from 'lucide-react';
import { AuditLog } from '../types';

interface AuditTrailTabProps {
  logs: AuditLog[];
}

/**
 * Append-only immutable audit viewer with collapsible rows for clean inspection.
 */
export const AuditTrailTab: React.FC<AuditTrailTabProps> = ({ logs }) => {
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const formatTime = (ts: any) => {
    if (!ts) return 'Syncing...';
    if (ts.toDate) return ts.toDate().toLocaleString('en-ZA');
    return new Date(ts).toLocaleString();
  };

  return (
    <div className="space-y-3">
      <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center gap-2.5 text-xs text-emerald-300">
        <ShieldCheck className="w-4 h-4 shrink-0" />
        <span>
          Firestore Security Rules enforce strict append-only immutability on <code>audit_logs</code>{' '}
          (updates and deletes are permanently blocked at the database layer).
        </span>
      </div>

      {logs.length === 0 ? (
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-10 text-center text-sm text-slate-400">
          No audit events recorded yet.
        </div>
      ) : (
        logs.map((log) => {
          const isOpen = expandedId === log.id;
          return (
            <div
              key={log.id}
              className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden"
            >
              <button
                type="button"
                onClick={() => setExpandedId(isOpen ? null : log.id)}
                className="w-full px-4 py-3 flex items-center justify-between gap-4 hover:bg-slate-800/40 text-left"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="px-2.5 py-0.5 rounded-md bg-amber-500/15 text-amber-300 font-mono text-xs font-semibold shrink-0">
                    {log.action}
                  </span>
                  <span className="text-sm text-white font-medium truncate">
                    {log.metadata?.notes || log.metadata?.partNumber || log.newStatus}
                  </span>
                </div>

                <div className="flex items-center gap-3 shrink-0 text-xs text-slate-400">
                  <span className="hidden sm:inline">{formatTime(log.timestamp)}</span>
                  {isOpen ? (
                    <ChevronUp className="w-4 h-4" />
                  ) : (
                    <ChevronDown className="w-4 h-4" />
                  )}
                </div>
              </button>

              {isOpen && (
                <div className="px-4 py-3 bg-slate-950/80 border-t border-slate-800 text-xs text-slate-300 grid sm:grid-cols-2 gap-2">
                  <div>
                    <span className="text-slate-500">Actor:</span> {log.actorEmail}
                  </div>
                  <div>
                    <span className="text-slate-500">Timestamp:</span> {formatTime(log.timestamp)}
                  </div>
                  <div>
                    <span className="text-slate-500">Transition:</span>{' '}
                    {log.previousStatus ? `${log.previousStatus} → ` : ''}
                    <strong>{log.newStatus}</strong>
                  </div>
                  {log.metadata?.vehicleSummary && (
                    <div>
                      <span className="text-slate-500">Vehicle:</span> {log.metadata.vehicleSummary}
                    </div>
                  )}
                  {log.metadata?.whereBought && (
                    <div className="sm:col-span-2">
                      <span className="text-slate-500">Supplier:</span> {log.metadata.whereBought}
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })
      )}
    </div>
  );
};
