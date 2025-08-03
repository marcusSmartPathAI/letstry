import React, { useEffect, useState } from 'react';
import { Plus, ChevronLeft, ChevronRight, ChevronDown } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useNotificationContext } from '../context/NotificationContext';
import {
  format,
  addDays,
  startOfWeek,
  endOfWeek,
  startOfMonth,
  endOfMonth,
  eachDayOfInterval,
  isSameDay,
  isBefore,
  isAfter,
  addMonths,
  subMonths
} from 'date-fns';

interface AppointmentView {
  appointment_id: string;
  start_time: string;
  end_time: string;
  status: string;
  customer_name: string;
  services_list: string;
  bay_name?: string;
  notes?: string;
}

interface AppointmentDetails {
  id: string;
  start_time: string;
  end_time: string;
  status: string;
  notes?: string;
  customers: {
    first_name: string;
    last_name: string;
    phone?: string;
    email?: string;
    customer_vehicles?: {
      id: string;
      year: number;
      make: string;
      model: string;
      license_plate?: string;
    }[];
  };
  appointment_services: {
    service: {
      id: string;
      name: string;
    };
  }[];
}

type ViewType = 'day' | 'week' | 'month';

export default function Appointments() {
  const [appointments, setAppointments] = useState<AppointmentView[]>([]);
  const [loading, setLoading] = useState(true);
  const [currentDate, setCurrentDate] = useState(new Date());
  const [viewType, setViewType] = useState<ViewType>('week');

  const [selectedBay, setSelectedBay] = useState('');
  const [selectedService, setSelectedService] = useState('');
  const [showBayDropdown, setShowBayDropdown] = useState(false);
  const [showServiceDropdown, setShowServiceDropdown] = useState(false);

  const [showDetailsModal, setShowDetailsModal] = useState(false);
  const [selectedAppointment, setSelectedAppointment] = useState<AppointmentDetails | null>(null);

  const { showError, showSuccess } = useNotificationContext();

  useEffect(() => {
    fetchData();
    // eslint-disable-next-line
  }, []);

  const fetchData = async () => {
    try {
      const { data, error } = await supabase
        .schema('auto_service_demo')
        .from('appointment_calendar_view')
        .select('appointment_id,start_time,end_time,status,customer_name,services_list,bay_name,notes')
        .order('start_time', { ascending: true });

      if (error) throw error;
      setAppointments(data || []);
    } catch (error: any) {
      showError('Error fetching appointments', error.message);
    } finally {
      setLoading(false);
    }
  };

  const openAppointmentDetails = async (appointmentId: string) => {
    try {
      const { data, error } = await supabase
        .schema('auto_service_demo')
        .from('appointments')
        .select(`
          *,
          customers(*, customer_vehicles(*)),
          appointment_services(service:services(*))
        `)
        .eq('id', appointmentId)
        .single();

      if (error) throw error;
      setSelectedAppointment(data);
      setShowDetailsModal(true);
    } catch (error: any) {
      showError('Error loading appointment details', error.message);
    }
  };

  const updateStatus = async (newStatus: string) => {
    if (!selectedAppointment) return;
    try {
      const { error } = await supabase
        .schema('auto_service_demo')
        .from('appointments')
        .update({ status: newStatus })
        .eq('id', selectedAppointment.id);

      if (error) throw error;
      showSuccess('Appointment status updated');
      setShowDetailsModal(false);
      setSelectedAppointment(null);
      fetchData();
    } catch (error: any) {
      showError('Error updating status', error.message);
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'scheduled': return 'bg-blue-500/20 text-blue-400 border-blue-500/30';
      case 'completed': return 'bg-green-500/20 text-green-400 border-green-500/30';
      case 'cancelled': return 'bg-red-500/20 text-red-400 border-red-500/30';
      case 'no_show': return 'bg-orange-500/20 text-orange-400 border-orange-500/30';
      default: return 'bg-gray-500/20 text-gray-400 border-gray-500/30';
    }
  };

  // Color classes for bays
  const bayColors: Record<string, string> = {
    'Bay 1': 'from-pink-500/20 to-pink-600/20 border-pink-500/30',
    'Bay 2': 'from-green-500/20 to-green-600/20 border-green-500/30',
    'Bay 3': 'from-yellow-500/20 to-yellow-600/20 border-yellow-500/30'
  };

  const getDateRange = () => {
    switch (viewType) {
      case 'day':
        return format(currentDate, 'EEEE, MMMM d, yyyy');
      case 'week': {
        const weekStart = startOfWeek(currentDate);
        const weekEnd = endOfWeek(currentDate);
        return `${format(weekStart, 'MMM d')} - ${format(weekEnd, 'MMM d, yyyy')}`;
      }
      case 'month':
        return format(currentDate, 'MMMM yyyy');
      default:
        return '';
    }
  };

  const navigateDate = (direction: 'prev' | 'next') => {
    switch (viewType) {
      case 'day':
        setCurrentDate(prev => addDays(prev, direction === 'next' ? 1 : -1));
        break;
      case 'week':
        setCurrentDate(prev => addDays(prev, direction === 'next' ? 7 : -7));
        break;
      case 'month':
        setCurrentDate(prev => direction === 'next' ? addMonths(prev, 1) : subMonths(prev, 1));
        break;
    }
  };

  // Apply bay and service filters
  const filteredAppointments = appointments.filter(appointment => {
    const bayMatch = selectedBay ? appointment.bay_name === selectedBay : true;
    const serviceMatch = selectedService
      ? appointment.services_list.toLowerCase().includes(selectedService.toLowerCase())
      : true;
    return bayMatch && serviceMatch;
  });

  const getAppointmentsForDate = (date: Date) =>
    filteredAppointments.filter(appointment => isSameDay(new Date(appointment.start_time), date));

  const renderEventCard = (appointment: AppointmentView, compact = false) => {
  const colorClass =
    appointment.bay_name && bayColors[appointment.bay_name]
      ? bayColors[appointment.bay_name]
      : 'from-blue-500/20 to-blue-600/20 border-blue-500/30';

  return (
    <div
      key={appointment.appointment_id}
      className={`bg-gradient-to-r ${colorClass} border rounded-lg p-1 hover:scale-105 transition-all duration-300 cursor-pointer`}
      onClick={() => openAppointmentDetails(appointment.appointment_id)}
    >
      {compact ? (
        // **Simplified compact card**
        <div className="text-[10px] font-semibold text-white truncate">
          {format(new Date(appointment.start_time), 'HH:mm')} – {appointment.customer_name}
        </div>
      ) : (
        // **Full card for day/week views**
        <div className="flex justify-between">
          <div>
            <div className="text-xs font-bold text-white truncate">
              {appointment.bay_name ? `${appointment.bay_name} ` : ''}
              {format(new Date(appointment.start_time), 'HH:mm')}
            </div>
            <div className="text-xs text-white/70 truncate">{appointment.customer_name}</div>
          </div>
          <span
            className={`px-2 py-1 text-xs font-bold rounded-full border ${getStatusColor(appointment.status)}`}
          >
            {appointment.status.toUpperCase()}
          </span>
        </div>
      )}
    </div>
  );
};


  const renderDayView = () => {
    const dayAppointments = getAppointmentsForDate(currentDate);
    const timeSlots = Array.from({ length: 12 }, (_, i) => i + 6);

    return (
      <div className="bg-white/5 rounded-2xl border border-white/10 overflow-hidden">
        <div className="p-6 border-b border-white/10">
          <h3 className="text-lg font-black text-white">
            {format(currentDate, 'EEEE, MMMM d, yyyy').toUpperCase()}
          </h3>
        </div>
        <div className="p-6 max-h-96 overflow-y-auto custom-scrollbar">
          {timeSlots.map(hour => {
            const timeSlotAppointments = dayAppointments.filter(
              apt => new Date(apt.start_time).getHours() === hour
            );

            return (
              <div key={hour} className="flex border-b border-white/10 py-4">
                <div className="w-20 text-sm font-bold text-white/70 flex-shrink-0">
                  {format(new Date().setHours(hour, 0), 'h:mm a')}
                </div>
                <div className="flex-1 ml-4 space-y-2">
                  {timeSlotAppointments.map(apt => renderEventCard(apt))}
                  {timeSlotAppointments.length === 0 && (
                    <div className="text-xs text-white/40 italic">No appointments</div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  const renderWeekView = () => {
    const weekStart = startOfWeek(currentDate);
    const weekDays = eachDayOfInterval({ start: weekStart, end: endOfWeek(currentDate) });

    return (
      <div className="bg-white/5 rounded-2xl border border-white/10 overflow-hidden">
        <div className="grid grid-cols-7 border-b border-white/10">
          {weekDays.map(day => (
            <div
              key={day.toISOString()}
              onClick={() => {
                setCurrentDate(day);
                setViewType('day');
              }}
              className={`p-4 text-center border-r border-white/10 last:border-r-0 cursor-pointer hover:bg-white/10 ${
                isSameDay(day, new Date())
                  ? 'bg-gradient-to-b from-blue-500/20 to-blue-600/20'
                  : ''
              }`}
            >
              <div className="text-xs font-bold text-white/70 uppercase">
                {format(day, 'EEE')}
              </div>
              <div
                className={`text-lg font-black ${
                  isSameDay(day, new Date()) ? 'text-blue-400' : 'text-white'
                }`}
              >
                {format(day, 'd')}
              </div>
            </div>
          ))}
        </div>
        <div className="grid grid-cols-7 min-h-80">
          {weekDays.map(day => {
            const dayAppointments = getAppointmentsForDate(day);
            return (
              <div
                key={day.toISOString()}
                className="p-2 border-r border-white/10 last:border-r-0 cursor-pointer"
                onClick={() => {
                  setCurrentDate(day);
                  setViewType('day');
                }}
              >
                <div className="space-y-1">
                  {dayAppointments.slice(0, 3).map(apt => renderEventCard(apt, true))}
                  {dayAppointments.length > 3 && (
                    <div className="text-xs text-white/50 text-center py-1">
                      +{dayAppointments.length - 3} more
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  const renderMonthView = () => {
    const monthStart = startOfMonth(currentDate);
    const monthEnd = endOfMonth(currentDate);
    const calendarStart = startOfWeek(monthStart);
    const calendarEnd = endOfWeek(monthEnd);
    const calendarDays = eachDayOfInterval({ start: calendarStart, end: calendarEnd });

    return (
      <div className="bg-white/5 rounded-2xl border border-white/10 overflow-hidden">
        <div className="grid grid-cols-7 border-b border-white/10">
          {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(day => (
            <div key={day} className="p-4 text-center border-r border-white/10 last:border-r-0">
              <div className="text-sm font-bold text-white/70 uppercase">{day}</div>
            </div>
          ))}
        </div>
        <div className="grid grid-cols-7">
          {calendarDays.map(day => {
            const dayAppointments = getAppointmentsForDate(day);
            const isCurrentMonth = !isBefore(day, monthStart) && !isAfter(day, monthEnd);
            const isToday = isSameDay(day, new Date());

            return (
              <div
                key={day.toISOString()}
                onClick={() => {
                  setCurrentDate(day);
                  setViewType('day');
                }}
                className={`min-h-24 p-2 border-r border-b border-white/10 last:border-r-0 cursor-pointer hover:bg-white/10 ${
                  !isCurrentMonth ? 'opacity-30' : ''
                } ${isToday ? 'bg-gradient-to-br from-blue-500/10 to-blue-600/10' : ''}`}
              >
                <div
                  className={`text-sm font-bold mb-1 ${
                    isToday
                      ? 'text-blue-400'
                      : isCurrentMonth
                      ? 'text-white'
                      : 'text-white/50'
                  }`}
                >
                  {format(day, 'd')}
                </div>
                <div className="space-y-1">
                  {dayAppointments.slice(0, 2).map(apt => renderEventCard(apt, true))}
                  {dayAppointments.length > 2 && (
                    <div className="text-xs text-white/50 text-center">
                      +{dayAppointments.length - 2}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  if (loading) return <div className="text-white">Loading...</div>;

  // Extract unique bays and services
  const uniqueBays = Array.from(new Set(appointments.map(a => a.bay_name).filter(Boolean)));
  const uniqueServices = Array.from(
    new Set(appointments.flatMap(a => a.services_list.split(', ')))
  );

  return (
    <div className="space-y-6 sm:space-y-8 min-h-screen">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl sm:text-3xl lg:text-4xl font-black text-white">
          APPOINTMENT SCHEDULER
        </h1>
      </div>

      {/* Calendar Controls */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        {/* View buttons */}
        <div className="flex items-center space-x-4">
          <div className="flex items-center bg-white/5 rounded-2xl p-1">
            {(['day', 'week', 'month'] as ViewType[]).map(view => (
              <button
                key={view}
                onClick={() => setViewType(view)}
                className={`px-4 py-2 text-sm font-bold rounded-xl ${
                  viewType === view ? 'bg-white/20 text-white border' : 'text-white/70'
                }`}
              >
                {view.toUpperCase()}
              </button>
            ))}
          </div>
        </div>

        {/* Date controls */}
        <div className="flex items-center space-x-4">
          <button onClick={() => navigateDate('prev')} className="p-2 bg-white/10 rounded-xl">
            <ChevronLeft className="h-5 w-5 text-white" />
          </button>
          <div className="text-lg font-black text-white min-w-64 text-center">
            {getDateRange()}
          </div>
          <button onClick={() => navigateDate('next')} className="p-2 bg-white/10 rounded-xl">
            <ChevronRight className="h-5 w-5 text-white" />
          </button>
        </div>

        {/* Filters */}
        <div className="flex space-x-6">
          {/* Custom Bay Dropdown */}
          <div className="relative">
            <button
              onClick={() => setShowBayDropdown(!showBayDropdown)}
              className="px-8 py-4 bg-white/10 backdrop-blur-2xl border border-white/30 rounded-2xl text-white font-bold focus:outline-none focus:ring-2 focus:ring-blue-400/60 focus:border-blue-400/60 hover:bg-white/20 hover:border-white/40 shadow-2xl transition-all duration-300 transform hover:scale-105 min-w-40 flex items-center justify-between text-base"
            >
              <span>{selectedBay || 'All Bays'}</span>
              <ChevronDown className={`h-5 w-5 ml-3 transition-transform duration-200 ${showBayDropdown ? 'rotate-180' : ''}`} />
            </button>
            {showBayDropdown && (
              <div className="absolute top-full left-0 right-0 mt-3 bg-white/10 backdrop-blur-2xl border border-white/20 rounded-2xl shadow-2xl z-50 overflow-hidden min-w-40">
                <button
                  onClick={() => {
                    setSelectedBay('');
                    setShowBayDropdown(false);
                  }}
                  className="w-full px-6 py-4 text-left text-white hover:bg-white/20 transition-colors duration-200 font-medium text-base"
                >
                  All Bays
                </button>
                {uniqueBays.map(bay => (
                  <button
                    key={bay}
                    onClick={() => {
                      setSelectedBay(bay || '');
                      setShowBayDropdown(false);
                    }}
                    className="w-full px-6 py-4 text-left text-white hover:bg-white/20 transition-colors duration-200 font-medium text-base"
                  >
                    {bay}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Custom Service Dropdown */}
          <div className="relative">
            <button
              onClick={() => setShowServiceDropdown(!showServiceDropdown)}
              className="px-8 py-4 bg-white/10 backdrop-blur-2xl border border-white/30 rounded-2xl text-white font-bold focus:outline-none focus:ring-2 focus:ring-blue-400/60 focus:border-blue-400/60 hover:bg-white/20 hover:border-white/40 shadow-2xl transition-all duration-300 transform hover:scale-105 min-w-44 flex items-center justify-between text-base"
            >
              <span>{selectedService || 'All Services'}</span>
              <ChevronDown className={`h-5 w-5 ml-3 transition-transform duration-200 ${showServiceDropdown ? 'rotate-180' : ''}`} />
            </button>
            {showServiceDropdown && (
              <div className="absolute top-full left-0 right-0 mt-3 bg-white/10 backdrop-blur-2xl border border-white/20 rounded-2xl shadow-2xl z-50 overflow-hidden min-w-44">
                <button
                  onClick={() => {
                    setSelectedService('');
                    setShowServiceDropdown(false);
                  }}
                  className="w-full px-6 py-4 text-left text-white hover:bg-white/20 transition-colors duration-200 font-medium text-base"
                >
                  All Services
                </button>
                {uniqueServices.map(service => (
                  <button
                    key={service}
                    onClick={() => {
                      setSelectedService(service);
                      setShowServiceDropdown(false);
                    }}
                    className="w-full px-6 py-4 text-left text-white hover:bg-white/20 transition-colors duration-200 font-medium text-base"
                  >
                    {service}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {viewType === 'day' && renderDayView()}
      {viewType === 'week' && renderWeekView()}
      {viewType === 'month' && renderMonthView()}

      {/* Detailed Modal */}
      {showDetailsModal && selectedAppointment && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50">
          <div className="bg-white/10 rounded-xl p-6 w-full max-w-lg backdrop-blur-md text-white">
            <h2 className="text-xl font-bold mb-4">Appointment Details</h2>

            <p>
              <strong>Customer:</strong> {selectedAppointment.customers.first_name}{' '}
              {selectedAppointment.customers.last_name}
            </p>
            <p><strong>Phone:</strong> {selectedAppointment.customers.phone}</p>
            <p><strong>Email:</strong> {selectedAppointment.customers.email}</p>

            {selectedAppointment.customers.customer_vehicles?.length > 0 && (
              <div className="mt-2">
                <strong>Vehicles:</strong>
                <ul className="list-disc list-inside">
                  {selectedAppointment.customers.customer_vehicles.map(v => (
                    <li key={v.id}>
                      {v.year} {v.make} {v.model}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="mt-4">
              <strong>Services:</strong>
              <ul className="list-disc list-inside">
                {selectedAppointment.appointment_services.map(s => (
                  <li key={s.service.id}>{s.service.name}</li>
                ))}
              </ul>
            </div>

            {selectedAppointment.notes && (
              <p className="mt-4">
                <strong>Notes:</strong> {selectedAppointment.notes}
              </p>
            )}

            <div className="mt-4">
              <strong>Status:</strong>
              <select
                className="w-full px-4 py-3 rounded-2xl bg-black/30 backdrop-blur-2xl border border-white/20 text-white mt-2 font-bold focus:outline-none focus:ring-2 focus:ring-blue-400/60 focus:border-blue-400/60 hover:bg-black/40 shadow-2xl transition-all duration-300"
                value={selectedAppointment.status}
                onChange={e => updateStatus(e.target.value)}
              >
                <option value="scheduled" className="bg-gray-800 text-white py-2">Scheduled</option>
                <option value="completed" className="bg-gray-800 text-white py-2">Completed</option>
                <option value="cancelled" className="bg-gray-800 text-white py-2">Cancelled</option>
                <option value="no_show" className="bg-gray-800 text-white py-2">Missed</option>
              </select>
            </div>

            <button
              onClick={() => {
                setShowDetailsModal(false);
                setSelectedAppointment(null);
              }}
              className="mt-6 px-4 py-2 bg-red-500 rounded-lg w-full"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
}