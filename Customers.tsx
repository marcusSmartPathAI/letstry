import React, { useEffect, useState } from 'react';
import { Users, Plus, Search, Edit, Trash2, Phone, Mail, Car, AlertTriangle, X } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useNotificationContext } from '../context/NotificationContext';
import { useAuth } from '../context/AuthContext';

// Match your actual database schema
interface Customer {
  id: string;
  first_name: string;
  last_name: string | null;
  phone: string | null;
  email: string | null;
  created_at: string;
}

interface CustomerVehicle {
  id: string;
  customer_id: string;
  make: string;
  model: string;
  year: number;
  mileage: number | null;
  is_primary: boolean;
  created_at: string;
}

interface CustomerWithVehicles extends Customer {
  customer_vehicles?: CustomerVehicle[];
}

interface VehicleFormData {
  make: string;
  model: string;
  year: string;
  mileage: string;
  is_primary: boolean;
}

export default function Customers() {
  const [customers, setCustomers] = useState<CustomerWithVehicles[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState<CustomerWithVehicles | null>(null);
  const [debugInfo, setDebugInfo] = useState<string>('');
  
  // Customer form data
  const [customerFormData, setCustomerFormData] = useState({
    first_name: '',
    last_name: '',
    email: '',
    phone: '',
  });

  // Multiple vehicles form data
  const [vehiclesFormData, setVehiclesFormData] = useState<VehicleFormData[]>([]);

  const { showSuccess, showError } = useNotificationContext();
  const { user } = useAuth();

  useEffect(() => {
    if (user) {
      fetchCustomers();
    } else {
      setDebugInfo('❌ Not authenticated - please log in');
      setLoading(false);
    }
  }, [user]);

  const fetchCustomers = async () => {
    try {
      setLoading(true);
      setDebugInfo('🔍 Fetching customers from auto_service_demo schema...');
      
      console.log('Making request to auto_service_demo.customers...');
      
      // Fetch customers first (separate from vehicles to avoid permission issues)
      const { data, error } = await supabase
        .schema('auto_service_demo')
        .from('customers')
        .select(`
          id,
          first_name,
          last_name,
          phone,
          email,
          created_at
        `)
        .order('first_name');

      if (error) {
        console.error('Customers query failed:', error);
        setDebugInfo(`❌ Database error: ${error.message} (Code: ${error.code || 'unknown'})`);
        
        // If it's a 404/table not found error, provide specific guidance
        if (error.message.includes('does not exist') || error.message.includes('not found')) {
          setDebugInfo('❌ Tables not found. Please run the database schema setup first.');
        } else if (error.code === 'PGRST116' || error.message.includes('permission denied')) {
          setDebugInfo('❌ Permission denied. Please check RLS policies and authentication.');
        }
        
        throw error;
      }

      // Fetch vehicles separately to avoid permission issues
      let vehiclesData = [];
      if (data && data.length > 0) {
        console.log('Fetching vehicles for', data.length, 'customers...');
        setDebugInfo('🔍 Fetching vehicle data...');
        
        const { data: vehicles, error: vehiclesError } = await supabase
          .schema('auto_service_demo')
          .from('customer_vehicles')
          .select('*')
          .in('customer_id', data.map(c => c.id));

        if (vehiclesError) {
          console.warn('Vehicles query failed, continuing without vehicles:', vehiclesError);
          setDebugInfo(`⚠️ Customers loaded, but vehicles failed: ${vehiclesError.message}`);
          vehiclesData = [];
        } else {
          console.log('Successfully fetched', vehicles?.length || 0, 'vehicles');
          vehiclesData = vehicles || [];
        }
      }

      // Combine data manually
      const customersWithVehicles = data.map(customer => ({
        ...customer,
        customer_vehicles: vehiclesData.filter(v => v.customer_id === customer.id)
      }));

      console.log('✅ Successfully fetched customers:', customersWithVehicles);
      setCustomers(customersWithVehicles || []);
      
      const vehicleCount = vehiclesData.length;
      const customerCount = customersWithVehicles?.length || 0;
      setDebugInfo(`✅ Found ${customerCount} customers, ${vehicleCount} vehicles`);
      
    } catch (error: any) {
      console.error('Fetch customers error:', error);
      showError('Failed to load customers', error.message);
    } finally {
      setLoading(false);
    }
  };

  const addVehicleToForm = () => {
    const newVehicle: VehicleFormData = {
      make: '',
      model: '',
      year: '',
      mileage: '',
      is_primary: vehiclesFormData.length === 0, // First vehicle is primary by default
    };
    setVehiclesFormData([...vehiclesFormData, newVehicle]);
  };

  const removeVehicleFromForm = (index: number) => {
    const updatedVehicles = vehiclesFormData.filter((_, i) => i !== index);
    // If we removed the primary vehicle, make the first one primary
    if (updatedVehicles.length > 0 && vehiclesFormData[index].is_primary) {
      updatedVehicles[0].is_primary = true;
    }
    setVehiclesFormData(updatedVehicles);
  };

  const updateVehicleInForm = (index: number, field: keyof VehicleFormData, value: string | boolean) => {
    const updatedVehicles = [...vehiclesFormData];
    updatedVehicles[index] = { ...updatedVehicles[index], [field]: value };
    
    // If setting this vehicle as primary, make others non-primary
    if (field === 'is_primary' && value === true) {
      updatedVehicles.forEach((vehicle, i) => {
        if (i !== index) vehicle.is_primary = false;
      });
    }
    
    setVehiclesFormData(updatedVehicles);
  };

  const validateVehicleData = (vehicle: VehicleFormData) => {
    if (!vehicle.make || !vehicle.model || !vehicle.year) {
      throw new Error('Vehicle Make, Model, and Year are required');
    }
    const year = parseInt(vehicle.year);
    if (isNaN(year) || year < 1900 || year > new Date().getFullYear() + 1) {
      throw new Error('Please enter a valid vehicle year');
    }
    if (vehicle.mileage) {
      const mileage = parseInt(vehicle.mileage);
      if (isNaN(mileage) || mileage < 0) {
        throw new Error('Please enter a valid mileage');
      }
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    try {
      // Validate customer data
      if (!customerFormData.first_name.trim()) {
        throw new Error('First name is required');
      }

      // Validate vehicle data
      vehiclesFormData.forEach((vehicle, index) => {
        if (vehicle.make || vehicle.model || vehicle.year) {
          try {
            validateVehicleData(vehicle);
          } catch (error: any) {
            throw new Error(`Vehicle ${index + 1}: ${error.message}`);
          }
        }
      });

      // Ensure at least one vehicle is primary if vehicles exist
      const validVehicles = vehiclesFormData.filter(v => v.make && v.model && v.year);
      if (validVehicles.length > 0 && !validVehicles.some(v => v.is_primary)) {
        validVehicles[0].is_primary = true;
      }

      // Prepare customer data
      const customerData = {
        first_name: customerFormData.first_name.trim(),
        last_name: customerFormData.last_name.trim() || null,
        email: customerFormData.email.trim() || null,
        phone: customerFormData.phone.trim() || null,
      };

      let customerId: string;

      if (editingCustomer) {
        // Update existing customer
        const { error } = await supabase
          .schema('auto_service_demo')
          .from('customers')
          .update(customerData)
          .eq('id', editingCustomer.id);

        if (error) throw error;
        customerId = editingCustomer.id;

        // Delete existing vehicles and recreate them (simpler than update logic)
        const { error: deleteError } = await supabase
          .schema('auto_service_demo')
          .from('customer_vehicles')
          .delete()
          .eq('customer_id', customerId);

        if (deleteError) throw deleteError;

        showSuccess('Customer updated successfully');
      } else {
        // Create new customer
        const { data, error } = await supabase
          .schema('auto_service_demo')
          .from('customers')
          .insert([customerData])
          .select()
          .single();

        if (error) throw error;
        customerId = data.id;
        showSuccess('Customer created successfully');
      }

      // Insert all valid vehicles
      if (validVehicles.length > 0) {
        const vehicleInserts = validVehicles.map(vehicle => ({
          customer_id: customerId,
          make: vehicle.make.trim(),
          model: vehicle.model.trim(),
          year: parseInt(vehicle.year),
          mileage: vehicle.mileage ? parseInt(vehicle.mileage) : null,
          is_primary: vehicle.is_primary,
        }));

        const { error: vehiclesError } = await supabase
          .schema('auto_service_demo')
          .from('customer_vehicles')
          .insert(vehicleInserts);

        if (vehiclesError) throw vehiclesError;
      }

      setShowModal(false);
      resetForm();
      fetchCustomers();
      
    } catch (error: any) {
      console.error('Submit error:', error);
      showError('Error saving customer', error.message);
    }
  };

  const handleEdit = (customer: CustomerWithVehicles) => {
    setEditingCustomer(customer);
    
    // Set customer data
    setCustomerFormData({
      first_name: customer.first_name,
      last_name: customer.last_name || '',
      email: customer.email || '',
      phone: customer.phone || '',
    });

    // Set vehicles data (all vehicles, not just primary)
    const vehicles = customer.customer_vehicles || [];
    if (vehicles.length === 0) {
      setVehiclesFormData([]);
    } else {
      setVehiclesFormData(
        vehicles.map(vehicle => ({
          make: vehicle.make,
          model: vehicle.model,
          year: vehicle.year.toString(),
          mileage: vehicle.mileage?.toString() || '',
          is_primary: vehicle.is_primary,
        }))
      );
    }
    
    setShowModal(true);
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Delete this customer and all their data?')) return;

    try {
      const { error } = await supabase
        .schema('auto_service_demo')
        .from('customers')
        .delete()
        .eq('id', id);

      if (error) throw error;
      showSuccess('Customer deleted');
      fetchCustomers();
    } catch (error: any) {
      showError('Delete failed', error.message);
    }
  };

  const resetForm = () => {
    setCustomerFormData({
      first_name: '',
      last_name: '',
      email: '',
      phone: '',
    });
    setVehiclesFormData([]);
    setEditingCustomer(null);
  };

  // Test database connection
  const testConnection = async () => {
    try {
      setDebugInfo('🔄 Testing database connection...');
      
      // Test basic connection to customers table only
      const { data, error } = await supabase
        .schema('auto_service_demo')
        .from('customers')
        .select('count')
        .limit(1);
        
      if (error) {
        setDebugInfo(`❌ Connection test failed: ${error.message}`);
        console.error('Connection test error:', error);
      } else {
        setDebugInfo('✅ Database connection successful');
        fetchCustomers();
      }
    } catch (error: any) {
      setDebugInfo(`❌ Connection test error: ${error.message}`);
    }
  };

  const filteredCustomers = customers.filter(customer =>
    customer.first_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    (customer.last_name && customer.last_name.toLowerCase().includes(searchTerm.toLowerCase())) ||
    (customer.email && customer.email.toLowerCase().includes(searchTerm.toLowerCase())) ||
    (customer.phone && customer.phone.includes(searchTerm)) ||
    (customer.customer_vehicles?.some(vehicle => 
      vehicle.make.toLowerCase().includes(searchTerm.toLowerCase()) ||
      vehicle.model.toLowerCase().includes(searchTerm.toLowerCase()) ||
      vehicle.year.toString().includes(searchTerm)
    ))
  );

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="w-16 h-16 border-4 border-white/20 border-t-white rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-white text-lg">Loading customers...</p>
          <p className="text-white/60 text-sm mt-2">{debugInfo}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 sm:space-y-8 min-h-screen">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl sm:text-3xl lg:text-4xl font-black text-white tracking-tight">
            CUSTOMERS
          </h1>
          <p className="text-sm sm:text-base lg:text-lg text-white/70 mt-2 font-medium">
            {customers.length} customers in database
          </p>
          {/* Debug Status */}
          <div className="flex items-center mt-2">
            {debugInfo.includes('✅') ? (
              <div className="h-2 w-2 bg-green-400 rounded-full mr-2"></div>
            ) : debugInfo.includes('❌') ? (
              <div className="h-2 w-2 bg-red-400 rounded-full mr-2"></div>
            ) : (
              <div className="h-2 w-2 bg-yellow-400 rounded-full mr-2"></div>
            )}
            <span className="text-xs text-white/60">{debugInfo}</span>
          </div>
          {!user && (
            <div className="flex items-center mt-2 text-red-400">
              <AlertTriangle className="h-4 w-4 mr-2" />
              <span className="text-sm">Not authenticated - please log in</span>
            </div>
          )}
          {debugInfo.includes('❌') && user && (
            <button
              onClick={testConnection}
              className="mt-2 text-blue-400 hover:text-blue-300 text-sm underline"
            >
              Test Database Connection
            </button>
          )}
        </div>
        <button
          onClick={() => setShowModal(true)}
          disabled={!user || debugInfo.includes('❌')}
          className="inline-flex items-center px-4 py-2 bg-white text-black rounded-xl font-bold hover:bg-gray-100 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <Plus className="h-4 w-4 mr-2" />
          ADD CUSTOMER
        </button>
      </div>

      {/* Error State */}
      {debugInfo.includes('❌') && (
        <div className="bg-red-500/10 border border-red-500/20 rounded-2xl p-6">
          <div className="flex items-start">
            <AlertTriangle className="h-6 w-6 text-red-400 mr-3 mt-1 flex-shrink-0" />
            <div>
              <h3 className="text-lg font-bold text-red-400 mb-2">Database Connection Issue</h3>
              <p className="text-red-300 mb-4">{debugInfo}</p>
              <div className="space-y-2 text-sm text-red-200">
                <p><strong>Possible fixes:</strong></p>
                <ul className="list-disc list-inside space-y-1 ml-4">
                  <li>Ensure you're logged in to the application</li>
                  <li>Check that the database schema has been deployed</li>
                  <li>Verify RLS policies are set up correctly</li>
                  <li>Confirm the auto_service_demo schema exists</li>
                </ul>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Search */}
      <div className="bg-white/5 backdrop-blur-2xl rounded-2xl border border-white/10 p-6">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-white/40 h-5 w-5" />
          <input
            type="text"
            placeholder="Search customers, vehicles, or phone numbers..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full bg-black/20 border border-white/20 rounded-xl pl-10 pr-4 py-3 text-white placeholder-white/50 focus:outline-none focus:ring-2 focus:ring-blue-500/40"
          />
        </div>
      </div>

      {/* Customer List */}
      <div className="bg-white/5 backdrop-blur-2xl rounded-2xl border border-white/10 overflow-hidden">
        <div className="p-6 border-b border-white/10">
          <div className="flex items-center">
            <Users className="h-6 w-6 text-blue-400 mr-3" />
            <h2 className="text-xl font-black text-white">CUSTOMER LIST</h2>
          </div>
        </div>
        
        <div className="divide-y divide-white/10">
          {filteredCustomers.length === 0 ? (
            <div className="p-8 text-center">
              <Users className="h-12 w-12 text-white/30 mx-auto mb-4" />
              <p className="text-white/70 font-medium">
                {customers.length === 0 ? 'No customers yet' : 'No customers match search'}
              </p>
              {customers.length === 0 && user && !debugInfo.includes('❌') && (
                <button
                  onClick={() => setShowModal(true)}
                  className="mt-4 text-blue-400 hover:text-blue-300 text-sm underline"
                >
                  Add your first customer
                </button>
              )}
            </div>
          ) : (
            filteredCustomers.map((customer) => (
              <div key={customer.id} className="p-6 hover:bg-white/5 transition-colors">
                <div className="flex items-center justify-between">
                  <div className="flex-1">
                    <h3 className="text-lg font-bold text-white">
                      {customer.first_name} {customer.last_name}
                    </h3>
                    <div className="mt-2 space-y-1">
                      {customer.email && (
                        <div className="flex items-center text-white/70">
                          <Mail className="h-4 w-4 mr-2" />
                          <span className="text-sm">{customer.email}</span>
                        </div>
                      )}
                      {customer.phone && (
                        <div className="flex items-center text-white/70">
                          <Phone className="h-4 w-4 mr-2" />
                          <span className="text-sm">{customer.phone}</span>
                        </div>
                      )}
                      {customer.customer_vehicles && customer.customer_vehicles.length > 0 && (
                        <div className="space-y-1">
                          {customer.customer_vehicles.map((vehicle) => (
                            <div key={vehicle.id} className="flex items-center text-white/70">
                              <Car className="h-4 w-4 mr-2" />
                              <span className="text-sm">
                                {vehicle.year} {vehicle.make} {vehicle.model}
                                {vehicle.is_primary && ' (Primary)'}
                                {vehicle.mileage && ` - ${vehicle.mileage.toLocaleString()} miles`}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                      <div className="text-xs text-white/50">
                        ID: {customer.id.slice(0, 8)}... • Added: {new Date(customer.created_at).toLocaleDateString()}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center space-x-2">
                    <button
                      onClick={() => handleEdit(customer)}
                      className="p-2 text-white/70 hover:text-white hover:bg-white/10 rounded-lg transition-colors"
                    >
                      <Edit className="h-4 w-4" />
                    </button>
                    <button
                      onClick={() => handleDelete(customer.id)}
                      className="p-2 text-white/70 hover:text-red-400 hover:bg-red-500/10 rounded-lg transition-colors"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Add/Edit Modal - Multiple Vehicles */}
      {showModal && (
        <div className="fixed inset-0 bg-black/80 flex items-center justify-center p-4 z-50">
          <div className="bg-gray-900 border border-white/20 rounded-2xl w-full max-w-4xl max-h-[90vh] overflow-y-auto">
            <div className="p-6 border-b border-white/10">
              <h3 className="text-xl font-bold text-white">
                {editingCustomer ? 'Edit Customer' : 'Add Customer'}
              </h3>
              <p className="text-white/70 text-sm mt-1">Customer information and multiple vehicles</p>
            </div>
            
            <form onSubmit={handleSubmit} className="p-6 space-y-6">
              {/* Customer Information Section */}
              <div>
                <h4 className="text-lg font-bold text-white mb-4 flex items-center">
                  <Users className="h-5 w-5 mr-2" />
                  CUSTOMER INFORMATION
                </h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-bold text-white/80 mb-2">
                      FIRST NAME *
                    </label>
                    <input
                      type="text"
                      value={customerFormData.first_name}
                      onChange={(e) => setCustomerFormData({ ...customerFormData, first_name: e.target.value })}
                      className="w-full bg-black/20 border border-white/20 rounded-lg px-3 py-2 text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                      required
                    />
                  </div>
                  
                  <div>
                    <label className="block text-sm font-bold text-white/80 mb-2">
                      LAST NAME
                    </label>
                    <input
                      type="text"
                      value={customerFormData.last_name}
                      onChange={(e) => setCustomerFormData({ ...customerFormData, last_name: e.target.value })}
                      className="w-full bg-black/20 border border-white/20 rounded-lg px-3 py-2 text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  
                  <div>
                    <label className="block text-sm font-bold text-white/80 mb-2">
                      EMAIL
                    </label>
                    <input
                      type="email"
                      value={customerFormData.email}
                      onChange={(e) => setCustomerFormData({ ...customerFormData, email: e.target.value })}
                      className="w-full bg-black/20 border border-white/20 rounded-lg px-3 py-2 text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  
                  <div>
                    <label className="block text-sm font-bold text-white/80 mb-2">
                      PHONE
                    </label>
                    <input
                      type="tel"
                      value={customerFormData.phone}
                      onChange={(e) => setCustomerFormData({ ...customerFormData, phone: e.target.value })}
                      placeholder="+1234567890"
                      className="w-full bg-black/20 border border-white/20 rounded-lg px-3 py-2 text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                </div>
              </div>

              {/* Vehicles Section - Multiple Vehicle Support */}
              <div>
                <div className="flex items-center justify-between mb-4">
                  <h4 className="text-lg font-bold text-white flex items-center">
                    <Car className="h-5 w-5 mr-2" />
                    VEHICLES ({vehiclesFormData.length})
                  </h4>
                  <button
                    type="button"
                    onClick={addVehicleToForm}
                    className="inline-flex items-center px-3 py-1 text-sm font-bold text-green-400 border border-green-400/30 rounded-lg hover:bg-green-400/10 transition-all duration-200"
                  >
                    <Plus className="h-4 w-4 mr-1" />
                    ADD VEHICLE
                  </button>
                </div>

                {vehiclesFormData.length === 0 ? (
                  <div className="text-center py-8 border border-white/10 rounded-xl bg-white/5">
                    <Car className="h-12 w-12 text-white/30 mx-auto mb-2" />
                    <p className="text-white/50">No vehicles added yet</p>
                    <p className="text-white/40 text-sm mt-1">Service history will be tracked after first appointment</p>
                    <button
                      type="button"
                      onClick={addVehicleToForm}
                      className="mt-2 text-green-400 hover:text-green-300 text-sm font-medium"
                    >
                      Add first vehicle
                    </button>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {vehiclesFormData.map((vehicle, index) => (
                      <div key={index} className="border border-white/20 rounded-xl p-4 bg-white/5">
                        <div className="flex items-center justify-between mb-4">
                          <h5 className="font-bold text-white">Vehicle {index + 1}</h5>
                          <div className="flex items-center space-x-2">
                            <label className="flex items-center text-sm text-white/70">
                              <input
                                type="checkbox"
                                checked={vehicle.is_primary}
                                onChange={(e) => updateVehicleInForm(index, 'is_primary', e.target.checked)}
                                className="mr-2 rounded bg-black/20 border-white/20 text-green-500 focus:ring-green-500/40"
                              />
                              Primary Vehicle
                            </label>
                            {vehiclesFormData.length > 1 && (
                              <button
                                type="button"
                                onClick={() => removeVehicleFromForm(index)}
                                className="p-1 text-red-400 hover:text-red-300 hover:bg-red-500/10 rounded"
                              >
                                <X className="h-4 w-4" />
                              </button>
                            )}
                          </div>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                          <div>
                            <label className="block text-sm font-bold text-white/80 mb-2">MAKE *</label>
                            <input
                              type="text"
                              value={vehicle.make}
                              onChange={(e) => updateVehicleInForm(index, 'make', e.target.value)}
                              placeholder="e.g., Toyota, Ford"
                              className="block w-full bg-black/20 border border-white/20 rounded-lg px-3 py-2 text-white placeholder-white/50 focus:ring-2 focus:ring-green-500/40 focus:border-green-500/40"
                            />
                          </div>

                          <div>
                            <label className="block text-sm font-bold text-white/80 mb-2">MODEL *</label>
                            <input
                              type="text"
                              value={vehicle.model}
                              onChange={(e) => updateVehicleInForm(index, 'model', e.target.value)}
                              placeholder="e.g., Camry, F-150"
                              className="block w-full bg-black/20 border border-white/20 rounded-lg px-3 py-2 text-white placeholder-white/50 focus:ring-2 focus:ring-green-500/40 focus:border-green-500/40"
                            />
                          </div>

                          <div>
                            <label className="block text-sm font-bold text-white/80 mb-2">YEAR *</label>
                            <input
                              type="number"
                              min="1900"
                              max={new Date().getFullYear() + 1}
                              value={vehicle.year}
                              onChange={(e) => updateVehicleInForm(index, 'year', e.target.value)}
                              placeholder="e.g., 2020"
                              className="block w-full bg-black/20 border border-white/20 rounded-lg px-3 py-2 text-white placeholder-white/50 focus:ring-2 focus:ring-green-500/40 focus:border-green-500/40"
                            />
                          </div>

                          <div>
                            <label className="block text-sm font-bold text-white/80 mb-2">CURRENT MILEAGE</label>
                            <input
                              type="number"
                              min="0"
                              value={vehicle.mileage}
                              onChange={(e) => updateVehicleInForm(index, 'mileage', e.target.value)}
                              placeholder="e.g., 50000"
                              className="block w-full bg-black/20 border border-white/20 rounded-lg px-3 py-2 text-white placeholder-white/50 focus:ring-2 focus:ring-green-500/40 focus:border-green-500/40"
                            />
                          </div>
                        </div>
                        
                        <p className="text-xs text-white/50 mt-2">
                          ℹ️ Service dates will be tracked automatically after completing first service
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Buttons */}
              <div className="flex justify-end space-x-3 pt-4 border-t border-white/10">
                <button
                  type="button"
                  onClick={() => {
                    setShowModal(false);
                    resetForm();
                  }}
                  className="px-4 py-2 text-white/70 hover:text-white font-bold"
                >
                  CANCEL
                </button>
                <button
                  type="submit"
                  className="px-6 py-2 bg-white text-black rounded-lg font-bold hover:bg-gray-100"
                >
                  {editingCustomer ? 'UPDATE' : 'CREATE'} CUSTOMER
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}