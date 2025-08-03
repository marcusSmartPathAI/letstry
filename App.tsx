import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { useAuth } from './context/AuthContext';
import { NotificationProvider } from './context/NotificationContext';
import Layout from './components/Layout';
import LoginForm from './components/LoginForm';
import NotificationContainer from './components/NotificationContainer';
import Dashboard from './pages/Dashboard';
import Customers from './pages/Customers';
import Appointments from './pages/Appointments';
import ServiceRecords from './pages/ServiceRecords';
import CallLogs from './pages/CallLogs';
import Services from './pages/Services';
import Personnel from './pages/Personnel';
import Bays from './pages/Bays';
import Workflows from './pages/Workflows';
import VoiceAgentDashboard from './components/VoiceAgentDashboard';

function AppContent() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen bg-black flex items-center justify-center relative overflow-hidden">
        {/* Ultra Premium Background */}
        <div className="absolute inset-0 overflow-hidden">
          {/* Night Sky Gradient */}
          <div className="absolute inset-0 bg-gradient-to-br from-slate-900 via-gray-900 to-black"></div>
          
          {/* City Lights Effect */}
          <div className="absolute inset-0 opacity-30">
            <div className="absolute top-0 left-1/4 w-1 h-full bg-gradient-to-b from-transparent via-amber-400/20 to-transparent blur-sm"></div>
            <div className="absolute top-0 right-1/3 w-1 h-full bg-gradient-to-b from-transparent via-blue-400/20 to-transparent blur-sm"></div>
            <div className="absolute top-0 left-2/3 w-1 h-full bg-gradient-to-b from-transparent via-red-400/20 to-transparent blur-sm"></div>
          </div>
        </div>
        
        <div className="relative z-10 text-center">
          <div className="relative">
            <div className="w-24 h-24 border-2 border-white/20 rounded-full animate-spin border-t-white mx-auto mb-8"></div>
            <div className="absolute inset-0 w-24 h-24 border-2 border-white/10 rounded-full animate-spin border-t-white/50 mx-auto animate-reverse"></div>
          </div>
          <p className="text-white text-xl font-black tracking-wide">INITIALIZING COMMAND CENTER</p>
          <div className="flex items-center justify-center mt-6 space-x-2">
            <div className="w-2 h-2 bg-white rounded-full animate-pulse"></div>
            <div className="w-2 h-2 bg-white/70 rounded-full animate-pulse delay-100"></div>
            <div className="w-2 h-2 bg-white/50 rounded-full animate-pulse delay-200"></div>
          </div>
        </div>
      </div>
    );
  }

 return (
    <Routes>
      {!user ? (
        <Route path="*" element={<LoginForm />} />
      ) : (
        <>
          <Route path="/" element={
            <Layout>
              <Dashboard />
            </Layout>
          } />
          <Route path="/customers" element={
            <Layout>
              <Customers />
            </Layout>
          } />
          <Route path="/appointments" element={
            <Layout>
              <Appointments />
            </Layout>
          } />
          <Route path="/service-records" element={
            <Layout>
              <ServiceRecords />
            </Layout>
          } />
          <Route path="/call-logs" element={
            <Layout>
              <CallLogs />
            </Layout>
          } />
          {/* ADD THIS NEW ROUTE */}
          <Route path="/voice-agents" element={
            <Layout>
              <VoiceAgentDashboard />
            </Layout>
          } />
          <Route path="/services" element={
            <Layout>
              <Services />
            </Layout>
          } />
          <Route path="/personnel" element={
            <Layout>
              <Personnel />
            </Layout>
          } />
          <Route path="/bays" element={
            <Layout>
              <Bays />
            </Layout>
          } />
          <Route path="/workflows" element={
            <Layout>
              <Workflows />
            </Layout>
          } />
          <Route path="*" element={<Navigate to="/" replace />} />
        </>
      )}
    </Routes>
  );
}
function App() {
  return (
    <AuthProvider>
      <NotificationProvider>
        <Router>
          <AppContent />
          <NotificationContainer />
        </Router>
      </NotificationProvider>
    </AuthProvider>
  );
}

export default App;