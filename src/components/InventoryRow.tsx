import React, { useEffect, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  ShoppingBag,
  Wrench,
  Plus,
  Minus,
  MapPin,
  Phone,
  Globe,
  Calendar,
  Car,
  ShieldAlert,
  AlertCircle,
  RotateCcw,
  Ban,
} from 'lucide-react';
import { AppUser, InventoryPart, PartStatus } from '../types';
import { adjustPartQuantity, transitionPartStatus } from '../services/inventoryService';
import { PartVisualSvg } from './PartVisualSvg';

interface InventoryRowProps {
  user: AppUser;
  item: InventoryPart;
}

/**
 * Collapsible inventory row keeping list views compact.
 * Supports:
 * - Selecting exact number of units to mark USED, DAMAGED (UNUSABLE), or PENDING_RETURN
 * - Recording Trail Date, Trail Place, and Firestore serverTimestamp()
 */
export const InventoryRow: React.FC<InventoryRowProps> = ({ user, item }) => {
  const [expanded, setExpanded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [usageNotes, setUsageNotes] = useState('');
  const [trailDate, setTrailDate] = useState(new Date().toISOString().slice(0, 10));
  const [trailPlace, setTrailPlace] = useState(item?.purchaseInfo?.vendorAddress || '');
  const [affectedQty, setAffectedQty] = useState<number>(1);
  const [actionError, setActionError] = useState<string | null>(null);

  const quantity = typeof item?.quantity === 'number' ? item.quantity : 0;

  useEffect(() => {
    setAffectedQty((prev) => {
      if (quantity <= 0) return 1;
      return Math.min(Math.max(1, prev), quantity);
    });
  }, [quantity]);

  if (!item) {
    return null;
  }

  const partDetails = item.partDetails || ({} as InventoryPart['partDetails']);
  const vehicle = item.vehicle || ({} as InventoryPart['vehicle']);
  const purchaseInfo = item.purchaseInfo || ({} as InventoryPart['purchaseInfo']);
  const usageInfo = item.usageInfo;

  const partName = partDetails.name?.trim() || 'Unnamed Part';
  const partNumber = partDetails.partNumber?.trim() || 'OEM N/A';
  const category = partDetails.category?.trim() || 'General';
  const visualType = partDetails.visualType || category;
  const priceLabel = partDetails.estimatedPrice || 'Price N/A';
  const storageGuide = partDetails.storageGuide || 'No storage guide recorded.';
  const status: PartStatus = item.status || 'SELECTED';

  const vehicleSummary =
    [vehicle.year, vehicle.make, vehicle.model].filter(Boolean).join(' ') ||
    'Unassigned Vehicle';

  const statusStyles: Record<PartStatus, string> = {
    SELECTED: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
    BOUGHT: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
    USED: 'bg-violet-500/15 text-violet-300 border-violet-500/30',
    DAMAGED: 'bg-rose-600/20 text-rose-300 border-rose-500/50',
    PENDING_RETURN: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
  };

  const formatDate = (ts: any) => {
    if (!ts) return 'Pending timestamp';
    if (typeof ts?.toDate === 'function') {
      return ts.toDate().toLocaleString('en-ZA', { dateStyle: 'medium', timeStyle: 'short' });
    }
    const parsed = new Date(ts);
    return Number.isNaN(parsed.getTime())
      ? 'Pending timestamp'
      : parsed.toLocaleString('en-ZA', { dateStyle: 'medium', timeStyle: 'short' });
  };

  const handleTransition = async (newStatus: PartStatus) => {
    setBusy(true);
    setActionError(null);
    const unitsToMove = Math.min(Math.max(1, affectedQty), Math.max(1, quantity));

    try {
      await transitionPartStatus({
        user,
        part: item,
        newStatus,
        affectedQuantity: unitsToMove,
        whereBought: purchaseInfo?.vendorName || 'Unspecified Store',
        notes: usageNotes,
        trailDate: newStatus === 'USED' ? trailDate : undefined,
        trailPlace: newStatus === 'USED' ? trailPlace : undefined,
      });
      setUsageNotes('');
      setAffectedQty(1);
    } catch (err: any) {
      setActionError(err?.message || `Failed to update status to ${newStatus}.`);
    } finally {
      setBusy(false);
    }
  };

  const handleQty = async (delta: number) => {
    setBusy(true);
    setActionError(null);
    try {
      await adjustPartQuantity({ user, part: item, delta });
    } catch (err: any) {
      setActionError(err?.message || 'Failed to adjust stock quantity.');
    } finally {
      setBusy(false);
    }
  };

  const websiteHref = purchaseInfo?.vendorWebsite
    ? purchaseInfo.vendorWebsite.startsWith('http')
      ? purchaseInfo.vendorWebsite
      : `https://${purchaseInfo.vendorWebsite}`
    : '';

  return (
    <div
      className={`bg-slate-900 border rounded-xl overflow-hidden transition ${status === 'DAMAGED' ? 'border-rose-500/50' : 'border-slate-800'
        }`}
    >
      {/* Compact Header Row */}
      <button
        type="button"
        onClick={() => setExpanded(!expanded)}
        className="w-full px-4 py-3.5 flex items-center justify-between gap-4 hover:bg-slate-800/40 text-left transition"
      >
        <div className="flex items-center gap-3.5 min-w-0">
          <PartVisualSvg type={visualType} className="w-10 h-10 shrink-0" />
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-bold text-sm text-white truncate">{partName}</span>
              <span className="text-xs font-mono text-amber-400 bg-amber-500/10 px-2 py-0.5 rounded">
                {partNumber}
              </span>
              {status === 'DAMAGED' && (
                <span className="inline-flex items-center gap-1 text-[11px] font-extrabold px-2 py-0.5 rounded bg-rose-600 text-white uppercase tracking-wide">
                  <Ban className="w-3 h-3" /> UNUSABLE ({quantity})
                </span>
              )}
              {status === 'PENDING_RETURN' && (
                <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/40 uppercase tracking-wide">
                  <RotateCcw className="w-3 h-3" /> PENDING RETURN ({quantity})
                </span>
              )}
              {partDetails.brand && (
                <span className="text-[11px] text-slate-400 bg-slate-800/80 px-2 py-0.5 rounded">
                  {partDetails.brand}
                </span>
              )}
            </div>
            <p className="text-xs text-slate-400 truncate mt-0.5">
              {vehicleSummary} • {purchaseInfo?.vendorName || 'No store assigned'}
              {status === 'USED' && (usageInfo?.trailDate || usageInfo?.trailPlace)
                ? ` • Trail: ${usageInfo?.trailDate || 'N/A'} @ ${usageInfo?.trailPlace || 'N/A'}`
                : ''}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <span className="hidden sm:inline text-sm font-bold text-slate-200">{priceLabel}</span>
          <span className="text-xs font-semibold px-2.5 py-1 rounded-lg bg-slate-950 border border-slate-800 text-slate-300">
            Qty: {quantity}
          </span>
          <span
            className={`text-xs font-semibold px-2.5 py-1 rounded-full border ${statusStyles[status] || statusStyles.SELECTED
              }`}
          >
            {status}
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
          {actionError && (
            <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{actionError}</span>
            </div>
          )}

          <div className="grid md:grid-cols-3 gap-4 text-xs">
            <div className="p-3.5 rounded-xl bg-slate-900 border border-slate-800 space-y-1.5">
              <p className="text-slate-400 font-semibold uppercase flex items-center gap-1.5">
                <Car className="w-3.5 h-3.5 text-amber-400" /> Vehicle Assignment
              </p>
              <p className="text-sm font-bold text-white">{vehicleSummary}</p>
              {vehicle.engineOrTrim && (
                <p className="text-slate-400">Trim/Engine: {vehicle.engineOrTrim}</p>
              )}
              {vehicle.vinOrPlate && (
                <p className="text-slate-400">Plate/VIN: {vehicle.vinOrPlate}</p>
              )}
              <p className="text-slate-400">Category: {category}</p>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-900 border border-slate-800 space-y-1.5">
              <p className="text-slate-400 font-semibold uppercase flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-sky-400" /> Supplier & Purchase Info
              </p>
              <p className="text-sm font-bold text-white">
                {purchaseInfo?.vendorName || 'Unspecified'}
              </p>
              {purchaseInfo?.vendorAddress && (
                <p className="text-slate-400">{purchaseInfo.vendorAddress}</p>
              )}
              {purchaseInfo?.vendorPhone && (
                <a
                  href={`tel:${purchaseInfo.vendorPhone}`}
                  className="text-sky-400 hover:underline flex items-center gap-1"
                >
                  <Phone className="w-3 h-3" /> {purchaseInfo.vendorPhone}
                </a>
              )}
              {websiteHref && (
                <a
                  href={websiteHref}
                  target="_blank"
                  rel="noreferrer"
                  className="text-slate-300 hover:text-white hover:underline flex items-center gap-1"
                >
                  <Globe className="w-3 h-3" /> Supplier Website
                </a>
              )}
              <p className="text-slate-400 flex items-center gap-1">
                <Calendar className="w-3 h-3" /> Recorded:{' '}
                {formatDate(item.updatedAt || purchaseInfo?.purchasedAt || item.createdAt)}
              </p>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-900 border border-slate-800 space-y-1.5">
              <p className="text-slate-400 font-semibold uppercase flex items-center gap-1.5">
                <ShieldAlert className="w-3.5 h-3.5 text-emerald-400" /> Storage & Trail Record
              </p>
              <p className="text-slate-300 leading-relaxed">{storageGuide}</p>
              <p className="text-amber-400 font-bold pt-1">Unit Price: {priceLabel}</p>

              {status === 'USED' && (
                <div className="pt-1.5 border-t border-slate-800 space-y-1 text-violet-200">
                  <p>
                    <strong>Trail Date:</strong> {usageInfo?.trailDate || 'N/A'}
                  </p>
                  <p>
                    <strong>Trail Place:</strong> {usageInfo?.trailPlace || 'N/A'}
                  </p>
                  <p>
                    <strong>Timestamp:</strong> {formatDate(usageInfo?.usedAt)}
                  </p>
                  {usageInfo?.notes && (
                    <p className="text-slate-300">
                      <strong>Notes:</strong> {usageInfo.notes}
                    </p>
                  )}
                </div>
              )}

              {status === 'DAMAGED' && (
                <p className="text-rose-400 font-bold pt-1">
                  FLAGGED: UNUSABLE ({quantity} unit{quantity === 1 ? '' : 's'}) — Excluded from
                  usable stock
                </p>
              )}

              {status === 'PENDING_RETURN' && (
                <p className="text-amber-300 font-bold pt-1">
                  FLAGGED: PENDING RETURN ({quantity} unit{quantity === 1 ? '' : 's'})
                </p>
              )}
            </div>
          </div>

          {/* Trail Details & Partial Quantity Status Actions */}
          {status !== 'USED' && quantity > 0 && (
            <div className="p-3.5 rounded-xl bg-slate-900 border border-slate-800 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-bold text-slate-300">
                  Update Status & Trail / Defect Details
                </p>
                {quantity > 1 && (
                  <span className="text-[11px] text-amber-300">
                    Tip: Select <strong>1</strong> to flag only one damaged/returned unit and keep{' '}
                    <strong>{quantity - 1}</strong> in usable stock.
                  </span>
                )}
              </div>

              <div className="grid sm:grid-cols-4 gap-2.5">
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">
                    Units Affected (of {quantity})
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={quantity}
                    value={affectedQty}
                    onChange={(e) =>
                      setAffectedQty(
                        Math.min(quantity, Math.max(1, parseInt(e.target.value, 10) || 1))
                      )
                    }
                    className="w-full px-3 py-1.5 rounded-lg bg-slate-950 border border-amber-500/40 text-xs font-bold text-amber-300 focus:border-amber-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">Trail Date</label>
                  <input
                    type="date"
                    value={trailDate}
                    onChange={(e) => setTrailDate(e.target.value)}
                    className="w-full px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white focus:border-amber-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">
                    Trail Place / Location
                  </label>
                  <input
                    type="text"
                    value={trailPlace}
                    onChange={(e) => setTrailPlace(e.target.value)}
                    placeholder="e.g. Gqeberha Workshop"
                    className="w-full px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white focus:border-amber-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">
                    Notes (Trail / Damage / Return)
                  </label>
                  <input
                    type="text"
                    value={usageNotes}
                    onChange={(e) => setUsageNotes(e.target.value)}
                    placeholder="Defect, odometer, or return reason..."
                    className="w-full px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white focus:border-amber-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                {status === 'SELECTED' && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleTransition('BOUGHT')}
                    className="px-3.5 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs flex items-center gap-1.5"
                  >
                    <ShoppingBag className="w-3.5 h-3.5" />
                    Mark {affectedQty} Bought
                  </button>
                )}

                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleTransition('USED')}
                  className="px-3.5 py-2 rounded-lg bg-violet-500 hover:bg-violet-400 text-slate-950 font-bold text-xs flex items-center gap-1.5"
                >
                  <Wrench className="w-3.5 h-3.5" />
                  Mark {affectedQty} Used (Trail + Timestamp)
                </button>

                {status !== 'PENDING_RETURN' && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleTransition('PENDING_RETURN')}
                    className="px-3.5 py-2 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/40 font-bold text-xs flex items-center gap-1.5"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Flag {affectedQty} Pending Return
                  </button>
                )}

                {status !== 'DAMAGED' && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleTransition('DAMAGED')}
                    className="px-3.5 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs flex items-center gap-1.5"
                  >
                    <Ban className="w-3.5 h-3.5" />
                    Flag {affectedQty} Damaged (Unusable)
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Stock Quantity Controls */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-800/80">
            <div className="flex items-center gap-2">
              <span className="text-xs text-slate-400">Adjust Total Stock Quantity:</span>
              <button
                type="button"
                disabled={busy || quantity <= 0}
                onClick={() => handleQty(-1)}
                className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-white disabled:opacity-40"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <span className="text-sm font-bold text-white px-2">{quantity}</span>
              <button
                type="button"
                disabled={busy}
                onClick={() => handleQty(1)}
                className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-white disabled:opacity-40"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};