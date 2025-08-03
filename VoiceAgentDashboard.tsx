// src/components/VoiceAgentDashboard.tsx
// FIXED VERSION with correct import paths

import React, { useState, useEffect } from 'react';
import { 
  Phone, PhoneCall, PhoneIncoming, PhoneOutgoing, Calendar, Users, MessageCircle, 
  Settings, PlayCircle, PauseCircle, AlertTriangle, CheckCircle, Clock, 
  TrendingUp, Mic, Volume2, BarChart3, UserPlus, HelpCircle, Star,
  RefreshCw, Filter, Search, Download, Eye, EyeOff
} from 'lucide-react';
// FIXED: Changed to match your actual file name (with 's' at the end)
import { comprehensiveRetellService } from '../services/comprehensiveRetellServices';
import { supabase } from '../lib/supabase';

interface VoiceAgent {
  agent_id: string;
  agent_name: string;
  voice_id: string;
  language: string;
  agent_type: 'outbound' | 'inbound' | 'hybrid';
  category: 'reminder' | 'followup' | 'survey' | 'qualify' | 'schedule' | 'faq';
  status: 'active' | 'inactive' | 'configuring';
  total_calls?: number;
  success_rate?: number;
  avg_duration?: number;
  last_call?: string;
}

interface CallMetrics {
  total_calls_today: number;
  successful_calls: number;
  failed_calls: number;
  avg_call_duration: number;
  active_calls: number;
  call_volume_by_hour: Array<{ hour: number; calls: number }>;
  agent_performance: Array<{ agent_type: string; success_rate: number; call_count: number }>;
}

interface ActiveCall {
  call_id: string;
  agent_type: string;
  customer_name: string;
  customer_phone: string;
  start_time: string;
  duration: number;
  status: 'connecting' | 'ongoing' | 'wrapping_up';
  purpose: string;
}

interface QuickAction {
  id: string;
  title: string;
  description: string;
  icon: any;
  color: string;
  agent_type: string;
  action: () => void;
}

