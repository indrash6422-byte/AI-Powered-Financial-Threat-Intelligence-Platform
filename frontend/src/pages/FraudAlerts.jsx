import React, { useState, useEffect } from 'react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { generateExecutiveSummaryPDF } from '../services/pdfReportService';
import { ShieldAlert, AlertTriangle, CheckCircle2, Search, Filter, ArrowUpRight, FileDown } from 'lucide-react';

export default function FraudAlerts({ setActiveTab, setSelectedTxId }) {
  const { user } = useAuth();
  const [alerts, setAlerts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [riskFilter, setRiskFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [selectedAlert, setSelectedAlert] = useState(null);
  const [downloadingPdf, setDownloadingPdf] = useState(false);

  const fetchAlerts = async () => {
    try {
      let url = '/fraud-alerts?limit=100';
      if (riskFilter !== 'ALL') url += `&risk_level=${riskFilter}`;
      if (statusFilter !== 'ALL') url += `&status_filter=${statusFilter}`;
      const res = await api.get(url);
      setAlerts(res.data);
      if (res.data.length > 0 && !selectedAlert) {
        setSelectedAlert(res.data[0]);
      }
    } catch (err) {
      console.error('Error fetching alerts:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAlerts();
  }, [riskFilter, statusFilter]);

  const handleUpdateStatus = async (alertId, newStatus) => {
    try {
      const res = await api.patch(`/fraud-alerts/${alertId}/status`, { status: newStatus });
      setAlerts(alerts.map(a => a.id === alertId ? res.data : a));
      if (selectedAlert && selectedAlert.id === alertId) {
        setSelectedAlert(res.data);
      }
    } catch (err) {
      console.error('Failed to update status:', err);
    }
  };

  const handleExportPDF = () => {
    try {
      setDownloadingPdf(true);
      const stats = {
        total_transactions: alerts.length * 5,
        fraud_alerts: alerts.length,
        blocked_count: alerts.filter(a => a.recommended_action === 'BLOCK').length,
        investigation_count: alerts.filter(a => a.status === 'UNDER_REVIEW').length,
        prevented_loss: alerts.reduce((acc, a) => acc + (a.amount || 0), 0)
      };
      generateExecutiveSummaryPDF(stats, alerts, user);
    } catch (err) {
      console.error('Failed to export PDF:', err);
      alert('Error exporting PDF: ' + err.message);
    } finally {
      setDownloadingPdf(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white tracking-tight">Fraud Alert Triage & Case Queue</h1>
          <p className="text-xs text-slate-500 dark:text-gray-400 mt-0.5">
            Prioritized suspicious alerts requiring officer review, disposition, and SAR filing
          </p>
        </div>

        {/* Filter controls and Export PDF */}
        <div className="flex flex-wrap items-center gap-3 text-xs">
          <button
            onClick={handleExportPDF}
            disabled={downloadingPdf}
            className="flex items-center space-x-1.5 px-3 py-1.5 bg-blue-700 hover:bg-blue-800 text-white rounded-lg text-xs font-medium shadow-sm transition disabled:opacity-50"
          >
            <FileDown className="h-4 w-4" />
            <span>{downloadingPdf ? 'Exporting...' : 'Export Incident Register (PDF)'}</span>
          </button>

          <div className="flex items-center space-x-1.5 bg-white dark:bg-gray-900 border border-slate-200 dark:border-gray-800 rounded-lg px-2.5 py-1.5 shadow-sm">
            <span className="text-slate-500 dark:text-gray-500">Risk Severity:</span>
            <select
              value={riskFilter}
              onChange={(e) => setRiskFilter(e.target.value)}
              className="bg-transparent text-slate-700 dark:text-gray-300 focus:outline-none"
            >
              <option value="ALL">All Levels</option>
              <option value="HIGH">High Severity (71-100)</option>
              <option value="MEDIUM">Elevated Risk (31-70)</option>
            </select>
          </div>

          <div className="flex items-center space-x-1.5 bg-white dark:bg-gray-900 border border-slate-200 dark:border-gray-800 rounded-lg px-2.5 py-1.5 shadow-sm">
            <span className="text-slate-500 dark:text-gray-500">Disposition:</span>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="bg-transparent text-slate-700 dark:text-gray-300 focus:outline-none"
            >
              <option value="ALL">All Dispositions</option>
              <option value="OPEN">Pending Review (Open)</option>
              <option value="UNDER_REVIEW">Under Active Review</option>
              <option value="RESOLVED">Cleared / Resolved</option>
              <option value="DISMISSED">Dismissed (False Positive)</option>
            </select>
          </div>
        </div>
      </div>

      {/* 2-Column Split: Alerts list + Alert dossier */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Alerts List */}
        <div className="lg:col-span-7 glass-panel rounded-2xl p-4 overflow-hidden shadow-sm">
          <div className="flex items-center justify-between mb-3 px-2">
            <span className="text-xs text-slate-600 dark:text-gray-400 font-semibold uppercase">Pending Triage ({alerts.length})</span>
          </div>
          <div className="space-y-2 max-h-[600px] overflow-y-auto pr-1">
            {alerts.map((alert) => {
              const isSelected = selectedAlert?.id === alert.id;
              const isHigh = alert.risk_level === 'HIGH';
              return (
                <div
                  key={alert.id}
                  onClick={() => setSelectedAlert(alert)}
                  className={`p-3.5 rounded-xl border transition cursor-pointer flex items-center justify-between ${
                    isSelected
                      ? 'bg-blue-50 border-blue-400 dark:bg-blue-950/40 dark:border-blue-500 shadow-sm'
                      : 'bg-white dark:bg-gray-900/60 border-slate-200 dark:border-gray-800/80 hover:bg-slate-50 dark:hover:bg-gray-800/50'
                  }`}
                >
                  <div className="flex items-center space-x-3">
                    <div className={`p-2 rounded-lg ${isHigh ? 'bg-red-100 text-red-700 dark:bg-red-500/20 dark:text-red-400' : 'bg-amber-100 text-amber-700 dark:bg-yellow-500/20 dark:text-yellow-400'}`}>
                      <ShieldAlert className="h-5 w-5" />
                    </div>
                    <div>
                      <div className="flex items-center space-x-2">
                        <span className="font-bold text-slate-900 dark:text-white font-mono text-sm">TX-{alert.transaction_id}</span>
                        <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                          isHigh ? 'bg-red-100 text-red-800 border border-red-200 dark:bg-red-950 dark:text-red-400 dark:border-red-800' : 'bg-amber-100 text-amber-800 border border-amber-200 dark:bg-yellow-950 dark:text-yellow-400 dark:border-yellow-800'
                        }`}>
                          Score: {alert.risk_score}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 dark:text-gray-400 mt-0.5">
                        ₹{alert.amount.toLocaleString('en-IN', { minimumFractionDigits: 2 })} • {alert.location || 'Unknown Location'}
                      </p>
                    </div>
                  </div>

                  <div className="text-right text-xs">
                    <span className={`px-2 py-0.5 rounded text-[10px] font-semibold block mb-1 ${
                      alert.status === 'OPEN' ? 'bg-red-100 text-red-800 dark:bg-red-900/60 dark:text-red-300' :
                      alert.status === 'UNDER_REVIEW' ? 'bg-amber-100 text-amber-800 dark:bg-amber-900/60 dark:text-amber-300' :
                      'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/60 dark:text-emerald-300'
                    }`}>
                      {alert.status}
                    </span>
                    <span className="text-[10px] text-slate-500 dark:text-gray-500">{alert.recommended_action}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right: Selected Alert Evidence Dossier */}
        <div className="lg:col-span-5">
          {selectedAlert ? (
            <div className="glass-panel rounded-2xl p-5 space-y-4 border-l-4 border-l-blue-600 sticky top-28 shadow-sm">
              <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-gray-800">
                <div>
                  <span className="text-xs font-semibold text-blue-700 dark:text-blue-400 uppercase">INCIDENT FILE #{selectedAlert.id}</span>
                  <h2 className="text-lg font-bold text-slate-900 dark:text-white font-mono mt-0.5">
                    TX-{selectedAlert.transaction_id} (₹{selectedAlert.amount.toLocaleString('en-IN', { minimumFractionDigits: 2 })})
                  </h2>
                </div>
                <div className="text-right">
                  <div className={`text-xl font-bold font-mono ${selectedAlert.risk_level === 'HIGH' ? 'text-red-600 dark:text-red-400' : 'text-amber-600 dark:text-yellow-400'}`}>
                    {selectedAlert.risk_score}/100
                  </div>
                  <span className="text-[10px] text-slate-500 dark:text-gray-400 uppercase font-medium">{selectedAlert.risk_level} RISK</span>
                </div>
              </div>

              {/* Context telemetry */}
              <div className="grid grid-cols-2 gap-2 text-xs bg-slate-50 dark:bg-gray-900/80 p-3 rounded-xl border border-slate-200 dark:border-gray-800 font-mono">
                <div>
                  <span className="text-slate-500 dark:text-gray-500 block text-[10px]">ORIGINATING TERMINAL</span>
                  <span className="text-slate-700 dark:text-gray-300 truncate block" title={selectedAlert.device_id}>
                    {selectedAlert.device_id || 'N/A'}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 dark:text-gray-500 block text-[10px]">REGION / JURISDICTION</span>
                  <span className="text-slate-700 dark:text-gray-300">{selectedAlert.location || 'N/A'}</span>
                </div>
                <div>
                  <span className="text-slate-500 dark:text-gray-500 block text-[10px]">TARGET BENEFICIARY</span>
                  <span className="text-slate-700 dark:text-gray-300 truncate block">{selectedAlert.beneficiary_id || 'N/A'}</span>
                </div>
                <div>
                  <span className="text-slate-500 dark:text-gray-500 block text-[10px]">DIRECTED ACTION</span>
                  <span className="text-amber-700 dark:text-amber-400 font-bold">{selectedAlert.recommended_action}</span>
                </div>
              </div>

              {/* Specific computed evidence reasons */}
              <div>
                <span className="text-xs text-slate-600 dark:text-gray-400 uppercase font-semibold block mb-2">
                  Correlated Behavioral Evidence ({selectedAlert.reasons.length}):
                </span>
                <ul className="space-y-1.5 text-xs text-slate-700 dark:text-gray-300">
                  {selectedAlert.reasons.map((r, i) => (
                    <li key={i} className="flex items-start space-x-2 bg-slate-50 dark:bg-gray-900/40 p-2 rounded border border-slate-200 dark:border-gray-800/60">
                      <span className="text-red-500 dark:text-red-400 font-bold shrink-0">✓</span>
                      <span>{r}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Quick Status Triage Buttons */}
              <div className="pt-2 border-t border-slate-200 dark:border-gray-800">
                <span className="text-xs text-slate-500 dark:text-gray-500 block mb-2 font-medium">Update Case Disposition:</span>
                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={() => handleUpdateStatus(selectedAlert.id, 'UNDER_REVIEW')}
                    className="px-3 py-1.5 bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 dark:bg-amber-950/80 dark:hover:bg-amber-900 dark:text-amber-300 dark:border-amber-800 rounded-lg text-xs font-medium transition"
                  >
                    Mark Under Review
                  </button>
                  <button
                    onClick={() => handleUpdateStatus(selectedAlert.id, 'RESOLVED')}
                    className="px-3 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 dark:bg-emerald-950/80 dark:hover:bg-emerald-900 dark:text-emerald-300 dark:border-emerald-800 rounded-lg text-xs font-medium transition"
                  >
                    Clear & Resolve Case
                  </button>
                  <button
                    onClick={() => handleUpdateStatus(selectedAlert.id, 'DISMISSED')}
                    className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 dark:bg-gray-800 dark:hover:bg-gray-700 dark:text-gray-300 rounded-lg text-xs font-medium transition"
                  >
                    Dismiss False Positive
                  </button>
                </div>
              </div>

              {/* Button to open full investigation page */}
              <button
                onClick={() => {
                  setSelectedTxId(selectedAlert.transaction_id);
                  setActiveTab('investigation');
                }}
                className="w-full bg-blue-700 hover:bg-blue-800 text-white font-medium py-2 rounded-lg text-xs transition flex items-center justify-center space-x-2 shadow-sm"
              >
                <span>Launch Full Case Investigation Dossier</span>
                <ArrowUpRight className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <div className="glass-panel rounded-2xl p-8 text-center text-slate-500 dark:text-gray-500 text-sm">
              Select an alert from the triage queue to inspect full telemetry.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
