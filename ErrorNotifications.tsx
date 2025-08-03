// src/components/ErrorNotifications.tsx
import React, { useState, useEffect } from 'react';
import { 
  AlertTriangle, 
  X, 
  RefreshCw, 
  Clock, 
  Zap, 
  CheckCircle, 
  Phone, 
  Mail, 
  TrendingUp, 
  TrendingDown,
  ChevronDown,
  ChevronRight,
  User,
  Calendar,
  Wrench,
  ExternalLink
} from 'lucide-react';
import { supabase } from '../lib/supabase';

// Error notification types
interface ErrorNotification {
  id: string;
  type: 'sms_failure' | 'api_failure' | 'workflow_failure';
  title: string;
  message: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
  timestamp: string;
  appointment_id?: string;
  customer_name?: string;
  customer_phone?: string;
  appointment_start_time?: string;
  appointment_services?: string;
  appointment_bay?: string;
  appointment_technician?: string;
  acknowledged: boolean;
  retry_count?: number;
  automation_actions?: any;
}

interface SystemStats {
  totalRemindersSent: number;
  failureRate: number;
  lastWorkflowRun: string | null;
  apiStatus: 'healthy' | 'degraded' | 'down';
}

// Enhanced Error Notification Panel Component
export function ErrorNotificationPanel() {
  const [notifications, setNotifications] = useState<ErrorNotification[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAll, setShowAll] = useState(false);
  const [expandedItems, setExpandedItems] = useState<Set<string>>(new Set());
  const [retryingItems, setRetryingItems] = useState<Set<string>>(new Set());

  // Fetch error notifications from automation_triggers joined with appointment data
  const fetchErrorNotifications = async () => {
    try {
      // First get the failed automation triggers
      const { data: triggers, error: triggersError } = await supabase
        .schema('auto_service_demo')
        .from('automation_triggers')
        .select(`
          id,
          appointment_id,
          customer_name,
          customer_phone,
          trigger_type,
          automation_actions,
          automation_sent,
          triggered_at,
          retry_count,
          notes,
          appointment_start_time,
          appointment_services,
          appointment_bay,
          appointment_technician
        `)
        .eq('automation_sent', false)
        .is('automation_actions->>acknowledged', null) // Only show non-acknowledged alerts
        .or('trigger_type.eq.reminder_24h,trigger_type.eq.workflow_error')
        .order('triggered_at', { ascending: false })
        .limit(20);

      if (triggersError) throw triggersError;

      console.log('📊 Raw trigger data:', triggers); // Debug log

      // For each trigger, try to get the complete appointment information
      const errorNotifications: ErrorNotification[] = [];

      for (const record of triggers || []) {
        let appointmentData = null;
        
        // If we have an appointment_id, fetch full appointment details
        if (record.appointment_id) {
          const { data: appointment, error: appointmentError } = await supabase
            .schema('auto_service_demo')
            .from('appointment_calendar_view')
            .select(`
              appointment_id,
              customer_name,
              customer_phone,
              customer_email,
              start_time,
              end_time,
              services_list,
              bay_name,
              technician_name,
              status
            `)
            .eq('appointment_id', record.appointment_id)
            .single();

          if (!appointmentError && appointment) {
            appointmentData = appointment;
            console.log(`✅ Found appointment data for ${record.appointment_id}:`, appointmentData);
          } else {
            console.log(`⚠️ Could not find appointment data for ${record.appointment_id}:`, appointmentError);
          }
        }

        const actions = record.automation_actions as any;
        const isReminderFailure = record.trigger_type === 'reminder_24h' && !record.automation_sent;
        
        // Use appointment data if available, fallback to trigger data
        const customerName = appointmentData?.customer_name || record.customer_name || 'Unknown Customer';
        const customerPhone = appointmentData?.customer_phone || record.customer_phone;
        const appointmentTime = appointmentData?.start_time || record.appointment_start_time;
        const services = appointmentData?.services_list || record.appointment_services;
        const bay = appointmentData?.bay_name || record.appointment_bay;
        const technician = appointmentData?.technician_name || record.appointment_technician;
        
        console.log(`📋 Processing record ${record.id} with enriched data:`, {
          customer_name: customerName,
          customer_phone: customerPhone,
          appointment_start_time: appointmentTime,
          trigger_type: record.trigger_type
        }); // Debug log
        
        errorNotifications.push({
          id: record.id,
          type: isReminderFailure ? 'sms_failure' : 'workflow_failure',
          title: isReminderFailure ? 'SMS Reminder Failed' : 'Workflow Error',
          message: actions?.error || record.notes || 'SMS send failed',
          severity: determineSeverity(record),
          timestamp: record.triggered_at,
          appointment_id: record.appointment_id,
          customer_name: customerName,
          customer_phone: customerPhone,
          appointment_start_time: appointmentTime,
          appointment_services: services,
          appointment_bay: bay,
          appointment_technician: technician,
          acknowledged: false,
          retry_count: record.retry_count || 0,
          automation_actions: actions
        });
      }

      console.log('🔍 Processed notifications with enriched data:', errorNotifications); // Debug log
      setNotifications(errorNotifications);
    } catch (error) {
      console.error('Failed to fetch error notifications:', error);
    } finally {
      setLoading(false);
    }
  };

  // Determine notification severity
  const determineSeverity = (record: any): 'low' | 'medium' | 'high' | 'critical' => {
    const retryCount = record.retry_count || 0;
    const actions = record.automation_actions as any;
    
    if (actions?.error?.includes('API') || actions?.error?.includes('database')) return 'critical';
    if (retryCount >= 3) return 'high';
    if (retryCount >= 1) return 'medium';
    return 'low';
  };

  // Toggle expanded state
  const toggleExpanded = (notificationId: string) => {
    setExpandedItems(prev => {
      const newSet = new Set(prev);
      if (newSet.has(notificationId)) {
        newSet.delete(notificationId);
      } else {
        newSet.add(notificationId);
      }
      return newSet;
    });
  };

  // Acknowledge/dismiss notification
  const acknowledgeNotification = async (notificationId: string) => {
    try {
      console.log('🗑️ Acknowledging notification:', notificationId);
      
      // Update the database record to mark as acknowledged
      const { error } = await supabase
        .schema('auto_service_demo')
        .from('automation_triggers')
        .update({ 
          automation_actions: { 
            acknowledged: true, 
            acknowledged_at: new Date().toISOString(),
            acknowledged_by: 'dashboard_user'
          },
          notes: `Acknowledged by user at ${new Date().toISOString()}`
        })
        .eq('id', notificationId);

      if (error) {
        console.error('❌ Database update error:', error);
        throw error;
      }

      console.log('✅ Notification acknowledged in database');

      // Remove from local state immediately for better UX
      setNotifications(prev => prev.filter(n => n.id !== notificationId));
      
    } catch (error) {
      console.error('Failed to acknowledge notification:', error);
      alert('❌ Failed to dismiss alert. Please try again.');
    }
  };

  // Retry failed SMS reminder
  const retryReminder = async (notification: ErrorNotification) => {
    if (!notification.appointment_id) {
      alert('❌ No appointment ID available for retry');
      return;
    }

    // Add to retry loading state
    setRetryingItems(prev => new Set([...prev, notification.id]));

    try {
      console.log('🔄 Retrying reminder for:', notification.customer_name);
      
      // Call the retry endpoint
      const response = await fetch('/.netlify/functions/retry-reminder', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          appointment_id: notification.appointment_id,
          customer_name: notification.customer_name,
          customer_phone: notification.customer_phone,
          appointment_time: notification.appointment_start_time,
          services: notification.appointment_services,
          retry_attempt: (notification.retry_count || 0) + 1
        })
      });

      const result = await response.json();
      
      if (result.success) {
        // Show success message and refresh notifications
        alert(`✅ SMS reminder retry initiated successfully!\n\nCustomer: ${notification.customer_name}\nPhone: ${notification.customer_phone}\nRetry attempt: ${result.retry_attempt}`);
        
        // Refresh the notifications to show updated retry count
        await fetchErrorNotifications();
      } else {
        throw new Error(result.error || 'Failed to retry reminder');
      }
    } catch (error) {
      console.error('Failed to retry reminder:', error);
      alert(`❌ Failed to retry SMS reminder\n\nError: ${error.message}\n\nPlease check:\n• SMS service configuration\n• N8N webhook status\n• Customer phone number format`);
    } finally {
      // Remove from retry loading state
      setRetryingItems(prev => {
        const newSet = new Set(prev);
        newSet.delete(notification.id);
        return newSet;
      });
    }
  };

  // Helper function for formatting appointment times
  const formatAppointmentTime = (timestamp: string) => {
    if (!timestamp) return 'Time not available';
    
    try {
      const date = new Date(timestamp);
      // Check if the date is valid
      if (isNaN(date.getTime())) return 'Invalid time';
      
      return date.toLocaleString('en-US', {
        weekday: 'short',
        month: 'short', 
        day: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
        hour12: true
      });
    } catch (error) {
      console.error('Error formatting appointment time:', error);
      return 'Time format error';
    }
  };

  // Real-time subscription for new errors
  useEffect(() => {
    fetchErrorNotifications();

    // Subscribe to real-time updates (modern Supabase syntax)
    const subscription = supabase
      .channel('automation_triggers_channel')
      .on('postgres_changes', {
        event: 'INSERT',
        schema: 'auto_service_demo',
        table: 'automation_triggers'
      }, (payload) => {
        const newRecord = payload.new as any;
        if (!newRecord.automation_sent && newRecord.trigger_type === 'reminder_24h') {
          // New failed reminder
          fetchErrorNotifications();
        }
      })
      .subscribe();

    // Refresh every 5 minutes
    const interval = setInterval(fetchErrorNotifications, 5 * 60 * 1000);

    return () => {
      subscription.unsubscribe();
      clearInterval(interval);
    };
  }, []);

  // Severity colors
  const getSeverityColor = (severity: string) => {
    switch (severity) {
      case 'critical': return 'bg-red-50 border-red-500 text-red-800';
      case 'high': return 'bg-orange-50 border-orange-500 text-orange-800';
      case 'medium': return 'bg-yellow-50 border-yellow-500 text-yellow-800';
      case 'low': return 'bg-blue-50 border-blue-500 text-blue-800';
      default: return 'bg-gray-50 border-gray-500 text-gray-800';
    }
  };

  const criticalCount = notifications.filter(n => n.severity === 'critical').length;
  const highCount = notifications.filter(n => n.severity === 'high').length;
  const displayNotifications = showAll ? notifications : notifications.slice(0, 5);

  if (loading) {
    return (
      <div className="bg-white rounded-lg shadow p-6">
        <div className="flex items-center justify-center py-4">
          <RefreshCw className="h-6 w-6 animate-spin text-gray-400" />
          <span className="ml-2 text-gray-600">Loading alerts...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-lg shadow p-6">
      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center">
          <AlertTriangle className="h-5 w-5 text-red-600 mr-2" />
          <h3 className="text-lg font-semibold text-gray-900">System Alerts</h3>
          {(criticalCount > 0 || highCount > 0) && (
            <div className="ml-3 flex space-x-2">
              {criticalCount > 0 && (
                <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-red-100 text-red-800">
                  {criticalCount} Critical
                </span>
              )}
              {highCount > 0 && (
                <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-orange-100 text-orange-800">
                  {highCount} High
                </span>
              )}
            </div>
          )}
        </div>
        <button
          onClick={() => fetchErrorNotifications()}
          className="text-gray-400 hover:text-gray-600 transition-colors"
          title="Refresh alerts"
        >
          <RefreshCw className="h-4 w-4" />
        </button>
      </div>

      {/* Alerts List */}
      {notifications.length === 0 ? (
        <div className="text-center py-8 text-gray-500">
          <CheckCircle className="h-8 w-8 mx-auto mb-2 text-green-500" />
          <p className="font-medium">All systems running smoothly!</p>
          <p className="text-sm">No errors or failures detected</p>
        </div>
      ) : (
        <div className="space-y-3">
          {displayNotifications.map((notification) => {
            const isExpanded = expandedItems.has(notification.id);
            const isRetrying = retryingItems.has(notification.id);
            
            return (
              <div
                key={notification.id}
                className={`border-l-4 rounded-lg p-4 ${getSeverityColor(notification.severity)}`}
              >
                {/* Main Alert Content */}
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <div className="flex items-center mb-2">
                      <h4 className="font-medium text-sm">{notification.title}</h4>
                      {notification.retry_count > 0 && (
                        <span className="ml-2 px-2 py-1 bg-gray-200 text-gray-700 text-xs rounded-full">
                          Retry #{notification.retry_count}
                        </span>
                      )}
                    </div>
                    
                    {/* Customer & Appointment Info */}
                    <div className="mb-2 space-y-1">
                      {/* Customer Info */}
                      <div className="flex items-center text-sm font-medium text-gray-800">
                        <User className="h-4 w-4 mr-2" />
                        {notification.customer_name || 'Unknown Customer'}
                        {notification.customer_phone && (
                          <span className="ml-2 text-gray-600">({notification.customer_phone})</span>
                        )}
                      </div>
                      
                      {/* Appointment Time */}
                      <div className="flex items-center text-sm text-gray-700">
                        <Calendar className="h-4 w-4 mr-2" />
                        {notification.appointment_start_time 
                          ? formatAppointmentTime(notification.appointment_start_time)
                          : 'Time not available'
                        }
                      </div>
                      
                      {/* Services Preview */}
                      {notification.appointment_services && (
                        <div className="flex items-center text-sm text-gray-600">
                          <Wrench className="h-4 w-4 mr-2" />
                          {notification.appointment_services.length > 40 
                            ? `${notification.appointment_services.substring(0, 40)}...`
                            : notification.appointment_services
                          }
                        </div>
                      )}
                    </div>
                    
                    <p className="text-sm text-gray-700">{notification.message}</p>
                    <p className="text-xs text-gray-500 mt-1">
                      <Clock className="h-3 w-3 inline mr-1" />
                      {new Date(notification.timestamp).toLocaleString()}
                    </p>
                  </div>
                </div>

                {/* Expanded Details */}
                {isExpanded && (
                  <div className="mt-4 pt-4 border-t border-gray-200 space-y-3">
                    {notification.appointment_services && (
                      <div className="flex items-start">
                        <Wrench className="h-4 w-4 mr-2 mt-0.5 text-gray-600" />
                        <div>
                          <span className="text-sm font-medium text-gray-800">Services:</span>
                          <p className="text-sm text-gray-600">{notification.appointment_services}</p>
                        </div>
                      </div>
                    )}
                    
                    {notification.appointment_bay && (
                      <div className="text-sm">
                        <span className="font-medium text-gray-800">Bay:</span>
                        <span className="text-gray-600 ml-2">{notification.appointment_bay}</span>
                      </div>
                    )}
                    
                    {notification.appointment_technician && (
                      <div className="text-sm">
                        <span className="font-medium text-gray-800">Technician:</span>
                        <span className="text-gray-600 ml-2">{notification.appointment_technician}</span>
                      </div>
                    )}
                    
                    {notification.automation_actions?.error && (
                      <div className="bg-red-50 border border-red-200 rounded p-3">
                        <span className="text-sm font-medium text-red-800">Error Details:</span>
                        <p className="text-sm text-red-700 mt-1">{notification.automation_actions.error}</p>
                      </div>
                    )}
                  </div>
                )}

                {/* Action Buttons */}
                <div className="flex items-center space-x-2 mt-3">
                  <button
                    onClick={() => toggleExpanded(notification.id)}
                    className="text-gray-500 hover:text-gray-700 transition-colors p-1 rounded"
                    title={isExpanded ? "Collapse details" : "View details"}
                  >
                    {isExpanded ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                  </button>
                  
                  {notification.type === 'sms_failure' && notification.appointment_id && (
                    <button
                      onClick={() => retryReminder(notification)}
                      disabled={isRetrying}
                      className="text-green-600 hover:text-green-800 text-sm font-medium transition-colors p-1 rounded flex items-center disabled:opacity-50 disabled:cursor-not-allowed"
                      title="Retry SMS reminder"
                    >
                      {isRetrying ? (
                        <>
                          <RefreshCw className="h-4 w-4 mr-1 animate-spin" />
                          <span className="text-xs">Retrying...</span>
                        </>
                      ) : (
                        <>
                          <RefreshCw className="h-4 w-4 mr-1" />
                          <span className="text-xs">Retry SMS</span>
                        </>
                      )}
                    </button>
                  )}
                  
                  {notification.appointment_id && (
                    <button
                      onClick={() => window.open(`/appointments/${notification.appointment_id}`, '_blank')}
                      className="text-blue-600 hover:text-blue-800 text-sm font-medium transition-colors p-1 rounded flex items-center"
                      title="View appointment"
                    >
                      <ExternalLink className="h-4 w-4" />
                    </button>
                  )}
                  
                  <button
                    onClick={() => acknowledgeNotification(notification.id)}
                    className="text-red-600 hover:text-red-800 text-sm font-medium transition-colors p-1 rounded flex items-center"
                    title="Mark as resolved and dismiss"
                  >
                    <X className="h-4 w-4 mr-1" />
                    <span className="text-xs">Dismiss</span>
                  </button>
                </div>
              </div>
            );
          })}
          
          {notifications.length > 5 && (
            <button
              onClick={() => setShowAll(!showAll)}
              className="w-full text-center py-2 text-sm text-blue-600 hover:text-blue-800 font-medium transition-colors"
            >
              {showAll ? 'Show Less' : `Show ${notifications.length - 5} More`}
            </button>
          )}
        </div>
      )}
    </div>
  );
}

// System Status Summary Component (keeping existing functionality)
export function SystemStatusSummary() {
  const [systemStats, setSystemStats] = useState<SystemStats>({
    totalRemindersSent: 0,
    failureRate: 0,
    lastWorkflowRun: null,
    apiStatus: 'healthy'
  });
  const [loading, setLoading] = useState(true);

  const fetchSystemStats = async () => {
    try {
      // Get reminder statistics from last 24 hours
      const { data: stats, error } = await supabase
        .schema('auto_service_demo')
        .from('automation_triggers')
        .select('automation_sent, triggered_at')
        .eq('trigger_type', 'reminder_24h')
        .gte('triggered_at', new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString());

      if (error) throw error;

      const total = stats?.length || 0;
      const failed = stats?.filter(s => !s.automation_sent).length || 0;
      const sent = total - failed;
      const failureRate = total > 0 ? (failed / total) * 100 : 0;

      // Test API health
      let apiStatus: 'healthy' | 'degraded' | 'down' = 'healthy';
      try {
        const apiResponse = await fetch('https://startthesmartpath.co/.netlify/functions/appointments-reminders');
        const result = await apiResponse.json();
        apiStatus = result.success ? 'healthy' : 'degraded';
      } catch (error) {
        apiStatus = 'down';
      }

      setSystemStats({
        totalRemindersSent: sent,
        failureRate,
        lastWorkflowRun: stats?.[0]?.triggered_at || null,
        apiStatus
      });
    } catch (error) {
      console.error('Failed to fetch system stats:', error);
      setSystemStats(prev => ({ ...prev, apiStatus: 'down' }));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSystemStats();
    const interval = setInterval(fetchSystemStats, 60000); // Update every minute
    return () => clearInterval(interval);
  }, []);

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'healthy': return 'text-green-600';
      case 'degraded': return 'text-yellow-600';
      case 'down': return 'text-red-600';
      default: return 'text-gray-600';
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'healthy': return <CheckCircle className="h-4 w-4" />;
      case 'degraded': return <AlertTriangle className="h-4 w-4" />;
      case 'down': return <X className="h-4 w-4" />;
      default: return <Clock className="h-4 w-4" />;
    }
  };

  if (loading) {
    return (
      <div className="bg-white rounded-lg shadow p-6">
        <div className="flex items-center justify-center py-4">
          <RefreshCw className="h-6 w-6 animate-spin text-gray-400" />
          <span className="ml-2 text-gray-600">Loading system status...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-lg shadow p-6">
      <h3 className="text-lg font-semibold text-gray-900 mb-4 flex items-center">
        <Zap className="h-5 w-5 text-blue-600 mr-2" />
        System Health
      </h3>
      
      <div className="grid grid-cols-2 gap-4">
        <div className="text-center p-3 bg-gray-50 rounded-lg">
          <div className="flex items-center justify-center mb-1">
            <TrendingUp className="h-4 w-4 text-green-600 mr-1" />
            <div className="text-2xl font-bold text-green-600">{systemStats.totalRemindersSent}</div>
          </div>
          <div className="text-sm text-gray-600">Reminders Sent (24h)</div>
        </div>
        
        <div className="text-center p-3 bg-gray-50 rounded-lg">
          <div className="flex items-center justify-center mb-1">
            {systemStats.failureRate > 10 ? (
              <TrendingDown className="h-4 w-4 text-red-600 mr-1" />
            ) : (
              <TrendingUp className="h-4 w-4 text-green-600 mr-1" />
            )}
            <div className={`text-2xl font-bold ${systemStats.failureRate > 10 ? 'text-red-600' : 'text-green-600'}`}>
              {systemStats.failureRate.toFixed(1)}%
            </div>
          </div>
          <div className="text-sm text-gray-600">Failure Rate</div>
        </div>
        
        <div className="text-center p-3 bg-gray-50 rounded-lg">
          <div className="flex items-center justify-center mb-1">
            {getStatusIcon(systemStats.apiStatus)}
            <div className={`text-sm font-bold ml-1 ${getStatusColor(systemStats.apiStatus)}`}>
              {systemStats.apiStatus.toUpperCase()}
            </div>
          </div>
          <div className="text-sm text-gray-600">API Status</div>
        </div>
        
        <div className="text-center p-3 bg-gray-50 rounded-lg">
          <div className="flex items-center justify-center mb-1">
            <Clock className="h-4 w-4 text-gray-600 mr-1" />
            <div className="text-sm text-gray-900 font-medium">
              {systemStats.lastWorkflowRun 
                ? new Date(systemStats.lastWorkflowRun).toLocaleTimeString()
                : 'Never'
              }
            </div>
          </div>
          <div className="text-sm text-gray-600">Last Run</div>
        </div>
      </div>

      {/* Status Summary */}
      <div className="mt-4 pt-4 border-t border-gray-200">
        <div className="flex items-center justify-between">
          <span className="text-sm text-gray-600">Overall System Status:</span>
          <div className="flex items-center">
            {getStatusIcon(systemStats.apiStatus)}
            <span className={`ml-1 text-sm font-medium ${getStatusColor(systemStats.apiStatus)}`}>
              {systemStats.apiStatus === 'healthy' && 'All Systems Operational'}
              {systemStats.apiStatus === 'degraded' && 'Partial Service Disruption'}
              {systemStats.apiStatus === 'down' && 'Service Unavailable'}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}