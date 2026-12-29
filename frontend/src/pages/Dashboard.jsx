import React, { useState, useEffect } from 'react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { generateInvestigationReportPDF } from '../services/pdfReportService';
import { 
  ShieldAlert, 
  CheckCircle2, 
  FileDown, 
  ArrowUpRight, 
  Building2, 
  User, 
  CreditCard, 
  Lock, 
  Unlock,
  Activity,
  AlertTriangle,
  FileText
} from 'lucide-react';

export default function Dashboard({ setActiveTab, setSelectedTxId }) {
  const { user } = useAuth();
  const { isDark } = useTheme();

  const [alerts, setAlerts] = useState([]);
  const [selectedAlertId, setSelectedAlertId] = useState(null);
  const [dossier, setDossier] = useState(null);
  const [loading, setLoading] = useState(true);
  const [isFrozen, setIsFrozen] = useState(false);
  const [accountActionNotice, setAccountActionNotice] = useState(null);
  const [downloadingPdf, setDownloadingPdf] = useState(false);

  const fetchSuspiciousAccounts = async () => {
    try {
      const res = await api.get('/fraud-alerts?limit=20');
      setAlerts(res.data);
      if (res.data.length > 0) {
        const primary = res.data.reduce((max, a) => (a.risk_score > (max?.risk_score || 0) ? a : max), res.data[0]);
        setSelectedAlertId(primary.id);
        fetchDossier(primary.transaction_id);
      } else {
        setLoading(false);
      }
    } catch (err) {
      console.error('Error fetching alerts:', err);
      setLoading(false);
    }
  };

  const fetchDossier = async (txId) => {
    setLoading(true);
    try {
      const res = await api.get(`/investigation/${txId}`);
      setDossier(res.data);
    } catch (err) {
      console.error('Error fetching dossier:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSuspiciousAccounts();
  }, []);

  const handleSelectAlert = (alert) => {
    setSelectedAlertId(alert.id);
    fetchDossier(alert.transaction_id);
    setAccountActionNotice(null);
  };

  const handleToggleFreeze = () => {
    const nextState = !isFrozen;
    setIsFrozen(nextState);
    setAccountActionNotice({
      type: nextState ? 'danger' : 'success',
      message: nextState 
        ? `Account ${accountData.masked_account_number} frozen. Outgoing debits blocked.`
        : `Account ${accountData.masked_account_number} hold released.`
    });
    setTimeout(() => setAccountActionNotice(null), 5000);
  };

  const handleDownloadPDF = () => {
    if (!dossier) return;
    try {
      setDownloadingPdf(true);
      generateInvestigationReportPDF(dossier, user);
    } catch (err) {
      console.error('PDF error:', err);
      alert('Error generating PDF: ' + err.message);
    } finally {
      setDownloadingPdf(false);
    }
  };

  if (loading && !dossier) {
    return (
      <div className="min-h-[50vh] flex items-center justify-center">
        <div className="flex items-center space-x-2 text-blue-700 dark:text-blue-400 text-sm font-medium">
          <Activity className="h-5 w-5 animate-spin" />
          <span>Loading suspicious account...</span>
        </div>
      </div>
    );
  }

  const currentTx = dossier?.transaction;
  const isHighRisk = (currentTx?.risk_score || 91) >= 71;
  const accountData = dossier?.account || {
    id: 1,
    masked_account_number: 'XXXX-XXXX-XXXX-4521',
    account_type: 'Current Account',
    account_status: 'FLAGGED',
    holder_name: 'Vikram Singhania',
    holder_email: 'v.singhania@corp.in',
    branch: 'Mumbai Main (FINS0001042)',
    pan_cin: 'AAACV8921P',
    kyc_tier: 'Tier-3 Verified',
    available_balance: 485250.00,
    average_monthly_balance: 320000.00,
    overdraft_limit: 500000.00,
    opened_date: 'Aug 2021',
    risk_rating: 'CRITICAL',
    aml_monitoring: 'ACTIVE WATCHLIST'
  };

  return (
    <div className="space-y-5 max-w-6xl mx-auto pb-6">
      {/* 1. Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center space-x-3">
          <h1 className="text-xl font-bold text-slate-900 dark:text-white">
            Suspicious Account Profile
          </h1>
          <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${
            isFrozen 
              ? 'bg-red-600 text-white' 
              : 'bg-red-100 text-red-800 border border-red-200 dark:bg-red-950 dark:text-red-400 dark:border-red-800'
          }`}>
            {isFrozen ? 'FROZEN' : 'AML WATCHLIST'}
          </span>
        </div>

        <div>
          <button
            onClick={handleDownloadPDF}
            disabled={downloadingPdf}
            className="flex items-center space-x-1.5 px-3 py-1.5 bg-blue-700 hover:bg-blue-800 text-white rounded-lg text-xs font-semibold transition shadow-sm"
          >
            <FileDown className="h-3.5 w-3.5" />
            <span>{downloadingPdf ? 'Exporting...' : 'Export SAR PDF'}</span>
          </button>
        </div>
      </div>

      {/* Accounts Menu Bar */}
      {alerts.length > 0 && (
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-gray-400">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-gray-300 flex items-center space-x-1.5">
              <CreditCard className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
              <span>Flagged Accounts Menu ({alerts.length})</span>
            </span>
            <span className="text-[10px] text-slate-400">Select an account to view profile</span>
          </div>

          <div className="flex items-center space-x-2 overflow-x-auto pb-1 scrollbar-thin">
            {alerts.map((a) => {
              const isSelected = selectedAlertId === a.id;
              const accNumber = a.masked_account_number || `XXXX-XXXX-${4520 + (a.id % 50)}`;
              const isCrit = a.risk_score >= 80;
              return (
                <button
                  key={a.id}
                  type="button"
                  onClick={() => handleSelectAlert(a)}
                  className={`px-3 py-2 rounded-xl text-xs font-medium border flex items-center space-x-2.5 transition shrink-0 cursor-pointer text-left ${
                    isSelected
                      ? 'bg-blue-600 text-white border-blue-600 shadow-md ring-2 ring-blue-400/20'
                      : 'bg-white dark:bg-gray-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-gray-800 hover:border-slate-300 dark:hover:border-gray-700 hover:bg-slate-50 dark:hover:bg-gray-800/60'
                  }`}
                >
                  <div>
                    <div className="font-mono font-bold text-xs">{accNumber}</div>
                    <div className={`text-[10px] font-mono ${isSelected ? 'text-blue-100' : 'text-slate-500 dark:text-gray-400'}`}>
                      ₹{a.amount?.toLocaleString('en-IN')}
                    </div>
                  </div>
                  <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold font-mono ${
                    isSelected
                      ? 'bg-blue-800 text-white'
                      : isCrit
                      ? 'bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-400'
                      : 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-400'
                  }`}>
                    {a.risk_score}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Alert Notice */}
      {accountActionNotice && (
        <div className={`p-3 rounded-lg text-xs flex items-center space-x-2 border ${
          accountActionNotice.type === 'danger'
            ? 'bg-red-50 text-red-900 border-red-200 dark:bg-red-950/80 dark:text-red-300 dark:border-red-800'
            : 'bg-emerald-50 text-emerald-900 border-emerald-200 dark:bg-emerald-950/80 dark:text-emerald-300 dark:border-emerald-800'
        }`}>
          {accountActionNotice.type === 'danger' ? (
            <AlertTriangle className="h-4 w-4 shrink-0 text-red-600 dark:text-red-400" />
          ) : (
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
          )}
          <span className="font-semibold">{accountActionNotice.message}</span>
        </div>
      )}

      {/* 2. Main Account Identity & Status Card */}
      <div className="glass-panel p-5 rounded-xl border-l-4 border-l-red-600 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="text-[11px] font-bold text-red-600 dark:text-red-400 uppercase tracking-wider">
              Flagged Account
            </div>
            <div className="text-2xl font-bold font-mono text-slate-900 dark:text-white mt-0.5">
              {accountData.masked_account_number}
            </div>
            <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600 dark:text-gray-400 mt-1">
              <span className="font-semibold text-slate-800 dark:text-slate-200">{accountData.holder_name}</span>
              <span>•</span>
              <span>{accountData.branch}</span>
              <span>•</span>
              <span>{accountData.account_type}</span>
            </div>
          </div>

          <div className="flex items-center space-x-4">
            <div className="text-right">
              <div className="text-3xl font-black font-mono text-red-600 dark:text-red-400">
                {currentTx?.risk_score || 91}
                <span className="text-sm font-normal text-slate-400">/100</span>
              </div>
              <div className="text-[10px] uppercase font-bold text-slate-500 dark:text-gray-400">
                Risk Score
              </div>
            </div>

            <div className="px-3 py-2 bg-slate-100 dark:bg-gray-900 border border-slate-200 dark:border-gray-800 rounded-lg text-center">
              <div className="text-[10px] text-slate-500 dark:text-gray-400 uppercase font-semibold">
                Action Required
              </div>
              <div className="text-xs font-bold text-amber-700 dark:text-amber-400 font-mono">
                {currentTx?.recommended_action || 'BLOCK & ESCALATE'}
              </div>
            </div>
          </div>
        </div>

        {/* Action Controls */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-200 dark:border-gray-800">
          <div className="flex items-center space-x-2">
            <button
              onClick={handleToggleFreeze}
              className={`flex items-center space-x-1.5 px-3 py-1.5 rounded-lg text-xs font-bold text-white transition ${
                isFrozen ? 'bg-emerald-600 hover:bg-emerald-700' : 'bg-red-600 hover:bg-red-700'
              }`}
            >
              {isFrozen ? <Unlock className="h-3.5 w-3.5" /> : <Lock className="h-3.5 w-3.5" />}
              <span>{isFrozen ? 'Unfreeze Account' : 'Freeze Account'}</span>
            </button>

            <button
              onClick={() => {
                if (currentTx?.transaction_id) {
                  setSelectedTxId(currentTx.transaction_id);
                  setActiveTab('investigation');
                }
              }}
              className="flex items-center space-x-1.5 px-3 py-1.5 bg-slate-800 hover:bg-slate-700 dark:bg-gray-800 dark:hover:bg-gray-700 text-white rounded-lg text-xs font-medium transition"
            >
              <span>Inspect Case</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="text-xs text-slate-500 dark:text-gray-400">
            Balance: <span className="font-mono font-bold text-slate-900 dark:text-white">₹{accountData.available_balance.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
          </div>
        </div>
      </div>

      {/* 3. Account Profile Quick Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Verification */}
        <div className="glass-panel p-4 rounded-xl space-y-2 text-xs">
          <div className="flex items-center space-x-1.5 font-bold text-slate-800 dark:text-slate-200 uppercase text-[11px]">
            <User className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
            <span>KYC & Identity</span>
          </div>
          <div className="space-y-1.5 text-slate-600 dark:text-gray-400">
            <div className="flex justify-between">
              <span>Holder:</span>
              <strong className="text-slate-800 dark:text-slate-200">{accountData.holder_name}</strong>
            </div>
            <div className="flex justify-between">
              <span>KYC Status:</span>
              <strong className="text-emerald-600 dark:text-emerald-400">{accountData.kyc_tier}</strong>
            </div>
            <div className="flex justify-between">
              <span>PAN:</span>
              <strong className="font-mono text-slate-800 dark:text-slate-200">{accountData.pan_cin}</strong>
            </div>
            <div className="flex justify-between">
              <span>Contact:</span>
              <strong className="font-mono text-slate-800 dark:text-slate-200">{accountData.holder_email}</strong>
            </div>
          </div>
        </div>

        {/* Financials */}
        <div className="glass-panel p-4 rounded-xl space-y-2 text-xs">
          <div className="flex items-center space-x-1.5 font-bold text-slate-800 dark:text-slate-200 uppercase text-[11px]">
            <CreditCard className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
            <span>Balances & Limits</span>
          </div>
          <div className="space-y-1.5 text-slate-600 dark:text-gray-400">
            <div className="flex justify-between">
              <span>Available:</span>
              <strong className="font-mono text-slate-900 dark:text-white">₹{accountData.available_balance.toLocaleString('en-IN')}</strong>
            </div>
            <div className="flex justify-between">
              <span>Monthly Avg:</span>
              <strong className="font-mono text-slate-800 dark:text-slate-200">₹{accountData.average_monthly_balance.toLocaleString('en-IN')}</strong>
            </div>
            <div className="flex justify-between">
              <span>Overdraft Limit:</span>
              <strong className="font-mono text-slate-800 dark:text-slate-200">₹{accountData.overdraft_limit.toLocaleString('en-IN')}</strong>
            </div>
            <div className="flex justify-between">
              <span>Normal Ticket:</span>
              <strong className="text-slate-800 dark:text-slate-200">₹2,450.00</strong>
            </div>
          </div>
        </div>

        {/* Compliance */}
        <div className="glass-panel p-4 rounded-xl space-y-2 text-xs">
          <div className="flex items-center space-x-1.5 font-bold text-slate-800 dark:text-slate-200 uppercase text-[11px]">
            <ShieldAlert className="h-3.5 w-3.5 text-red-600 dark:text-red-400" />
            <span>Compliance & AML</span>
          </div>
          <div className="space-y-1.5 text-slate-600 dark:text-gray-400">
            <div className="flex justify-between">
              <span>Risk Tier:</span>
              <strong className="text-red-600 dark:text-red-400 font-bold">{accountData.risk_rating}</strong>
            </div>
            <div className="flex justify-between">
              <span>Watchlist:</span>
              <strong className="text-amber-700 dark:text-amber-400">{accountData.aml_monitoring}</strong>
            </div>
            <div className="flex justify-between">
              <span>Filing:</span>
              <strong className="text-red-600 dark:text-red-400 font-mono">FORM SAR-F1</strong>
            </div>
            <div className="flex justify-between">
              <span>Trigger Tx:</span>
              <strong className="font-mono text-red-600 dark:text-red-400">₹{currentTx?.amount ? currentTx.amount.toLocaleString('en-IN') : '85,000'}</strong>
            </div>
          </div>
        </div>
      </div>

      {/* 4. Behavioral Signals (Concise Cards) */}
      <div>
        <div className="text-xs font-bold text-slate-900 dark:text-white uppercase mb-2">
          Behavioral Anomaly Signals
        </div>
        <div className="grid grid-cols-2 md:grid-cols-5 gap-3 text-xs">
          {/* Amount */}
          <div className="glass-panel p-3 rounded-xl border-l-4 border-l-red-500">
            <div className="text-[10px] text-slate-500 dark:text-gray-400 uppercase font-semibold">Amount Spike</div>
            <div className="text-sm font-bold text-red-600 dark:text-red-400 font-mono mt-0.5">
              ₹{currentTx?.amount ? currentTx.amount.toLocaleString('en-IN') : '85,000'}
            </div>
            <div className="text-[11px] text-slate-500 dark:text-gray-400 mt-1">
              +3,369% above normal (₹2,450)
            </div>
          </div>

          {/* Velocity */}
          <div className="glass-panel p-3 rounded-xl border-l-4 border-l-amber-500">
            <div className="text-[10px] text-slate-500 dark:text-gray-400 uppercase font-semibold">Velocity</div>
            <div className="text-sm font-bold text-amber-700 dark:text-amber-400 font-mono mt-0.5">
              6 tx / 15m
            </div>
            <div className="text-[11px] text-slate-500 dark:text-gray-400 mt-1">
              Normal: 2 tx / day
            </div>
          </div>

          {/* Location */}
          <div className="glass-panel p-3 rounded-xl border-l-4 border-l-blue-500">
            <div className="text-[10px] text-slate-500 dark:text-gray-400 uppercase font-semibold">Location</div>
            <div className="text-sm font-bold text-blue-700 dark:text-blue-400 font-mono mt-0.5 truncate">
              {currentTx?.location || 'Mumbai'}
            </div>
            <div className="text-[11px] text-slate-500 dark:text-gray-400 mt-1">
              Delhi → Mumbai in 42m
            </div>
          </div>

          {/* Device */}
          <div className="glass-panel p-3 rounded-xl border-l-4 border-l-purple-500">
            <div className="text-[10px] text-slate-500 dark:text-gray-400 uppercase font-semibold">Device</div>
            <div className="text-sm font-bold text-purple-700 dark:text-purple-400 font-mono mt-0.5 truncate" title={currentTx?.device_id}>
              {currentTx?.device_id || 'DEV-ANOM-9921'}
            </div>
            <div className="text-[11px] text-slate-500 dark:text-gray-400 mt-1">
              Unregistered terminal
            </div>
          </div>

          {/* Beneficiary */}
          <div className="glass-panel p-3 rounded-xl border-l-4 border-l-cyan-500 col-span-2 md:col-span-1">
            <div className="text-[10px] text-slate-500 dark:text-gray-400 uppercase font-semibold">Beneficiary</div>
            <div className="text-sm font-bold text-cyan-700 dark:text-cyan-400 font-mono mt-0.5 truncate" title={currentTx?.beneficiary_id}>
              {currentTx?.beneficiary_id || 'BENEFICIARY_4910'}
            </div>
            <div className="text-[11px] text-slate-500 dark:text-gray-400 mt-1">
              Flagged syndicate match
            </div>
          </div>
        </div>
      </div>

      {/* 5. Concise Risk Summary */}
      <div className="glass-panel p-3.5 rounded-xl border-l-4 border-l-indigo-600 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="flex items-center space-x-2">
          <ShieldAlert className="h-4 w-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
          <span className="text-slate-700 dark:text-gray-300">
            <strong className="text-slate-900 dark:text-white">Summary: </strong> 
            Sudden 3,369% ticket spike from unrecognized terminal with impossible geo-displacement. Possible account takeover (ATO).
          </span>
        </div>
        <span className="text-[11px] font-mono font-bold text-amber-700 dark:text-amber-400 whitespace-nowrap">
          ACTION: FREEZE & FILE SAR
        </span>
      </div>
    </div>
  );
}
