import React, { useState, useEffect, useRef } from 'react';
import api from '../services/api';
import { 
  Activity, 
  RefreshCw, 
  Search, 
  Play, 
  Pause, 
  Flame, 
  Zap, 
  ShieldAlert, 
  CheckCircle,
  Sliders
} from 'lucide-react';

export default function LiveTransactions({ setActiveTab, setSelectedTxId }) {
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');

  // Dynamic Streaming States
  const [isStreaming, setIsStreaming] = useState(true);
  const [newTxIds, setNewTxIds] = useState(new Set());
  const [isInjecting, setIsInjecting] = useState(false);

  // Session Telemetry
  const [sessionStats, setSessionStats] = useState({
    streamedCount: 0,
    threatsCaught: 0,
    latencyMs: 14,
    totalVolume: 0,
  });

  const streamTimerRef = useRef(null);

  // Helper to mark transaction as "NEW" with pulsing highlight
  const tagNewTx = (id) => {
    setNewTxIds((prev) => new Set(prev).add(id));
    setTimeout(() => {
      setNewTxIds((prev) => {
        const next = new Set(prev);
        next.delete(id);
        return next;
      });
    }, 3500);
  };

  // Initial fetch
  const fetchInitial = async () => {
    try {
      const res = await api.get('/transactions?limit=60');
      setTransactions(res.data);
      const initialThreats = res.data.filter(t => t.risk_level === 'HIGH' || t.risk_level === 'MEDIUM').length;
      setSessionStats(prev => ({
        ...prev,
        threatsCaught: initialThreats,
        totalVolume: res.data.reduce((acc, curr) => acc + (curr.amount || 0), 0)
      }));
    } catch (err) {
      console.error('Failed to load initial transactions:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchInitial();
  }, []);

  // Simulator API dispatcher
  const dispatchSimulatedTx = async (forceFraud = null) => {
    const t0 = performance.now();
    try {
      const payload = forceFraud !== null ? { force_fraud: forceFraud } : {};
      const res = await api.post('/transactions/simulate', payload);
      const latency = Math.round(performance.now() - t0);
      const newTx = res.data;

      tagNewTx(newTx.id);

      setTransactions((prev) => {
        // Prepend and cap at 100 rows
        const updated = [newTx, ...prev.filter(t => t.id !== newTx.id)];
        return updated.slice(0, 100);
      });

      setSessionStats((prev) => ({
        ...prev,
        streamedCount: prev.streamedCount + 1,
        threatsCaught: (newTx.risk_level === 'HIGH' || newTx.risk_level === 'MEDIUM') 
          ? prev.threatsCaught + 1 
          : prev.threatsCaught,
        latencyMs: latency,
        totalVolume: prev.totalVolume + (newTx.amount || 0)
      }));

      return newTx;
    } catch (err) {
      console.error('Dynamic simulation tick failed:', err);
      return null;
    }
  };

  // Batch injection (velocity spike)
  const dispatchBatchTx = async () => {
    setIsInjecting(true);
    const t0 = performance.now();
    try {
      const res = await api.post('/transactions/simulate-batch?count=4');
      const latency = Math.round(performance.now() - t0);
      const batch = res.data;

      batch.forEach(tx => tagNewTx(tx.id));

      setTransactions((prev) => {
        const batchIds = new Set(batch.map(t => t.id));
        const filtered = prev.filter(t => !batchIds.has(t.id));
        return [...batch, ...filtered].slice(0, 100);
      });

      const newThreats = batch.filter(t => t.risk_level === 'HIGH' || t.risk_level === 'MEDIUM').length;
      const batchVol = batch.reduce((acc, curr) => acc + (curr.amount || 0), 0);

      setSessionStats((prev) => ({
        ...prev,
        streamedCount: prev.streamedCount + batch.length,
        threatsCaught: prev.threatsCaught + newThreats,
        latencyMs: Math.round(latency / batch.length),
        totalVolume: prev.totalVolume + batchVol
      }));
    } catch (err) {
      console.error('Batch simulation failed:', err);
    } finally {
      setIsInjecting(false);
    }
  };

  // Live Auto-Streaming Interval Loop (Steady cadence)
  useEffect(() => {
    if (!isStreaming) {
      if (streamTimerRef.current) clearInterval(streamTimerRef.current);
      return;
    }

    streamTimerRef.current = setInterval(() => {
      dispatchSimulatedTx(null); // Organic stream (85% safe, 15% flagged)
    }, 2500);

    return () => {
      if (streamTimerRef.current) clearInterval(streamTimerRef.current);
    };
  }, [isStreaming]);

  // Filtering
  const filtered = transactions.filter((tx) => {
    const matchesSearch = 
      tx.id?.toString().includes(searchTerm) ||
      tx.location?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      tx.device_id?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      tx.masked_account_number?.includes(searchTerm);
    const matchesStatus = statusFilter === 'ALL' || tx.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  return (
    <div className="space-y-6">
      {/* 1. Header & Live Status */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex items-center space-x-3">
            <h1 className="text-xl font-bold text-slate-900 dark:text-white tracking-tight">
              Live Transaction Ingestion
            </h1>
            {isStreaming ? (
              <span className="flex items-center space-x-1.5 px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300 dark:bg-emerald-950/80 dark:text-emerald-400 dark:border-emerald-800 text-xs font-semibold shadow-sm">
                <span className="relative flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
                </span>
                <span>STREAMING LIVE</span>
              </span>
            ) : (
              <span className="flex items-center space-x-1.5 px-2.5 py-1 rounded-full bg-amber-100 text-amber-800 border border-amber-300 dark:bg-amber-950/80 dark:text-amber-400 dark:border-amber-800 text-xs font-semibold shadow-sm">
                <span className="h-2 w-2 rounded-full bg-amber-500" />
                <span>STREAM PAUSED</span>
              </span>
            )}
          </div>
          <p className="text-xs text-slate-500 dark:text-gray-400 mt-1">
            Watching incoming UPI, Card, and Net Banking transfers live with instant automated fraud checks
          </p>
        </div>

        {/* Action Controls */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Stream Pause / Play Toggle */}
          <button
            onClick={() => setIsStreaming(!isStreaming)}
            className={`inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition shadow-sm border ${
              isStreaming
                ? 'bg-amber-50 hover:bg-amber-100 text-amber-800 border-amber-300 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800'
                : 'bg-emerald-600 hover:bg-emerald-700 text-white border-emerald-500'
            }`}
          >
            {isStreaming ? (
              <>
                <Pause className="h-3.5 w-3.5" />
                <span>Pause Live Feed</span>
              </>
            ) : (
              <>
                <Play className="h-3.5 w-3.5 fill-current" />
                <span>Resume Live Feed</span>
              </>
            )}
          </button>

          {/* Test Action Buttons */}
          <button
            disabled={isInjecting}
            onClick={async () => {
              setIsInjecting(true);
              await dispatchSimulatedTx(true);
              setIsInjecting(false);
            }}
            className="inline-flex items-center space-x-1 px-3 py-1.5 bg-red-600 hover:bg-red-700 active:scale-95 text-white rounded-lg text-xs font-semibold transition shadow-sm border border-red-500 disabled:opacity-50"
            title="Create a suspicious payment test"
          >
            <Flame className="h-3.5 w-3.5 text-yellow-300" />
            <span>Test Fraud Alert</span>
          </button>

          <button
            disabled={isInjecting}
            onClick={dispatchBatchTx}
            className="inline-flex items-center space-x-1 px-2.5 py-1.5 bg-purple-600 hover:bg-purple-700 active:scale-95 text-white rounded-lg text-xs font-semibold transition shadow-sm border border-purple-500 disabled:opacity-50"
            title="Simulate 4 fast payments in seconds"
          >
            <Zap className="h-3.5 w-3.5 text-yellow-200" />
            <span>Test Rapid Burst</span>
          </button>

          <button
            disabled={isInjecting}
            onClick={async () => {
              setIsInjecting(true);
              await dispatchSimulatedTx(false);
              setIsInjecting(false);
            }}
            className="inline-flex items-center space-x-1 px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 dark:bg-gray-800 dark:hover:bg-gray-750 text-slate-700 dark:text-gray-300 rounded-lg text-xs font-medium transition border border-slate-300 dark:border-gray-700 shadow-sm"
            title="Create a safe payment test"
          >
            <CheckCircle className="h-3.5 w-3.5 text-emerald-500" />
            <span>Test Safe Payment</span>
          </button>
        </div>
      </div>

      {/* 2. Real-Time Dynamic Stream Telemetry Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <div className="glass-panel rounded-xl p-3 border-l-4 border-l-blue-500">
          <div className="text-[11px] font-semibold text-slate-500 dark:text-gray-400 uppercase tracking-wider">
            Feed Status
          </div>
          <div className="flex items-baseline space-x-2 mt-1">
            <span className="text-xl font-bold text-slate-900 dark:text-white font-mono">
              {isStreaming ? 'Active' : 'Paused'}
            </span>
            <span className="text-[11px] text-emerald-600 dark:text-emerald-400 font-medium">
              {isStreaming ? 'Live checking' : 'Paused'}
            </span>
          </div>
        </div>

        <div className="glass-panel rounded-xl p-3 border-l-4 border-l-emerald-500">
          <div className="text-[11px] font-semibold text-slate-500 dark:text-gray-400 uppercase tracking-wider">
            Payments Monitored
          </div>
          <div className="flex items-baseline space-x-2 mt-1">
            <span className="text-xl font-bold text-slate-900 dark:text-white font-mono">
              +{sessionStats.streamedCount}
            </span>
            <span className="text-[11px] text-slate-500 dark:text-gray-400 font-medium">
              Processed
            </span>
          </div>
        </div>

        <div className="glass-panel rounded-xl p-3 border-l-4 border-l-red-500">
          <div className="text-[11px] font-semibold text-slate-500 dark:text-gray-400 uppercase tracking-wider">
            Suspicious Payments Caught
          </div>
          <div className="flex items-baseline space-x-2 mt-1">
            <span className="text-xl font-bold text-red-600 dark:text-red-400 font-mono">
              {sessionStats.threatsCaught}
            </span>
            <span className="text-[11px] text-red-500 dark:text-red-400 font-medium">
              Flagged / Blocked
            </span>
          </div>
        </div>

        <div className="glass-panel rounded-xl p-3 border-l-4 border-l-purple-500">
          <div className="text-[11px] font-semibold text-slate-500 dark:text-gray-400 uppercase tracking-wider">
            Check Time
          </div>
          <div className="flex items-baseline space-x-2 mt-1">
            <span className="text-xl font-bold text-purple-600 dark:text-purple-400 font-mono">
              {sessionStats.latencyMs} ms
            </span>
            <span className="text-[11px] text-slate-500 dark:text-gray-400 font-medium">
              Instant AI Decision
            </span>
          </div>
        </div>
      </div>

      {/* 3. Search & Filter Bar */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-1">
        <div className="flex items-center space-x-3 w-full sm:w-auto">
          {/* Search bar */}
          <div className="relative flex-1 sm:w-64">
            <Search className="h-4 w-4 absolute left-3 top-2.5 text-slate-400 dark:text-gray-500" />
            <input
              type="text"
              placeholder="Search TX ref, city, device, account..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full bg-white dark:bg-gray-900 border border-slate-300 dark:border-gray-800 rounded-lg pl-9 pr-3 py-1.5 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-blue-500 shadow-sm"
            />
          </div>

          {/* Status filter */}
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="bg-white dark:bg-gray-900 border border-slate-300 dark:border-gray-800 rounded-lg px-3 py-1.5 text-xs text-slate-700 dark:text-gray-300 focus:outline-none focus:border-blue-500 shadow-sm"
          >
            <option value="ALL">All Statuses ({transactions.length})</option>
            <option value="COMPLETED">Approved (Normal)</option>
            <option value="FLAGGED">Flagged (Under Review)</option>
            <option value="BLOCKED">Blocked (Prevented)</option>
          </select>
        </div>

        <div className="flex items-center space-x-2 text-xs text-slate-500 dark:text-gray-400 self-end">
          <span>Showing <b>{filtered.length}</b> live transactions</span>
          <button
            onClick={fetchInitial}
            className="p-1.5 bg-white dark:bg-gray-900 hover:bg-slate-100 dark:hover:bg-gray-800 text-slate-600 dark:text-gray-400 hover:text-slate-900 dark:hover:text-white rounded-lg border border-slate-300 dark:border-gray-800 transition shadow-sm"
            title="Reset & reload history"
          >
            <RefreshCw className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* 4. Live Table */}
      <div className="glass-panel rounded-2xl overflow-hidden shadow-sm border border-slate-200 dark:border-gray-800">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-100/90 dark:bg-gray-900/90 border-b border-slate-200 dark:border-gray-800 text-slate-600 dark:text-gray-400 uppercase font-semibold">
              <tr>
                <th className="py-3 px-4">Tx Ref</th>
                <th className="py-3 px-4">Amount</th>
                <th className="py-3 px-4">Account (Masked)</th>
                <th className="py-3 px-4">Rail & Location</th>
                <th className="py-3 px-4">Terminal Device</th>
                <th className="py-3 px-4">Timestamp</th>
                <th className="py-3 px-4">Risk Evaluation</th>
                <th className="py-3 px-4">Engine Status</th>
                <th className="py-3 px-4 text-right">Investigation</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-gray-800/60 font-mono">
              {loading && transactions.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-slate-500 dark:text-gray-500 font-sans">
                    <Activity className="h-6 w-6 animate-spin mx-auto mb-2 text-blue-600" />
                    Connecting to live financial transaction rail...
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-10 text-center text-slate-500 dark:text-gray-500 font-sans">
                    No transactions match filter.
                  </td>
                </tr>
              ) : (
                filtered.map((tx) => {
                  const isHigh = tx.risk_level === 'HIGH';
                  const isMed = tx.risk_level === 'MEDIUM';
                  const isNew = newTxIds.has(tx.id);

                  // Apply dynamic animation classes for newly incoming items
                  let animClass = '';
                  if (isNew) {
                    animClass = isHigh 
                      ? 'animate-stream-new-fraud' 
                      : isMed 
                        ? 'animate-stream-new-med' 
                        : 'animate-stream-new-normal';
                  }

                  return (
                    <tr 
                      key={tx.id} 
                      className={`hover:bg-slate-50 dark:hover:bg-gray-800/40 transition duration-150 ${animClass} ${
                        !isNew && isHigh ? 'bg-red-50/50 dark:bg-red-950/15' : ''
                      }`}
                    >
                      {/* TX Reference */}
                      <td className="py-3 px-4 font-bold text-slate-900 dark:text-white whitespace-nowrap">
                        <div className="flex items-center space-x-1.5">
                          <span>TX-{tx.id}</span>
                          {isNew && (
                            <span className="px-1.5 py-0.5 text-[9px] font-black uppercase rounded bg-blue-600 text-white animate-pulse">
                              NEW
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Amount */}
                      <td className={`py-3 px-4 font-bold text-sm whitespace-nowrap ${
                        isHigh ? 'text-red-600 dark:text-red-400' : 'text-slate-900 dark:text-white'
                      }`}>
                        ₹{Number(tx.amount).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                      </td>

                      {/* Masked Account */}
                      <td className="py-3 px-4 text-slate-600 dark:text-gray-400 tracking-wider whitespace-nowrap">
                        {tx.masked_account_number || 'XXXX-XXXX-XXXX-4521'}
                      </td>

                      {/* Rail & Location */}
                      <td className="py-3 px-4 text-slate-700 dark:text-gray-300 font-sans whitespace-nowrap">
                        <div>{tx.location}</div>
                        <div className="text-[10px] text-slate-400 dark:text-gray-500 font-mono">
                          {tx.transaction_type || 'UPI_TRANSFER'}
                        </div>
                      </td>

                      {/* Terminal Device */}
                      <td className="py-3 px-4 text-slate-500 dark:text-gray-400 text-[11px] max-w-[150px] truncate" title={tx.device_id}>
                        {tx.device_id}
                      </td>

                      {/* Timestamp */}
                      <td className="py-3 px-4 text-slate-500 dark:text-gray-400 text-[11px] whitespace-nowrap">
                        {new Date(tx.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                      </td>

                      {/* Risk Evaluation */}
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span className={`inline-flex items-center px-2 py-0.5 rounded text-[11px] font-bold ${
                          isHigh 
                            ? 'bg-red-100 text-red-800 border border-red-200 dark:bg-red-950 dark:text-red-400 dark:border-red-800' 
                            : isMed 
                              ? 'bg-amber-100 text-amber-800 border border-amber-200 dark:bg-yellow-950 dark:text-yellow-400 dark:border-yellow-800' 
                              : 'bg-emerald-100 text-emerald-800 border border-emerald-200 dark:bg-emerald-950 dark:text-emerald-400 dark:border-emerald-800'
                        }`}>
                          {tx.risk_score ? `${tx.risk_score}/100` : '12/100'} ({tx.risk_level || 'LOW'})
                        </span>
                      </td>

                      {/* Status */}
                      <td className="py-3 px-4 font-sans whitespace-nowrap">
                        <span className={`text-[11px] px-2 py-0.5 rounded font-semibold ${
                          tx.status === 'BLOCKED' ? 'bg-red-100 text-red-800 dark:bg-red-900/60 dark:text-red-300' :
                          tx.status === 'FLAGGED' ? 'bg-amber-100 text-amber-800 dark:bg-amber-900/60 dark:text-amber-300' :
                          'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-300'
                        }`}>
                          {tx.status}
                        </span>
                      </td>

                      {/* Action */}
                      <td className="py-3 px-4 text-right font-sans whitespace-nowrap">
                        <button
                          onClick={() => {
                            setSelectedTxId(tx.id);
                            setActiveTab('investigation');
                          }}
                          className="px-2.5 py-1 bg-blue-50 hover:bg-blue-600 text-blue-700 hover:text-white dark:bg-blue-600/20 dark:hover:bg-blue-600 dark:text-blue-300 dark:hover:text-white rounded border border-blue-200 dark:border-blue-500/30 transition text-[11px] font-medium"
                        >
                          Review &rarr;
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
