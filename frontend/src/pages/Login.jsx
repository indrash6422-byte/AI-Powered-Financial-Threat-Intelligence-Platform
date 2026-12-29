import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { 
  ShieldCheck, 
  Mail, 
  Key, 
  ArrowRight, 
  AlertCircle, 
  Sun, 
  Moon, 
  Lock, 
  ArrowLeft, 
  Check, 
  Fingerprint, 
  ScanFace, 
  CheckCircle2
} from 'lucide-react';

export default function Login() {
  const { login, verifyMfa, mfaChallenge, clearMfaChallenge, loading, error, demoFastLogin } = useAuth();
  const { isDark, toggleTheme } = useTheme();

  // Active view: 'form' (standard 2-step) | 'fingerprint' | 'facelock'
  const [activeView, setActiveView] = useState('form');

  // Input credentials
  const [email, setEmail] = useState('analyst@finsecure.com');
  const [password, setPassword] = useState('AnalystPass123!');
  const [mfaCode, setMfaCode] = useState('123456');
  const [localError, setLocalError] = useState('');

  // Biometric animation state
  const [bioState, setBioState] = useState('idle'); // 'idle' | 'scanning' | 'success' | 'error'
  const [bioMessage, setBioMessage] = useState('');

  // Step 1: Submit Email and Password
  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    setLocalError('');
    try {
      await login(email, password);
    } catch (err) {
      setLocalError(err.message || 'Incorrect email or password. Please try again.');
    }
  };

  // Step 2: Submit 2-Step Authentication Code
  const handleMfaSubmit = async (e) => {
    e.preventDefault();
    setLocalError('');
    try {
      await verifyMfa(mfaChallenge.email, mfaCode);
    } catch (err) {
      setLocalError(err.message || 'Invalid code. Please try again.');
    }
  };

  // Back to Step 1
  const handleBackToStep1 = () => {
    setLocalError('');
    clearMfaChallenge();
    setActiveView('form');
  };

  // Open Biometric View
  const openBiometric = (type) => {
    setLocalError('');
    setActiveView(type);
    setBioState('idle');
    setBioMessage(type === 'fingerprint' ? 'Tap the sensor to scan' : 'Tap the frame to start face scan');
  };

  // Trigger Biometric Scan
  const triggerBiometricScan = (type) => {
    if (bioState === 'scanning' || bioState === 'success') return;
    setLocalError('');
    setBioState('scanning');
    setBioMessage(type === 'fingerprint' ? 'Scanning fingerprint...' : 'Scanning facial geometry...');

    setTimeout(() => {
      setBioMessage(type === 'fingerprint' ? 'Fingerprint matched!' : 'Face recognized: Indrash');
      
      setTimeout(async () => {
        setBioState('success');
        setBioMessage('Identity Verified! Signing in...');
        try {
          if (mfaChallenge) {
            await verifyMfa(mfaChallenge.email, '123456');
          } else {
            await demoFastLogin('FRAUD_ANALYST');
          }
        } catch (err) {
          setBioState('error');
          setLocalError(err.message || 'Biometric login failed. Please use your password.');
        }
      }, 600);
    }, 900);
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#0B0F19] text-slate-900 dark:text-slate-100 flex items-center justify-center p-4 relative transition-colors duration-200">
      {/* Top right theme toggle */}
      <div className="absolute top-4 right-4 z-20">
        <button
          onClick={toggleTheme}
          title={`Switch to ${isDark ? 'Light' : 'Dark'} Mode`}
          className="p-2 rounded-xl border border-slate-200 dark:border-gray-800 bg-white dark:bg-gray-900 text-slate-700 dark:text-amber-400 shadow-sm transition hover:scale-105"
        >
          {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
        </button>
      </div>

      <div className="w-full max-w-sm relative z-10">
        {/* Brand Header */}
        <div className="text-center mb-5">
          <div className="inline-flex p-3 rounded-2xl bg-blue-600 text-white shadow-md shadow-blue-500/20 mb-2.5">
            <ShieldCheck className="h-7 w-7" />
          </div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">FinSecure Bank</h1>
          <p className="text-xs text-slate-500 dark:text-gray-400 mt-0.5">Sign in to your account</p>
        </div>

        {/* Main Card */}
        <div className="bg-white dark:bg-gray-900/90 border border-slate-200 dark:border-gray-800 rounded-2xl p-6 shadow-xl space-y-4">
          {/* Feedback messages */}
          {(localError || error) && (
            <div className="p-3 rounded-xl bg-red-50 text-red-700 border border-red-200 dark:bg-red-950/60 dark:border-red-900 dark:text-red-300 text-xs flex items-center space-x-2">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{localError || error}</span>
            </div>
          )}

          {/* ========================================================= */}
          {/* VIEW 1: FINGERPRINT VIEW                                  */}
          {/* ========================================================= */}
          {activeView === 'fingerprint' && (
            <div className="text-center py-2 space-y-5">
              <div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-white">Fingerprint Sign In</h2>
                <p className="text-xs text-slate-500 dark:text-gray-400 mt-0.5">
                  Touch sensor to sign in as Indrash (Fraud Analyst)
                </p>
              </div>

              {/* Fingerprint Sensor Button */}
              <div className="flex justify-center">
                <button
                  type="button"
                  onClick={() => triggerBiometricScan('fingerprint')}
                  disabled={bioState === 'scanning' || bioState === 'success'}
                  className={`relative p-7 rounded-3xl transition-all duration-300 transform active:scale-95 ${
                    bioState === 'success'
                      ? 'bg-emerald-500 text-white shadow-lg shadow-emerald-500/30'
                      : bioState === 'scanning'
                      ? 'bg-blue-600 text-white shadow-xl shadow-blue-500/40 scale-105'
                      : 'bg-slate-100 hover:bg-slate-200 dark:bg-gray-800 dark:hover:bg-gray-750 text-blue-600 dark:text-blue-400 border border-slate-300 dark:border-gray-700'
                  }`}
                >
                  {bioState === 'success' ? (
                    <CheckCircle2 className="h-16 w-16 animate-bounce" />
                  ) : (
                    <Fingerprint className={`h-16 w-16 ${bioState === 'scanning' ? 'animate-pulse' : ''}`} />
                  )}

                  {bioState === 'scanning' && (
                    <span className="absolute inset-0 rounded-3xl border-2 border-blue-400 animate-ping opacity-75"></span>
                  )}
                </button>
              </div>

              {/* Status Message */}
              <div className="min-h-[20px]">
                <p className={`text-xs font-medium ${
                  bioState === 'success' 
                    ? 'text-emerald-600 dark:text-emerald-400 font-semibold' 
                    : bioState === 'scanning'
                    ? 'text-blue-600 dark:text-blue-400'
                    : 'text-slate-500 dark:text-gray-400'
                }`}>
                  {bioMessage}
                </p>
              </div>

              <div className="pt-2 border-t border-slate-100 dark:border-gray-800">
                <button
                  type="button"
                  onClick={() => setActiveView('form')}
                  className="text-xs text-blue-600 dark:text-blue-400 hover:underline flex items-center justify-center space-x-1 w-full"
                >
                  <ArrowLeft className="h-3 w-3" />
                  <span>Back to password login</span>
                </button>
              </div>
            </div>
          )}

          {/* ========================================================= */}
          {/* VIEW 2: FACE LOCK VIEW                                    */}
          {/* ========================================================= */}
          {activeView === 'facelock' && (
            <div className="text-center py-2 space-y-5">
              <div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-white">Face Lock Sign In</h2>
                <p className="text-xs text-slate-500 dark:text-gray-400 mt-0.5">
                  Looking for Indrash (Fraud Analyst)
                </p>
              </div>

              {/* Face Scanner Box */}
              <div className="flex justify-center">
                <div 
                  onClick={() => triggerBiometricScan('facelock')}
                  className={`relative cursor-pointer w-32 h-36 rounded-2xl flex items-center justify-center border-2 transition-all duration-300 ${
                    bioState === 'success'
                      ? 'border-emerald-500 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                      : bioState === 'scanning'
                      ? 'border-blue-500 bg-blue-500/10 text-blue-600 dark:text-blue-400'
                      : 'border-slate-300 dark:border-gray-700 bg-slate-50 dark:bg-gray-800 text-slate-400 dark:text-gray-500 hover:border-blue-400'
                  }`}
                >
                  {/* Reticle corners */}
                  <div className="absolute top-2 left-2 w-3 h-3 border-t-2 border-l-2 border-current"></div>
                  <div className="absolute top-2 right-2 w-3 h-3 border-t-2 border-r-2 border-current"></div>
                  <div className="absolute bottom-2 left-2 w-3 h-3 border-b-2 border-l-2 border-current"></div>
                  <div className="absolute bottom-2 right-2 w-3 h-3 border-b-2 border-r-2 border-current"></div>

                  {bioState === 'success' ? (
                    <CheckCircle2 className="h-14 w-14 text-emerald-500 animate-scale" />
                  ) : (
                    <ScanFace className={`h-14 w-14 ${bioState === 'scanning' ? 'animate-pulse' : ''}`} />
                  )}

                  {bioState === 'scanning' && (
                    <div className="absolute inset-x-2 top-2 h-1 bg-blue-500 rounded shadow-md shadow-blue-500 animate-bounce"></div>
                  )}
                </div>
              </div>

              {/* Status Message */}
              <div className="min-h-[20px]">
                <p className={`text-xs font-medium ${
                  bioState === 'success' 
                    ? 'text-emerald-600 dark:text-emerald-400 font-semibold' 
                    : bioState === 'scanning'
                    ? 'text-blue-600 dark:text-blue-400'
                    : 'text-slate-500 dark:text-gray-400'
                }`}>
                  {bioMessage}
                </p>
              </div>

              <div className="pt-2 border-t border-slate-100 dark:border-gray-800">
                <button
                  type="button"
                  onClick={() => setActiveView('form')}
                  className="text-xs text-blue-600 dark:text-blue-400 hover:underline flex items-center justify-center space-x-1 w-full"
                >
                  <ArrowLeft className="h-3 w-3" />
                  <span>Back to password login</span>
                </button>
              </div>
            </div>
          )}

          {/* ========================================================= */}
          {/* VIEW 3: STANDARD 2-STEP PASSWORD LOGIN                    */}
          {/* ========================================================= */}
          {activeView === 'form' && (
            <>
              {/* 2-Step Progress Indicator */}
              <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-gray-800">
                {/* Step 1 Indicator */}
                <div className="flex items-center space-x-2">
                  <div className={`h-6 w-6 rounded-full flex items-center justify-center text-xs font-bold transition ${
                    mfaChallenge 
                      ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-400' 
                      : 'bg-blue-600 text-white shadow-sm'
                  }`}>
                    {mfaChallenge ? <Check className="h-3.5 w-3.5" /> : '1'}
                  </div>
                  <span className={`text-xs font-medium transition ${
                    !mfaChallenge ? 'text-blue-600 dark:text-blue-400 font-semibold' : 'text-slate-500 dark:text-gray-400'
                  }`}>
                    1. Password
                  </span>
                </div>
                
                {/* Connector Line */}
                <div className={`h-0.5 flex-1 mx-3 transition ${
                  mfaChallenge ? 'bg-emerald-400 dark:bg-emerald-600' : 'bg-slate-200 dark:bg-gray-800'
                }`}></div>

                {/* Step 2 Indicator */}
                <div className="flex items-center space-x-2">
                  <div className={`h-6 w-6 rounded-full flex items-center justify-center text-xs font-bold transition ${
                    mfaChallenge 
                      ? 'bg-blue-600 text-white shadow-sm ring-2 ring-blue-200 dark:ring-blue-900' 
                      : 'bg-slate-100 text-slate-400 dark:bg-gray-800 dark:text-gray-500'
                  }`}>
                    2
                  </div>
                  <span className={`text-xs font-medium transition ${
                    mfaChallenge ? 'text-blue-600 dark:text-blue-400 font-semibold' : 'text-slate-400 dark:text-gray-500'
                  }`}>
                    2. Security Code
                  </span>
                </div>
              </div>

              {/* STEP 2: ENTER CODE */}
              {mfaChallenge ? (
                <form onSubmit={handleMfaSubmit} className="space-y-4">
                  <div className="text-center space-y-1">
                    <div className="inline-flex p-2.5 rounded-full bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400 mb-1">
                      <Lock className="h-5 w-5" />
                    </div>
                    <h2 className="text-base font-semibold text-slate-900 dark:text-white">Step 2: Security Check</h2>
                    <p className="text-xs text-slate-500 dark:text-gray-400">
                      Enter the 6-digit code sent for:
                    </p>
                    <p className="text-xs font-semibold text-slate-700 dark:text-slate-200 truncate">
                      {mfaChallenge.email}
                    </p>
                  </div>

                  <div>
                    <input
                      type="text"
                      maxLength={6}
                      required
                      autoFocus
                      value={mfaCode}
                      onChange={(e) => setMfaCode(e.target.value)}
                      className="w-full bg-slate-50 dark:bg-gray-800/80 border border-slate-300 dark:border-gray-700 rounded-xl px-3 py-3 text-center text-2xl tracking-widest font-mono text-slate-900 dark:text-white focus:outline-none focus:border-blue-600 focus:ring-1 focus:ring-blue-600 transition shadow-inner"
                      placeholder="123456"
                    />
                    <p className="text-[11px] text-center text-slate-400 dark:text-gray-500 mt-2">
                      Test code: <span className="font-semibold text-slate-600 dark:text-slate-300">123456</span>
                    </p>
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full bg-blue-600 hover:bg-blue-700 text-white font-medium py-2.5 rounded-xl text-sm transition shadow-md shadow-blue-600/20 flex items-center justify-center space-x-2 disabled:opacity-50"
                  >
                    <span>{loading ? 'Verifying...' : 'Confirm & Sign In'}</span>
                    <ShieldCheck className="h-4 w-4" />
                  </button>

                  {/* Or Biometric In Step 2 */}
                  <div className="pt-2 border-t border-slate-100 dark:border-gray-800 space-y-2">
                    <p className="text-[11px] text-center text-slate-400 dark:text-gray-500">Or verify with:</p>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => openBiometric('fingerprint')}
                        className="py-2 px-3 rounded-lg border border-slate-200 dark:border-gray-700 bg-slate-50 dark:bg-gray-800 hover:bg-slate-100 dark:hover:bg-gray-750 text-xs font-medium text-slate-700 dark:text-slate-200 flex items-center justify-center space-x-1.5 transition"
                      >
                        <Fingerprint className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                        <span>Fingerprint</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => openBiometric('facelock')}
                        className="py-2 px-3 rounded-lg border border-slate-200 dark:border-gray-700 bg-slate-50 dark:bg-gray-800 hover:bg-slate-100 dark:hover:bg-gray-750 text-xs font-medium text-slate-700 dark:text-slate-200 flex items-center justify-center space-x-1.5 transition"
                      >
                        <ScanFace className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                        <span>Face Lock</span>
                      </button>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handleBackToStep1}
                    className="w-full text-xs text-slate-500 hover:text-slate-800 dark:text-gray-400 dark:hover:text-gray-200 py-1 transition flex items-center justify-center space-x-1"
                  >
                    <ArrowLeft className="h-3 w-3" />
                    <span>Change email or password</span>
                  </button>
                </form>
              ) : (
                /* STEP 1: ENTER EMAIL & PASSWORD */
                <form onSubmit={handleLoginSubmit} className="space-y-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-gray-300 mb-1.5">
                      Email
                    </label>
                    <div className="relative">
                      <Mail className="h-4 w-4 absolute left-3 top-3 text-slate-400 dark:text-gray-500" />
                      <input
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="analyst@finsecure.com"
                        className="w-full bg-slate-50 dark:bg-gray-800/60 border border-slate-300 dark:border-gray-700 rounded-xl pl-9 pr-3 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-blue-600 transition"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-gray-300 mb-1.5">
                      Password
                    </label>
                    <div className="relative">
                      <Key className="h-4 w-4 absolute left-3 top-3 text-slate-400 dark:text-gray-500" />
                      <input
                        type="password"
                        required
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="••••••••"
                        className="w-full bg-slate-50 dark:bg-gray-800/60 border border-slate-300 dark:border-gray-700 rounded-xl pl-9 pr-3 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-blue-600 transition"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full bg-blue-600 hover:bg-blue-700 text-white font-medium py-2.5 rounded-xl text-sm transition shadow-md shadow-blue-600/20 flex items-center justify-center space-x-2 disabled:opacity-50 mt-2"
                  >
                    <span>{loading ? 'Checking Password...' : 'Continue to Step 2'}</span>
                    <ArrowRight className="h-4 w-4" />
                  </button>

                  {/* Quick Biometric Access from Step 1 */}
                  <div className="pt-2 border-t border-slate-100 dark:border-gray-800 space-y-2">
                    <div className="relative flex items-center justify-center">
                      <div className="border-t border-slate-200 dark:border-gray-800 w-full"></div>
                      <span className="bg-white dark:bg-gray-900 px-2 text-[11px] text-slate-400 dark:text-gray-500 absolute">
                        or sign in with
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => openBiometric('fingerprint')}
                        className="py-2 px-3 rounded-xl border border-slate-200 dark:border-gray-700 bg-slate-50 hover:bg-slate-100 dark:bg-gray-800 dark:hover:bg-gray-750 text-xs font-medium text-slate-700 dark:text-slate-200 flex items-center justify-center space-x-2 transition"
                      >
                        <Fingerprint className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                        <span>Fingerprint</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => openBiometric('facelock')}
                        className="py-2 px-3 rounded-xl border border-slate-200 dark:border-gray-700 bg-slate-50 hover:bg-slate-100 dark:bg-gray-800 dark:hover:bg-gray-750 text-xs font-medium text-slate-700 dark:text-slate-200 flex items-center justify-center space-x-2 transition"
                      >
                        <ScanFace className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                        <span>Face Lock</span>
                      </button>
                    </div>
                  </div>

                  <div className="pt-1 text-center">
                    <p className="text-xs text-slate-400 dark:text-gray-500">
                      Demo credentials pre-filled. Click <span className="font-medium text-slate-600 dark:text-slate-300">Continue</span>.
                    </p>
                  </div>
                </form>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
