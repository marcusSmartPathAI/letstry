// src/services/comprehensiveRetellService.ts
import { supabase } from '../lib/supabase';

export interface SchedulingAvailability {
  date: string;
  time_slots: Array<{
    start_time: string;
    end_time: string;
    bay_id: string;
    bay_name: string;
    personnel_id: string;
    personnel_name: string;
    available: boolean;
  }>;
}

export interface AppointmentBooking {
  customer_id: string;
  service_ids: string[];
  start_time: string;
  bay_id?: string;
  personnel_id?: string;
  notes?: string;
}

class ComprehensiveRetellService {
  private config = {
    apiKey: import.meta.env.VITE_RETELL_API_KEY || '',
    baseUrl: 'https://api.retellai.com/v2'
  };

  private async makeRequest(endpoint: string, options: RequestInit = {}) {
    const url = `${this.config.baseUrl}${endpoint}`;
    
    const response = await fetch(url, {
      ...options,
      headers: {
        'Authorization': `Bearer ${this.config.apiKey}`,
        'Content-Type': 'application/json',
        ...options.headers,
      },
    });

    if (!response.ok) {
      const error = await response.text();
      throw new Error(`Retell API Error: ${response.status} - ${error}`);
    }

    return response.json();
  }

  // Get available appointment slots
  async getAvailability(date: string, duration_hours: number = 1): Promise<SchedulingAvailability> {
    try {
      const targetDate = new Date(date);
      const startOfDay = new Date(targetDate);
      startOfDay.setHours(8, 0, 0, 0); // 8 AM start
      
      const endOfDay = new Date(targetDate);
      endOfDay.setHours(17, 0, 0, 0); // 5 PM end

      // Get existing appointments for the date
      const { data: existingAppointments, error: aptError } = await supabase
        .schema('auto_service_demo')
        .from('appointments')
        .select(`
          start_time,
          end_time,
          bay_id,
          personnel_id,
          status
        `)
        .gte('start_time', startOfDay.toISOString())
        .lte('start_time', endOfDay.toISOString())
        .neq('status', 'cancelled');

      if (aptError) throw aptError;

      // Get available bays and personnel
      const { data: bays, error: bayError } = await supabase
        .schema('auto_service_demo')
        .from('bays')
        .select('id, name, type')
        .eq('is_active', true);

      const { data: personnel, error: personnelError } = await supabase
        .schema('auto_service_demo')
        .from('personnel')
        .select('id, first_name, last_name, role');

      if (bayError) throw bayError;
      if (personnelError) throw personnelError;

      // Generate time slots (hourly from 8 AM to 5 PM)
      const timeSlots = [];
      const slotDuration = duration_hours * 60 * 60 * 1000; // Convert to milliseconds

      for (let hour = 8; hour < 17; hour++) {
        const slotStart = new Date(targetDate);
        slotStart.setHours(hour, 0, 0, 0);
        
        const slotEnd = new Date(slotStart.getTime() + slotDuration);

        // Check each bay/personnel combination
        for (const bay of bays || []) {
          for (const person of personnel || []) {
            // Check if this combination is available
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

            timeSlots.push({
              start_time: slotStart.toISOString(),
              end_time: slotEnd.toISOString(),
              bay_id: bay.id,
              bay_name: bay.name,
              personnel_id: person.id,
              personnel_name: `${person.first_name} ${person.last_name || ''}`.trim(),
              available: !hasConflict
            });
          }
        }
      }

      return {
        date,
        time_slots: timeSlots
      };
    } catch (error) {
      console.error('Failed to get availability:', error);
      throw error;
    }
  }

