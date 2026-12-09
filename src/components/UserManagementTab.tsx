import React, { useState } from 'react';
import { UserCheck, UserX, Trash2, Shield } from 'lucide-react';
import { AppUser, UserStatus } from '../types';
import { updateUserAccountStatus } from '../services/userService';

interface UserManagementTabProps {
  adminUser: AppUser;
  users: AppUser[];
}

/**
 * Admin governance view with sub-tabs for Pending, Active, and Suspended/Deleted users.
 */
export const UserManagementTab: React.FC<UserManagementTabProps> = ({ adminUser, users }) => {
  const [subTab, setSubTab] = useState<'PENDING' | 'ACTIVE' | 'DELETED'>('PENDING');
  const [busyUid, setBusyUid] = useState<string | null>(null);

  const filteredUsers = users.filter((u) => {
    if (subTab === 'DELETED') return u.status === 'DELETED' || u.status === 'SUSPENDED';
    return u.status === subTab;
  });

  const handleStatusChange = async (targetUser: AppUser, newStatus: UserStatus) => {
    setBusyUid(targetUser.uid);
    try {
      await updateUserAccountStatus({ adminUser, targetUser, newStatus });
    } finally {
      setBusyUid(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2 bg-slate-900 border border-slate-800 p-2 rounded-2xl w-fit">
        {(['PENDING', 'ACTIVE', 'DELETED'] as const).map((tab) => {
          const count = users.filter((u) =>
            tab === 'DELETED' ? u.status === 'DELETED' || u.status === 'SUSPENDED' : u.status === tab
          ).length;

          return (
            <button
              key={tab}
              onClick={() => setSubTab(tab)}
              className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition ${
                subTab === tab
                  ? 'bg-amber-500 text-slate-950'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              {tab === 'DELETED' ? 'SUSPENDED / DELETED' : tab}
              <span className="px-1.5 py-0.5 rounded-full bg-slate-950/30 text-[11px]">
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {filteredUsers.length === 0 ? (
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-10 text-center text-sm text-slate-400">
          No users in {subTab.toLowerCase()} state.
        </div>
      ) : (
        <div className="space-y-2.5">
          {filteredUsers.map((u) => (
            <div
              key={u.uid}
              className="p-4 rounded-xl bg-slate-900 border border-slate-800 flex flex-wrap items-center justify-between gap-4"
            >
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-bold text-sm text-white">{u.displayName}</span>
                  <span className="text-xs px-2 py-0.5 rounded bg-slate-800 text-amber-400 font-semibold flex items-center gap-1">
                    <Shield className="w-3 h-3" /> {u.role}
                  </span>
                </div>
                <p className="text-xs text-slate-400 mt-0.5">{u.email}</p>
              </div>

              {u.uid !== adminUser.uid && (
                <div className="flex items-center gap-2">
                  {u.status !== 'ACTIVE' && (
                    <button
                      disabled={busyUid === u.uid}
                      onClick={() => handleStatusChange(u, 'ACTIVE')}
                      className="px-3.5 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs flex items-center gap-1.5"
                    >
                      <UserCheck className="w-3.5 h-3.5" /> Approve / Activate
                    </button>
                  )}

                  {u.status === 'ACTIVE' && (
                    <button
                      disabled={busyUid === u.uid}
                      onClick={() => handleStatusChange(u, 'SUSPENDED')}
                      className="px-3.5 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/30 font-semibold text-xs flex items-center gap-1.5"
                    >
                      <UserX className="w-3.5 h-3.5" /> Suspend
                    </button>
                  )}

                  {u.status !== 'DELETED' && (
                    <button
                      disabled={busyUid === u.uid}
                      onClick={() => handleStatusChange(u, 'DELETED')}
                      className="px-3.5 py-1.5 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 border border-rose-500/30 font-semibold text-xs flex items-center gap-1.5"
                    >
                      <Trash2 className="w-3.5 h-3.5" /> Delete
                    </button>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
