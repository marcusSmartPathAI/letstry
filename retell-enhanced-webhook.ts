// netlify/functions/retell-enhanced-webhook.ts
import { Handler } from '@netlify/functions';
import { createClient } from '@supabase/supabase-js';

// Initialize Supabase client
const supabaseUrl = process.env.VITE_SUPABASE_URL!;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;
const supabase = createClient(supabaseUrl, supabaseServiceKey);

interface RetellFunctionCall {
  name: string;
  arguments: any;
}

interface RetellWebhookPayload {
  call_id: string;
  call_type: 'web_call' | 'phone_call';
  agent_id: string;
  call_status: 'registered' | 'ongoing' | 'ended' | 'error';
  start_timestamp?: number;
  end_timestamp?: number;
  transcript?: string;
  recording_url?: string;
  metadata?: any;
  disconnection_reason?: string;
  call_analysis?: any;
  function_call?: RetellFunctionCall;
  function_call_result?: any;
}

// Main webhook handler
export const handler: Handler = async (event, context) => {
  if (event.httpMethod !== 'POST') {
    return {
      statusCode: 405,
      body: JSON.stringify({ error: 'Method not allowed' }),
    };
  }

  try {
    const payload: RetellWebhookPayload = JSON.parse(event.body || '{}');
    console.log('Received Retell webhook:', payload);

    // Handle function calls from agents
    if (payload.function_call) {
      const result = await handleFunctionCall(payload.function_call, payload);
      return {
        statusCode: 200,
        body: JSON.stringify({
          success: true,
          function_result: result
        }),
      };
    }

    // Handle call status updates
    switch (payload.call_status) {
      case 'ended':
        await handleCallEnded(payload);
        break;
      case 'error':
        await handleCallError(payload);
        break;
      case 'ongoing':
        await handleCallStarted(payload);
        break;
    }

    return {
      statusCode: 200,
      body: JSON.stringify({ success: true }),
    };
  } catch (error) {
    console.error('Webhook processing error:', error);
    return {
      statusCode: 500,
      body: JSON.stringify({ 
        error: 'Internal server error',
        details: error.message 
      }),
    };
  }
};

// Handle function calls from voice agents
async function handleFunctionCall(functionCall: RetellFunctionCall, payload: RetellWebhookPayload) {
  const { name, arguments: args } = functionCall;

  try {
    switch (name) {
      case 'get_availability':
        return await getAvailability(args.date, args.duration_hours || 1);
        
      case 'book_appointment':
        return await bookAppointment(args);
        
      case 'reschedule_appointment':
        return await rescheduleAppointment(args);
        
      case 'lookup_customer':
        return await lookupCustomer(args.phone, args.name);
        
      case 'create_lead':
        return await createLead(args);
        
      case 'get_services':
        return await getServices(args.service_type);
        
      case 'get_service_pricing':
        return await getServicePricing(args.service_name);

      default:
        throw new Error(`Unknown function: ${name}`);
    }
  } catch (error) {
    console.error(`Error executing function ${name}:`, error);
    return {
      success: false,
      error: error.message,
      function_name: name
    };
  }
}

// Function implementations

