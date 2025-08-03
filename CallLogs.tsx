// src/pages/CallLogs.tsx
import React, { useEffect, useState } from 'react';
import { Phone, Search, Filter, X, Clock, User, MessageSquare, TrendingUp, PhoneCall, PhoneIncoming, PhoneMissed } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { format } from 'date-fns';
import { useNotificationContext } from '../context/NotificationContext';

interface Customer {
  id: string;
  first_name: string;
  last_name: string;
  email?: string;
  phone?: string;
}

interface CallLog {
  id: string;
  customer_id?: string;
  call_type: 'inbound' | 'outbound' | 'missed';
  duration: number;
  transcript?: string;
  summary?: string;
  sentiment?: string;
  retell_call_id?: string;
  call_date: string;
  created_at: string;
}

// Helper function to get sentiment colors
function getSentimentColor(sentiment?: string) {
  switch (sentiment?.toLowerCase()) {
    case 'positive':
      return 'text-green-600 bg-green-50';
    case 'negative':
      return 'text-red-600 bg-red-50';
    case 'neutral':
      return 'text-gray-600 bg-gray-50';
    default:
      return 'text-gray-600 bg-gray-50';
  }
}

export default function CallLogs() {
  const [callLogs, setCallLogs] = useState<(CallLog & { customer?: Customer })[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [callTypeFilter, setCallTypeFilter] = useState('');
  const [dateFilter, setDateFilter] = useState('');
  const [showFilters, setShowFilters] = useState(false);

  const { showError } = useNotificationContext();

  useEffect(() => {
    fetchCallLogs();
  }, []);

  const fetchCallLogs = async () => {
    try {
      const { data, error } = await supabase
        .schema('auto_service_demo')
        .from('call_logs')
        .select(`
          *,
          customer:customers(*)
        `)
        .order('call_date', { ascending: false });

      if (error) throw error;
      setCallLogs(data || []);
    } catch (error: any) {
      showError('Error fetching call logs', error.message);
    } finally {
      setLoading(false);
    }
  };

  const filteredCallLogs = callLogs.filter(callLog => {
    const matchesSearch = callLog.customer?.first_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      callLog.customer?.last_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      callLog.customer?.phone?.includes(searchTerm) ||
      callLog.summary?.toLowerCase().includes(searchTerm.toLowerCase());

    const matchesCallType = !callTypeFilter || callLog.call_type === callTypeFilter;
    const matchesDate = !dateFilter || callLog.call_date.startsWith(dateFilter);

    return matchesSearch && matchesCallType && matchesDate;
  });

  const getCallTypeIcon = (type: string) => {
    switch (type) {
      case 'inbound': return PhoneIncoming;
      case 'outbound': return PhoneCall;
      case 'missed': return PhoneMissed;
      default: return Phone;
    }
  };

  const getCallTypeColor = (type: string) => {
    switch (type) {
      case 'inbound': return 'bg-blue-100 text-blue-800 border-blue-200';
      case 'outbound': return 'bg-green-100 text-green-800 border-green-200';
      case 'missed': return 'bg-red-100 text-red-800 border-red-200';
      default: return 'bg-gray-100 text-gray-800 border-gray-200';
    }
  };

  const formatDuration = (seconds: number) => {
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = seconds % 60;
    return `${minutes}:${remainingSeconds.toString().padStart(2, '0')}`;
  };

  if (loading) {
    return (
      <div className="space-y-6 min-h-screen">
        <div className="animate-pulse">
          <div className="h-8 bg-white/10 rounded w-1/4 mb-4"></div>
          <div className="h-10 bg-white/10 rounded mb-4"></div>
          <div className="space-y-3">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="h-16 bg-white/10 rounded"></div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 sm:space-y-8 min-h-screen">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl sm:text-3xl lg:text-4xl font-black text-white tracking-tight">
            CALL LOGS
          </h1>
          <p className="text-sm sm:text-base lg:text-lg text-white/70 mt-2 font-medium tracking-wide">
            TRACK AND ANALYZE ALL CUSTOMER COMMUNICATIONS
          </p>
        </div>

        <button
          onClick={() => setShowFilters(!showFilters)}
          className="inline-flex items-center px-4 py-2 border border-transparent rounded-xl shadow-2xl text-sm font-bold text-white bg-gradient-to-r from-purple-500/30 to-pink-500/30 backdrop-blur-sm hover:from-purple-500/40 hover:to-pink-500/40 focus:outline-none transition-all duration-300 tracking-wide"
        >
          <Filter className="w-4 h-4 mr-2" />
          FILTERS
        </button>
      </div>

      {/* Search and Filters */}
      <div className="bg-white/5 backdrop-blur-sm rounded-2xl border border-white/10 shadow-2xl p-4 sm:p-6">
        <div className="relative mb-4">
          <Search className="absolute left-4 top-1/2 transform -translate-y-1/2 text-white/40 w-5 h-5" />
          <input
            type="text"
            placeholder="Search by customer name, phone, or summary..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-12 pr-4 py-3 bg-white/10 border border-white/20 rounded-xl text-white placeholder-white/50 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all duration-300"
          />
        </div>

        {showFilters && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 pt-4 border-t border-white/10">
            <div>
              <label className="block text-sm font-bold text-white/80 mb-2 tracking-wide">CALL TYPE</label>
              <select
                value={callTypeFilter}
                onChange={(e) => setCallTypeFilter(e.target.value)}
                className="w-full px-3 py-2 bg-white/10 border border-white/20 rounded-xl text-white focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all duration-300"
              >
                <option value="">ALL TYPES</option>
                <option value="inbound">INBOUND</option>
                <option value="outbound">OUTBOUND</option>
                <option value="missed">MISSED</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-bold text-white/80 mb-2 tracking-wide">DATE</label>
              <input
                type="date"
                value={dateFilter}
                onChange={(e) => setDateFilter(e.target.value)}
                className="w-full px-3 py-2 bg-white/10 border border-white/20 rounded-xl text-white focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all duration-300"
              />
            </div>

            <div className="flex items-end">
              <button
                onClick={() => {
                  setSearchTerm('');
                  setCallTypeFilter('');
                  setDateFilter('');
                }}
                className="w-full inline-flex items-center justify-center px-4 py-2 border border-transparent rounded-xl shadow-2xl text-sm font-bold text-white bg-gradient-to-r from-red-500/30 to-pink-500/30 backdrop-blur-sm hover:from-red-500/40 hover:to-pink-500/40 focus:outline-none transition-all duration-300 tracking-wide"
              >
                <X className="w-4 h-4 mr-2" />
                CLEAR
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Call Logs */}
      <div className="bg-white/5 backdrop-blur-sm rounded-2xl border border-white/10 shadow-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-white/10">
            <thead className="bg-white/5">
              <tr>
                <th className="px-4 sm:px-6 py-4 text-left text-xs sm:text-sm font-black text-white uppercase tracking-wider">
                  CUSTOMER & TYPE
                </th>
                <th className="px-4 sm:px-6 py-4 text-left text-xs sm:text-sm font-black text-white uppercase tracking-wider">
                  DATE & TIME
                </th>
                <th className="px-4 sm:px-6 py-4 text-left text-xs sm:text-sm font-black text-white uppercase tracking-wider">
                  DURATION
                </th>
                <th className="px-4 sm:px-6 py-4 text-left text-xs sm:text-sm font-black text-white uppercase tracking-wider">
                  SENTIMENT
                </th>
                <th className="px-4 sm:px-6 py-4 text-left text-xs sm:text-sm font-black text-white uppercase tracking-wider">
                  SUMMARY
                </th>
              </tr>
            </thead>
            <tbody className="bg-white/5 divide-y divide-white/10">
              {filteredCallLogs.map((callLog) => {
                const CallIcon = getCallTypeIcon(callLog.call_type);
                return (
                  <tr key={callLog.id} className="hover:bg-white/10 transition-colors duration-200">
                    <td className="px-4 sm:px-6 py-4 whitespace-nowrap">
                      <div className="flex items-center">
                        <div className={`flex-shrink-0 h-8 w-8 sm:h-10 sm:w-10 rounded-full ${getCallTypeColor(callLog.call_type)} flex items-center justify-center border-2`}>
                          <CallIcon className="h-3 w-3 sm:h-4 sm:w-4" />
                        </div>
                        <div className="ml-3 sm:ml-4">
                          <div className="text-sm sm:text-base font-bold text-white">
                            {callLog.customer 
                              ? `${callLog.customer.first_name} ${callLog.customer.last_name}`
                              : 'Unknown Customer'
                            }
                          </div>
                          <div className={`text-xs sm:text-sm font-bold capitalize px-2 py-1 rounded-full border ${getCallTypeColor(callLog.call_type)} mt-1`}>
                            {callLog.call_type}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 sm:px-6 py-4 whitespace-nowrap">
                      <div className="flex items-center">
                        <Clock className="h-3 w-3 sm:h-4 sm:w-4 mr-1 sm:mr-2 text-white/60" />
                        <div>
                          <div className="text-sm sm:text-base font-bold text-white">
                            {format(new Date(callLog.call_date), 'MMM dd, yyyy')}
                          </div>
                          <div className="text-xs sm:text-sm text-white/70 font-medium">
                            {format(new Date(callLog.call_date), 'h:mm a')}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 sm:px-6 py-4 whitespace-nowrap">
                      <div className="flex items-center">
                        <TrendingUp className="h-3 w-3 sm:h-4 sm:w-4 mr-1 sm:mr-2 text-white/60" />
                        <span className="text-sm sm:text-base font-bold text-white">
                          {formatDuration(callLog.duration)}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 sm:px-6 py-4 whitespace-nowrap">
                      <div className="flex items-center">
                        <MessageSquare className={`h-3 w-3 sm:h-4 sm:w-4 mr-1 sm:mr-2 ${getSentimentColor(callLog.sentiment)}`} />
                        <span className={`text-xs sm:text-sm font-bold capitalize ${getSentimentColor(callLog.sentiment)}`}>
                          {callLog.sentiment || 'Unknown'}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 sm:px-6 py-4">
                      <div className="text-sm sm:text-base text-white/80 max-w-xs lg:max-w-md">
                        {callLog.summary || 'No summary available'}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {filteredCallLogs.length === 0 && (
          <div className="text-center py-12 sm:py-16 bg-white/5 backdrop-blur-sm">
            <Phone className="mx-auto h-16 w-16 text-white/40 mb-4" />
            <h3 className="text-lg sm:text-xl font-bold text-white mb-2">NO CALL LOGS FOUND</h3>
            <p className="text-sm sm:text-base text-white/70 mb-4">
              {searchTerm || dateFilter || callTypeFilter
                ? 'Try adjusting your search criteria or filters.'
                : 'Call logs will appear here when customers contact your business.'}
            </p>
            {(searchTerm || dateFilter || callTypeFilter) && (
              <button
                onClick={() => {
                  setSearchTerm('');
                  setDateFilter('');
                  setCallTypeFilter('');
                  setShowFilters(false);
                }}
                className="inline-flex items-center px-4 py-2 border border-transparent rounded-xl shadow-2xl text-sm font-bold text-white bg-gradient-to-r from-cyan-500/30 to-cyan-600/30 backdrop-blur-sm hover:from-cyan-500/40 hover:to-cyan-600/40 focus:outline-none transition-all duration-300 tracking-wide"
              >
                CLEAR ALL FILTERS
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}