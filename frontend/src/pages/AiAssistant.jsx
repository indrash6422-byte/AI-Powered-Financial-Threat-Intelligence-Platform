import React, { useState, useEffect } from 'react';
import api from '../services/api';
import { 
  Bot, 
  Send, 
  User, 
  Sparkles, 
  BookOpen, 
  PlusCircle, 
  FileText, 
  CheckCircle2, 
  X, 
  UploadCloud, 
  ShieldCheck,
  ChevronRight,
  Database,
  Key,
  Sliders,
  Cpu,
  Layers,
  Activity,
  AlertTriangle,
  ArrowRight,
  ShieldAlert,
  ClipboardList
} from 'lucide-react';

export default function AiAssistant({ selectedTxId }) {
  const [query, setQuery] = useState('');
  const [provider, setProvider] = useState(() => localStorage.getItem('fc05_llm_provider') || 'local_rag');
  const [geminiKey, setGeminiKey] = useState(() => localStorage.getItem('fc05_gemini_api_key') || '');
  const [openaiKey, setOpenaiKey] = useState(() => localStorage.getItem('fc05_openai_api_key') || '');
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [showPipelineDetails, setShowPipelineDetails] = useState(true);

  const [messages, setMessages] = useState([
    {
      role: 'assistant',
      text: (
        "Hello! I am your AI Banking Safety and Compliance Assistant.\n\n" +
        "I can help explain why a payment was stopped, look up Reserve Bank of India (RBI) safety rules, or guide you through what steps to take next.\n\n" +
        "How can I help you today?"
      ),
      model_used: 'AI Safety Advisor',
      citations: [
        'RBI Fraud Directions 2024',
        'Bank Transaction Safety Rules',
        'Past Fraud Case Studies'
      ],
      ai_report: {
        reason: "Why this was flagged: The transfer amount was much larger than usual (over 5 times the customer's average), sent rapidly within 5 minutes, and originated from an unrecognized phone.",
        evidence: "What we checked: Matches Reserve Bank of India (RBI) early warning requirements and bank safety thresholds for sudden spending jumps.",
        action: "Recommended next steps: Pause the transfer temporarily, send an SMS/call to verify with the customer, and request secondary confirmation before releasing funds."
      }
    }
  ]);
  const [loading, setLoading] = useState(false);

  // RAG Document Management State
  const [showDocModal, setShowDocModal] = useState(false);
  const [ragDocs, setRagDocs] = useState([]);
  const [docLoading, setDocLoading] = useState(false);
  const [docSuccess, setDocSuccess] = useState('');
  const [docError, setDocError] = useState('');

  // New Document Form
  const [newDocFilename, setNewDocFilename] = useState('');
  const [newDocCategory, setNewDocCategory] = useState('regulatory_compliance');
  const [newDocContent, setNewDocContent] = useState('');
  const [submittingDoc, setSubmittingDoc] = useState(false);

  const fetchRagDocs = async () => {
    setDocLoading(true);
    try {
      const res = await api.get('/ai/documents');
      setRagDocs(res.data || []);
    } catch (err) {
      console.error('Failed to load RAG documents:', err);
    } finally {
      setDocLoading(false);
    }
  };

  useEffect(() => {
    fetchRagDocs();
  }, []);

  const saveSettings = (e) => {
    e.preventDefault();
    localStorage.setItem('fc05_llm_provider', provider);
    localStorage.setItem('fc05_gemini_api_key', geminiKey.trim());
    localStorage.setItem('fc05_openai_api_key', openaiKey.trim());
    setShowSettingsModal(false);
  };

  const sampleQuestions = [
    `Investigate Transaction TX-${selectedTxId || 1}: Full SHAP & FAISS RAG Pipeline`,
    `DemoBank Rules BM-001 & BM-002: Velocity & Amount Thresholds`,
    `RBI 2022: Unsolicited Cards, Activation & Overlimit Consent`,
    `PMLA 2005: Manner of Receiving Records Authenticated Outside India`,
    `RBI Fraud Directions 2024: Show Cause Notice 21-day timeline & EWS`,
    `RBI KYC 2025: Periodic Updation (Re-KYC) & Small Accounts`
  ];

  const handleSend = async (questionText) => {
    const textToSend = questionText || query;
    if (!textToSend.trim()) return;

    const userMessage = { role: 'user', text: textToSend };
    setMessages(prev => [...prev, userMessage]);
    setQuery('');
    setLoading(true);

    let activeKey = '';
    if (provider === 'gemini') activeKey = geminiKey.trim();
    if (provider === 'openai') activeKey = openaiKey.trim();

    // Determine if question is transaction-specific
    const isTxQuery = /\b(tx[-_]?\d+|transaction|incident|flagged|why\s+was|evaluate|investigate\s+tx)\b/i.test(textToSend);
    const txIdToSend = isTxQuery ? (selectedTxId || 1) : (selectedTxId || null);

    try {
      const res = await api.post('/ai/investigate', {
        query: textToSend,
        transaction_id: txIdToSend,
        provider: provider,
        api_key: activeKey || null
      });

      const assistantMessage = {
        role: 'assistant',
        text: res.data.response,
        facts: res.data.facts,
        citations: res.data.citations,
        model_used: res.data.model_used || 'Grounded RAG Synthesizer (FAISS + Regulatory Corpus)',
        risk_score: res.data.risk_score,
        shap_factors: res.data.shap_factors,
        rag_query: res.data.rag_query,
        retrieved_evidence: res.data.retrieved_evidence,
        ai_report: res.data.ai_report
      };
      setMessages(prev => [...prev, assistantMessage]);
    } catch (err) {
      setMessages(prev => [
        ...prev,
        {
          role: 'assistant',
          text: 'Error processing inquiry: ' + (err.response?.data?.detail || err.message),
          citations: [],
          model_used: 'Error'
        }
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleAddDocument = async (e) => {
    e.preventDefault();
    if (!newDocFilename.trim() || !newDocContent.trim()) {
      setDocError('Please provide both a document name and markdown content.');
      return;
    }

    setSubmittingDoc(true);
    setDocError('');
    setDocSuccess('');

    try {
      const res = await api.post('/ai/documents', {
        filename: newDocFilename.trim(),
        category: newDocCategory,
        content: newDocContent.trim()
      });

      setDocSuccess(res.data.message || 'Document successfully added and indexed into RAG knowledge base!');
      setNewDocFilename('');
      setNewDocContent('');
      fetchRagDocs();
      setTimeout(() => setDocSuccess(''), 6000);
    } catch (err) {
      setDocError(err.response?.data?.detail || 'Failed to add document.');
    } finally {
      setSubmittingDoc(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Header with Model Controls & RAG Knowledge CTA */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white tracking-tight flex items-center space-x-2">
            <span>Banking Safety & Compliance AI</span>
            <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-blue-100 text-blue-700 dark:bg-blue-900/60 dark:text-blue-300 border border-blue-200 dark:border-blue-700/50">
              Smart Knowledge Base
            </span>
          </h1>
          <p className="text-xs text-slate-500 dark:text-gray-400 mt-0.5">
            Instant answers combining bank guidelines, Reserve Bank of India (RBI) safety rules, and transaction history
          </p>
        </div>

        <div className="flex items-center space-x-2 shrink-0">
          {/* Active Model Pill */}
          <button
            onClick={() => setShowSettingsModal(true)}
            className="flex items-center space-x-1.5 px-3 py-1.5 bg-slate-100 dark:bg-gray-800 hover:bg-slate-200 dark:hover:bg-gray-700 text-slate-700 dark:text-gray-200 rounded-lg text-xs font-medium border border-slate-300 dark:border-gray-700 transition shadow-xs"
            title="Configure LLM Provider and API Keys"
          >
            <Cpu className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
            <span className="font-semibold">
              {provider === 'gemini' ? 'Google Gemini' : provider === 'openai' ? 'OpenAI GPT' : 'Local FAISS+SHAP'}
            </span>
            <Sliders className="h-3 w-3 text-slate-400 ml-1" />
          </button>

          {/* RAG Docs Button */}
          <button
            onClick={() => {
              setShowDocModal(true);
              fetchRagDocs();
            }}
            className="flex items-center space-x-2 px-3 py-1.5 bg-blue-700 hover:bg-blue-800 text-white rounded-lg text-xs font-semibold shadow-sm transition"
          >
            <Database className="h-4 w-4 text-blue-200" />
            <span>RAG Docs ({ragDocs.length})</span>
          </button>
        </div>
      </div>

      {/* RAG Workflow Architecture Breadcrumb Card */}
      {showPipelineDetails && (
        <div className="p-3.5 bg-slate-900 text-white rounded-2xl shadow-sm border border-slate-800 text-xs">
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center space-x-2 font-mono font-bold text-blue-400 text-[11px]">
              <Activity className="h-4 w-4 text-emerald-400" />
              <span>ACTIVE RAG WORKFLOW PIPELINE</span>
            </div>
            <button 
              onClick={() => setShowPipelineDetails(false)}
              className="text-[10px] text-slate-400 hover:text-white"
            >
              Hide
            </button>
          </div>
          
          {/* Workflow Chain */}
          <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10px]">
            <span className="px-2 py-1 bg-slate-800 rounded text-slate-300 font-semibold">TRANSACTION</span>
            <ArrowRight className="h-3 w-3 text-slate-500 shrink-0" />
            <span className="px-2 py-1 bg-slate-800 rounded text-slate-300 font-semibold">FRAUD ENGINE</span>
            <ArrowRight className="h-3 w-3 text-slate-500 shrink-0" />
            <span className="px-2 py-1 bg-rose-950/80 border border-rose-800/60 text-rose-300 font-bold rounded">Risk Score: 94</span>
            <ArrowRight className="h-3 w-3 text-slate-500 shrink-0" />
            <span className="px-2 py-1 bg-purple-950/80 border border-purple-800/60 text-purple-300 font-bold rounded">SHAP Risk Factors</span>
            <ArrowRight className="h-3 w-3 text-slate-500 shrink-0" />
            <span className="px-2 py-1 bg-blue-950/80 border border-blue-800/60 text-blue-300 font-bold rounded">RAG QUERY</span>
            <ArrowRight className="h-3 w-3 text-slate-500 shrink-0" />
            <span className="px-2 py-1 bg-indigo-950/80 border border-indigo-800/60 text-indigo-300 font-bold rounded">
              FAISS Vector DB [RBI | Bank Rules | Cases]
            </span>
            <ArrowRight className="h-3 w-3 text-slate-500 shrink-0" />
            <span className="px-2 py-1 bg-amber-950/80 border border-amber-800/60 text-amber-300 font-bold rounded">Retrieved Evidence</span>
            <ArrowRight className="h-3 w-3 text-slate-500 shrink-0" />
            <span className="px-2 py-1 bg-cyan-950/80 border border-cyan-800/60 text-cyan-300 font-bold rounded">LLM</span>
            <ArrowRight className="h-3 w-3 text-slate-500 shrink-0" />
            <span className="px-2 py-1 bg-emerald-950/80 border border-emerald-800/60 text-emerald-300 font-bold rounded">
              Report [Reason | Evidence | Action]
            </span>
          </div>
        </div>
      )}

      {/* Suggested Inquiries grounded in RAG */}
      <div className="flex flex-wrap gap-2">
        {sampleQuestions.map((q, i) => (
          <button
            key={i}
            onClick={() => handleSend(q)}
            className="text-xs bg-white dark:bg-gray-900/90 hover:bg-slate-50 dark:hover:bg-gray-800 text-blue-700 dark:text-blue-300 border border-slate-200 dark:border-gray-800 px-3 py-1.5 rounded-lg transition flex items-center space-x-1.5 shadow-xs"
          >
            <Sparkles className="h-3 w-3 text-blue-600 dark:text-blue-400 shrink-0" />
            <span className="truncate max-w-sm">{q}</span>
          </button>
        ))}
      </div>

      {/* Chat Container */}
      <div className="glass-panel rounded-2xl flex flex-col h-[600px] overflow-hidden shadow-sm">
        {/* Messages View */}
        <div className="flex-1 p-5 overflow-y-auto space-y-4">
          {messages.map((m, idx) => {
            const isBot = m.role === 'assistant';
            return (
              <div key={idx} className={`flex items-start space-x-3 ${isBot ? '' : 'flex-row-reverse space-x-reverse'}`}>
                <div className={`p-2 rounded-xl shrink-0 ${isBot ? 'bg-blue-100 dark:bg-blue-600/20 text-blue-700 dark:text-blue-400 border border-blue-200 dark:border-blue-500/30' : 'bg-slate-200 dark:bg-gray-800 text-slate-700 dark:text-gray-300'}`}>
                  {isBot ? <Bot className="h-5 w-5" /> : <User className="h-5 w-5" />}
                </div>

                <div className={`max-w-[88%] rounded-2xl p-4 text-xs leading-relaxed ${
                  isBot 
                    ? 'bg-slate-100/95 dark:bg-gray-900/95 border border-slate-200 dark:border-gray-800 text-slate-800 dark:text-gray-200 shadow-xs' 
                    : 'bg-blue-700 text-white shadow-sm'
                }`}>
                  {/* Model badge for assistant */}
                  {isBot && m.model_used && (
                    <div className="mb-3 pb-2 border-b border-slate-200 dark:border-gray-800 flex items-center justify-between text-[10px] text-slate-500 dark:text-gray-400">
                      <span className="flex items-center space-x-1">
                        <Cpu className="h-3 w-3 text-blue-600 dark:text-blue-400" />
                        <span className="font-semibold text-slate-700 dark:text-gray-300">{m.model_used}</span>
                      </span>
                      {m.risk_score && (
                        <span className="font-mono text-[10px] bg-rose-100 text-rose-800 dark:bg-rose-950/80 dark:text-rose-300 font-bold px-2 py-0.5 rounded">
                          Risk Score: {m.risk_score}/100
                        </span>
                      )}
                    </div>
                  )}

                  {/* Tripartite AI Investigation Report Cards: Reason | Evidence | Action */}
                  {isBot && m.ai_report ? (
                    <div className="space-y-3.5">
                      {/* 1. REASON */}
                      <div className="p-3.5 rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50/70 dark:bg-rose-950/20 text-slate-900 dark:text-gray-200 space-y-2">
                        <div className="flex items-center space-x-2">
                          <span className="text-[10px] font-bold tracking-wider uppercase px-2 py-0.5 rounded bg-rose-600 text-white">
                            1. WHY THIS HAPPENED
                          </span>
                          <span className="font-bold text-xs text-rose-950 dark:text-rose-200">
                            Key Reasons & Signals
                          </span>
                        </div>
                        <div className="whitespace-pre-wrap text-[11px] leading-relaxed">
                          {m.ai_report.reason}
                        </div>

                        {/* SHAP Factor Chips */}
                        {m.shap_factors && m.shap_factors.length > 0 && (
                          <div className="pt-2 border-t border-rose-200/60 dark:border-rose-900/40 flex flex-wrap gap-1.5">
                            {m.shap_factors.slice(0, 4).map((sf, sfi) => (
                              <span 
                                key={sfi}
                                className="text-[10px] px-2 py-0.5 rounded bg-white dark:bg-gray-900 border border-rose-300 dark:border-rose-800 text-rose-800 dark:text-rose-300"
                              >
                                {sf.description || sf.feature}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>

                      {/* 2. EVIDENCE */}
                      <div className="p-3.5 rounded-xl border border-blue-200 dark:border-blue-900/60 bg-blue-50/70 dark:bg-blue-950/20 text-slate-900 dark:text-gray-200 space-y-2">
                        <div className="flex items-center space-x-2">
                          <span className="text-[10px] font-bold tracking-wider uppercase px-2 py-0.5 rounded bg-blue-700 text-white">
                            2. WHAT WE CHECKED
                          </span>
                          <span className="font-bold text-xs text-blue-950 dark:text-blue-200">
                            Verified Facts & Bank Rules
                          </span>
                        </div>
                        <div className="whitespace-pre-wrap text-[11px] leading-relaxed">
                          {m.ai_report.evidence}
                        </div>
                      </div>

                      {/* 3. ACTION */}
                      <div className="p-3.5 rounded-xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/70 dark:bg-emerald-950/20 text-slate-900 dark:text-gray-200 space-y-2">
                        <div className="flex items-center space-x-2">
                          <span className="text-[10px] font-bold tracking-wider uppercase px-2 py-0.5 rounded bg-emerald-700 text-white">
                            3. RECOMMENDED NEXT STEPS
                          </span>
                          <span className="font-bold text-xs text-emerald-950 dark:text-emerald-200">
                            Clear Actions to Protect the Account
                          </span>
                        </div>
                        <div className="whitespace-pre-wrap text-[11px] leading-relaxed">
                          {m.ai_report.action}
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="whitespace-pre-wrap">{m.text}</div>
                  )}

                  {/* Citations from RAG Knowledge Base */}
                  {m.citations && m.citations.length > 0 && (
                    <div className="mt-3.5 pt-2.5 border-t border-slate-200 dark:border-gray-800 space-y-1">
                      <div className="flex items-center space-x-1.5 text-[10px] font-bold text-blue-700 dark:text-blue-400">
                        <BookOpen className="h-3.5 w-3.5" />
                        <span>FAISS Retrieved Evidence Across RBI, Bank Rules & Cases ({m.citations.length}):</span>
                      </div>
                      <div className="flex flex-wrap gap-1 mt-1">
                        {m.citations.map((c, ci) => (
                          <span 
                            key={ci} 
                            className="inline-flex items-center text-[10px] bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-900 px-2 py-0.5 rounded font-mono"
                          >
                            {c}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            );
          })}

          {loading && (
            <div className="flex items-center space-x-3 text-xs text-blue-700 dark:text-blue-400 font-medium">
              <Bot className="h-5 w-5 animate-pulse text-blue-600 dark:text-blue-400" />
              <span>Executing FAISS Vector DB search across RBI, Bank Rules & Cases...</span>
            </div>
          )}
        </div>

        {/* Input Bar */}
        <div className="p-4 border-t border-slate-200 dark:border-gray-800 bg-slate-50/80 dark:bg-gray-950/60">
          <form onSubmit={(e) => { e.preventDefault(); handleSend(); }} className="flex items-center space-x-3">
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={`Ask any compliance or forensic question referencing our RAG knowledge...`}
              className="flex-1 bg-white dark:bg-gray-900 border border-slate-300 dark:border-gray-800 rounded-xl px-4 py-2.5 text-xs text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-gray-500 focus:outline-none focus:border-blue-500 shadow-sm"
            />
            <button
              type="submit"
              disabled={loading || !query.trim()}
              className="px-4 py-2.5 bg-blue-700 hover:bg-blue-800 disabled:opacity-40 text-white rounded-xl text-xs font-medium transition flex items-center space-x-1.5 shadow-sm"
            >
              <span>Submit</span>
              <Send className="h-3.5 w-3.5" />
            </button>
          </form>
        </div>
      </div>

      {/* Model & API Key Settings Modal */}
      {showSettingsModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="glass-panel w-full max-w-md rounded-2xl shadow-2xl overflow-hidden bg-white dark:bg-[#0B0F19] border border-slate-200 dark:border-gray-800">
            <div className="p-4 border-b border-slate-200 dark:border-gray-800 flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <Key className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                <h2 className="text-sm font-bold text-slate-900 dark:text-white">LLM Provider & RAG Configuration</h2>
              </div>
              <button
                onClick={() => setShowSettingsModal(false)}
                className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-gray-800 text-slate-500 dark:text-gray-400 transition"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={saveSettings} className="p-5 space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 dark:text-gray-300 mb-1">
                  Inference Engine
                </label>
                <select
                  value={provider}
                  onChange={(e) => setProvider(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-gray-900 border border-slate-300 dark:border-gray-700 rounded-lg px-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-blue-500 font-medium"
                >
                  <option value="local_rag">Grounded RAG Neural Synthesizer (Local FAISS + SHAP)</option>
                  <option value="gemini">Google Gemini 1.5 Flash (Direct Cloud LLM with RAG Context)</option>
                  <option value="openai">OpenAI GPT-4o-mini (Direct Cloud LLM with RAG Context)</option>
                </select>
                <p className="text-[11px] text-slate-500 dark:text-gray-400 mt-1">
                  {provider === 'local_rag' 
                    ? 'Executes the FAISS vector search across RBI, Bank Rules, and Cases, combined with SHAP feature attribution.' 
                    : provider === 'gemini'
                    ? 'Calls Google Gemini 1.5 Flash with the retrieved FAISS evidence in the prompt context.'
                    : 'Calls OpenAI GPT-4o-mini with the retrieved FAISS evidence in the prompt context.'}
                </p>
              </div>

              {provider === 'gemini' && (
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-gray-300 mb-1">
                    Google Gemini API Key
                  </label>
                  <input
                    type="password"
                    value={geminiKey}
                    onChange={(e) => setGeminiKey(e.target.value)}
                    placeholder="AIzaSy..."
                    className="w-full bg-slate-50 dark:bg-gray-900 border border-slate-300 dark:border-gray-700 rounded-lg px-3 py-2 text-xs font-mono text-slate-900 dark:text-white focus:outline-none focus:border-blue-500"
                  />
                </div>
              )}

              {provider === 'openai' && (
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-gray-300 mb-1">
                    OpenAI API Key
                  </label>
                  <input
                    type="password"
                    value={openaiKey}
                    onChange={(e) => setOpenaiKey(e.target.value)}
                    placeholder="sk-..."
                    className="w-full bg-slate-50 dark:bg-gray-900 border border-slate-300 dark:border-gray-700 rounded-lg px-3 py-2 text-xs font-mono text-slate-900 dark:text-white focus:outline-none focus:border-blue-500"
                  />
                </div>
              )}

              <div className="p-3 bg-blue-50 dark:bg-blue-950/40 rounded-xl border border-blue-200 dark:border-blue-900 text-[11px] text-blue-800 dark:text-blue-300 flex items-start space-x-2">
                <ShieldCheck className="h-4 w-4 shrink-0 text-blue-600 dark:text-blue-400 mt-0.5" />
                <span>
                  Every response is grounded strictly in the 15 regulatory and operational documents across RBI Directives, Bank Rules, and Historical Cases.
                </span>
              </div>

              <div className="flex justify-end space-x-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowSettingsModal(false)}
                  className="px-3 py-1.5 text-xs text-slate-600 dark:text-gray-400 hover:text-slate-900 dark:hover:text-white transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-blue-700 hover:bg-blue-800 text-white rounded-lg text-xs font-semibold shadow-sm transition"
                >
                  Save Configuration
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* RAG Knowledge Base Management Modal */}
      {showDocModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="glass-panel w-full max-w-3xl rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh] bg-white dark:bg-[#0B0F19] border border-slate-200 dark:border-gray-800">
            <div className="p-4 border-b border-slate-200 dark:border-gray-800 flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <Database className="h-5 w-5 text-blue-600 dark:text-blue-400" />
                <h2 className="text-base font-bold text-slate-900 dark:text-white">FAISS Vector DB Documents</h2>
                <span className="text-[11px] px-2 py-0.5 rounded bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300 font-bold">
                  {ragDocs.length} Indexed
                </span>
              </div>
              <button
                onClick={() => setShowDocModal(false)}
                className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-gray-800 text-slate-500 dark:text-gray-400 transition"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-5">
              {docSuccess && (
                <div className="p-3 rounded-xl bg-emerald-50 text-emerald-900 border border-emerald-200 dark:bg-emerald-950/80 dark:text-emerald-200 dark:border-emerald-800 text-xs flex items-center space-x-2 shadow-xs">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                  <span className="font-semibold">{docSuccess}</span>
                </div>
              )}
              {docError && (
                <div className="p-3 rounded-xl bg-red-50 text-red-900 border border-red-200 dark:bg-red-950/80 dark:text-red-200 dark:border-red-800 text-xs flex items-center space-x-2 shadow-xs">
                  <span className="font-semibold">{docError}</span>
                </div>
              )}

              <div>
                <h3 className="text-xs font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wider mb-2.5">
                  Currently Indexed Documents ({ragDocs.length})
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {ragDocs.map((doc, idx) => (
                    <div
                      key={idx}
                      className="p-3 rounded-xl border border-slate-200 dark:border-gray-800 bg-slate-50/70 dark:bg-gray-900/60 text-xs space-y-1 hover:border-blue-400 dark:hover:border-blue-600 transition"
                    >
                      <div className="flex items-center space-x-1.5 font-semibold text-slate-900 dark:text-white">
                        <FileText className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400 shrink-0" />
                        <span className="truncate">{doc.title}</span>
                      </div>
                      <div className="flex items-center justify-between text-[10px] text-slate-500 dark:text-gray-400 font-mono">
                        <span className="truncate">{doc.path}</span>
                        <span>{(doc.size_bytes / 1024).toFixed(1)} KB</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="pt-4 border-t border-slate-200 dark:border-gray-800">
                <h3 className="text-xs font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wider mb-2.5 flex items-center space-x-1.5">
                  <PlusCircle className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                  <span>Add New RAG Document to Knowledge Base</span>
                </h3>

                <form onSubmit={handleAddDocument} className="space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 dark:text-gray-300 mb-1">
                        Document Filename (e.g. internal_fraud_policy.md)
                      </label>
                      <input
                        type="text"
                        required
                        value={newDocFilename}
                        onChange={(e) => setNewDocFilename(e.target.value)}
                        placeholder="e.g. upi_chargeback_protocol.md"
                        className="w-full bg-white dark:bg-gray-900 border border-slate-300 dark:border-gray-700 rounded-lg px-3 py-1.5 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-blue-500 font-mono"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 dark:text-gray-300 mb-1">
                        Category Directory
                      </label>
                      <select
                        value={newDocCategory}
                        onChange={(e) => setNewDocCategory(e.target.value)}
                        className="w-full bg-white dark:bg-gray-900 border border-slate-300 dark:border-gray-700 rounded-lg px-3 py-1.5 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-blue-500 font-medium"
                      >
                        <option value="regulatory_compliance">Regulatory Compliance (RBI / PMLA / FATF)</option>
                        <option value="fraud_guidelines">Fraud Guidelines & Typologies</option>
                        <option value="investigation_procedures">Investigation Procedures & Protocols</option>
                        <option value="security_guidelines">Security Guidelines & Policies</option>
                        <option value="custom_guidelines">Custom Bank SOPs</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 dark:text-gray-300 mb-1">
                      Markdown Content (use ## for section headers)
                    </label>
                    <textarea
                      required
                      rows={8}
                      value={newDocContent}
                      onChange={(e) => setNewDocContent(e.target.value)}
                      placeholder="# Document Title&#10;&#10;## Section 1: Overview&#10;Describe the policy guidelines...&#10;&#10;## Section 2: Escalation Steps&#10;List specific operational rules..."
                      className="w-full bg-white dark:bg-gray-900 border border-slate-300 dark:border-gray-700 rounded-lg p-3 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-blue-500 font-mono leading-relaxed"
                    />
                  </div>

                  <div className="flex justify-end space-x-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setShowDocModal(false)}
                      className="px-3 py-1.5 text-xs text-slate-600 dark:text-gray-400 hover:text-slate-900 dark:hover:text-white transition"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={submittingDoc}
                      className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold transition shadow-sm flex items-center space-x-1.5 disabled:opacity-50"
                    >
                      <UploadCloud className="h-4 w-4" />
                      <span>{submittingDoc ? 'Ingesting & Indexing...' : 'Save & Index Document'}</span>
                    </button>
                  </div>
                </form>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
