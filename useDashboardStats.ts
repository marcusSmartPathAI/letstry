// src/hooks/useDashboardStats.ts
import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';

interface DashboardStats {
  totalCustomers: number;
  totalAppointments: number;
  totalRevenue: number;
  activeServices: number;
}

export function useDashboardStats() {
  const [stats, setStats] = useState<DashboardStats>({
    totalCustomers: 0,
    totalAppointments: 0,
    totalRevenue: 0,
    activeServices: 0,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchStats = async () => {
    try {
      setLoading(true);

      // Get customer count
      const { count: customerCount } = await supabase
        .schema('auto_service_demo')
        .from('customers')
        .select('*', { count: 'exact', head: true });

      // Get appointment count
      const { count: appointmentCount } = await supabase
        .schema('auto_service_demo')
        .from('appointments')
        .select('*', { count: 'exact', head: true });

      // Get revenue (sum of completed service records)
      const { data: revenueData } = await supabase
        .schema('auto_service_demo')
        .from('service_records')
        .select('total_cost');

      const totalRevenue = revenueData?.reduce((sum, record) => sum + (record.total_cost || 0), 0) || 0;

      // Get active services count
      const { count: servicesCount } = await supabase
        .schema('auto_service_demo')
        .from('services')
        .select('*', { count: 'exact', head: true })
        .eq('is_active', true);

      setStats({
        totalCustomers: customerCount || 0,
        totalAppointments: appointmentCount || 0,
        totalRevenue,
        activeServices: servicesCount || 0,
      });
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStats();
  }, []);

  return { stats, loading, error, refetch: fetchStats };
}