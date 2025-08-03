// netlify/functions/retry-reminder.js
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
    const { 
      appointment_id, 
      customer_name, 
      customer_phone, 
      appointment_time, 
      services, 
      retry_attempt 
    } = requestBody;

    // Validate required fields
    if (!appointment_id || !customer_phone) {
      return {
        statusCode: 400,
        headers,
        body: JSON.stringify({ 
          error: 'appointment_id and customer_phone are required',
          received: requestBody 
        }),
      };
    }

    console.log(`🔄 Retrying SMS reminder for appointment ${appointment_id}`);
    console.log(`👤 Customer: ${customer_name} (${customer_phone})`);
    console.log(`📅 Appointment: ${appointment_time}`);
    console.log(`🔢 Retry attempt: ${retry_attempt || 1}`);

    // Get the N8N webhook URL for SMS reminders
    const n8nWebhookUrl = process.env.N8N_SMS_REMINDER_WEBHOOK;
    
    if (!n8nWebhookUrl) {
      console.error('❌ N8N webhook URL not configured');
      return {
        statusCode: 500,
        headers,
        body: JSON.stringify({ 
          error: 'SMS reminder service not configured',
          details: 'N8N_SMS_REMINDER_WEBHOOK environment variable missing'
        }),
      };
    }

    // Prepare SMS reminder payload for N8N
    const smsPayload = {
      appointment_id,
      customer_name,
      customer_phone,
      appointment_time,
      services: services || 'Service Appointment',
      retry_attempt: retry_attempt || 1,
      triggered_by: 'manual_retry',
      triggered_at: new Date().toISOString(),
      // N8N expects this format for SMS reminders
      reminder_type: '24_hour_retry',
      priority: 'high' // Mark retries as high priority
    };

    console.log(`📡 Calling N8N webhook: ${n8nWebhookUrl}`);
    console.log(`📋 Payload:`, JSON.stringify(smsPayload, null, 2));

    // Call N8N webhook to trigger SMS reminder
    const n8nResponse = await fetch(n8nWebhookUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(smsPayload)
    });

    let n8nResult;
    try {
      n8nResult = await n8nResponse.json();
    } catch (parseError) {
      // If response isn't JSON, get text
      const responseText = await n8nResponse.text();
      console.log(`📄 N8N response (text): ${responseText}`);
      n8nResult = { 
        success: n8nResponse.ok, 
        response: responseText,
        status: n8nResponse.status 
      };
    }

    if (!n8nResponse.ok) {
      console.error(`❌ N8N webhook failed with status ${n8nResponse.status}`);
      console.error(`❌ N8N response:`, n8nResult);
      
      // Log the retry failure to database
      await supabase
        .schema('auto_service_demo')
        .from('automation_triggers')
        .insert({
          appointment_id,
          trigger_type: 'reminder_retry_failed',
          automation_actions: {
            retry_attempt: retry_attempt || 1,
            error: `N8N webhook failed: ${n8nResponse.status} ${n8nResponse.statusText}`,
            webhook_response: n8nResult,
            retried_at: new Date().toISOString()
          },
          automation_sent: false,
          notes: `Manual retry failed: ${n8nResult?.error || 'N8N webhook error'}`
        });

      return {
        statusCode: 500,
        headers,
        body: JSON.stringify({
          success: false,
          error: `N8N workflow failed: ${n8nResponse.status} ${n8nResponse.statusText}`,
          n8n_response: n8nResult
        }),
      };
    }

    console.log(`✅ N8N webhook successful`);
    console.log(`📋 N8N result:`, JSON.stringify(n8nResult, null, 2));

    // Log the successful retry initiation to database
    await supabase
      .schema('auto_service_demo')
      .from('automation_triggers')
      .insert({
        appointment_id,
        trigger_type: 'reminder_retry_initiated',
        automation_actions: {
          retry_attempt: retry_attempt || 1,
          webhook_response: n8nResult,
          retried_at: new Date().toISOString(),
          customer_phone,
          appointment_time
        },
        automation_sent: true,
        automation_sent_at: new Date().toISOString(),
        notes: `Manual retry initiated successfully (attempt ${retry_attempt || 1})`
      });

    // Update the original failed record to increment retry count
    await supabase
      .schema('auto_service_demo')
      .from('automation_triggers')
      .update({
        retry_count: retry_attempt || 1,
        notes: `Retry attempt ${retry_attempt || 1} initiated by user at ${new Date().toISOString()}`
      })
      .eq('appointment_id', appointment_id)
      .eq('trigger_type', 'reminder_24h')
      .eq('automation_sent', false);

    console.log(`✅ Retry logged to database successfully`);

    return {
      statusCode: 200,
      headers,
      body: JSON.stringify({ 
        success: true, 
        message: 'SMS reminder retry initiated successfully',
        appointment_id,
        customer_name,
        retry_attempt: retry_attempt || 1,
        n8n_result: n8nResult,
        logged_at: new Date().toISOString()
      }),
    };

  } catch (error) {
    console.error('❌ Retry function error:', error);
    
    // Log the error to database
    try {
      const { appointment_id } = JSON.parse(event.body);
      if (appointment_id) {
        await supabase
          .schema('auto_service_demo')
          .from('automation_triggers')
          .insert({
            appointment_id,
            trigger_type: 'reminder_retry_error',
            automation_actions: {
              error: error.message,
              stack: error.stack,
              retry_failed_at: new Date().toISOString()
            },
            automation_sent: false,
            notes: `Retry function error: ${error.message}`
          });
      }
    } catch (dbError) {
      console.error('❌ Failed to log error to database:', dbError);
    }
    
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