import React, { useMemo, useState } from 'react';
import {
  Package,
  Filter,
  Plus,
  X,
  Loader2,
  CheckCircle2,
  AlertCircle,
  Layers,
  ShoppingBag,
  Wrench,
  Wallet,
} from 'lucide-react';
import { AppUser, InventoryPart, PartStatus, Vehicle } from '../types';
import { InventoryRow } from './InventoryRow';
import { addManualInventoryItem } from '../services/inventoryService';

interface InventoryListTabProps {
  user: AppUser;
  inventory: InventoryPart[];
  vehicles: Vehicle[];
}

export const InventoryListTab: React.FC<InventoryListTabProps> = ({
  user,
  inventory,
  vehicles,
}) => {
  const [statusFilter, setStatusFilter] = useState<'ALL' | PartStatus>('ALL');
  const [textFilter, setTextFilter] = useState('');

  // Admin manual entry modal state
  const [showAddModal, setShowAddModal] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [successBanner, setSuccessBanner] = useState<string | null>(null);

  const [vehicleId, setVehicleId] = useState(vehicles[0]?.id || '');
  const [partName, setPartName] = useState('');
  const [partNumber, setPartNumber] = useState('');
  const [brand, setBrand] = useState('');
  const [category, setCategory] = useState('Filters');
  const [visualType, setVisualType] = useState('filter');
  const [status, setStatus] = useState<PartStatus>('BOUGHT');
  const [quantity, setQuantity] = useState<number>(1);
  const [numericPrice, setNumericPrice] = useState<string>('');
  const [currencyPrefix, setCurrencyPrefix] = useState('R');
  const [storageGuide, setStorageGuide] = useState('');
  const [vendorName, setVendorName] = useState('');
  const [vendorAddress, setVendorAddress] = useState('');
  const [vendorPhone, setVendorPhone] = useState('');
  const [vendorWebsite, setVendorWebsite] = useState('');
  const [distanceKm, setDistanceKm] = useState<string>('0');
  const [auditNotes, setAuditNotes] = useState('');

  const isAdmin = user.role === 'ADMIN';

  const filtered = useMemo(() => {
    return inventory.filter((item) => {
      if (!item) return false;
      const matchesStatus = statusFilter === 'ALL' || item.status === statusFilter;
      const q = textFilter.trim().toLowerCase();
      const partDetails = item.partDetails || ({} as InventoryPart['partDetails']);
      const vehicle = item.vehicle || ({} as InventoryPart['vehicle']);
      const purchaseInfo = item.purchaseInfo || ({} as InventoryPart['purchaseInfo']);

      const matchesText =
        !q ||
        (partDetails.name || '').toLowerCase().includes(q) ||
        (partDetails.partNumber || '').toLowerCase().includes(q) ||
        (partDetails.brand || '').toLowerCase().includes(q) ||
        `${vehicle.year || ''} ${vehicle.make || ''} ${vehicle.model || ''}`
          .toLowerCase()
          .includes(q) ||
        (purchaseInfo.vendorName || '').toLowerCase().includes(q);
      return matchesStatus && matchesText;
    });
  }, [inventory, statusFilter, textFilter]);

  // Summary metrics computed from the displayed/filtered inventory items
  const summary = useMemo(() => {
    let availableUnits = 0;
    let boughtUnits = 0;
    let selectedUnits = 0;
    let usedUnits = 0;
    let activeStockValue = 0;

    for (const item of filtered) {
      const qty = typeof item.quantity === 'number' ? item.quantity : 0;
      const unitPrice =
        typeof item.partDetails?.numericPrice === 'number'
          ? item.partDetails.numericPrice
          : parseFloat((item.partDetails?.estimatedPrice || '').replace(/[^0-9.]/g, '')) || 0;

      if (item.status === 'BOUGHT') {
        boughtUnits += qty;
        availableUnits += qty;
        activeStockValue += qty * unitPrice;
      } else if (item.status === 'SELECTED') {
        selectedUnits += qty;
        availableUnits += qty;
        activeStockValue += qty * unitPrice;
      } else if (item.status === 'USED') {
        usedUnits += qty;
      }
    }

    return {
      lineItems: filtered.length,
      availableUnits,
      boughtUnits,
      selectedUnits,
      usedUnits,
      activeStockValue,
    };
  }, [filtered]);

  const resetForm = () => {
    setPartName('');
    setPartNumber('');
    setBrand('');
    setCategory('Filters');
    setVisualType('filter');
    setStatus('BOUGHT');
    setQuantity(1);
    setNumericPrice('');
    setStorageGuide('');
    setVendorName('');
    setVendorAddress('');
    setVendorPhone('');
    setVendorWebsite('');
    setDistanceKm('0');
    setAuditNotes('');
    setFormError(null);
  };

  const handleManualCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const selectedVehicle = vehicles.find((v) => v.id === vehicleId) || vehicles[0];
    if (!selectedVehicle) {
      setFormError('Please register a vehicle in the Vehicles tab before adding inventory.');
      return;
    }

    if (!partName.trim() || !partNumber.trim()) {
      setFormError('Part Name and OEM / Part Number are required.');
      return;
    }

    const parsedPrice = parseFloat(numericPrice) || 0;
    const formattedPrice = `${currencyPrefix} ${parsedPrice.toFixed(2)}`;

    setSaving(true);
    try {
      await addManualInventoryItem({
        user,
        vehicle: selectedVehicle,
        partDetails: {
          name: partName,
          partNumber,
          brand,
          category,
          visualType,
          estimatedPrice: formattedPrice,
          numericPrice: parsedPrice,
          storageGuide: storageGuide || 'Keep sealed in original box in a dry shelf location.',
        },
        status,
        quantity,
        purchaseInfo: {
          vendorName: vendorName || 'Existing Workshop Stock',
          vendorAddress,
          vendorPhone,
          vendorWebsite,
          distanceKm: parseFloat(distanceKm) || 0,
        },
        notes: auditNotes,
      });

      setSuccessBanner(
        `Added ${quantity}x "${partName.trim()}" (${partNumber.trim()}) to inventory and recorded in Audit Trail.`
      );
      resetForm();
      setShowAddModal(false);
    } catch (err: any) {
      setFormError(err.message || 'Failed to save manual inventory item.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      {successBanner && (
        <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{successBanner}</span>
          </div>
          <button
            type="button"
            onClick={() => setSuccessBanner(null)}
            className="text-slate-400 hover:text-white"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Filter & Admin Add Bar */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 flex-wrap">
          <Filter className="w-4 h-4 text-slate-400" />
          {(['ALL', 'SELECTED', 'BOUGHT', 'USED'] as const).map((statusOption) => (
            <button
              key={statusOption}
              type="button"
              onClick={() => setStatusFilter(statusOption)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${statusFilter === statusOption
                  ? 'bg-amber-500 text-slate-950'
                  : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                }`}
            >
              {statusOption}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 flex-wrap w-full sm:w-auto">
          <input
            type="text"
            value={textFilter}
            onChange={(e) => setTextFilter(e.target.value)}
            placeholder="Filter by part, OEM #, vehicle, or store..."
            className="px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:border-amber-500 focus:outline-none w-full sm:w-64"
          />

          {isAdmin && (
            <button
              type="button"
              onClick={() => {
                setVehicleId(vehicles[0]?.id || '');
                setFormError(null);
                setShowAddModal(true);
              }}
              className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs flex items-center gap-1.5 transition shrink-0"
            >
              <Plus className="w-4 h-4" /> Add Existing Stock Item
            </button>
          )}
        </div>
      </div>

      {/* Inventory Rows */}
      {filtered.length === 0 ? (
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-10 text-center space-y-2">
          <Package className="w-9 h-9 text-slate-600 mx-auto" />
          <p className="text-sm font-semibold text-slate-300">No inventory items match this view</p>
          <p className="text-xs text-slate-500">
            Search for parts using AI Part Finder or click "Add Existing Stock Item" to record
            on-hand parts.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((part) => (
            <InventoryRow key={part.id} user={user} item={part} />
          ))}
        </div>
      )}

      {/* Summary of Items Below */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
        <div className="flex items-center justify-between gap-2 mb-3">
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">
            Inventory Summary ({statusFilter === 'ALL' ? 'All Records' : statusFilter})
          </h4>
          <span className="text-[11px] text-slate-500">
            {summary.lineItems} record(s) listed
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="p-3 rounded-xl bg-slate-950 border border-slate-800/90 flex items-center gap-3">
            <Layers className="w-4 h-4 text-amber-400 shrink-0" />
            <div>
              <p className="text-[11px] text-slate-400">Available Units</p>
              <p className="text-base font-extrabold text-white">{summary.availableUnits}</p>
            </div>
          </div>

          <div className="p-3 rounded-xl bg-slate-950 border border-slate-800/90 flex items-center gap-3">
            <ShoppingBag className="w-4 h-4 text-emerald-400 shrink-0" />
            <div>
              <p className="text-[11px] text-slate-400">Bought / Reserved</p>
              <p className="text-base font-extrabold text-emerald-400">
                {summary.boughtUnits} <span className="text-xs text-slate-400 font-normal">/ {summary.selectedUnits}</span>
              </p>
            </div>
          </div>

          <div className="p-3 rounded-xl bg-slate-950 border border-slate-800/90 flex items-center gap-3">
            <Wrench className="w-4 h-4 text-sky-400 shrink-0" />
            <div>
              <p className="text-[11px] text-slate-400">Used / Installed</p>
              <p className="text-base font-extrabold text-sky-400">{summary.usedUnits}</p>
            </div>
          </div>

          <div className="p-3 rounded-xl bg-slate-950 border border-slate-800/90 flex items-center gap-3">
            <Wallet className="w-4 h-4 text-amber-400 shrink-0" />
            <div>
              <p className="text-[11px] text-slate-400">Active Stock Value</p>
              <p className="text-base font-extrabold text-amber-400">
                {currencyPrefix} {summary.activeStockValue.toFixed(2)}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Admin Manual Stock Entry Modal */}
      {isAdmin && showAddModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl max-w-2xl w-full p-6 shadow-2xl space-y-5 my-8">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div>
                <h3 className="text-lg font-bold text-white">
                  Record Existing Inventory Item (Admin)
                </h3>
                <p className="text-xs text-slate-400">
                  Adds on-hand stock directly to Firestore and logs an immutable audit entry.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {formError && (
              <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{formError}</span>
              </div>
            )}

            <form onSubmit={handleManualCreate} className="space-y-4">
              <div className="grid sm:grid-cols-2 gap-3.5">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Target Vehicle *
                  </label>
                  <select
                    required
                    value={vehicleId}
                    onChange={(e) => setVehicleId(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:border-amber-500 focus:outline-none"
                  >
                    {vehicles.length === 0 && (
                      <option value="">No vehicles registered yet</option>
                    )}
                    {vehicles.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.year} {v.make} {v.model} {v.vinOrPlate ? `(${v.vinOrPlate})` : ''}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Part Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={partName}
                    onChange={(e) => setPartName(e.target.value)}
                    placeholder="e.g. Front Ceramic Brake Pads"
                    className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:border-amber-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    OEM / Part Number *
                  </label>
                  <input
                    type="text"
                    required
                    value={partNumber}
                    onChange={(e) => setPartNumber(e.target.value)}
                    placeholder="e.g. 04465-0K240"
                    className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:border-amber-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Brand / Manufacturer
                  </label>
                  <input
                    type="text"
                    value={brand}
                    onChange={(e) => setBrand(e.target.value)}
                    placeholder="e.g. Bosch, Gud, Toyota Genuine"
                    className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:border-amber-500 focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">
                      Category *
                    </label>
                    <input
                      type="text"
                      required
                      value={category}
                      onChange={(e) => setCategory(e.target.value)}
                      placeholder="e.g. Brakes"
                      className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:border-amber-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">
                      Icon Type
                    </label>
                    <select
                      value={visualType}
                      onChange={(e) => setVisualType(e.target.value)}
                      className="w-full px-2.5 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:border-amber-500 focus:outline-none"
                    >
                      <option value="brake">Brake</option>
                      <option value="filter">Filter</option>
                      <option value="ignition">Ignition</option>
                      <option value="battery">Battery</option>
                      <option value="suspension">Suspension</option>
                      <option value="fluid">Fluid</option>
                      <option value="general">General</option>
                    </select>
                  </div>
                </div>
              </div>

              <div className="grid sm:grid-cols-3 gap-3.5 pt-2 border-t border-slate-800/80">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Stock Status *
                  </label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as PartStatus)}
                    className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:border-amber-500 focus:outline-none"
                  >
                    <option value="BOUGHT">BOUGHT (In Stock)</option>
                    <option value="SELECTED">SELECTED (Reserved/Order)</option>
                    <option value="USED">USED (Already Installed)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Quantity *
                  </label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={quantity}
                    onChange={(e) => setQuantity(parseInt(e.target.value, 10) || 1)}
                    className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:border-amber-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Unit Price
                  </label>
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      value={currencyPrefix}
                      onChange={(e) => setCurrencyPrefix(e.target.value)}
                      className="w-12 px-2 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-center text-white focus:border-amber-500 focus:outline-none"
                    />
                    <input
                      type="number"
                      min={0}
                      step="0.01"
                      value={numericPrice}
                      onChange={(e) => setNumericPrice(e.target.value)}
                      placeholder="0.00"
                      className="flex-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:border-amber-500 focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-3.5 pt-2 border-t border-slate-800/80">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Supplier / Where Bought *
                  </label>
                  <input
                    type="text"
                    required
                    value={vendorName}
                    onChange={(e) => setVendorName(e.target.value)}
                    placeholder="e.g. Parts Master / Goldwagen"
                    className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:border-amber-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Supplier Phone
                  </label>
                  <input
                    type="text"
                    value={vendorPhone}
                    onChange={(e) => setVendorPhone(e.target.value)}
                    placeholder="e.g. 0765252026"
                    className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:border-amber-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Supplier Address / Shelf Bin
                  </label>
                  <input
                    type="text"
                    value={vendorAddress}
                    onChange={(e) => setVendorAddress(e.target.value)}
                    placeholder="e.g. 25 Coltrey Rd, Kostern"
                    className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:border-amber-500 focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <div className="col-span-2">
                    <label className="block text-xs font-semibold text-slate-300 mb-1">
                      Website
                    </label>
                    <input
                      type="text"
                      value={vendorWebsite}
                      onChange={(e) => setVendorWebsite(e.target.value)}
                      placeholder="https://..."
                      className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:border-amber-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">
                      Dist. (km)
                    </label>
                    <input
                      type="number"
                      min={0}
                      step="0.1"
                      value={distanceKm}
                      onChange={(e) => setDistanceKm(e.target.value)}
                      className="w-full px-2.5 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:border-amber-500 focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-3.5 pt-2 border-t border-slate-800/80">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Storage & Handling Instructions
                  </label>
                  <input
                    type="text"
                    value={storageGuide}
                    onChange={(e) => setStorageGuide(e.target.value)}
                    placeholder="e.g. Keep sealed in original box in a dry shelf location."
                    className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:border-amber-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Audit Record Notes
                  </label>
                  <input
                    type="text"
                    value={auditNotes}
                    onChange={(e) => setAuditNotes(e.target.value)}
                    placeholder="e.g. Stock count record"
                    className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:border-amber-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-300"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving || vehicles.length === 0}
                  className="px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs flex items-center gap-2 transition disabled:opacity-50"
                >
                  {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                  Save Inventory & Audit Record
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};