import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { useNavigate } from 'react-router-dom';
import { useLanguage } from '../contexts/LanguageContext';
import { Bus, MapPin, Users, Plus, AlertCircle, CheckCircle2, DollarSign, ChevronRight, User, Star, MessageCircle, LogOut } from 'lucide-react';
import { collection, query, where, onSnapshot, doc, updateDoc, orderBy, limit, getDocs } from 'firebase/firestore';
import { db } from '../firebase';
import { Trip, Booking, Review, Notification } from '../types';
import LoadingSpinner from '../components/LoadingSpinner';
import { useAuth } from '../contexts/AuthContext';
import { handleFirestoreError, OperationType } from '../lib/firebase-utils';

export default function KalindarPortal() {
  const { t } = useLanguage();
  const navigate = useNavigate();
  const { user, signOut } = useAuth();
  const [activeTrip, setActiveTrip] = useState<Trip | null>(null);
  const [passengers, setPassengers] = useState<Booking[]>([]);
  const [showAlert, setShowAlert] = useState(false);
  const [activeNotification, setActiveNotification] = useState<Notification | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;

    // Find the trip where this user is the kalindar
    const q = query(collection(db, 'trips'), where('kalindarId', '==', user.uid), where('status', '==', 'ongoing'));
    const unsubscribeTrips = onSnapshot(q, (snapshot) => {
      if (!snapshot.empty) {
        setActiveTrip({ id: snapshot.docs[0].id, ...snapshot.docs[0].data() } as Trip);
      } else {
        setActiveTrip(null);
      }
      setLoading(false);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'trips');
    });

    return () => unsubscribeTrips();
  }, [user]);

  useEffect(() => {
    if (!activeTrip) return;

    const unsubscribeBookings = onSnapshot(
      query(collection(db, 'bookings'), where('tripId', '==', activeTrip.id)),
      (snapshot) => {
        setPassengers(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Booking)));
      }, (error) => {
        handleFirestoreError(error, OperationType.LIST, 'bookings');
      }
    );

    return () => unsubscribeBookings();
  }, [activeTrip]);

  useEffect(() => {
    if (!activeTrip || activeTrip.status !== 'ongoing') return;

    const updateLocation = () => {
      if (!user) return;
      if ('geolocation' in navigator) {
        navigator.geolocation.getCurrentPosition(
          async (position) => {
            const { latitude, longitude } = position.coords;
            try {
              await updateDoc(doc(db, 'trips', activeTrip.id), {
                location: {
                  lat: latitude,
                  lng: longitude
                }
              });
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
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'notifications');
    });
    return () => unsubscribe();
  }, [user]);

  const handleBoarding = async (bookingId: string) => {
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

  if (loading) return <LoadingSpinner fullScreen />;

  if (!activeTrip) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-6 text-center">
        <div className="bg-white p-8 rounded-[3rem] shadow-xl max-w-sm w-full">
          <div className="w-20 h-20 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto mb-6">
            <Bus size={40} />
          </div>
          <h2 className="text-2xl font-bold text-slate-900 mb-2">{t("No Active Trip", "کوئی فعال سفر نہیں")}</h2>
          <p className="text-slate-500 mb-8">{t("You are not currently assigned to any ongoing trip.", "آپ فی الحال کسی جاری سفر پر مامور نہیں ہیں۔")}</p>
          <button 
            onClick={() => signOut()}
            className="w-full bg-slate-900 text-white py-4 rounded-2xl font-bold flex items-center justify-center gap-2"
          >
            <LogOut size={20} />
            {t("Sign Out", "سائن آؤٹ")}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 pb-32">
      {/* Header */}
      <header className="bg-emerald-600 text-white p-6 rounded-b-[2.5rem] shadow-lg">
        <div className="flex justify-between items-center mb-6">
          <h1 className="text-2xl font-bold tracking-tighter">Sawari Kalindar</h1>
          <button onClick={() => signOut()} className="bg-white/20 p-2 rounded-xl">
            <LogOut size={20} />
          </button>
        </div>
        <div className="bg-white/10 p-4 rounded-2xl backdrop-blur-md">
          <div className="flex justify-between items-center">
            <div>
              <p className="text-xs opacity-70">{t("Route", "راستہ")}</p>
              <p className="font-bold">{activeTrip.source} → {activeTrip.destination}</p>
            </div>
            <button 
              onClick={() => navigate(`/manual-booking/${activeTrip.id}`)}
              className="bg-white text-emerald-600 px-4 py-2 rounded-xl text-xs font-bold shadow-md"
            >
              {t("New Booking", "نئی بکنگ")}
            </button>
          </div>
        </div>
      </header>

      {/* Alert */}
      <AnimatePresence>
        {showAlert && (
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="mx-6 mt-6 bg-yellow-400 text-slate-900 p-4 rounded-2xl flex items-center gap-4 shadow-lg"
          >
            <AlertCircle size={24} />
            <div className="flex-1">
              <p className="font-bold text-sm">{activeNotification?.message}</p>
            </div>
            <button onClick={handleDismissAlert} className="p-2"><CheckCircle2 size={20} /></button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Passenger List */}
      <section className="px-6 py-8">
        <h2 className="text-lg font-bold mb-6 flex items-center gap-2 text-slate-800">
          <Users className="text-emerald-500" size={20} />
          {t("Passenger List", "مسافروں کی فہرست")}
        </h2>

        <div className="space-y-4">
          {passengers.length === 0 ? (
            <div className="bg-white p-8 rounded-3xl text-center border border-slate-100">
              <p className="text-slate-400">{t("No passengers booked yet.", "ابھی تک کوئی بکنگ نہیں ہوئی۔")}</p>
            </div>
          ) : (
            passengers.map((p) => (
              <div key={p.id} className="bg-white p-4 rounded-2xl shadow-sm border border-slate-100 flex items-center justify-between">
                <div className="flex items-center gap-4">
                  <div className="w-10 h-10 bg-emerald-50 text-emerald-600 rounded-xl flex items-center justify-center font-bold">
                    {p.seatNumber}
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <p className="font-bold text-slate-900 text-sm">{p.passengerName}</p>
                      {p.bookingType === 'whatsapp' && (
                        <MessageCircle size={12} className="text-green-500 fill-green-500/10" />
                      )}
                    </div>
                    <p className="text-[10px] text-slate-500">{p.passengerPhone}</p>
                  </div>
                </div>
                
                {p.status === 'boarded' ? (
                  <div className="text-emerald-500 flex items-center gap-1 text-xs font-bold">
                    <CheckCircle2 size={14} />
                    {t("Boarded", "سوار")}
                  </div>
                ) : (
                  <button
                    onClick={() => handleBoarding(p.id)}
                    className="bg-emerald-600 text-white px-4 py-2 rounded-xl text-xs font-bold"
                  >
                    {t("Board", "سوار کریں")}
                  </button>
                )}
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  );
}
