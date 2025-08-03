import React, { useEffect, useState } from 'react';
import { UserCheck, Plus, Search, Edit, Trash2, Mail, Phone, Badge } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useNotificationContext } from '../context/NotificationContext';

interface Personnel {
  id: string;
  first_name: string;
  last_name: string;
  email?: string;
  phone?: string;
  role: string;
  hourly_rate?: number;
  is_active: boolean;
  hire_date?: string;
  created_at: string;
  updated_at: string;
}

export default function Personnel() {
  const [personnel, setPersonnel] = useState<Personnel[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [editingPersonnel, setEditingPersonnel] = useState<Personnel | null>(null);
  const [formData, setFormData] = useState({
    first_name: '',
    last_name: '',
    email: '',
    phone: '',
    role: '',
    hourly_rate: 0,
    is_active: true,
    hire_date: '',
  });

  const { showSuccess, showError } = useNotificationContext();

  useEffect(() => {
    fetchPersonnel();
  }, []);

  const fetchPersonnel = async () => {
    try {
      const { data, error } = await supabase
        .schema('auto_service_demo')
        .from('personnel')
        .select('*')
        .order('first_name');

      if (error) throw error;
      setPersonnel(data || []);
    } catch (error: any) {
      showError('Error fetching personnel', error.message);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    try {
      const personnelData = {
        ...formData,
        hourly_rate: formData.hourly_rate || null,
        hire_date: formData.hire_date || null,
      };

      if (editingPersonnel) {
        const { error } = await supabase
          .schema('auto_service_demo')
          .from('personnel')
          .update(personnelData)
          .eq('id', editingPersonnel.id);

        if (error) throw error;
        showSuccess('Personnel updated successfully');
      } else {
        const { error } = await supabase
          .schema('auto_service_demo')
          .from('personnel')
          .insert([personnelData]);

        if (error) throw error;
        showSuccess('Personnel created successfully');
      }

      setShowModal(false);
      resetForm();
      fetchPersonnel();
    } catch (error: any) {
      showError('Error saving personnel', error.message);
    }
  };

  const handleEdit = (person: Personnel) => {
    setEditingPersonnel(person);
    setFormData({
      first_name: person.first_name,
      last_name: person.last_name,
      email: person.email || '',
      phone: person.phone || '',
      role: person.role,
      hourly_rate: person.hourly_rate || 0,
      is_active: person.is_active,
      hire_date: person.hire_date ? person.hire_date.split('T')[0] : '',
    });
    setShowModal(true);
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Are you sure you want to delete this personnel record?')) return;

    try {
      const { error } = await supabase
        .schema('auto_service_demo')
        .from('personnel')
        .delete()
        .eq('id', id);

      if (error) throw error;
      showSuccess('Personnel deleted successfully');
      fetchPersonnel();
    } catch (error: any) {
      showError('Error deleting personnel', error.message);
    }
  };

  const resetForm = () => {
    setFormData({
      first_name: '',
      last_name: '',
      email: '',
      phone: '',
      role: '',
      hourly_rate: 0,
      is_active: true,
      hire_date: '',
    });
    setEditingPersonnel(null);
  };

  const filteredPersonnel = personnel.filter(person =>
    person.first_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    person.last_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    person.email?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    person.role.toLowerCase().includes(searchTerm.toLowerCase())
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
            PERSONNEL
          </h1>
          <p className="text-sm sm:text-base lg:text-lg text-white/70 mt-2 font-medium tracking-wide">MANAGE STAFF AND TECHNICIANS</p>
        </div>
        <button
          onClick={() => setShowModal(true)}
          className="inline-flex items-center px-4 sm:px-6 py-2 sm:py-3 border border-transparent rounded-2xl shadow-2xl text-xs sm:text-sm font-bold text-white bg-white/10 backdrop-blur-2xl border border-white/20 hover:bg-white/20 focus:outline-none transition-all duration-300 transform hover:scale-105 tracking-wide"
        >
          <Plus className="h-3 w-3 sm:h-4 sm:w-4 mr-1 sm:mr-2" />
          ADD PERSONNEL
        </button>
      </div>

      <div className="bg-white/5 backdrop-blur-2xl shadow-2xl rounded-2xl sm:rounded-3xl border border-white/10 overflow-hidden">
        <div className="p-4 sm:p-6 border-b border-white/10 bg-white/5 backdrop-blur-sm">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-white/50 h-5 w-5" />
            <input
              type="text"
              placeholder="Search personnel..."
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
                  NAME
                </th>
                <th className="px-4 sm:px-6 py-3 sm:py-4 text-left text-xs font-bold text-white/70 uppercase tracking-widest hidden sm:table-cell">
                  CONTACT
                </th>
                <th className="px-4 sm:px-6 py-3 sm:py-4 text-left text-xs font-bold text-white/70 uppercase tracking-widest">
                  ROLE
                </th>
                <th className="px-4 sm:px-6 py-3 sm:py-4 text-left text-xs font-bold text-white/70 uppercase tracking-widest hidden lg:table-cell">
                  HOURLY RATE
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
              {filteredPersonnel.map((person) => (
                <tr key={person.id} className="hover:bg-white/5 hover:backdrop-blur-sm transition-all duration-300">
                  <td className="px-4 sm:px-6 py-3 sm:py-4 whitespace-nowrap">
                    <div className="flex items-center">
                      <div className="flex-shrink-0 h-8 w-8 sm:h-10 sm:w-10">
                        <div className="h-8 w-8 sm:h-10 sm:w-10 rounded-full bg-white/10 backdrop-blur-sm border border-white/20 flex items-center justify-center">
                          <UserCheck className="h-3 w-3 sm:h-5 sm:w-5 text-white" />
                        </div>
                      </div>
                      <div className="ml-3 sm:ml-4">
                        <div className="text-xs sm:text-sm font-bold text-white">
                          {person.first_name} {person.last_name}
                        </div>
                        <div className="text-xs text-white/60 sm:hidden">
                          {person.role} • ${person.hourly_rate?.toFixed(2) || '0.00'}/hr
                        </div>
                        <div className="text-xs sm:text-sm text-white/60 hidden sm:block">
                          {person.hire_date && `Hired: ${new Date(person.hire_date).toLocaleDateString()}`}
                        </div>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 sm:px-6 py-3 sm:py-4 whitespace-nowrap hidden sm:table-cell">
                    <div className="space-y-1">
                      {person.email && (
                        <div className="flex items-center text-xs sm:text-sm text-white">
                          <Mail className="h-4 w-4 mr-2 text-white/60" />
                          {person.email}
                        </div>
                      )}
                      {person.phone && (
                        <div className="flex items-center text-xs sm:text-sm text-white/80">
                          <Phone className="h-4 w-4 mr-2 text-white/60" />
                          {person.phone}
                        </div>
                      )}
                    </div>
                  </td>
                  <td className="px-4 sm:px-6 py-3 sm:py-4 whitespace-nowrap">
                    <div className="flex items-center">
                      <Badge className="h-3 w-3 sm:h-4 sm:w-4 mr-2 text-white/60" />
                      <span className="text-xs sm:text-sm text-white font-bold">{person.role}</span>
                    </div>
                  </td>
                  <td className="px-4 sm:px-6 py-3 sm:py-4 whitespace-nowrap text-xs sm:text-sm text-white hidden lg:table-cell">
                    {person.hourly_rate ? `$${person.hourly_rate.toFixed(2)}/hr` : 'Not set'}
                  </td>
                  <td className="px-4 sm:px-6 py-3 sm:py-4 whitespace-nowrap hidden sm:table-cell">
                    <span className={`inline-flex px-2 py-1 text-xs font-bold rounded-full border ${
                      person.is_active 
                        ? 'bg-green-400/20 text-green-400 border-green-400/30' 
                        : 'bg-red-400/20 text-red-400 border-red-400/30'
                    }`}>
                      {person.is_active ? 'Active' : 'Inactive'}
                    </span>
                  </td>
                  <td className="px-4 sm:px-6 py-3 sm:py-4 whitespace-nowrap text-sm font-medium">
                    <button
                      onClick={() => handleEdit(person)}
                      className="text-white/70 hover:text-white mr-2 sm:mr-4 p-1 sm:p-2 rounded-lg hover:bg-white/10 transition-all duration-300"
                    >
                      <Edit className="h-3 w-3 sm:h-4 sm:w-4" />
                    </button>
                    <button
                      onClick={() => handleDelete(person.id)}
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

        {filteredPersonnel.length === 0 && (
          <div className="text-center py-12 sm:py-16 bg-white/5 backdrop-blur-sm">
            <UserCheck className="mx-auto h-16 w-16 text-white/40 mb-4" />
            <h3 className="text-lg sm:text-xl font-bold text-white mb-2">NO PERSONNEL FOUND</h3>
            <p className="text-sm sm:text-base text-white/70">Get started by adding your first team member.</p>
          </div>
        )}
      </div>

      {/* Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black/80 overflow-y-auto h-full w-full z-50 backdrop-blur-2xl p-4">
          <div className="relative top-10 sm:top-20 mx-auto p-6 sm:p-8 border border-white/20 w-full max-w-md shadow-2xl rounded-2xl sm:rounded-3xl bg-black/20 backdrop-blur-2xl">
            <div className="mt-3">
              <h3 className="text-xl sm:text-2xl font-black text-white mb-6 sm:mb-8 text-center tracking-wide">
                {editingPersonnel ? 'EDIT PERSONNEL' : 'ADD NEW PERSONNEL'}
              </h3>
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-bold text-white/80 mb-2 tracking-wide">FIRST NAME</label>
                    <input
                      type="text"
                      value={formData.first_name}
                      onChange={(e) => setFormData({ ...formData, first_name: e.target.value })}
                      className="block w-full bg-black/20 backdrop-blur-sm border border-white/20 rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-white/40 focus:border-white/40 shadow-lg transition-all duration-300 text-white placeholder-white/50 font-medium"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-bold text-white/80 mb-2 tracking-wide">LAST NAME</label>
                    <input
                      type="text"
                      value={formData.last_name}
                      onChange={(e) => setFormData({ ...formData, last_name: e.target.value })}
                      className="block w-full bg-black/20 backdrop-blur-sm border border-white/20 rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-white/40 focus:border-white/40 shadow-lg transition-all duration-300 text-white placeholder-white/50 font-medium"
                      required
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-bold text-white/80 mb-2 tracking-wide">EMAIL</label>
                  <input
                    type="email"
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    className="block w-full bg-black/20 backdrop-blur-sm border border-white/20 rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-white/40 focus:border-white/40 shadow-lg transition-all duration-300 text-white placeholder-white/50 font-medium"
                  />
                </div>

                <div>
                  <label className="block text-sm font-bold text-white/80 mb-2 tracking-wide">PHONE</label>
                  <input
                    type="tel"
                    value={formData.phone}
                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                    className="block w-full bg-black/20 backdrop-blur-sm border border-white/20 rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-white/40 focus:border-white/40 shadow-lg transition-all duration-300 text-white placeholder-white/50 font-medium"
                  />
                </div>

                <div>
                  <label className="block text-sm font-bold text-white/80 mb-2 tracking-wide">ROLE</label>
                  <input
                    type="text"
                    value={formData.role}
                    onChange={(e) => setFormData({ ...formData, role: e.target.value })}
                    className="block w-full bg-black/20 backdrop-blur-sm border border-white/20 rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-white/40 focus:border-white/40 shadow-lg transition-all duration-300 text-white placeholder-white/50 font-medium"
                    placeholder="e.g., Technician, Manager, Mechanic"
                    required
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-bold text-white/80 mb-2 tracking-wide">HOURLY RATE ($)</label>
                    <input
                      type="number"
                      step="0.01"
                      value={formData.hourly_rate}
                      onChange={(e) => setFormData({ ...formData, hourly_rate: parseFloat(e.target.value) || 0 })}
                      className="block w-full bg-black/20 backdrop-blur-sm border border-white/20 rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-white/40 focus:border-white/40 shadow-lg transition-all duration-300 text-white placeholder-white/50 font-medium"
                      min="0"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-bold text-white/80 mb-2 tracking-wide">HIRE DATE</label>
                    <input
                      type="date"
                      value={formData.hire_date}
                      onChange={(e) => setFormData({ ...formData, hire_date: e.target.value })}
                      className="block w-full bg-black/20 backdrop-blur-sm border border-white/20 rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-white/40 focus:border-white/40 shadow-lg transition-all duration-300 text-white font-medium"
                    />
                  </div>
                </div>

                <div className="flex items-center">
                  <input
                    type="checkbox"
                    id="is_active"
                    checked={formData.is_active}
                    onChange={(e) => setFormData({ ...formData, is_active: e.target.checked })}
                    className="h-4 w-4 text-white focus:ring-white/40 border-white/20 rounded bg-black/20"
                  />
                  <label htmlFor="is_active" className="ml-2 block text-sm text-white/90 font-medium">
                    Employee is active and available for work
                  </label>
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
                    {editingPersonnel ? 'UPDATE' : 'CREATE'}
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