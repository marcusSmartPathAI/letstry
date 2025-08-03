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

  // Only allow POST requests
  if (event.httpMethod !== 'POST') {
    return {
      statusCode: 405,
      headers,
      body: JSON.stringify({ error: 'Method not allowed' }),
    };
  }

  try {
    const requestBody = JSON.parse(event.body);
    const { appointment_id, success, error_message, customer_name } = requestBody;

    if (!appointment_id) {
      return {
        statusCode: 400,
        headers,
        body: JSON.stringify({ error: 'appointment_id is required' }),
      };
    }

    console.log(`📝 Logging reminder result for appointment ${appointment_id}: ${success ? 'SUCCESS' : 'FAILED'}`);
    if (customer_name) {
      console.log(`👤 Customer: ${customer_name}`);
    }
    if (error_message) {
      console.log(`❌ Error: ${error_message}`);
    }

    // Log to automation_triggers table
    const { data, error } = await supabase
      .schema('auto_service_demo')
      .from('automation_triggers')
      .insert({
        appointment_id,
        trigger_type: 'reminder_24h',
        automation_actions: {
          reminder_sent: success,
          reminder_type: '24_hour',
          sent_at: new Date().toISOString(),
          error: error_message || null,
          customer_name: customer_name || null
        },
        automation_sent: success,
        automation_sent_at: success ? new Date().toISOString() : null,
        notes: success ? 
          `24-hour reminder sent successfully via N8N` : 
          `24-hour reminder failed: ${error_message || 'Unknown error'}`
      });

    if (error) {
      console.error('❌ Failed to log reminder to database:', error);
      throw error;
    }

    console.log(`✅ Reminder result logged to database`);

    return {
      statusCode: 200,
      headers,
      body: JSON.stringify({ 
        success: true, 
        message: 'Reminder result logged successfully',
        logged_at: new Date().toISOString()
      }),
    };

  } catch (error) {
    console.error('❌ Function error:', error);
    
    return {
      statusCode: 500,
      headers,
      body: JSON.stringify({
        success: false,
        error: error.message,
        timestamp: new Date().toISOString()
      }),
    };
  }
};