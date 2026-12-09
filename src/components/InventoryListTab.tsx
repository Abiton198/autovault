import React, { useMemo, useState } from 'react';
import { Package, Search } from 'lucide-react';
import { AppUser, InventoryPart } from '../types';
import { InventoryRow } from './InventoryRow';

interface InventoryListTabProps {
  user: AppUser;
  inventory: InventoryPart[];
}

/**
 * Filterable list of collapsible inventory records synced in real time from Firestore.
 */
export const InventoryListTab: React.FC<InventoryListTabProps> = ({ user, inventory }) => {
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'SELECTED' | 'BOUGHT' | 'USED'>('ALL');
  const [queryText, setQueryText] = useState('');

  const filteredItems = useMemo(() => {
    return inventory.filter((item) => {
      if (statusFilter !== 'ALL' && item.status !== statusFilter) return false;
      const q = queryText.trim().toLowerCase();
      if (!q) return true;
      return (
        item.partDetails.name.toLowerCase().includes(q) ||
        item.partDetails.partNumber.toLowerCase().includes(q) ||
        item.vehicle.make.toLowerCase().includes(q) ||
        item.vehicle.model.toLowerCase().includes(q) ||
        (item.purchaseInfo?.vendorName || '').toLowerCase().includes(q)
      );
    });
  }, [inventory, statusFilter, queryText]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-900 border border-slate-800 p-4 rounded-2xl">
        <div className="flex items-center gap-1.5 bg-slate-950 p-1 rounded-xl border border-slate-800">
          {(['ALL', 'SELECTED', 'BOUGHT', 'USED'] as const).map((st) => (
            <button
              key={st}
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                statusFilter === st
                  ? 'bg-amber-500 text-slate-950'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              {st}
            </button>
          ))}
        </div>

        <div className="relative min-w-[240px] flex-1 sm:flex-initial">
          <Search className="w-4 h-4 text-slate-500 absolute left-3 top-2.5" />
          <input
            type="text"
            value={queryText}
            onChange={(e) => setQueryText(e.target.value)}
            placeholder="Filter by part, vehicle, or store..."
            className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:border-amber-500 focus:outline-none"
          />
        </div>
      </div>

      {filteredItems.length === 0 ? (
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-10 text-center space-y-2">
          <Package className="w-9 h-9 text-slate-600 mx-auto" />
          <p className="text-sm font-semibold text-slate-300">No inventory records match this filter</p>
          <p className="text-xs text-slate-500">
            Use the AI Part Finder tab to search live suppliers and add parts to your stock.
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {filteredItems.map((item) => (
            <InventoryRow key={item.id} user={user} item={item} />
          ))}
        </div>
      )}
    </div>
  );
};
