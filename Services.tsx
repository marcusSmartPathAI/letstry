import React, { useEffect, useState } from 'react';
import { Wrench, Plus, Search, Edit, Trash2, DollarSign, Clock } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useNotificationContext } from '../context/NotificationContext';

interface Service {
  id: string;
  name: string;
  base_price: number;
  estimated_duration: number;
  required_bay_type?: string;
  created_at: string;
  updated_at: string;
}

export default function Services() {
  const [services, setServices] = useState<Service[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [editingService, setEditingService] = useState<Service | null>(null);
  const [formData, setFormData] = useState({
    name: '',
    base_price: 0,
    estimated_duration: 60,
    required_bay_type: '',
  });

  const { showSuccess, showError } = useNotificationContext();

  useEffect(() => {
    fetchServices();
  }, []);

  const fetchServices = async () => {
    try {
      const { data, error } = await supabase
        .schema('auto_service_demo')
        .from('services')
        .select('id, name, base_price, estimated_duration, required_bay_type')
        .order('name');

      if (error) throw error;
      setServices(data || []);
    } catch (error: any) {
      showError('Error fetching services', error.message);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    try {
      if (editingService) {
        const { error } = await supabase
          .schema('auto_service_demo')
          .from('services')
          .update(formData)
          .eq('id', editingService.id);

        if (error) throw error;
        showSuccess('Service updated successfully');
      } else {
        const { error } = await supabase
          .schema('auto_service_demo')
          .from('services')
          .insert([formData]);

        if (error) throw error;
        showSuccess('Service created successfully');
      }

      setShowModal(false);
      resetForm();
      fetchServices();
    } catch (error: any) {
      showError('Error saving service', error.message);
    }
  };

  const handleEdit = (service: Service) => {
    setEditingService(service);
    setFormData({
      name: service.name,
      base_price: service.base_price,
      estimated_duration: service.estimated_duration,
      required_bay_type: service.required_bay_type || '',
    });
    setShowModal(true);
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Are you sure you want to delete this service?')) return;

    try {
      const { error } = await supabase
        .schema('auto_service_demo')
        .from('services')
        .delete()
        .eq('id', id);

      if (error) throw error;
      showSuccess('Service deleted successfully');
      fetchServices();
    } catch (error: any) {
      showError('Error deleting service', error.message);
    }
  };

  const resetForm = () => {
    setFormData({
      name: '',
      base_price: 0,
      estimated_duration: 60,
      required_bay_type: '',
    });
    setEditingService(null);
  };

  const filteredServices = services.filter(service =>
    service.name.toLowerCase().includes(searchTerm.toLowerCase())
  );

  if (loading) {
    return (
      <div className="space-y-6 min-h-screen bg-gradient-to-br from-gray-50 via-white to-gray-100">
        <div className="animate-pulse">
          <div className="h-8 bg-gray-200 rounded w-1/4 mb-4"></div>
          <div className="h-10 bg-gray-200 rounded mb-4"></div>
          <div className="space-y-3">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="h-16 bg-gray-200 rounded"></div>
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
            SERVICES
          </h1>
          <p className="text-sm sm:text-base lg:text-lg text-white/70 mt-2 font-medium tracking-wide">MANAGE SERVICE OFFERINGS AND PRICING</p>
        </div>
        <button
          onClick={() => setShowModal(true)}
          className="inline-flex items-center px-4 sm:px-6 py-2 sm:py-3 border border-transparent rounded-2xl shadow-2xl text-xs sm:text-sm font-bold text-white bg-white/10 backdrop-blur-2xl border border-white/20 hover:bg-white/20 focus:outline-none transition-all duration-300 transform hover:scale-105 tracking-wide"
        >
          <Plus className="h-3 w-3 sm:h-4 sm:w-4 mr-1 sm:mr-2" />
          ADD SERVICE
        </button>
      </div>

      <div className="bg-white/5 backdrop-blur-2xl shadow-2xl rounded-2xl sm:rounded-3xl border border-white/10 overflow-hidden">
        <div className="p-4 sm:p-6 border-b border-white/10 bg-white/5 backdrop-blur-sm">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-white/50 h-5 w-5" />
            <input
              type="text"
              placeholder="Search services..."
              className="pl-10 pr-4 py-2 sm:py-3 w-full bg-white/10 backdrop-blur-sm border border-white/20 rounded-xl sm:rounded-2xl focus:ring-2 focus:ring-white/40 focus:border-white/40 shadow-lg transition-all duration-300 text-white placeholder-white/50 font-medium text-sm sm:text-base"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-white/10">
            <thead className="bg-white/5 backdrop-blur-sm">
              <tr>
                <th className="px-4 sm:px-6 py-3 sm:py-4 text-left text-xs font-bold text-white/70 uppercase tracking-widest">
                  Service
                </th>
                <th className="px-4 sm:px-6 py-3 sm:py-4 text-left text-xs font-bold text-white/70 uppercase tracking-widest">
                  Base Price
                </th>
                <th className="px-4 sm:px-6 py-3 sm:py-4 text-left text-xs font-bold text-white/70 uppercase tracking-widest hidden lg:table-cell">
                  Duration
                </th>
                <th className="px-4 sm:px-6 py-3 sm:py-4 text-left text-xs font-bold text-white/70 uppercase tracking-widest">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10">
              {filteredServices.map((service) => (
                <tr key={service.id} className="hover:bg-white/5 hover:backdrop-blur-sm transition-all duration-300">
                  <td className="px-4 sm:px-6 py-3 sm:py-4 whitespace-nowrap">
                    <div className="flex items-center">
                      <div className="flex-shrink-0 h-8 w-8 sm:h-10 sm:w-10">
                        <div className="h-8 w-8 sm:h-10 sm:w-10 rounded-full bg-white/10 backdrop-blur-sm border border-white/20 flex items-center justify-center">
                          <Wrench className="h-3 w-3 sm:h-5 sm:w-5 text-white" />
                        </div>
                      </div>
                      <div className="ml-3 sm:ml-4">
                        <div className="text-xs sm:text-sm font-bold text-white">{service.name}</div>
                        <div className="text-xs text-white/60 sm:hidden">
                          ${service.base_price.toFixed(2)} • {service.estimated_duration}min
                        </div>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 sm:px-6 py-3 sm:py-4 whitespace-nowrap text-xs sm:text-sm text-white">
                    <div className="flex items-center">
                      <DollarSign className="h-3 w-3 sm:h-4 sm:w-4 mr-1 text-white/60" />
                      ${service.base_price.toFixed(2)}
                    </div>
                  </td>
                  <td className="px-4 sm:px-6 py-3 sm:py-4 whitespace-nowrap text-xs sm:text-sm text-white hidden lg:table-cell">
                    <div className="flex items-center">
                      <Clock className="h-3 w-3 sm:h-4 sm:w-4 mr-1 text-white/60" />
                      {service.estimated_duration} min
                    </div>
                  </td>
                  <td className="px-4 sm:px-6 py-3 sm:py-4 whitespace-nowrap text-sm font-medium">
                    <button
                      onClick={() => handleEdit(service)}
                      className="text-white/70 hover:text-white mr-2 sm:mr-4 p-1 sm:p-2 rounded-lg hover:bg-white/10 transition-all duration-300"
                    >
                      <Edit className="h-3 w-3 sm:h-4 sm:w-4" />
                    </button>
                    <button
                      onClick={() => handleDelete(service.id)}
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

        {filteredServices.length === 0 && (
          <div className="text-center py-12 sm:py-16 bg-white/5 backdrop-blur-sm">
            <Wrench className="mx-auto h-16 w-16 text-white/40 mb-4" />
            <h3 className="text-lg sm:text-xl font-bold text-white mb-2">NO SERVICES FOUND</h3>
            <p className="text-sm sm:text-base text-white/70">Get started by creating a new service offering.</p>
          </div>
        )}
      </div>

      {/* Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black/60 overflow-y-auto h-full w-full z-50 backdrop-blur-2xl p-4">
          <div className="relative top-10 sm:top-20 mx-auto p-6 sm:p-8 border border-white/20 w-full max-w-md shadow-2xl rounded-2xl sm:rounded-3xl bg-white/10 backdrop-blur-2xl">
            <div className="mt-3">
              <h3 className="text-xl sm:text-2xl font-black text-white mb-6 sm:mb-8 text-center tracking-wide">
                {editingService ? 'EDIT SERVICE' : 'ADD NEW SERVICE'}
              </h3>
              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label className="block text-sm font-bold text-white/80 mb-2 tracking-wide">SERVICE NAME</label>
                  <input
                    type="text"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    className="mt-1 block w-full bg-white/10 backdrop-blur-sm border border-white/20 rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-white/40 focus:border-white/40 shadow-lg transition-all duration-300 text-white placeholder-white/50 font-medium"
                    placeholder="e.g., Oil Change, Brake Service"
                    required
                  />
                </div>

                <div>
                  <label className="block text-sm font-bold text-white/80 mb-2 tracking-wide">REQUIRED BAY TYPE</label>
                  <select
                    value={formData.required_bay_type}
                    onChange={(e) => setFormData({ ...formData, required_bay_type: e.target.value })}
                    className="mt-1 block w-full bg-white/10 backdrop-blur-sm border border-white/20 rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-white/40 focus:border-white/40 shadow-lg transition-all duration-300 text-white font-medium"
                  >
                    <option value="" className="bg-gray-800 text-white">Any bay type</option>
                    <option value="lift" className="bg-gray-800 text-white">Lift</option>
                    <option value="pit" className="bg-gray-800 text-white">Pit</option>
                    <option value="drive-through" className="bg-gray-800 text-white">Drive-Through</option>
                    <option value="alignment" className="bg-gray-800 text-white">Alignment</option>
                    <option value="wash" className="bg-gray-800 text-white">Wash Bay</option>
                    <option value="general" className="bg-gray-800 text-white">General Service</option>
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-bold text-white/80 mb-2 tracking-wide">BASE PRICE ($)</label>
                    <input
                      type="number"
                      step="0.01"
                      value={formData.base_price}
                      onChange={(e) => setFormData({ ...formData, base_price: parseFloat(e.target.value) || 0 })}
                      className="mt-1 block w-full bg-white/10 backdrop-blur-sm border border-white/20 rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-white/40 focus:border-white/40 shadow-lg transition-all duration-300 text-white placeholder-white/50 font-medium"
                      min="0"
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-bold text-white/80 mb-2 tracking-wide">DURATION (MIN)</label>
                    <input
                      type="number"
                      value={formData.estimated_duration}
                      onChange={(e) => setFormData({ ...formData, estimated_duration: parseInt(e.target.value) || 60 })}
                      className="mt-1 block w-full bg-white/10 backdrop-blur-sm border border-white/20 rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-white/40 focus:border-white/40 shadow-lg transition-all duration-300 text-white placeholder-white/50 font-medium"
                      min="15"
                      step="15"
                      required
                    />
                  </div>
                </div>


                <div className="flex justify-end space-x-3 pt-4">
                  <button
                    type="button"
                    onClick={() => {
                      setShowModal(false);
                      resetForm();
                    }}
                    className="px-4 sm:px-6 py-2 sm:py-3 border border-white/20 rounded-xl text-sm font-bold text-white/80 hover:bg-white/10 focus:outline-none transition-all duration-300 backdrop-blur-sm tracking-wide"
                  >
                    CANCEL
                  </button>
                  <button
                    type="submit"
                    className="px-4 sm:px-6 py-2 sm:py-3 border border-transparent rounded-xl shadow-2xl text-sm font-bold text-white bg-white/20 backdrop-blur-sm hover:bg-white/30 focus:outline-none transition-all duration-300 tracking-wide"
                  >
                    {editingService ? 'UPDATE' : 'CREATE'}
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