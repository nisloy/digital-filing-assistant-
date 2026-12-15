import React, { useState, useEffect } from 'react'
import './index.css'
import Sidebar from './components/Sidebar'
import HomeView from './components/HomeView'
import Dashboard from './components/Dashboard'
import UploadView from './components/UploadView'
import AlertsView from './components/AlertsView'
import AuthPage from './components/AuthPage'

const API_URL = import.meta.env.VITE_API_URL || 'http://127.0.0.1:8080';

function App() {
  const [token, setToken]                 = useState(() => localStorage.getItem('authToken'));
  const [user, setUser]                   = useState(() => {
    try { return JSON.parse(localStorage.getItem('authUser')); } catch { return null; }
  });
  const [checkingAuth, setCheckingAuth]   = useState(!!localStorage.getItem('authToken'));
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [currentView, setCurrentView]     = useState('home');
  const [documents, setDocuments]         = useState([]);
  const [loading, setLoading]             = useState(true);

  const fetchDocuments = async () => {
    try {
      setLoading(true);
      const response = await fetch(`${API_URL}/api/documents/`);
      if (response.ok) {
        const data = await response.json();
        setDocuments(data);
      }
    } catch (err) {
      console.error('Failed to fetch documents:', err);
    } finally {
      setLoading(false);
    }
  };

  // Confirm a saved login is still valid when the app opens
  useEffect(() => {
    if (!token) { setCheckingAuth(false); return; }
    fetch(`${API_URL}/api/auth/me`, { headers: { Authorization: `Bearer ${token}` } })
      .then(res => (res.ok ? res.json() : Promise.reject()))
      .then(u => { setUser(u); localStorage.setItem('authUser', JSON.stringify(u)); })
      .catch(() => clearAuth())
      .finally(() => setCheckingAuth(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => { if (token && user) fetchDocuments(); }, [token, user]);

  const clearAuth = () => {
    localStorage.removeItem('authToken');
    localStorage.removeItem('authUser');
    setToken(null);
    setUser(null);
  };

  const handleAuthenticated = (newToken, newUser) => {
    localStorage.setItem('authToken', newToken);
    localStorage.setItem('authUser', JSON.stringify(newUser));
    setToken(newToken);
    setUser(newUser);
    setCurrentView('home');
  };

  const handleLogout = async () => {
    try {
      await fetch(`${API_URL}/api/auth/logout`, { method: 'POST', headers: { Authorization: `Bearer ${token}` } });
    } catch { /* ignore – we log out locally anyway */ }
    clearAuth();
  };

  if (checkingAuth) {
    return (
      <div className="h-screen w-screen flex items-center justify-center" style={{ color: '#0A2A5E' }}>
        Loading…
      </div>
    );
  }

  if (!token || !user) {
    return <AuthPage onAuthenticated={handleAuthenticated} />;
  }

  return (
    /* White background per HCD spec */
    <div className="flex h-screen w-screen overflow-hidden" style={{ backgroundColor: '#FFFFFF', fontFamily: '"Noto Sans", Arial, sans-serif' }}>
      <Sidebar
        isSidebarOpen={isSidebarOpen}
        setIsSidebarOpen={setIsSidebarOpen}
        currentView={currentView}
        setCurrentView={setCurrentView}
        documents={documents}
        user={user}
        onLogout={handleLogout}
      />

      {/* Main content */}
      <main
        id="main-content"
        className="flex-1 overflow-y-auto"
        style={{ padding: '2.5rem', paddingTop: currentView === 'dashboard' ? '2.5rem' : '2.5rem' }}>

        {/* Skip nav for keyboard users (HCD accessibility) */}
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only absolute top-2 left-2 z-50 px-4 py-2 rounded font-bold text-white focus:outline-none"
          style={{ backgroundColor: '#0A2A5E' }}>
          Skip to content
        </a>

        {/* Mobile padding for the fixed top bar */}
        <div className="h-14 md:h-0"></div>

        {currentView === 'home' && (
          <HomeView documents={documents} loading={loading} setCurrentView={setCurrentView} fetchDocuments={fetchDocuments} />
        )}
        {currentView === 'dashboard' && (
          <Dashboard documents={documents} loading={loading} setCurrentView={setCurrentView} fetchDocuments={fetchDocuments} />
        )}
        {currentView === 'upload' && (
          <UploadView fetchDocuments={fetchDocuments} setCurrentView={setCurrentView} />
        )}
        {currentView === 'alerts' && (
          <AlertsView documents={documents} setCurrentView={setCurrentView} fetchDocuments={fetchDocuments} />
        )}
      </main>
    </div>
  );
}

export default App
