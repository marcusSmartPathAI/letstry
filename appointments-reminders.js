import { createClient } from '@supabase/supabase-js';

// Initialize Supabase client
const supabaseUrl = process.env.VITE_SUPABASE_URL;
const supabaseKey = process.env.VITE_SUPABASE_ANON_KEY;
const supabase = createClient(supabaseUrl, supabaseKey);

export const handler = async (event, context) => {
  // Set CORS headers
  const headers = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Content-Type': 'application/json',
  };

  // Handle preflight requests
  if (event.httpMethod === 'OPTIONS') {
    return {
      statusCode: 200,
      headers,
      body: '',
    };
  }

  // Only allow GET requests
  if (event.httpMethod !== 'GET') {
    return {
      statusCode: 405,
      headers,
      body: JSON.stringify({ error: 'Method not allowed' }),
    };
  }

  try {
    console.log('🔍 N8N requesting appointments needing reminders...');
    
    // Get tomorrow's date range
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    
    const startOfTomorrow = new Date(tomorrow);
    startOfTomorrow.setHours(0, 0, 0, 0);
    
    const endOfTomorrow = new Date(tomorrow);
    endOfTomorrow.setHours(23, 59, 59, 999);

    console.log(`📅 Looking for appointments between ${startOfTomorrow.toISOString()} and ${endOfTomorrow.toISOString()}`);

    // Query appointments from your database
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
      console.error('❌ Database error:', error);
      throw error;
    }

    console.log(`📊 Found ${appointments?.length || 0} appointments for tomorrow`);

    // Filter out appointments that already have reminders sent
    const needsReminders = [];
    
    for (const apt of appointments || []) {
      console.log(`🔍 Checking appointment ${apt.appointment_id} for existing reminders...`);
      
      // Check if reminder already sent
      const { data: existingReminder, error: reminderError } = await supabase
        .schema('auto_service_demo')
        .from('automation_triggers')
        .select('id, automation_sent_at')
        .eq('appointment_id', apt.appointment_id)
        .eq('trigger_type', 'reminder_24h')
        .single();

      if (reminderError && reminderError.code !== 'PGRST116') {
        console.error(`❌ Error checking reminders for ${apt.appointment_id}:`, reminderError);
        continue;
      }

      if (existingReminder) {
        console.log(`⏭️ Reminder already sent for ${apt.customer_name} on ${existingReminder.automation_sent_at}`);
        continue;
      }

      if (!apt.customer_phone) {
        console.log(`⚠️ No phone number for ${apt.customer_name}, skipping`);
        continue;
      }

      // Format appointment time for display
      const appointmentTime = new Date(apt.start_time).toLocaleString('en-US', {
        weekday: 'long',
        month: 'short',
        day: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
        hour12: true,
        timeZone: 'America/Denver' // Adjust to your timezone
      });

      console.log(`✅ Adding ${apt.customer_name} to reminder list`);

      needsReminders.push({
        appointment_id: apt.appointment_id,
        customer_name: apt.customer_name,
        customer_phone: apt.customer_phone,
        customer_email: apt.customer_email,
        appointment_time: appointmentTime,
        services: apt.services_list || 'Service Appointment',
        technician: apt.technician_name || 'Our Team',
        bay: apt.bay_name || 'TBD',
        raw_start_time: apt.start_time,
        status: apt.status
      });
    }

    console.log(`📱 ${needsReminders.length} appointments need reminders`);

    const response = {
      success: true,
      timestamp: new Date().toISOString(),
      total_appointments: appointments?.length || 0,
      reminders_needed: needsReminders.length,
      appointments: needsReminders,
      debug: {
        tomorrow_start: startOfTomorrow.toISOString(),
        tomorrow_end: endOfTomorrow.toISOString(),
        query_executed: true
      }
    };

    return {
      statusCode: 200,
      headers,
      body: JSON.stringify(response),
    };

  } catch (error) {
    console.error('❌ Function error:', error);
    
    return {
      statusCode: 500,
      headers,
      body: JSON.stringify({
        success: false,
        error: error.message,
        appointments: [],
        timestamp: new Date().toISOString()
      }),
    };
  }
};