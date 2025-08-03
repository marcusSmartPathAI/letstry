// src/hooks/useAppointments.ts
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
        .schema('auto_service_demo')
        .from('appointments')
        .select(`
          *,
          customers (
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
        .schema('auto_service_demo')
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