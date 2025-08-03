// src/pages/Dashboard.tsx
import React, { useState, useEffect } from 'react';
import { Users, Calendar, DollarSign, Wrench, Activity, Clock, CheckCircle, Bell } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useNotificationContext } from '../context/NotificationContext';
import { useAuth } from '../context/AuthContext';
import { ErrorNotificationPanel, SystemStatusSummary } from '../components/ErrorNotifications';

interface DashboardStats {
  totalCustomers: number;
  totalAppointments: number;
  totalRevenue: number;
  activeServices: number;
}

interface AppointmentView {
  appointment_id: string;
  start_time: string;
  end_time: string;
  status: string;
  customer_name: string;
  services_list: string;
  bay_name?: string;
  notes?: string;
  customers?: {
    first_name: string;
    last_name: string;
    phone?: string;
    email?: string;
  };
}

interface RecentActivity {
  id: string;
  type: string;
  title: string;
  time: string;
  status: string;
}

export default function Dashboard() {
  const [stats, setStats] = useState<DashboardStats>({
    totalCustomers: 0,
    totalAppointments: 0,
    totalRevenue: 0,
    activeServices: 0
  });
  const [todaysAppointments, setTodaysAppointments] = useState<AppointmentView[]>([]);
  const [recentActivity, setRecentActivity] = useState<RecentActivity[]>([]);
  const [loading, setLoading] = useState(true);
  const [testingReminders, setTestingReminders] = useState(false);

  const { showSuccess, showError, showInfo } = useNotificationContext();
  const { user } = useAuth();

  useEffect(() => {
    if (user) {
      fetchDashboardData();
    }
  }, [user]);

  const fetchDashboardData = async () => {
    try {
      setLoading(true);
      
      // Fetch dashboard statistics
      await Promise.all([
        fetchStats(),
        fetchTodaysAppointments(),
        fetchRecentActivity()
      ]);

    } catch (error) {
      console.error('Failed to fetch dashboard data:', error);
      showError('Dashboard Error', 'Failed to load dashboard data');
    } finally {
      setLoading(false);
    }
  };

  const fetchStats = async () => {
    try {
      // Get total customers
      const { count: customerCount } = await supabase
        .schema('auto_service_demo')
        .from('customers')
        .select('*', { count: 'exact', head: true });

      // Get total appointments
      const { count: appointmentCount } = await supabase
        .schema('auto_service_demo')
        .from('appointments')
        .select('*', { count: 'exact', head: true });

      // Get revenue from completed appointments
      const { data: revenueData } = await supabase
        .schema('auto_service_demo')
        .from('appointments')
        .select('total_quoted_price')
        .eq('status', 'completed');

      const totalRevenue = revenueData?.reduce((sum, apt) => sum + (apt.total_quoted_price || 0), 0) || 0;

      // Get active services
      const { count: serviceCount } = await supabase
        .schema('auto_service_demo')
        .from('services')
        .select('*', { count: 'exact', head: true })
        .eq('is_active', true);

      setStats({
        totalCustomers: customerCount || 0,
        totalAppointments: appointmentCount || 0,
        totalRevenue,
        activeServices: serviceCount || 0
      });
    } catch (error) {
      console.error('Failed to fetch stats:', error);
    }
  };

  const fetchTodaysAppointments = async () => {
    try {
      const today = new Date().toISOString().split('T')[0];
      
      const { data, error } = await supabase
        .schema('auto_service_demo')
        .from('appointment_calendar_view')
        .select('*')
        .gte('start_time', `${today}T00:00:00`)
        .lt('start_time', `${today}T23:59:59`)
        .order('start_time', { ascending: true });

      if (error) throw error;
      setTodaysAppointments(data || []);
    } catch (error) {
      console.error('Failed to fetch today\'s appointments:', error);
    }
  };

  const fetchRecentActivity = async () => {
    try {
      const { data, error } = await supabase
        .schema('auto_service_demo')
        .from('appointments')
        .select(`
          id,
          start_time,
          status,
          customers (
            first_name,
            last_name
          )
        `)
        .order('updated_at', { ascending: false })
        .limit(5);

      if (error) throw error;

      const activities: RecentActivity[] = (data || []).map(apt => ({
        id: apt.id,
        type: 'appointment',
        title: `Appointment with ${apt.customers?.first_name} ${apt.customers?.last_name}`,
        time: new Date(apt.start_time).toLocaleString(),
        status: apt.status
      }));

      setRecentActivity(activities);
    } catch (error) {
      console.error('Failed to fetch recent activity:', error);
    }
  };

  const handleTestReminders = async () => {
    setTestingReminders(true);
    try {
      console.log('🧪 Testing appointment reminder system...');
      
      // Call the reminder function to test
      const response = await fetch('https://startthesmartpath.co/.netlify/functions/appointments-reminders');
      const result = await response.json();
      
      if (result.success) {
        showSuccess('Reminder test completed', 
          `Found ${result.reminders_needed} appointments needing reminders. Check browser console for details.`);
        console.log('Reminder test results:', result);
      } else {
        showError('Reminder test failed', result.error || 'Unknown error');
      }
    } catch (error) {
      console.error('Test failed:', error);
      showError('Reminder test failed', error.message);
    } finally {
      setTestingReminders(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
          <p className="mt-4 text-gray-600">Loading dashboard data...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900">Command Center</h1>
          <p className="text-gray-600">Real-time operations dashboard</p>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          <StatCard
            title="Total Customers"
            value={stats.totalCustomers.toString()}
            icon={<Users className="h-8 w-8 text-blue-600" />}
            color="blue"
          />
          <StatCard
            title="Appointments"
            value={stats.totalAppointments.toString()}
            icon={<Calendar className="h-8 w-8 text-green-600" />}
            color="green"
          />
          <StatCard
            title="Revenue"
            value={`$${stats.totalRevenue.toLocaleString()}`}
            icon={<DollarSign className="h-8 w-8 text-purple-600" />}
            color="purple"
          />
          <StatCard
            title="Active Services"
            value={stats.activeServices.toString()}
            icon={<Wrench className="h-8 w-8 text-orange-600" />}
            color="orange"
          />
        </div>

        {/* Error Notifications and System Health */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
          <ErrorNotificationPanel />
          <SystemStatusSummary />
        </div>

        {/* Today's Activity */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
          <div className="bg-white rounded-lg shadow p-6">
            <h3 className="text-lg font-semibold text-gray-900 mb-4 flex items-center">
              <Clock className="h-5 w-5 text-blue-600 mr-2" />
              Today's Appointments
            </h3>
            {todaysAppointments.length === 0 ? (
              <p className="text-gray-500">No appointments scheduled for today</p>
            ) : (
              <div className="space-y-3">
                {todaysAppointments.map((apt) => (
                  <div key={apt.appointment_id} className="flex items-center justify-between p-3 bg-gray-50 rounded">
                    <div>
                      <p className="font-medium">{apt.customer_name}</p>
                      <p className="text-sm text-gray-600">
                        {new Date(apt.start_time).toLocaleTimeString()}
                      </p>
                      <p className="text-xs text-gray-500">{apt.services_list}</p>
                    </div>
                    <span className={`px-2 py-1 rounded text-xs font-medium ${
                      apt.status === 'completed' ? 'bg-green-100 text-green-800' :
                      apt.status === 'in_progress' ? 'bg-blue-100 text-blue-800' :
                      apt.status === 'confirmed' ? 'bg-green-100 text-green-800' :
                      'bg-yellow-100 text-yellow-800'
                    }`}>
                      {apt.status}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="bg-white rounded-lg shadow p-6">
            <h3 className="text-lg font-semibold text-gray-900 mb-4 flex items-center">
              <Activity className="h-5 w-5 text-green-600 mr-2" />
              Recent Activity
            </h3>
            {recentActivity.length === 0 ? (
              <p className="text-gray-500">No recent activity</p>
            ) : (
              <div className="space-y-3">
                {recentActivity.map((activity) => (
                  <div key={activity.id} className="flex items-start space-x-3">
                    <CheckCircle className="h-5 w-5 text-green-600 mt-0.5" />
                    <div>
                      <p className="text-sm font-medium text-gray-900">{activity.title}</p>
                      <p className="text-xs text-gray-500">{activity.time}</p>
                      <span className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${
                        activity.status === 'completed' ? 'bg-green-100 text-green-800' :
                        activity.status === 'in_progress' ? 'bg-blue-100 text-blue-800' :
                        'bg-yellow-100 text-yellow-800'
                      }`}>
                        {activity.status}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Automation Testing Panel */}
        <div className="bg-white rounded-lg shadow p-6">
          <h3 className="text-lg font-semibold text-gray-900 mb-4 flex items-center">
            <Bell className="h-5 w-5 text-purple-600 mr-2" />
            Automation Testing
          </h3>
          <div className="flex items-center justify-between">
            <div>
              <p className="text-gray-600">Test the appointment reminder system to verify it's working correctly.</p>
              <p className="text-sm text-gray-500 mt-1">
                This will check for appointments needing reminders and simulate the N8N workflow.
              </p>
            </div>
            <button
              onClick={handleTestReminders}
              disabled={testingReminders}
              className="inline-flex items-center justify-center px-4 py-2 border border-transparent rounded-lg shadow-sm text-sm font-medium text-white bg-purple-600 hover:bg-purple-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-purple-500 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {testingReminders ? (
                <>
                  <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                  Testing Reminders...
                </>
              ) : (
                <>
                  <Bell className="h-4 w-4 mr-2" />
                  Test Reminder System
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

interface StatCardProps {
  title: string;
  value: string;
  icon: React.ReactNode;
  color: 'blue' | 'green' | 'purple' | 'orange';
}

function StatCard({ title, value, icon, color }: StatCardProps) {
  const colorClasses = {
    blue: 'bg-blue-50 border-blue-200',
    green: 'bg-green-50 border-green-200',
    purple: 'bg-purple-50 border-purple-200',
    orange: 'bg-orange-50 border-orange-200',
  };

  return (
    <div className={`bg-white rounded-lg shadow p-6 border-l-4 ${colorClasses[color]}`}>
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm font-medium text-gray-600">{title}</p>
          <p className="text-3xl font-bold text-gray-900">{value}</p>
        </div>
        <div className="flex-shrink-0">
          {icon}
        </div>
      </div>
    </div>
  );
}