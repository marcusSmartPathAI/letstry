// This will be a simple API route that N8N can call
import { supabase } from '../../lib/supabase';

export async function getAppointmentsNeedingReminders() {
  try {
    // Get tomorrow's date range
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    
    const startOfTomorrow = new Date(tomorrow);
    startOfTomorrow.setHours(0, 0, 0, 0);
    
    const endOfTomorrow = new Date(tomorrow);
    endOfTomorrow.setHours(23, 59, 59, 999);

    // Query appointments that need reminders
    const { data: appointments, error } = await supabase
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
      .gte('start_time', startOfTomorrow.toISOString())
      .lte('start_time', endOfTomorrow.toISOString())
      .in('status', ['scheduled', 'confirmed']);

    if (error) {
      throw error;
    }

    // Filter out appointments that already have reminders sent
    const appointmentsWithoutReminders = [];
    
    for (const appointment of appointments || []) {
      // Check if reminder already sent
      const { data: existingReminder } = await supabase
        .schema('auto_service_demo')
        .from('automation_triggers')
        .select('id')
        .eq('appointment_id', appointment.appointment_id)
        .eq('trigger_type', 'reminder_24h')
        .single();

      if (!existingReminder && appointment.customer_phone) {
        // Format the appointment time nicely
        const formattedTime = new Date(appointment.start_time).toLocaleString('en-US', {
          weekday: 'long',
          month: 'short',
          day: 'numeric',
          hour: 'numeric',
          minute: '2-digit',
          hour12: true
        });

        appointmentsWithoutReminders.push({
          appointment_id: appointment.appointment_id,
          customer_name: appointment.customer_name,
          customer_phone: appointment.customer_phone,
          customer_email: appointment.customer_email,
          appointment_time: formattedTime,
          services: appointment.services_list || 'Service',
          technician: appointment.technician_name || 'Our team',
          bay: appointment.bay_name || 'TBD'
        });
      }
    }

    return {
      success: true,
      appointments: appointmentsWithoutReminders,
      total_found: appointments?.length || 0,
      reminders_needed: appointmentsWithoutReminders.length
    };

  } catch (error) {
    console.error('Failed to get appointments needing reminders:', error);
    return {
      success: false,
      error: error.message,
      appointments: []
    };
  }
}