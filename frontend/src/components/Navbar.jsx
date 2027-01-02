import { useState, useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Sun, Moon, Radio, Check, X } from 'lucide-react';
import { useStore } from '../store/useStore';
import { getApiBase, setApiBase } from '../utils/api';

export default function Navbar() {
  const location = useLocation();
  const isActive = (path) => location.pathname === path;
  const { theme, toggleTheme } = useStore();
  const isLight = theme === 'light';

  const [showSettings, setShowSettings] = useState(false);
  const [serverUrl, setServerUrl] = useState('');
  const [isTesting, setIsTesting] = useState(false);
  const [testStatus, setTestStatus] = useState(null); // 'ok' | 'fail' | null

  useEffect(() => {
    setServerUrl(getApiBase());
  }, []);

  const handleSave = async () => {
    await setApiBase(serverUrl);
    setShowSettings(false);
  };

  const handleTest = async () => {
    setIsTesting(true);
    setTestStatus(null);
    try {
      const res = await fetch(`${serverUrl.trim().replace(/\/+$/, '')}/api/dashboard/1`, {
        signal: AbortSignal.timeout(3000)
      });
      if (res.ok) {
        setTestStatus('ok');
      } else {
        setTestStatus('fail');
      }
    } catch {
      setTestStatus('fail');
    } finally {
      setIsTesting(false);
    }
  };

  return (
    <>
      <motion.nav
        initial={{ y: -20, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
        className="hidden md:flex fixed top-0 left-0 right-0 z-50 justify-center px-3.5 md:px-4 pointer-events-none"
        style={{ paddingTop: 'calc(var(--sai-top) + 8px)' }}
      >
        <div className="glass-panel rounded-full px-3.5 md:px-6 py-2 md:py-2.5 flex items-center justify-between w-full max-w-lg md:max-w-none md:justify-center gap-2 sm:gap-6 md:gap-10 pointer-events-auto shadow-xl">
          <Link to="/dashboard" className="flex items-center gap-1.5 md:gap-2 group shrink-0">
            <div className="w-5 h-5 md:w-6 md:h-6 rounded-full bg-gradient-to-tr from-purple-500 to-indigo-500 group-hover:scale-110 transition-transform duration-500"
              style={{ boxShadow: 'var(--shadow-glow)' }}></div>
            <span className="font-display font-medium text-base md:text-lg tracking-wide transition-colors"
              style={{ color: 'var(--text-primary)' }}>
              Wellora
            </span>
          </Link>

          <div className="flex items-center gap-3 sm:gap-6 md:gap-8 text-xs md:text-sm font-medium shrink-0">
            <Link
              to="/dashboard"
              className="transition-colors duration-300 py-1"
              style={{ color: isActive('/dashboard') ? 'var(--text-primary)' : 'var(--text-secondary)' }}
            >
              Home
            </Link>
            <Link
              to="/chat"
              className="transition-colors duration-300 py-1"
              style={{ color: isActive('/chat') ? 'var(--text-primary)' : 'var(--text-secondary)' }}
            >
              Companion
            </Link>
            <Link
              to="/arena"
              className="transition-colors duration-300 py-1"
              style={{ color: isActive('/arena') ? 'var(--text-primary)' : 'var(--text-secondary)' }}
            >
              Arena
            </Link>
            <Link
              to="/search"
              className="transition-colors duration-300 py-1"
              style={{ color: isActive('/search') ? 'var(--text-primary)' : 'var(--text-secondary)' }}
            >
              Search
            </Link>
            <Link
              to="/settings"
              className="transition-colors duration-300 py-1"
              style={{ color: isActive('/settings') ? 'var(--text-primary)' : 'var(--text-secondary)' }}
            >
              Settings
            </Link>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {/* Server connection button */}
            <button
              onClick={() => {
                setServerUrl(getApiBase());
                setShowSettings(true);
              }}
              className="w-7 h-7 md:w-8 md:h-8 rounded-full flex items-center justify-center transition-all duration-300 cursor-pointer active:scale-90"
              style={{
                background: isLight ? 'rgba(139,92,246,0.1)' : 'rgba(255,255,255,0.1)',
                border: `1px solid ${isLight ? 'rgba(139,92,246,0.15)' : 'rgba(255,255,255,0.05)'}`,
                color: isLight ? 'var(--accent-violet)' : 'rgba(255,255,255,0.6)'
              }}
              title="Configure Backend Server (Tailscale / Wi-Fi IP)"
            >
              <Radio size={13} />
            </button>

            {/* Theme toggle */}
            <button
              onClick={toggleTheme}
              className="w-7 h-7 md:w-8 md:h-8 rounded-full flex items-center justify-center transition-all duration-300 cursor-pointer active:scale-90"
              style={{
                background: isLight ? 'rgba(139,92,246,0.1)' : 'rgba(255,255,255,0.1)',
                border: `1px solid ${isLight ? 'rgba(139,92,246,0.15)' : 'rgba(255,255,255,0.05)'}`,
                color: isLight ? 'var(--accent-violet)' : 'rgba(255,255,255,0.6)'
              }}
              title={isLight ? 'Switch to dark mode' : 'Switch to light mode'}
            >
              {isLight ? <Moon size={14} /> : <Sun size={14} />}
            </button>

            <div className="w-7 h-7 md:w-8 md:h-8 rounded-full flex items-center justify-center text-xs cursor-pointer transition-colors active:scale-95"
              style={{
                background: isLight ? 'rgba(139,92,246,0.08)' : 'rgba(255,255,255,0.1)',
                border: `1px solid ${isLight ? 'rgba(139,92,246,0.1)' : 'rgba(255,255,255,0.05)'}`,
                color: 'var(--text-secondary)'
              }}>
              G
            </div>
          </div>
        </div>
      </motion.nav>

      {/* Backend Server Settings Modal */}
      <AnimatePresence>
        {showSettings && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75"
            onClick={(e) => {
              if (e.target === e.currentTarget) setShowSettings(false);
            }}
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              transition={{ duration: 0.24, ease: [0.32, 0.72, 0, 1] }}
              style={{ transform: 'translateZ(0)' }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md p-6 rounded-3xl border border-white/12 shadow-[0_20px_60px_rgba(0,0,0,0.8)] space-y-4 bg-[#121218]"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Radio size={16} className="text-violet-500" />
                  <h3 className="font-display font-medium text-base">Backend Connection</h3>
                </div>
                <button
                  onClick={() => setShowSettings(false)}
                  className="p-1 rounded-full hover:bg-white/10 transition-colors"
                >
                  <X size={16} />
                </button>
              </div>

              <p className="text-xs text-secondary leading-relaxed">
                Enter your Mac's local Wi-Fi IP or Tailscale IP (e.g. <code className="px-1 py-0.5 rounded bg-white/10">http://192.168.1.15:8000</code>) so your iPhone and Siri can reach the Wellora server.
              </p>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-secondary">Server URL</label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={serverUrl}
                    onChange={(e) => {
                      setServerUrl(e.target.value);
                      setTestStatus(null);
                    }}
                    placeholder="http://192.168.1.x:8000"
                    className="flex-1 px-3 py-2 text-xs rounded-xl border border-white/10 bg-white/5 focus:outline-none focus:border-violet-500"
                  />
                  <button
                    onClick={handleTest}
                    disabled={isTesting}
                    className="px-3 py-2 text-xs font-medium rounded-xl border border-white/10 bg-white/10 hover:bg-white/15 transition-colors disabled:opacity-50"
                  >
                    {isTesting ? 'Testing...' : 'Test'}
                  </button>
                </div>
                {testStatus === 'ok' && (
                  <p className="text-xs text-emerald-400 flex items-center gap-1 mt-1">
                    <Check size={12} /> Successfully connected to Wellora server
                  </p>
                )}
                {testStatus === 'fail' && (
                  <p className="text-xs text-rose-400 mt-1">
                    Could not reach server. Verify FastAPI is running and IP is correct.
                  </p>
                )}
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  onClick={() => setShowSettings(false)}
                  className="px-4 py-2 text-xs font-medium rounded-xl hover:bg-white/5 transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={handleSave}
                  className="px-4 py-2 text-xs font-medium rounded-xl bg-violet-600 hover:bg-violet-500 text-white transition-colors"
                >
                  Save & Apply
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
