// src/hooks/useCustomers.ts (FIXED)
import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';

interface Customer {
  id: string;
  first_name: string;
  last_name: string;
  email: string;
  phone: string;
  created_at: string;
}

export function useCustomers() {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchCustomers = async () => {
    try {
      setLoading(true);
      const { data, error } = await supabase
        .schema('auto_service_demo')  // ← ADDED SCHEMA
        .from('customers')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) throw error;
      setCustomers(data || []);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const addCustomer = async (customer: Omit<Customer, 'id' | 'created_at'>) => {
    try {
      const { data, error } = await supabase
        .schema('auto_service_demo')  // ← ADDED SCHEMA
        .from('customers')
        .insert([customer])
        .select()
        .single();

      if (error) throw error;
      setCustomers(prev => [data, ...prev]);
      return { data, error: null };
    } catch (err: any) {
      return { data: null, error: err.message };
    }
  };

  useEffect(() => {
    fetchCustomers();
  }, []);

  return { customers, loading, error, refetch: fetchCustomers, addCustomer };
}

// src/hooks/useAppointments.ts (FIXED)
import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';

interface Appointment {
  id: string;
  customer_id: string;
  start_time: string;
  end_time: string;
  status: string;
  notes: string;
  customers?: {
    first_name: string;
    last_name: string;
  };
}

export function useAppointments() {
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchAppointments = async () => {
    try {
      setLoading(true);
      const { data, error } = await supabase
        .schema('auto_service_demo')  // ← ADDED SCHEMA
        .from('appointments')
        .select(`
          *,
          customers!appointments_customer_id_fkey (
            first_name,
            last_name
          )
        `)
        .order('start_time', { ascending: true });

      if (error) throw error;
      setAppointments(data || []);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const addAppointment = async (appointment: Omit<Appointment, 'id' | 'customers'>) => {
    try {
      const { data, error } = await supabase
        .schema('auto_service_demo')  // ← ADDED SCHEMA
        .from('appointments')
        .insert([appointment])
        .select()
        .single();

      if (error) throw error;
      fetchAppointments(); // Refetch to get customer data
      return { data, error: null };
    } catch (err: any) {
      return { data: null, error: err.message };
    }
  };

  useEffect(() => {
    fetchAppointments();
  }, []);

  return { appointments, loading, error, refetch: fetchAppointments, addAppointment };
}

// src/hooks/useServices.ts (FIXED)
import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';

interface Service {
  id: string;
  name: string;
  estimated_duration: string;
  base_price: number;
  is_active: boolean;
}

export function useServices() {
  const [services, setServices] = useState<Service[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchServices = async () => {
    try {
      setLoading(true);
      const { data, error } = await supabase
        .schema('auto_service_demo')  // ← ADDED SCHEMA
        .from('services')
        .select('*')
        .eq('is_active', true)
        .order('name');

      if (error) throw error;
      setServices(data || []);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const addService = async (service: Omit<Service, 'id'>) => {
    try {
      const { data, error } = await supabase
        .schema('auto_service_demo')  // ← ADDED SCHEMA
        .from('services')
        .insert([service])
        .select()
        .single();

      if (error) throw error;
      setServices(prev => [...prev, data]);
      return { data, error: null };
    } catch (err: any) {
      return { data: null, error: err.message };
    }
  };

  useEffect(() => {
    fetchServices();
  }, []);

  return { services, loading, error, refetch: fetchServices, addService };
}

// src/hooks/useDashboardStats.ts (FIXED)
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
        .schema('auto_service_demo')  // ← ADDED SCHEMA
        .from('customers')
        .select('*', { count: 'exact', head: true });

      // Get appointment count
      const { count: appointmentCount } = await supabase
        .schema('auto_service_demo')  // ← ADDED SCHEMA
        .from('appointments')
        .select('*', { count: 'exact', head: true });

      // Get revenue (sum of completed service records)
      const { data: revenueData } = await supabase
        .schema('auto_service_demo')  // ← ADDED SCHEMA
        .from('service_records')
        .select('total_cost');

      const totalRevenue = revenueData?.reduce((sum, record) => sum + (record.total_cost || 0), 0) || 0;

      // Get active services count
      const { count: servicesCount } = await supabase
        .schema('auto_service_demo')  // ← ADDED SCHEMA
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