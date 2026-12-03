import { useMemo, useState } from 'react';
import {
  Check,
  Download,
  Pencil,
  Search,
  Shield,
  ShieldCheck,
  Trash2,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import {
  BOOTSTRAP_ADMIN_EMAIL,
  removeStaffUser,
  updateStaffProfile,
  updateStaffRole,
} from '../lib/firestoreService';
import type { AuthUser, GiftDistribution, UserRole } from '../types/fest';

interface StaffRolesViewProps {
  staffUsers: AuthUser[];
  distributions: GiftDistribution[];
  currentUser: AuthUser;
}

interface StaffMetrics {
  delivered: number;
  pending: number;
  lastActive: string | null;
}

function formatShortTimestamp(iso: string | null): string {
  if (!iso) return 'No desk activity';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'No desk activity';
  return date.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function escapeCsvField(val: string | number): string {
  const s = String(val);
  if (s.includes(',') || s.includes('"') || s.includes('\n')) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export function StaffRolesView({
  staffUsers,
  distributions,
  currentUser,
}: StaffRolesViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState<'ALL' | UserRole>('ALL');
  const [sortBy, setSortBy] = useState<'name' | 'activity' | 'role'>('name');

  const [editingUid, setEditingUid] = useState<string | null>(null);
  const [editingName, setEditingName] = useState('');
  const [confirmRemoveUid, setConfirmRemoveUid] = useState<string | null>(null);
  const [busyUid, setBusyUid] = useState<string | null>(null);

  const [feedback, setFeedback] = useState<{
    type: 'ok' | 'err';
    msg: string;
  } | null>(null);

  const metricsByUid = useMemo(() => {
    const map = new Map<string, StaffMetrics>();
    for (const d of distributions) {
      const uid = d.distributed_by_uid;
      if (!uid) continue;
      const existing = map.get(uid) ?? {
        delivered: 0,
        pending: 0,
        lastActive: null,
      };
      if (d.status === 'DELIVERED') {
        existing.delivered += 1;
      } else if (d.status === 'PENDING') {
        existing.pending += 1;
      }
      if (!existing.lastActive || d.distributed_at > existing.lastActive) {
        existing.lastActive = d.distributed_at;
      }
      map.set(uid, existing);
    }
    return map;
  }, [distributions]);

  const summary = useMemo(() => {
    const adminCount = staffUsers.filter((u) => u.role === 'ADMIN').length;
    const volunteerCount = staffUsers.filter(
      (u) => u.role === 'VOLUNTEER',
    ).length;
    const totalStaffDelivered = distributions.filter(
      (d) => d.status === 'DELIVERED' && Boolean(d.distributed_by_uid),
    ).length;
    return {
      total: staffUsers.length,
      adminCount,
      volunteerCount,
      totalStaffDelivered,
    };
  }, [staffUsers, distributions]);

  const filteredUsers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = staffUsers.filter((u) => {
      if (roleFilter !== 'ALL' && u.role !== roleFilter) return false;
      if (!q) return true;
      return (
        u.full_name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q)
      );
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'activity') {
        const aCount = metricsByUid.get(a.uid)?.delivered ?? 0;
        const bCount = metricsByUid.get(b.uid)?.delivered ?? 0;
        if (bCount !== aCount) return bCount - aCount;
      } else if (sortBy === 'role') {
        if (a.role !== b.role) return a.role === 'ADMIN' ? -1 : 1;
      }
      return a.full_name.localeCompare(b.full_name);
    });
  }, [staffUsers, searchQuery, roleFilter, sortBy, metricsByUid]);

  const handleRoleChange = async (targetUser: AuthUser, nextRole: UserRole) => {
    setFeedback(null);
    setBusyUid(targetUser.uid);
    try {
      await updateStaffRole(targetUser.uid, nextRole);
      setFeedback({
        type: 'ok',
        msg: `Updated ${targetUser.full_name} to ${nextRole}.`,
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        msg: err instanceof Error ? err.message : 'Failed to update staff role.',
      });
    } finally {
      setBusyUid(null);
    }
  };

  const handleSaveName = async (targetUser: AuthUser) => {
    setFeedback(null);
    setBusyUid(targetUser.uid);
    try {
      await updateStaffProfile(targetUser.uid, editingName);
      setEditingUid(null);
      setEditingName('');
      setFeedback({
        type: 'ok',
        msg: `Updated display name for ${targetUser.email}.`,
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        msg:
          err instanceof Error
            ? err.message
            : 'Failed to update staff display name.',
      });
    } finally {
      setBusyUid(null);
    }
  };

  const handleRemoveUser = async (targetUser: AuthUser) => {
    setFeedback(null);
    setBusyUid(targetUser.uid);
    try {
      await removeStaffUser(targetUser.uid);
      setConfirmRemoveUid(null);
      setFeedback({
        type: 'ok',
        msg: `Removed ${targetUser.full_name} from the Firestore staff directory.`,
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        msg:
          err instanceof Error
            ? err.message
            : 'Failed to remove staff profile.',
      });
    } finally {
      setBusyUid(null);
    }
  };

  const handleExportCsv = () => {
    const headers = [
      'UID',
      'Full Name',
      'Email',
      'Role',
      'Delivered Handovers',
      'Pending Handovers',
      'Last Desk Activity',
    ];
    const rows = filteredUsers.map((u) => {
      const m = metricsByUid.get(u.uid) ?? {
        delivered: 0,
        pending: 0,
        lastActive: null,
      };
      return [
        u.uid,
        u.full_name,
        u.email,
        u.role,
        m.delivered,
        m.pending,
        m.lastActive ?? 'None',
      ]
        .map(escapeCsvField)
        .join(',');
    });
    const csv = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute(
      'download',
      `baust-fest-staff-roles-${new Date().toISOString().slice(0, 10)}.csv`,
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Staff Roles &amp; Access Management
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Manage BAUST CSE Fest staff permissions, track desk handover productivity, and audit Admin vs Volunteer access.
          </p>
        </div>

        <button
          type="button"
          onClick={handleExportCsv}
          disabled={filteredUsers.length === 0}
          className="inline-flex items-center gap-2 border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap shrink-0"
        >
          <Download className="h-3.5 w-3.5" />
          Export Staff CSV
        </button>
      </div>

      {/* KPI Summary Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Total Staff Accounts</span>
            <Users className="h-4 w-4 text-slate-400" />
          </div>
          <p className="mt-2 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {summary.total}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Active profiles in Firestore directory
          </p>
        </div>

        <div className="border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Administrators</span>
            <ShieldCheck className="h-4 w-4 text-teal-700" />
          </div>
          <p className="mt-2 font-mono text-2xl font-semibold text-teal-700 tabular-nums">
            {summary.adminCount}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Full inventory, prize &amp; role control
          </p>
        </div>

        <div className="border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Desk Volunteers</span>
            <UserCheck className="h-4 w-4 text-slate-500" />
          </div>
          <p className="mt-2 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {summary.volunteerCount}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            QR check-in &amp; kit handover desks
          </p>
        </div>

        <div className="border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Staff Handovers Logged</span>
            <Shield className="h-4 w-4 text-emerald-700" />
          </div>
          <p className="mt-2 font-mono text-2xl font-semibold text-emerald-700 tabular-nums">
            {summary.totalStaffDelivered}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Verified deliveries recorded by staff
          </p>
        </div>
      </div>

      {feedback && (
        <div
          className={`flex items-center justify-between gap-3 border px-4 py-3 text-sm ${
            feedback.type === 'ok'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
              : 'border-red-200 bg-red-50 text-red-900'
          }`}
        >
          <span>{feedback.msg}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-xs font-medium opacity-75 hover:opacity-100"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Search, Filter & Sort Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border border-slate-200 bg-white p-4">
        <div className="relative min-w-[220px] flex-1 max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search staff by name or email..."
            className="w-full border border-slate-300 bg-white py-1.5 pl-9 pr-3 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center border border-slate-200 bg-slate-100 p-0.5">
            {(
              [
                ['ALL', `All (${summary.total})`],
                ['ADMIN', `Admins (${summary.adminCount})`],
                ['VOLUNTEER', `Volunteers (${summary.volunteerCount})`],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setRoleFilter(key)}
                className={`px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                  roleFilter === key
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 text-xs text-slate-600">
            <label htmlFor="staff-sort" className="font-medium whitespace-nowrap">
              Sort:
            </label>
            <select
              id="staff-sort"
              value={sortBy}
              onChange={(e) =>
                setSortBy(e.target.value as 'name' | 'activity' | 'role')
              }
              className="border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:border-teal-700 focus:outline-none"
            >
              <option value="name">Name (A–Z)</option>
              <option value="activity">Most Handovers</option>
              <option value="role">Role (Admins First)</option>
            </select>
          </div>
        </div>
      </div>

      {/* Staff Directory Table */}
      <div className="overflow-x-auto border border-slate-200 bg-white">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
              <th className="px-5 py-3">Staff Member</th>
              <th className="px-5 py-3">Email</th>
              <th className="px-5 py-3">Role &amp; Access Scope</th>
              <th className="px-5 py-3">Desk Activity</th>
              <th className="px-5 py-3 text-right">Management Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filteredUsers.length === 0 ? (
              <tr>
                <td
                  colSpan={5}
                  className="px-5 py-8 text-center text-sm text-slate-500"
                >
                  No staff accounts match your current search or role filter.
                </td>
              </tr>
            ) : (
              filteredUsers.map((u) => {
                const isSelf = u.uid === currentUser.uid;
                const isBootstrapRoot =
                  u.email.toLowerCase() === BOOTSTRAP_ADMIN_EMAIL.toLowerCase();
                const isProtected = isSelf || isBootstrapRoot;
                const isEditing = editingUid === u.uid;
                const isConfirmingRemove = confirmRemoveUid === u.uid;
                const isBusy = busyUid === u.uid;
                const metrics = metricsByUid.get(u.uid) ?? {
                  delivered: 0,
                  pending: 0,
                  lastActive: null,
                };

                return (
                  <tr key={u.uid} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3">
                      {isEditing ? (
                        <div className="flex items-center gap-1.5">
                          <input
                            type="text"
                            value={editingName}
                            onChange={(e) => setEditingName(e.target.value)}
                            maxLength={150}
                            className="w-44 border border-teal-700 bg-white px-2.5 py-1 text-xs text-slate-900 focus:outline-none"
                            placeholder="Staff full name"
                          />
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleSaveName(u)}
                            title="Save name"
                            className="inline-flex items-center bg-teal-700 p-1.5 text-white hover:bg-teal-800 disabled:opacity-50"
                          >
                            <Check className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingUid(null);
                              setEditingName('');
                            }}
                            title="Cancel editing"
                            className="inline-flex items-center border border-slate-300 bg-white p-1.5 text-slate-600 hover:bg-slate-100"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ) : (
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-medium text-slate-900">
                            {u.full_name}
                          </span>
                          {isSelf && (
                            <span className="border border-teal-200 bg-teal-50 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-teal-800">
                              YOU
                            </span>
                          )}
                          {isBootstrapRoot && (
                            <span className="border border-slate-300 bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-700">
                              ROOT ADMIN
                            </span>
                          )}
                        </div>
                      )}
                    </td>

                    <td className="px-5 py-3 font-mono text-xs text-slate-600">
                      {u.email}
                    </td>

                    <td className="px-5 py-3">
                      <div className="flex flex-col gap-0.5">
                        <span
                          className={`font-mono text-xs font-semibold ${
                            u.role === 'ADMIN'
                              ? 'text-teal-700'
                              : 'text-slate-700'
                          }`}
                        >
                          {u.role}
                        </span>
                        <span className="text-[11px] text-slate-500">
                          {u.role === 'ADMIN'
                            ? 'Inventory, Kits, Prizes & Staff'
                            : 'QR Desk, Kit Handover & Read-Only'}
                        </span>
                      </div>
                    </td>

                    <td className="px-5 py-3">
                      <div className="flex flex-col gap-0.5">
                        <div className="flex items-center gap-3 font-mono text-xs tabular-nums">
                          <span className="font-semibold text-emerald-700">
                            {metrics.delivered} delivered
                          </span>
                          {metrics.pending > 0 && (
                            <span className="text-amber-700">
                              {metrics.pending} pending
                            </span>
                          )}
                        </div>
                        <span className="text-[11px] text-slate-500">
                          {formatShortTimestamp(metrics.lastActive)}
                        </span>
                      </div>
                    </td>

                    <td className="px-5 py-3 text-right">
                      <div className="inline-flex items-center justify-end gap-2">
                        {!isEditing && (
                          <button
                            type="button"
                            onClick={() => {
                              setEditingUid(u.uid);
                              setEditingName(u.full_name);
                              setConfirmRemoveUid(null);
                            }}
                            title="Edit display name"
                            className="inline-flex items-center gap-1 border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
                          >
                            <Pencil className="h-3 w-3" />
                            Edit
                          </button>
                        )}

                        {isProtected ? (
                          <span className="px-2 text-xs text-slate-400 whitespace-nowrap">
                            {isSelf ? 'Active Session' : 'Protected Root'}
                          </span>
                        ) : (
                          <>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() =>
                                handleRoleChange(
                                  u,
                                  u.role === 'ADMIN' ? 'VOLUNTEER' : 'ADMIN',
                                )
                              }
                              className={`border px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 disabled:opacity-50 ${
                                u.role === 'ADMIN'
                                  ? 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                                  : 'border-teal-700 bg-teal-700 text-white hover:bg-teal-800'
                              }`}
                            >
                              {u.role === 'ADMIN'
                                ? 'Set as Volunteer'
                                : 'Promote to Admin'}
                            </button>

                            {isConfirmingRemove ? (
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => handleRemoveUser(u)}
                                  className="bg-red-700 px-2.5 py-1 text-xs font-medium text-white hover:bg-red-800 disabled:opacity-50 whitespace-nowrap shrink-0"
                                >
                                  Confirm
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmRemoveUid(null)}
                                  className="border border-slate-300 bg-white px-2 py-1 text-xs text-slate-600 hover:bg-slate-100 whitespace-nowrap shrink-0"
                                >
                                  Cancel
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmRemoveUid(u.uid)}
                                title="Remove staff profile from directory"
                                className="border border-slate-200 bg-white p-1.5 text-slate-400 hover:border-red-200 hover:text-red-700"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Role Permissions Reference & Onboarding Guide */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="border border-slate-200 bg-white p-5">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
            <ShieldCheck className="h-4 w-4 text-teal-700" />
            Administrator (ADMIN) Privileges
          </div>
          <ul className="mt-3 space-y-1.5 text-xs text-slate-600">
            <li>• Full stock management, item creation, restocking, and kit item mapping.</li>
            <li>• Register recipients and issue new BAUST QR pass hashes.</li>
            <li>• Record official prize money &amp; crest handovers with payment receipts.</li>
            <li>• Promote/demote volunteers, edit staff display names, and audit desk activity.</li>
          </ul>
        </div>

        <div className="border border-slate-200 bg-white p-5">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
            <UserCheck className="h-4 w-4 text-slate-600" />
            Desk Volunteer (VOLUNTEER) Scope &amp; Onboarding
          </div>
          <ul className="mt-3 space-y-1.5 text-xs text-slate-600">
            <li>• Read-only Operations Dashboard with stock visibility and personal activity charts.</li>
            <li>• Operate Participant QR Desk and Teacher &amp; Judge Kit handovers with duplicate guards.</li>
            <li>• View immutable Distribution Audit Log without editing inventory or prize records.</li>
            <li>• New staff sign up on the Login screen (Email/Password or Google) and auto-register as Volunteers.</li>
          </ul>
        </div>
      </div>
    </div>
  );
}
