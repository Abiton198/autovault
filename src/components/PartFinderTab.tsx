import React, { useMemo, useState } from 'react';
import {
  Search,
  MapPin,
  Phone,
  Globe,
  CheckCircle2,
  AlertTriangle,
  ShoppingCart,
  BookmarkPlus,
  Loader2,
  Navigation,
  Star,
  PackageCheck,
  Info,
} from 'lucide-react';
import {
  AISearchPartResult,
  AppUser,
  InventoryPart,
  SupplierOption,
  Vehicle,
} from '../types';
import { saveSelectedPartToInventory } from '../services/inventoryService';
import { PartVisualSvg } from './PartVisualSvg';

interface PartFinderTabProps {
  user: AppUser;
  vehicles: Vehicle[];
  inventory: InventoryPart[];
  onSwitchToVehicles: () => void;
}

/**
 * AI-assisted Part Finder:
 * 1. Checks live Firestore inventory first (In Stock vs Needs Stock).
 * 2. Uses Browser Geolocation + Netlify Serverless Gemini Web Search to fetch real supplier contacts & pricing.
 * 3. Ranks supplier options by Previous Purchase History first, then Nearest Distance (km).
 * 4. Displays post-purchase storage instructions upon saving.
 */
export const PartFinderTab: React.FC<PartFinderTabProps> = ({
  user,
  vehicles,
  inventory,
  onSwitchToVehicles,
}) => {
  const [selectedVehicleId, setSelectedVehicleId] = useState<string>(vehicles[0]?.id || '');
  const [searchQuery, setSearchQuery] = useState('');
  const [locationLabel, setLocationLabel] = useState('Ibhayi, Gqeberha, South Africa');
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [locating, setLocating] = useState(false);

  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [results, setResults] = useState<AISearchPartResult[]>([]);
  const [savingKey, setSavingKey] = useState<string | null>(null);
  const [savedGuideToast, setSavedGuideToast] = useState<{
    partName: string;
    storeName: string;
    storageGuide: string;
  } | null>(null);

  const activeVehicle = useMemo(
    () => vehicles.find((v) => v.id === selectedVehicleId) || vehicles[0],
    [vehicles, selectedVehicleId]
  );

  // Live check against Firestore inventory matching the user's filter text
  const matchingInStock = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    return inventory.filter((item) => {
      const matchesText =
        item.partDetails.name.toLowerCase().includes(q) ||
        item.partDetails.partNumber.toLowerCase().includes(q) ||
        item.partDetails.category.toLowerCase().includes(q);
      return matchesText && item.status !== 'USED' && item.quantity > 0;
    });
  }, [inventory, searchQuery]);

  // Extract list of previously purchased suppliers for priority ranking
  const previousVendors = useMemo(() => {
    const names = new Set<string>();
    inventory.forEach((item) => {
      if (item.purchaseInfo?.vendorName) {
        const clean = item.purchaseInfo.vendorName.split('(')[0].trim();
        if (clean) names.add(clean);
      }
    });
    return Array.from(names);
  }, [inventory]);

  const handleUseCurrentGps = () => {
    if (!navigator.geolocation) {
      setSearchError('Geolocation is not supported by your browser.');
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setLocationLabel(
          `GPS (${pos.coords.latitude.toFixed(4)}, ${pos.coords.longitude.toFixed(4)})`
        );
        setLocating(false);
      },
      () => {
        setLocating(false);
        setSearchError('Location permission denied. Using manual city/area input.');
      }
    );
  };

  const handleSearchSuppliers = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeVehicle || !searchQuery.trim()) return;

    setSearching(true);
    setSearchError(null);
    setResults([]);

    try {
      const response = await fetch('/api/search-parts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query: searchQuery.trim(),
          vehicle: activeVehicle,
          locationLabel,
          coords,
          previousVendors,
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Failed to query supplier search endpoint.');
      }
      setResults(data.parts || []);
    } catch (err: any) {
      setSearchError(err.message || 'Error contacting AI supplier search service.');
    } finally {
      setSearching(false);
    }
  };

  const handleSelectSupplierOption = async (
    part: AISearchPartResult,
    supplier: SupplierOption,
    initialStatus: 'SELECTED' | 'BOUGHT'
  ) => {
    if (!activeVehicle) return;
    const key = `${part.partNumber}-${supplier.storeName}-${initialStatus}`;
    setSavingKey(key);
    try {
      await saveSelectedPartToInventory({
        user,
        vehicle: activeVehicle,
        part,
        supplier,
        initialStatus,
        quantity: 1,
      });
      setSavedGuideToast({
        partName: part.name,
        storeName: supplier.storeName,
        storageGuide: part.storageGuide,
      });
    } catch (err: any) {
      setSearchError(err.message || 'Failed to save part to Firestore.');
    } finally {
      setSavingKey(null);
    }
  };

  if (vehicles.length === 0) {
    return (
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-10 text-center space-y-4">
        <AlertTriangle className="w-10 h-10 text-amber-400 mx-auto" />
        <h3 className="text-lg font-bold text-white">No Vehicles Registered Yet</h3>
        <p className="text-sm text-slate-400 max-w-md mx-auto">
          Register at least one vehicle in your Garage first so the AI Part Finder can match exact
          OEM specifications and log purchases to your vehicle's audit trail.
        </p>
        <button
          onClick={onSwitchToVehicles}
          className="px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-sm"
        >
          Go to Vehicle Garage
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Search & Location Filter Bar */}
      <form
        onSubmit={handleSearchSuppliers}
        className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4"
      >
        <div className="grid md:grid-cols-12 gap-4">
          <div className="md:col-span-4">
            <label className="block text-xs font-semibold text-slate-400 mb-1.5">
              1. Target Vehicle
            </label>
            <select
              value={activeVehicle?.id || ''}
              onChange={(e) => setSelectedVehicleId(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white focus:border-amber-500 focus:outline-none"
            >
              {vehicles.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.year} {v.make} {v.model} {v.engineOrTrim ? `(${v.engineOrTrim})` : ''}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-4">
            <label className="block text-xs font-semibold text-slate-400 mb-1.5">
              2. Part Name or OEM Number
            </label>
            <div className="relative">
              <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-3" />
              <input
                type="text"
                required
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="e.g. Front brake pads, Oil filter, Alternator..."
                className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white focus:border-amber-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="md:col-span-4">
            <label className="block text-xs font-semibold text-slate-400 mb-1.5">
              3. Local Search Area / GPS
            </label>
            <div className="flex gap-2">
              <div className="relative flex-1">
                <MapPin className="w-4 h-4 text-amber-400 absolute left-3 top-3" />
                <input
                  type="text"
                  value={locationLabel}
                  onChange={(e) => {
                    setCoords(null);
                    setLocationLabel(e.target.value);
                  }}
                  className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white focus:border-amber-500 focus:outline-none"
                />
              </div>
              <button
                type="button"
                onClick={handleUseCurrentGps}
                disabled={locating}
                title="Use Current GPS Coordinates"
                className="px-3 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-amber-400 border border-slate-700 transition"
              >
                {locating ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Navigation className="w-4 h-4" />
                )}
              </button>
            </div>
          </div>
        </div>

        {/* Live Stock Status Banner */}
        {searchQuery.trim().length > 1 && (
          <div className="pt-2">
            {matchingInStock.length > 0 ? (
              <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <PackageCheck className="w-5 h-5 text-emerald-400 shrink-0" />
                  <div>
                    <p className="text-sm font-semibold text-emerald-300">
                      Available in Your Stock ({matchingInStock.reduce((acc, i) => acc + i.quantity, 0)} unit(s))
                    </p>
                    <p className="text-xs text-slate-300">
                      {matchingInStock
                        .map(
                          (m) =>
                            `${m.partDetails.name} (${m.partDetails.partNumber}) • Status: ${m.status}`
                        )
                        .join(' | ')}
                    </p>
                  </div>
                </div>
                <span className="text-xs text-emerald-400 font-medium">
                  You can still search suppliers below to restock
                </span>
              </div>
            ) : (
              <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center gap-3">
                <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0" />
                <div>
                  <p className="text-sm font-semibold text-amber-300">
                    Needs to Stock — Not Currently in Your Inventory
                  </p>
                  <p className="text-xs text-slate-300">
                    Click "Search Live Suppliers" to fetch nearby stores, contact details, and
                    pricing.
                  </p>
                </div>
              </div>
            )}
          </div>
        )}

        <div className="flex items-center justify-between pt-1">
          <p className="text-xs text-slate-400">
            Sorting priority: <strong className="text-slate-200">1. Previously Purchased Suppliers</strong> →{' '}
            <strong className="text-slate-200">2. Closest Distance (km)</strong>
          </p>
          <button
            type="submit"
            disabled={searching}
            className="px-6 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm flex items-center gap-2 transition disabled:opacity-50"
          >
            {searching ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Searching Web & Local Shops...
              </>
            ) : (
              <>
                <Search className="w-4 h-4" />
                Search Live Suppliers
              </>
            )}
          </button>
        </div>
      </form>

      {/* Post-Purchase Storage Guide Alert */}
      {savedGuideToast && (
        <div className="p-4 rounded-2xl bg-sky-500/10 border border-sky-500/40 flex items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <Info className="w-5 h-5 text-sky-400 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <p className="text-sm font-bold text-white">
                Saved "{savedGuideToast.partName}" ({savedGuideToast.storeName}) to Inventory & Audit Log
              </p>
              <p className="text-xs text-sky-200">
                <strong>Post-Purchase Storage Guide:</strong> {savedGuideToast.storageGuide}
              </p>
            </div>
          </div>
          <button
            onClick={() => setSavedGuideToast(null)}
            className="text-xs text-slate-400 hover:text-white"
          >
            Dismiss
          </button>
        </div>
      )}

      {searchError && (
        <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-sm">
          {searchError}
        </div>
      )}

      {/* AI Search Results & Ranked Supplier Options */}
      {results.map((part, idx) => (
        <div
          key={`${part.partNumber}-${idx}`}
          className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-5"
        >
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-800 pb-4">
            <div className="flex items-center gap-4">
              <PartVisualSvg type={part.visualType || part.category} className="w-14 h-14 shrink-0" />
              <div>
                <div className="flex items-center gap-2">
                  <span className="px-2.5 py-0.5 rounded-md bg-amber-500/15 text-amber-300 text-xs font-mono font-semibold">
                    {part.partNumber}
                  </span>
                  <span className="text-xs text-slate-400">{part.category}</span>
                </div>
                <h3 className="text-lg font-bold text-white mt-1">{part.name}</h3>
                <p className="text-xs text-slate-400 mt-1">
                  <strong className="text-slate-300">Storage & Handling:</strong> {part.storageGuide}
                </p>
              </div>
            </div>
          </div>

          <div className="space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Supplier Buying Options (Ranked by Past Purchases & Nearest Distance)
            </h4>

            <div className="grid md:grid-cols-2 gap-4">
              {part.supplierOptions.map((opt, sIdx) => {
                const selectKey = `${part.partNumber}-${opt.storeName}-SELECTED`;
                const buyKey = `${part.partNumber}-${opt.storeName}-BOUGHT`;

                return (
                  <div
                    key={sIdx}
                    className={`p-4 rounded-xl border transition space-y-3 ${
                      opt.isPreviousSupplier
                        ? 'bg-slate-950 border-amber-500/50 shadow-lg shadow-amber-500/5'
                        : 'bg-slate-950/70 border-slate-800'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <h5 className="font-bold text-white text-sm">
                            {opt.storeName} {opt.branch ? `— ${opt.branch}` : ''}
                          </h5>
                          {opt.isPreviousSupplier && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 text-[11px] font-semibold">
                              <Star className="w-3 h-3 fill-amber-400" /> Previous Supplier
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-400 mt-1 flex items-center gap-1.5">
                          <MapPin className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                          {opt.address}
                        </p>
                      </div>

                      <div className="text-right shrink-0">
                        <p className="text-base font-extrabold text-amber-400">
                          {opt.estimatedPrice}
                        </p>
                        <p className="text-xs font-semibold text-emerald-400">
                          ~{opt.estimatedDistanceKm} km
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-4 text-xs text-slate-300 pt-1 border-t border-slate-800/80">
                      <a
                        href={`tel:${opt.phone}`}
                        className="inline-flex items-center gap-1.5 text-sky-400 hover:underline"
                      >
                        <Phone className="w-3.5 h-3.5" />
                        {opt.phone}
                      </a>
                      {opt.website && (
                        <a
                          href={
                            opt.website.startsWith('http')
                              ? opt.website
                              : `https://${opt.website}`
                          }
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1.5 text-slate-300 hover:text-white hover:underline"
                        >
                          <Globe className="w-3.5 h-3.5" />
                          Website
                        </a>
                      )}
                      {opt.availability && (
                        <span className="text-emerald-400 flex items-center gap-1">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          {opt.availability}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-2 pt-1">
                      <button
                        type="button"
                        disabled={savingKey === selectKey}
                        onClick={() => handleSelectSupplierOption(part, opt, 'SELECTED')}
                        className="flex-1 py-2 px-3 rounded-lg bg-slate-800 hover:bg-slate-700 text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition"
                      >
                        <BookmarkPlus className="w-3.5 h-3.5 text-amber-400" />
                        {savingKey === selectKey ? 'Saving...' : 'Select / Reserve'}
                      </button>

                      <button
                        type="button"
                        disabled={savingKey === buyKey}
                        onClick={() => handleSelectSupplierOption(part, opt, 'BOUGHT')}
                        className="flex-1 py-2 px-3 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold flex items-center justify-center gap-1.5 transition"
                      >
                        <ShoppingCart className="w-3.5 h-3.5" />
                        {savingKey === buyKey ? 'Recording...' : 'Record Bought'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
};
