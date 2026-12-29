import React, { useState, useEffect } from 'react';
import api from '../services/api';
import { Lock, ShieldAlert, Zap, RefreshCw } from 'lucide-react';

export default function SecurityMonitoring() {
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);

  const fetchSecurityEvents = async () => {
    try {
      const res = await api.get('/security/events?limit=50');
      setEvents(res.data);
    } catch (err) {
      console.error('Error fetching security events:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSecurityEvents();
    const interval = setInterval(fetchSecurityEvents, 6000);
    return () => clearInterval(interval);
  }, []);

  const failedLogins = events.filter(e => e.event_type.includes('LOGIN')).length;
  const rateLimitTrips = events.filter(e => e.event_type.includes('RATE_LIMIT') || e.event_type.includes('BURST')).length;
  const criticalThreats = events.filter(e => e.severity === 'HIGH' || e.severity === 'CRITICAL').length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center space-x-2">
            <h1 className="text-xl font-bold text-slate-900 dark:text-white tracking-tight">Security Operations & Threat Defense</h1>
            <span className="px-2 py-0.5 rounded-full bg-purple-100 text-purple-800 border border-purple-200 dark:bg-purple-950 dark:text-purple-400 dark:border-purple-800 text-xs">
              RESTRICTED TO RISK MANAGERS & ADMIN
            </span>
          </div>
          <p className="text-xs text-slate-500 dark:text-gray-400 mt-0.5">Automated intrusion prevention, credential abuse protection, and rate-limiting triggers</p>
        </div>

        <button
          onClick={fetchSecurityEvents}
          className="flex items-center space-x-1.5 px-3 py-1.5 bg-white dark:bg-gray-900 hover:bg-slate-100 dark:hover:bg-gray-800 text-slate-700 dark:text-gray-300 rounded-lg border border-slate-300 dark:border-gray-800 text-xs font-medium transition shadow-sm"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          <span>Refresh Threat Feed</span>
        </button>
      </div>

      {/* Security KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="glass-panel p-4 rounded-xl border-l-4 border-l-red-500">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-gray-400 uppercase">Critical Threat Interventions</span>
            <ShieldAlert className="h-4 w-4 text-red-500 dark:text-red-400" />
          </div>
          <div className="text-2xl font-bold text-red-600 dark:text-red-400 font-mono mt-2">{criticalThreats}</div>
          <p className="text-[11px] text-red-600 dark:text-red-400/80 mt-1">Anomalous transaction bursts & policy violations</p>
        </div>

        <div className="glass-panel p-4 rounded-xl border-l-4 border-l-amber-500">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-gray-400 uppercase">Rate Limit Throttles (429)</span>
            <Zap className="h-4 w-4 text-amber-500 dark:text-amber-400" />
          </div>
          <div className="text-2xl font-bold text-amber-600 dark:text-amber-400 font-mono mt-2">{rateLimitTrips}</div>
          <p className="text-[11px] text-amber-600 dark:text-amber-400/80 mt-1">Sliding-window token bucket enforcement</p>
        </div>

        <div className="glass-panel p-4 rounded-xl border-l-4 border-l-blue-500">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-gray-400 uppercase">Authentication Failure Signals</span>
            <Lock className="h-4 w-4 text-blue-500 dark:text-blue-400" />
          </div>
          <div className="text-2xl font-bold text-blue-600 dark:text-blue-400 font-mono mt-2">{failedLogins}</div>
          <p className="text-[11px] text-blue-600 dark:text-blue-400/80 mt-1">Password rejections & invalid security tokens</p>
        </div>
      </div>

      {/* Events Table */}
      <div className="glass-panel rounded-2xl overflow-hidden shadow-sm">
        <div className="p-4 border-b border-slate-200 dark:border-gray-800 flex items-center justify-between">
          <span className="text-xs font-semibold text-slate-700 dark:text-gray-300 uppercase">Security Incident Activity Ledger</span>
          <span className="text-xs font-medium text-emerald-600 dark:text-emerald-400 flex items-center space-x-1">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 dark:bg-emerald-400 animate-pulse" />
            <span>INTRUSION DEFENSE ACTIVE</span>
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs font-mono">
            <thead className="bg-slate-100/90 dark:bg-gray-900/80 border-b border-slate-200 dark:border-gray-800 text-slate-600 dark:text-gray-400 uppercase">
              <tr>
                <th className="py-3 px-4">Event ID</th>
                <th className="py-3 px-4">Incident Classification</th>
                <th className="py-3 px-4">Severity</th>
                <th className="py-3 px-4">Originating IP</th>
                <th className="py-3 px-4">Target Identity</th>
                <th className="py-3 px-4">Timestamp</th>
                <th className="py-3 px-4">Investigation Summary</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-gray-800/60">
              {events.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-slate-500 dark:text-gray-500 font-sans">
                    No critical security anomalies detected in current monitoring window.
                  </td>
                </tr>
              ) : (
                events.map((e) => (
                  <tr key={e.id} className="hover:bg-slate-50 dark:hover:bg-gray-800/30 transition">
                    <td className="py-3 px-4 text-slate-900 dark:text-white font-medium">#SEC-{e.id}</td>
                    <td className="py-3 px-4 font-bold text-slate-800 dark:text-gray-200">{e.event_type}</td>
                    <td className="py-3 px-4 font-sans">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                        e.severity === 'HIGH' || e.severity === 'CRITICAL'
                          ? 'bg-red-100 text-red-800 border border-red-200 dark:bg-red-950 dark:text-red-400 dark:border-red-800'
                          : e.severity === 'MEDIUM'
                          ? 'bg-amber-100 text-amber-800 border border-amber-200 dark:bg-yellow-950 dark:text-yellow-400 dark:border-yellow-800'
                          : 'bg-blue-100 text-blue-800 border border-blue-200 dark:bg-blue-950 dark:text-blue-400 dark:border-blue-800'
                      }`}>
                        {e.severity}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-slate-600 dark:text-gray-400">{e.ip_address}</td>
                    <td className="py-3 px-4 text-slate-700 dark:text-gray-300">{e.user_email || 'anonymous'}</td>
                    <td className="py-3 px-4 text-slate-500 dark:text-gray-400 text-[11px]">
                      {new Date(e.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                    </td>
                    <td className="py-3 px-4 text-slate-600 dark:text-gray-300 max-w-xs truncate font-sans" title={e.details}>
                      {e.details || 'N/A'}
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
