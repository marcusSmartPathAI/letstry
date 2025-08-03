import React, { useEffect, useState } from 'react';
import { FileText, Plus, Search, Edit, Trash2, DollarSign, Calendar, User, Wrench } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useNotificationContext } from '../context/NotificationContext';
import { format } from 'date-fns';

interface Customer {
  id: string;
  first_name: string;
  last_name: string;
}

interface Service {
  id: string;
  name: string;
  base_price: number;
}

interface ServiceRecord {
  id: string;
  customer_id: string;
  service_id: string;
  description?: string;
  service_date: string;
  labor_cost: number;
  parts_cost: number;
  total_cost: number;
  status: 'in_progress' | 'completed' | 'cancelled';
  notes?: string;
  created_at: string;
  customers?: Customer;
  services?: Service;
}

export default function ServiceRecords() {
  const [serviceRecords, setServiceRecords] = useState<ServiceRecord[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [services, setServices] = useState<Service[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [editingRecord, setEditingRecord] = useState<ServiceRecord | null>(null);
  const [formData, setFormData] = useState({
    customer_id: '',
    service_id: '',
    description: '',
    service_date: '',
    labor_cost: 0,
    parts_cost: 0,
    status: 'in_progress' as const,
    notes: '',
  });

  const { showSuccess, showError } = useNotificationContext();

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      // Fetch service records with relationships
      const { data: recordsData, error: recordsError } = await supabase
        .schema('auto_service_demo')
        .from('service_records')
        .select(`
          *,
          customers(*),
          services(*)
        `)
        .order('service_date', { ascending: false });

      if (recordsError) throw recordsError;

      // Fetch customers for dropdown
      const { data: customersData, error: customersError } = await supabase
        .schema('auto_service_demo')
        .from('customers')
        .select('id, first_name, last_name')
        .order('first_name');

      if (customersError) throw customersError;

      // Fetch services for dropdown
      const { data: servicesData, error: servicesError } = await supabase
        .schema('auto_service_demo')
        .from('services')
        .select('id, name, base_price')
        .eq('is_active', true)
        .order('name');

      if (servicesError) throw servicesError;

      setServiceRecords(recordsData || []);
      setCustomers(customersData || []);
      setServices(servicesData || []);
    } catch (error: any) {
      showError('Error fetching data', error.message);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    try {
      const recordData = {
        ...formData,
        total_cost: formData.labor_cost + formData.parts_cost,
      };

      if (editingRecord) {
        const { error } = await supabase
          .schema('auto_service_demo')
          .from('service_records')
          .update(recordData)
          .eq('id', editingRecord.id);

        if (error) throw error;
        showSuccess('Service record updated successfully');
      } else {
        const { error } = await supabase
          .schema('auto_service_demo')
          .from('service_records')
          .insert([recordData]);

        if (error) throw error;
        showSuccess('Service record created successfully');
      }

      setShowModal(false);
      resetForm();
      fetchData();
    } catch (error: any) {
      showError('Error saving service record', error.message);
    }
  };

  const handleEdit = (record: ServiceRecord) => {
    setEditingRecord(record);
    setFormData({
      customer_id: record.customer_id,
      service_id: record.service_id,
      description: record.description || '',
      service_date: record.service_date.split('T')[0],
      labor_cost: record.labor_cost,
      parts_cost: record.parts_cost,
      status: record.status,
      notes: record.notes || '',
    });
    setShowModal(true);
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Are you sure you want to delete this service record?')) return;

    try {
      const { error } = await supabase
        .schema('auto_service_demo')
        .from('service_records')
        .delete()
        .eq('id', id);

      if (error) throw error;
      showSuccess('Service record deleted successfully');
      fetchData();
    } catch (error: any) {
      showError('Error deleting service record', error.message);
    }
  };

  const resetForm = () => {
    setFormData({
      customer_id: '',
      service_id: '',
      description: '',
      service_date: '',
      labor_cost: 0,
      parts_cost: 0,
      status: 'in_progress',
      notes: '',
    });
    setEditingRecord(null);
  };

  const filteredRecords = serviceRecords.filter(record => {
    const matchesSearch = record.customers?.first_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      record.customers?.last_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      record.services?.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      record.description?.toLowerCase().includes(searchTerm.toLowerCase());

    const matchesStatus = !statusFilter || record.status === statusFilter;

    return matchesSearch && matchesStatus;
  });

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'completed': return 'bg-green-500/20 text-green-400 border-green-500/30';
      case 'in_progress': return 'bg-blue-500/20 text-blue-400 border-blue-500/30';
      case 'cancelled': return 'bg-red-500/20 text-red-400 border-red-500/30';
      default: return 'bg-gray-500/20 text-gray-400 border-gray-500/30';
    }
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
            SERVICE RECORDS
          </h1>
          <p className="text-sm sm:text-base lg:text-lg text-white/70 mt-2 font-medium tracking-wide">
            COMPREHENSIVE SERVICE HISTORY AND DOCUMENTATION
          </p>
        </div>
        <button
          onClick={() => setShowModal(true)}
          className="inline-flex items-center px-4 sm:px-6 py-2 sm:py-3 border border-transparent rounded-2xl shadow-2xl text-xs sm:text-sm font-bold text-white bg-gradient-to-r from-purple-500/20 to-purple-600/20 backdrop-blur-2xl border-purple-500/30 hover:from-purple-500/30 hover:to-purple-600/30 focus:outline-none transition-all duration-300 transform hover:scale-105 tracking-wide"
        >
          <Plus className="h-3 w-3 sm:h-4 sm:w-4 mr-1 sm:mr-2" />
          ADD RECORD
        </button>
      </div>

      <div className="bg-white/5 backdrop-blur-2xl shadow-2xl rounded-2xl sm:rounded-3xl border border-white/10 overflow-hidden">
        <div className="p-4 sm:p-6 border-b border-white/10 bg-gradient-to-r from-white/10 to-white/5">
          <div className="flex flex-col sm:flex-row gap-4">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-white/50 h-5 w-5" />
              <input
                type="text"
                placeholder="Search service records..."
                className="pl-10 pr-4 py-2 sm:py-3 w-full bg-white/10 backdrop-blur-sm border border-white/20 rounded-xl sm:rounded-2xl focus:ring-2 focus:ring-purple-500/40 focus:border-purple-500/40 shadow-lg transition-all duration-300 text-white placeholder-white/50 font-medium text-sm sm:text-base"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
            <div className="relative">
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="pl-3 pr-8 py-2 sm:py-3 bg-white/10 backdrop-blur-sm border border-white/20 rounded-xl focus:ring-2 focus:ring-purple-500/40 focus:border-purple-500/40 shadow-lg transition-all duration-300 text-white font-medium text-sm sm:text-base"
              >
                <option value="" className="bg-gray-800 text-white">All Statuses</option>
                <option value="in_progress" className="bg-gray-800 text-white">In Progress</option>
                <option value="completed" className="bg-gray-800 text-white">Completed</option>
                <option value="cancelled" className="bg-gray-800 text-white">Cancelled</option>
              </select>
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-white/10">
            <thead className="bg-gradient-to-r from-white/5 to-white/5 backdrop-blur-sm">
              <tr>
                <th className="px-4 sm:px-6 py-3 sm:py-4 text-left text-xs font-bold text-white/70 uppercase tracking-widest">
                  CUSTOMER & SERVICE
                </th>
                <th className="px-4 sm:px-6 py-3 sm:py-4 text-left text-xs font-bold text-white/70 uppercase tracking-widest hidden sm:table-cell">
                  DATE
                </th>
                <th className="px-4 sm:px-6 py-3 sm:py-4 text-left text-xs font-bold text-white/70 uppercase tracking-widest">
                  COST
                </th>
                <th className="px-4 sm:px-6 py-3 sm:py-4 text-left text-xs font-bold text-white/70 uppercase tracking-widest hidden lg:table-cell">
                  STATUS
                </th>
                <th className="px-4 sm:px-6 py-3 sm:py-4 text-left text-xs font-bold text-white/70 uppercase tracking-widest">
                  ACTIONS
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10">
              {filteredRecords.map((record) => (
                <tr key={record.id} className="hover:bg-white/5 hover:backdrop-blur-sm transition-all duration-300">
                  <td className="px-4 sm:px-6 py-3 sm:py-4 whitespace-nowrap">
                    <div className="flex items-center">
                      <div className="flex-shrink-0 h-8 w-8 sm:h-10 sm:w-10">
                        <div className="h-8 w-8 sm:h-10 sm:w-10 rounded-full bg-gradient-to-r from-purple-500/20 to-purple-600/20 border border-purple-500/30 flex items-center justify-center">
                          <FileText className="h-3 w-3 sm:h-5 sm:w-5 text-purple-400" />
                        </div>
                      </div>
                      <div className="ml-3 sm:ml-4">
                        <div className="text-xs sm:text-sm font-bold text-white">
                          {record.customers ? `${record.customers.first_name} ${record.customers.last_name}` : 'Unknown Customer'}
                        </div>
                        <div className="text-xs text-white/60">
                          {record.services?.name || 'Unknown Service'}
                        </div>
                        <div className="text-xs text-white/60 sm:hidden">
                          ${record.total_cost.toFixed(2)} • {format(new Date(record.service_date), 'MMM d')}
                        </div>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 sm:px-6 py-3 sm:py-4 whitespace-nowrap hidden sm:table-cell">
                    <div className="flex items-center text-xs sm:text-sm text-white">
                      <Calendar className="h-4 w-4 mr-2 text-blue-400" />
                      {format(new Date(record.service_date), 'MMM d, yyyy')}
                    </div>
                  </td>
                  <td className="px-4 sm:px-6 py-3 sm:py-4 whitespace-nowrap">
                    <div className="flex items-center text-xs sm:text-sm font-bold text-white">
                      <DollarSign className="h-4 w-4 mr-1 text-emerald-400" />
                      {record.total_cost.toFixed(2)}
                    </div>
                    <div className="text-xs text-white/60">
                      Labor: ${record.labor_cost.toFixed(2)} • Parts: ${record.parts_cost.toFixed(2)}
                    </div>
                  </td>
                  <td className="px-4 sm:px-6 py-3 sm:py-4 whitespace-nowrap hidden lg:table-cell">
                    <span className={`inline-flex px-2 py-1 text-xs font-bold rounded-full border ${getStatusColor(record.status)}`}>
                      {record.status.replace('_', ' ').toUpperCase()}
                    </span>
                  </td>
                  <td className="px-4 sm:px-6 py-3 sm:py-4 whitespace-nowrap text-sm font-medium">
                    <button
                      onClick={() => handleEdit(record)}
                      className="text-white/70 hover:text-white mr-2 sm:mr-4 p-1 sm:p-2 rounded-lg hover:bg-white/10 transition-all duration-300"
                    >
                      <Edit className="h-3 w-3 sm:h-4 sm:w-4" />
                    </button>
                    <button
                      onClick={() => handleDelete(record.id)}
                      className="text-red-400 hover:text-red-300 p-1 sm:p-2 rounded-lg hover:bg-white/10 transition-all duration-300"
                    >
                      <Trash2 className="h-3 w-3 sm:h-4 sm:w-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {filteredRecords.length === 0 && (
          <div className="text-center py-12 sm:py-16 bg-white/5 backdrop-blur-sm">
            <FileText className="mx-auto h-16 w-16 text-white/40 mb-4" />
            <h3 className="text-lg sm:text-xl font-bold text-white mb-2">NO SERVICE RECORDS FOUND</h3>
            <p className="text-sm sm:text-base text-white/70">Start documenting services to build comprehensive records.</p>
          </div>
        )}
      </div>

      {/* Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black/80 overflow-y-auto h-full w-full z-50 backdrop-blur-2xl p-4">
          <div className="relative top-10 sm:top-20 mx-auto p-6 sm:p-8 border border-white/20 w-full max-w-2xl shadow-2xl rounded-2xl sm:rounded-3xl bg-black/20 backdrop-blur-2xl">
            <div className="mt-3">
              <h3 className="text-xl sm:text-2xl font-black text-white mb-6 sm:mb-8 text-center tracking-wide">
                {editingRecord ? 'EDIT SERVICE RECORD' : 'ADD NEW SERVICE RECORD'}
              </h3>
              <form onSubmit={handleSubmit} className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-bold text-white/80 mb-2 tracking-wide">CUSTOMER</label>
                    <select
                      value={formData.customer_id}
                      onChange={(e) => setFormData({ ...formData, customer_id: e.target.value })}
                      className="block w-full bg-black/20 backdrop-blur-sm border border-white/20 rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-purple-500/40 focus:border-purple-500/40 shadow-lg transition-all duration-300 text-white font-medium"
                      required
                    >
                      <option value="" className="bg-gray-800 text-white">Select customer</option>
                      {customers.map((customer) => (
                        <option key={customer.id} value={customer.id} className="bg-gray-800 text-white">
                          {customer.first_name} {customer.last_name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-sm font-bold text-white/80 mb-2 tracking-wide">SERVICE</label>
                    <select
                      value={formData.service_id}
                      onChange={(e) => setFormData({ ...formData, service_id: e.target.value })}
                      className="block w-full bg-black/20 backdrop-blur-sm border border-white/20 rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-purple-500/40 focus:border-purple-500/40 shadow-lg transition-all duration-300 text-white font-medium"
                      required
                    >
                      <option value="" className="bg-gray-800 text-white">Select service</option>
                      {services.map((service) => (
                        <option key={service.id} value={service.id} className="bg-gray-800 text-white">
                          {service.name} - ${service.base_price.toFixed(2)}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-bold text-white/80 mb-2 tracking-wide">DESCRIPTION</label>
                  <textarea
                    value={formData.description}
                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                    rows={3}
                    className="block w-full bg-black/20 backdrop-blur-sm border border-white/20 rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-purple-500/40 focus:border-purple-500/40 shadow-lg transition-all duration-300 text-white placeholder-white/50 font-medium"
                    placeholder="Detailed description of work performed..."
                  />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-sm font-bold text-white/80 mb-2 tracking-wide">SERVICE DATE</label>
                    <input
                      type="date"
                      value={formData.service_date}
                      onChange={(e) => setFormData({ ...formData, service_date: e.target.value })}
                      className="block w-full bg-black/20 backdrop-blur-sm border border-white/20 rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-purple-500/40 focus:border-purple-500/40 shadow-lg transition-all duration-300 text-white font-medium"
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-bold text-white/80 mb-2 tracking-wide">LABOR COST ($)</label>
                    <input
                      type="number"
                      step="0.01"
                      value={formData.labor_cost}
                      onChange={(e) => setFormData({ ...formData, labor_cost: parseFloat(e.target.value) || 0 })}
                      className="block w-full bg-black/20 backdrop-blur-sm border border-white/20 rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-purple-500/40 focus:border-purple-500/40 shadow-lg transition-all duration-300 text-white placeholder-white/50 font-medium"
                      min="0"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-bold text-white/80 mb-2 tracking-wide">PARTS COST ($)</label>
                    <input
                      type="number"
                      step="0.01"
                      value={formData.parts_cost}
                      onChange={(e) => setFormData({ ...formData, parts_cost: parseFloat(e.target.value) || 0 })}
                      className="block w-full bg-black/20 backdrop-blur-sm border border-white/20 rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-purple-500/40 focus:border-purple-500/40 shadow-lg transition-all duration-300 text-white placeholder-white/50 font-medium"
                      min="0"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-bold text-white/80 mb-2 tracking-wide">STATUS</label>
                  <select
                    value={formData.status}
                    onChange={(e) => setFormData({ ...formData, status: e.target.value as any })}
                    className="block w-full bg-black/20 backdrop-blur-sm border border-white/20 rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-purple-500/40 focus:border-purple-500/40 shadow-lg transition-all duration-300 text-white font-medium"
                    required
                  >
                    <option value="in_progress" className="bg-gray-800 text-white">In Progress</option>
                    <option value="completed" className="bg-gray-800 text-white">Completed</option>
                    <option value="cancelled" className="bg-gray-800 text-white">Cancelled</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-bold text-white/80 mb-2 tracking-wide">NOTES</label>
                  <textarea
                    value={formData.notes}
                    onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                    rows={3}
                    className="block w-full bg-black/20 backdrop-blur-sm border border-white/20 rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-purple-500/40 focus:border-purple-500/40 shadow-lg transition-all duration-300 text-white placeholder-white/50 font-medium"
                    placeholder="Additional notes or observations..."
                  />
                </div>

                <div className="bg-white/5 backdrop-blur-sm rounded-xl p-4 border border-white/10">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-bold text-white/80">TOTAL COST:</span>
                    <span className="text-lg font-black text-emerald-400">
                      ${(formData.labor_cost + formData.parts_cost).toFixed(2)}
                    </span>
                  </div>
                </div>

                <div className="flex justify-end space-x-3 pt-4">
                  <button
                    type="button"
                    onClick={() => {
                      setShowModal(false);
                      resetForm();
                    }}
                    className="px-4 sm:px-6 py-2 sm:py-3 border border-white/20 rounded-xl text-sm font-bold text-white/80 hover:bg-black/20 focus:outline-none transition-all duration-300 backdrop-blur-sm tracking-wide"
                  >
                    CANCEL
                  </button>
                  <button
                    type="submit"
                    className="px-4 sm:px-6 py-2 sm:py-3 border border-transparent rounded-xl shadow-2xl text-sm font-bold text-white bg-gradient-to-r from-purple-500/30 to-purple-600/30 backdrop-blur-sm hover:from-purple-500/40 hover:to-purple-600/40 focus:outline-none transition-all duration-300 tracking-wide"
                  >
                    {editingRecord ? 'UPDATE' : 'CREATE'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}