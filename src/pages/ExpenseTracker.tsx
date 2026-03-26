import React, { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import { useNavigate } from 'react-router-dom';
import { useLanguage } from '../contexts/LanguageContext';
import { ChevronLeft, Fuel, Receipt, Wrench, Coffee, Plus, Camera, DollarSign, Trash2 } from 'lucide-react';
import { collection, query, where, onSnapshot, addDoc, deleteDoc, doc } from 'firebase/firestore';
import { db, auth } from '../firebase';
import { Expense } from '../types';

const categories = [
  { id: 'Fuel', icon: <Fuel />, color: 'bg-orange-500', en: 'Fuel', ur: 'فیول' },
  { id: 'Toll', icon: <Receipt />, color: 'bg-blue-500', en: 'Toll Plaza', ur: 'ٹول پلازہ' },
  { id: 'Maintenance', icon: <Wrench />, color: 'bg-red-500', en: 'Maintenance', ur: 'مینٹیننس' },
  { id: 'Meal', icon: <Coffee />, color: 'bg-emerald-500', en: 'Meal/Tea', ur: 'کھانا/چائے' },
  { id: 'Other', icon: <Plus />, color: 'bg-slate-500', en: 'Other', ur: 'دیگر' },
];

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

export default function ExpenseTracker() {
  const { t } = useLanguage();
  const navigate = useNavigate();
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [showAdd, setShowAdd] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [amount, setAmount] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  // Mock trip ID for now
  const tripId = 'trip1';

  useEffect(() => {
    const q = query(collection(db, 'expenses'), where('tripId', '==', tripId));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      setExpenses(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Expense)));
    }, (err) => {
      handleFirestoreError(err, OperationType.LIST, 'expenses');
    });
    return () => unsubscribe();
  }, []);

  const handleSave = async () => {
    if (!selectedCategory || !amount) return;
    setIsSaving(true);
    try {
      await addDoc(collection(db, 'expenses'), {
        tripId,
        category: selectedCategory,
        amount: parseFloat(amount),
        timestamp: new Date().toISOString(),
        driverId: 'd1'
      });
      setShowAdd(false);
      setSelectedCategory(null);
      setAmount('');
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'expenses');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'expenses', id));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, 'expenses');
    }
  };

  const totalExpenses = expenses.reduce((sum, e) => sum + e.amount, 0);

  return (
    <div className="min-h-screen bg-slate-900 text-white pb-32">
      {/* Header */}
      <div className="bg-slate-800 p-6 flex items-center gap-4 sticky top-0 z-10 border-b border-slate-700">
        <button onClick={() => navigate(-1)} className="p-2 hover:bg-slate-700 rounded-full">
          <ChevronLeft />
        </button>
        <h1 className="font-bold text-lg">{t("Expense Tracker", "اخراجات کا حساب")}</h1>
      </div>

      {/* Summary Card */}
      <section className="p-6">
        <div className="bg-gradient-to-br from-emerald-600 to-emerald-800 p-8 rounded-[2.5rem] shadow-xl shadow-emerald-900/20">
          <div className="flex justify-between items-center mb-4">
            <p className="text-xs font-bold uppercase tracking-widest opacity-70">{t("Today's Summary", "آج کا خلاصہ")}</p>
            <DollarSign size={20} className="opacity-50" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-4xl font-black">Rs. {totalExpenses}</span>
            <span className="text-xs opacity-70">{t("Total Expenses", "کل اخراجات")}</span>
          </div>
        </div>
      </section>

      {/* Categories Grid */}
      <section className="px-6 py-4">
        <h2 className="text-sm font-bold text-slate-500 uppercase tracking-widest mb-6">{t("Add New Expense", "نیا خرچہ ڈالیں")}</h2>
        <div className="grid grid-cols-2 gap-4">
          {categories.map((cat) => (
            <button
              key={cat.id}
              onClick={() => {
                setSelectedCategory(cat.id);
                setShowAdd(true);
              }}
              className="bg-slate-800/50 p-6 rounded-3xl border border-slate-800 flex flex-col items-center gap-4 hover:bg-slate-800 transition-all group"
            >
              <div className={`${cat.color} w-12 h-12 rounded-2xl flex items-center justify-center shadow-lg group-hover:scale-110 transition-transform`}>
                {cat.icon}
              </div>
              <span className="font-bold text-sm">{t(cat.en, cat.ur)}</span>
            </button>
          ))}
        </div>
      </section>

      {/* Recent Expenses */}
      <section className="px-6 py-8">
        <h2 className="text-sm font-bold text-slate-500 uppercase tracking-widest mb-6">{t("Recent Entries", "حالیہ اندراجات")}</h2>
        <div className="space-y-4">
          {expenses.map((e) => (
            <div key={e.id} className="bg-slate-800/30 p-4 rounded-2xl border border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-4">
                <div className="w-10 h-10 bg-slate-700 rounded-xl flex items-center justify-center text-slate-400">
                  {categories.find(c => c.id === e.category)?.icon}
                </div>
                <div>
                  <p className="font-bold text-sm">{t(categories.find(c => c.id === e.category)?.en || '', categories.find(c => c.id === e.category)?.ur || '')}</p>
                  <p className="text-[10px] text-slate-500">{new Date(e.timestamp).toLocaleTimeString()}</p>
                </div>
              </div>
              <div className="flex items-center gap-4">
                <span className="font-bold text-emerald-500">Rs. {e.amount}</span>
                <button onClick={() => e.id && handleDelete(e.id)} className="text-slate-600 hover:text-red-500">
                  <Trash2 size={16} />
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Add Expense Modal */}
      {showAdd && (
        <div className="fixed inset-0 bg-slate-950/90 backdrop-blur-sm z-50 flex items-end">
          <motion.div
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            className="bg-slate-900 w-full p-8 rounded-t-[3rem] border-t border-slate-800"
          >
            <div className="flex justify-between items-center mb-8">
              <h3 className="text-2xl font-bold">
                {t(`Enter ${selectedCategory} Amount`, `${t(categories.find(c => c.id === selectedCategory)?.en || '', categories.find(c => c.id === selectedCategory)?.ur || '')} کی رقم لکھیں`)}
              </h3>
              <button onClick={() => setShowAdd(false)} className="text-slate-500">{t("Cancel", "کینسل")}</button>
            </div>

            <div className="relative mb-8">
              <span className="absolute left-6 top-1/2 -translate-y-1/2 text-3xl font-bold text-slate-600">Rs.</span>
              <input
                autoFocus
                type="number"
                placeholder="0"
                className="w-full bg-slate-800 text-white text-5xl font-black pl-20 pr-6 py-8 rounded-3xl focus:outline-none focus:ring-4 focus:ring-emerald-500/20"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
              />
            </div>

            <div className="flex gap-4 mb-8">
              <button className="flex-1 bg-slate-800 py-4 rounded-2xl font-bold flex items-center justify-center gap-2">
                <Camera size={20} />
                {t("Add Receipt", "رسید کی فوٹو")}
              </button>
            </div>

            <button
              disabled={!amount || isSaving}
              onClick={handleSave}
              className="w-full bg-emerald-600 py-5 rounded-3xl font-bold text-xl shadow-2xl shadow-emerald-900/40 hover:bg-emerald-700 transition-all disabled:opacity-50"
            >
              {isSaving ? t("Saving...", "محفوظ ہو رہا ہے...") : t("Save Expense", "خرچہ محفوظ کریں")}
            </button>
          </motion.div>
        </div>
      )}
    </div>
  );
}
