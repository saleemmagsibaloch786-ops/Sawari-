import React, { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import { useNavigate } from 'react-router-dom';
import { useLanguage } from '../contexts/LanguageContext';
import { useAuth } from '../contexts/AuthContext';
import { Search, MapPin, Bus, Phone, MessageSquare, Navigation, Clock, LogIn, Star, X, Info, Trash2, AlertCircle } from 'lucide-react';
import { collection, query, where, onSnapshot, orderBy, limit, doc, updateDoc, getDoc } from 'firebase/firestore';
import { db, auth } from '../firebase';
import { Trip, Booking, Vehicle } from '../types';
import LoadingSpinner from '../components/LoadingSpinner';
import ReviewModal from '../components/ReviewModal';
import { APIProvider, Map, AdvancedMarker, Pin, InfoWindow, useAdvancedMarkerRef, useMap } from '@vis.gl/react-google-maps';

const GOOGLE_MAPS_API_KEY_ENV = process.env.GOOGLE_MAPS_PLATFORM_KEY || '';
const hasValidKeyEnv = Boolean(GOOGLE_MAPS_API_KEY_ENV) && GOOGLE_MAPS_API_KEY_ENV !== 'YOUR_API_KEY';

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

export default function RiderHome() {
  const { t } = useLanguage();
  const navigate = useNavigate();
  const { user, loading: authLoading } = useAuth();
  const [mapsKey, setMapsKey] = useState<string | null>(null);
  const [sourceQuery, setSourceQuery] = useState('');
  const [destinationQuery, setDestinationQuery] = useState('');
  const [nearbyTrips, setNearbyTrips] = useState<Trip[]>([]);
  const [filteredTrips, setFilteredTrips] = useState<Trip[]>([]);
  const [recentBookings, setRecentBookings] = useState<Booking[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [selectedTripForReview, setSelectedTripForReview] = useState<{ id: string, driverId: string, details: string } | null>(null);
  const [trackingTripId, setTrackingTripId] = useState<string | null>(null);
  const [cancellingBookingId, setCancellingBookingId] = useState<string | null>(null);

  useEffect(() => {
    const fetchMapsKey = async () => {
      try {
        const docRef = doc(db, 'settings', 'google_maps');
        const docSnap = await getDoc(docRef);
        if (docSnap.exists()) {
          setMapsKey(docSnap.data().key);
        }
      } catch (err) {
        console.error("Error fetching maps key:", err);
      }
    };
    fetchMapsKey();
  }, []);

  const handleCancelBooking = async (bookingId: string) => {
    try {
      await updateDoc(doc(db, 'bookings', bookingId), {
        status: 'cancelled'
      });
      setCancellingBookingId(null);
    } catch (err) {
      console.error("Error cancelling booking:", err);
      setError(t("Failed to cancel booking. Please try again.", "بکنگ منسوخ کرنے میں ناکامی۔ دوبارہ کوشش کریں۔"));
    }
  };

  // Mock data for nearby trips if Firestore is empty
  const mockTrips: Trip[] = [
    {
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
    },
    {
      id: 'trip2',
      vehicleId: 'v2',
      driverId: 'd2',
      kalindarId: 'k2',
      source: 'Pindi',
      destination: 'Peshawar',
      departureTime: new Date().toISOString(),
      status: 'ongoing',
      currentStop: 'Faizabad',
      nextStop: 'Attock',
    }
  ];

  useEffect(() => {
    if (!user) {
      setNearbyTrips(mockTrips);
      return;
    }

    const q = query(collection(db, 'trips'), where('status', '==', 'ongoing'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const trips = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as unknown as Trip));
      setNearbyTrips(trips.length > 0 ? trips : mockTrips);
      setError(null);
    }, (err) => {
      handleFirestoreError(err, OperationType.LIST, 'trips');
    });
    return () => unsubscribe();
  }, [user]);

  useEffect(() => {
    const filtered = nearbyTrips.filter(trip => {
      const matchesSource = trip.source.toLowerCase().includes(sourceQuery.toLowerCase());
      const matchesDestination = trip.destination.toLowerCase().includes(destinationQuery.toLowerCase());
      return matchesSource && matchesDestination;
    });
    setFilteredTrips(filtered);
  }, [sourceQuery, destinationQuery, nearbyTrips]);

  useEffect(() => {
    if (!user) return;

    const q = query(
      collection(db, 'bookings'),
      where('riderId', '==', user.uid),
      orderBy('createdAt', 'desc'),
      limit(5)
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const bookings = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as unknown as Booking));
      setRecentBookings(bookings);
    }, (err) => {
      console.error("Error fetching recent bookings:", err);
    });

    return () => unsubscribe();
  }, [user]);

  if (authLoading) {
    return <LoadingSpinner fullScreen />;
  }

  return (
    <div className="min-h-screen bg-slate-50 pb-20">
      {/* Header */}
      <header className="bg-emerald-600 text-white p-6 rounded-b-[2.5rem] shadow-lg">
        <div className="flex justify-between items-center mb-6">
          <h1 className="text-2xl font-bold tracking-tighter">Sawari</h1>
          <div className="w-10 h-10 bg-white/20 rounded-full flex items-center justify-center">
            <Bus size={20} />
          </div>
        </div>

        <div className="bg-white p-4 rounded-3xl shadow-inner space-y-3">
          <div className="relative">
            <MapPin className="absolute left-4 top-1/2 -translate-y-1/2 text-emerald-600" size={18} />
            <input
              type="text"
              placeholder={t("From (Source)", "کہاں سے؟")}
              className="w-full bg-slate-50 text-slate-900 pl-12 pr-4 py-3 rounded-2xl focus:outline-none focus:ring-2 focus:ring-emerald-400 text-sm"
              value={sourceQuery}
              onChange={(e) => setSourceQuery(e.target.value)}
            />
          </div>
          <div className="relative">
            <Navigation className="absolute left-4 top-1/2 -translate-y-1/2 text-emerald-600" size={18} />
            <input
              type="text"
              placeholder={t("To (Destination)", "کہاں تک؟")}
              className="w-full bg-slate-50 text-slate-900 pl-12 pr-4 py-3 rounded-2xl focus:outline-none focus:ring-2 focus:ring-emerald-400 text-sm"
              value={destinationQuery}
              onChange={(e) => setDestinationQuery(e.target.value)}
            />
          </div>
        </div>
      </header>

      {/* Auth Prompt for non-logged in users */}
      {!user && (
        <section className="px-6 py-6">
          <div className="bg-emerald-50 border border-emerald-100 p-6 rounded-3xl text-center">
            <h3 className="font-bold text-emerald-900 mb-2">{t("Login for Real-time Data", "حقیقی وقت کے ڈیٹا کے لیے لاگ ان کریں")}</h3>
            <p className="text-sm text-emerald-700 mb-4">{t("Sign in to see live travel locations and book seats.", "لائیو ٹریول لوکیشنز دیکھنے اور سیٹیں بک کرنے کے لیے سائن ان کریں۔")}</p>
            <button
              onClick={() => navigate('/login')}
              className="bg-emerald-600 text-white px-6 py-3 rounded-2xl font-bold text-sm flex items-center gap-2 mx-auto shadow-md"
            >
              <LogIn size={18} />
              {t("Login to Continue", "لاگ ان کریں")}
            </button>
          </div>
        </section>
      )}

      {/* Nearby Services */}
      <section className="px-6 py-8">
        <h2 className="text-lg font-bold mb-4 flex items-center gap-2 text-slate-800">
          <Navigation className="text-emerald-500" size={18} />
          {t("Available Travels", "دستیاب سفر")}
        </h2>
        
        <div className="flex flex-col gap-4">
          {filteredTrips.length > 0 ? (
            filteredTrips.map((trip) => (
              <motion.div
                key={trip.id}
                whileHover={{ scale: 1.02 }}
                className="bg-white p-5 rounded-3xl shadow-sm border border-slate-100"
              >
                <div className="flex justify-between items-start mb-4">
                  <div>
                    <h3 className="font-bold text-slate-900">Al-Harmain Express #786</h3>
                    <p className="text-sm text-emerald-600 font-medium">{trip.source} - {trip.destination}</p>
                  </div>
                  <div className="bg-emerald-50 text-emerald-700 px-3 py-1 rounded-full text-xs font-bold">
                    {t("Ongoing", "جاری ہے")}
                  </div>
                </div>

                <div className="flex items-center gap-4 text-xs text-slate-500 mb-6">
                  <div className="flex items-center gap-1">
                    <MapPin size={14} className="text-slate-400" />
                    <span>{trip.currentStop}</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <Clock size={14} className="text-slate-400" />
                    <span>ETA: 15 mins</span>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <button
                    onClick={() => {
                      if (!user) {
                        navigate('/login');
                      } else {
                        navigate(`/seat-booking/${trip.id}`);
                      }
                    }}
                    className="bg-emerald-600 text-white py-3 rounded-2xl font-bold text-sm shadow-md hover:bg-emerald-700 transition-all"
                  >
                    {t("Book Now", "بک کریں")}
                  </button>
                  <button 
                    onClick={() => setTrackingTripId(trip.id)}
                    className="bg-slate-100 text-slate-700 py-3 rounded-2xl font-bold text-sm hover:bg-slate-200 transition-all"
                  >
                    {t("Track", "ٹریک کریں")}
                  </button>
                </div>
              </motion.div>
            ))
          ) : (
            <div className="text-center py-10 bg-white rounded-3xl border border-dashed border-slate-200">
              <p className="text-slate-400 text-sm">{t("No travels found for this route", "اس روٹ کے لیے کوئی سفر نہیں ملا")}</p>
            </div>
          )}
        </div>
      </section>

      {/* Recent Travels / Reviews */}
      {user && recentBookings.length > 0 && (
        <section className="px-6 py-8">
          <h2 className="text-lg font-bold mb-4 flex items-center gap-2 text-slate-800">
            <Clock className="text-emerald-500" size={18} />
            {t("Recent Travels", "حالیہ سفر")}
          </h2>
          <div className="flex flex-col gap-4">
            {recentBookings.map((booking) => (
              <div key={booking.id} className="bg-white p-5 rounded-3xl shadow-sm border border-slate-100 flex justify-between items-center">
                <div>
                  <p className="font-bold text-slate-900">Travel to {booking.tripId.slice(0, 8)}...</p>
                  <div className="flex items-center gap-2">
                    <p className="text-xs text-slate-400">
                      {booking.createdAt?.toDate ? booking.createdAt.toDate().toLocaleDateString() : new Date(booking.createdAt).toLocaleDateString()}
                    </p>
                    <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold uppercase ${
                      booking.status === 'confirmed' ? 'bg-emerald-50 text-emerald-600' :
                      booking.status === 'boarded' ? 'bg-blue-50 text-blue-600' :
                      'bg-red-50 text-red-600'
                    }`}>
                      {t(booking.status, booking.status === 'confirmed' ? 'تصدیق شدہ' : booking.status === 'boarded' ? 'سوار' : 'منسوخ')}
                    </span>
                  </div>
                </div>
                <div className="flex gap-2">
                  {booking.status === 'confirmed' && (
                    <button
                      onClick={() => setCancellingBookingId(booking.id)}
                      className="p-2 bg-red-50 text-red-600 rounded-xl hover:bg-red-100 transition-all"
                      title={t("Cancel Booking", "بکنگ منسوخ کریں")}
                    >
                      <Trash2 size={18} />
                    </button>
                  )}
                  {booking.status === 'boarded' && (
                    <button
                      onClick={() => setSelectedTripForReview({
                        id: booking.tripId,
                        driverId: 'd1', // In real app, get from trip data
                        details: `Travel from ${booking.tripId.slice(0, 5)}`
                      })}
                      className="flex items-center gap-2 bg-emerald-50 text-emerald-600 px-4 py-2 rounded-xl text-sm font-bold hover:bg-emerald-100 transition-all"
                    >
                      <Star size={16} />
                      {t("Rate", "درجہ دیں")}
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Quick Booking Options */}
      <section className="px-6 py-4">
        <h2 className="text-lg font-bold mb-4 text-slate-800">{t("Booking Options", "بکنگ کے طریقے")}</h2>
        <div className="grid gap-4">
          <BookingOption
            icon={<Bus className="text-white" />}
            color="bg-emerald-500"
            en="Book in App"
            ur="ایپ سے بک کریں"
            onClick={() => {}}
          />
          <BookingOption
            icon={<MessageSquare className="text-white" />}
            color="bg-green-500"
            en="WhatsApp Booking (AI Bot)"
            ur="واٹس ایپ بکنگ (AI بوٹ)"
            onClick={() => window.open('https://wa.me/923000000000?text=Book%20Seat', '_blank')}
          />
          <BookingOption
            icon={<Phone className="text-white" />}
            color="bg-blue-500"
            en="Call to Book"
            ur="کال کریں"
            onClick={() => window.open('tel:+923000000000', '_blank')}
          />
        </div>
      </section>
      {/* Review Modal */}
      {selectedTripForReview && (
        <ReviewModal
          isOpen={!!selectedTripForReview}
          onClose={() => setSelectedTripForReview(null)}
          tripId={selectedTripForReview.id}
          driverId={selectedTripForReview.driverId}
          tripDetails={selectedTripForReview.details}
        />
      )}

      {/* Trip Tracker Modal */}
      {trackingTripId && (
        <TripTrackerModal
          tripId={trackingTripId}
          onClose={() => setTrackingTripId(null)}
          apiKey={mapsKey || GOOGLE_MAPS_API_KEY_ENV}
        />
      )}

      {/* Cancellation Confirmation Modal */}
      {cancellingBookingId && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-[60] flex items-center justify-center p-6">
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-white w-full max-w-sm rounded-[2.5rem] p-8 shadow-2xl text-center"
          >
            <div className="w-16 h-16 bg-red-50 text-red-500 rounded-full flex items-center justify-center mx-auto mb-6">
              <AlertCircle size={32} />
            </div>
            <h3 className="text-xl font-bold text-slate-900 mb-2">
              {t("Cancel Booking?", "بکنگ منسوخ کریں؟")}
            </h3>
            <p className="text-sm text-slate-500 mb-8">
              {t("Are you sure you want to cancel this booking? This action cannot be undone.", "کیا آپ واقعی یہ بکنگ منسوخ کرنا چاہتے ہیں؟ یہ عمل واپس نہیں لیا جا سکتا۔")}
            </p>
            <div className="grid grid-cols-2 gap-3">
              <button
                onClick={() => setCancellingBookingId(null)}
                className="py-3 rounded-2xl font-bold text-sm bg-slate-100 text-slate-600 hover:bg-slate-200 transition-all"
              >
                {t("No, Keep", "نہیں، رکھیں")}
              </button>
              <button
                onClick={() => handleCancelBooking(cancellingBookingId)}
                className="py-3 rounded-2xl font-bold text-sm bg-red-600 text-white hover:bg-red-700 shadow-lg shadow-red-200 transition-all"
              >
                {t("Yes, Cancel", "جی ہاں، منسوخ کریں")}
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </div>
  );
}

function TripTrackerModal({ tripId, onClose, apiKey }: { tripId: string, onClose: () => void, apiKey: string }) {
  const { t } = useLanguage();
  const [trip, setTrip] = useState<Trip | null>(null);
  const [loading, setLoading] = useState(true);
  const [pathHistory, setPathHistory] = useState<{lat: number, lng: number}[]>([]);
  const hasValidKey = Boolean(apiKey) && apiKey !== 'YOUR_API_KEY';

  useEffect(() => {
    const unsubscribe = onSnapshot(doc(db, 'trips', tripId), (snapshot) => {
      if (snapshot.exists()) {
        const data = snapshot.id ? { id: snapshot.id, ...snapshot.data() } as unknown as Trip : null;
        if (data) {
          setTrip(data);
          if (data.location) {
            setPathHistory(prev => {
              const last = prev[prev.length - 1];
              if (last && last.lat === data.location!.lat && last.lng === data.location!.lng) return prev;
              return [...prev, data.location!].slice(-20); // Keep last 20 points
            });
          }
        }
      }
      setLoading(false);
    }, (err) => {
      console.error("Error tracking trip:", err);
      setLoading(false);
    });

    return () => unsubscribe();
  }, [tripId]);

  if (loading) return <LoadingSpinner fullScreen />;

  return (
    <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="bg-white w-full max-w-2xl h-[80vh] rounded-[2.5rem] shadow-2xl overflow-hidden flex flex-col"
      >
        <div className="p-6 border-b border-slate-100 flex justify-between items-center bg-emerald-600 text-white">
          <div>
            <h3 className="text-xl font-bold">{t("Live Tracking", "لائیو ٹریکنگ")}</h3>
            <p className="text-xs opacity-80">{trip?.source} → {trip?.destination}</p>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-white/20 rounded-full transition-all">
            <X size={24} />
          </button>
        </div>

        <div className="flex-1 relative">
          {!hasValidKey ? (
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
          ) : (
            <APIProvider apiKey={apiKey} version="weekly">
              <Map
                defaultCenter={trip?.location || { lat: 31.5204, lng: 74.3587 }}
                defaultZoom={12}
                mapId="DEMO_MAP_ID"
                internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
                style={{ width: '100%', height: '100%' }}
              >
                {trip && (
                  <>
                    <Polyline path={pathHistory} />
                    <VehicleMarker 
                      position={trip.location || { lat: 31.5204, lng: 74.3587 }} 
                      title="Al-Harmain Express #786" 
                      trip={trip}
                    />
                  </>
                )}
              </Map>
            </APIProvider>
          )}
        </div>

        <div className="p-6 bg-slate-50 border-t border-slate-100">
          <div className="grid grid-cols-2 gap-4">
            <div className="bg-white p-4 rounded-2xl shadow-sm border border-slate-100 flex items-center gap-3">
              <div className="bg-emerald-100 p-2 rounded-xl">
                <MapPin className="text-emerald-600" size={20} />
              </div>
              <div>
                <p className="text-[10px] text-slate-400 uppercase font-bold tracking-widest mb-0.5">{t("Current Stop", "موجودہ اسٹاپ")}</p>
                <p className="font-bold text-slate-900 truncate max-w-[120px]">{trip?.currentStop || t("In Transit", "راستے میں")}</p>
              </div>
            </div>
            <div className="bg-white p-4 rounded-2xl shadow-sm border border-slate-100 flex items-center gap-3">
              <div className="bg-orange-100 p-2 rounded-xl">
                <Clock className="text-orange-600" size={20} />
              </div>
              <div>
                <p className="text-[10px] text-slate-400 uppercase font-bold tracking-widest mb-0.5">{t("Next Stop ETA", "اگلا اسٹاپ")}</p>
                <p className="font-bold text-orange-600">{trip?.nextStop || t("Calculating...", "حساب ہو رہا ہے...")} (15m)</p>
              </div>
            </div>
          </div>
          
          <div className="mt-4 bg-emerald-50 p-4 rounded-2xl border border-emerald-100 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="bg-emerald-600 p-2 rounded-xl text-white">
                <Navigation size={20} />
              </div>
              <div>
                <p className="text-[10px] text-emerald-800 uppercase font-bold tracking-widest">{t("Destination ETA", "منزل تک پہنچنے کا وقت")}</p>
                <p className="font-bold text-emerald-900">{trip?.destination}: 1h 45m</p>
              </div>
            </div>
            <div className="text-right">
              <p className="text-[10px] text-emerald-800 uppercase font-bold tracking-widest">{t("Status", "حالت")}</p>
              <div className="flex items-center gap-1.5 justify-end">
                <div className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse" />
                <span className="text-xs font-bold text-emerald-900 uppercase">{t("On Time", "وقت پر")}</span>
              </div>
            </div>
          </div>
        </div>
      </motion.div>
    </div>
  );
}

interface VehicleMarkerProps {
  position: { lat: number, lng: number };
  title: string;
  trip: Trip;
}

const Polyline = ({ path }: { path: {lat: number, lng: number}[] }) => {
  const map = useMap();

  useEffect(() => {
    if (!map || path.length < 2) return;

    const polyline = new google.maps.Polyline({
      path,
      geodesic: true,
      strokeColor: '#10b981', // emerald-500
      strokeOpacity: 0.6,
      strokeWeight: 5,
      map
    });

    return () => polyline.setMap(null);
  }, [map, path]);

  return null;
};

const VehicleMarker: React.FC<VehicleMarkerProps> = ({ position, title, trip }) => {
  const [markerRef, marker] = useAdvancedMarkerRef();
  const [open, setOpen] = useState(false);
  const [animatedPos, setAnimatedPos] = useState(position);
  const [rotation, setRotation] = useState(0);

  useEffect(() => {
    const startPos = animatedPos;
    const endPos = position;
    
    // Only animate if position actually changed significantly
    const dist = Math.sqrt(Math.pow(endPos.lat - startPos.lat, 2) + Math.pow(endPos.lng - startPos.lng, 2));
    if (dist < 0.00001) return;

    // Calculate heading (rotation)
    const dy = endPos.lat - startPos.lat;
    const dx = Math.cos(Math.PI / 180 * startPos.lat) * (endPos.lng - startPos.lng);
    const angle = Math.atan2(dx, dy) * 180 / Math.PI;
    
    setRotation(angle);

    const duration = 3000; // 3 seconds to match typical update frequency
    const startTime = performance.now();

    let animationFrame: number;

    const animate = (currentTime: number) => {
      const elapsed = currentTime - startTime;
      const progress = Math.min(elapsed / duration, 1);

      // Linear interpolation is usually better for "following" a path
      const lat = startPos.lat + (endPos.lat - startPos.lat) * progress;
      const lng = startPos.lng + (endPos.lng - startPos.lng) * progress;

      setAnimatedPos({ lat, lng });

      if (progress < 1) {
        animationFrame = requestAnimationFrame(animate);
      }
    };

    animationFrame = requestAnimationFrame(animate);

    return () => cancelAnimationFrame(animationFrame);
  }, [position]);

  return (
    <>
      <AdvancedMarker
        ref={markerRef}
        position={animatedPos}
        onClick={() => setOpen(true)}
      >
        <div className="relative flex items-center justify-center">
          {/* Pulsing Road Ring */}
          <motion.div
            animate={{ 
              scale: [1, 1.5, 1],
              opacity: [0.3, 0.1, 0.3],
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

          {/* Vehicle Icon Container with Rotation */}
          <motion.div 
            animate={{ 
              y: [0, -2, 0],
              rotate: rotation 
            }}
            transition={{ 
              y: { duration: 1.5, repeat: Infinity, ease: "easeInOut" },
              rotate: { duration: 0.5, ease: "easeOut" }
            }}
            className="relative z-10 bg-emerald-600 p-2.5 rounded-2xl shadow-xl border-2 border-white transform hover:scale-110 transition-transform"
          >
            <Bus className="text-white" size={20} />
            {/* Direction Arrow */}
            <div className="absolute -top-1 left-1/2 -translate-x-1/2 w-0 h-0 border-l-[4px] border-l-transparent border-r-[4px] border-r-transparent border-b-[6px] border-b-white opacity-80" />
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
          <div className="p-3 min-w-[200px]">
            <h4 className="font-bold text-slate-900 mb-2 border-b pb-1">{title}</h4>
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-xs text-slate-600">
                <div className="w-2 h-2 rounded-full bg-emerald-500" />
                <span className="font-medium">From:</span> {trip.source}
              </div>
              <div className="flex items-center gap-2 text-xs text-slate-600">
                <div className="w-2 h-2 rounded-full bg-orange-500" />
                <span className="font-medium">To:</span> {trip.destination}
              </div>
            </div>
          </div>
        </InfoWindow>
      )}
    </>
  );
}

function BookingOption({ icon, color, en, ur, onClick }: { icon: React.ReactNode, color: string, en: string, ur: string, onClick: () => void }) {
  const { t } = useLanguage();
  return (
    <button
      onClick={onClick}
      className="flex items-center gap-4 p-5 bg-white rounded-3xl shadow-sm border border-slate-100 hover:bg-slate-50 transition-all group"
    >
      <div className={`${color} w-12 h-12 rounded-2xl flex items-center justify-center shadow-lg group-hover:scale-110 transition-transform`}>
        {icon}
      </div>
      <div className="text-left">
        <p className="font-bold text-slate-900">{t(en, ur)}</p>
        <p className="text-xs text-slate-400">{t("Instant Confirmation", "فوری کنفرمیشن")}</p>
      </div>
    </button>
  );
}
