import React from 'react';
import { motion } from 'motion/react';
import { useNavigate } from 'react-router-dom';
import { useLanguage } from '../contexts/LanguageContext';
import { useAuth } from '../contexts/AuthContext';
import { LanguageToggle } from '../components/LanguageToggle';
import { Bus, MapPin, ShieldCheck, Zap, LogIn, Users, Ticket, LayoutDashboard, MessageCircle } from 'lucide-react';
import LoadingSpinner from '../components/LoadingSpinner';

export default function LandingPage() {
  const { t } = useLanguage();
  const navigate = useNavigate();
  const { user, loading } = useAuth();
  const { login } = useAuth(); // Keep for backward compatibility if needed, but we'll use navigate now

  const handleWhatsAppBooking = () => {
    const phoneNumber = "+923001234567"; // Placeholder for the AI Bot number
    const message = encodeURIComponent("Hello Sawari! I would like to book a bus seat. Can you help me with the available trips?");
    window.open(`https://wa.me/${phoneNumber}?text=${message}`, '_blank');
  };

  if (loading) {
    return <LoadingSpinner fullScreen />;
  }

  const valuePoints = [
    {
      icon: <ShieldCheck className="w-6 h-6 text-emerald-500" />,
      en: "No Waiting",
      ur: "انتظار ختم",
      enDesc: "No more standing at stops not knowing if you'll get a seat.",
      urDesc: "اسٹاپس پر کھڑے ہوکر انتظار ختم۔ اب سیٹ کنفرم۔"
    },
    {
      icon: <MapPin className="w-6 h-6 text-emerald-500" />,
      en: "Live Tracking",
      ur: "لائیو ٹریکنگ",
      enDesc: "Know exactly where your bus or van is.",
      urDesc: "اپنی بس یا وین کو لائیو ٹریک کریں۔"
    },
    {
      icon: <Zap className="w-6 h-6 text-emerald-500" />,
      en: "Easy Booking",
      ur: "آسان بکنگ",
      enDesc: "Book via App, WhatsApp, or Call.",
      urDesc: "ایپ، واٹس ایپ، یا کال کے ذریعے آسان بکنگ۔"
    }
  ];

  const roleDetails = [
    {
      role: "Rider",
      urRole: "رائڈر",
      icon: <Users className="w-10 h-10 text-emerald-500" />,
      enDesc: "Search trips, book seats, track live location, and leave reviews.",
      urDesc: "سفر تلاش کریں، سیٹ بک کریں، لائیو ٹریکنگ کریں اور ریویو دیں۔",
      color: "bg-emerald-50"
    },
    {
      role: "Driver",
      urRole: "ڈرائیور",
      icon: <Bus className="w-10 h-10 text-blue-500" />,
      enDesc: "Manage passenger boarding, update live location, and log expenses.",
      urDesc: "مسافروں کو سوار کریں، لائیو لوکیشن اپ ڈیٹ کریں اور اخراجات لکھیں۔",
      color: "bg-blue-50"
    },
    {
      role: "Kalindar",
      urRole: "کلینڈر",
      icon: <Ticket className="w-10 h-10 text-orange-500" />,
      enDesc: "Manual bookings, instant receipts, and SMS confirmations.",
      urDesc: "مینول بکنگ، فوری رسیدیں اور ایس ایم ایس کنفرمیشن۔",
      color: "bg-orange-50"
    },
    {
      role: "Owner",
      urRole: "مالک",
      icon: <LayoutDashboard className="w-10 h-10 text-purple-500" />,
      enDesc: "Fleet management, staff hiring, analytics, and revenue reports.",
      urDesc: "فلیٹ مینجمنٹ، اسٹاف ہائرنگ، اینالیٹکس اور ریونیو رپورٹس۔",
      color: "bg-purple-50"
    }
  ];

  return (
    <div className="min-h-screen bg-white text-slate-900 font-sans">
      {/* Hero Section */}
      <section className="relative h-[80vh] flex flex-col items-center justify-center overflow-hidden bg-emerald-600 text-white px-6">
        <div className="absolute top-6 right-6 z-10 flex gap-4">
          <LanguageToggle />
        </div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8 }}
          className="text-center z-10"
        >
          <motion.div
            animate={{ scale: [1, 1.05, 1] }}
            transition={{ duration: 3, repeat: Infinity }}
            className="flex items-center justify-center mb-6"
          >
            <Bus className="w-16 h-16 mr-3" />
            <h1 className="text-6xl font-bold tracking-tighter">Sawari</h1>
          </motion.div>
          
          <p className="text-xl opacity-90 mb-10 max-w-md mx-auto leading-relaxed">
            {t(
              "Digitising city-to-city local bus and van services in Pakistan.",
              "پاکستان میں شہر سے شہر لوکل بس اور وین سروسز کو ڈیجیٹل بنانا۔"
            )}
          </p>

          <div className="flex flex-col gap-4 items-center">
            {user ? (
              <div className="flex flex-wrap justify-center gap-4">
                <motion.button
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                  onClick={() => navigate('/rider-home')}
                  className="bg-white text-emerald-600 px-8 py-3 rounded-full font-bold shadow-xl hover:shadow-2xl transition-all"
                >
                  {t("Rider Home", "رائڈر ہوم")}
                </motion.button>
                <motion.button
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                  onClick={() => navigate('/owner-portal')}
                  className="bg-purple-500 text-white px-8 py-3 rounded-full font-bold shadow-xl hover:shadow-2xl transition-all"
                >
                  {t("Owner Portal", "مالک پورٹل")}
                </motion.button>
                <motion.button
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                  onClick={() => navigate('/driver-dashboard')}
                  className="bg-blue-500 text-white px-8 py-3 rounded-full font-bold shadow-xl hover:shadow-2xl transition-all"
                >
                  {t("Driver Dashboard", "ڈرائیور ڈیش بورڈ")}
                </motion.button>
              </div>
            ) : (
              <motion.button
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                onClick={() => navigate('/onboarding')}
                className="bg-emerald-100 text-emerald-700 px-8 py-3 rounded-full font-bold shadow-xl hover:shadow-2xl transition-all"
              >
                {t("How to Use", "استعمال کا طریقہ")}
              </motion.button>
            )}
            
            {!user && (
              <div className="flex flex-col sm:flex-row gap-4 w-full max-w-md">
                <motion.button
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                  onClick={() => navigate('/login')}
                  disabled={loading}
                  className="flex-1 bg-white text-emerald-600 px-8 py-4 rounded-full font-bold text-lg shadow-xl hover:shadow-2xl transition-all flex items-center justify-center gap-3"
                >
                  <LogIn size={20} />
                  {t("Login", "لاگ ان")}
                </motion.button>
                
                <motion.button
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                  onClick={() => navigate('/signup')}
                  disabled={loading}
                  className="flex-1 bg-emerald-500 text-white px-8 py-4 rounded-full font-bold text-lg shadow-xl hover:shadow-2xl transition-all flex items-center justify-center gap-3"
                >
                  <Users size={20} />
                  {t("Sign Up", "سائن اپ")}
                </motion.button>
              </div>
            )}
            
            {!user && (
              <motion.button
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                onClick={handleWhatsAppBooking}
                className="w-full max-w-md bg-green-500 text-white px-8 py-4 rounded-full font-bold text-lg shadow-xl hover:shadow-2xl transition-all flex items-center justify-center gap-3"
              >
                <MessageCircle size={20} />
                {t("WhatsApp Booking", "واٹس ایپ بکنگ")}
              </motion.button>
            )}
            
            {user && (
              <p className="text-sm opacity-70">
                {t("Logged in as", "بطور لاگ ان")} {user.displayName}
              </p>
            )}
          </div>
        </motion.div>

        {/* Decorative background elements */}
        <div className="absolute bottom-0 left-0 w-full h-32 bg-gradient-to-t from-white/10 to-transparent" />
      </section>

      {/* Role Details Section */}
      <section className="py-24 px-6 bg-slate-50">
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-16">
            <h2 className="text-4xl font-black mb-4">{t("One Platform, All Roles", "ایک پلیٹ فارم، تمام کردار")}</h2>
            <p className="text-slate-500">{t("Seamless coordination between owners, drivers, and riders.", "مالکان، ڈرائیوروں اور سواریوں کے درمیان ہموار رابطہ۔")}</p>
          </div>
          
          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-8">
            {roleDetails.map((role, i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, scale: 0.9 }}
                whileInView={{ opacity: 1, scale: 1 }}
                transition={{ delay: i * 0.1 }}
                viewport={{ once: true }}
                className={`${role.color} p-8 rounded-[2.5rem] border border-white shadow-sm hover:shadow-md transition-all`}
              >
                <div className="mb-6">{role.icon}</div>
                <h3 className="text-2xl font-bold mb-4">{t(role.role, role.urRole)}</h3>
                <p className="text-slate-600 text-sm leading-relaxed">
                  {t(role.enDesc, role.urDesc)}
                </p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Value Points */}
      <section className="py-20 px-6 max-w-5xl mx-auto">
        <div className="grid md:grid-cols-3 gap-12">
          {valuePoints.map((point, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.2 }}
              viewport={{ once: true }}
              className="flex flex-col items-center text-center p-8 rounded-3xl bg-slate-50 border border-slate-100 shadow-sm"
            >
              <div className="bg-emerald-100 p-4 rounded-2xl mb-6">
                {point.icon}
              </div>
              <h3 className="text-xl font-bold mb-3">{t(point.en, point.ur)}</h3>
              <p className="text-slate-600 text-sm leading-relaxed">
                {t(point.enDesc, point.urDesc)}
              </p>
            </motion.div>
          ))}
        </div>
      </section>

      {/* App Animation Section */}
      <section className="py-24 px-6 bg-emerald-600 text-white overflow-hidden">
        <div className="max-w-6xl mx-auto grid lg:grid-cols-2 gap-16 items-center">
          <div>
            <h2 className="text-4xl font-black mb-8 leading-tight">
              {t("How it Works", "یہ کیسے کام کرتا ہے")}
            </h2>
            <div className="space-y-8">
              <Step 
                num="01" 
                title={t("Owner Adds Fleet", "مالک فلیٹ شامل کرتا ہے")} 
                desc={t("Owners register vehicles and assign drivers/kalindars.", "مالکان گاڑیاں رجسٹر کرتے ہیں اور ڈرائیور/کلینڈر مقرر کرتے ہیں۔")} 
              />
              <Step 
                num="02" 
                title={t("Rider Books Seat", "رائڈر سیٹ بک کرتا ہے")} 
                desc={t("Riders search for trips and book their preferred seats.", "سواریاں سفر تلاش کرتی ہیں اور اپنی پسندیدہ سیٹ بک کرتی ہیں۔")} 
              />
              <Step 
                num="03" 
                title={t("Live Tracking & Boarding", "لائیو ٹریکنگ اور بورڈنگ")} 
                desc={t("Drivers update location and board passengers via app.", "ڈرائیور لوکیشن اپ ڈیٹ کرتے ہیں اور ایپ کے ذریعے مسافروں کو سوار کرتے ہیں۔")} 
              />
            </div>
          </div>
          
          <div className="relative">
            <motion.div
              animate={{ 
                y: [0, -20, 0],
                rotate: [0, 1, 0]
              }}
              transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
              className="bg-white rounded-[3rem] p-4 shadow-2xl aspect-[9/16] max-w-[320px] mx-auto border-[8px] border-slate-900"
            >
              <div className="h-full bg-slate-50 rounded-[2rem] overflow-hidden flex flex-col">
                <div className="bg-emerald-600 p-4 text-white flex justify-between items-center">
                  <Bus size={20} />
                  <div className="w-8 h-8 bg-white/20 rounded-full" />
                </div>
                <div className="p-4 space-y-4">
                  <div className="h-8 bg-slate-200 rounded-full w-3/4 animate-pulse" />
                  <div className="grid grid-cols-4 gap-2">
                    {[...Array(12)].map((_, i) => (
                      <div key={i} className={`h-8 rounded-lg ${i % 3 === 0 ? 'bg-red-200' : 'bg-emerald-200'}`} />
                    ))}
                  </div>
                  <div className="h-32 bg-slate-200 rounded-2xl w-full animate-pulse" />
                </div>
              </div>
            </motion.div>
            
            {/* Floating elements */}
            <motion.div
              animate={{ x: [-20, 20, -20] }}
              transition={{ duration: 5, repeat: Infinity }}
              className="absolute top-1/4 -left-10 bg-white p-4 rounded-2xl shadow-xl text-slate-900 flex items-center gap-3"
            >
              <div className="bg-emerald-100 p-2 rounded-lg"><Ticket className="text-emerald-600" size={20} /></div>
              <div className="text-xs font-bold">New Booking!</div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* Tutorial Section */}
      <section className="py-24 px-6 max-w-6xl mx-auto">
        <div className="text-center mb-16">
          <h2 className="text-4xl font-black text-slate-900 mb-4">
            {t("App Tutorial", "ایپ ٹیوٹوریل")}
          </h2>
          <p className="text-slate-500 max-w-2xl mx-auto">
            {t("Learn how to make the most of Sawari with our step-by-step guide.", "ہمارے مرحلہ وار گائیڈ کے ساتھ سواری سے بھرپور فائدہ اٹھانا سیکھیں۔")}
          </p>
        </div>

        <div className="grid md:grid-cols-2 gap-12 items-center">
          <div className="space-y-6">
            <TutorialStep 
              title={t("1. Choose Your Role", "1. اپنا کردار منتخب کریں")}
              desc={t("Select whether you are a Rider, Driver, or Owner to get started.", "شروع کرنے کے لیے منتخب کریں کہ آیا آپ سوار، ڈرائیور، یا مالک ہیں۔")}
            />
            <TutorialStep 
              title={t("2. WhatsApp AI Agent", "2. واٹس ایپ AI ایجنٹ")}
              desc={t("No internet? No problem. Chat with our intelligent AI bot on WhatsApp to book seats, check schedules, and get live updates instantly.", "انٹرنیٹ نہیں؟ کوئی مسئلہ نہیں۔ سیٹیں بک کرنے، شیڈول چیک کرنے اور فوری طور پر لائیو اپ ڈیٹس حاصل کرنے کے لیے واٹس ایپ پر ہمارے ذہین AI بوٹ سے بات کریں۔")}
              action={
                <button 
                  onClick={handleWhatsAppBooking}
                  className="mt-4 text-green-600 font-bold flex items-center gap-2 hover:underline"
                >
                  <MessageCircle size={16} /> {t("Chat with AI Agent", "AI ایجنٹ سے بات کریں")}
                </button>
              }
            />
            <TutorialStep 
              title={t("3. Real-time Tracking", "3. ریئل ٹائم ٹریکنگ")}
              desc={t("Track your bus live on the map and know exactly when it will arrive.", "نقشے پر اپنی بس کو لائیو ٹریک کریں اور جانیں کہ یہ کب پہنچے گی۔")}
            />
            <TutorialStep 
              title={t("4. Digital Payments", "4. ڈیجیٹل ادائیگیاں")}
              desc={t("Pay securely through the app or confirm your booking via WhatsApp.", "ایپ کے ذریعے محفوظ طریقے سے ادائیگی کریں یا واٹس ایپ کے ذریعے اپنی بکنگ کی تصدیق کریں۔")}
            />
          </div>
          <div className="bg-slate-900 rounded-[3rem] p-8 aspect-video flex items-center justify-center relative overflow-hidden group cursor-pointer shadow-2xl">
            <div className="absolute inset-0 bg-emerald-600/20 group-hover:bg-emerald-600/10 transition-all" />
            <div className="w-20 h-20 bg-white rounded-full flex items-center justify-center shadow-xl z-10 group-hover:scale-110 transition-all">
              <div className="w-0 h-0 border-t-[12px] border-t-transparent border-l-[20px] border-l-emerald-600 border-b-[12px] border-b-transparent ml-2" />
            </div>
            <p className="absolute bottom-8 text-white/60 text-xs font-bold uppercase tracking-widest">Watch Video Tutorial</p>
          </div>
        </div>
      </section>

      {/* Floating WhatsApp Button */}
      <motion.button
        whileHover={{ scale: 1.1 }}
        whileTap={{ scale: 0.9 }}
        onClick={handleWhatsAppBooking}
        className="fixed bottom-8 right-8 z-50 bg-green-500 text-white p-4 rounded-full shadow-2xl hover:bg-green-600 transition-all flex items-center gap-2 group"
      >
        <MessageCircle size={24} />
        <span className="max-w-0 overflow-hidden group-hover:max-w-xs transition-all duration-500 font-bold whitespace-nowrap">
          {t("Book on WhatsApp", "واٹس ایپ پر بک کریں")}
        </span>
      </motion.button>

      {/* Footer */}
      <footer className="py-10 text-center text-slate-400 text-xs border-t border-slate-100">
        <p>© 2026 Sawari App. All rights reserved.</p>
      </footer>
    </div>
  );
}

function Step({ num, title, desc }: { num: string, title: string, desc: string }) {
  return (
    <div className="flex gap-6">
      <div className="text-4xl font-black opacity-30">{num}</div>
      <div>
        <h3 className="text-xl font-bold mb-2">{title}</h3>
        <p className="opacity-70 text-sm">{desc}</p>
      </div>
    </div>
  );
}

function TutorialStep({ title, desc, action }: { title: string, desc: string, action?: React.ReactNode }) {
  return (
    <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm hover:shadow-md transition-all">
      <h3 className="text-lg font-bold text-slate-900 mb-2">{title}</h3>
      <p className="text-slate-500 text-sm leading-relaxed">{desc}</p>
      {action}
    </div>
  );
}
