import React, { useState } from 'react';
import { useAuth } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import Navbar from './components/Navbar';
import DemoToolbar from './components/DemoToolbar';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import LiveTransactions from './pages/LiveTransactions';
import Investigation from './pages/Investigation';
import AiAssistant from './pages/AiAssistant';

function MainApp() {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState('dashboard');
  const [selectedTxId, setSelectedTxId] = useState(1);
  const [refreshKey, setRefreshKey] = useState(0);

  if (!user) {
    return <Login />;
  }

  const handleScenarioTriggered = () => {
    setRefreshKey(prev => prev + 1);
  };

  const renderActivePage = () => {
    switch (activeTab) {
      case 'dashboard':
        return (
          <Dashboard 
            key={refreshKey} 
            setActiveTab={setActiveTab} 
            setSelectedTxId={setSelectedTxId} 
          />
        );
      case 'transactions':
        return (
          <LiveTransactions 
            key={refreshKey} 
            setActiveTab={setActiveTab} 
            setSelectedTxId={setSelectedTxId} 
          />
        );
      case 'investigation':
        return (
          <Investigation 
            key={refreshKey} 
            selectedTxId={selectedTxId} 
            setSelectedTxId={setSelectedTxId} 
            setActiveTab={setActiveTab} 
          />
        );
      case 'ai':
        return (
          <AiAssistant 
            key={refreshKey} 
            selectedTxId={selectedTxId} 
          />
        );
      default:
        return <Dashboard setActiveTab={setActiveTab} setSelectedTxId={setSelectedTxId} />;
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-[#0B0F19] dark:text-slate-100 flex flex-col font-sans transition-colors duration-200">
      <Navbar activeTab={activeTab} setActiveTab={setActiveTab} />
      <DemoToolbar onScenarioTriggered={handleScenarioTriggered} />
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6">
        {renderActivePage()}
      </main>
      <footer className="border-t border-slate-200 dark:border-gray-800 bg-white/90 dark:bg-gray-950/90 py-3 text-center text-xs text-slate-500 dark:text-gray-500 transition-colors duration-200">
        FinSecure Sentinel™ Core Banking Platform • Fraud Risk Management System (FRMS) • Authorized Operations Gateway
      </footer>
    </div>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <MainApp />
    </ThemeProvider>
  );
}
