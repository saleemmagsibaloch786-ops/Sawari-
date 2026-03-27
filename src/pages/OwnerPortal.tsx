import React, { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import { useNavigate } from 'react-router-dom';
import { useLanguage } from '../contexts/LanguageContext';
import { 
  LayoutDashboard, 
  Map as MapIcon, 
  TrendingUp, 
  Users, 
  Bus, 
  Settings, 
  ChevronRight, 
  DollarSign, 
  Fuel, 
  Star,
  ArrowUpRight,
  ArrowDownRight,
  Info,
  MapPin,
  Navigation,
  MessageSquare,
  X,
  CheckCircle
} from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';
import { collection, onSnapshot, query, where, addDoc, orderBy, doc, setDoc, getDoc } from 'firebase/firestore';
import { db, auth } from '../firebase';
import { Trip, Booking, Expense, Vehicle, UserProfile, Review, UserRole } from '../types';
import { handleFirestoreError, OperationType } from '../lib/firebase-utils';
import { useAuth } from '../contexts/AuthContext';
import LoadingSpinner from '../components/LoadingSpinner';
import { APIProvider, Map, AdvancedMarker, Pin, InfoWindow, useAdvancedMarkerRef, useMap } from '@vis.gl/react-google-maps';

const COLORS = ['#10b981', '#3b82f6', '#f59e0b', '#ef4444', '#8b5cf6'];

const GOOGLE_MAPS_API_KEY = process.env.GOOGLE_MAPS_PLATFORM_KEY || '';
const hasValidKey = Boolean(GOOGLE_MAPS_API_KEY) && GOOGLE_MAPS_API_KEY !== 'YOUR_API_KEY';

export default function OwnerPortal() {
  const { t } = useLanguage();
  const { user } = useAuth();
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<'dashboard' | 'tracking' | 'staff' | 'integrations' | 'analytics' | 'fleet'>('dashboard');
  const [trips, setTrips] = useState<Trip[]>([]);
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [staff, setStaff] = useState<UserProfile[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [isAddVehicleModalOpen, setIsAddVehicleModalOpen] = useState(false);
  const [isAddStaffModalOpen, setIsAddStaffModalOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [mapsApiKey, setMapsApiKey] = useState('');
  const [mapsApiKeyStatus, setMapsApiKeyStatus] = useState<'idle' | 'valid' | 'invalid'>('idle');
  const [isSavingMapsKey, setIsSavingMapsKey] = useState(false);
  const [isWhatsAppModalOpen, setIsWhatsAppModalOpen] = useState(false);
  const [whatsAppConfig, setWhatsAppConfig] = useState({
    phoneNumber: '',
    botName: 'Sawari AI',
    status: 'inactive' as 'active' | 'inactive'
  });
  const [activeMapsKey, setActiveMapsKey] = useState(GOOGLE_MAPS_API_KEY);
  const [hasValidMapsKey, setHasValidMapsKey] = useState(hasValidKey);

  const [newStaff, setNewStaff] = useState({
    name: '',
    email: '',
    role: 'driver' as UserRole,
    phoneNumber: ''
  });

  const [newVehicle, setNewVehicle] = useState({
    name: '',
    numberPlate: '',
    type: 'Hiace' as Vehicle['type'],
    capacity: 15,
    ownerId: user?.uid || ''
  });

  useEffect(() => {
    if (user) {
      setNewVehicle(prev => ({ ...prev, ownerId: user.uid }));
    }
  }, [user]);

  const handleAddVehicle = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await addDoc(collection(db, 'vehicles'), {
        ...newVehicle,
        ownerId: user?.uid || newVehicle.ownerId
      });
      setIsAddVehicleModalOpen(false);
      setNewVehicle({
        name: '',
        numberPlate: '',
        type: 'Hiace',
        capacity: 15,
        ownerId: user?.uid || ''
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'vehicles');
    }
  };

  const handleAddStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    const staffUid = `staff_${Date.now()}`;
    try {
      await setDoc(doc(db, 'users', staffUid), {
        ...newStaff,
        ownerId: user.uid,
        uid: staffUid,
        createdAt: new Date().toISOString()
      });
      setIsAddStaffModalOpen(false);
      setNewStaff({ name: '', email: '', role: 'driver', phoneNumber: '' });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `users/${staffUid}`);
    }
  };

  useEffect(() => {
    if (!user) return;

    const unsubscribeTrips = onSnapshot(collection(db, 'trips'), (snapshot) => {
      setTrips(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Trip)));
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'trips');
    });

    const unsubscribeVehicles = onSnapshot(
      query(collection(db, 'vehicles'), where('ownerId', '==', user.uid)),
      (snapshot) => {
        setVehicles(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as unknown as Vehicle)));
        setLoading(false);
      }, (error) => {
        handleFirestoreError(error, OperationType.LIST, 'vehicles');
      }
    );

    const unsubscribeStaff = onSnapshot(
      query(collection(db, 'users'), where('ownerId', '==', user.uid)),
      (snapshot) => {
        setStaff(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as unknown as UserProfile)));
      }, (error) => {
        handleFirestoreError(error, OperationType.LIST, 'users');
      }
    );

    const unsubscribeReviews = onSnapshot(
      query(collection(db, 'reviews'), orderBy('createdAt', 'desc')),
      (snapshot) => {
        setReviews(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as unknown as Review)));
      }, (error) => {
        handleFirestoreError(error, OperationType.LIST, 'reviews');
      }
    );

    const fetchMapsKey = async () => {
      try {
        const settingsDoc = await getDoc(doc(db, 'settings', 'google_maps'));
        if (settingsDoc.exists()) {
          const data = settingsDoc.data();
          setMapsApiKey(data.key || '');
          if (data.key) {
            validateKey(data.key);
          }
        }
      } catch (error) {
        handleFirestoreError(error, OperationType.GET, 'settings/google_maps');
      }
    };
    fetchMapsKey();

    return () => {
      unsubscribeTrips();
      unsubscribeVehicles();
      unsubscribeStaff();
      unsubscribeReviews();
    };
  }, [user]);

  const validateKey = (key: string) => {
    // Basic Google Maps API key validation: starts with AIza and is about 39 chars
    if (key.startsWith('AIza') && key.length >= 30) {
      setMapsApiKeyStatus('valid');
    } else if (key.length > 0) {
      setMapsApiKeyStatus('invalid');
    } else {
      setMapsApiKeyStatus('idle');
    }
  };

  const handleSaveMapsKey = async () => {
    if (!mapsApiKey) return;
    setIsSavingMapsKey(true);
    try {
      await setDoc(doc(db, 'settings', 'google_maps'), {
        key: mapsApiKey,
        updatedAt: new Date().toISOString(),
        updatedBy: user?.uid
      });
      validateKey(mapsApiKey);
      setActiveMapsKey(mapsApiKey);
      setHasValidMapsKey(Boolean(mapsApiKey) && mapsApiKey !== 'YOUR_API_KEY');
      alert("Google Maps API Key saved successfully!");
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'settings/google_maps');
    } finally {
      setIsSavingMapsKey(false);
    }
  };

  const handleSaveWhatsAppConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await setDoc(doc(db, 'settings', 'whatsapp'), {
        ...whatsAppConfig,
        updatedAt: new Date().toISOString()
      });
      setIsWhatsAppModalOpen(false);
      alert("WhatsApp AI Bot configuration saved!");
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'settings/whatsapp');
    }
  };

  const revenueData = [
    { name: 'Mon', amount: 45000 },
    { name: 'Tue', amount: 52000 },
    { name: 'Wed', amount: 48000 },
    { name: 'Thu', amount: 61000 },
    { name: 'Fri', amount: 55000 },
    { name: 'Sat', amount: 72000 },
    { name: 'Sun', amount: 68000 },
  ];

  const expenseBreakdown = [
    { name: 'Fuel', value: 45 },
    { name: 'Toll', value: 15 },
    { name: 'Maintenance', value: 25 },
    { name: 'Staff', value: 15 },
  ];

  const capacityDistribution = [
    { name: '< 15', value: vehicles.filter(v => v.capacity < 15).length },
    { name: '15-25', value: vehicles.filter(v => v.capacity >= 15 && v.capacity <= 25).length },
    { name: '> 25', value: vehicles.filter(v => v.capacity > 25).length },
  ];

  if (loading) {
    return <LoadingSpinner fullScreen />;
  }

  return (
    <div className="flex bg-slate-50 min-h-screen">
      {/* Mobile Sidebar Toggle */}
      <button 
        onClick={() => setIsSidebarOpen(!isSidebarOpen)}
        className="lg:hidden fixed bottom-6 right-6 z-[60] bg-slate-900 text-white p-4 rounded-full shadow-2xl"
      >
        {isSidebarOpen ? <X size={24} /> : <LayoutDashboard size={24} />}
      </button>

      {/* Sidebar */}
      <aside className={`
        fixed inset-y-0 left-0 z-50 w-64 bg-slate-900 text-white flex flex-col transition-transform duration-300 lg:translate-x-0 lg:static lg:h-[calc(100vh-64px)] lg:top-16
        ${isSidebarOpen ? 'translate-x-0' : '-translate-x-full'}
      `}>
        <div className="p-8">
          <h1 className="text-2xl font-black tracking-tighter flex items-center gap-2">
            <Bus className="text-emerald-500" />
            Sawari
          </h1>
          <p className="text-[10px] text-slate-500 uppercase tracking-widest mt-1 font-bold">Owner Portal</p>
        </div>

        <nav className="flex-1 px-4 space-y-2">
          <NavItem 
            icon={<LayoutDashboard size={20} />} 
            label="Dashboard" 
            active={activeTab === 'dashboard'} 
            onClick={() => { setActiveTab('dashboard'); setIsSidebarOpen(false); }}
          />
          <NavItem 
            icon={<MapIcon size={20} />} 
            label="Live Tracking" 
            active={activeTab === 'tracking'} 
            onClick={() => { setActiveTab('tracking'); setIsSidebarOpen(false); }}
          />
          <NavItem 
            icon={<TrendingUp size={20} />} 
            label="Analytics" 
            active={activeTab === 'analytics'}
            onClick={() => { setActiveTab('analytics'); setIsSidebarOpen(false); }}
          />
          <NavItem 
            icon={<Bus size={20} />} 
            label="Fleet Management" 
            active={activeTab === 'fleet'}
            onClick={() => { setActiveTab('fleet'); setIsSidebarOpen(false); }}
          />
          <NavItem 
            icon={<Users size={20} />} 
            label="Staff Management" 
            active={activeTab === 'staff'}
            onClick={() => { setActiveTab('staff'); setIsSidebarOpen(false); }}
          />
          <NavItem 
            icon={<MessageSquare size={20} />} 
            label="Integrations" 
            active={activeTab === 'integrations'}
            onClick={() => { setActiveTab('integrations'); setIsSidebarOpen(false); }}
          />
          <NavItem icon={<Settings size={20} />} label="Settings" />
        </nav>

        <div className="p-6 border-t border-slate-800">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-emerald-500 rounded-full flex items-center justify-center font-bold">S</div>
            <div>
              <p className="text-sm font-bold">Saleem Magsi</p>
              <p className="text-[10px] text-slate-500">Administrator</p>
            </div>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col h-[calc(100vh-64px)] overflow-hidden">
        {activeTab === 'dashboard' ? (
          <div className="flex-1 p-6 lg:p-10 overflow-y-auto">
            <header className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-10">
              <div>
                <h2 className="text-2xl lg:text-3xl font-bold text-slate-900">Dashboard Overview</h2>
                <p className="text-slate-500">Welcome back, here's what's happening today.</p>
              </div>
              <div className="flex flex-wrap gap-4">
                <button className="bg-white px-6 py-3 rounded-2xl shadow-sm border border-slate-200 font-bold text-sm hover:bg-slate-50 transition-all">
                  Download Report
                </button>
                <button 
                  onClick={() => setIsAddVehicleModalOpen(true)}
                  className="bg-emerald-600 text-white px-6 py-3 rounded-2xl shadow-lg shadow-emerald-200 font-bold text-sm hover:bg-emerald-700 transition-all"
                >
                  Add New Vehicle
                </button>
              </div>
            </header>

            {isAddVehicleModalOpen && (
              <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-50 flex items-center justify-center p-6">
                <motion.div 
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="bg-white w-full max-w-md rounded-[2.5rem] shadow-2xl overflow-hidden"
                >
                  <div className="p-8 border-b border-slate-100 flex justify-between items-center">
                    <h3 className="text-xl font-bold text-slate-900">Add New Vehicle</h3>
                    <button onClick={() => setIsAddVehicleModalOpen(false)} className="text-slate-400 hover:text-slate-600 transition-all">
                      <X size={24} />
                    </button>
                  </div>
                  <form onSubmit={handleAddVehicle} className="p-8 space-y-6">
                    <div className="space-y-2">
                      <label className="text-xs font-bold text-slate-400 uppercase tracking-widest">Vehicle Name</label>
                      <input 
                        type="text" 
                        required
                        className="w-full bg-slate-50 border-none rounded-2xl px-6 py-4 text-sm focus:ring-2 focus:ring-emerald-500"
                        placeholder="e.g. Al-Harmain Express #786"
                        value={newVehicle.name}
                        onChange={e => setNewVehicle({...newVehicle, name: e.target.value})}
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <label className="text-xs font-bold text-slate-400 uppercase tracking-widest">Number Plate</label>
                        <input 
                          type="text" 
                          required
                          className="w-full bg-slate-50 border-none rounded-2xl px-6 py-4 text-sm focus:ring-2 focus:ring-emerald-500"
                          placeholder="LES-1234"
                          value={newVehicle.numberPlate}
                          onChange={e => setNewVehicle({...newVehicle, numberPlate: e.target.value})}
                        />
                      </div>
                      <div className="space-y-2">
                        <label className="text-xs font-bold text-slate-400 uppercase tracking-widest">Type</label>
                        <select 
                          className="w-full bg-slate-50 border-none rounded-2xl px-6 py-4 text-sm focus:ring-2 focus:ring-emerald-500"
                          value={newVehicle.type}
                          onChange={e => setNewVehicle({...newVehicle, type: e.target.value as Vehicle['type']})}
                        >
                          <option value="Hiace">Hiace</option>
                          <option value="Daewoo">Daewoo</option>
                          <option value="Coaster">Coaster</option>
                        </select>
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <label className="text-xs font-bold text-slate-400 uppercase tracking-widest">Capacity</label>
                        <input 
                          type="number" 
                          required
                          min="1"
                          className="w-full bg-slate-50 border-none rounded-2xl px-6 py-4 text-sm focus:ring-2 focus:ring-emerald-500"
                          value={newVehicle.capacity}
                          onChange={e => setNewVehicle({...newVehicle, capacity: parseInt(e.target.value)})}
                        />
                      </div>
                      <div className="space-y-2">
                        <label className="text-xs font-bold text-slate-400 uppercase tracking-widest">Owner ID</label>
                        <input 
                          type="text" 
                          readOnly
                          className="w-full bg-slate-100 border-none rounded-2xl px-6 py-4 text-sm text-slate-400"
                          value={newVehicle.ownerId}
                        />
                      </div>
                    </div>
                    <button 
                      type="submit"
                      className="w-full bg-emerald-600 text-white py-4 rounded-2xl font-bold shadow-lg shadow-emerald-200 hover:bg-emerald-700 transition-all"
                    >
                      Create Vehicle
                    </button>
                  </form>
                </motion.div>
              </div>
            )}

            {/* Stats Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 mb-10">
              <StatCard 
                icon={<DollarSign className="text-emerald-600" />} 
                label="Total Revenue" 
                value="Rs. 1.2M" 
                trend="+12.5%" 
                up 
              />
              <StatCard 
                icon={<Users className="text-blue-600" />} 
                label="Total Bookings" 
                value="4,285" 
                trend="+8.2%" 
                up 
              />
              <StatCard 
                icon={<Fuel className="text-orange-600" />} 
                label="Fuel Expense" 
                value="Rs. 245K" 
                trend="-2.4%" 
                up={false} 
              />
              <StatCard 
                icon={<Star className="text-yellow-600" />} 
                label="Feedback Score" 
                value={`${(reviews.reduce((acc, r) => acc + r.rating, 0) / (reviews.length || 1)).toFixed(1)}/5.0`} 
                trend={`(${reviews.length} reviews)`} 
                up 
              />
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 mb-10">
              {/* Revenue Chart */}
              <div className="lg:col-span-2 bg-white p-6 lg:p-8 rounded-[2.5rem] shadow-sm border border-slate-100">
                <h3 className="text-lg font-bold mb-8">Weekly Revenue Trend</h3>
                <div className="h-80">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={revenueData}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                      <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: '#94a3b8', fontSize: 12 }} />
                      <YAxis axisLine={false} tickLine={false} tick={{ fill: '#94a3b8', fontSize: 12 }} />
                      <Tooltip 
                        cursor={{ fill: '#f8fafc' }}
                        contentStyle={{ borderRadius: '16px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }}
                      />
                      <Bar dataKey="amount" fill="#10b981" radius={[8, 8, 0, 0]} barSize={40} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Recent Reviews */}
              <div className="bg-white p-8 rounded-[2.5rem] shadow-sm border border-slate-100 overflow-hidden flex flex-col">
                <h3 className="text-lg font-bold mb-6">Recent Reviews</h3>
                <div className="flex-1 overflow-y-auto space-y-4 pr-2">
                  {reviews.length > 0 ? reviews.map((review, i) => (
                    <div key={i} className="bg-slate-50 p-4 rounded-2xl border border-slate-100">
                      <div className="flex justify-between items-center mb-2">
                        <div className="flex gap-1">
                          {[...Array(5)].map((_, j) => (
                            <Star key={j} size={12} className={j < review.rating ? 'fill-yellow-400 text-yellow-400' : 'text-slate-200'} />
                          ))}
                        </div>
                        <span className="text-[10px] text-slate-400">
                          {review.createdAt?.toDate ? review.createdAt.toDate().toLocaleDateString() : new Date(review.createdAt).toLocaleDateString()}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 line-clamp-2 italic">"{review.comment}"</p>
                    </div>
                  )) : (
                    <p className="text-center text-slate-400 text-sm py-10">No reviews yet.</p>
                  )}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 mb-10">
              {/* Capacity Distribution Chart */}
              <div className="bg-white p-8 rounded-[2.5rem] shadow-sm border border-slate-100">
                <h3 className="text-lg font-bold mb-8">Vehicle Capacity Distribution</h3>
                {vehicles.length > 0 ? (
                  <>
                    <div className="h-64">
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                            data={capacityDistribution}
                            cx="50%"
                            cy="50%"
                            innerRadius={60}
                            outerRadius={80}
                            paddingAngle={5}
                            dataKey="value"
                          >
                            {capacityDistribution.map((entry, index) => (
                              <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                            ))}
                          </Pie>
                          <Tooltip 
                            contentStyle={{ borderRadius: '16px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }}
                          />
                        </PieChart>
                      </ResponsiveContainer>
                    </div>
                    <div className="flex flex-wrap justify-center gap-4 mt-4">
                      {capacityDistribution.map((entry, index) => (
                        <div key={index} className="flex items-center gap-2">
                          <div className="w-3 h-3 rounded-full" style={{ backgroundColor: COLORS[index % COLORS.length] }} />
                          <span className="text-xs text-slate-500 font-medium">{entry.name}: {entry.value}</span>
                        </div>
                      ))}
                    </div>
                  </>
                ) : (
                  <div className="h-64 flex items-center justify-center text-slate-400 text-sm">
                    No vehicles registered yet.
                  </div>
                )}
              </div>

              {/* Expense Breakdown (Placeholder for future real data) */}
              <div className="lg:col-span-2 bg-white p-8 rounded-[2.5rem] shadow-sm border border-slate-100">
                <h3 className="text-lg font-bold mb-8">Expense Breakdown</h3>
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={expenseBreakdown} layout="vertical">
                      <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#f1f5f9" />
                      <XAxis type="number" axisLine={false} tickLine={false} tick={{ fill: '#94a3b8', fontSize: 12 }} />
                      <YAxis dataKey="name" type="category" axisLine={false} tickLine={false} tick={{ fill: '#94a3b8', fontSize: 12 }} />
                      <Tooltip 
                        cursor={{ fill: '#f8fafc' }}
                        contentStyle={{ borderRadius: '16px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }}
                      />
                      <Bar dataKey="value" fill="#3b82f6" radius={[0, 8, 8, 0]} barSize={30} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>

            {/* Live Fleet Status */}
            <section className="bg-white p-8 rounded-[2.5rem] shadow-sm border border-slate-100">
              <div className="flex justify-between items-center mb-8">
                <h3 className="text-lg font-bold">Live Fleet Status</h3>
                <button 
                  onClick={() => setActiveTab('tracking')}
                  className="text-emerald-600 text-sm font-bold flex items-center gap-1"
                >
                  View All <ChevronRight size={16} />
                </button>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="text-left text-xs font-bold text-slate-400 uppercase tracking-widest border-b border-slate-50">
                      <th className="pb-4 px-4">Vehicle</th>
                      <th className="pb-4 px-4">Route</th>
                      <th className="pb-4 px-4">Status</th>
                      <th className="pb-4 px-4">Occupancy</th>
                      <th className="pb-4 px-4">Location</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-50">
                    {trips.filter(t => t.status === 'ongoing').map(trip => {
                      const vehicle = vehicles.find(v => v.id === trip.vehicleId);
                      return (
                        <FleetRow 
                          key={trip.id}
                          name={vehicle?.name || 'Unknown Vehicle'} 
                          route={`${trip.source} - ${trip.destination}`} 
                          status={trip.status === 'ongoing' ? 'On Time' : 'Delayed'} 
                          occupancy="12/15" 
                          location={trip.currentStop || 'In Transit'} 
                          statusColor="text-emerald-500 bg-emerald-50"
                        />
                      );
                    })}
                    {/* Fallback mock if no live trips */}
                    {trips.filter(t => t.status === 'ongoing').length === 0 && (
                      <FleetRow 
                        name="Al-Harmain Express #786" 
                        route="Lahore - Multan" 
                        status="On Time" 
                        occupancy="12/15" 
                        location="Sahiwal Bypass" 
                        statusColor="text-emerald-500 bg-emerald-50"
                      />
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        ) : activeTab === 'tracking' ? (
          <div className="flex-1 flex flex-col">
            <header className="p-8 bg-white border-b border-slate-200 flex justify-between items-center">
              <div>
                <h2 className="text-2xl font-bold text-slate-900">Live Fleet Tracking</h2>
                <p className="text-sm text-slate-500">Real-time GPS locations of all active vehicles.</p>
              </div>
              <div className="flex gap-2">
                <div className="flex items-center gap-2 bg-emerald-50 px-4 py-2 rounded-full border border-emerald-100">
                  <div className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse" />
                  <span className="text-xs font-bold text-emerald-700">{trips.filter(t => t.status === 'ongoing').length} Active Trips</span>
                </div>
              </div>
            </header>
            <div className="flex-1 relative">
              <APIProvider apiKey={activeMapsKey} version="weekly">
                <LiveTracking trips={trips} vehicles={vehicles} hasValidMapsKey={hasValidMapsKey} />
              </APIProvider>
            </div>
          </div>
        ) : activeTab === 'analytics' ? (
          <div className="flex-1 p-6 lg:p-10 overflow-y-auto">
            <header className="mb-10">
              <h2 className="text-3xl font-bold text-slate-900">Advanced Analytics</h2>
              <p className="text-slate-500">In-depth performance metrics for your fleet.</p>
            </header>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 mb-10">
              <div className="bg-white p-8 rounded-[2.5rem] shadow-sm border border-slate-100">
                <h3 className="text-lg font-bold mb-8">Monthly Revenue vs Expenses</h3>
                <div className="h-80">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={revenueData}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                      <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: '#94a3b8', fontSize: 12 }} />
                      <YAxis axisLine={false} tickLine={false} tick={{ fill: '#94a3b8', fontSize: 12 }} />
                      <Tooltip 
                        cursor={{ fill: '#f8fafc' }}
                        contentStyle={{ borderRadius: '16px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }}
                      />
                      <Bar dataKey="amount" fill="#10b981" radius={[8, 8, 0, 0]} barSize={40} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="bg-white p-8 rounded-[2.5rem] shadow-sm border border-slate-100">
                <h3 className="text-lg font-bold mb-8">Trip Occupancy Rate</h3>
                <div className="h-80">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={[
                          { name: 'Full', value: 45 },
                          { name: 'Half', value: 35 },
                          { name: 'Low', value: 20 },
                        ]}
                        cx="50%"
                        cy="50%"
                        innerRadius={60}
                        outerRadius={100}
                        paddingAngle={5}
                        dataKey="value"
                      >
                        {COLORS.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>
          </div>
        ) : activeTab === 'fleet' ? (
          <div className="flex-1 p-6 lg:p-10 overflow-y-auto">
            <header className="flex justify-between items-center mb-10">
              <div>
                <h2 className="text-3xl font-bold text-slate-900">Fleet Management</h2>
                <p className="text-slate-500">Manage your vehicles and their maintenance.</p>
              </div>
              <button 
                onClick={() => setIsAddVehicleModalOpen(true)}
                className="bg-emerald-600 text-white px-6 py-3 rounded-2xl shadow-lg shadow-emerald-200 font-bold text-sm hover:bg-emerald-700 transition-all"
              >
                Add New Vehicle
              </button>
            </header>

            {isAddVehicleModalOpen && (
              <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-50 flex items-center justify-center p-6">
                <motion.div 
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="bg-white w-full max-w-md rounded-[2.5rem] shadow-2xl overflow-hidden"
                >
                  <div className="p-8 border-b border-slate-100 flex justify-between items-center">
                    <h3 className="text-xl font-bold text-slate-900">Add New Vehicle</h3>
                    <button onClick={() => setIsAddVehicleModalOpen(false)} className="text-slate-400 hover:text-slate-600 transition-all">
                      <X size={24} />
                    </button>
                  </div>
                  <form onSubmit={handleAddVehicle} className="p-8 space-y-6">
                    <div className="space-y-2">
                      <label className="text-xs font-bold text-slate-400 uppercase tracking-widest">Vehicle Name</label>
                      <input 
                        type="text" 
                        required
                        className="w-full bg-slate-50 border-none rounded-2xl px-6 py-4 text-sm focus:ring-2 focus:ring-emerald-500"
                        placeholder="Super Express 1"
                        value={newVehicle.name}
                        onChange={e => setNewVehicle({...newVehicle, name: e.target.value})}
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <label className="text-xs font-bold text-slate-400 uppercase tracking-widest">Number Plate</label>
                        <input 
                          type="text" 
                          required
                          className="w-full bg-slate-50 border-none rounded-2xl px-6 py-4 text-sm focus:ring-2 focus:ring-emerald-500"
                          placeholder="LEC-1234"
                          value={newVehicle.numberPlate}
                          onChange={e => setNewVehicle({...newVehicle, numberPlate: e.target.value})}
                        />
                      </div>
                      <div className="space-y-2">
                        <label className="text-xs font-bold text-slate-400 uppercase tracking-widest">Capacity</label>
                        <input 
                          type="number" 
                          required
                          className="w-full bg-slate-50 border-none rounded-2xl px-6 py-4 text-sm focus:ring-2 focus:ring-emerald-500"
                          value={newVehicle.capacity}
                          onChange={e => setNewVehicle({...newVehicle, capacity: parseInt(e.target.value)})}
                        />
                      </div>
                    </div>
                    <div className="space-y-2">
                      <label className="text-xs font-bold text-slate-400 uppercase tracking-widest">Vehicle Type</label>
                      <select 
                        className="w-full bg-slate-50 border-none rounded-2xl px-6 py-4 text-sm focus:ring-2 focus:ring-emerald-500"
                        value={newVehicle.type}
                        onChange={e => setNewVehicle({...newVehicle, type: e.target.value as Vehicle['type']})}
                      >
                        <option value="Hiace">Hiace</option>
                        <option value="Daewoo">Daewoo</option>
                        <option value="Coaster">Coaster</option>
                      </select>
                    </div>
                    <button 
                      type="submit"
                      className="w-full bg-emerald-600 text-white py-4 rounded-2xl font-bold shadow-lg shadow-emerald-200 hover:bg-emerald-700 transition-all"
                    >
                      Add Vehicle
                    </button>
                  </form>
                </motion.div>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {vehicles.map((vehicle) => (
                <div key={vehicle.id} className="bg-white p-6 rounded-[2rem] shadow-sm border border-slate-100">
                  <div className="flex justify-between items-start mb-4">
                    <div className="w-12 h-12 bg-emerald-50 text-emerald-600 rounded-2xl flex items-center justify-center">
                      <Bus size={24} />
                    </div>
                    <span className="bg-slate-50 px-3 py-1 rounded-full text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                      {vehicle.type}
                    </span>
                  </div>
                  <h4 className="text-lg font-bold text-slate-900 mb-1">{vehicle.name}</h4>
                  <p className="text-xs text-slate-400 font-bold mb-4">{vehicle.numberPlate}</p>
                  
                  <div className="grid grid-cols-2 gap-4 pt-4 border-t border-slate-50">
                    <div>
                      <p className="text-[10px] text-slate-400 uppercase font-bold tracking-widest">Capacity</p>
                      <p className="text-sm font-bold text-slate-700">{vehicle.capacity} Seats</p>
                    </div>
                    <div>
                      <p className="text-[10px] text-slate-400 uppercase font-bold tracking-widest">Status</p>
                      <p className="text-sm font-bold text-emerald-600">Active</p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : activeTab === 'integrations' ? (
          <div className="flex-1 p-6 lg:p-10 overflow-y-auto">
            <header className="mb-10">
              <h2 className="text-3xl font-bold text-slate-900">AI & WhatsApp Integrations</h2>
              <p className="text-slate-500">Connect your fleet to AI bots for automated bookings.</p>
            </header>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              <div className="bg-white p-8 rounded-[2.5rem] shadow-sm border border-slate-100">
                <div className="w-16 h-16 bg-green-100 rounded-2xl flex items-center justify-center mb-6">
                  <MessageSquare className="text-green-600" size={32} />
                </div>
                <h3 className="text-xl font-bold mb-4">WhatsApp AI Bot</h3>
                <p className="text-slate-600 text-sm leading-relaxed mb-6">
                  Enable users to book seats and get trip details via WhatsApp even without internet.
                  Our AI bot handles queries and syncs data directly to your portal.
                </p>
                <div className="space-y-4">
                  <div className="flex items-center gap-3 text-sm font-medium text-slate-700">
                    <div className="w-2 h-2 bg-green-500 rounded-full" />
                    Offline Booking Support
                  </div>
                  <div className="flex items-center gap-3 text-sm font-medium text-slate-700">
                    <div className="w-2 h-2 bg-green-500 rounded-full" />
                    Automated Driver Updates
                  </div>
                  <div className="flex items-center gap-3 text-sm font-medium text-slate-700">
                    <div className="w-2 h-2 bg-green-500 rounded-full" />
                    AI-Powered Route Info
                  </div>
                </div>
                <button 
                  onClick={() => setIsWhatsAppModalOpen(true)}
                  className="w-full mt-8 bg-green-600 text-white py-4 rounded-2xl font-bold shadow-lg shadow-green-200 hover:bg-green-700 transition-all"
                >
                  Configure WhatsApp Bot
                </button>
              </div>

              <div className="bg-white p-8 rounded-[2.5rem] shadow-sm border border-slate-100">
                <div className="w-16 h-16 bg-blue-100 rounded-2xl flex items-center justify-center mb-6">
                  <MapIcon className="text-blue-600" size={32} />
                </div>
                <h3 className="text-xl font-bold mb-4">Google Maps Platform</h3>
                <p className="text-slate-600 text-sm leading-relaxed mb-6">
                  Configure your Google Maps API key to enable live fleet tracking and route visualization.
                </p>
                
                <div className="space-y-4">
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-slate-400 uppercase tracking-widest">API Key</label>
                    <div className="relative">
                      <input 
                        type="password" 
                        className={`w-full bg-slate-50 border-none rounded-2xl px-6 py-4 text-sm focus:ring-2 ${
                          mapsApiKeyStatus === 'valid' ? 'focus:ring-emerald-500' : 
                          mapsApiKeyStatus === 'invalid' ? 'focus:ring-red-500' : 'focus:ring-blue-500'
                        }`}
                        placeholder="AIza..."
                        value={mapsApiKey}
                        onChange={e => {
                          setMapsApiKey(e.target.value);
                          setMapsApiKeyStatus('idle');
                        }}
                      />
                      {mapsApiKeyStatus !== 'idle' && (
                        <div className={`absolute right-4 top-1/2 -translate-y-1/2 flex items-center gap-1 text-[10px] font-bold uppercase ${
                          mapsApiKeyStatus === 'valid' ? 'text-emerald-600' : 'text-red-600'
                        }`}>
                          {mapsApiKeyStatus === 'valid' ? (
                            <>
                              <CheckCircle size={12} /> Valid Format
                            </>
                          ) : (
                            <>
                              <X size={12} /> Invalid Format
                            </>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                  
                  <button 
                    onClick={handleSaveMapsKey}
                    disabled={isSavingMapsKey || !mapsApiKey}
                    className="w-full bg-blue-600 text-white py-4 rounded-2xl font-bold shadow-lg shadow-blue-200 hover:bg-blue-700 transition-all disabled:opacity-50 disabled:shadow-none"
                  >
                    {isSavingMapsKey ? 'Saving...' : 'Save API Key'}
                  </button>
                  
                  <div className="bg-blue-50 p-4 rounded-2xl border border-blue-100">
                    <div className="flex gap-3">
                      <Info size={16} className="text-blue-600 shrink-0 mt-0.5" />
                      <p className="text-[10px] text-blue-700 leading-relaxed">
                        Your API key is stored securely in your private database. Make sure it has <strong>Maps JavaScript API</strong> and <strong>Places API</strong> enabled in the Google Cloud Console.
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              <div className="bg-slate-900 text-white p-8 rounded-[2.5rem] shadow-xl">
                <h3 className="text-xl font-bold mb-6">Integration Guide</h3>
                <div className="space-y-6">
                  <div className="flex gap-4">
                    <div className="w-8 h-8 bg-white/10 rounded-full flex items-center justify-center text-xs font-bold">1</div>
                    <div>
                      <p className="font-bold text-sm">Connect WhatsApp Business API</p>
                      <p className="text-xs text-slate-400 mt-1">Link your official business number to our secure gateway.</p>
                    </div>
                  </div>
                  <div className="flex gap-4">
                    <div className="w-8 h-8 bg-white/10 rounded-full flex items-center justify-center text-xs font-bold">2</div>
                    <div>
                      <p className="font-bold text-sm">Train Your AI Bot</p>
                      <p className="text-xs text-slate-400 mt-1">Upload your routes and pricing to the AI training module.</p>
                    </div>
                  </div>
                  <div className="flex gap-4">
                    <div className="w-8 h-8 bg-white/10 rounded-full flex items-center justify-center text-xs font-bold">3</div>
                    <div>
                      <p className="font-bold text-sm">Go Live</p>
                      <p className="text-xs text-slate-400 mt-1">Users can now text "Book" to your number to start.</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="flex-1 p-10 overflow-y-auto">
            <header className="flex justify-between items-center mb-10">
              <div>
                <h2 className="text-3xl font-bold text-slate-900">Staff Management</h2>
                <p className="text-slate-500">Manage your drivers and kalindars.</p>
              </div>
              <button 
                onClick={() => setIsAddStaffModalOpen(true)}
                className="bg-emerald-600 text-white px-6 py-3 rounded-2xl shadow-lg shadow-emerald-200 font-bold text-sm hover:bg-emerald-700 transition-all"
              >
                Add New Staff
              </button>
            </header>

            {isAddStaffModalOpen && (
              <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-50 flex items-center justify-center p-6">
                <motion.div 
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="bg-white w-full max-w-md rounded-[2.5rem] shadow-2xl overflow-hidden"
                >
                  <div className="p-8 border-b border-slate-100 flex justify-between items-center">
                    <h3 className="text-xl font-bold text-slate-900">Add New Staff</h3>
                    <button onClick={() => setIsAddStaffModalOpen(false)} className="text-slate-400 hover:text-slate-600 transition-all">
                      <X size={24} />
                    </button>
                  </div>
                  <form onSubmit={handleAddStaff} className="p-8 space-y-6">
                    <div className="space-y-2">
                      <label className="text-xs font-bold text-slate-400 uppercase tracking-widest">Full Name</label>
                      <input 
                        type="text" 
                        required
                        className="w-full bg-slate-50 border-none rounded-2xl px-6 py-4 text-sm focus:ring-2 focus:ring-emerald-500"
                        placeholder="John Doe"
                        value={newStaff.name}
                        onChange={e => setNewStaff({...newStaff, name: e.target.value})}
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="text-xs font-bold text-slate-400 uppercase tracking-widest">Email Address</label>
                      <input 
                        type="email" 
                        required
                        className="w-full bg-slate-50 border-none rounded-2xl px-6 py-4 text-sm focus:ring-2 focus:ring-emerald-500"
                        placeholder="john@example.com"
                        value={newStaff.email}
                        onChange={e => setNewStaff({...newStaff, email: e.target.value})}
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <label className="text-xs font-bold text-slate-400 uppercase tracking-widest">Role</label>
                        <select 
                          className="w-full bg-slate-50 border-none rounded-2xl px-6 py-4 text-sm focus:ring-2 focus:ring-emerald-500"
                          value={newStaff.role}
                          onChange={e => setNewStaff({...newStaff, role: e.target.value as UserRole})}
                        >
                          <option value="driver">Driver</option>
                          <option value="kalindar">Kalindar</option>
                        </select>
                      </div>
                      <div className="space-y-2">
                        <label className="text-xs font-bold text-slate-400 uppercase tracking-widest">Phone Number</label>
                        <input 
                          type="tel" 
                          required
                          className="w-full bg-slate-50 border-none rounded-2xl px-6 py-4 text-sm focus:ring-2 focus:ring-emerald-500"
                          placeholder="+92 300 1234567"
                          value={newStaff.phoneNumber}
                          onChange={e => setNewStaff({...newStaff, phoneNumber: e.target.value})}
                        />
                      </div>
                    </div>
                    <button 
                      type="submit"
                      className="w-full bg-emerald-600 text-white py-4 rounded-2xl font-bold shadow-lg shadow-emerald-200 hover:bg-emerald-700 transition-all"
                    >
                      Add Staff Member
                    </button>
                  </form>
                </motion.div>
              </div>
            )}

            {isWhatsAppModalOpen && (
              <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-50 flex items-center justify-center p-6">
                <motion.div 
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="bg-white w-full max-w-md rounded-[2.5rem] shadow-2xl overflow-hidden"
                >
                  <div className="p-8 border-b border-slate-100 flex justify-between items-center">
                    <h3 className="text-xl font-bold text-slate-900">WhatsApp Bot Config</h3>
                    <button onClick={() => setIsWhatsAppModalOpen(false)} className="text-slate-400 hover:text-slate-600 transition-all">
                      <X size={24} />
                    </button>
                  </div>
                  <form onSubmit={handleSaveWhatsAppConfig} className="p-8 space-y-6">
                    <div className="space-y-2">
                      <label className="text-xs font-bold text-slate-400 uppercase tracking-widest">Business Phone Number</label>
                      <input 
                        type="tel" 
                        required
                        className="w-full bg-slate-50 border-none rounded-2xl px-6 py-4 text-sm focus:ring-2 focus:ring-green-500"
                        placeholder="+92 300 0000000"
                        value={whatsAppConfig.phoneNumber}
                        onChange={e => setWhatsAppConfig({...whatsAppConfig, phoneNumber: e.target.value})}
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="text-xs font-bold text-slate-400 uppercase tracking-widest">Bot Name</label>
                      <input 
                        type="text" 
                        required
                        className="w-full bg-slate-50 border-none rounded-2xl px-6 py-4 text-sm focus:ring-2 focus:ring-green-500"
                        placeholder="Sawari AI"
                        value={whatsAppConfig.botName}
                        onChange={e => setWhatsAppConfig({...whatsAppConfig, botName: e.target.value})}
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="text-xs font-bold text-slate-400 uppercase tracking-widest">Status</label>
                      <select 
                        className="w-full bg-slate-50 border-none rounded-2xl px-6 py-4 text-sm focus:ring-2 focus:ring-green-500"
                        value={whatsAppConfig.status}
                        onChange={e => setWhatsAppConfig({...whatsAppConfig, status: e.target.value as any})}
                      >
                        <option value="active">Active</option>
                        <option value="inactive">Inactive</option>
                      </select>
                    </div>
                    <button 
                      type="submit"
                      className="w-full bg-green-600 text-white py-4 rounded-2xl font-bold shadow-lg shadow-green-200 hover:bg-green-700 transition-all"
                    >
                      Save Configuration
                    </button>
                  </form>
                </motion.div>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {staff.map((member) => {
                const activeTrip = trips.find(t => 
                  t.status === 'ongoing' && 
                  (t.driverId === member.uid || t.kalindarId === member.uid)
                );
                
                const upcomingTrip = trips.find(t => 
                  t.status === 'scheduled' && 
                  (t.driverId === member.uid || t.kalindarId === member.uid) &&
                  (new Date(t.departureTime).getTime() - Date.now() < 3600000) &&
                  (new Date(t.departureTime).getTime() - Date.now() > 0)
                );

                const isBusy = !!activeTrip || !!upcomingTrip;
                const statusLabel = activeTrip ? 'On Trip' : upcomingTrip ? 'Busy Soon' : 'Available';

                return (
                  <div key={member.uid} className="bg-white p-6 rounded-[2rem] shadow-sm border border-slate-100 flex flex-col items-center text-center relative overflow-hidden">
                    <div className={`absolute top-4 right-4 px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-widest ${
                      isBusy ? 'bg-red-50 text-red-600' : 'bg-emerald-50 text-emerald-600'
                    }`}>
                      {statusLabel}
                    </div>

                    <div className={`w-20 h-20 rounded-full flex items-center justify-center text-2xl font-bold mb-4 ${member.role === 'driver' ? 'bg-blue-100 text-blue-600' : 'bg-orange-100 text-orange-600'}`}>
                      {member.name.charAt(0)}
                    </div>
                    <div className="flex items-center gap-2 mb-1">
                      <div className={`w-2 h-2 rounded-full ${isBusy ? 'bg-red-500 animate-pulse' : 'bg-emerald-500'}`} />
                      <h4 className="text-lg font-bold text-slate-900">{member.name}</h4>
                    </div>
                    <p className="text-xs text-slate-400 uppercase tracking-widest font-bold mb-4">{member.role}</p>
                    
                    {(activeTrip || upcomingTrip) && (
                      <div className="mb-4 bg-slate-50 px-4 py-2 rounded-xl border border-slate-100 w-full">
                        <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest mb-1">
                          {activeTrip ? 'Current Route' : 'Upcoming Route'}
                        </p>
                        <p className="text-xs font-bold text-slate-700">
                          {(activeTrip || upcomingTrip)?.source} → {(activeTrip || upcomingTrip)?.destination}
                        </p>
                        {upcomingTrip && !activeTrip && (
                          <p className="text-[9px] text-orange-600 mt-1 font-bold">
                            Starts at {new Date(upcomingTrip.departureTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </p>
                        )}
                      </div>
                    )}

                    <div className="w-full pt-4 border-t border-slate-50 space-y-2">
                      <p className="text-sm text-slate-600">{member.email}</p>
                      <p className="text-sm text-slate-600">{member.phoneNumber}</p>
                    </div>
                  </div>
                );
              })}
              {staff.length === 0 && (
                <div className="col-span-full text-center py-20 bg-white rounded-[2.5rem] border border-dashed border-slate-200">
                  <p className="text-slate-400">No staff members added yet.</p>
                </div>
              )}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

function LiveTracking({ trips, vehicles, hasValidMapsKey }: { trips: Trip[], vehicles: Vehicle[], hasValidMapsKey: boolean }) {
  const map = useMap();
  const activeTrips = trips.filter(t => t.status === 'ongoing');
  const [selectedTripId, setSelectedTripId] = useState<string | null>(null);
  const [mapCenter, setMapCenter] = useState({ lat: 31.5204, lng: 74.3587 });
  const [zoom, setZoom] = useState(7);

  const handleSelectTrip = (trip: Trip) => {
    setSelectedTripId(trip.id);
    if (trip.location && map) {
      map.panTo(trip.location);
      map.setZoom(12);
    } else if (trip.location) {
      setMapCenter(trip.location);
      setZoom(12);
    }
  };

  if (!hasValidMapsKey) {
    return (
      <div className="absolute inset-0 flex items-center justify-center bg-slate-100 p-10">
        <div className="max-w-md text-center bg-white p-10 rounded-[2.5rem] shadow-xl border border-slate-200">
          <Info className="mx-auto text-emerald-600 mb-4" size={48} />
          <h2 className="text-2xl font-bold text-slate-900 mb-4">Google Maps API Key Required</h2>
          <p className="text-slate-500 mb-6">To enable real-time tracking, please add your Google Maps Platform API key to the project secrets.</p>
          <div className="text-left bg-slate-50 p-6 rounded-2xl text-sm space-y-3">
            <p>1. Open <strong>Settings</strong> (⚙️) in top-right</p>
            <p>2. Go to <strong>Secrets</strong></p>
            <p>3. Add <code>GOOGLE_MAPS_PLATFORM_KEY</code></p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-full">
      {/* Trip List Sidebar */}
      <div className="w-80 bg-white border-r border-slate-200 overflow-y-auto p-6 space-y-4">
        <h3 className="text-sm font-bold text-slate-400 uppercase tracking-widest mb-4">Active Fleet</h3>
        {activeTrips.length > 0 ? (
          activeTrips.map(trip => {
            const vehicle = vehicles.find(v => v.id === trip.vehicleId);
            return (
              <button
                key={trip.id}
                onClick={() => handleSelectTrip(trip)}
                className={`w-full text-left p-4 rounded-2xl border transition-all ${
                  selectedTripId === trip.id 
                    ? 'border-emerald-500 bg-emerald-50 shadow-sm' 
                    : 'border-slate-100 hover:border-slate-200 hover:bg-slate-50'
                }`}
              >
                <div className="flex items-center gap-3 mb-2">
                  <div className="w-8 h-8 bg-emerald-100 text-emerald-600 rounded-lg flex items-center justify-center">
                    <Bus size={16} />
                  </div>
                  <div>
                    <p className="font-bold text-sm text-slate-900">{vehicle?.name || 'Unknown Vehicle'}</p>
                    <p className="text-[10px] text-slate-500">{vehicle?.numberPlate}</p>
                  </div>
                </div>
                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-[10px] text-slate-600">
                    <MapPin size={10} className="text-slate-400" />
                    <span>{trip.source} → {trip.destination}</span>
                  </div>
                  <div className="flex items-center gap-2 text-[10px] text-emerald-600 font-bold">
                    <Navigation size={10} />
                    <span>Next: {trip.nextStop}</span>
                  </div>
                </div>
              </button>
            );
          })
        ) : (
          <div className="text-center py-10">
            <p className="text-slate-400 text-sm italic">No active trips at the moment.</p>
          </div>
        )}
      </div>

      {/* Map Area */}
      <div className="flex-1 relative bg-slate-100">
        <Map
          defaultCenter={mapCenter}
          defaultZoom={zoom}
          gestureHandling={'greedy'}
          disableDefaultUI={true}
          mapId="DEMO_MAP_ID"
          internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
          style={{ width: '100%', height: '100%' }}
        >
          {activeTrips.map(trip => {
            const vehicle = vehicles.find(v => v.id === trip.vehicleId);
            const location = trip.location || { lat: 31.5204, lng: 74.3587 };
            return (
              <VehicleMarker 
                key={trip.id} 
                position={location} 
                title={vehicle?.name || 'Vehicle'} 
                trip={trip}
              />
            );
          })}
        </Map>
      </div>
    </div>
  );
}

interface VehicleMarkerProps {
  position: google.maps.LatLngLiteral;
  title: string;
  trip: Trip;
}

const VehicleMarker: React.FC<VehicleMarkerProps> = ({ position, title, trip }) => {
  const [markerRef, marker] = useAdvancedMarkerRef();
  const [open, setOpen] = useState(false);

  return (
    <>
      <AdvancedMarker
        ref={markerRef}
        position={position}
        onClick={() => setOpen(true)}
      >
        <div className="relative flex items-center justify-center">
          {/* Pulsing Road Ring */}
          <motion.div
            animate={{ 
              scale: [1, 1.5, 1],
              opacity: [0.3, 0.1, 0.3],
              rotate: 360
            }}
            transition={{ 
              duration: 4, 
              repeat: Infinity, 
              ease: "linear" 
            }}
            className="absolute w-12 h-12 border-2 border-dashed border-emerald-500/30 rounded-full"
          />
          
          {/* Inner Road Ring */}
          <div className="absolute w-10 h-10 border border-slate-200 rounded-full bg-white/10 backdrop-blur-[2px]" />

          {/* Vehicle Icon Container */}
          <motion.div 
            animate={{ y: [0, -2, 0] }}
            transition={{ duration: 1.5, repeat: Infinity, ease: "easeInOut" }}
            className="relative z-10 bg-emerald-600 p-2.5 rounded-2xl shadow-xl border-2 border-white transform hover:scale-110 transition-transform"
          >
            <Bus className="text-white" size={20} />
          </motion.div>

          {/* Label */}
          <div className="absolute -bottom-10 left-1/2 -translate-x-1/2 bg-slate-900/90 backdrop-blur-sm text-white text-[10px] font-bold px-3 py-1.5 rounded-full whitespace-nowrap shadow-xl border border-white/10">
            <div className="flex items-center gap-1.5">
              <div className="w-1.5 h-1.5 bg-emerald-400 rounded-full animate-pulse" />
              {title}
            </div>
          </div>
        </div>
      </AdvancedMarker>
      {open && (
        <InfoWindow anchor={marker} onCloseClick={() => setOpen(false)}>
          <div className="p-2 min-w-[200px]">
            <h4 className="font-bold text-slate-900 mb-1">{title}</h4>
            <p className="text-xs text-slate-500 mb-3">{trip.source} → {trip.destination}</p>
            <div className="space-y-2">
              <div className="flex justify-between text-[10px]">
                <span className="text-slate-400 uppercase font-bold tracking-widest">Current Stop</span>
                <span className="font-bold text-emerald-600">{trip.currentStop || 'N/A'}</span>
              </div>
              <div className="flex justify-between text-[10px]">
                <span className="text-slate-400 uppercase font-bold tracking-widest">Next Stop</span>
                <span className="font-bold text-yellow-600">{trip.nextStop || 'N/A'}</span>
              </div>
            </div>
            <button className="w-full mt-4 bg-slate-900 text-white py-2 rounded-lg text-[10px] font-bold">
              Contact Driver
            </button>
          </div>
        </InfoWindow>
      )}
    </>
  );
}

function NavItem({ icon, label, active = false, onClick }: { icon: React.ReactNode, label: string, active?: boolean, onClick?: () => void }) {
  return (
    <button 
      onClick={onClick}
      className={`w-full flex items-center gap-4 px-4 py-3 rounded-2xl transition-all ${
        active ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-900/40' : 'text-slate-400 hover:bg-slate-800 hover:text-white'
      }`}
    >
      {icon}
      <span className="font-bold text-sm">{label}</span>
    </button>
  );
}

function StatCard({ icon, label, value, trend, up }: { icon: React.ReactNode, label: string, value: string, trend: string, up: boolean }) {
  return (
    <div className="bg-white p-6 rounded-[2rem] shadow-sm border border-slate-100">
      <div className="flex justify-between items-start mb-4">
        <div className="bg-slate-50 p-3 rounded-2xl">{icon}</div>
        <div className={`flex items-center gap-1 text-xs font-bold ${up ? 'text-emerald-500' : 'text-red-500'}`}>
          {up ? <ArrowUpRight size={14} /> : <ArrowDownRight size={14} />}
          {trend}
        </div>
      </div>
      <p className="text-slate-500 text-xs font-medium mb-1">{label}</p>
      <p className="text-2xl font-black text-slate-900">{value}</p>
    </div>
  );
}

function FleetRow({ name, route, status, occupancy, location, statusColor }: any) {
  return (
    <tr className="group hover:bg-slate-50 transition-all">
      <td className="py-4 px-4">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 bg-slate-100 rounded-lg flex items-center justify-center text-slate-400">
            <Bus size={16} />
          </div>
          <span className="font-bold text-sm text-slate-900">{name}</span>
        </div>
      </td>
      <td className="py-4 px-4 text-sm text-slate-600">{route}</td>
      <td className="py-4 px-4">
        <span className={`px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-widest ${statusColor}`}>
          {status}
        </span>
      </td>
      <td className="py-4 px-4 text-sm font-bold text-slate-900">{occupancy}</td>
      <td className="py-4 px-4 text-sm text-slate-500">{location}</td>
    </tr>
  );
}
