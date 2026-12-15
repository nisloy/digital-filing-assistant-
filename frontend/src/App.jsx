import React, { useState, useEffect } from 'react'
import './index.css'
import { API_URL, authFetch } from './api'
import Sidebar from './components/Sidebar'
import HomeView from './components/HomeView'
import Dashboard from './components/Dashboard'
import UploadView from './components/UploadView'
import AlertsView from './components/AlertsView'
import ArchivedView from './components/ArchivedView'
import PrivacyView from './components/PrivacyView'
import AccountView from './components/AccountView'
import AdminView from './components/AdminView'
import AuthPage from './components/AuthPage'
import LandingPage from './components/LandingPage'

function App() {
  const [token, setToken]                 = useState(() => localStorage.getItem('authToken'));
  const [user, setUser]                   = useState(() => {
    try { return JSON.parse(localStorage.getItem('authUser')); } catch { return null; }
  });
  const [checkingAuth, setCheckingAuth]   = useState(!!localStorage.getItem('authToken'));
  // Logged-out screens: 'landing' (public homepage), 'login' or 'register'
  const [publicScreen, setPublicScreen]   = useState('landing');
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [currentView, setCurrentView]     = useState('home');
  const [allDocuments, setAllDocuments]   = useState([]);
  const [loading, setLoading]             = useState(true);

  // Archived documents are kept out of Home, Dashboard and Action Required
  const documents         = allDocuments.filter(d => !d.is_archived);
  const archivedDocuments = allDocuments.filter(d => d.is_archived);

  const fetchDocuments = async () => {
    try {
      setLoading(true);
      const response = await authFetch('/api/documents/');
      if (response.ok) {
        setAllDocuments(await response.json());
      }
    } catch (err) {
      console.error('Failed to fetch documents:', err);
    } finally {
      setLoading(false);
    }
  };

  const clearAuth = () => {
    localStorage.removeItem('authToken');
    localStorage.removeItem('authUser');
    setToken(null);
    setUser(null);
    setAllDocuments([]);
    setPublicScreen('landing');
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

  // Any request that comes back 401 logs the user out
  useEffect(() => {
    const onExpired = () => clearAuth();
    window.addEventListener('auth:expired', onExpired);
    return () => window.removeEventListener('auth:expired', onExpired);
  }, []);

  useEffect(() => { if (token && user) fetchDocuments(); }, [token, user]);

  const handleAuthenticated = (newToken, newUser) => {
    localStorage.setItem('authToken', newToken);
    localStorage.setItem('authUser', JSON.stringify(newUser));
    setToken(newToken);
    setUser(newUser);
    setCurrentView(newUser?.is_admin ? 'admin' : 'home');
  };

  const handleLogout = async () => {
    try {
      await authFetch('/api/auth/logout', { method: 'POST' });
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

  // Admin accounts only use the Admin Panel and Privacy & Data
  const ADMIN_VIEWS = ['admin', 'privacy'];
  const view = user?.is_admin && !ADMIN_VIEWS.includes(currentView) ? 'admin' : currentView;

  if (!token || !user) {
    if (publicScreen === 'landing') {
      return (
        <LandingPage
          onLogin={() => setPublicScreen('login')}
          onSignup={() => setPublicScreen('register')}
        />
      );
    }
    return (
      <AuthPage
        key={publicScreen}
        initialMode={publicScreen}
        onAuthenticated={handleAuthenticated}
        onBack={() => setPublicScreen('landing')}
      />
    );
  }

  return (
    /* White background per HCD spec */
    <div className="flex h-screen w-screen overflow-hidden" style={{ backgroundColor: '#FFFFFF', fontFamily: '"Noto Sans", Arial, sans-serif' }}>
      <Sidebar
        isSidebarOpen={isSidebarOpen}
        setIsSidebarOpen={setIsSidebarOpen}
        currentView={view}
        setCurrentView={setCurrentView}
        documents={documents}
        archivedCount={archivedDocuments.length}
        user={user}
        onLogout={handleLogout}
      />

      {/* Main content */}
      <main
        id="main-content"
        className="flex-1 overflow-y-auto"
        style={{ padding: '2.5rem' }}>

        {/* Skip nav for keyboard users (HCD accessibility) */}
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only absolute top-2 left-2 z-50 px-4 py-2 rounded font-bold text-white focus:outline-none"
          style={{ backgroundColor: '#0A2A5E' }}>
          Skip to content
        </a>

        {/* Mobile padding for the fixed top bar */}
        <div className="h-14 md:h-0"></div>

        {view === 'home' && (
          <HomeView documents={documents} loading={loading} setCurrentView={setCurrentView} fetchDocuments={fetchDocuments} />
        )}
        {view === 'dashboard' && (
          <Dashboard documents={documents} loading={loading} setCurrentView={setCurrentView} fetchDocuments={fetchDocuments} />
        )}
        {view === 'upload' && (
          <UploadView fetchDocuments={fetchDocuments} setCurrentView={setCurrentView} />
        )}
        {view === 'alerts' && (
          <AlertsView documents={documents} setCurrentView={setCurrentView} fetchDocuments={fetchDocuments} />
        )}
        {view === 'archived' && (
          <ArchivedView documents={archivedDocuments} loading={loading} fetchDocuments={fetchDocuments} />
        )}
        {view === 'admin' && user.is_admin && <AdminView />}
        {view === 'account' && (
          <AccountView user={user} onDeactivated={clearAuth} setCurrentView={setCurrentView} />
        )}
        {view === 'privacy' && (
          <PrivacyView
            user={user}
            documentCount={allDocuments.length}
            fetchDocuments={fetchDocuments}
            onAccountDeleted={clearAuth}
          />
        )}
      </main>
    </div>
  );
}

export default App
