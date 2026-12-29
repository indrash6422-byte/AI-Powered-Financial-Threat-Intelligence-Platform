import React, { useState, useEffect } from 'react';
import api from '../services/api';
import { CheckCircle2, AlertCircle } from 'lucide-react';

export default function Admin() {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState(null);

  const fetchUsers = async () => {
    try {
      const res = await api.get('/admin/users');
      setUsers(res.data);
    } catch (err) {
      console.error('Error fetching users:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, []);

  const handleRoleChange = async (userId, newRole) => {
    try {
      const res = await api.patch(`/admin/users/${userId}/role`, { role: newRole });
      setUsers(users.map(u => u.id === userId ? res.data : u));
      setFeedback({ type: 'success', message: `Updated officer #${userId} role to ${newRole}` });
      setTimeout(() => setFeedback(null), 4000);
    } catch (err) {
      setFeedback({ type: 'error', message: err.response?.data?.detail || 'Failed to update role.' });
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <div className="flex items-center space-x-2">
          <h1 className="text-xl font-bold text-slate-900 dark:text-white tracking-tight">Staff Access Governance & Administration</h1>
          <span className="px-2 py-0.5 rounded-full bg-purple-100 text-purple-800 border border-purple-200 dark:bg-purple-950 dark:text-purple-400 dark:border-purple-800 text-xs">
            ADMINISTRATOR PRIVILEGES
          </span>
        </div>
        <p className="text-xs text-slate-500 dark:text-gray-400 mt-0.5">
          Enforce Role-Based Access Control (RBAC) and security credential policies across bank personnel
        </p>
      </div>

      {feedback && (
        <div className={`p-3 rounded-xl text-xs flex items-center space-x-2 ${
          feedback.type === 'success' ? 'bg-emerald-50 text-emerald-800 border border-emerald-200 dark:bg-emerald-950 dark:text-emerald-300 dark:border-emerald-800' : 'bg-red-50 text-red-800 border border-red-200 dark:bg-red-950 dark:text-red-300 dark:border-red-800'
        }`}>
          {feedback.type === 'success' ? <CheckCircle2 className="h-4 w-4" /> : <AlertCircle className="h-4 w-4" />}
          <span>{feedback.message}</span>
        </div>
      )}

      {/* Users Table */}
      <div className="glass-panel rounded-2xl overflow-hidden shadow-sm">
        <div className="p-4 border-b border-slate-200 dark:border-gray-800 flex items-center justify-between">
          <span className="text-xs text-slate-600 dark:text-gray-400 font-semibold uppercase">Authorized Bank Personnel ({users.length})</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs font-mono">
            <thead className="bg-slate-100/90 dark:bg-gray-900/80 border-b border-slate-200 dark:border-gray-800 text-slate-600 dark:text-gray-400 uppercase font-sans">
              <tr>
                <th className="py-3 px-4">UID</th>
                <th className="py-3 px-4">Staff Member</th>
                <th className="py-3 px-4">Official Email</th>
                <th className="py-3 px-4">2FA Status</th>
                <th className="py-3 px-4">Assigned Department Role</th>
                <th className="py-3 px-4 text-right">Reassign Permission Level</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-gray-800/60">
              {users.map((u) => (
                <tr key={u.id} className="hover:bg-slate-50 dark:hover:bg-gray-800/30 transition">
                  <td className="py-3 px-4 text-slate-400 dark:text-gray-400">#{u.id}</td>
                  <td className="py-3 px-4 font-bold text-slate-900 dark:text-white font-sans">{u.name}</td>
                  <td className="py-3 px-4 text-slate-600 dark:text-gray-300">{u.email}</td>
                  <td className="py-3 px-4 font-sans">
                    <span className="px-2 py-0.5 rounded text-[10px] bg-emerald-100 text-emerald-800 border border-emerald-200 dark:bg-emerald-950 dark:text-emerald-400 dark:border-emerald-800 font-medium">
                      {u.mfa_enabled ? '2FA ACTIVE' : 'DISABLED'}
                    </span>
                  </td>
                  <td className="py-3 px-4 font-sans">
                    <span className="px-2 py-0.5 rounded text-[10px] font-medium bg-blue-100 text-blue-800 border border-blue-200 dark:bg-blue-950 dark:text-blue-300 dark:border-blue-800">
                      {u.role}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-right font-sans">
                    <select
                      value={u.role}
                      onChange={(e) => handleRoleChange(u.id, e.target.value)}
                      className="bg-white dark:bg-gray-900 border border-slate-300 dark:border-gray-700 rounded-lg px-2.5 py-1 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-blue-500 shadow-sm"
                    >
                      <option value="FRAUD_ANALYST">Fraud Risk Officer</option>
                      <option value="MANAGER">Risk Operations Manager</option>
                      <option value="ADMIN">System Administrator</option>
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
