import React, { useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  ShoppingBag,
  Wrench,
  Plus,
  Minus,
  MapPin,
  Phone,
  Calendar,
  Car,
  ShieldAlert,
} from 'lucide-react';
import { AppUser, InventoryPart } from '../types';
import { adjustPartQuantity, transitionPartStatus } from '../services/inventoryService';
import { PartVisualSvg } from './PartVisualSvg';

interface InventoryRowProps {
  user: AppUser;
  item: InventoryPart;
}

/**
 * Collapsible inventory row keeping list views compact.
 * Expands on click to reveal part illustration, supplier details, storage guide, and status actions.
 */
export const InventoryRow: React.FC<InventoryRowProps> = ({ user, item }) => {
  const [expanded, setExpanded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [usageNotes, setUsageNotes] = useState('');

  const statusStyles: Record<string, string> = {
    SELECTED: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
    BOUGHT: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
    USED: 'bg-slate-700/40 text-slate-300 border-slate-600/40',
  };

  const formatDate = (ts: any) => {
    if (!ts) return 'Pending timestamp';
    if (ts.toDate) return ts.toDate().toLocaleDateString('en-ZA', { dateStyle: 'medium' });
    return new Date(ts).toLocaleDateString();
  };

  const handleTransition = async (newStatus: 'BOUGHT' | 'USED') => {
    setBusy(true);
    try {
      await transitionPartStatus({
        user,
        part: item,
        newStatus,
        whereBought: item.purchaseInfo?.vendorName,
        notes: newStatus === 'USED' ? usageNotes : undefined,
      });
    } finally {
      setBusy(false);
    }
  };

  const handleQty = async (delta: number) => {
    setBusy(true);
    try {
      await adjustPartQuantity({ user, part: item, delta });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden transition">
      {/* Compact Header Row */}
      <button
        type="button"
        onClick={() => setExpanded(!expanded)}
        className="w-full px-4 py-3.5 flex items-center justify-between gap-4 hover:bg-slate-800/40 text-left transition"
      >
        <div className="flex items-center gap-3.5 min-w-0">
          <PartVisualSvg
            type={item.partDetails.visualType || item.partDetails.category}
            className="w-10 h-10 shrink-0"
          />
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-bold text-sm text-white truncate">
                {item.partDetails.name}
              </span>
              <span className="text-xs font-mono text-amber-400 bg-amber-500/10 px-2 py-0.5 rounded">
                {item.partDetails.partNumber}
              </span>
            </div>
            <p className="text-xs text-slate-400 truncate mt-0.5">
              {item.vehicle.year} {item.vehicle.make} {item.vehicle.model} •{' '}
              {item.purchaseInfo?.vendorName || 'No store assigned'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <span className="hidden sm:inline text-sm font-bold text-slate-200">
            {item.partDetails.estimatedPrice}
          </span>
          <span className="text-xs font-semibold px-2.5 py-1 rounded-lg bg-slate-950 border border-slate-800 text-slate-300">
            Qty: {item.quantity}
          </span>
          <span
            className={`text-xs font-semibold px-2.5 py-1 rounded-full border ${
              statusStyles[item.status]
            }`}
          >
            {item.status}
          </span>
          {expanded ? (
            <ChevronUp className="w-4 h-4 text-slate-400" />
          ) : (
            <ChevronDown className="w-4 h-4 text-slate-400" />
          )}
        </div>
      </button>

      {/* Collapsible Full Details Drawer */}
      {expanded && (
        <div className="px-5 py-4 bg-slate-950/70 border-t border-slate-800 space-y-4">
          <div className="grid md:grid-cols-3 gap-4 text-xs">
            <div className="p-3.5 rounded-xl bg-slate-900 border border-slate-800 space-y-1.5">
              <p className="text-slate-400 font-semibold uppercase flex items-center gap-1.5">
                <Car className="w-3.5 h-3.5 text-amber-400" /> Vehicle Assignment
              </p>
              <p className="text-sm font-bold text-white">
                {item.vehicle.year} {item.vehicle.make} {item.vehicle.model}
              </p>
              {item.vehicle.engineOrTrim && (
                <p className="text-slate-400">Trim/Engine: {item.vehicle.engineOrTrim}</p>
              )}
              {item.vehicle.vinOrPlate && (
                <p className="text-slate-400">Plate/VIN: {item.vehicle.vinOrPlate}</p>
              )}
            </div>

            <div className="p-3.5 rounded-xl bg-slate-900 border border-slate-800 space-y-1.5">
              <p className="text-slate-400 font-semibold uppercase flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-sky-400" /> Supplier & Purchase Info
              </p>
              <p className="text-sm font-bold text-white">
                {item.purchaseInfo?.vendorName || 'Unspecified'}
              </p>
              {item.purchaseInfo?.vendorAddress && (
                <p className="text-slate-400">{item.purchaseInfo.vendorAddress}</p>
              )}
              {item.purchaseInfo?.vendorPhone && (
                <p className="text-sky-400 flex items-center gap-1">
                  <Phone className="w-3 h-3" /> {item.purchaseInfo.vendorPhone}
                </p>
              )}
              <p className="text-slate-400 flex items-center gap-1">
                <Calendar className="w-3 h-3" /> Date:{' '}
                {formatDate(item.purchaseInfo?.purchasedAt || item.createdAt)}
              </p>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-900 border border-slate-800 space-y-1.5">
              <p className="text-slate-400 font-semibold uppercase flex items-center gap-1.5">
                <ShieldAlert className="w-3.5 h-3.5 text-emerald-400" /> Storage & Handling Guide
              </p>
              <p className="text-slate-300 leading-relaxed">{item.partDetails.storageGuide}</p>
              <p className="text-amber-400 font-bold pt-1">
                Unit Price: {item.partDetails.estimatedPrice}
              </p>
            </div>
          </div>

          {/* Interactive Controls */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-800/80">
            <div className="flex items-center gap-2">
              <span className="text-xs text-slate-400">Stock Quantity:</span>
              <button
                type="button"
                disabled={busy || item.quantity <= 0}
                onClick={() => handleQty(-1)}
                className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-white disabled:opacity-40"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <span className="text-sm font-bold text-white px-2">{item.quantity}</span>
              <button
                type="button"
                disabled={busy}
                onClick={() => handleQty(1)}
                className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-white disabled:opacity-40"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {item.status === 'SELECTED' && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleTransition('BOUGHT')}
                  className="px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs flex items-center gap-1.5"
                >
                  <ShoppingBag className="w-3.5 h-3.5" />
                  Mark as Bought
                </button>
              )}

              {item.status === 'BOUGHT' && (
                <>
                  <input
                    type="text"
                    value={usageNotes}
                    onChange={(e) => setUsageNotes(e.target.value)}
                    placeholder="Installation / odometer notes..."
                    className="px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white focus:border-amber-500 focus:outline-none"
                  />
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleTransition('USED')}
                    className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs flex items-center gap-1.5"
                  >
                    <Wrench className="w-3.5 h-3.5" />
                    Mark Installed / Used
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
