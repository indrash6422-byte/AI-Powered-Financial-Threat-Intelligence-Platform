import React, { useState, useEffect } from 'react';
import api from '../services/api';
import { Search, RefreshCw } from 'lucide-react';

export default function AuditLogs() {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  const fetchAuditLogs = async () => {
    try {
      const res = await api.get('/audit-logs?limit=80');
      setLogs(res.data);
    } catch (err) {
      console.error('Failed to load audit logs:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAuditLogs();
  }, []);

  const filteredLogs = logs.filter(log => 
    log.action.toLowerCase().includes(search.toLowerCase()) ||
    (log.user_email && log.user_email.toLowerCase().includes(search.toLowerCase())) ||
    log.resource.toLowerCase().includes(search.toLowerCase()) ||
    log.ip_address.includes(search)
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center space-x-2">
            <h1 className="text-xl font-bold text-slate-900 dark:text-white tracking-tight">Audit & Compliance Trail</h1>
            <span className="px-2 py-0.5 rounded-full bg-blue-100 text-blue-800 border border-blue-200 dark:bg-blue-950 dark:text-blue-400 dark:border-blue-800 text-xs">
              IMMUTABLE NON-REPUDIATION
            </span>
          </div>
          <p className="text-xs text-slate-500 dark:text-gray-400 mt-0.5">
            Cryptographic ledger tracking all operator logins, case decisions, privilege changes, and investigations
          </p>
        </div>

        <div className="flex items-center space-x-3">
          <div className="relative">
            <Search className="h-4 w-4 absolute left-3 top-2.5 text-slate-400 dark:text-gray-500" />
            <input
              type="text"
              placeholder="Search action, officer, resource..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="bg-white dark:bg-gray-900 border border-slate-300 dark:border-gray-800 rounded-lg pl-9 pr-3 py-1.5 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-blue-500 w-56 shadow-sm"
            />
          </div>
          <button
            onClick={fetchAuditLogs}
            className="p-1.5 bg-white dark:bg-gray-900 hover:bg-slate-100 dark:hover:bg-gray-800 text-slate-600 dark:text-gray-300 rounded-lg border border-slate-300 dark:border-gray-800 transition shadow-sm"
            title="Refresh audit ledger"
          >
            <RefreshCw className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Audit Logs Table */}
      <div className="glass-panel rounded-2xl overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs font-mono">
            <thead className="bg-slate-100/90 dark:bg-gray-900/80 border-b border-slate-200 dark:border-gray-800 text-slate-600 dark:text-gray-400 uppercase">
              <tr>
                <th className="py-3 px-4">Record ID</th>
                <th className="py-3 px-4">Timestamp</th>
                <th className="py-3 px-4">Acting Personnel</th>
                <th className="py-3 px-4">Event Action</th>
                <th className="py-3 px-4">Target Resource</th>
                <th className="py-3 px-4">Origin IP</th>
                <th className="py-3 px-4">Audit Telemetry</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-gray-800/60">
              {filteredLogs.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-slate-500 dark:text-gray-500 font-sans">
                    No compliance records match your search criteria.
                  </td>
                </tr>
              ) : (
                filteredLogs.map((l) => (
                  <tr key={l.id} className="hover:bg-slate-50 dark:hover:bg-gray-800/30 transition">
                    <td className="py-3 px-4 text-slate-400 dark:text-gray-500">#{l.id}</td>
                    <td className="py-3 px-4 text-slate-500 dark:text-gray-400 text-[11px]">
                      {new Date(l.timestamp).toLocaleString()}
                    </td>
                    <td className="py-3 px-4 font-semibold text-blue-700 dark:text-blue-300">
                      {l.user_email || 'SYSTEM'}
                    </td>
                    <td className="py-3 px-4 font-bold text-slate-800 dark:text-white">
                      <span className="px-2 py-0.5 bg-slate-100 dark:bg-gray-800 rounded border border-slate-300 dark:border-gray-700 font-sans">
                        {l.action}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-slate-700 dark:text-gray-300 font-sans">{l.resource}</td>
                    <td className="py-3 px-4 text-slate-600 dark:text-gray-400">{l.ip_address}</td>
                    <td className="py-3 px-4 text-slate-500 dark:text-gray-400 text-[11px] max-w-sm truncate" title={l.metadata_json}>
                      {l.metadata_json || '{}'}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
