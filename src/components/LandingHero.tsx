import React from 'react';
import {
  ShieldCheck,
  Search,
  MapPin,
  Lock,
  ArrowRight,
  Layers,
  CheckCircle2,
  Database,
} from 'lucide-react';

interface LandingHeroProps {
  onOpenAuth: () => void;
}

/**
 * Modern industrial landing hero with company branding, SVG telemetry graphic, and Sign-In CTA.
 */
export const LandingHero: React.FC<LandingHeroProps> = ({ onOpenAuth }) => {
  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col justify-between relative overflow-hidden">
      {/* Ambient Background Glow */}
      <div className="absolute -top-40 -left-40 w-96 h-96 bg-amber-500/15 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute top-1/3 -right-40 w-[30rem] h-[30rem] bg-sky-500/10 rounded-full blur-3xl pointer-events-none" />

      {/* Top Navigation Bar */}
      <header className="relative z-10 max-w-7xl w-full mx-auto px-6 py-6 flex items-center justify-between border-b border-slate-800/70">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-amber-400 to-amber-600 flex items-center justify-center shadow-lg shadow-amber-500/20">
            <svg viewBox="0 0 32 32" className="w-7 h-7 text-slate-950" fill="none">
              <path
                d="M16 3L27 9.5V22.5L16 29L5 22.5V9.5L16 3Z"
                stroke="currentColor"
                strokeWidth="2.5"
              />
              <circle cx="16" cy="16" r="5" fill="currentColor" />
            </svg>
          </div>
          <div>
            <span className="text-xl font-extrabold tracking-tight text-white">
              AutoVault <span className="text-amber-400">AI</span>
            </span>
            <p className="text-xs text-slate-400">Fleet Parts & Audit Telemetry</p>
          </div>
        </div>

        {/* <button
          onClick={onOpenAuth}
          className="px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-sm flex items-center gap-2 transition shadow-lg shadow-amber-500/20"
        >
          Sign In / Register
          <ArrowRight className="w-4 h-4" />
        </button> */}
      </header>

      {/* Main Hero Grid */}
      <main className="relative z-10 max-w-7xl w-full mx-auto px-6 py-16 grid lg:grid-cols-12 gap-12 items-center">
        <div className="lg:col-span-7 space-y-6">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs font-medium">
            <ShieldCheck className="w-4 h-4" />
            Real-Time Firestore Inventory + Append-Only Audit Ledger
          </div>

          <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight leading-tight text-white">
            Precision Auto Parts Sourcing with{' '}
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-amber-300 via-amber-400 to-orange-500">
              Immutable Traceability
            </span>
          </h1>

          <p className="text-slate-300 text-lg max-w-2xl leading-relaxed">
            Check live stock before purchasing, search nearby auto parts suppliers ranked by
            previous purchase trust and GPS distance, and lock every vehicle and part transition
            into a tamper-proof audit trail.
          </p>

          <div className="flex flex-wrap gap-4 pt-2">
            <button
              onClick={onOpenAuth}
              className="px-7 py-3.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-base flex items-center gap-2.5 transition shadow-xl shadow-amber-500/25"
            >
              Launch Workspace
              <ArrowRight className="w-5 h-5" />
            </button>
          </div>

          <div className="grid sm:grid-cols-3 gap-4 pt-6 border-t border-slate-800/80">
            <div className="flex items-start gap-3">
              <Search className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
              <div>
                <h3 className="text-sm font-semibold text-white">Live Supplier Grounding</h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  AI fetches real contact info, pricing & distance.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Database className="w-5 h-5 text-sky-400 shrink-0 mt-0.5" />
              <div>
                <h3 className="text-sm font-semibold text-white">Atomic Firestore Sync</h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Every state change writes an immutable audit log.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Lock className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
              <div>
                <h3 className="text-sm font-semibold text-white">Admin Role Control</h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Approve or suspend technicians in real time.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Hero Telemetry Graphic Card */}
        <div className="lg:col-span-5">
          <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-6 shadow-2xl space-y-5 backdrop-blur">
            <div className="flex items-center justify-between border-b border-slate-800 pb-4">
              <div className="flex items-center gap-2.5">
                <Layers className="w-5 h-5 text-amber-400" />
                <span className="font-semibold text-sm text-white">Live Procurement Pipeline</span>
              </div>
              <span className="px-2.5 py-1 rounded-full text-xs bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 font-medium">
                SHA-Audit Active
              </span>
            </div>

            <div className="space-y-3">
              <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between">
                <div>
                  <p className="text-xs text-amber-400 font-semibold">1. STOCK VERIFICATION</p>
                  <p className="text-sm font-medium text-white mt-0.5">
                    Front Ceramic Brake Pads — GDB3461
                  </p>
                </div>
                <span className="px-2.5 py-1 rounded-lg text-xs bg-rose-500/15 text-rose-300 border border-rose-500/30">
                  Needs Stock
                </span>
              </div>

              <div className="p-3.5 rounded-xl bg-slate-950 border border-amber-500/40 space-y-2">
                <div className="flex items-center justify-between">
                  <p className="text-xs text-sky-400 font-semibold flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5" /> 2. NEAREST TRUSTED SUPPLIER
                  </p>
                  <span className="text-xs font-bold text-emerald-400">2.4 km away</span>
                </div>
                <p className="text-sm font-semibold text-white">
                  Goldwagen Gqeberha Central • R 895.00
                </p>
                <p className="text-xs text-slate-400">
                  ★ Previously Purchased Supplier • Tel: +27 41 585 1200
                </p>
              </div>

              <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between">
                <div>
                  <p className="text-xs text-emerald-400 font-semibold">3. AUDIT TRAIL COMMITTED</p>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Batch write: inventory + append-only audit_logs
                  </p>
                </div>
                <CheckCircle2 className="w-5 h-5 text-emerald-400" />
              </div>
            </div>
          </div>
        </div>
      </main>

      <footer className="relative z-10 border-t border-slate-800/70 py-5 text-center text-xs text-slate-500 space-y-1">
        <p>
          &copy; {new Date().getFullYear()} Nextgen Skills Development. All rights reserved.
        </p>
        <p className="text-slate-600">
          AutoVault AI • Built for Real-Time Workshop Management
        </p>
      </footer>
    </div>
  );
};