async function getAvailability(date: string, durationHours: number = 1) {
  try {
    const targetDate = new Date(date);
    const startOfDay = new Date(targetDate);
    startOfDay.setHours(8, 0, 0, 0); // 8 AM start
    
    const endOfDay = new Date(targetDate);
    endOfDay.setHours(17, 0, 0, 0); // 5 PM end

    // Get existing appointments
    const { data: existingAppointments, error: aptError } = await supabase
      .schema('auto_service_demo')
      .from('appointments')
      .select('start_time, end_time, bay_id, personnel_id, status')
      .gte('start_time', startOfDay.toISOString())
      .lte('start_time', endOfDay.toISOString())
      .neq('status', 'cancelled');

    if (aptError) throw aptError;

    // Get available resources
    const { data: bays } = await supabase
      .schema('auto_service_demo')
      .from('bays')
      .select('id, name, type')
      .eq('is_active', true);

    const { data: personnel } = await supabase
      .schema('auto_service_demo')
      .from('personnel')
      .select('id, first_name, last_name, role');

    // Generate available time slots
    const availableSlots = [];
    const slotDuration = durationHours * 60 * 60 * 1000;

    for (let hour = 8; hour < 17; hour++) {
      const slotStart = new Date(targetDate);
      slotStart.setHours(hour, 0, 0, 0);
      
      const slotEnd = new Date(slotStart.getTime() + slotDuration);

      // Find available bay/personnel combinations
      for (const bay of bays || []) {
        for (const person of personnel || []) {
          const hasConflict = (existingAppointments || []).some(apt => {
            const aptStart = new Date(apt.start_time);
            const aptEnd = new Date(apt.end_time);
            
            return (
              (apt.bay_id === bay.id || apt.personnel_id === person.id) &&
              ((slotStart >= aptStart && slotStart < aptEnd) ||
               (slotEnd > aptStart && slotEnd <= aptEnd) ||
               (slotStart <= aptStart && slotEnd >= aptEnd))
            );
          });

          if (!hasConflict) {
            availableSlots.push({
              start_time: slotStart.toISOString(),
              end_time: slotEnd.toISOString(),
              bay_id: bay.id,
              bay_name: bay.name,
              personnel_id: person.id,
              personnel_name: `${person.first_name} ${person.last_name || ''}`.trim(),
              display_time: slotStart.toLocaleTimeString('en-US', {
                hour: 'numeric',
                minute: '2-digit',
                hour12: true
              })
            });
          }
        }
      }
    }

    // Return top 5 available slots for voice agent
    const topSlots = availableSlots.slice(0, 5);
    
    return {
      success: true,
      date: date,
      available_slots: topSlots,
      total_available: availableSlots.length,
      message: topSlots.length > 0 
        ? `Found ${topSlots.length} available slots on ${new Date(date).toLocaleDateString()}`
        : `No availability on ${new Date(date).toLocaleDateString()}. Please try another date.`
    };
  } catch (error) {
    console.error('Error getting availability:', error);
    return {
      success: false,
      error: error.message,
      available_slots: []
    };
  }
}

async function bookAppointment(args: any) {
  try {
    const { customer_id, service_ids, start_time, bay_id, personnel_id, notes } = args;

    // Get services to calculate duration
    const { data: services, error: serviceError } = await supabase
      .schema('auto_service_demo')
      .from('services')
      .select('estimated_duration, base_price')
      .in('id', service_ids);

    if (serviceError) throw serviceError;

    // Calculate total duration and price
    let totalDurationMinutes = 0;
    let totalPrice = 0;

    for (const service of services || []) {
      // Parse PostgreSQL interval (HH:MM:SS)
      const duration = service.estimated_duration;
      const parts = duration.split(':');
      totalDurationMinutes += parseInt(parts[0]) * 60 + parseInt(parts[1]);
      totalPrice += parseFloat(service.base_price || 0);
    }

    const startDateTime = new Date(start_time);
    const endDateTime = new Date(startDateTime.getTime() + totalDurationMinutes * 60 * 1000);

    // Create appointment
    const { data: appointment, error: aptError } = await supabase
      .schema('auto_service_demo')
      .from('appointments')
      .insert({
        customer_id,
        start_time: startDateTime.toISOString(),
        end_time: endDateTime.toISOString(),
        bay_id,
        personnel_id,
        status: 'scheduled',
        notes: notes || 'Booked via AI voice agent',
        booking_source: 'retell_ai',
        total_quoted_price: totalPrice
      })
      .select()
      .single();

    if (aptError) throw aptError;

    // Add services to appointment
    const appointmentServices = service_ids.map((serviceId: string, index: number) => ({
      appointment_id: appointment.id,
      service_id: serviceId,
      order_index: index + 1,
      status: 'pending'
    }));

    const { error: serviceError2 } = await supabase
      .schema('auto_service_demo')
      .from('appointment_services')
      .insert(appointmentServices);

    if (serviceError2) throw serviceError2;

    // Get customer and bay info for confirmation
    const { data: customer } = await supabase
      .schema('auto_service_demo')
      .from('customers')
      .select('first_name, last_name, phone')
      .eq('id', customer_id)
      .single();

    const { data: bay } = await supabase
      .schema('auto_service_demo')
      .from('bays')
      .select('name')
      .eq('id', bay_id)
      .single();

    return {
      success: true,
      appointment_id: appointment.id,
      confirmation_number: appointment.id.substring(0, 8).toUpperCase(),
      customer_name: `${customer?.first_name} ${customer?.last_name || ''}`.trim(),
      appointment_time: startDateTime.toLocaleString('en-US', {
        weekday: 'long',
        month: 'long',
        day: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
        hour12: true
      }),
      bay_name: bay?.name,
      estimated_duration: `${Math.round(totalDurationMinutes / 60)} hour${totalDurationMinutes >= 120 ? 's' : ''}`,
      total_price: totalPrice,
      message: `Appointment successfully booked for ${startDateTime.toLocaleDateString()} at ${startDateTime.toLocaleTimeString()}`
    };
  } catch (error) {
    console.error('Error booking appointment:', error);
    return {
      success: false,
      error: error.message,
      message: 'Sorry, I was unable to book your appointment. Let me transfer you to a human agent.'
    };
  }
}

