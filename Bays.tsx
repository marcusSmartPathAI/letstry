import React, { useEffect, useState } from 'react';
import { Building, Plus, Search, Edit, Trash2, Wrench, AlertCircle } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useNotificationContext } from '../context/NotificationContext';

interface Bay {
  id: string;
  name: string;
  description?: string;
  bay_type: string;
  is_active: boolean;
  equipment?: string;
  created_at: string;
  updated_at: string;
}

export default function Bays() {
  const [bays, setBays] = useState<Bay[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [editingBay, setEditingBay] = useState<Bay | null>(null);
  const [formData, setFormData] = useState({
    name: '',
    description: '',
    bay_type: '',
    is_active: true,
    equipment: '',
  });

  const { showSuccess, showError } = useNotificationContext();

  useEffect(() => {
    fetchBays();
  }, []);

  const fetchBays = async () => {
    try {
      const { data, error } = await supabase
        .schema('auto_service_demo')
        .from('bays')
        .select('*')
        .order('name');

      if (error) throw error;
      setBays(data || []);
    } catch (error: any) {
      showError('Error fetching bays', error.message);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    try {
      if (editingBay) {
        const { error } = await supabase
          .schema('auto_service_demo')
          .from('bays')
          .update(formData)
          .eq('id', editingBay.id);

        if (error) throw error;
        showSuccess('Bay updated successfully');
      } else {
        const { error } = await supabase
          .schema('auto_service_demo')
          .from('bays')
          .insert([formData]);

        if (error) throw error;
        showSuccess('Bay created successfully');
      }

      setShowModal(false);
      resetForm();
      fetchBays();
    } catch (error: any) {
      showError('Error saving bay', error.message);
    }
  };

  const handleEdit = (bay: Bay) => {
    setEditingBay(bay);
    setFormData({
      name: bay.name,
      description: bay.description || '',
      bay_type: bay.bay_type,
      is_active: bay.is_active,
      equipment: bay.equipment || '',
    });
    setShowModal(true);
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Are you sure you want to delete this bay?')) return;

    try {
      const { error } = await supabase
        .schema('auto_service_demo')
        .from('bays')
        .delete()
        .eq('id', id);

      if (error) throw error;
      showSuccess('Bay deleted successfully');
      fetchBays();
    } catch (error: any) {
      showError('Error deleting bay', error.message);
    }
  };

  const resetForm = () => {
    setFormData({
      name: '',
      description: '',
      bay_type: '',
      is_active: true,
      equipment: '',
    });
    setEditingBay(null);
  };

  const filteredBays = bays.filter(bay =>
    bay.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    bay.description?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    bay.bay_type.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const getBayTypeColor = (type: string) => {
    switch (type.toLowerCase()) {
      case 'lift': return 'bg-blue-100 text-blue-800 border-blue-200';
      case 'pit': return 'bg-green-100 text-green-800 border-green-200';
      case 'drive-through': return 'bg-purple-100 text-purple-800 border-purple-200';
      case 'alignment': return 'bg-orange-100 text-orange-800 border-orange-200';
      default: return 'bg-gray-100 text-gray-800 border-gray-200';
    }
  };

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
    <>
      <div className="space-y-6 sm:space-y-8 min-h-screen">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl sm:text-3xl lg:text-4xl font-black text-white tracking-tight">
              SERVICE BAYS
            </h1>
            <p className="text-sm sm:text-base lg:text-lg text-white/70 mt-2 font-medium tracking-wide">MANAGE SERVICE BAYS AND EQUIPMENT</p>
          </div>
          <button
            onClick={() => setShowModal(true)}
            className="inline-flex items-center px-4 sm:px-6 py-2 sm:py-3 border border-transparent rounded-2xl shadow-2xl text-xs sm:text-sm font-bold text-white bg-white/10 backdrop-blur-2xl border border-white/20 hover:bg-white/20 focus:outline-none transition-all duration-300 transform hover:scale-105 tracking-wide"
          >
            <Plus className="h-3 w-3 sm:h-4 sm:w-4 mr-1 sm:mr-2" />
            ADD BAY
          </button>
        </div>

        <div className="bg-white/5 backdrop-blur-2xl shadow-2xl rounded-2xl sm:rounded-3xl border border-white/10 overflow-hidden">
          <div className="p-4 sm:p-6 border-b border-white/10 bg-white/5 backdrop-blur-sm">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-white/50 h-5 w-5" />
              <input
                type="text"
                placeholder="Search bays..."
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
                    BAY
                  </th>
                  <th className="px-4 sm:px-6 py-3 sm:py-4 text-left text-xs font-bold text-white/70 uppercase tracking-widest hidden sm:table-cell">
                    TYPE
                  </th>
                  <th className="px-4 sm:px-6 py-3 sm:py-4 text-left text-xs font-bold text-white/70 uppercase tracking-widest hidden lg:table-cell">
                    EQUIPMENT
                  </th>
                  <th className="px-4 sm:px-6 py-3 sm:py-4 text-left text-xs font-bold text-white/70 uppercase tracking-widest hidden sm:table-cell">
                    STATUS
                  </th>
                  <th className="px-4 sm:px-6 py-3 sm:py-4 text-left text-xs font-bold text-white/70 uppercase tracking-widest">
                    ACTIONS
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {filteredBays.map((bay) => (
                  <tr key={bay.id} className="hover:bg-white/5 hover:backdrop-blur-sm transition-all duration-300">
                    <td className="px-4 sm:px-6 py-3 sm:py-4 whitespace-nowrap">
                      <div className="flex items-center">
                        <div className="flex-shrink-0 h-8 w-8 sm:h-10 sm:w-10">
                          <div className="h-8 w-8 sm:h-10 sm:w-10 rounded-full bg-white/10 backdrop-blur-sm border border-white/20 flex items-center justify-center">
                            <Building className="h-3 w-3 sm:h-5 sm:w-5 text-white" />
                          </div>
                        </div>
                        <div className="ml-3 sm:ml-4">
                          <div className="text-xs sm:text-sm font-bold text-white">{bay.name}</div>
                          <div className="text-xs text-white/60 sm:hidden">
                            {bay.bay_type}
                          </div>
                          <div className="text-xs sm:text-sm text-white/60 hidden sm:block">{bay.description}</div>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 sm:px-6 py-3 sm:py-4 whitespace-nowrap hidden sm:table-cell">
                      <span className="inline-flex px-3 py-1 text-xs font-bold rounded-full border bg-white/10 backdrop-blur-sm text-white border-white/20">
                        {bay.bay_type}
                      </span>
                    </td>
                    <td className="px-4 sm:px-6 py-3 sm:py-4 whitespace-nowrap hidden lg:table-cell">
                      <div className="flex items-center text-xs sm:text-sm text-white">
                        <Wrench className="h-3 w-3 sm:h-4 sm:w-4 mr-2 text-white/60" />
                        {bay.equipment || 'No equipment listed'}
                      </div>
                    </td>
                    <td className="px-4 sm:px-6 py-3 sm:py-4 whitespace-nowrap hidden sm:table-cell">
                      <span className={`inline-flex px-2 py-1 text-xs font-bold rounded-full border ${
                        bay.is_active 
                          ? 'bg-green-400/20 text-green-400 border-green-400/30' 
                          : 'bg-red-400/20 text-red-400 border-red-400/30'
                      }`}>
                        {bay.is_active ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td className="px-4 sm:px-6 py-3 sm:py-4 whitespace-nowrap text-sm font-medium">
                      <button
                        onClick={() => handleEdit(bay)}
                        className="text-white/70 hover:text-white mr-2 sm:mr-4 p-1 sm:p-2 rounded-lg hover:bg-white/10 transition-all duration-300"
                      >
                        <Edit className="h-3 w-3 sm:h-4 sm:w-4" />
                      </button>
                      <button
                        onClick={() => handleDelete(bay.id)}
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

          {filteredBays.length === 0 && (
            <div className="text-center py-12 sm:py-16 bg-white/5 backdrop-blur-sm">
              <Building className="mx-auto h-16 w-16 text-white/40 mb-4" />
              <h3 className="text-lg sm:text-xl font-bold text-white mb-2">NO BAYS FOUND</h3>
              <p className="text-sm sm:text-base text-white/70">Get started by adding your first service bay.</p>
            </div>
          )}
        </div>
      </div>

      {/* Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black/80 overflow-y-auto h-full w-full z-50 backdrop-blur-2xl p-4">
          <div className="relative top-10 sm:top-20 mx-auto p-6 sm:p-8 border border-white/20 w-full max-w-md shadow-2xl rounded-2xl sm:rounded-3xl bg-black/20 backdrop-blur-2xl">
            <div className="mt-3">
              <h3 className="text-xl sm:text-2xl font-black text-white mb-6 sm:mb-8 text-center tracking-wide">
                {editingBay ? 'EDIT BAY' : 'ADD NEW BAY'}
              </h3>
              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label className="block text-sm font-bold text-white/80 mb-2 tracking-wide">BAY NAME</label>
                  <input
                    type="text"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    className="block w-full bg-black/20 backdrop-blur-sm border border-white/20 rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-white/40 focus:border-white/40 shadow-lg transition-all duration-300 text-white placeholder-white/50 font-medium"
                    placeholder="e.g., Bay 1, Lift A, Quick Lube"
                    required
                  />
                </div>

                <div>
                  <label className="block text-sm font-bold text-white/80 mb-2 tracking-wide">DESCRIPTION</label>
                  <textarea
                    value={formData.description}
                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                    rows={2}
                    className="block w-full bg-black/20 backdrop-blur-sm border border-white/20 rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-white/40 focus:border-white/40 shadow-lg transition-all duration-300 text-white placeholder-white/50 font-medium"
                    placeholder="Brief description of the bay..."
                  />
                </div>

                <div>
                  <label className="block text-sm font-bold text-white/80 mb-2 tracking-wide">BAY TYPE</label>
                  <select
                    value={formData.bay_type}
                    onChange={(e) => setFormData({ ...formData, bay_type: e.target.value })}
                    className="block w-full bg-black/20 backdrop-blur-sm border border-white/20 rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-white/40 focus:border-white/40 shadow-lg transition-all duration-300 text-white font-medium"
                    required
                  >
                    <option value="" className="bg-gray-800 text-white">Select bay type</option>
                    <option value="lift" className="bg-gray-800 text-white">Lift</option>
                    <option value="pit" className="bg-gray-800 text-white">Pit</option>
                    <option value="drive-through" className="bg-gray-800 text-white">Drive-Through</option>
                    <option value="alignment" className="bg-gray-800 text-white">Alignment</option>
                    <option value="wash" className="bg-gray-800 text-white">Wash Bay</option>
                    <option value="general" className="bg-gray-800 text-white">General Service</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-bold text-white/80 mb-2 tracking-wide">EQUIPMENT</label>
                  <textarea
                    value={formData.equipment}
                    onChange={(e) => setFormData({ ...formData, equipment: e.target.value })}
                    rows={3}
                    className="block w-full bg-black/20 backdrop-blur-sm border border-white/20 rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-white/40 focus:border-white/40 shadow-lg transition-all duration-300 text-white placeholder-white/50 font-medium"
                    placeholder="List equipment available in this bay..."
                  />
                </div>

                <div className="space-y-3">
                  <div className="flex items-center">
                    <input
                      type="checkbox"
                      id="is_active"
                      checked={formData.is_active}
                      onChange={(e) => setFormData({ ...formData, is_active: e.target.checked })}
                      className="h-4 w-4 text-white focus:ring-white/40 border-white/20 rounded bg-black/20"
                    />
                    <label htmlFor="is_active" className="ml-2 block text-sm text-white/90 font-medium">
                      Bay is active and available for use
                    </label>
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
                    className="px-4 sm:px-6 py-2 sm:py-3 border border-transparent rounded-xl shadow-2xl text-sm font-bold text-white bg-black/30 backdrop-blur-sm hover:bg-black/40 focus:outline-none transition-all duration-300 tracking-wide"
                  >
                    {editingBay ? 'UPDATE' : 'CREATE'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </>
  );
}