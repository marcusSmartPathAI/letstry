const express = require('express');
const cors = require('cors');
const { createClient } = require('@supabase/supabase-js');

const app = express();
const port = 3001;

// Configure Supabase
const supabaseUrl = process.env.VITE_SUPABASE_URL;
const supabaseKey = process.env.VITE_SUPABASE_ANON_KEY;
const supabase = createClient(supabaseUrl, supabaseKey);

app.use(cors());
app.use(express.json());

// API endpoint that N8N will call
app.get('/api/appointments/reminders', async (req, res) => {
  try {
    console.log('🔍 N8N requesting appointments needing reminders...');
    
    // Get tomorrow's appointments
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    
    const startOfTomorrow = new Date(tomorrow);
    startOfTomorrow.setHours(0, 0, 0, 0);
    
    const endOfTomorrow = new Date(tomorrow);
    endOfTomorrow.setHours(23, 59, 59, 999);

    // Query appointments
    const { data: appointments, error } = await supabase
      .schema('auto_service_demo')
      .from('appointment_calendar_view')
      .select('*')
      .gte('start_time', startOfTomorrow.toISOString())
      .lte('start_time', endOfTomorrow.toISOString())
      .in('status', ['scheduled', 'confirmed']);

    if (error) throw error;

    console.log(`📅 Found ${appointments?.length || 0} appointments for tomorrow`);

    // Filter out appointments that already have reminders
    const needsReminders = [];
    
    for (const apt of appointments || []) {
      // Check if reminder already sent
      const { data: existingReminder } = await supabase
        .schema('auto_service_demo')
        .from('automation_triggers')
        .select('id')
        .eq('appointment_id', apt.appointment_id)
        .eq('trigger_type', 'reminder_24h')
        .single();

      if (!existingReminder && apt.customer_phone) {
        // Format appointment time
        const appointmentTime = new Date(apt.start_time).toLocaleString('en-US', {
          weekday: 'long',
          month: 'short', 
          day: 'numeric',
          hour: 'numeric',
          minute: '2-digit',
          hour12: true
        });

        needsReminders.push({
          appointment_id: apt.appointment_id,
          customer_name: apt.customer_name,
          customer_phone: apt.customer_phone,
          customer_email: apt.customer_email,
          appointment_time: appointmentTime,
          services: apt.services_list || 'Service Appointment',
          technician: apt.technician_name || 'Our Team',
          bay: apt.bay_name || 'TBD',
          raw_start_time: apt.start_time
        });
      }
    }

    console.log(`📱 ${needsReminders.length} appointments need reminders`);

    res.json({
      success: true,
      total_appointments: appointments?.length || 0,
      reminders_needed: needsReminders.length,
      appointments: needsReminders
    });

  } catch (error) {
    console.error('❌ API Error:', error);
    res.status(500).json({
      success: false,
      error: error.message,
      appointments: []
    });
  }
});

// Endpoint to log reminder results back from N8N
app.post('/api/appointments/reminder-sent', async (req, res) => {
  try {
    const { appointment_id, success, error_message } = req.body;
    
    console.log(`📝 Logging reminder result for appointment ${appointment_id}: ${success ? 'SUCCESS' : 'FAILED'}`);

    // Log to automation_triggers table
    await supabase
      .schema('auto_service_demo')
      .from('automation_triggers')
      .insert({
        appointment_id,
        trigger_type: 'reminder_24h',
        automation_actions: {
          reminder_sent: success,
          reminder_type: '24_hour',
          sent_at: new Date().toISOString(),
          error: error_message || null
        },
        automation_sent: success,
        automation_sent_at: success ? new Date().toISOString() : null
      });

    res.json({ success: true });
  } catch (error) {
    console.error('❌ Failed to log reminder:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

app.listen(port, () => {
  console.log(`🚀 Reminder API server running on port ${port}`);
  console.log(`📡 N8N can call: http://localhost:${port}/api/appointments/reminders`);
});