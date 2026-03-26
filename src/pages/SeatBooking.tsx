import React, { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import { useParams, useNavigate } from 'react-router-dom';
import { useLanguage } from '../contexts/LanguageContext';
import { ChevronLeft, Info, CheckCircle2, User, Phone, Bus } from 'lucide-react';
import { doc, getDoc, collection, query, where, onSnapshot, addDoc, serverTimestamp } from 'firebase/firestore';
import { db, auth } from '../firebase';
import { Trip, Booking } from '../types';
import LoadingSpinner from '../components/LoadingSpinner';

enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId: string | undefined;
    email: string | null | undefined;
    emailVerified: boolean | undefined;
    isAnonymous: boolean | undefined;
    tenantId: string | null | undefined;
    providerInfo: {
      providerId: string;
      displayName: string | null;
      email: string | null;
      photoUrl: string | null;
    }[];
  }
}

function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo: auth.currentUser?.providerData.map(provider => ({
        providerId: provider.providerId,
        displayName: provider.displayName,
        email: provider.email,
        photoUrl: provider.photoURL
      })) || []
    },
    operationType,
    path
  }
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export default function SeatBooking() {
  const { tripId } = useParams();
  const { t } = useLanguage();
  const navigate = useNavigate();
  const [trip, setTrip] = useState<Trip | null>(null);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [selectedSeat, setSelectedSeat] = useState<number | null>(null);
  const [passengerName, setPassengerName] = useState('');
  const [passengerPhone, setPassengerPhone] = useState('');
  const [isBooking, setIsBooking] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);
  const [bookingError, setBookingError] = useState<string | null>(null);

  const SEAT_PRICE = 1200;
  const TOTAL_SEATS = 15; // Assuming Hiace for now

  useEffect(() => {
    if (!tripId) return;

    const fetchTrip = async () => {
      const tripDoc = await getDoc(doc(db, 'trips', tripId));
      if (tripDoc.exists()) {
        setTrip({ id: tripDoc.id, ...tripDoc.data() } as Trip);
      }
    };
    fetchTrip();

    const q = query(collection(db, 'bookings'), where('tripId', '==', tripId), where('status', '!=', 'cancelled'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      setBookings(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Booking)));
    }, (err) => {
      handleFirestoreError(err, OperationType.LIST, 'bookings');
    });

    return () => unsubscribe();
  }, [tripId]);

  const handleBooking = async () => {
    if (!tripId || selectedSeat === null || !passengerName || !passengerPhone || !trip) return;

    // Double check seat availability before proceeding
    if (isBooked(selectedSeat)) {
      setBookingError(t("This seat has just been booked. Please select another seat.", "یہ سیٹ ابھی بک ہو چکی ہے۔ براہ کرم دوسری سیٹ منتخب کریں۔"));
      return;
    }

    setBookingError(null);
    setIsBooking(true);
    try {
      await addDoc(collection(db, 'bookings'), {
        tripId,
        riderId: auth.currentUser?.uid || null,
        seatNumber: selectedSeat,
        passengerName,
        passengerPhone,
        status: 'confirmed',
        bookingType: 'app',
        price: SEAT_PRICE,
        createdAt: serverTimestamp()
      });

      // Hypothetical SMS Gateway Integration
      const sendSMS = async () => {
        const message = `SARWARI: Booking Confirmed! Seat #${selectedSeat}, Route: ${trip.source} to ${trip.destination}, Price: Rs. ${SEAT_PRICE}. Safe travels!`;
        console.log(`[SMS GATEWAY] Sending to ${passengerPhone}: ${message}`);
        
        // In a real app, you would call your SMS API here:
        // await fetch('https://api.sms-gateway.com/send', { method: 'POST', ... });
        
        return new Promise(resolve => setTimeout(resolve, 500)); // Simulate API delay
      };

      await sendSMS();
      setShowSuccess(true);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'bookings');
    } finally {
      setIsBooking(false);
    }
  };

  const isBooked = (seatNum: number) => bookings.some(b => b.seatNumber === seatNum);

  if (!trip) {
    return <LoadingSpinner fullScreen />;
  }

  if (showSuccess) {
    return (
      <div className="min-h-screen bg-emerald-600 flex items-center justify-center p-6 text-white text-center">
        <motion.div initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}>
          <CheckCircle2 className="w-24 h-24 mx-auto mb-6" />
          <h2 className="text-3xl font-bold mb-4">{t("Booking Confirmed!", "بکنگ کنفرم ہو گئی!")}</h2>
          <p className="opacity-90 mb-10">
            {t(
              `Seat #${selectedSeat} is reserved for you. You will receive an SMS shortly.`,
              `سیٹ نمبر ${selectedSeat} آپ کے لیے محفوظ کر لی گئی ہے۔ آپ کو جلد ہی ایس ایم ایس موصول ہو جائے گا۔`
            )}
          </p>
          <button
            onClick={() => navigate('/rider-home')}
            className="bg-white text-emerald-600 px-10 py-4 rounded-full font-bold shadow-xl"
          >
            {t("Back to Home", "ہوم پر واپس جائیں")}
          </button>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 pb-32">
      {/* Header */}
      <div className="bg-white p-6 flex items-center gap-4 sticky top-0 z-10 border-b border-slate-100">
        <button onClick={() => navigate(-1)} className="p-2 hover:bg-slate-100 rounded-full">
          <ChevronLeft />
        </button>
        <div>
          <h1 className="font-bold text-slate-900">{t("Select Seat", "سیٹ منتخب کریں")}</h1>
          <p className="text-xs text-slate-500">Toyota Hiace 15-seater</p>
        </div>
      </div>

      <div className="p-6 max-w-md mx-auto">
        {/* Legend */}
        <div className="flex justify-center gap-6 mb-10 text-xs font-medium">
          <div className="flex items-center gap-2">
            <div className="w-4 h-4 bg-red-500 rounded" />
            <span>{t("Booked", "بکڈ")}</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-4 h-4 bg-emerald-500 rounded" />
            <span>{t("Available", "خالی")}</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-4 h-4 bg-blue-500 rounded" />
            <span>{t("Selected", "منتخب")}</span>
          </div>
        </div>

        {/* Seat Map */}
        <div className="bg-white p-8 rounded-[3rem] shadow-xl border border-slate-100 mb-10">
          <div className="grid grid-cols-3 gap-6">
            {/* Driver Seat */}
            <div className="col-start-3 mb-8">
              <div className="w-12 h-12 bg-slate-200 rounded-lg flex items-center justify-center text-slate-400">
                <Bus size={20} />
              </div>
            </div>

            {/* Passenger Seats */}
            {[...Array(TOTAL_SEATS)].map((_, i) => {
              const seatNum = i + 1;
              const booked = isBooked(seatNum);
              const selected = selectedSeat === seatNum;

              return (
                <motion.button
                  key={seatNum}
                  whileTap={!booked ? { scale: 0.9 } : {}}
                  onClick={() => {
                    if (!booked) {
                      setSelectedSeat(seatNum);
                      setBookingError(null);
                    }
                  }}
                  className={`w-12 h-12 rounded-xl flex items-center justify-center font-bold text-sm transition-all ${
                    booked
                      ? 'bg-red-100 text-red-500 cursor-not-allowed'
                      : selected
                      ? 'bg-blue-500 text-white shadow-lg shadow-blue-200'
                      : 'bg-emerald-50 text-emerald-600 hover:bg-emerald-100'
                  }`}
                >
                  {seatNum}
                </motion.button>
              );
            })}
          </div>
        </div>

        {/* Passenger Info */}
        {selectedSeat !== null && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-white p-6 rounded-3xl shadow-lg border border-slate-100"
          >
            <h3 className="font-bold mb-4 text-slate-800">{t("Passenger Details", "مسافر کی تفصیلات")}</h3>
            <div className="space-y-4">
              <div className="relative">
                <User className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
                <input
                  type="text"
                  placeholder={t("Full Name", "پورا نام")}
                  className="w-full bg-slate-50 pl-12 pr-4 py-3 rounded-2xl focus:outline-none focus:ring-2 focus:ring-emerald-400"
                  value={passengerName}
                  onChange={(e) => setPassengerName(e.target.value)}
                />
              </div>
              <div className="relative">
                <Phone className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
                <input
                  type="tel"
                  placeholder={t("Phone Number", "فون نمبر")}
                  className="w-full bg-slate-50 pl-12 pr-4 py-3 rounded-2xl focus:outline-none focus:ring-2 focus:ring-emerald-400"
                  value={passengerPhone}
                  onChange={(e) => setPassengerPhone(e.target.value)}
                />
              </div>
            </div>
          </motion.div>
        )}
      </div>

      {/* Bottom Bar */}
      <div className="fixed bottom-0 left-0 w-full bg-white p-6 border-t border-slate-100 shadow-2xl z-20">
        <div className="max-w-md mx-auto">
          {bookingError && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="mb-4 p-3 bg-red-50 text-red-600 text-xs font-bold rounded-xl flex items-center gap-2 border border-red-100"
            >
              <Info size={14} />
              {bookingError}
            </motion.div>
          )}
          <div className="flex items-center justify-between gap-6">
            <div>
              <p className="text-xs text-slate-400 font-medium">{t("Total Price", "کل قیمت")}</p>
              <p className="text-2xl font-bold text-emerald-600">Rs. {selectedSeat ? SEAT_PRICE : 0}</p>
            </div>
            <button
              disabled={!selectedSeat || !passengerName || !passengerPhone || isBooking}
              onClick={handleBooking}
              className={`flex-1 py-4 rounded-2xl font-bold text-lg transition-all ${
                !selectedSeat || !passengerName || !passengerPhone || isBooking
                  ? 'bg-slate-100 text-slate-400 cursor-not-allowed'
                  : 'bg-emerald-600 text-white shadow-xl shadow-emerald-200 hover:bg-emerald-700'
              }`}
            >
              {isBooking ? t("Booking...", "بکنگ ہو رہی ہے...") : t("Confirm Booking", "بکنگ کنفرم کریں")}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