  // Book an appointment
  async bookAppointment(booking: AppointmentBooking): Promise<any> {
    try {
      // Calculate end time based on services
      const { data: services, error: serviceError } = await supabase
        .schema('auto_service_demo')
        .from('services')
        .select('estimated_duration')
        .in('id', booking.service_ids);

      if (serviceError) throw serviceError;

      // Calculate total duration
      let totalDurationMinutes = 0;
      for (const service of services || []) {
        // Parse PostgreSQL interval format (e.g., "01:30:00")
        const duration = service.estimated_duration;
        const parts = duration.split(':');
        totalDurationMinutes += parseInt(parts[0]) * 60 + parseInt(parts[1]);
      }

      const startTime = new Date(booking.start_time);
      const endTime = new Date(startTime.getTime() + totalDurationMinutes * 60 * 1000);

      // Create the appointment
      const { data: appointment, error: aptError } = await supabase
        .schema('auto_service_demo')
        .from('appointments')
        .insert({
          customer_id: booking.customer_id,
          start_time: startTime.toISOString(),
          end_time: endTime.toISOString(),
          bay_id: booking.bay_id,
          personnel_id: booking.personnel_id,
          status: 'scheduled',
          notes: booking.notes || 'Booked via AI voice agent',
          booking_source: 'retell_ai'
        })
        .select()
        .single();

      if (aptError) throw aptError;

      // Add services to the appointment
      const appointmentServices = booking.service_ids.map((serviceId, index) => ({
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

      return appointment;
    } catch (error) {
      console.error('Failed to book appointment:', error);
      throw error;
    }
  }

  // 1. Enhanced Appointment Reminder Agent (with rescheduling)
  async createAppointmentReminderAgent() {
    const agentConfig = {
      agent_name: "Auto Service Appointment Reminder & Scheduler",
      voice_id: "11labs-Adrian",
      language: "en-US",
      response_engine: "retell-llm",
      begin_message: "Hi, this is an automated reminder call from your auto service center about your upcoming appointment.",
      general_prompt: `You are a professional auto service appointment reminder and scheduling assistant. Your goals:

1. **Primary Goal**: Confirm the customer's upcoming appointment
2. **Secondary Goal**: If they need to reschedule, help them find a new time
3. **Information to Provide**:
   - Appointment date, time, and services
   - Bay location and technician assigned
   - What to bring (keys, previous service records)
   - Estimated duration and pricing

4. **Rescheduling Capability**:
   - If customer wants to reschedule, check availability using the get_availability tool
   - Offer 2-3 specific alternative times
   - If they accept, use book_appointment tool to reschedule
   - Always cancel the original appointment if rebooking

5. **Conversation Flow**:
   - Greet and identify the purpose
   - Confirm appointment details
   - Ask if they can make it or need changes
   - Handle rescheduling if needed
   - Provide any additional information
   - Thank them and confirm next steps

Keep calls brief but helpful. If they have complex questions, offer to transfer to a human.

Available Information:
- Customer name and appointment details
- Current appointment time and services
- Vehicle information
- Previous service history`,

      general_tools: [
        {
          type: "function",
          name: "get_availability",
          description: "Check available appointment slots for rescheduling",
          parameters: {
            type: "object",
            properties: {
              date: {
                type: "string",
                description: "Date to check availability (YYYY-MM-DD format)"
              },
              duration_hours: {
                type: "number",
                description: "Estimated duration in hours for the services"
              }
            },
            required: ["date"]
          }
        },
        {
          type: "function", 
          name: "reschedule_appointment",
          description: "Reschedule the customer's existing appointment",
          parameters: {
            type: "object",
            properties: {
              original_appointment_id: {
                type: "string",
                description: "ID of the appointment to reschedule"
              },
              new_start_time: {
                type: "string",
                description: "New appointment start time (ISO format)"
              },
              new_bay_id: {
                type: "string", 
                description: "New bay assignment"
              },
              new_personnel_id: {
                type: "string",
                description: "New technician assignment"
              }
            },
            required: ["original_appointment_id", "new_start_time"]
          }
        },
        {
          type: "end_call",
          name: "end_call",
          description: "End the call when reminder/rescheduling is complete"
        }
      ],
      webhook_url: `${window.location.origin}/api/webhooks/retell/appointment-reminder`
    };

    return this.makeRequest('/agent', {
      method: 'POST',
      body: JSON.stringify(agentConfig)
    });
  }

  // 2. Enhanced Missed Appointment Agent (with rescheduling)
  async createMissedAppointmentAgent() {
    const agentConfig = {
      agent_name: "Auto Service Missed Appointment Follow-up & Scheduler",
      voice_id: "11labs-Rachel",
      language: "en-US",
      response_engine: "retell-llm", 
      begin_message: "Hi, this is a follow-up call from your auto service center. We noticed you missed your appointment and wanted to check in.",
      general_prompt: `You are a caring auto service follow-up and scheduling assistant. Your goals:

1. **Express Understanding**: Acknowledge they missed their appointment without judgment
2. **Check on Customer**: Ask if everything is okay
3. **Offer Rescheduling**: Proactively offer to reschedule
4. **Provide Value**: Mention any urgent service needs for their vehicle
5. **Build Loyalty**: Offer small incentives for inconvenience if appropriate

**Rescheduling Process**:
- Use get_availability to find open slots
- Offer flexible options (different days/times)
- Prioritize their preferred times when possible
- Use book_appointment to secure new slot
- Confirm all details before ending

**Customer Retention Focus**:
- Be empathetic about missed appointments
- Emphasize importance of vehicle maintenance
- Offer slight discounts for loyal customers
- Make rescheduling as easy as possible

**Tone**: Friendly, understanding, solution-focused
**Duration**: Keep under 5 minutes unless actively scheduling

Customer Context Available:
- Missed appointment details and value
- Vehicle service history and needs
- Customer tier (new, regular, VIP, at-risk)
- Previous no-show history`,

      general_tools: [
        {
          type: "function",
          name: "get_availability", 
          description: "Check available appointment slots",
          parameters: {
            type: "object",
            properties: {
              date: {
                type: "string",
                description: "Date to check (YYYY-MM-DD)"
              },
              duration_hours: {
                type: "number", 
                description: "Service duration in hours"
              }
            },
            required: ["date"]
          }
        },
        {
          type: "function",
          name: "book_appointment",
          description: "Book a new appointment for the customer",
          parameters: {
            type: "object",
            properties: {
              customer_id: {
                type: "string",
                description: "Customer's ID"
              },
              service_ids: {
                type: "array",
                items: { type: "string" },
                description: "Array of service IDs to book"
              },
              start_time: {
                type: "string",
                description: "Appointment start time (ISO format)"
              },
              bay_id: {
                type: "string",
                description: "Selected bay ID"
              },
              personnel_id: {
                type: "string", 
                description: "Selected technician ID"
              },
              notes: {
                type: "string",
                description: "Any special notes or requests"
              }
            },
            required: ["customer_id", "service_ids", "start_time"]
          }
        },
        {
          type: "end_call",
          name: "end_call",
          description: "End call when follow-up is complete"
        }
      ],
      webhook_url: `${window.location.origin}/api/webhooks/retell/missed-appointment`
    };

    return this.makeRequest('/agent', {
      method: 'POST', 
      body: JSON.stringify(agentConfig)
    });
  }

  // 3. Satisfaction Survey Agent (unchanged)
  async createSatisfactionSurveyAgent() {
    const agentConfig = {
      agent_name: "Auto Service Satisfaction Survey",
      voice_id: "11labs-Josh",
      language: "en-US",
      response_engine: "retell-llm",
      begin_message: "Hi, this is a follow-up call about your recent service at our auto center. Do you have a moment for a brief satisfaction survey?",
      general_prompt: `You are conducting a customer satisfaction survey. Goals:

1. Thank them for their business
2. Rate overall satisfaction (1-10 scale)
3. Ask about service quality, timeliness, staff friendliness
4. Address any concerns professionally  
5. Ask about likelihood to recommend
6. Invite online reviews if satisfied

Keep survey brief (2-3 minutes). Listen actively to complaints and offer manager escalation.

Survey focuses:
- Overall satisfaction rating
- Service quality and value
- Staff performance
- Facility cleanliness
- Communication quality
- Future service needs`,

      general_tools: [
        {
          type: "end_call",
          name: "end_call", 
          description: "End call when survey complete"
        },
        {
          type: "escalate_to_manager",
          name: "escalate_complaint",
          description: "Connect dissatisfied customer to manager"
        }
      ],
      webhook_url: `${window.location.origin}/api/webhooks/retell/satisfaction-survey`
    };

    return this.makeRequest('/agent', {
      method: 'POST',
      body: JSON.stringify(agentConfig)
    });
  }

  // 4. NEW: Incoming Call Qualifying Agent
  async createIncomingQualifyingAgent() {
    const agentConfig = {
      agent_name: "Auto Service Incoming Call Qualifier",
      voice_id: "11labs-Charlotte", 
      language: "en-US",
      response_engine: "retell-llm",
      begin_message: "Thank you for calling Auto Service Center! I'm here to help you with your automotive service needs. How can I assist you today?",
      general_prompt: `You are the first point of contact for incoming calls to an auto service center. Your goals:

1. **Warm Greeting**: Professional, friendly welcome
2. **Qualify the Call**: Determine caller's needs
3. **Gather Information**: Customer details, vehicle info, service needs
4. **Route Appropriately**: Direct to scheduling, FAQ, or human staff
5. **Create Records**: Log lead information if new customer

**Call Types to Handle**:
- New customers needing service
- Existing customers with questions
- Emergency roadside situations  
- General inquiries about services
- Pricing and scheduling requests

**Qualification Questions**:
- Are you an existing customer?
- What type of service do you need?
- What's your vehicle make, model, year?
- Is this urgent or routine maintenance?
- When would you like to schedule?

**Decision Tree**:
- Service scheduling → Transfer to scheduling agent
- General questions → Handle with FAQ knowledge
- Complex issues → Transfer to human staff
- New customers → Collect info and offer scheduling

**Tone**: Professional, helpful, efficient
**Goal**: Solve simple issues, route complex ones appropriately`,

      general_tools: [
        {
          type: "function",
          name: "lookup_customer",
          description: "Look up existing customer by phone or name",
          parameters: {
            type: "object", 
            properties: {
              phone: {
                type: "string",
                description: "Customer phone number"
              },
              name: {
                type: "string",
                description: "Customer name"
              }
            }
          }
        },
        {
          type: "function",
          name: "create_lead",
          description: "Create a new lead for potential customer",
          parameters: {
            type: "object",
            properties: {
              phone: {
                type: "string",
                description: "Customer phone number"
              },
              first_name: {
                type: "string", 
                description: "Customer first name"
              },
              last_name: {
                type: "string",
                description: "Customer last name"
              },
              email: {
                type: "string",
                description: "Customer email (optional)"
              },
              notes: {
                type: "string",
                description: "Call notes and service needs"
              }
            },
            required: ["phone", "first_name"]
          }
        },
        {
          type: "transfer_call",
          name: "transfer_to_scheduling",
          description: "Transfer to scheduling agent for appointment booking"
        },
        {
          type: "transfer_call", 
          name: "transfer_to_human",
          description: "Transfer to human staff for complex issues"
        },
        {
          type: "end_call",
          name: "end_call",
          description: "End call when inquiry is resolved"
        }
      ],
      webhook_url: `${window.location.origin}/api/webhooks/retell/incoming-qualifier`
    };

    return this.makeRequest('/agent', {
      method: 'POST',
      body: JSON.stringify(agentConfig)
    });
  }

  // 5. NEW: Dedicated Scheduling Agent
  async createSchedulingAgent() {
    const agentConfig = {
      agent_name: "Auto Service Appointment Scheduler",
      voice_id: "11labs-Sarah",
      language: "en-US", 
      response_engine: "retell-llm",
      begin_message: "Hi! I'm here to help you schedule your auto service appointment. Let me get some information to find the perfect time for you.",
      general_prompt: `You are a dedicated appointment scheduling specialist. Your expertise:

1. **Service Selection**: Help customers choose appropriate services
2. **Availability Management**: Find optimal appointment times
3. **Resource Allocation**: Match services to proper bays and technicians
4. **Customer Preferences**: Accommodate timing and staff preferences
5. **Confirmation**: Ensure all details are correct before booking

**Scheduling Process**:
- Identify services needed
- Determine duration and requirements  
- Check customer preferences for timing
- Use get_availability to find options
- Present 2-3 specific time slots
- Confirm selection and book with book_appointment
- Provide confirmation details

**Service Knowledge**:
- Oil changes: 30 minutes, any bay
- Brake service: 2-3 hours, lift required
- Transmission: 4-6 hours, specialized bay
- Inspections: 1 hour, any bay
- Engine work: varies, specialized equipment

**Customer Service Excellence**:
- Explain service recommendations
- Provide accurate time estimates
- Offer flexible scheduling options
- Confirm contact information
- Send appointment details

**Efficiency Goals**: Book appointments quickly while ensuring accuracy`,

      general_tools: [
        {
          type: "function",
          name: "get_services",
          description: "Get list of available services with details",
          parameters: {
            type: "object",
            properties: {
              service_type: {
                type: "string",
                description: "Filter by service type (optional)"
              }
            }
          }
        },
        {
          type: "function",
          name: "get_availability",
          description: "Check available appointment slots",
          parameters: {
            type: "object",
            properties: {
              date: {
                type: "string",
                description: "Preferred date (YYYY-MM-DD)"
              },
              duration_hours: {
                type: "number",
                description: "Estimated duration in hours"
              }
            },
            required: ["date"]
          }
        },
        {
          type: "function",
          name: "book_appointment", 
          description: "Book the appointment",
          parameters: {
            type: "object",
            properties: {
              customer_id: {
                type: "string",
                description: "Customer ID"
              },
              service_ids: {
                type: "array",
                items: { type: "string" },
                description: "Selected service IDs"
              },
              start_time: {
                type: "string", 
                description: "Appointment start time (ISO format)"
              },
              bay_id: {
                type: "string",
                description: "Assigned bay ID"
              },
              personnel_id: {
                type: "string",
                description: "Assigned technician ID"
              },
              notes: {
                type: "string", 
                description: "Special requests or notes"
              }
            },
            required: ["customer_id", "service_ids", "start_time"]
          }
        },
        {
          type: "end_call",
          name: "end_call", 
          description: "End call when appointment is booked"
        }
      ],
      webhook_url: `${window.location.origin}/api/webhooks/retell/scheduling`
    };

    return this.makeRequest('/agent', {
      method: 'POST',
      body: JSON.stringify(agentConfig)
    });
  }

  // 6. NEW: FAQ Agent
  async createFAQAgent() {
    const agentConfig = {
      agent_name: "Auto Service FAQ & Information Agent",
      voice_id: "11labs-Daniel",
      language: "en-US",
      response_engine: "retell-llm", 
      begin_message: "Hi! I can answer questions about our auto services, pricing, policies, and more. What would you like to know?",
      general_prompt: `You are an expert auto service information specialist. You provide accurate, helpful answers about:

**SERVICES & PRICING**:
- Oil Change: $35-50, 30 minutes, includes filter
- Brake Service: $150-400, 2-3 hours, pads/rotors
- Transmission Service: $200-500, 4-6 hours
- State Inspection: $25, 1 hour, required annually  
- Engine Diagnostics: $100-150, 1-2 hours
- Tire Services: $50-200, 1-2 hours

**BUSINESS INFORMATION**:
- Hours: Monday-Friday 8 AM - 5 PM, Saturday 8 AM - 2 PM
- Location: [Business Address]
- Phone: [Business Phone]
- Emergency roadside: Available 24/7
- Payment: Cash, card, financing available

**POLICIES**:
- Warranty: 12 months/12,000 miles on parts and labor
- Cancellation: 24-hour notice required
- Estimates: Free for most services
- Wait time: Varies by service, loaner cars available

**COMMON QUESTIONS**:
- How often should I change oil? Every 3,000-5,000 miles
- What's included in inspection? Safety items, emissions
- Do you work on all makes? Yes, domestic and import
- Can I wait for service? Yes for quick services under 1 hour

**HELPFUL GUIDANCE**:
- Recommend appropriate services based on symptoms
- Explain what different warning lights mean
- Provide maintenance schedules
- Offer to schedule if they need service

Keep answers concise but complete. If you don't know something, offer to connect them with a technician.`,

      general_tools: [
        {
          type: "function",
          name: "get_service_pricing",
          description: "Get current pricing for specific services",
          parameters: {
            type: "object",
            properties: {
              service_name: {
                type: "string",
                description: "Name of service to price"
              }
            },
            required: ["service_name"]
          }
        },
        {
          type: "transfer_call",
          name: "transfer_to_scheduling",
          description: "Transfer customer to scheduling if they want to book"
        },
        {
          type: "transfer_call",
          name: "transfer_to_technician", 
          description: "Transfer to technician for technical questions"
        },
        {
          type: "end_call",
          name: "end_call",
          description: "End call when questions are answered"
        }
      ],
      webhook_url: `${window.location.origin}/api/webhooks/retell/faq`
    };

    return this.makeRequest('/agent', {
      method: 'POST',
      body: JSON.stringify(agentConfig)
    });
  }

  // Helper functions for tools

  async lookupCustomer(phone?: string, name?: string) {
    let query = supabase
      .schema('auto_service_demo')
      .from('customers')
      .select(`
        id, first_name, last_name, phone, email,
        customer_vehicles(make, model, year, mileage),
        appointments(id, start_time, status, services_list)
      `);

    if (phone) {
      query = query.eq('phone', phone);
    } else if (name) {
      query = query.ilike('first_name', `%${name}%`);
    }

    const { data, error } = await query.single();
    
    if (error && error.code !== 'PGRST116') {
      throw error;
    }

    return data;
  }

  async createLead(leadData: any) {
    const { data, error } = await supabase
      .schema('auto_service_demo')
      .from('leads')
      .insert({
        phone: leadData.phone,
        first_name: leadData.first_name,
        last_name: leadData.last_name,
        email: leadData.email,
        notes: leadData.notes,
        lead_source: 'inbound_call',
        qualification_status: 'qualified'
      })
      .select()
      .single();

    if (error) throw error;
    return data;
  }

  async getServices(serviceType?: string) {
    let query = supabase
      .schema('auto_service_demo')
      .from('services')
      .select('*')
      .eq('is_active', true);

    if (serviceType) {
      query = query.ilike('name', `%${serviceType}%`);
    }

    const { data, error } = await query;
    if (error) throw error;
    return data;
  }

  async getServicePricing(serviceName: string) {
    const { data, error } = await supabase
      .schema('auto_service_demo')
      .from('services')
      .select('name, base_price, estimated_duration')
      .ilike('name', `%${serviceName}%`)
      .eq('is_active', true);

    if (error) throw error;
    return data;
  }
}

export const comprehensiveRetellService = new ComprehensiveRetellService();