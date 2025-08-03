import React, { ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { 
  LayoutDashboard, 
  Users, 
  Calendar, 
  FileText, 
  Phone, 
  Settings,
  Wrench,
  UserCheck,
  Building,
  LogOut,
  Menu,
  X,
  Car,
  MessageCircle,
  Send,
  Minimize2,
  Maximize2,
  Volume2
} from 'lucide-react';
import { useState } from 'react';
import { useAuth } from '../hooks/useAuth';
import { useNotificationContext } from '../context/NotificationContext';

interface LayoutProps {
  children: ReactNode;
}

const navigation = [
  { name: 'Command', href: '/', icon: LayoutDashboard },
  { name: 'Clients', href: '/customers', icon: Users },
  { name: 'Schedule', href: '/appointments', icon: Calendar },
  { name: 'Records', href: '/service-records', icon: FileText },
  { name: 'Calls', href: '/call-logs', icon: Phone },
  { name: 'Voice Agents', href: '/voice-agents', icon: Volume2 }, // ADD THIS LINE
  { name: 'Services', href: '/services', icon: Wrench },
  { name: 'Team', href: '/personnel', icon: UserCheck },
  { name: 'Bays', href: '/bays', icon: Building },
  { name: 'Workflows', href: '/workflows', icon: Settings },
];

export default function Layout({ children }: LayoutProps) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [chatMinimized, setChatMinimized] = useState(false);
  const [chatMessage, setChatMessage] = useState('');
  const [chatMessages, setChatMessages] = useState([
    { type: 'ai', message: 'Good evening. I\'m your AI assistant. How may I help you optimize your operations tonight?' },
  ]);
  const location = useLocation();
  const { user, signOut } = useAuth();
  const { showSuccess, showError } = useNotificationContext();

  const handleSignOut = async () => {
    const { error } = await signOut();
    if (error) {
      showError('Sign out failed', error.message);
    } else {
      showSuccess('Session terminated');
    }
  };

  const sendMessage = () => {
    if (!chatMessage.trim()) return;
    
    setChatMessages(prev => [...prev, 
      { type: 'user', message: chatMessage },
      { type: 'ai', message: 'I understand your request. Let me analyze the data and provide you with the optimal solution.' }
    ]);
    setChatMessage('');
  };

  return (
    <div className="min-h-screen bg-black relative overflow-hidden">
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
        
        {/* Subtle Moving Elements */}
        <div className="absolute top-20 right-20 w-2 h-2 bg-white/40 rounded-full animate-pulse"></div>
        <div className="absolute bottom-40 left-20 w-1 h-1 bg-blue-400/60 rounded-full animate-pulse delay-1000"></div>
        <div className="absolute top-1/2 right-1/4 w-1 h-1 bg-amber-400/60 rounded-full animate-pulse delay-500"></div>
        
        {/* Road Reflection Effect */}
        <div className="absolute bottom-0 left-0 right-0 h-32 bg-gradient-to-t from-gray-900/50 to-transparent"></div>
      </div>

      {/* Mobile sidebar */}
      <div className={`fixed inset-0 flex z-50 md:hidden ${sidebarOpen ? '' : 'pointer-events-none'}`}>
        <div className={`fixed inset-0 bg-black/80 backdrop-blur-xl transition-opacity ease-linear duration-300 ${sidebarOpen ? 'opacity-100' : 'opacity-0'}`} onClick={() => setSidebarOpen(false)} />
        
        <div className={`relative flex-1 flex flex-col max-w-xs w-full bg-black/20 backdrop-blur-2xl border-r border-white/5 transform transition ease-in-out duration-300 ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'}`}>
          <div className="absolute top-0 right-0 -mr-12 pt-2">
            <button
              type="button"
              className="ml-1 flex items-center justify-center h-10 w-10 rounded-full bg-white/5 backdrop-blur-sm hover:bg-white/10 focus:outline-none transition-all duration-200"
              onClick={() => setSidebarOpen(false)}
            >
              <X className="h-5 w-5 text-white/80" />
            </button>
          </div>
          
          <div className="flex-1 h-0 pt-8 pb-4 overflow-y-auto">
            <div className="flex-shrink-0 flex items-center px-6 mb-12">
              <div className="flex items-center space-x-4">
                <div className="p-3 rounded-xl bg-white/5 backdrop-blur-sm border border-white/10">
                  <Car className="h-8 w-8 text-white" />
                </div>
                <div>
                  <h1 className="text-xl font-black text-white tracking-tight">
                    AUTOSERVICE
                  </h1>
                  <p className="text-xs text-white/60 font-medium tracking-widest">COMMAND CENTER</p>
                </div>
              </div>
            </div>
            
            <nav className="px-4 space-y-2">
              {navigation.map((item) => {
                const isActive = location.pathname === item.href;
                return (
                  <Link
                    key={item.name}
                    to={item.href}
                    className={`group flex items-center px-4 py-4 text-sm font-semibold rounded-xl transition-all duration-300 ${
                      isActive
                        ? 'bg-white/10 backdrop-blur-sm text-white border border-white/20'
                        : 'text-white/70 hover:bg-white/5 hover:text-white'
                    }`}
                    onClick={() => setSidebarOpen(false)}
                  >
                    <item.icon className="h-5 w-5 mr-4" />
                    <span className="tracking-wide">{item.name}</span>
                    {isActive && (
                      <div className="ml-auto w-2 h-2 bg-white rounded-full"></div>
                    )}
                  </Link>
                );
              })}
            </nav>
          </div>
          
          <div className="flex-shrink-0 border-t border-white/10 p-6">
            <div className="flex items-center p-4 rounded-xl bg-white/5 backdrop-blur-sm border border-white/10 hover:bg-white/10 transition-all duration-300">
              <div className="flex-shrink-0">
                <div className="h-10 w-10 rounded-full bg-white/10 flex items-center justify-center">
                  <span className="text-white font-bold text-sm">{user?.email?.charAt(0).toUpperCase()}</span>
                </div>
              </div>
              <div className="ml-3 flex-1 min-w-0">
                <p className="text-sm font-medium text-white/90 truncate overflow-hidden">{user?.email}</p>
                <button
                  onClick={handleSignOut}
                  className="text-xs text-white/60 hover:text-white/90 flex items-center mt-1 transition-colors duration-200 truncate"
                >
                  <LogOut className="h-3 w-3 mr-1" />
                  Sign out
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Desktop sidebar */}
      <div className="hidden md:flex md:w-80 md:flex-col md:fixed md:inset-y-0 z-40">
        <div className="flex-1 flex flex-col min-h-0 bg-black/10 backdrop-blur-2xl border-r border-white/5">
          <div className="flex-1 flex flex-col pt-8 pb-4 overflow-y-auto">
            <div className="flex items-center flex-shrink-0 px-8 mb-16">
              <div className="flex items-center space-x-4">
                <div className="p-4 rounded-2xl bg-white/5 backdrop-blur-sm border border-white/10">
                  <Car className="h-10 w-10 text-white" />
                </div>
                <div>
                  <h1 className="text-2xl font-black text-white tracking-tight">
                    AUTOSERVICE
                  </h1>
                  <p className="text-sm text-white/60 font-medium tracking-widest">COMMAND CENTER</p>
                </div>
              </div>
            </div>
            
            <nav className="flex-1 px-6 space-y-3">
              {navigation.map((item) => {
                const isActive = location.pathname === item.href;
                return (
                  <Link
                    key={item.name}
                    to={item.href}
                    className={`group flex items-center px-6 py-5 text-sm font-semibold rounded-2xl transition-all duration-300 transform hover:scale-105 ${
                      isActive
                        ? 'bg-white/10 backdrop-blur-sm text-white border border-white/20 shadow-2xl'
                        : 'text-white/70 hover:bg-white/5 hover:text-white'
                    }`}
                  >
                    <item.icon className="h-5 w-5 mr-5" />
                    <span className="flex-1 tracking-wide">{item.name}</span>
                    {isActive && (
                      <div className="w-2 h-2 bg-white rounded-full animate-pulse"></div>
                    )}
                  </Link>
                );
              })}
            </nav>
          </div>
          
          <div className="flex-shrink-0 border-t border-white/10 p-8">
            <div className="flex items-center p-4 rounded-2xl bg-white/5 backdrop-blur-sm border border-white/10 hover:bg-white/10 transition-all duration-300">
              <div className="flex-shrink-0">
                <div className="h-12 w-12 rounded-full bg-white/10 flex items-center justify-center">
                  <span className="text-white font-bold">{user?.email?.charAt(0).toUpperCase()}</span>
                </div>
              </div>
              <div className="ml-4 flex-1 min-w-0">
                <p className="text-sm font-semibold text-white/90 truncate overflow-hidden">{user?.email}</p>
                <button
                  onClick={handleSignOut}
                  className="text-xs text-white/60 hover:text-white/90 flex items-center mt-1 transition-colors duration-200 truncate"
                >
                  <LogOut className="h-3 w-3 mr-1" />
                  Terminate Session
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* AI Chatbot */}
      <div className={`fixed bottom-8 right-8 z-50 transition-all duration-500 ${chatOpen ? 'w-96 h-96' : 'w-16 h-16'}`}>
        {!chatOpen ? (
          <button
            onClick={() => setChatOpen(true)}
            className="w-16 h-16 rounded-full bg-white/10 backdrop-blur-2xl border border-white/20 flex items-center justify-center hover:bg-white/20 transition-all duration-300 hover:scale-110 shadow-2xl"
          >
            <MessageCircle className="h-6 w-6 text-white" />
          </button>
        ) : (
          <div className={`bg-black/20 backdrop-blur-2xl border border-white/10 rounded-3xl shadow-2xl transition-all duration-300 ${chatMinimized ? 'h-16' : 'h-96'}`}>
            <div className="flex items-center justify-between p-6 border-b border-white/10">
              <div className="flex items-center space-x-3">
                <div className="w-3 h-3 bg-green-400 rounded-full animate-pulse"></div>
                <h3 className="text-white font-semibold tracking-wide">AI ASSISTANT</h3>
              </div>
              <div className="flex items-center space-x-2">
                <button
                  onClick={() => setChatMinimized(!chatMinimized)}
                  className="p-2 hover:bg-white/10 rounded-lg transition-colors duration-200"
                >
                  {chatMinimized ? <Maximize2 className="h-4 w-4 text-white/70" /> : <Minimize2 className="h-4 w-4 text-white/70" />}
                </button>
                <button
                  onClick={() => setChatOpen(false)}
                  className="p-2 hover:bg-white/10 rounded-lg transition-colors duration-200"
                >
                  <X className="h-4 w-4 text-white/70" />
                </button>
              </div>
            </div>
            
            {!chatMinimized && (
              <>
                <div className="flex-1 p-6 space-y-4 h-64 overflow-y-auto">
                  {chatMessages.map((msg, index) => (
                    <div key={index} className={`flex ${msg.type === 'user' ? 'justify-end' : 'justify-start'}`}>
                      <div className={`max-w-xs px-4 py-3 rounded-2xl ${
                        msg.type === 'user' 
                          ? 'bg-white/10 backdrop-blur-sm text-white border border-white/20' 
                          : 'bg-white/5 backdrop-blur-sm text-white/90 border border-white/10'
                      }`}>
                        <p className="text-sm font-medium">{msg.message}</p>
                      </div>
                    </div>
                  ))}
                </div>
                
                <div className="p-6 border-t border-white/10">
                  <div className="flex items-center space-x-3">
                    <input
                      type="text"
                      value={chatMessage}
                      onChange={(e) => setChatMessage(e.target.value)}
                      onKeyPress={(e) => e.key === 'Enter' && sendMessage()}
                      placeholder="Ask me anything..."
                      className="flex-1 bg-white/5 backdrop-blur-sm border border-white/20 rounded-xl px-4 py-3 text-white placeholder-white/50 focus:outline-none focus:border-white/40 transition-all duration-200"
                    />
                    <button
                      onClick={sendMessage}
                      className="p-3 bg-white/10 backdrop-blur-sm border border-white/20 rounded-xl hover:bg-white/20 transition-all duration-200"
                    >
                      <Send className="h-4 w-4 text-white" />
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>
        )}
      </div>

      <div className="md:pl-80 flex flex-col flex-1 relative z-10">
        <div className="sticky top-0 z-20 md:hidden p-4">
          <button
            type="button"
            className="h-12 w-12 inline-flex items-center justify-center rounded-2xl bg-white/10 backdrop-blur-2xl border border-white/20 text-white hover:bg-white/20 focus:outline-none transition-all duration-300 shadow-2xl"
            onClick={() => setSidebarOpen(true)}
          >
            <Menu className="h-6 w-6" />
          </button>
        </div>
        
        <main className="flex-1">
          <div className="py-4 sm:py-6 lg:py-8">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
              {children}
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}