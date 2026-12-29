import React, { useState, useEffect } from 'react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import NetworkGraphCanvas from '../components/NetworkGraphCanvas';
import { generateInvestigationReportPDF } from '../services/pdfReportService';
import { 
  Search, 
  Clock, 
  Cpu, 
  MapPin, 
  User, 
  Bot, 
  Activity, 
  Sparkles,
  FileDown,
  ShieldAlert,
  ShieldCheck,
  CheckCircle2,
  Layers
} from 'lucide-react';

export default function Investigation({ selectedTxId, setSelectedTxId, setActiveTab }) {
  const { user } = useAuth();
  const [txIdInput, setTxIdInput] = useState(selectedTxId || 1);
  const [dossier, setDossier] = useState(null);
  const [loading, setLoading] = useState(false);
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [pdfSuccess, setPdfSuccess] = useState(false);
  const [error, setError] = useState(null);

  const fetchDossier = async (id) => {
    if (!id) return;
    setLoading(true);
    setError(null);
    try {
      const res = await api.get(`/investigation/${id}`);
      setDossier(res.data);
      if (setSelectedTxId) setSelectedTxId(id);
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to retrieve transaction investigation case.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (selectedTxId) {
      setTxIdInput(selectedTxId);
      fetchDossier(selectedTxId);
    } else {
      fetchDossier(1);
    }
  }, [selectedTxId]);

  const handleSearch = (e) => {
    e.preventDefault();
    fetchDossier(txIdInput);
  };

  const handleDownloadPDF = () => {
    if (!dossier) return;
    try {
      setDownloadingPdf(true);
      generateInvestigationReportPDF(dossier, user);
      setPdfSuccess(true);
      setTimeout(() => setPdfSuccess(false), 3000);
    } catch (err) {
      console.error('Error generating PDF report:', err);
      alert('Unable to generate SAR PDF: ' + err.message);
    } finally {
      setDownloadingPdf(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & Target Lookup */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white tracking-tight">Payment Safety & Investigation Report</h1>
          <p className="text-xs text-slate-500 dark:text-gray-400 mt-0.5">
            Review flagged payments, verify safety checks, and download easy-to-read reports
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Download Report PDF Button */}
          {dossier && (
            <button
              onClick={handleDownloadPDF}
              disabled={downloadingPdf}
              className="flex items-center space-x-1.5 px-3 py-1.5 bg-blue-700 hover:bg-blue-800 text-white rounded-lg text-xs font-medium shadow-sm transition disabled:opacity-50"
              title="Download official payment investigation report as PDF"
            >
              <FileDown className="h-4 w-4" />
              <span>{downloadingPdf ? 'Exporting...' : pdfSuccess ? 'Report Downloaded (PDF)' : 'Download Investigation Report (PDF)'}</span>
            </button>
          )}

          {/* Transaction ID Lookup */}
          <form onSubmit={handleSearch} className="flex items-center space-x-2">
            <div className="relative">
              <Search className="h-4 w-4 absolute left-3 top-2.5 text-slate-400 dark:text-gray-500" />
              <input
                type="number"
                min="1"
                value={txIdInput}
                onChange={(e) => setTxIdInput(e.target.value)}
                placeholder="Case Tx ID..."
                className="bg-white dark:bg-gray-900 border border-slate-300 dark:border-gray-800 rounded-lg pl-9 pr-3 py-1.5 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-blue-500 font-mono w-32 shadow-sm"
              />
            </div>
            <button
              type="submit"
              className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 dark:bg-gray-800 dark:hover:bg-gray-700 text-white rounded-lg text-xs font-medium transition shadow-sm"
            >
              Search
            </button>
          </form>
        </div>
      </div>

      {error && (
        <div className="p-3 bg-red-50 dark:bg-red-950/70 border border-red-200 dark:border-red-800 rounded-xl text-xs text-red-700 dark:text-red-200">
          {error}
        </div>
      )}

      {loading ? (
        <div className="min-h-[50vh] flex items-center justify-center text-blue-700 dark:text-blue-400 text-xs space-x-2">
          <Activity className="h-5 w-5 animate-spin" />
          <span>Retrieving case telemetry and entity correlations...</span>
        </div>
      ) : dossier ? (
        <div className="space-y-6">
          {/* 1. Target Transaction KPI Banner */}
          <div className="glass-panel p-5 rounded-2xl border-l-4 border-l-blue-600 flex flex-wrap items-center justify-between gap-4">
            <div>
              <span className="text-xs font-semibold text-blue-700 dark:text-blue-400 uppercase tracking-wider">Transaction Case Details</span>
              <h2 className="text-2xl font-bold text-slate-900 dark:text-white font-mono mt-0.5">
                TX-{dossier.transaction.transaction_id} • ₹{dossier.transaction.amount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
              </h2>
              <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600 dark:text-gray-400 mt-2">
                <span className="flex items-center space-x-1"><MapPin className="h-3.5 w-3.5 text-slate-400 dark:text-gray-500" /><span>City: {dossier.transaction.location}</span></span>
                <span className="flex items-center space-x-1"><Cpu className="h-3.5 w-3.5 text-slate-400 dark:text-gray-500" /><span>Device: {dossier.transaction.device_id}</span></span>
                <span className="flex items-center space-x-1"><User className="h-3.5 w-3.5 text-slate-400 dark:text-gray-500" /><span>Receiver: {dossier.transaction.beneficiary_id}</span></span>
              </div>
            </div>

            <div className="flex items-center space-x-4">
              <div className="text-right">
                <div className={`text-3xl font-bold font-mono ${dossier.transaction.risk_score >= 71 ? 'text-red-600 dark:text-red-400' : 'text-amber-600 dark:text-yellow-400'}`}>
                  {dossier.transaction.risk_score}/100
                </div>
                <span className="text-xs uppercase tracking-wider text-slate-500 dark:text-gray-400 font-semibold">{dossier.transaction.risk_level} RISK LEVEL</span>
              </div>
              <div className="p-3 bg-slate-100 dark:bg-gray-900 border border-slate-200 dark:border-gray-800 rounded-xl text-center">
                <span className="text-[10px] text-slate-500 dark:text-gray-500 block uppercase font-medium">Recommended Action</span>
                <span className={`text-sm font-bold font-mono ${
                  dossier.transaction.risk_score >= 71 ? 'text-red-600 dark:text-red-400' :
                  dossier.transaction.risk_score >= 31 ? 'text-amber-600 dark:text-amber-400' :
                  'text-emerald-600 dark:text-emerald-400'
                }`}>
                  {dossier.transaction.action_label || dossier.transaction.recommended_action}
                </span>
                {dossier.transaction.action_details && dossier.transaction.action_details.length > 0 && (
                  <span className="block text-[10px] text-slate-500 dark:text-gray-400 mt-0.5">
                    {dossier.transaction.action_details.join(' • ')}
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* 2. Architecture Pipeline: Dual Models + Six Required Signals */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Dual ML Models Card */}
            <div className="lg:col-span-5 glass-panel p-5 rounded-2xl space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-gray-800">
                <div className="flex items-center space-x-2">
                  <Cpu className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider">
                    AI Fraud Models
                  </h3>
                </div>
                <span className="text-[11px] font-medium text-slate-500 dark:text-gray-400">Step 4 & 5</span>
              </div>

              <div className="space-y-3">
                {/* 4. XGBoost Supervised */}
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-gray-900/60 border border-slate-200 dark:border-gray-800">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                      Model 1: Smart Fraud Detector
                    </span>
                    <span className="text-xs font-mono font-bold text-blue-600 dark:text-blue-400">
                      {dossier.models?.xgboost?.fraud_probability 
                        ? `${(dossier.models.xgboost.fraud_probability * 100).toFixed(1)}%` 
                        : `${dossier.transaction.risk_score}%`}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-gray-400 mb-2">Trained on thousands of past fraud cases to spot cheating patterns</p>
                  <div className="w-full bg-slate-200 dark:bg-gray-800 h-2 rounded-full overflow-hidden">
                    <div 
                      className="bg-blue-600 h-full rounded-full transition-all duration-500"
                      style={{ width: `${Math.min(dossier.models?.xgboost?.fraud_probability ? dossier.models.xgboost.fraud_probability * 100 : dossier.transaction.risk_score, 100)}%` }}
                    />
                  </div>
                </div>

                {/* 5. Isolation Forest Unsupervised */}
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-gray-900/60 border border-slate-200 dark:border-gray-800">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                      Model 2: Unusual Behavior Detector
                    </span>
                    <span className={`text-[11px] px-2 py-0.5 rounded font-bold ${
                      dossier.models?.isolation_forest?.is_anomaly 
                        ? 'bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-400' 
                        : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-400'
                    }`}>
                      {dossier.models?.isolation_forest?.is_anomaly ? 'UNUSUAL BEHAVIOR' : 'NORMAL ACTIVITY'}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-gray-400">
                    Spots rare actions that stand out from normal banking habits
                  </p>
                </div>

                {/* 7. SHAP Feature Attribution summary */}
                {dossier.shap_analysis?.top_positive_factors && (
                  <div className="p-3 rounded-xl bg-blue-50/50 dark:bg-blue-950/20 border border-blue-200 dark:border-blue-800/40">
                    <span className="text-xs font-semibold text-blue-900 dark:text-blue-300 block mb-1">
                      Main Reasons for Risk Score
                    </span>
                    <ul className="text-[11px] space-y-1 text-slate-700 dark:text-slate-300">
                      {dossier.shap_analysis.top_positive_factors.slice(0, 3).map((f, i) => (
                        <li key={i} className="flex justify-between items-center py-0.5">
                          <span className="pr-2">• {f.description || f.feature.replace(/_/g, ' ')}</span>
                          <span className="text-red-600 dark:text-red-400 font-bold shrink-0">+{f.shap_value.toFixed(2)}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            </div>

            {/* Six Required Signals Card */}
            <div className="lg:col-span-7 glass-panel p-5 rounded-2xl space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-gray-800">
                <div className="flex items-center space-x-2">
                  <Layers className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider">
                    6 Safety Checks & Indicators
                  </h3>
                </div>
                <span className="text-[11px] font-medium text-slate-500 dark:text-gray-400">Step 3</span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                {/* Signal 1 */}
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-gray-900/60 border border-slate-200 dark:border-gray-800">
                  <div className="font-semibold text-slate-900 dark:text-white mb-1 flex items-center justify-between">
                    <span>1. Amount Check</span>
                    <span className="text-[10px] text-slate-500 font-medium">Payment Size</span>
                  </div>
                  <p className="text-[11px] text-slate-600 dark:text-gray-400">
                    ₹{dossier.transaction.amount.toLocaleString()} ({dossier.six_required_signals?.["1_transaction_behaviour"]?.type || 'UPI Transfer'})
                  </p>
                  <p className="text-[10px] text-slate-500 dark:text-gray-500">
                    {dossier.six_required_signals?.["1_transaction_behaviour"]?.amount_deviation_sigma > 2 ? 'Much higher than typical payments' : 'Within normal spending range'}
                  </p>
                </div>

                {/* Signal 2 */}
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-gray-900/60 border border-slate-200 dark:border-gray-800">
                  <div className="font-semibold text-slate-900 dark:text-white mb-1 flex items-center justify-between">
                    <span>2. Customer Habit History</span>
                    <span className="text-[10px] text-slate-500 font-medium">Past Activity</span>
                  </div>
                  <p className="text-[11px] text-slate-600 dark:text-gray-400">
                    Customer usually spends: ₹{dossier.six_required_signals?.["2_account_history"]?.avg_amount?.toLocaleString() || '1,200.00'}
                  </p>
                  <p className="text-[10px] text-slate-500 dark:text-gray-500">
                    Past fraud complaints: {dossier.six_required_signals?.["2_account_history"]?.historical_fraud_disputes || 0}
                  </p>
                </div>

                {/* Signal 3 */}
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-gray-900/60 border border-slate-200 dark:border-gray-800">
                  <div className="font-semibold text-slate-900 dark:text-white mb-1 flex items-center justify-between">
                    <span>3. Phone / Computer Check</span>
                    <span className="text-[10px] text-slate-500 font-medium">Device Used</span>
                  </div>
                  <p className="text-[11px] text-slate-600 dark:text-gray-400 truncate" title={dossier.transaction.device_id}>
                    {dossier.transaction.device_id}
                  </p>
                  <p className={`text-[10px] font-semibold ${dossier.six_required_signals?.["3_device_characteristics"]?.is_new_device ? 'text-amber-600 dark:text-amber-400' : 'text-emerald-600 dark:text-emerald-400'}`}>
                    {dossier.six_required_signals?.["3_device_characteristics"]?.is_new_device ? '• Brand new device never used before' : '• Familiar trusted device'}
                  </p>
                </div>

                {/* Signal 4 */}
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-gray-900/60 border border-slate-200 dark:border-gray-800">
                  <div className="font-semibold text-slate-900 dark:text-white mb-1 flex items-center justify-between">
                    <span>4. Location Check</span>
                    <span className="text-[10px] text-slate-500 font-medium">City & Place</span>
                  </div>
                  <p className="text-[11px] text-slate-600 dark:text-gray-400">
                    {dossier.transaction.location}
                  </p>
                  <p className="text-[10px] text-slate-500 dark:text-gray-500">
                    {dossier.six_required_signals?.["4_location_patterns"]?.displacement_distance_km > 50 ? `${dossier.six_required_signals["4_location_patterns"].displacement_distance_km.toFixed(0)} km away from home city` : 'Normal local payment'}
                  </p>
                </div>

                {/* Signal 5 */}
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-gray-900/60 border border-slate-200 dark:border-gray-800">
                  <div className="font-semibold text-slate-900 dark:text-white mb-1 flex items-center justify-between">
                    <span>5. Speed & Frequency</span>
                    <span className="text-[10px] text-slate-500 font-medium">Transfer Speed</span>
                  </div>
                  <p className="text-[11px] text-slate-600 dark:text-gray-400">
                    In last 5 minutes: {dossier.six_required_signals?.["5_transaction_velocity"]?.transactions_last_5_min || 1} transfers
                  </p>
                  <p className="text-[10px] text-slate-500 dark:text-gray-500">
                    In last 1 hour: {dossier.six_required_signals?.["5_transaction_velocity"]?.transactions_last_1_hour || 2} transfers
                  </p>
                </div>

                {/* Signal 6 */}
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-gray-900/60 border border-slate-200 dark:border-gray-800">
                  <div className="font-semibold text-slate-900 dark:text-white mb-1 flex items-center justify-between">
                    <span>6. Money Receiver Link</span>
                    <span className="text-[10px] text-slate-500 font-medium">Receiver Safety</span>
                  </div>
                  <p className="text-[11px] text-slate-600 dark:text-gray-400 truncate" title={dossier.transaction.beneficiary_id}>
                    Sent to: {dossier.transaction.beneficiary_id}
                  </p>
                  <p className="text-[10px] text-slate-500 dark:text-gray-500">
                    {dossier.six_required_signals?.["6_network_relationships"]?.network_risk_centrality > 0.4 ? 'Receiver has suspicious connections' : 'Receiver appears clean and normal'}
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* 2-Column Section: Network Graph + AI Explanation */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Left: Entity Relationship Graph */}
            <div className="lg:col-span-7 glass-panel p-5 rounded-2xl space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider">How Everyone Is Connected</h3>
                  <p className="text-xs text-slate-500 dark:text-gray-400">Visual map showing connections between Account, Phone, and Receiver</p>
                </div>
                <span className="text-xs font-medium bg-blue-50 text-blue-800 border border-blue-200 dark:bg-blue-950 dark:text-blue-300 dark:border-blue-800 px-2.5 py-0.5 rounded-full">
                  {dossier.network_graph.total_nodes} Items Connected
                </span>
              </div>

              <NetworkGraphCanvas graphData={dossier.network_graph} />
            </div>

            {/* Right: AI Compliance & Forensic Assessment */}
            <div className="lg:col-span-5 glass-panel p-5 rounded-2xl space-y-4 flex flex-col justify-between">
              <div>
                <div className="flex items-center space-x-2 pb-3 border-b border-slate-200 dark:border-gray-800">
                  <div className="p-2 bg-blue-100 dark:bg-blue-600/20 text-blue-700 dark:text-blue-400 rounded-lg">
                    <Bot className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">AI Case Explanation & Advice</h3>
                    <p className="text-[11px] text-slate-500 dark:text-gray-400">Simple summary of what happened and recommended next steps</p>
                  </div>
                </div>

                <div className="mt-4 p-4 rounded-xl bg-slate-50 dark:bg-gray-900/80 border border-slate-200 dark:border-gray-800 text-xs text-slate-800 dark:text-gray-200 space-y-3 max-h-[380px] overflow-y-auto whitespace-pre-wrap leading-relaxed">
                  {dossier.ai_explanation.response}
                </div>
              </div>

              <div className="pt-3 border-t border-slate-200 dark:border-gray-800 flex gap-2">
                <button
                  onClick={() => setActiveTab('ai')}
                  className="flex-1 py-2 bg-blue-700 hover:bg-blue-800 text-white rounded-lg text-xs font-medium transition flex items-center justify-center space-x-2 shadow-sm"
                >
                  <Sparkles className="h-4 w-4 text-amber-300" />
                  <span>Consult Compliance AI</span>
                </button>
                <button
                  onClick={handleDownloadPDF}
                  className="px-4 py-2 border border-slate-300 dark:border-gray-700 hover:bg-slate-100 dark:hover:bg-gray-800 text-slate-800 dark:text-slate-200 rounded-lg text-xs font-medium transition flex items-center space-x-1.5 shadow-sm"
                >
                  <FileDown className="h-4 w-4 text-blue-700 dark:text-blue-400" />
                  <span>Download PDF</span>
                </button>
              </div>
            </div>
          </div>

          {/* 3. Bottom Section: Timeline & Registered Devices */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Timeline */}
            <div className="lg:col-span-2 glass-panel p-5 rounded-2xl">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider">Recent Account Transactions</h3>
                <span className="text-xs text-slate-500 dark:text-gray-400 font-medium">{dossier.timeline?.length || 0} recent payments</span>
              </div>
              <div className="space-y-2.5 max-h-72 overflow-y-auto pr-2">
                {dossier.timeline?.map((t, idx) => (
                  <div 
                    key={idx} 
                    className={`p-3 rounded-xl border flex items-center justify-between text-xs transition ${
                      t.is_target 
                        ? 'bg-red-50 dark:bg-red-950/40 border-red-300 dark:border-red-600 shadow-sm' 
                        : 'bg-white dark:bg-gray-900/60 border-slate-200 dark:border-gray-800'
                    }`}
                  >
                    <div className="flex items-center space-x-3">
                      <Clock className={`h-4 w-4 ${t.is_target ? 'text-red-600 dark:text-red-400' : 'text-slate-400 dark:text-gray-500'}`} />
                      <div>
                        <div className="flex items-center space-x-2">
                          <span className={`font-bold ${t.is_target ? 'text-red-800 dark:text-red-300' : 'text-slate-900 dark:text-white'}`}>TX-{t.id}</span>
                          <span className="text-slate-700 dark:text-gray-300 font-medium">₹{t.amount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                          {t.is_target && <span className="bg-red-600 text-white text-[9px] px-1.5 py-0.5 rounded font-bold">CURRENT PAYMENT</span>}
                        </div>
                        <p className="text-[11px] text-slate-500 dark:text-gray-500 mt-0.5">{t.location} • Device: {t.device_id}</p>
                      </div>
                    </div>
                    <div className="text-right text-[11px] text-slate-500 dark:text-gray-400 font-mono">
                      {new Date(t.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Registered Devices */}
            <div className="glass-panel p-5 rounded-2xl">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider mb-4">Saved Devices & Phones</h3>
              <div className="space-y-3">
                {dossier.devices?.map((d) => (
                  <div 
                    key={d.id} 
                    className={`p-3 rounded-xl border text-xs ${
                      d.is_current 
                        ? 'border-blue-400 bg-blue-50 dark:border-blue-500 dark:bg-blue-950/20' 
                        : 'border-slate-200 bg-white dark:border-gray-800 dark:bg-gray-900/50'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-slate-900 dark:text-white">{d.device_type}</span>
                      <span className={`text-[10px] px-1.5 py-0.5 rounded font-bold ${
                        d.trusted 
                          ? 'bg-emerald-100 text-emerald-800 border border-emerald-200 dark:bg-emerald-950 dark:text-emerald-400 dark:border-emerald-800' 
                          : 'bg-red-100 text-red-800 border border-red-200 dark:bg-red-950 dark:text-red-400 dark:border-red-800'
                      }`}>
                        {d.trusted ? 'SAFE / TRUSTED' : 'UNKNOWN DEVICE'}
                      </span>
                    </div>
                    <p className="text-slate-600 dark:text-gray-400 text-[11px] mt-1 break-all font-mono">{d.device_identifier}</p>
                    {d.is_current && (
                      <span className="text-[10px] text-blue-700 dark:text-blue-400 mt-1 block font-semibold">Used for This Transfer</span>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
