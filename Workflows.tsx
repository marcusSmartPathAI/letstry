import React, { useState } from 'react';
import { Play, Zap, Settings, MessageSquare, Calendar, Phone, Bell } from 'lucide-react';
import { useNotificationContext } from '../context/NotificationContext';

export default function Workflows() {
  const [loading, setLoading] = useState<string | null>(null);
  const { showSuccess, showError, showInfo } = useNotificationContext();

  const triggerWorkflow = async (workflowName: string, payload?: any) => {
    setLoading(workflowName);
    
    try {
      const n8nWebhookUrl = import.meta.env.VITE_N8N_WEBHOOK_URL;
      
      if (!n8nWebhookUrl) {
        throw new Error('N8N webhook URL not configured');
      }

      const response = await fetch(`${n8nWebhookUrl}/${workflowName}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload || {}),
      });

      if (!response.ok) {
        throw new Error(`Workflow failed: ${response.statusText}`);
      }

      const result = await response.json();
      showSuccess(`${workflowName} workflow triggered successfully`, 'Check your n8n dashboard for execution details');
      console.log('Workflow result:', result);
    } catch (error: any) {
      showError(`${workflowName} workflow failed`, error.message);
    } finally {
      setLoading(null);
    }
  };

  const triggerRetellAgent = async (action: string, customerId?: string) => {
    setLoading(`retell-${action}`);
    
    try {
      const retellApiKey = import.meta.env.VITE_RETELL_API_KEY;
      
      if (!retellApiKey) {
        showInfo('Retell AI integration not configured', 'Please add your Retell API key to environment variables');
        return;
      }

      // This would be replaced with actual Retell API calls
      showInfo(`Retell AI ${action} triggered`, 'This would initiate a voice agent call in production');
      
      // Example of how you might trigger a call log entry
      if (action === 'initiate-call' && customerId) {
        // Simulate creating a call log entry
        console.log(`Initiating Retell call for customer: ${customerId}`);
      }
    } catch (error: any) {
      showError(`Retell ${action} failed`, error.message);
    } finally {
      setLoading(null);
    }
  };

  const workflows = [
    {
      id: 'appointment-reminder',
      name: 'Appointment Reminder',
      description: 'Send automated reminders to customers about upcoming appointments',
      icon: Calendar,
      color: 'bg-blue-500',
      textColor: 'text-blue-600',
      bgColor: 'bg-blue-50',
    },
    {
      id: 'follow-up-call',
      name: 'Follow-up Call Schedule',
      description: 'Schedule follow-up calls for completed services or missed appointments',
      icon: Phone,
      color: 'bg-green-500',
      textColor: 'text-green-600',
      bgColor: 'bg-green-50',
    },
    {
      id: 'service-complete',
      name: 'Service Completion Flow',
      description: 'Trigger notifications and follow-up actions when a service is completed',
      icon: Settings,
      color: 'bg-purple-500',
      textColor: 'text-purple-600',
      bgColor: 'bg-purple-50',
    },
    {
      id: 'customer-satisfaction',
      name: 'Customer Satisfaction Survey',
      description: 'Send satisfaction surveys via SMS or email after service completion',
      icon: MessageSquare,
      color: 'bg-orange-500',
      textColor: 'text-orange-600',
      bgColor: 'bg-orange-50',
    },
  ];

  const retellActions = [
    {
      id: 'initiate-call',
      name: 'Initiate Voice Call',
      description: 'Start an AI-powered voice call with a customer',
      icon: Phone,
    },
    {
      id: 'lookup-customer',
      name: 'Customer Lookup',
      description: 'Look up customer information during a call',
      icon: MessageSquare,
    },
    {
      id: 'schedule-callback',
      name: 'Schedule Callback',
      description: 'Schedule a callback for a later time',
      icon: Calendar,
    },
  ];

  return (
    <div className="space-y-6 sm:space-y-8 min-h-screen">
      <div>
        <h1 className="text-2xl sm:text-3xl lg:text-4xl font-black text-white tracking-tight">
          WORKFLOWS
        </h1>
        <p className="text-sm sm:text-base lg:text-lg text-white/70 mt-2 font-medium tracking-wide">
          TRIGGER N8N WORKFLOWS AND MANAGE RETELL AI VOICE AGENT INTEGRATIONS
        </p>
      </div>

      {/* N8N Workflows */}
      <div className="bg-white/5 backdrop-blur-2xl shadow-2xl rounded-2xl sm:rounded-3xl border border-white/10 overflow-hidden">
        <div className="p-4 sm:p-6 border-b border-white/10 bg-white/5 backdrop-blur-sm">
          <div className="flex items-center">
            <Zap className="h-5 w-5 sm:h-6 sm:w-6 text-blue-400 mr-2 sm:mr-3" />
            <h2 className="text-lg sm:text-xl font-black text-white tracking-wide">N8N WORKFLOWS</h2>
          </div>
        </div>
        
        <div className="p-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {workflows.map((workflow) => (
              <div key={workflow.id} className="bg-white/5 backdrop-blur-2xl border border-white/10 rounded-xl sm:rounded-2xl p-4 sm:p-6 hover:shadow-2xl hover:border-white/20 transition-all duration-300 hover:scale-105">
                <div className="flex items-start justify-between">
                  <div className="flex items-center">
                    <div className="p-3 rounded-xl bg-white/10 backdrop-blur-sm border border-white/20">
                      <workflow.icon className="h-5 w-5 sm:h-6 sm:w-6 text-white" />
                    </div>
                    <div className="ml-3 sm:ml-4">
                      <h3 className="text-sm sm:text-lg font-bold text-white tracking-wide">{workflow.name.toUpperCase()}</h3>
                      <p className="text-xs sm:text-sm text-white/70 font-medium">{workflow.description}</p>
                    </div>
                  </div>
                </div>
                
                <div className="mt-4">
                  <button
                    onClick={() => triggerWorkflow(workflow.id)}
                    disabled={loading === workflow.id}
                    className="inline-flex items-center px-4 py-2 border border-transparent rounded-lg shadow-sm text-sm font-medium text-white bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-200 transform hover:scale-105"
                  >
                    {loading === workflow.id ? (
                      <>
                        <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                        TRIGGERING...
                      </>
                    ) : (
                      <>
                        <Play className="h-4 w-4 mr-2" />
                        TRIGGER WORKFLOW
                      </>
                    )}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Retell AI Integration */}
      <div className="bg-white/5 backdrop-blur-2xl shadow-2xl rounded-2xl sm:rounded-3xl border border-white/10 overflow-hidden">
        <div className="p-4 sm:p-6 border-b border-white/10 bg-white/5 backdrop-blur-sm">
          <div className="flex items-center">
            <MessageSquare className="h-5 w-5 sm:h-6 sm:w-6 text-green-400 mr-2 sm:mr-3" />
            <h2 className="text-lg sm:text-xl font-black text-white tracking-wide">RETELL AI VOICE AGENT</h2>
          </div>
        </div>
        
        <div className="p-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {retellActions.map((action) => (
              <div key={action.id} className="bg-white/5 backdrop-blur-2xl border border-white/10 rounded-xl p-4 hover:shadow-2xl hover:border-white/20 transition-all duration-300 hover:scale-105">
                <div className="flex items-center mb-3">
                  <action.icon className="h-5 w-5 text-green-400 mr-2" />
                  <h3 className="font-bold text-white text-sm tracking-wide">{action.name.toUpperCase()}</h3>
                </div>
                <p className="text-xs text-white/70 mb-4 font-medium">{action.description}</p>
                <button
                  onClick={() => triggerRetellAgent(action.id)}
                  disabled={loading === `retell-${action.id}`}
                  className="w-full inline-flex items-center justify-center px-3 py-2 border border-transparent rounded-lg shadow-2xl text-sm font-bold text-white bg-white/20 backdrop-blur-sm hover:bg-white/30 focus:outline-none disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-300 transform hover:scale-105 tracking-wide"
                >
                  {loading === `retell-${action.id}` ? (
                    <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                  ) : (
                    'EXECUTE'
                  )}
                </button>
              </div>
            ))}
          </div>

          <div className="mt-6 p-4 bg-white/5 backdrop-blur-2xl rounded-xl border border-white/10">
            <h4 className="font-bold text-white mb-2 tracking-wide">INTEGRATION STATUS</h4>
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-sm text-white/70 font-medium">N8N Webhook URL</span>
                <span className={`text-sm font-bold ${import.meta.env.VITE_N8N_WEBHOOK_URL ? 'text-green-400' : 'text-red-400'}`}>
                  {import.meta.env.VITE_N8N_WEBHOOK_URL ? 'CONFIGURED' : 'NOT CONFIGURED'}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm text-white/70 font-medium">Retell API Key</span>
                <span className={`text-sm font-bold ${import.meta.env.VITE_RETELL_API_KEY ? 'text-green-400' : 'text-red-400'}`}>
                  {import.meta.env.VITE_RETELL_API_KEY ? 'CONFIGURED' : 'NOT CONFIGURED'}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Webhook Endpoints */}
      <div className="bg-white/5 backdrop-blur-2xl shadow-2xl rounded-2xl sm:rounded-3xl border border-white/10 overflow-hidden">
        <div className="p-4 sm:p-6 border-b border-white/10 bg-white/5 backdrop-blur-sm">
          <div className="flex items-center">
            <Bell className="h-5 w-5 sm:h-6 sm:w-6 text-purple-400 mr-2 sm:mr-3" />
            <h2 className="text-lg sm:text-xl font-black text-white tracking-wide">WEBHOOK ENDPOINTS</h2>
          </div>
        </div>
        
        <div className="p-6">
          <p className="text-white/70 mb-4 font-medium">
            Configure these endpoints in your external services to receive notifications:
          </p>
          
          <div className="space-y-4">
            <div className="bg-white/5 backdrop-blur-2xl border border-white/10 rounded-xl p-4">
              <h3 className="font-bold text-white mb-2 tracking-wide">RETELL AI CALL COMPLETION</h3>
              <code className="text-sm bg-white/10 backdrop-blur-sm p-3 rounded-lg block text-white font-mono">
                POST {window.location.origin}/api/webhooks/retell/call-complete
              </code>
              <p className="text-xs text-white/60 mt-2 font-medium">
                Receives call completion data from Retell AI voice agents
              </p>
            </div>
            
            <div className="bg-white/5 backdrop-blur-2xl border border-white/10 rounded-xl p-4">
              <h3 className="font-bold text-white mb-2 tracking-wide">APPOINTMENT UPDATES</h3>
              <code className="text-sm bg-white/10 backdrop-blur-sm p-3 rounded-lg block text-white font-mono">
                POST {window.location.origin}/api/webhooks/appointments/update
              </code>
              <p className="text-xs text-white/60 mt-2 font-medium">
                Receives appointment status changes from external calendar systems
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}