import React, { useEffect, useState } from 'react';
import {
  collection,
  onSnapshot,
  orderBy,
  query,
  where,
} from 'firebase/firestore';
import { signOut } from 'firebase/auth';
import {
  Search,
  Package,
  Car,
  ShieldCheck,
  Users,
  LogOut,
  Clock,
  ShieldAlert,
} from 'lucide-react';
import { auth, db } from '../firebase/config';
import { AppUser, AuditLog, InventoryPart, Vehicle } from '../types';
import { PartFinderTab } from './PartFinderTab';
import { InventoryListTab } from './InventoryListTab';
import { VehicleGarageTab } from './VehicleGarageTab';
import { AuditTrailTab } from './AuditTrailTab';
import { UserManagementTab } from './UserManagementTab';

interface DashboardProps {
  user: AppUser;
}

type ActiveTab = 'finder' | 'inventory' | 'vehicles' | 'audit' | 'users';

/**
 * Main Real-Time Admin & Operator Workspace.
 * Subscribes to live Firestore collections via `onSnapshot`.
 */
export const Dashboard: React.FC<DashboardProps> = ({ user }) => {
  const [activeTab, setActiveTab] = useState<ActiveTab>('finder');
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [inventory, setInventory] = useState<InventoryPart[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [allUsers, setAllUsers] = useState<AppUser[]>([]);

  useEffect(() => {
    if (user.status !== 'ACTIVE') return;

    const isAdmin = user.role === 'ADMIN';

    // 1. Real-time Vehicles Listener
    const vehiclesQuery = isAdmin
      ? query(collection(db, 'vehicles'), orderBy('createdAt', 'desc'))
      : query(
        collection(db, 'vehicles'),
        where('userId', '==', user.uid),
        orderBy('createdAt', 'desc')
      );
    const unsubVehicles = onSnapshot(vehiclesQuery, (snap) => {
      setVehicles(snap.docs.map((d) => ({ id: d.id, ...d.data() } as Vehicle)));
    });

    // 2. Real-time Inventory Listener
    const invQuery = isAdmin
      ? query(collection(db, 'inventory'), orderBy('updatedAt', 'desc'))
      : query(
        collection(db, 'inventory'),
        where('userId', '==', user.uid),
        orderBy('updatedAt', 'desc')
      );
    const unsubInv = onSnapshot(invQuery, (snap) => {
      setInventory(snap.docs.map((d) => ({ id: d.id, ...d.data() } as InventoryPart)));
    });

    // 3. Real-time Immutable Audit Trail Listener
    const auditQuery = isAdmin
      ? query(collection(db, 'audit_logs'), orderBy('timestamp', 'desc'))
      : query(
        collection(db, 'audit_logs'),
        where('userId', '==', user.uid),
        orderBy('timestamp', 'desc')
      );
    const unsubAudit = onSnapshot(auditQuery, (snap) => {
      setAuditLogs(snap.docs.map((d) => ({ id: d.id, ...d.data() } as AuditLog)));
    });

    // 4. Admin-only Users Governance Listener
    let unsubUsers = () => { };
    if (isAdmin) {
      unsubUsers = onSnapshot(collection(db, 'users'), (snap) => {
        setAllUsers(snap.docs.map((d) => d.data() as AppUser));
      });
    }

    return () => {
      unsubVehicles();
      unsubInv();
      unsubAudit();
      unsubUsers();
    };
  }, [user]);

  // stats cards
  const usableStockUnits = inventory
    .filter((i) => i.status === 'BOUGHT' || i.status === 'SELECTED')
    .reduce((sum, i) => sum + (i.quantity || 0), 0);

  const usedTrailUnits = inventory
    .filter((i) => i.status === 'USED')
    .reduce((sum, i) => sum + (i.quantity || 0), 0);

  const damagedUnusableUnits = inventory
    .filter((i) => i.status === 'DAMAGED')
    .reduce((sum, i) => sum + (i.quantity || 0), 0);

  const pendingReturnUnits = inventory
    .filter((i) => i.status === 'PENDING_RETURN')
    .reduce((sum, i) => sum + (i.quantity || 0), 0);

  // Gate non-active accounts until Admin approves them
  if (user.status !== 'ACTIVE') {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-slate-900 border border-slate-800 rounded-2xl p-8 text-center space-y-4">
          {user.status === 'PENDING' ? (
            <Clock className="w-12 h-12 text-amber-400 mx-auto" />
          ) : (
            <ShieldAlert className="w-12 h-12 text-rose-400 mx-auto" />
          )}
          <h2 className="text-xl font-bold text-white">
            Account Status: {user.status}
          </h2>
          <p className="text-sm text-slate-400">
            {user.status === 'PENDING'
              ? 'Your registration has been recorded in Firestore. An Administrator must approve your account before you can access inventory or AI supplier search.'
              : 'Your workspace access has been suspended or revoked by an Administrator.'}
          </p>
          <button
            onClick={() => signOut(auth)}
            className="px-5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-sm font-semibold text-white inline-flex items-center gap-2"
          >
            <LogOut className="w-4 h-4" /> Sign Out
          </button>
        </div>
      </div>
    );
  }

  const pendingUserCount = allUsers.filter((u) => u.status === 'PENDING').length;

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      {/* Top Workspace Header */}
      <header className="bg-slate-900/80 border-b border-slate-800 sticky top-0 z-30 backdrop-blur">
        <div className="max-w-7xl mx-auto px-6 py-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-amber-500 flex items-center justify-center font-black text-slate-950">
              AV
            </div>
            <div>
              <h1 className="text-base font-extrabold text-white">AutoVault AI</h1>
              <p className="text-xs text-slate-400">
                {(user as any).name || user.displayName || user.email?.split('@')[0] || 'Operator'} •{' '}
                <span className="text-amber-400 font-semibold">{user.role}</span>
              </p>
            </div>
          </div>

          <button
            onClick={() => signOut(auth)}
            className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 flex items-center gap-2 transition"
          >
            <LogOut className="w-3.5 h-3.5" /> Sign Out
          </button>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-6 py-6 space-y-6">
        {/* Unified Compact KPI Strip (Mobile-First) */}
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
          <div className="px-3 py-2 rounded-xl bg-slate-900/90 border border-slate-800 flex items-center justify-between gap-2">
            <span className="text-[11px] text-slate-400 truncate">Vehicles</span>
            <span className="text-base font-extrabold text-white">{vehicles.length}</span>
          </div>

          <div className="px-3 py-2 rounded-xl bg-slate-900/90 border border-slate-800 flex items-center justify-between gap-2">
            <span className="text-[11px] text-slate-400 truncate">Usable Stock</span>
            <span className="text-base font-extrabold text-emerald-400">{usableStockUnits}</span>
          </div>

          <div className="px-3 py-2 rounded-xl bg-slate-900/90 border border-slate-800 flex items-center justify-between gap-2">
            <span className="text-[11px] text-slate-400 truncate">Used / Trail</span>
            <span className="text-base font-extrabold text-violet-400">{usedTrailUnits}</span>
          </div>

          <div className="px-3 py-2 rounded-xl bg-slate-900/90 border border-rose-500/30 flex items-center justify-between gap-2">
            <span className="text-[11px] text-rose-300 truncate">Unusable</span>
            <span className="text-base font-extrabold text-rose-500">{damagedUnusableUnits}</span>
          </div>

          <div className="px-3 py-2 rounded-xl bg-slate-900/90 border border-amber-500/30 flex items-center justify-between gap-2">
            <span className="text-[11px] text-amber-300 truncate">Returns</span>
            <span className="text-base font-extrabold text-amber-400">{pendingReturnUnits}</span>
          </div>

          <div className="px-3 py-2 rounded-xl bg-slate-900/90 border border-slate-800 flex items-center justify-between gap-2">
            <span className="text-[11px] text-slate-400 truncate">Audit Logs</span>
            <span className="text-base font-extrabold text-sky-400">{auditLogs.length}</span>
          </div>

          {user.role === 'ADMIN' && (
            <div className="px-3 py-2 rounded-xl bg-slate-900/90 border border-slate-800 flex items-center justify-between gap-2 col-span-2 sm:col-span-1">
              <span className="text-[11px] text-slate-400 truncate">Pending Users</span>
              <span className="text-base font-extrabold text-amber-300">{pendingUserCount}</span>
            </div>
          )}
        </div>

        {/* Navigation Tabs */}
        <div className="flex flex-wrap gap-2 border-b border-slate-800 pb-3">
          <button
            onClick={() => setActiveTab('finder')}
            className={`px-4 py-2.5 rounded-xl text-xs font-bold flex items-center gap-2 transition ${activeTab === 'finder'
              ? 'bg-amber-500 text-slate-950'
              : 'bg-slate-900 text-slate-300 hover:bg-slate-800'
              }`}
          >
            <Search className="w-4 h-4" /> AI Part & Supplier Finder
          </button>

          <button
            onClick={() => setActiveTab('inventory')}
            className={`px-4 py-2.5 rounded-xl text-xs font-bold flex items-center gap-2 transition ${activeTab === 'inventory'
              ? 'bg-amber-500 text-slate-950'
              : 'bg-slate-900 text-slate-300 hover:bg-slate-800'
              }`}
          >
            <Package className="w-4 h-4" /> Inventory ({inventory.length})
          </button>

          <button
            onClick={() => setActiveTab('vehicles')}
            className={`px-4 py-2.5 rounded-xl text-xs font-bold flex items-center gap-2 transition ${activeTab === 'vehicles'
              ? 'bg-amber-500 text-slate-950'
              : 'bg-slate-900 text-slate-300 hover:bg-slate-800'
              }`}
          >
            <Car className="w-4 h-4" /> Vehicles ({vehicles.length})
          </button>

          <button
            onClick={() => setActiveTab('audit')}
            className={`px-4 py-2.5 rounded-xl text-xs font-bold flex items-center gap-2 transition ${activeTab === 'audit'
              ? 'bg-amber-500 text-slate-950'
              : 'bg-slate-900 text-slate-300 hover:bg-slate-800'
              }`}
          >
            <ShieldCheck className="w-4 h-4" /> Audit Trail ({auditLogs.length})
          </button>

          {user.role === 'ADMIN' && (
            <button
              onClick={() => setActiveTab('users')}
              className={`px-4 py-2.5 rounded-xl text-xs font-bold flex items-center gap-2 transition ${activeTab === 'users'
                ? 'bg-amber-500 text-slate-950'
                : 'bg-slate-900 text-slate-300 hover:bg-slate-800'
                }`}
            >
              <Users className="w-4 h-4" /> Users ({allUsers.length})
              {pendingUserCount > 0 && (
                <span className="px-1.5 py-0.5 rounded-full bg-rose-500 text-white text-[10px]">
                  {pendingUserCount}
                </span>
              )}
            </button>
          )}
        </div>

        {/* Active Tab Content */}
        {activeTab === 'finder' && (
          <PartFinderTab
            user={user}
            vehicles={vehicles}
            inventory={inventory}
            onSwitchToVehicles={() => setActiveTab('vehicles')}
          />
        )}
        {activeTab === 'inventory' && <InventoryListTab user={user} inventory={inventory} vehicles={vehicles} />}
        {activeTab === 'vehicles' && <VehicleGarageTab user={user} vehicles={vehicles} />}
        {activeTab === 'audit' && <AuditTrailTab logs={auditLogs} />}
        {activeTab === 'users' && user.role === 'ADMIN' && (
          <UserManagementTab adminUser={user} users={allUsers} />
        )}
      </main>
    </div>
  );
};
