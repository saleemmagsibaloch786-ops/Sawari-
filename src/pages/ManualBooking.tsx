import React, { useState, useEffect, useRef } from 'react';
import { motion } from 'motion/react';
import { useParams, useNavigate } from 'react-router-dom';
import { useLanguage } from '../contexts/LanguageContext';
import { ChevronLeft, Printer, CheckCircle2, User, Phone, Bus } from 'lucide-react';
import { collection, query, where, onSnapshot, addDoc, doc, getDoc } from 'firebase/firestore';
import { db, auth } from '../firebase';
import { Trip, Booking } from '../types';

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

export default function ManualBooking() {
  const { tripId } = useParams();
  const { t } = useLanguage();
  const navigate = useNavigate();
  const [trip, setTrip] = useState<Trip | null>(null);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [selectedSeat, setSelectedSeat] = useState<number | null>(null);
  const [passengerName, setPassengerName] = useState('');
  const [passengerPhone, setPassengerPhone] = useState('');
  const [isBooking, setIsBooking] = useState(false);
  const [showReceipt, setShowReceipt] = useState(false);

  const SEAT_PRICE = 1200;
  const TOTAL_SEATS = 15;

  useEffect(() => {
    if (!tripId) return;
    const fetchTrip = async () => {
      const tripDoc = await getDoc(doc(db, 'trips', tripId));
      if (tripDoc.exists()) setTrip({ id: tripDoc.id, ...tripDoc.data() } as Trip);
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
    if (!tripId || selectedSeat === null) return;
    setIsBooking(true);
    try {
      await addDoc(collection(db, 'bookings'), {
        tripId,
        seatNumber: selectedSeat,
        passengerName,
        passengerPhone,
        status: 'confirmed',
        bookingType: 'manual',
        price: SEAT_PRICE,
        createdAt: new Date().toISOString()
      });

      // Simulate SMS sending
      if (passengerPhone) {
        console.log(`Sending SMS to ${passengerPhone}: Your booking for seat #${selectedSeat} from ${trip?.source} to ${trip?.destination} is confirmed. Total: Rs. ${SEAT_PRICE}`);
      }

      setShowReceipt(true);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'bookings');
    } finally {
      setIsBooking(false);
    }
  };

  const isBooked = (seatNum: number) => bookings.some(b => b.seatNumber === seatNum);

  const printReceipt = () => {
    // Technical logic for Bluetooth thermal printer would go here
    // For now, we simulate the print command
    console.log("Connecting to Bluetooth Printer...");
    console.log("Printing Receipt: Sarwari App | Seat #" + selectedSeat);
    window.print();
  };

  if (showReceipt) {
    return (
      <div className="min-h-screen bg-slate-900 flex items-center justify-center p-6">
        <motion.div
          initial={{ scale: 0.9, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          className="bg-white text-slate-900 w-full max-w-sm p-8 rounded-[2rem] shadow-2xl"
        >
          <div className="text-center mb-8 border-b-2 border-dashed border-slate-200 pb-8">
            <h2 className="text-2xl font-black uppercase tracking-tighter mb-2">Sarwari App</h2>
            <p className="text-xs text-slate-400">{new Date().toLocaleString()}</p>
          </div>

          <div className="space-y-4 mb-8 font-mono text-sm">
            <div className="flex justify-between">
              <span>Bus #:</span>
              <span className="font-bold">#786</span>
            </div>
            <div className="flex justify-between">
              <span>Seat #:</span>
              <span className="font-bold text-xl">{selectedSeat}</span>
            </div>
            <div className="flex justify-between">
              <span>Route:</span>
              <span className="font-bold">{trip?.source} - {trip?.destination}</span>
            </div>
            <div className="flex justify-between border-t border-slate-100 pt-4">
              <span>Amount Paid:</span>
              <span className="font-bold text-emerald-600">Rs. {SEAT_PRICE}</span>
            </div>
          </div>

          <div className="text-center text-[10px] text-slate-400 mb-8">
            {t("Call 123 for complaints", "شکایات کے لیے 123 پر کال کریں")}
          </div>

          <div className="grid gap-4">
            <button
              onClick={printReceipt}
              className="bg-slate-900 text-white py-4 rounded-2xl font-bold flex items-center justify-center gap-2"
            >
              <Printer size={20} />
              {t("Print Receipt", "رسید پرنٹ کریں")}
            </button>
            <button
              onClick={() => navigate('/driver-dashboard')}
              className="bg-slate-100 text-slate-600 py-4 rounded-2xl font-bold"
            >
              {t("Done", "مکمل")}
            </button>
          </div>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-900 text-white pb-32">
      <div className="bg-slate-800 p-6 flex items-center gap-4 sticky top-0 z-10 border-b border-slate-700">
        <button onClick={() => navigate(-1)} className="p-2 hover:bg-slate-700 rounded-full">
          <ChevronLeft />
        </button>
        <h1 className="font-bold text-lg">{t("New Manual Booking", "نئی مینول بکنگ")}</h1>
      </div>

      <div className="p-6 max-w-md mx-auto">
        {/* Seat Map */}
        <div className="bg-slate-800/50 p-8 rounded-[3rem] border border-slate-800 mb-10">
          <div className="grid grid-cols-3 gap-6">
            <div className="col-start-3 mb-8">
              <div className="w-12 h-12 bg-slate-700 rounded-lg flex items-center justify-center text-slate-500">
                <Bus size={20} />
              </div>
            </div>

            {[...Array(TOTAL_SEATS)].map((_, i) => {
              const seatNum = i + 1;
              const booked = isBooked(seatNum);
              const selected = selectedSeat === seatNum;

              return (
                <button
                  key={seatNum}
                  onClick={() => !booked && setSelectedSeat(seatNum)}
                  className={`w-12 h-12 rounded-xl flex items-center justify-center font-bold text-sm transition-all ${
                    booked
                      ? 'bg-red-500/20 text-red-500 cursor-not-allowed'
                      : selected
                      ? 'bg-emerald-500 text-white shadow-lg shadow-emerald-500/20'
                      : 'bg-slate-700 text-slate-400 hover:bg-slate-600'
                  }`}
                >
                  {seatNum}
                </button>
              );
            })}
          </div>
        </div>

        {/* Passenger Info */}
        <div className="bg-slate-800/30 p-6 rounded-3xl border border-slate-800 space-y-4">
          <div className="relative">
            <User className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500" size={18} />
            <input
              type="text"
              placeholder={t("Passenger Name (Optional)", "مسافر کا نام (اختیاری)")}
              className="w-full bg-slate-800 pl-12 pr-4 py-3 rounded-2xl focus:outline-none focus:ring-2 focus:ring-emerald-500"
              value={passengerName}
              onChange={(e) => setPassengerName(e.target.value)}
            />
          </div>
          <div className="relative">
            <Phone className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500" size={18} />
            <input
              type="tel"
              placeholder={t("Phone Number", "فون نمبر")}
              className="w-full bg-slate-800 pl-12 pr-4 py-3 rounded-2xl focus:outline-none focus:ring-2 focus:ring-emerald-500"
              value={passengerPhone}
              onChange={(e) => setPassengerPhone(e.target.value)}
            />
          </div>
        </div>
      </div>

      <div className="fixed bottom-0 left-0 w-full p-6 bg-slate-900/80 backdrop-blur-md border-t border-slate-800">
        <button
          disabled={!selectedSeat || isBooking}
          onClick={handleBooking}
          className={`w-full py-5 rounded-3xl font-bold text-xl transition-all ${
            !selectedSeat || isBooking
              ? 'bg-slate-800 text-slate-600 cursor-not-allowed'
              : 'bg-emerald-600 text-white shadow-2xl shadow-emerald-900/40 hover:bg-emerald-700'
          }`}
        >
          {isBooking ? t("Booking...", "بکنگ ہو رہی ہے...") : t("Collect Fee & Print", "فیس وصول کریں اور پرنٹ کریں")}
        </button>
      </div>
    </div>
  );
}
