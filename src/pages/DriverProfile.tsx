import React, { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import { useNavigate } from 'react-router-dom';
import { useLanguage } from '../contexts/LanguageContext';
import { ChevronLeft, User, Phone, Mail, Bus, Hash, Users, Save, CheckCircle2 } from 'lucide-react';
import { doc, getDoc, updateDoc, collection, query, where, getDocs } from 'firebase/firestore';
import { db, auth } from '../firebase';
import { UserProfile, Vehicle } from '../types';

export default function DriverProfile() {
  const { t } = useLanguage();
  const navigate = useNavigate();
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [vehicle, setVehicle] = useState<Vehicle | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);

  // Form states
  const [name, setName] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [vehicleName, setVehicleName] = useState('');
  const [numberPlate, setNumberPlate] = useState('');
  const [vehicleType, setVehicleType] = useState<'Hiace' | 'Daewoo' | 'Coaster'>('Hiace');
  const [capacity, setCapacity] = useState<number>(15);

  useEffect(() => {
    const fetchData = async () => {
      const user = auth.currentUser;
      if (!user) return;

      // Fetch User Profile
      const userDoc = await getDoc(doc(db, 'users', user.uid));
      if (userDoc.exists()) {
        const userData = userDoc.data() as UserProfile;
        setProfile(userData);
        setName(userData.name || '');
        setPhoneNumber(userData.phoneNumber || '');
      }

      // Fetch Vehicle (assuming one vehicle per driver/owner for this profile)
      const vQuery = query(collection(db, 'vehicles'), where('ownerId', '==', user.uid));
      const vSnapshot = await getDocs(vQuery);
      if (!vSnapshot.empty) {
        const vDoc = vSnapshot.docs[0];
        const vData = { id: vDoc.id, ...vDoc.data() } as Vehicle;
        setVehicle(vData);
        setVehicleName(vData.name);
        setNumberPlate(vData.numberPlate);
        setVehicleType(vData.type);
        setCapacity(vData.capacity);
      }
    };

    fetchData();
  }, []);

  const handleSave = async () => {
    const user = auth.currentUser;
    if (!user) return;

    setIsSaving(true);
    try {
      // Update User Profile
      await updateDoc(doc(db, 'users', user.uid), {
        name,
        phoneNumber
      });

      // Update Vehicle if exists
      if (vehicle) {
        await updateDoc(doc(db, 'vehicles', vehicle.id), {
          name: vehicleName,
          numberPlate,
          type: vehicleType,
          capacity
        });
      }

      setShowSuccess(true);
      setTimeout(() => setShowSuccess(false), 3000);
    } catch (error) {
      console.error("Error updating profile:", error);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-900 text-white pb-32">
      {/* Header */}
      <div className="bg-slate-800 p-6 flex items-center justify-between sticky top-0 z-10 border-b border-slate-700">
        <div className="flex items-center gap-4">
          <button onClick={() => navigate(-1)} className="p-2 hover:bg-slate-700 rounded-full">
            <ChevronLeft />
          </button>
          <h1 className="font-bold text-lg">{t("Driver Profile", "ڈرائیور پروفائل")}</h1>
        </div>
        <button
          onClick={handleSave}
          disabled={isSaving}
          className="bg-emerald-600 text-white px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 hover:bg-emerald-700 transition-all disabled:opacity-50"
        >
          {isSaving ? t("Saving...", "محفوظ ہو رہا ہے...") : (
            <>
              <Save size={14} />
              {t("Save", "محفوظ کریں")}
            </>
          )}
        </button>
      </div>

      <div className="p-6 max-w-md mx-auto space-y-8">
        {/* Success Toast */}
        {showSuccess && (
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-emerald-500 text-white p-4 rounded-2xl flex items-center gap-3 shadow-lg"
          >
            <CheckCircle2 size={20} />
            <p className="text-sm font-bold">{t("Profile updated successfully!", "پروفائل کامیابی سے اپ ڈیٹ ہو گئی!")}</p>
          </motion.div>
        )}

        {/* Contact Info Section */}
        <section>
          <h2 className="text-sm font-bold text-slate-500 uppercase tracking-widest mb-4 flex items-center gap-2">
            <User size={16} />
            {t("Contact Information", "رابطے کی معلومات")}
          </h2>
          <div className="bg-slate-800/30 p-6 rounded-3xl border border-slate-800 space-y-4">
            <div className="space-y-2">
              <label className="text-xs text-slate-500 ml-1">{t("Full Name", "پورا نام")}</label>
              <div className="relative">
                <User className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500" size={18} />
                <input
                  type="text"
                  className="w-full bg-slate-800 pl-12 pr-4 py-3 rounded-2xl focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-xs text-slate-500 ml-1">{t("Phone Number", "فون نمبر")}</label>
              <div className="relative">
                <Phone className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500" size={18} />
                <input
                  type="tel"
                  className="w-full bg-slate-800 pl-12 pr-4 py-3 rounded-2xl focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  value={phoneNumber}
                  onChange={(e) => setPhoneNumber(e.target.value)}
                />
              </div>
            </div>

            <div className="space-y-2 opacity-50">
              <label className="text-xs text-slate-500 ml-1">{t("Email Address", "ای میل ایڈریس")}</label>
              <div className="relative">
                <Mail className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500" size={18} />
                <input
                  type="email"
                  disabled
                  className="w-full bg-slate-800 pl-12 pr-4 py-3 rounded-2xl cursor-not-allowed"
                  value={profile?.email || ''}
                />
              </div>
            </div>
          </div>
        </section>

        {/* Vehicle Details Section */}
        <section>
          <h2 className="text-sm font-bold text-slate-500 uppercase tracking-widest mb-4 flex items-center gap-2">
            <Bus size={16} />
            {t("Vehicle Details", "گاڑی کی تفصیلات")}
          </h2>
          <div className="bg-slate-800/30 p-6 rounded-3xl border border-slate-800 space-y-4">
            <div className="space-y-2">
              <label className="text-xs text-slate-500 ml-1">{t("Vehicle Name", "گاڑی کا نام")}</label>
              <div className="relative">
                <Bus className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500" size={18} />
                <input
                  type="text"
                  className="w-full bg-slate-800 pl-12 pr-4 py-3 rounded-2xl focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  value={vehicleName}
                  onChange={(e) => setVehicleName(e.target.value)}
                />
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-xs text-slate-500 ml-1">{t("Number Plate", "نمبر پلیٹ")}</label>
              <div className="relative">
                <Hash className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500" size={18} />
                <input
                  type="text"
                  className="w-full bg-slate-800 pl-12 pr-4 py-3 rounded-2xl focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  value={numberPlate}
                  onChange={(e) => setNumberPlate(e.target.value)}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <label className="text-xs text-slate-500 ml-1">{t("Type", "قسم")}</label>
                <select
                  className="w-full bg-slate-800 px-4 py-3 rounded-2xl focus:outline-none focus:ring-2 focus:ring-emerald-500 appearance-none"
                  value={vehicleType}
                  onChange={(e) => setVehicleType(e.target.value as any)}
                >
                  <option value="Hiace">Hiace</option>
                  <option value="Daewoo">Daewoo</option>
                  <option value="Coaster">Coaster</option>
                </select>
              </div>
              <div className="space-y-2">
                <label className="text-xs text-slate-500 ml-1">{t("Capacity", "گنجائش")}</label>
                <div className="relative">
                  <Users className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500" size={18} />
                  <input
                    type="number"
                    className="w-full bg-slate-800 pl-12 pr-4 py-3 rounded-2xl focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    value={capacity}
                    onChange={(e) => setCapacity(parseInt(e.target.value))}
                  />
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Role Badge */}
        <div className="flex justify-center">
          <div className="bg-emerald-500/10 text-emerald-500 px-4 py-2 rounded-full text-xs font-bold uppercase tracking-widest border border-emerald-500/20">
            {profile?.role || 'Driver'}
          </div>
        </div>
      </div>
    </div>
  );
}