async function rescheduleAppointment(args: any) {
  try {
    const { original_appointment_id, new_start_time, new_bay_id, new_personnel_id } = args;

    // Get original appointment details
    const { data: originalApt, error: originalError } = await supabase
      .schema('auto_service_demo')
      .from('appointments')
      .select('*')
      .eq('id', original_appointment_id)
      .single();

    if (originalError) throw originalError;

    // Calculate new end time based on original duration
    const originalDuration = new Date(originalApt.end_time).getTime() - new Date(originalApt.start_time).getTime();
    const newStartTime = new Date(new_start_time);
    const newEndTime = new Date(newStartTime.getTime() + originalDuration);

    // Update the appointment
    const { data: updatedApt, error: updateError } = await supabase
      .schema('auto_service_demo')
      .from('appointments')
      .update({
        start_time: newStartTime.toISOString(),
        end_time: newEndTime.toISOString(),
        bay_id: new_bay_id || originalApt.bay_id,
        personnel_id: new_personnel_id || originalApt.personnel_id,
        notes: (originalApt.notes || '') + ' - Rescheduled via AI voice agent'
      })
      .eq('id', original_appointment_id)
      .select()
      .single();

    if (updateError) throw updateError;

    return {
      success: true,
      appointment_id: original_appointment_id,
      new_time: newStartTime.toLocaleString('en-US', {
        weekday: 'long',
        month: 'long', 
        day: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
        hour12: true
      }),
      message: `Your appointment has been successfully rescheduled to ${newStartTime.toLocaleDateString()} at ${newStartTime.toLocaleTimeString()}`
    };
  } catch (error) {
    console.error('Error rescheduling appointment:', error);
    return {
      success: false,
      error: error.message,
      message: 'Sorry, I was unable to reschedule your appointment. Let me connect you with a staff member.'
    };
  }
}

async function lookupCustomer(phone?: string, name?: string) {
  try {
    let query = supabase
      .schema('auto_service_demo')
      .from('customers')
      .select(`
        id, first_name, last_name, phone, email,
        customer_vehicles(make, model, year, mileage),
        appointments(id, start_time, status)
      `);

    if (phone) {
      query = query.eq('phone', phone);
    } else if (name) {
      query = query.or(`first_name.ilike.%${name}%,last_name.ilike.%${name}%`);
    } else {
      throw new Error('Phone number or name required');
    }

    const { data, error } = await query.limit(1);

    if (error) throw error;

    if (!data || data.length === 0) {
      return {
        success: false,
        found: false,
        message: 'No customer found with that information'
      };
    }

    const customer = data[0];
    const upcomingAppointments = customer.appointments?.filter(apt => 
      new Date(apt.start_time) > new Date() && apt.status !== 'cancelled'
    ) || [];

    return {
      success: true,
      found: true,
      customer: {
        id: customer.id,
        name: `${customer.first_name} ${customer.last_name || ''}`.trim(),
        phone: customer.phone,
        email: customer.email,
        vehicles: customer.customer_vehicles || [],
        upcoming_appointments: upcomingAppointments.length,
        is_existing_customer: true
      },
      message: `Found customer: ${customer.first_name} ${customer.last_name || ''}`
    };
  } catch (error) {
    console.error('Error looking up customer:', error);
    return {
      success: false,
      found: false,
      error: error.message
    };
  }
}

