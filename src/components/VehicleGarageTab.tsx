import React, { useState } from 'react';
import { Car, Plus, Trash2, Loader2 } from 'lucide-react';
import { AppUser, Vehicle } from '../types';
import { addUserVehicle, removeUserVehicle } from '../services/vehicleService';

interface VehicleGarageTabProps {
  user: AppUser;
  vehicles: Vehicle[];
}

/**
 * Allows users to register or remove fleet/personal vehicles with atomic audit logging.
 */
export const VehicleGarageTab: React.FC<VehicleGarageTabProps> = ({ user, vehicles }) => {
  const [make, setMake] = useState('');
  const [model, setModel] = useState('');
  const [year, setYear] = useState(new Date().getFullYear());
  const [engineOrTrim, setEngineOrTrim] = useState('');
  const [vinOrPlate, setVinOrPlate] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!make.trim() || !model.trim()) return;
    setSubmitting(true);
    try {
      await addUserVehicle(user, {
        make: make.trim(),
        model: model.trim(),
        year: Number(year),
        engineOrTrim: engineOrTrim.trim(),
        vinOrPlate: vinOrPlate.trim(),
      });
      setMake('');
      setModel('');
      setEngineOrTrim('');
      setVinOrPlate('');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="grid lg:grid-cols-12 gap-6">
      <form
        onSubmit={handleAdd}
        className="lg:col-span-5 bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4 h-fit"
      >
        <h3 className="text-base font-bold text-white flex items-center gap-2">
          <Plus className="w-4 h-4 text-amber-400" /> Register New Vehicle
        </h3>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs text-slate-400 mb-1">Make *</label>
            <input
              type="text"
              required
              value={make}
              onChange={(e) => setMake(e.target.value)}
              placeholder="e.g. Toyota"
              className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white focus:border-amber-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">Model *</label>
            <input
              type="text"
              required
              value={model}
              onChange={(e) => setModel(e.target.value)}
              placeholder="e.g. Hilux 2.8 GD-6"
              className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white focus:border-amber-500 focus:outline-none"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs text-slate-400 mb-1">Year *</label>
            <input
              type="number"
              required
              min={1950}
              max={2030}
              value={year}
              onChange={(e) => setYear(Number(e.target.value))}
              className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white focus:border-amber-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">Engine / Trim</label>
            <input
              type="text"
              value={engineOrTrim}
              onChange={(e) => setEngineOrTrim(e.target.value)}
              placeholder="e.g. 2.8L Diesel 4x4"
              className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white focus:border-amber-500 focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs text-slate-400 mb-1">Registration Plate / VIN</label>
          <input
            type="text"
            value={vinOrPlate}
            onChange={(e) => setVinOrPlate(e.target.value)}
            placeholder="e.g. KZN 442 GP"
            className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white focus:border-amber-500 focus:outline-none"
          />
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="w-full py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm flex items-center justify-center gap-2 transition disabled:opacity-50"
        >
          {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
          Save Vehicle & Log Audit
        </button>
      </form>

      <div className="lg:col-span-7 space-y-3">
        {vehicles.length === 0 ? (
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-10 text-center space-y-2">
            <Car className="w-9 h-9 text-slate-600 mx-auto" />
            <p className="text-sm font-semibold text-slate-300">No vehicles registered</p>
            <p className="text-xs text-slate-500">
              Add your first vehicle on the left to begin tracking parts.
            </p>
          </div>
        ) : (
          vehicles.map((v) => (
            <div
              key={v.id}
              className="p-4 rounded-2xl bg-slate-900 border border-slate-800 flex items-center justify-between gap-4"
            >
              <div className="flex items-center gap-3.5">
                <div className="w-11 h-11 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-400">
                  <Car className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="font-bold text-white text-sm">
                    {v.year} {v.make} {v.model}
                  </h4>
                  <p className="text-xs text-slate-400">
                    {v.engineOrTrim || 'Standard Trim'}
                    {v.vinOrPlate ? ` • Reg/VIN: ${v.vinOrPlate}` : ''}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => removeUserVehicle(user, v)}
                title="Remove vehicle (recorded in audit log)"
                className="p-2 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 transition"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))
        )}
      </div>
    </div>
  );
};