import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Icons } from '@/components/Icons';
import AgentConfig from '@/pages/AgentConfig';
import DatasetManager from '@/pages/DatasetManager';
import LoadTester from '@/pages/LoadTester';
import LoadTesterDashboard from '@/pages/LoadTesterDashboard';
import { Toaster } from 'sonner';
import { BrowserRouter, Routes, Route, useLocation, useNavigate } from 'react-router-dom';

type Tab = 'agent' | 'dataset' | 'test';

function MainLayout() {
  const [activeTab, setActiveTab] = useState<Tab>('agent');

  return (
    <div className="min-h-screen bg-zinc-50 text-zinc-900 font-sans selection:bg-zinc-900 selection:text-white">
      <Toaster position="top-right" />
      
      {/* Navigation Sidebar */}
      <nav className="fixed top-0 left-0 h-full w-64 bg-white border-r border-zinc-200 p-4 flex flex-col z-10">
        <div className="flex items-center gap-3 px-2 mb-8 mt-2">
          <div className="w-8 h-8 bg-zinc-900 rounded-lg flex items-center justify-center">
            <Icons.Activity className="text-white w-5 h-5" />
          </div>
          <span className="font-bold text-lg tracking-tight">EvalAgent</span>
        </div>

        <div className="space-y-1 flex-1">
          <NavButton 
            active={activeTab === 'agent'} 
            onClick={() => setActiveTab('agent')}
            icon={Icons.Settings}
          >
            Agent Integration
          </NavButton>
          <NavButton 
            active={activeTab === 'dataset'} 
            onClick={() => setActiveTab('dataset')}
            icon={Icons.Database}
          >
            Dataset Manager
          </NavButton>
          <NavButton 
            active={activeTab === 'test'} 
            onClick={() => setActiveTab('test')}
            icon={Icons.Dashboard}
          >
            Load & Quality Test
          </NavButton>
        </div>

        <div className="mt-auto pt-4 border-t border-zinc-100">
          <div className="px-2 py-2 text-xs text-zinc-400">
            v1.0.0 • AI Studio
          </div>
        </div>
      </nav>

      {/* Main Content */}
      <main className="ml-64 p-8 h-screen overflow-hidden">
        <AnimatePresence mode="wait">
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, x: 10 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -10 }}
            transition={{ duration: 0.2 }}
            className="h-full"
          >
            {activeTab === 'agent' && <AgentConfig />}
            {activeTab === 'dataset' && <DatasetManager />}
            {activeTab === 'test' && <LoadTester />}
          </motion.div>
        </AnimatePresence>
      </main>
    </div>
  );
}

function StandaloneLoadTester() {
  return (
    <div className="min-h-screen bg-white p-6">
      <Toaster position="top-right" />
      <LoadTesterDashboard />
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/load-test-embed" element={<StandaloneLoadTester />} />
        <Route path="*" element={<MainLayout />} />
      </Routes>
    </BrowserRouter>
  );
}

function NavButton({ children, active, onClick, icon: Icon }: any) {
  return (
    <button
      onClick={onClick}
      className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all
        ${active 
          ? 'bg-zinc-900 text-white shadow-sm' 
          : 'text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900'
        }`}
    >
      <Icon className={`w-4 h-4 ${active ? 'text-zinc-300' : 'text-zinc-400'}`} />
      {children}
    </button>
  );
}