export default function VoiceAgentDashboard() {
  const [agents, setAgents] = useState<VoiceAgent[]>([]);
  const [activeCalls, setActiveCalls] = useState<ActiveCall[]>([]);
  const [callMetrics, setCallMetrics] = useState<CallMetrics>({
    total_calls_today: 0,
    successful_calls: 0,
    failed_calls: 0,
    avg_call_duration: 0,
    active_calls: 0,
    call_volume_by_hour: [],
    agent_performance: []
  });
  const [loading, setLoading] = useState(true);
  const [selectedAgent, setSelectedAgent] = useState<string | null>(null);
  const [filterType, setFilterType] = useState<'all' | 'outbound' | 'inbound'>('all');
  const [showInactiveAgents, setShowInactiveAgents] = useState(false);

  // Create a fallback service object if the import doesn't work
  const safeRetellService = comprehensiveRetellService || {
    createAppointmentReminderAgent: async () => ({ agent_id: 'mock', agent_name: 'Mock Agent' }),
    createMissedAppointmentAgent: async () => ({ agent_id: 'mock', agent_name: 'Mock Agent' }),
    createSatisfactionSurveyAgent: async () => ({ agent_id: 'mock', agent_name: 'Mock Agent' }),
    createIncomingQualifyingAgent: async () => ({ agent_id: 'mock', agent_name: 'Mock Agent' }),
    createSchedulingAgent: async () => ({ agent_id: 'mock', agent_name: 'Mock Agent' }),
    createFAQAgent: async () => ({ agent_id: 'mock', agent_name: 'Mock Agent' }),
    getAgents: async () => []
  };

  const agentConfigs = [
    {
      type: 'reminder',
      name: 'Appointment Reminder & Scheduler',
      description: 'Confirms appointments and handles rescheduling',
      category: 'outbound',
      icon: Calendar,
      color: 'bg-blue-500',
      createFunction: () => safeRetellService.createAppointmentReminderAgent()
    },
    {
      type: 'followup',
      name: 'Missed Appointment Follow-up',
      description: 'Re-engages no-show customers with rescheduling',
      category: 'outbound',
      icon: PhoneOutgoing,
      color: 'bg-orange-500',
      createFunction: () => safeRetellService.createMissedAppointmentAgent()
    },
    {
      type: 'survey',
      name: 'Satisfaction Survey Agent',
      description: 'Post-service customer satisfaction calls',
      category: 'outbound',
      icon: Star,
      color: 'bg-purple-500',
      createFunction: () => safeRetellService.createSatisfactionSurveyAgent()
    },
    {
      type: 'qualify',
      name: 'Incoming Call Qualifier',
      description: 'First contact for all incoming calls',
      category: 'inbound',
      icon: PhoneIncoming,
      color: 'bg-green-500',
      createFunction: () => safeRetellService.createIncomingQualifyingAgent()
    },
    {
      type: 'schedule',
      name: 'Appointment Scheduler',
      description: 'Dedicated booking and scheduling agent',
      category: 'inbound',
      icon: Users,
      color: 'bg-indigo-500',
      createFunction: () => safeRetellService.createSchedulingAgent()
    },
    {
      type: 'faq',
      name: 'FAQ & Information Agent',
      description: 'Answers questions about services and policies',
      category: 'inbound',
      icon: HelpCircle,
      color: 'bg-teal-500',
      createFunction: () => safeRetellService.createFAQAgent()
    }
  ];

  useEffect(() => {
    loadDashboardData();
    
    // Set up real-time subscriptions for active calls (with error handling)
    let callSubscription: any;
    try {
      callSubscription = supabase
        .schema('auto_service_demo')
        .from('call_logs')
        .on('INSERT', (payload) => {
          if (payload.new.call_outcome === 'in_progress') {
            loadActiveCalls();
          }
        })
        .on('UPDATE', (payload) => {
          if (payload.new.call_outcome !== 'in_progress') {
            loadActiveCalls();
            loadCallMetrics();
          }
        })
        .subscribe();
    } catch (error) {
      console.warn('Could not set up real-time subscriptions:', error);
    }

    // Refresh data every 30 seconds
    const interval = setInterval(loadDashboardData, 30000);

    return () => {
      if (callSubscription) {
        callSubscription.unsubscribe();
      }
      clearInterval(interval);
    };
  }, []);

  const loadDashboardData = async () => {
    setLoading(true);
    try {
      await Promise.all([
        loadAgents(),
        loadActiveCalls(),
        loadCallMetrics()
      ]);
    } catch (error) {
      console.error('Failed to load dashboard data:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadAgents = async () => {
    try {
      // Get agents from Retell API if configured and service is available
      let retellAgents = [];
      if (import.meta.env.VITE_RETELL_API_KEY && safeRetellService.getAgents) {
        try {
          retellAgents = await safeRetellService.getAgents();
        } catch (error) {
          console.warn('Retell API not available, using fallback data:', error);
        }
      }

      // Use agent configs as base if no Retell agents found
      const baseAgents = retellAgents.length > 0 ? retellAgents : agentConfigs;

      // Enhance with stats from our database
      const agentsWithStats = await Promise.all(
        baseAgents.map(async (agent) => {
          const agentName = retellAgents.length > 0 ? agent.agent_name : agent.name;
          const agentType = getCallTypeFromAgentName(agentName);
          
          let callData = [];
          try {
            const { data, error } = await supabase
              .schema('auto_service_demo')
              .from('call_logs')
              .select('call_outcome, call_duration, call_date')
              .eq('call_type', agentType)
              .gte('call_date', new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString());
            
            if (!error) {
              callData = data || [];
            }
          } catch (error) {
            console.warn('Could not load call data for agent:', agentName, error);
          }

          const totalCalls = callData.length;
          const successfulCalls = callData.filter(c => 
            c.call_outcome === 'successful' || c.call_outcome === 'completed'
          ).length;
          const avgDuration = totalCalls > 0 
            ? callData.reduce((sum, call) => sum + (call.call_duration || 0), 0) / totalCalls 
            : 0;
          const lastCall = totalCalls > 0 
            ? callData.sort((a, b) => new Date(b.call_date).getTime() - new Date(a.call_date).getTime())[0].call_date
            : null;

          return {
            agent_id: retellAgents.length > 0 ? agent.agent_id : `mock_${agent.type}`,
            agent_name: agentName,
            voice_id: retellAgents.length > 0 ? agent.voice_id : '11labs-default',
            language: retellAgents.length > 0 ? agent.language : 'en-US',
            agent_type: agentConfigs.find(c => c.name === agentName)?.category as any || 'hybrid',
            category: agent.type || getAgentCategoryFromName(agentName),
            status: 'active' as const,
            total_calls: totalCalls,
            success_rate: totalCalls > 0 ? (successfulCalls / totalCalls) * 100 : 0,
            avg_duration: Math.round(avgDuration),
            last_call: lastCall
          };
        })
      );
      
      setAgents(agentsWithStats);
    } catch (error) {
      console.error('Failed to load agents:', error);
      // Fallback to showing agent configs with zero stats
      const fallbackAgents = agentConfigs.map(config => ({
        agent_id: `fallback_${config.type}`,
        agent_name: config.name,
        voice_id: '11labs-default',
        language: 'en-US',
        agent_type: config.category as any,
        category: config.type as any,
        status: 'inactive' as const,
        total_calls: 0,
        success_rate: 0,
        avg_duration: 0,
        last_call: null
      }));
      setAgents(fallbackAgents);
    }
  };

  const loadActiveCalls = async () => {
    try {
      const { data, error } = await supabase
        .schema('auto_service_demo')
        .from('call_logs')
        .select(`
          retell_call_id,
          call_date,
          call_type,
          call_outcome,
          customers!inner(name, phone)
        `)
        .eq('call_outcome', 'in_progress')
        .order('call_date', { ascending: false });

      if (error) throw error;

      const calls: ActiveCall[] = (data || []).map(call => ({
        call_id: call.retell_call_id,
        agent_type: call.call_type,
        customer_name: call.customers.name,
        customer_phone: call.customers.phone,
        start_time: call.call_date,
        duration: Math.floor((Date.now() - new Date(call.call_date).getTime()) / 1000),
        status: 'ongoing',
        purpose: getPurposeFromCallType(call.call_type)
      }));

      setActiveCalls(calls);
    } catch (error) {
      console.error('Failed to load active calls:', error);
      setActiveCalls([]);
    }
  };

  const loadCallMetrics = async () => {
    try {
      const today = new Date();
      today.setHours(0, 0, 0, 0);

      const { data, error } = await supabase
        .schema('auto_service_demo')
        .from('call_logs')
        .select('call_outcome, call_duration, call_date, call_type')
        .gte('call_date', today.toISOString());

      if (error) throw error;

      const calls = data || [];
      const successful = calls.filter(c => 
        c.call_outcome === 'successful' || c.call_outcome === 'completed'
      ).length;
      const failed = calls.filter(c => 
        c.call_outcome === 'failed' || c.call_outcome === 'no_answer'
      ).length;
      const avgDuration = calls.length > 0 
        ? calls.reduce((sum, call) => sum + (call.call_duration || 0), 0) / calls.length 
        : 0;

      // Generate hourly call volume
      const hourlyVolume = Array.from({ length: 24 }, (_, hour) => ({
        hour,
        calls: calls.filter(call => 
          new Date(call.call_date).getHours() === hour
        ).length
      }));

      // Agent performance
      const agentPerformance = agentConfigs.map(config => {
        const agentCalls = calls.filter(c => c.call_type?.includes(config.type));
        const successCount = agentCalls.filter(c => 
          c.call_outcome === 'successful' || c.call_outcome === 'completed'
        ).length;
        
        return {
          agent_type: config.type,
          success_rate: agentCalls.length > 0 ? (successCount / agentCalls.length) * 100 : 0,
          call_count: agentCalls.length
        };
      });

      setCallMetrics({
        total_calls_today: calls.length,
        successful_calls: successful,
        failed_calls: failed,
        avg_call_duration: Math.round(avgDuration),
        active_calls: activeCalls.length,
        call_volume_by_hour: hourlyVolume,
        agent_performance: agentPerformance
      });
    } catch (error) {
      console.error('Failed to load call metrics:', error);
    }
  };

  const getCallTypeFromAgentName = (agentName: string): string => {
    if (agentName.includes('Reminder')) return 'appointment_reminder';
    if (agentName.includes('Missed')) return 'missed_appointment_followup';
    if (agentName.includes('Satisfaction')) return 'satisfaction_survey';
    if (agentName.includes('Qualifier')) return 'incoming_qualifier';
    if (agentName.includes('Scheduler')) return 'scheduling';
    if (agentName.includes('FAQ')) return 'faq';
    return 'general';
  };

  const getAgentCategoryFromName = (agentName: string): string => {
    if (agentName.includes('Reminder')) return 'reminder';
    if (agentName.includes('Missed')) return 'followup';
    if (agentName.includes('Satisfaction')) return 'survey';
    if (agentName.includes('Qualifier')) return 'qualify';
    if (agentName.includes('Scheduler')) return 'schedule';
    if (agentName.includes('FAQ')) return 'faq';
    return 'general';
  };

  const getPurposeFromCallType = (callType: string): string => {
    const purposes: Record<string, string> = {
      'appointment_reminder': 'Appointment Confirmation',
      'missed_appointment_followup': 'Follow-up & Reschedule',
      'satisfaction_survey': 'Customer Feedback',
      'incoming_qualifier': 'Initial Contact',
      'scheduling': 'Appointment Booking',
      'faq': 'Information Request'
    };
    return purposes[callType] || 'General Service';
  };

  const createAgent = async (agentType: string) => {
    setLoading(true);
    try {
      const config = agentConfigs.find(c => c.type === agentType);
      if (config) {
        await config.createFunction();
        await loadAgents();
        alert(`${config.name} created successfully!`);
      }
    } catch (error) {
      console.error('Failed to create agent:', error);
      alert('Failed to create agent. Please check your configuration.');
    } finally {
      setLoading(false);
    }
  };

  const filteredAgents = agents.filter(agent => {
    if (filterType !== 'all' && agent.agent_type !== filterType) return false;
    if (!showInactiveAgents && agent.status !== 'active') return false;
    return true;
  });

  const formatDuration = (seconds: number): string => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const quickActions: QuickAction[] = [
    {
      id: 'bulk-reminders',
      title: 'Send Bulk Reminders',
      description: 'Trigger reminders for all tomorrow\'s appointments',
      icon: Calendar,
      color: 'bg-blue-500',
      agent_type: 'reminder',
      action: async () => {
        try {
          // Get tomorrow's appointments needing reminders
          const tomorrow = new Date();
          tomorrow.setDate(tomorrow.getDate() + 1);
          const startOfTomorrow = new Date(tomorrow);
          startOfTomorrow.setHours(0, 0, 0, 0);
          const endOfTomorrow = new Date(tomorrow);
          endOfTomorrow.setHours(23, 59, 59, 999);

          const { data: appointments } = await supabase
            .schema('auto_service_demo')
            .from('appointments')
            .select('id, customers(name, phone)')
            .gte('start_time', startOfTomorrow.toISOString())
            .lte('start_time', endOfTomorrow.toISOString())
            .in('status', ['scheduled', 'confirmed']);

          if (appointments && appointments.length > 0) {
            alert(`Would trigger ${appointments.length} reminder calls for tomorrow's appointments`);
            console.log('Bulk reminders would be triggered for:', appointments);
          } else {
            alert('No appointments found for tomorrow');
          }
        } catch (error) {
          console.error('Failed to load appointments:', error);
          alert('Failed to load appointments for reminders');
        }
      }
    },
    {
      id: 'followup-noshows',
      title: 'Follow Up No-Shows',
      description: 'Call all customers who missed appointments today',
      icon: PhoneOutgoing,
      color: 'bg-orange-500',
      agent_type: 'followup',
      action: async () => {
        try {
          const today = new Date();
          today.setHours(0, 0, 0, 0);
          const endOfToday = new Date(today);
          endOfToday.setHours(23, 59, 59, 999);

          const { data: noShows } = await supabase
            .schema('auto_service_demo')
            .from('appointments')
            .select('id, customers(name, phone)')
            .gte('start_time', today.toISOString())
            .lte('start_time', endOfToday.toISOString())
            .eq('status', 'no_show');

          if (noShows && noShows.length > 0) {
            alert(`Would trigger ${noShows.length} follow-up calls for today's no-shows`);
            console.log('No-show follow-ups would be triggered for:', noShows);
          } else {
            alert('No missed appointments found for today');
          }
        } catch (error) {
          console.error('Failed to load no-shows:', error);
          alert('Failed to load no-show appointments');
        }
      }
    },
    {
      id: 'satisfaction-surveys',
      title: 'Send Satisfaction Surveys',
      description: 'Survey customers who completed service this week',
      icon: Star,
      color: 'bg-purple-500',
      agent_type: 'survey',
      action: async () => {
        try {
          const weekAgo = new Date();
          weekAgo.setDate(weekAgo.getDate() - 7);

          const { data: completedServices } = await supabase
            .schema('auto_service_demo')
            .from('appointments')
            .select('id, customers(name, phone)')
            .gte('start_time', weekAgo.toISOString())
            .eq('status', 'completed');

          if (completedServices && completedServices.length > 0) {
            alert(`Would trigger ${completedServices.length} satisfaction survey calls`);
            console.log('Satisfaction surveys would be triggered for:', completedServices);
          } else {
            alert('No completed services found this week');
          }
        } catch (error) {
          console.error('Failed to load completed services:', error);
          alert('Failed to load completed services');
        }
      }
    }
  ];

  if (loading && agents.length === 0) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-black text-white tracking-tight">
            VOICE AGENT CONTROL CENTER
          </h1>
          <p className="text-white/70 mt-2 font-medium">
            Comprehensive AI voice system for customer service automation
          </p>
        </div>
        <div className="flex items-center space-x-3">
          <button
            onClick={() => setShowInactiveAgents(!showInactiveAgents)}
            className={`px-3 py-2 rounded-lg border text-sm font-bold transition-all ${
              showInactiveAgents 
                ? 'bg-white/20 border-white/30 text-white' 
                : 'bg-white/5 border-white/10 text-white/70'
            }`}
          >
            <Eye className="h-4 w-4 mr-1 inline" />
            {showInactiveAgents ? 'HIDE' : 'SHOW'} INACTIVE
          </button>
          <select
            value={filterType}
            onChange={(e) => setFilterType(e.target.value as any)}
            className="px-3 py-2 bg-white/10 border border-white/20 rounded-lg text-white text-sm font-bold"
          >
            <option value="all">ALL AGENTS</option>
            <option value="outbound">OUTBOUND ONLY</option>
            <option value="inbound">INBOUND ONLY</option>
          </select>
          <button
            onClick={loadDashboardData}
            className="px-3 py-2 bg-white/20 hover:bg-white/30 rounded-lg border border-white/20 text-white text-sm font-bold transition-all"
          >
            <RefreshCw className="h-4 w-4 mr-1 inline" />
            REFRESH
          </button>
        </div>
      </div>

      {/* Metrics Overview */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="bg-white/5 backdrop-blur-2xl rounded-xl border border-white/10 p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-white/70 text-sm font-medium">CALLS TODAY</p>
              <p className="text-2xl font-black text-white">{callMetrics.total_calls_today}</p>
            </div>
            <BarChart3 className="h-8 w-8 text-blue-400" />
          </div>
        </div>

        <div className="bg-white/5 backdrop-blur-2xl rounded-xl border border-white/10 p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-white/70 text-sm font-medium">SUCCESSFUL</p>
              <p className="text-2xl font-black text-green-400">{callMetrics.successful_calls}</p>
            </div>
            <CheckCircle className="h-8 w-8 text-green-400" />
          </div>
        </div>

        <div className="bg-white/5 backdrop-blur-2xl rounded-xl border border-white/10 p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-white/70 text-sm font-medium">FAILED</p>
              <p className="text-2xl font-black text-red-400">{callMetrics.failed_calls}</p>
            </div>
            <AlertTriangle className="h-8 w-8 text-red-400" />
          </div>
        </div>

        <div className="bg-white/5 backdrop-blur-2xl rounded-xl border border-white/10 p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-white/70 text-sm font-medium">AVG DURATION</p>
              <p className="text-2xl font-black text-white">{formatDuration(callMetrics.avg_call_duration)}</p>
            </div>
            <Clock className="h-8 w-8 text-purple-400" />
          </div>
        </div>

        <div className="bg-white/5 backdrop-blur-2xl rounded-xl border border-white/10 p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-white/70 text-sm font-medium">ACTIVE CALLS</p>
              <p className="text-2xl font-black text-orange-400">{activeCalls.length}</p>
            </div>
            <PhoneCall className="h-8 w-8 text-orange-400" />
          </div>
        </div>
      </div>

      {/* Active Calls */}
      {activeCalls.length > 0 && (
        <div className="bg-white/5 backdrop-blur-2xl rounded-xl border border-white/10">
          <div className="p-4 border-b border-white/10">
            <h2 className="text-xl font-black text-white flex items-center">
              <PhoneCall className="h-5 w-5 mr-2 text-green-400" />
              ACTIVE CALLS ({activeCalls.length})
            </h2>
          </div>
          <div className="p-4">
            <div className="space-y-3">
              {activeCalls.map((call) => (
                <div key={call.call_id} className="bg-white/5 backdrop-blur-sm rounded-lg border border-white/10 p-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-4">
                      <div className="flex items-center">
                        <div className="w-2 h-2 bg-green-400 rounded-full animate-pulse mr-2"></div>
                        <Mic className="h-4 w-4 text-green-400" />
                      </div>
                      <div>
                        <p className="font-bold text-white">{call.customer_name}</p>
                        <p className="text-sm text-white/70">{call.customer_phone}</p>
                      </div>
                      <div className="bg-white/10 px-2 py-1 rounded text-xs font-bold text-white">
                        {call.purpose}
                      </div>
                      <div className="bg-blue-500/20 px-2 py-1 rounded text-xs font-bold text-blue-400">
                        {call.agent_type.replace(/_/g, ' ').toUpperCase()}
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-bold text-white">{formatDuration(call.duration)}</p>
                      <p className="text-xs text-white/70">Duration</p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Voice Agents Grid */}
      <div className="bg-white/5 backdrop-blur-2xl rounded-xl border border-white/10">
        <div className="p-4 border-b border-white/10">
          <h2 className="text-xl font-black text-white flex items-center">
            <Volume2 className="h-5 w-5 mr-2 text-blue-400" />
            VOICE AGENTS ({filteredAgents.length})
          </h2>
        </div>
        <div className="p-4">
          <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-4">
            {filteredAgents.map((agent) => {
              const config = agentConfigs.find(c => c.name === agent.agent_name);
              const IconComponent = config?.icon || Mic;
              
              return (
                <div 
                  key={agent.agent_id} 
                  className={`bg-white/5 backdrop-blur-sm rounded-lg border transition-all cursor-pointer ${
                    selectedAgent === agent.agent_id 
                      ? 'border-blue-400/50 bg-blue-400/10' 
                      : 'border-white/10 hover:border-white/20'
                  }`}
                  onClick={() => setSelectedAgent(selectedAgent === agent.agent_id ? null : agent.agent_id)}
                >
                  <div className="p-4">
                    <div className="flex items-center justify-between mb-3">
                      <div className="flex items-center">
                        <div className={`w-3 h-3 rounded-full mr-2 ${
                          agent.status === 'active' ? 'bg-green-400' : 
                          agent.status === 'configuring' ? 'bg-yellow-400' : 'bg-gray-400'
                        }`}></div>
                        <IconComponent className={`h-5 w-5 mr-2 ${config?.color.replace('bg-', 'text-').replace('-500', '-400')}`} />
                        <div className={`px-2 py-1 rounded text-xs font-bold ${
                          agent.agent_type === 'outbound' ? 'bg-orange-500/20 text-orange-400' :
                          agent.agent_type === 'inbound' ? 'bg-green-500/20 text-green-400' :
                          'bg-blue-500/20 text-blue-400'
                        }`}>
                          {agent.agent_type.toUpperCase()}
                        </div>
                      </div>
                      <button
                        onClick={async (e) => {
                          e.stopPropagation();
                          try {
                            setLoading(`test-${agent.agent_id}`);
                            
                            const testCustomer = {
                              id: 'test-customer-id',
                              name: 'Test Customer',
                              phone: '+1234567890'
                            };
                            
                            switch (agent.category) {
                              case 'reminder':
                                alert(`Would initiate appointment reminder test call to ${testCustomer.name}`);
                                break;
                              case 'followup':
                                alert(`Would initiate missed appointment follow-up test call to ${testCustomer.name}`);
                                break;
                              case 'survey':
                                alert(`Would initiate satisfaction survey test call to ${testCustomer.name}`);
                                break;
                              case 'qualify':
                                alert(`Incoming qualifier agent ready - waiting for incoming calls`);
                                break;
                              case 'schedule':
                                alert(`Scheduling agent ready - waiting for booking requests`);
                                break;
                              case 'faq':
                                alert(`FAQ agent ready - waiting for information requests`);
                                break;
                              default:
                                alert(`Would initiate test call with ${agent.agent_name}`);
                            }
                          } catch (error) {
                            console.error('Test call failed:', error);
                            alert('Test call failed. Please check agent configuration.');
                          } finally {
                            setLoading(null);
                          }
                        }}
                        disabled={loading === `test-${agent.agent_id}`}
                        className="p-2 bg-green-500/20 hover:bg-green-500/30 rounded-lg border border-green-500/30 text-green-400 hover:text-green-300 transition-all"
                      >
                        {loading === `test-${agent.agent_id}` ? (
                          <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-green-400"></div>
                        ) : (
                          <PlayCircle className="h-4 w-4" />
                        )}
                      </button>
                    </div>
                    
                    <h3 className="font-bold text-white text-sm mb-2">{agent.agent_name}</h3>
                    
                    <div className="grid grid-cols-2 gap-3 text-xs">
                      <div>
                        <p className="text-white/50">Voice</p>
                        <p className="text-white font-medium">{agent.voice_id}</p>
                      </div>
                      <div>
                        <p className="text-white/50">Language</p>
                        <p className="text-white font-medium">{agent.language}</p>
                      </div>
                      <div>
                        <p className="text-white/50">Calls (30d)</p>
                        <p className="text-white font-medium">{agent.total_calls || 0}</p>
                      </div>
                      <div>
                        <p className="text-white/50">Success Rate</p>
                        <p className={`font-medium ${
                          (agent.success_rate || 0) >= 80 ? 'text-green-400' : 
                          (agent.success_rate || 0) >= 60 ? 'text-yellow-400' : 'text-red-400'
                        }`}>
                          {agent.success_rate?.toFixed(1) || '0.0'}%
                        </p>
                      </div>
                    </div>

                    {agent.last_call && (
                      <div className="mt-3 pt-3 border-t border-white/10">
                        <p className="text-xs text-white/50">Last Call</p>
                        <p className="text-xs text-white font-medium">
                          {new Date(agent.last_call).toLocaleDateString()} at{' '}
                          {new Date(agent.last_call).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Create Missing Agents */}
          {agentConfigs.length > filteredAgents.length && (
            <div className="mt-6 p-4 bg-white/5 rounded-lg border border-white/10">
              <h4 className="font-bold text-white mb-3">CREATE MISSING AGENTS</h4>
              {!import.meta.env.VITE_RETELL_API_KEY && (
                <div className="mb-4 p-3 bg-yellow-500/20 border border-yellow-500/30 rounded-lg">
                  <p className="text-yellow-400 text-sm font-medium">
                    ⚠️ Retell API key not configured. Add VITE_RETELL_API_KEY to environment variables to create real agents.
                  </p>
                </div>
              )}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {agentConfigs
                  .filter(config => !agents.some(agent => agent.agent_name === config.name))
                  .map((config) => (
                    <button
                      key={config.type}
                      onClick={() => createAgent(config.type)}
                      disabled={loading}
                      className={`p-3 ${config.color}/20 hover:${config.color}/30 rounded-lg border ${config.color}/30 text-left transition-all disabled:opacity-50`}
                    >
                      <config.icon className={`h-5 w-5 mb-2 ${config.color.replace('bg-', 'text-').replace('-500', '-400')}`} />
                      <h5 className="font-bold text-white text-sm">{config.name}</h5>
                      <p className="text-xs text-white/70">{config.description}</p>
                      {loading && (
                        <div className="mt-2 flex items-center text-xs text-white/50">
                          <div className="animate-spin rounded-full h-3 w-3 border-b border-white mr-2"></div>
                          Creating...
                        </div>
                      )}
                    </button>
                  ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Quick Actions */}
      <div className="bg-white/5 backdrop-blur-2xl rounded-xl border border-white/10">
        <div className="p-4 border-b border-white/10">
          <h2 className="text-xl font-black text-white">QUICK ACTIONS</h2>
        </div>
        <div className="p-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {quickActions.map((action) => (
              <button
                key={action.id}
                onClick={action.action}
                className={`p-4 ${action.color}/20 hover:${action.color}/30 rounded-lg border ${action.color}/30 text-left transition-all`}
              >
                <action.icon className={`h-6 w-6 mb-2 ${action.color.replace('bg-', 'text-').replace('-500', '-400')}`} />
                <h3 className="font-bold text-white text-sm">{action.title}</h3>
                <p className="text-xs text-white/70 mt-1">{action.description}</p>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}