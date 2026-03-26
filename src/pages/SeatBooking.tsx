import React, { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import { useParams, useNavigate } from 'react-router-dom';
import { useLanguage } from '../contexts/LanguageContext';
import { ChevronLeft, Info, CheckCircle2, User, Phone, Bus, Armchair, CircleDot } from 'lucide-react';
import { doc, getDoc, collection, query, where, onSnapshot, addDoc, serverTimestamp, getDocs } from 'firebase/firestore';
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
  const [vehicle, setVehicle] = useState<any>(null);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [selectedSeat, setSelectedSeat] = useState<number | null>(null);
  const [passengerName, setPassengerName] = useState('');
  const [passengerPhone, setPassengerPhone] = useState('');
  const [isBooking, setIsBooking] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);
  const [bookingError, setBookingError] = useState<string | null>(null);

  const SEAT_PRICE = 1200;
  const totalSeats = vehicle?.capacity || 15;

  useEffect(() => {
    if (!tripId) return;

    const fetchTrip = async () => {
      const tripDoc = await getDoc(doc(db, 'trips', tripId));
      if (tripDoc.exists()) {
        const tripData = { id: tripDoc.id, ...tripDoc.data() } as Trip;
        setTrip(tripData);
        
        // Fetch vehicle details
        const vehicleDoc = await getDoc(doc(db, 'vehicles', tripData.vehicleId));
        if (vehicleDoc.exists()) {
          setVehicle(vehicleDoc.data());
        }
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
    setIsBooking(true);
    setBookingError(null);
    
    try {
      const q = query(
        collection(db, 'bookings'), 
        where('tripId', '==', tripId), 
        where('seatNumber', '==', selectedSeat),
        where('status', '!=', 'cancelled')
      );
      const snapshot = await getDocs(q);
      
      if (!snapshot.empty) {
        setBookingError(t("This seat has just been booked. Please select another seat.", "یہ سیٹ ابھی بک ہو چکی ہے۔ براہ کرم دوسری سیٹ منتخب کریں۔"));
        setIsBooking(false);
        return;
      }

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

  const Seat = ({ number, isDriver = false }: { number?: number, isDriver?: boolean }) => {
    if (isDriver) {
      return (
        <div className="flex flex-col items-center gap-1">
          <div className="w-12 h-12 bg-slate-800 rounded-xl flex items-center justify-center text-slate-400 border-2 border-slate-700 shadow-inner">
            <CircleDot size={24} strokeWidth={1.5} className="text-slate-500" />
          </div>
          <span className="text-[10px] font-bold text-slate-500 uppercase tracking-tighter">Driver</span>
        </div>
      );
    }

    if (!number) return <div className="w-12 h-12" />; // Aisle space

    const booked = isBooked(number);
    const selected = selectedSeat === number;

    return (
      <motion.button
        whileHover={!booked ? { scale: 1.05, y: -2 } : {}}
        whileTap={!booked ? { scale: 0.95 } : {}}
        onClick={() => {
          if (!booked) {
            setSelectedSeat(number);
            setBookingError(null);
          }
        }}
        className={`relative w-12 h-14 rounded-t-2xl rounded-b-lg flex flex-col items-center justify-center transition-all duration-300 ${
          booked
            ? 'bg-slate-200 text-slate-400 cursor-not-allowed border-b-4 border-slate-300'
            : selected
            ? 'bg-blue-600 text-white shadow-xl shadow-blue-200 border-b-4 border-blue-800 -translate-y-1'
            : 'bg-white text-slate-600 hover:bg-emerald-50 hover:text-emerald-600 border-2 border-slate-100 border-b-4 border-slate-200'
        }`}
      >
        <Armchair size={18} className={selected ? 'text-white' : booked ? 'text-slate-300' : 'text-slate-300'} />
        <span className="text-xs font-black mt-1">{number}</span>
        {booked && (
          <div className="absolute -top-1 -right-1 w-4 h-4 bg-red-500 rounded-full border-2 border-white flex items-center justify-center">
            <div className="w-1.5 h-1.5 bg-white rounded-full" />
          </div>
        )}
      </motion.button>
    );
  };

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

        {/* Seat Map Container */}
        <div className="relative bg-white pt-12 pb-10 px-6 rounded-[3.5rem] shadow-2xl border border-slate-100 mb-10 overflow-hidden">
          {/* Vehicle Front/Windshield */}
          <div className="absolute top-0 left-0 w-full h-10 bg-slate-800 flex items-center justify-center">
            <div className="w-40 h-1.5 bg-slate-600 rounded-full opacity-30" />
          </div>
          
          <div className="flex flex-col gap-6">
            {/* Front Row: Driver + 2 Passengers */}
            <div className={`grid ${vehicle?.type === 'Daewoo' ? 'grid-cols-5' : 'grid-cols-4'} gap-4 items-end`}>
              <Seat isDriver />
              <div /> {/* Aisle */}
              {vehicle?.type === 'Daewoo' ? (
                <>
                  <div />
                  <Seat number={1} />
                  <Seat number={2} />
                </>
              ) : (
                <>
                  <Seat number={1} />
                  <Seat number={2} />
                </>
              )}
            </div>

            {/* Main Cabin */}
            <div className="space-y-6">
              {vehicle?.type === 'Daewoo' ? (
                // Daewoo 2+2 layout
                [...Array(Math.ceil((totalSeats - 2) / 4))].map((_, rowIdx) => {
                  const startNum = 3 + rowIdx * 4;
                  return (
                    <div key={rowIdx} className="grid grid-cols-5 gap-4">
                      <Seat number={startNum <= totalSeats ? startNum : undefined} />
                      <Seat number={startNum + 1 <= totalSeats ? startNum + 1 : undefined} />
                      <div /> {/* Aisle */}
                      <Seat number={startNum + 2 <= totalSeats ? startNum + 2 : undefined} />
                      <Seat number={startNum + 3 <= totalSeats ? startNum + 3 : undefined} />
                    </div>
                  );
                })
              ) : (
                // Hiace/Coaster 2+1 layout
                [...Array(Math.ceil((totalSeats - 2) / 3))].map((_, rowIdx) => {
                  const startNum = 3 + rowIdx * 3;
                  if (startNum > totalSeats) return null;
                  
                  // Check if it's the last row and has 4 seats (common in Hiace)
                  const isLastRow = startNum + 3 > totalSeats;
                  if (isLastRow && totalSeats % 3 !== 0) {
                     // Special handling for back row if needed, but the current grid-cols-4 works
                  }

                  return (
                    <div key={rowIdx} className="grid grid-cols-4 gap-4">
                      <Seat number={startNum} />
                      <Seat number={startNum + 1 <= totalSeats ? startNum + 1 : undefined} />
                      <div /> {/* Aisle */}
                      <Seat number={startNum + 2 <= totalSeats ? startNum + 2 : undefined} />
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Floor Texture */}
          <div className="absolute inset-x-10 bottom-4 h-1 bg-slate-50 rounded-full opacity-50" />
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
