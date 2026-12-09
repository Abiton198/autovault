import React, { useEffect, useMemo, useRef, useState } from 'react';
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
  SlidersHorizontal,
  Sparkles,
  ArrowUpDown,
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

interface AISuggestionItem {
  label: string;
  partNumber?: string;
  category: string;
  source?: 'INVENTORY' | 'AI_WEB';
  inStockQty?: number;
}

export const PartFinderTab: React.FC<PartFinderTabProps> = ({
  user,
  vehicles,
  inventory,
  onSwitchToVehicles,
}) => {
  const [selectedVehicleId, setSelectedVehicleId] = useState<string>(vehicles[0]?.id || '');
  const [searchQuery, setSearchQuery] = useState('');
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [loadingSuggestions, setLoadingSuggestions] = useState(false);
  const [aiSuggestions, setAiSuggestions] = useState<AISuggestionItem[]>([]);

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

  const [sortBy, setSortBy] = useState<'RECOMMENDED' | 'NEAREST' | 'LOWEST_PRICE'>('RECOMMENDED');
  const [maxPriceFilter, setMaxPriceFilter] = useState<string>('');

  const searchContainerRef = useRef<HTMLDivElement>(null);

  const activeVehicle = useMemo(
    () => vehicles.find((v) => v.id === selectedVehicleId) || vehicles[0],
    [vehicles, selectedVehicleId]
  );

  // Close autocomplete dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        searchContainerRef.current &&
        !searchContainerRef.current.contains(event.target as Node)
      ) {
        setShowSuggestions(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Fetch AI autocomplete suggestions dynamically as the user types for the selected vehicle
  useEffect(() => {
    const trimmed = searchQuery.trim();
    if (!activeVehicle || trimmed.length < 2 || !showSuggestions) {
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setLoadingSuggestions(true);
      try {
        const res = await fetch('/api/search-parts', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify({
            mode: 'suggestions',
            query: trimmed,
            vehicle: activeVehicle,
          }),
        });
        if (!res.ok) return;
        const data = await res.json();
        const remote: AISuggestionItem[] = (data.suggestions || []).map((s: AISuggestionItem) => ({
          ...s,
          source: 'AI_WEB',
        }));

        // Surface matching items already in user's Firestore inventory for this vehicle at the top
        const qLower = trimmed.toLowerCase();
        const localMatches: AISuggestionItem[] = inventory
          .filter((item) => {
            const sameVehicle =
              item.vehicle.id === activeVehicle.id ||
              (item.vehicle.make.toLowerCase() === activeVehicle.make.toLowerCase() &&
                item.vehicle.model.toLowerCase() === activeVehicle.model.toLowerCase());
            if (!sameVehicle) return false;
            return (
              item.partDetails.name.toLowerCase().includes(qLower) ||
              item.partDetails.partNumber.toLowerCase().includes(qLower) ||
              item.partDetails.category.toLowerCase().includes(qLower)
            );
          })
          .map((item) => ({
            label: item.partDetails.name,
            partNumber: item.partDetails.partNumber,
            category: item.partDetails.category,
            source: 'INVENTORY',
            inStockQty: item.status !== 'USED' ? item.quantity : 0,
          }));

        setAiSuggestions([...localMatches, ...remote].slice(0, 8));
      } catch (err: any) {
        if (err?.name !== 'AbortError') {
          console.error('Autocomplete error:', err);
        }
      } finally {
        setLoadingSuggestions(false);
      }
    }, 300);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [searchQuery, activeVehicle, showSuggestions, inventory]);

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

  const executeSupplierSearch = async (queryOverride?: string) => {
    const finalQuery = (queryOverride ?? searchQuery).trim();
    if (!activeVehicle || !finalQuery) return;

    setShowSuggestions(false);
    setSearching(true);
    setSearchError(null);
    setResults([]);

    try {
      const response = await fetch('/api/search-parts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'suppliers',
          query: finalQuery,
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

  const handleSearchSuppliers = (e: React.FormEvent) => {
    e.preventDefault();
    executeSupplierSearch();
  };

  const handlePickSuggestion = (suggestion: AISuggestionItem) => {
    const cleanText = suggestion.partNumber
      ? `${suggestion.label} ${suggestion.partNumber}`
      : suggestion.label;
    setSearchQuery(cleanText);
    setShowSuggestions(false);
    executeSupplierSearch(cleanText);
  };

  const getFilteredAndSortedSuppliers = (options: SupplierOption[]) => {
    const maxBudget = parseFloat(maxPriceFilter);
    const hasMaxFilter = !Number.isNaN(maxBudget) && maxBudget > 0;

    const filtered = options.filter((opt) => {
      if (!hasMaxFilter) return true;
      const numeric =
        typeof opt.numericPrice === 'number' && opt.numericPrice > 0
          ? opt.numericPrice
          : parseFloat((opt.estimatedPrice || '').replace(/[^0-9.]/g, ''));
      if (Number.isNaN(numeric)) return true;
      return numeric <= maxBudget;
    });

    return [...filtered].sort((a, b) => {
      if (sortBy === 'NEAREST') {
        return (a.estimatedDistanceKm ?? 999) - (b.estimatedDistanceKm ?? 999);
      }
      if (sortBy === 'LOWEST_PRICE') {
        const priceA =
          a.numericPrice || parseFloat((a.estimatedPrice || '').replace(/[^0-9.]/g, '')) || 999999;
        const priceB =
          b.numericPrice || parseFloat((b.estimatedPrice || '').replace(/[^0-9.]/g, '')) || 999999;
        return priceA - priceB;
      }
      if (Boolean(a.isPreviousSupplier) !== Boolean(b.isPreviousSupplier)) {
        return a.isPreviousSupplier ? -1 : 1;
      }
      return (a.estimatedDistanceKm ?? 999) - (b.estimatedDistanceKm ?? 999);
    });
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
      <form
        onSubmit={handleSearchSuppliers}
        className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4"
      >
        <div className="grid md:grid-cols-12 gap-4">
          <div className="md:col-span-4">
            <label className="block text-xs font-semibold text-slate-400 mb-1.5">
              1. Target Registered Vehicle
            </label>
            <select
              value={activeVehicle?.id || ''}
              onChange={(e) => {
                setSelectedVehicleId(e.target.value);
                setAiSuggestions([]);
                if (searchQuery.trim().length >= 2) setShowSuggestions(true);
              }}
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white focus:border-amber-500 focus:outline-none"
            >
              {vehicles.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.year} {v.make} {v.model} {v.engineOrTrim ? `(${v.engineOrTrim})` : ''}
                </option>
              ))}
            </select>
          </div>

          {/* Google-Search-Style AI Autocomplete Input */}
          <div className="md:col-span-4 relative" ref={searchContainerRef}>
            <label className="block text-xs font-semibold text-slate-400 mb-1.5">
              2. Type Part or OEM # (AI Suggestions)
            </label>
            <div className="relative">
              <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-3" />
              <input
                type="text"
                required
                value={searchQuery}
                onFocus={() => {
                  if (searchQuery.trim().length >= 2) setShowSuggestions(true);
                }}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setShowSuggestions(e.target.value.trim().length >= 2);
                }}
                placeholder={`Ask AI for ${activeVehicle?.make} ${activeVehicle?.model} parts...`}
                className="w-full pl-10 pr-9 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white focus:border-amber-500 focus:outline-none"
              />
              {loadingSuggestions && (
                <Loader2 className="w-4 h-4 text-amber-400 animate-spin absolute right-3 top-3" />
              )}
            </div>

            {showSuggestions && aiSuggestions.length > 0 && (
              <div className="absolute left-0 right-0 mt-1.5 bg-slate-950 border border-slate-700 rounded-xl shadow-2xl z-30 max-h-72 overflow-y-auto divide-y divide-slate-800/80">
                <div className="px-3 py-1.5 bg-slate-900/90 text-[11px] font-semibold text-amber-400 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5" />
                  AI Search Suggestions for {activeVehicle?.year} {activeVehicle?.make}{' '}
                  {activeVehicle?.model}
                </div>
                {aiSuggestions.map((sug, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => handlePickSuggestion(sug)}
                    className="w-full px-3.5 py-2.5 text-left hover:bg-slate-900 flex items-center justify-between gap-2 transition"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-white truncate">{sug.label}</p>
                      <p className="text-[11px] text-slate-400">
                        {sug.category}
                        {sug.partNumber ? ` • OEM: ${sug.partNumber}` : ''}
                      </p>
                    </div>
                    {sug.source === 'INVENTORY' ? (
                      <span
                        className={`shrink-0 px-2 py-0.5 rounded-full text-[10px] font-bold ${(sug.inStockQty ?? 0) > 0
                            ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                            : 'bg-slate-800 text-slate-400'
                          }`}
                      >
                        {(sug.inStockQty ?? 0) > 0
                          ? `In Stock (${sug.inStockQty})`
                          : 'Previously Used'}
                      </span>
                    ) : (
                      <span className="shrink-0 text-[10px] text-amber-400 font-medium">
                        Find Suppliers →
                      </span>
                    )}
                  </button>
                ))}
              </div>
            )}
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

        {searchQuery.trim().length > 1 && (
          <div className="pt-1">
            {matchingInStock.length > 0 ? (
              <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <PackageCheck className="w-5 h-5 text-emerald-400 shrink-0" />
                  <div>
                    <p className="text-sm font-semibold text-emerald-300">
                      Available in Your Stock (
                      {matchingInStock.reduce((acc, i) => acc + i.quantity, 0)} unit(s))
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
                    Click "Search Live Suppliers" or pick an AI suggestion above to fetch nearby
                    stores, contact details, and pricing.
                  </p>
                </div>
              </div>
            )}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <p className="text-xs text-slate-400">
            Default ranking:{' '}
            <strong className="text-slate-200">Trusted Suppliers + Nearest Distance</strong>{' '}
            (customizable on results)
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

      {savedGuideToast && (
        <div className="p-4 rounded-2xl bg-sky-500/10 border border-sky-500/40 flex items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <Info className="w-5 h-5 text-sky-400 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <p className="text-sm font-bold text-white">
                Saved "{savedGuideToast.partName}" ({savedGuideToast.storeName}) to Inventory &
                Audit Log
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

      {results.length > 0 && (
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-slate-400 flex items-center gap-1.5 mr-1">
              <ArrowUpDown className="w-3.5 h-3.5 text-amber-400" /> Sort Suppliers:
            </span>
            {[
              { id: 'NEAREST', label: 'Nearest First (km)' },
              { id: 'RECOMMENDED', label: 'Previous Purchases + Nearest' },
              { id: 'LOWEST_PRICE', label: 'Lowest Price Est.' },
            ].map((mode) => (
              <button
                key={mode.id}
                type="button"
                onClick={() => setSortBy(mode.id as any)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${sortBy === mode.id
                    ? 'bg-amber-500 text-slate-950'
                    : 'bg-slate-950 text-slate-300 border border-slate-800 hover:border-slate-700'
                  }`}
              >
                {mode.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <SlidersHorizontal className="w-3.5 h-3.5 text-amber-400" />
            <label className="text-xs text-slate-400 whitespace-nowrap">Max Price Est.:</label>
            <input
              type="number"
              min={0}
              step="50"
              value={maxPriceFilter}
              onChange={(e) => setMaxPriceFilter(e.target.value)}
              placeholder="e.g. 1500"
              className="w-28 px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-xs text-white focus:border-amber-500 focus:outline-none"
            />
            {maxPriceFilter && (
              <button
                type="button"
                onClick={() => setMaxPriceFilter('')}
                className="text-xs text-slate-400 hover:text-white"
              >
                Clear
              </button>
            )}
          </div>
        </div>
      )}

      {results.map((part, idx) => {
        const visibleSuppliers = getFilteredAndSortedSuppliers(part.supplierOptions);

        return (
          <div
            key={`${part.partNumber}-${idx}`}
            className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-5"
          >
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-800 pb-4">
              <div className="flex items-center gap-4">
                <PartVisualSvg
                  type={part.visualType || part.category}
                  className="w-14 h-14 shrink-0"
                />
                <div>
                  <div className="flex items-center gap-2">
                    <span className="px-2.5 py-0.5 rounded-md bg-amber-500/15 text-amber-300 text-xs font-mono font-semibold">
                      {part.partNumber}
                    </span>
                    <span className="text-xs text-slate-400">{part.category}</span>
                  </div>
                  <h3 className="text-lg font-bold text-white mt-1">{part.name}</h3>
                  <p className="text-xs text-slate-400 mt-1">
                    <strong className="text-slate-300">Storage & Handling:</strong>{' '}
                    {part.storageGuide}
                  </p>
                </div>
              </div>
            </div>

            <div className="space-y-3">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Supplier Buying Options ({visibleSuppliers.length} of {part.supplierOptions.length}{' '}
                shown)
              </h4>

              {visibleSuppliers.length === 0 ? (
                <div className="p-6 rounded-xl bg-slate-950 border border-slate-800 text-center text-xs text-slate-400">
                  No suppliers match your Max Price filter of {maxPriceFilter}. Clear or increase the
                  price filter above to see all {part.supplierOptions.length} options.
                </div>
              ) : (
                <div className="grid md:grid-cols-2 gap-4">
                  {visibleSuppliers.map((opt, sIdx) => {
                    const selectKey = `${part.partNumber}-${opt.storeName}-SELECTED`;
                    const buyKey = `${part.partNumber}-${opt.storeName}-BOUGHT`;

                    return (
                      <div
                        key={sIdx}
                        className={`p-4 rounded-xl border transition space-y-3 ${opt.isPreviousSupplier
                            ? 'bg-slate-950 border-amber-500/50 shadow-lg shadow-amber-500/5'
                            : 'bg-slate-950/70 border-slate-800'
                          }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-slate-800 text-slate-300">
                                #{sIdx + 1}
                              </span>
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
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
};