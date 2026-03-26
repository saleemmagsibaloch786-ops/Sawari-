import { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { useNavigate } from 'react-router-dom';
import { useLanguage } from '../contexts/LanguageContext';
import { Search, MapPin, CreditCard, Ticket, ChevronRight, ChevronLeft, PlayCircle, Bus, LayoutDashboard, Users, Bus as BusIconLucide } from 'lucide-react';

import { doc, setDoc } from 'firebase/firestore';
import { db } from '../firebase';
import { useAuth } from '../contexts/AuthContext';
import { UserRole } from '../types';

const steps = [
  {
    icon: <Search className="w-12 h-12" />,
    en: "Search & Track",
    ur: "تلاش اور ٹریک",
    enDesc: "Enter your source and destination. See buses in real-time.",
    urDesc: "اپنی منزل اور کہاں سے جانا ہے انٹر کریں۔ بسوں کو لائیو ٹریک کریں۔",
    animation: "bus-map"
  },
  {
    icon: <MapPin className="w-12 h-12" />,
    en: "Check Seat & Map",
    ur: "سیٹ اور میپ چیک کریں",
    enDesc: "View the seat layout. Red is booked, Green is free.",
    urDesc: "سیٹ کا میپ دیکھیں۔ لال بکڈ ہے، سبز خالی ہے۔",
    animation: "seat-map"
  },
  {
    icon: <CreditCard className="w-12 h-12" />,
    en: "Book & Pay",
    ur: "بکنگ اور ادائیگی",
    enDesc: "Book via App/WhatsApp/Call. Instant confirmation.",
    urDesc: "ایپ، واٹس ایپ یا کال کے ذریعے بک کریں۔ فوری کنفرمیشن۔",
    animation: "booking-flow"
  },
  {
    icon: <Ticket className="w-12 h-12" />,
    en: "Get Receipt & Travel",
    ur: "رسید اور سفر",
    enDesc: "Show your digital ticket or get a printed one from the Kalindar.",
    urDesc: "اپنا ڈیجیٹل ٹکٹ دکھائیں یا کلینڈر سے پرنٹ شدہ ٹکٹ لیں۔",
    animation: "ticket-print"
  },
  {
    icon: <LayoutDashboard className="w-12 h-12" />,
    en: "Choose Your Role",
    ur: "اپنا کردار منتخب کریں",
    enDesc: "Are you a Rider, Driver, or Owner?",
    urDesc: "کیا آپ رائڈر، ڈرائیور، یا مالک ہیں؟",
    animation: "role-selection"
  }
];

export default function Onboarding() {
  const [currentStep, setCurrentStep] = useState(0);
  const { t } = useLanguage();
  const navigate = useNavigate();

  const { user } = useAuth();

  const next = () => {
    if (currentStep < steps.length - 1) {
      setCurrentStep(currentStep + 1);
    }
  };

  const handleRoleSelect = async (path: string, role: UserRole) => {
    if (user) {
      try {
        await setDoc(doc(db, 'users', user.uid), { 
          role,
          uid: user.uid,
          email: user.email,
          name: user.displayName,
          updatedAt: new Date().toISOString()
        }, { merge: true });
      } catch (error) {
        console.error("Error updating role:", error);
      }
    }
    navigate(path);
  };

  const prev = () => {
    if (currentStep > 0) {
      setCurrentStep(currentStep - 1);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <div className="flex-1 flex flex-col items-center justify-center px-6 py-12">
        <AnimatePresence mode="wait">
          <motion.div
            key={currentStep}
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            className="w-full max-w-md bg-white rounded-[2.5rem] shadow-2xl shadow-emerald-200/50 p-10 text-center border border-emerald-50"
          >
            <div className="bg-emerald-500 w-24 h-24 rounded-3xl flex items-center justify-center text-white mx-auto mb-8 shadow-lg shadow-emerald-200">
              {steps[currentStep].icon}
            </div>

            <h2 className="text-3xl font-bold mb-4 text-slate-900">
              {t(steps[currentStep].en, steps[currentStep].ur)}
            </h2>
            
            <p className="text-slate-500 leading-relaxed mb-10">
              {t(steps[currentStep].enDesc, steps[currentStep].urDesc)}
            </p>

            {/* Visual Animation Placeholder */}
            <div className="h-48 bg-slate-50 rounded-2xl flex items-center justify-center border-2 border-dashed border-slate-200 mb-8 overflow-hidden relative">
              {currentStep === 0 && (
                <div className="w-full h-full p-4">
                  <div className="flex justify-between mb-4">
                    <div className="h-8 w-24 bg-emerald-100 rounded-full animate-pulse" />
                    <div className="h-8 w-24 bg-emerald-100 rounded-full animate-pulse" />
                  </div>
                  <motion.div
                    animate={{ x: [0, 100, 0] }}
                    transition={{ duration: 5, repeat: Infinity }}
                    className="absolute bottom-10 left-10"
                  >
                    <BusIcon className="text-emerald-500" />
                  </motion.div>
                </div>
              )}
              {currentStep === 1 && (
                <div className="grid grid-cols-4 gap-2 p-4">
                  {[...Array(12)].map((_, i) => (
                    <motion.div
                      key={i}
                      animate={{ backgroundColor: i % 3 === 0 ? '#ef4444' : '#10b981' }}
                      className="w-8 h-8 rounded-md"
                    />
                  ))}
                </div>
              )}
              {currentStep === 2 && (
                <div className="flex flex-col items-center gap-4">
                  <div className="flex gap-4">
                    <div className="w-12 h-12 bg-emerald-500 rounded-full flex items-center justify-center text-white"><CreditCard size={20} /></div>
                    <div className="w-12 h-12 bg-green-500 rounded-full flex items-center justify-center text-white"><MessageCircle size={20} /></div>
                  </div>
                  <div className="h-10 w-32 bg-emerald-500 rounded-full animate-bounce" />
                </div>
              )}
              {currentStep === 3 && (
                <div className="flex flex-col items-center gap-2">
                  <div className="w-24 h-32 bg-white border-2 border-slate-200 rounded-lg p-2 shadow-sm">
                    <div className="h-2 w-full bg-slate-100 mb-1" />
                    <div className="h-2 w-3/4 bg-slate-100 mb-1" />
                    <div className="h-8 w-full bg-emerald-50 mt-4 rounded" />
                  </div>
                  <div className="text-[10px] text-slate-400 font-mono">PRINTING...</div>
                </div>
              )}
              {currentStep === 4 && (
                <div className="flex flex-col gap-3 w-full p-4">
                  <button 
                    onClick={() => handleRoleSelect('/rider-home', 'rider')}
                    className="flex items-center gap-3 p-3 bg-emerald-50 text-emerald-700 rounded-xl hover:bg-emerald-100 transition-all font-bold"
                  >
                    <Users size={20} /> {t('I am a Rider', 'میں رائڈر ہوں')}
                  </button>
                  <button 
                    onClick={() => handleRoleSelect('/driver-dashboard', 'driver')}
                    className="flex items-center gap-3 p-3 bg-blue-50 text-blue-700 rounded-xl hover:bg-blue-100 transition-all font-bold"
                  >
                    <BusIconLucide size={20} /> {t('I am a Driver', 'میں ڈرائیور ہوں')}
                  </button>
                  <button 
                    onClick={() => handleRoleSelect('/owner-portal', 'owner')}
                    className="flex items-center gap-3 p-3 bg-purple-50 text-purple-700 rounded-xl hover:bg-purple-100 transition-all font-bold"
                  >
                    <LayoutDashboard size={20} /> {t('I am an Owner', 'میں مالک ہوں')}
                  </button>
                  <button 
                    onClick={() => handleRoleSelect('/kalindar-portal', 'kalindar')}
                    className="flex items-center gap-3 p-3 bg-orange-50 text-orange-700 rounded-xl hover:bg-orange-100 transition-all font-bold"
                  >
                    <Ticket size={20} /> {t('I am a Kalindar', 'میں کلینڈر ہوں')}
                  </button>
                  <p className="text-[10px] text-slate-400 mt-2 italic">
                    {t("You can switch roles anytime from the top menu.", "آپ اوپر والے مینو سے کسی بھی وقت اپنا کردار تبدیل کر سکتے ہیں۔")}
                  </p>
                </div>
              )}
            </div>

            <div className="flex justify-between items-center">
              <button
                onClick={prev}
                disabled={currentStep === 0}
                className={`p-4 rounded-full transition-all ${currentStep === 0 ? 'opacity-0' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}
              >
                <ChevronLeft />
              </button>

              <div className="flex gap-2">
                {steps.map((_, i) => (
                  <div
                    key={i}
                    className={`h-2 rounded-full transition-all ${currentStep === i ? 'w-8 bg-emerald-500' : 'w-2 bg-slate-200'}`}
                  />
                ))}
              </div>

              {currentStep < steps.length - 1 && (
                <button
                  onClick={next}
                  className="p-4 bg-emerald-600 text-white rounded-full shadow-lg shadow-emerald-200 hover:bg-emerald-700 transition-all"
                >
                  <ChevronRight />
                </button>
              )}
            </div>
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Training Hub Section */}
      <section className="bg-white py-12 px-6 border-t border-slate-100">
        <div className="max-w-md mx-auto">
          <h3 className="text-xl font-bold mb-6 flex items-center gap-2">
            <PlayCircle className="text-emerald-500" />
            {t("Training Hub", "ٹریننگ ہب")}
          </h3>
          <div className="grid gap-4">
            <TrainingLink title={t("How to use Rider App", "رائڈر ایپ کیسے استعمال کریں")} />
            <TrainingLink title={t("How to enter Driver Expenses", "ڈرائیور ایکسپینس کیسے ڈالیں")} />
          </div>
        </div>
      </section>
    </div>
  );
}

function TrainingLink({ title }: { title: string }) {
  return (
    <button className="flex items-center justify-between p-4 bg-slate-50 rounded-2xl hover:bg-emerald-50 transition-all group">
      <span className="font-medium text-slate-700 group-hover:text-emerald-700">{title}</span>
      <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-emerald-500" />
    </button>
  );
}

function BusIcon({ className }: { className?: string }) {
  return (
    <div className={`flex flex-col items-center ${className}`}>
      <Bus size={32} />
      <div className="w-1 h-4 bg-current opacity-20 mt-1" />
    </div>
  );
}

function MessageCircle({ size, className }: { size?: number, className?: string }) {
  return (
    <svg 
      width={size || 24} 
      height={size || 24} 
      viewBox="0 0 24 24" 
      fill="none" 
      stroke="currentColor" 
      strokeWidth="2" 
      strokeLinecap="round" 
      strokeLinejoin="round" 
      className={className}
    >
      <path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z" />
    </svg>
  );
}
