import React, { useState } from 'react';
import api from '../services/api';
import { SlidersHorizontal, ShieldCheck, AlertTriangle, CheckCircle2, ChevronDown, ChevronUp } from 'lucide-react';

export default function DemoToolbar({ onScenarioTriggered }) {
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const [isOpen, setIsOpen] = useState(false);

  const showToast = (type, message) => {
    setFeedback({ type, message });
    setTimeout(() => setFeedback(null), 6000);
  };

  const handleGenerateNormal = async () => {
    setLoading(true);
    try {
      const res = await api.post('/demo/generate-normal');
      showToast('success', `Simulated Standard Transaction: ₹${res.data.amount.toLocaleString('en-IN', { minimumFractionDigits: 2 })} (Risk Score: ${res.data.risk_score} — Approved)`);
      if (onScenarioTriggered) onScenarioTriggered();
    } catch (err) {
      showToast('error', 'Simulation error: ' + (err.response?.data?.detail || err.message));
    } finally {
      setLoading(false);
    }
  };

  const handleGenerateSuspicious85k = async () => {
    setLoading(true);
    try {
      const res = await api.post('/demo/generate-suspicious-85k');
      showToast('warning', `High-Risk Incident Injected: ₹${res.data.amount.toLocaleString('en-IN', { minimumFractionDigits: 2 })} — Intercepted with Risk Score ${res.data.risk_score}/100. Alert #${res.data.alert_id} raised.`);
      if (onScenarioTriggered) onScenarioTriggered();
    } catch (err) {
      showToast('error', 'Simulation error: ' + (err.response?.data?.detail || err.message));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bg-slate-100/90 dark:bg-gray-900/90 border-b border-slate-200 dark:border-gray-800 transition-colors duration-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-1.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          {/* Title & Toggle */}
          <div className="flex items-center space-x-2">
            <SlidersHorizontal className="h-3.5 w-3.5 text-slate-500 dark:text-gray-400" />
            <button
              onClick={() => setIsOpen(!isOpen)}
              className="text-xs font-semibold text-slate-700 dark:text-slate-300 hover:text-blue-700 dark:hover:text-blue-400 flex items-center space-x-1 transition"
            >
              <span>Transaction Simulation Console</span>
              {isOpen ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
            </button>
            <span className="text-[10px] px-1.5 py-0.2 rounded bg-slate-200 dark:bg-gray-800 text-slate-600 dark:text-gray-400 font-mono">
              SANDBOX
            </span>
          </div>

          {/* Action Buttons (Visible when expanded) */}
          {isOpen && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={handleGenerateNormal}
                disabled={loading}
                className="flex items-center space-x-1.5 px-2.5 py-1 bg-white hover:bg-slate-50 dark:bg-gray-800 dark:hover:bg-gray-700 text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-gray-700 rounded-md text-xs font-medium transition shadow-xs"
              >
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                <span>Simulate Standard Tx</span>
              </button>

              <button
                onClick={handleGenerateSuspicious85k}
                disabled={loading}
                className="flex items-center space-x-1.5 px-2.5 py-1 bg-red-50 hover:bg-red-100 dark:bg-red-950/50 dark:hover:bg-red-900/60 text-red-700 dark:text-red-300 border border-red-300 dark:border-red-800 rounded-md text-xs font-semibold transition shadow-xs"
              >
                <AlertTriangle className="h-3.5 w-3.5 text-red-600 dark:text-red-400" />
                <span>Simulate ₹85,000 Suspicious Tx</span>
              </button>
            </div>
          )}
        </div>

        {/* Feedback Message */}
        {feedback && (
          <div className={`mt-2 py-1.5 px-3 rounded text-xs flex items-center space-x-2 transition ${
            feedback.type === 'success' ? 'bg-emerald-50 text-emerald-900 border border-emerald-300 dark:bg-emerald-900/90 dark:text-emerald-100 dark:border-emerald-700' :
            feedback.type === 'warning' ? 'bg-amber-50 text-amber-900 border border-amber-300 dark:bg-amber-900/90 dark:text-amber-100 dark:border-amber-700 font-medium' :
            'bg-rose-50 text-rose-900 border border-rose-300 dark:bg-rose-950/90 dark:text-rose-100 dark:border-rose-800'
          }`}>
            {feedback.type === 'success' ? <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" /> : <AlertTriangle className="h-3.5 w-3.5 shrink-0" />}
            <span>{feedback.message}</span>
          </div>
        )}
      </div>
    </div>
  );
}