async function createLead(args: any) {
  try {
    const { phone, first_name, last_name, email, notes } = args;

    // Check if lead or customer already exists
    const { data: existingCustomer } = await supabase
      .schema('auto_service_demo')
      .from('customers')
      .select('id, first_name')
      .eq('phone', phone)
      .single();

    if (existingCustomer) {
      return {
        success: false,
        message: `This phone number belongs to existing customer: ${existingCustomer.first_name}`,
        existing_customer: true
      };
    }

    // Create new lead
    const { data: lead, error } = await supabase
      .schema('auto_service_demo')
      .from('leads')
      .insert({
        phone,
        first_name,
        last_name,
        email,
        notes: notes || 'Lead created via AI voice agent',
        lead_source: 'inbound_call',
        qualification_status: 'qualified'
      })
      .select()
      .single();

    if (error) throw error;

    return {
      success: true,
      lead_id: lead.id,
      message: `New lead created for ${first_name} ${last_name || ''}`,
      next_steps: 'Lead has been recorded and will be followed up by our team'
    };
  } catch (error) {
    console.error('Error creating lead:', error);
    return {
      success: false,
      error: error.message,
      message: 'Sorry, I was unable to record your information. Let me connect you with a staff member.'
    };
  }
}

async function getServices(serviceType?: string) {
  try {
    let query = supabase
      .schema('auto_service_demo')
      .from('services')
      .select('id, name, estimated_duration, base_price, required_bay_type')
      .eq('is_active', true)
      .order('name');

    if (serviceType) {
      query = query.ilike('name', `%${serviceType}%`);
    }

    const { data: services, error } = await query;

    if (error) throw error;

    const formattedServices = (services || []).map(service => {
      // Parse duration
      const duration = service.estimated_duration;
      const parts = duration.split(':');
      const hours = parseInt(parts[0]);
      const minutes = parseInt(parts[1]);
      
      const durationText = hours > 0 
        ? `${hours} hour${hours > 1 ? 's' : ''}${minutes > 0 ? ` ${minutes} min` : ''}`
        : `${minutes} minutes`;

      return {
        id: service.id,
        name: service.name,
        duration: durationText,
        price: `$${parseFloat(service.base_price || 0).toFixed(2)}`,
        bay_type: service.required_bay_type,
        description: `${service.name} - ${durationText}, starting at $${parseFloat(service.base_price || 0).toFixed(2)}`
      };
    });

    return {
      success: true,
      services: formattedServices,
      count: formattedServices.length,
      message: formattedServices.length > 0 
        ? `Found ${formattedServices.length} available services`
        : 'No services found matching your criteria'
    };
  } catch (error) {
    console.error('Error getting services:', error);
    return {
      success: false,
      error: error.message,
      services: []
    };
  }
}

async function getServicePricing(serviceName: string) {
  try {
    const { data: services, error } = await supabase
      .schema('auto_service_demo')
      .from('services')
      .select('name, base_price, estimated_duration')
      .ilike('name', `%${serviceName}%`)
      .eq('is_active', true);

    if (error) throw error;

    if (!services || services.length === 0) {
      return {
        success: false,
        message: `No pricing information found for "${serviceName}". Let me connect you with a service advisor for a custom quote.`
      };
    }

    const service = services[0];
    const duration = service.estimated_duration;
    const parts = duration.split(':');
    const hours = parseInt(parts[0]);
    const minutes = parseInt(parts[1]);
    
    const durationText = hours > 0 
      ? `${hours} hour${hours > 1 ? 's' : ''}${minutes > 0 ? ` ${minutes} min` : ''}`
      : `${minutes} minutes`;

    return {
      success: true,
      service_name: service.name,
      base_price: `$${parseFloat(service.base_price || 0).toFixed(2)}`,
      duration: durationText,
      message: `${service.name} starts at $${parseFloat(service.base_price || 0).toFixed(2)} and takes approximately ${durationText}. Final pricing may vary based on your specific vehicle and needs.`
    };
  } catch (error) {
    console.error('Error getting service pricing:', error);
    return {
      success: false,
      error: error.message,
      message: 'Sorry, I was unable to retrieve pricing information. Let me connect you with a service advisor.'
    };
  }
}

// Enhanced call completion handlers
async function handleCallEnded(payload: RetellWebhookPayload) {
  // [Previous call ended logic with enhanced metadata tracking]
  console.log('Call ended:', payload.call_id);
  // Implementation would be similar to previous version but with enhanced tracking
}

async function handleCallError(payload: RetellWebhookPayload) {
  // [Previous call error logic]
  console.log('Call error:', payload.call_id);
}

async function handleCallStarted(payload: RetellWebhookPayload) {
  // [Previous call started logic]  
  console.log('Call started:', payload.call_id);
}