import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Star, X, MessageSquare, Send } from 'lucide-react';
import { useLanguage } from '../contexts/LanguageContext';
import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import { db } from '../firebase';
import { useAuth } from '../contexts/AuthContext';

interface ReviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  tripId: string;
  driverId: string;
  tripDetails: string;
}

export default function ReviewModal({ isOpen, onClose, tripId, driverId, tripDetails }: ReviewModalProps) {
  const { t } = useLanguage();
  const { user } = useAuth();
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');
  const [hoveredRating, setHoveredRating] = useState(0);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async () => {
    if (rating === 0 || !user) return;

    setIsSubmitting(true);
    try {
      await addDoc(collection(db, 'reviews'), {
        tripId,
        riderId: user.uid,
        driverId,
        rating,
        comment,
        createdAt: serverTimestamp(),
      });
      onClose();
    } catch (error) {
      console.error("Error submitting review:", error);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-6 bg-black/60 backdrop-blur-sm">
          <motion.div
            initial={{ opacity: 0, scale: 0.9, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.9, y: 20 }}
            className="bg-white w-full max-w-md rounded-[2.5rem] overflow-hidden shadow-2xl"
          >
            <div className="bg-emerald-600 p-8 text-white relative">
              <button 
                onClick={onClose}
                className="absolute top-6 right-6 p-2 hover:bg-white/20 rounded-full transition-colors"
              >
                <X size={20} />
              </button>
              <h2 className="text-2xl font-bold mb-2">{t("Rate Your Travel", "اپنے سفر کی درجہ بندی کریں")}</h2>
              <p className="text-emerald-100 text-sm">{tripDetails}</p>
            </div>

            <div className="p-8 space-y-8">
              {/* Rating Stars */}
              <div className="flex flex-col items-center gap-4">
                <p className="text-sm font-bold text-slate-500 uppercase tracking-widest">
                  {t("Overall Rating", "مجموعی درجہ بندی")}
                </p>
                <div className="flex gap-2">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      onMouseEnter={() => setHoveredRating(star)}
                      onMouseLeave={() => setHoveredRating(0)}
                      onClick={() => setRating(star)}
                      className="transition-transform active:scale-90"
                    >
                      <Star
                        size={40}
                        className={`transition-colors ${
                          (hoveredRating || rating) >= star
                            ? 'fill-yellow-400 text-yellow-400'
                            : 'text-slate-200'
                        }`}
                      />
                    </button>
                  ))}
                </div>
              </div>

              {/* Comment Input */}
              <div className="space-y-3">
                <label className="text-sm font-bold text-slate-500 uppercase tracking-widest flex items-center gap-2">
                  <MessageSquare size={16} />
                  {t("Your Feedback", "آپ کی رائے")}
                </label>
                <textarea
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder={t("Tell us about your experience...", "اپنے تجربے کے بارے میں بتائیں...")}
                  className="w-full bg-slate-50 border border-slate-100 rounded-3xl p-5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-400 min-h-[120px] resize-none"
                />
              </div>

              {/* Submit Button */}
              <button
                disabled={rating === 0 || isSubmitting}
                onClick={handleSubmit}
                className={`w-full py-4 rounded-2xl font-bold text-lg shadow-lg flex items-center justify-center gap-3 transition-all ${
                  rating === 0 || isSubmitting
                    ? 'bg-slate-100 text-slate-400 cursor-not-allowed'
                    : 'bg-emerald-600 text-white hover:bg-emerald-700 active:scale-95'
                }`}
              >
                {isSubmitting ? (
                  <div className="w-6 h-6 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                ) : (
                  <>
                    <Send size={20} />
                    {t("Submit Review", "ریویو جمع کریں")}
                  </>
                )}
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
