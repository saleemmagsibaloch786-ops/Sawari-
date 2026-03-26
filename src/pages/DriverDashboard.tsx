import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { useNavigate } from 'react-router-dom';
import { useLanguage } from '../contexts/LanguageContext';
import { Bus, MapPin, Users, Plus, AlertCircle, CheckCircle2, DollarSign, ChevronRight, User, Star, MessageCircle } from 'lucide-react';
import { collection, query, where, onSnapshot, doc, updateDoc, orderBy, limit } from 'firebase/firestore';
import { db } from '../firebase';
import { Trip, Booking, Review, Notification } from '../types';
import LoadingSpinner from '../components/LoadingSpinner';
import { useAuth } from '../contexts/AuthContext';

export default function DriverDashboard() {
  const { t } = useLanguage();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [activeTrip, setActiveTrip] = useState<Trip | null>(null);
  const [passengers, setPassengers] = useState<Booking[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [showAlert, setShowAlert] = useState(false);
  const [activeNotification, setActiveNotification] = useState<Notification | null>(null);

  // Mock data for active trip if Firestore is empty
  const mockTrip: Trip = {
    id: 'trip1',
    vehicleId: 'v1',
    driverId: 'd1',
    kalindarId: 'k1',
    source: 'Lahore',
    destination: 'Multan',
    departureTime: new Date().toISOString(),
    status: 'ongoing',
    currentStop: 'Thokar Niaz Baig',
    nextStop: 'Sahiwal',
  };

  useEffect(() => {
    // In a real app, we'd query for the trip assigned to the current driver
    const q = query(collection(db, 'trips'), where('status', '==', 'ongoing'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const trips = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as unknown as Trip));
      setActiveTrip(trips.length > 0 ? trips[0] : mockTrip);
    });

    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (!activeTrip) return;
    const q = query(collection(db, 'bookings'), where('tripId', '==', activeTrip.id), where('status', '!=', 'cancelled'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      setPassengers(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as unknown as Booking)));
    });

    // Simulate a smart alert after 5 seconds
    const timer = setTimeout(() => setShowAlert(true), 5000);

    return () => {
      unsubscribe();
      clearTimeout(timer);
    };
  }, [activeTrip]);

  useEffect(() => {
    if (!user) return;
    const q = query(
      collection(db, 'reviews'),
      where('driverId', '==', user.uid),
      orderBy('createdAt', 'desc'),
      limit(10)
    );
    const unsubscribe = onSnapshot(q, (snapshot) => {
      setReviews(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as unknown as Review)));
    });
    return () => unsubscribe();
  }, [user]);

  useEffect(() => {
    if (!activeTrip || activeTrip.status !== 'ongoing') return;

    const updateLocation = () => {
      if (!user) return;
      if ('geolocation' in navigator) {
        navigator.geolocation.getCurrentPosition(
          async (position) => {
            const { latitude, longitude } = position.coords;
            try {
              // Only update if we have a real trip (not mock)
              if (activeTrip.id !== 'trip1') {
                await updateDoc(doc(db, 'trips', activeTrip.id), {
                  location: {
                    lat: latitude,
                    lng: longitude
                  }
                });
              }
            } catch (error) {
              console.error("Error updating location:", error);
            }
          },
          (error) => {
            console.error("Geolocation error:", error);
          },
          { enableHighAccuracy: true }
        );
      }
    };

    // Update location every 30 seconds
    const interval = setInterval(updateLocation, 30000);
    updateLocation(); // Initial update

    return () => clearInterval(interval);
  }, [activeTrip?.id, activeTrip?.status]);

  useEffect(() => {
    if (!user) return;
    const q = query(
      collection(db, 'notifications'),
      where('userId', '==', user.uid),
      where('read', '==', false),
      orderBy('createdAt', 'desc'),
      limit(1)
    );
    const unsubscribe = onSnapshot(q, (snapshot) => {
      if (!snapshot.empty) {
        const notif = { id: snapshot.docs[0].id, ...snapshot.docs[0].data() } as Notification;
        setActiveNotification(notif);
        setShowAlert(true);
      }
    });
    return () => unsubscribe();
  }, [user]);

  const handleBoarding = async (bookingId: string) => {
    if (!activeTrip) return;
    await updateDoc(doc(db, 'bookings', bookingId), {
      status: 'boarded'
    });
  };

  const handleDismissAlert = async () => {
    if (activeNotification) {
      await updateDoc(doc(db, 'notifications', activeNotification.id), {
        read: true
      });
    }
    setShowAlert(false);
    setActiveNotification(null);
  };

  if (!activeTrip) {
    return <LoadingSpinner fullScreen />;
  }

  return (
    <div className="min-h-screen bg-slate-900 text-white pb-32">
      {/* Trip Header */}
      <header className="bg-emerald-600 p-6 rounded-b-[2.5rem] shadow-xl">
        <div className="flex justify-between items-center mb-6">
          <div className="flex items-center gap-3">
            <button 
              onClick={() => navigate('/driver-profile')}
              className="bg-white/20 p-2 rounded-xl hover:bg-white/30 transition-all"
            >
              <User size={20} />
            </button>
            <h1 className="text-xl font-bold tracking-tighter">Sawari Driver</h1>
          </div>
          <button
            onClick={() => navigate('/expenses')}
            className="bg-white/20 px-4 py-2 rounded-full text-xs font-bold flex items-center gap-2"
          >
            <DollarSign size={14} />
            {t("Expenses", "اخراجات")}
          </button>
        </div>

        <div className="flex items-center justify-between gap-4">
          <div className="flex-1">
            <p className="text-xs opacity-70 mb-1">{t("Current Stop", "موجودہ اسٹاپ")}</p>
            <p className="text-lg font-bold">{activeTrip.currentStop}</p>
          </div>
          <div className="h-10 w-[2px] bg-white/20" />
          <div className="flex-1 text-right">
            <p className="text-xs opacity-70 mb-1">{t("Next Stop", "اگلا اسٹاپ")}</p>
            <p className="text-lg font-bold text-yellow-300">{activeTrip.nextStop}</p>
          </div>
        </div>
      </header>

      {/* Smart Alert */}
      <AnimatePresence>
        {showAlert && (
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="mx-6 mt-6 bg-yellow-400 text-slate-900 p-4 rounded-2xl flex items-center gap-4 shadow-lg shadow-yellow-400/20"
          >
            <div className="bg-white/30 p-2 rounded-full"><AlertCircle size={24} /></div>
            <div className="flex-1">
              <p className="font-bold text-sm">
                {activeNotification ? activeNotification.message : t(`Next Stop (${activeTrip.nextStop}): 3 passengers waiting!`, `اگلا اسٹاپ (${activeTrip.nextStop}): 3 سواریاں انتظار کر رہی ہیں!`)}
              </p>
            </div>
            <button onClick={handleDismissAlert} className="p-2"><CheckCircle2 size={20} /></button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Passenger List */}
      <section className="px-6 py-8">
        <div className="flex justify-between items-center mb-6">
          <h2 className="text-lg font-bold flex items-center gap-2">
            <Users className="text-emerald-500" size={20} />
            {t("Passenger List", "مسافروں کی فہرست")}
          </h2>
          <span className="bg-slate-800 px-3 py-1 rounded-full text-xs font-bold text-slate-400">
            {passengers.length} {t("Total", "کل")}
          </span>
        </div>

        <div className="space-y-4">
          {passengers.map((p) => (
            <div key={p.id} className="bg-slate-800/50 p-4 rounded-2xl border border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-4">
                <div className="w-10 h-10 bg-emerald-500/20 rounded-xl flex items-center justify-center text-emerald-500 font-bold">
                  {p.seatNumber}
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <p className="font-bold text-sm">{p.passengerName || t("Manual Booking", "مینول بکنگ")}</p>
                    {p.bookingType === 'whatsapp' && (
                      <MessageCircle size={12} className="text-green-500 fill-green-500/20" />
                    )}
                  </div>
                  <p className="text-[10px] text-slate-500">{p.passengerPhone}</p>
                </div>
              </div>
              
              {p.status === 'boarded' ? (
                <div className="flex items-center gap-1 text-emerald-500 text-xs font-bold">
                  <CheckCircle2 size={14} />
                  {t("Boarded", "سوار ہو گئے")}
                </div>
              ) : (
                <button
                  onClick={() => handleBoarding(p.id!)}
                  className="bg-emerald-600 text-white px-4 py-2 rounded-xl text-xs font-bold hover:bg-emerald-700 transition-all"
                >
                  {t("Board", "سوار کریں")}
                </button>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* Ratings & Reviews */}
      <section className="px-6 py-8">
        <div className="flex justify-between items-center mb-6">
          <h2 className="text-lg font-bold flex items-center gap-2">
            <Star className="text-yellow-400" size={20} />
            {t("Ratings & Reviews", "درجہ بندی اور ریویوز")}
          </h2>
          <div className="flex items-center gap-1 bg-yellow-400/10 text-yellow-400 px-3 py-1 rounded-full text-xs font-bold">
            <Star size={12} className="fill-yellow-400" />
            {(reviews.reduce((acc, r) => acc + r.rating, 0) / (reviews.length || 1)).toFixed(1)}
          </div>
        </div>

        <div className="space-y-4">
          {reviews.length > 0 ? reviews.map((review) => (
            <div key={review.id} className="bg-slate-800/30 p-4 rounded-2xl border border-slate-800/50">
              <div className="flex justify-between items-center mb-2">
                <div className="flex gap-0.5">
                  {[...Array(5)].map((_, i) => (
                    <Star key={i} size={10} className={i < review.rating ? 'fill-yellow-400 text-yellow-400' : 'text-slate-600'} />
                  ))}
                </div>
                <span className="text-[10px] text-slate-500">
                  {review.createdAt?.toDate ? review.createdAt.toDate().toLocaleDateString() : new Date(review.createdAt).toLocaleDateString()}
                </span>
              </div>
              <p className="text-xs text-slate-300 italic">"{review.comment}"</p>
            </div>
          )) : (
            <div className="text-center py-10 bg-slate-800/20 rounded-3xl border border-dashed border-slate-800">
              <p className="text-slate-500 text-sm">{t("No reviews yet", "ابھی تک کوئی ریویو نہیں ہے")}</p>
            </div>
          )}
        </div>
      </section>

      {/* Bottom Actions */}
      <div className="fixed bottom-0 left-0 w-full p-6 bg-slate-900/80 backdrop-blur-md border-t border-slate-800 flex gap-4">
        <button
          onClick={() => navigate(`/manual-booking/${activeTrip.id}`)}
          className="flex-1 bg-white text-slate-900 py-4 rounded-2xl font-bold flex items-center justify-center gap-2 shadow-xl"
        >
          <Plus size={20} />
          {t("New Manual Booking", "نئی مینول بکنگ")}
        </button>
      </div>
    </div>
  );
}
