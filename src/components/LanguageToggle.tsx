import { useLanguage } from '../contexts/LanguageContext';

export function LanguageToggle() {
  const { language, setLanguage } = useLanguage();

  return (
    <div className="flex items-center gap-2 bg-white/10 backdrop-blur-md p-1 rounded-full border border-white/20">
      <button
        onClick={() => setLanguage('en')}
        className={`px-3 py-1 rounded-full text-xs font-medium transition-all ${
          language === 'en' ? 'bg-white text-emerald-600 shadow-sm' : 'text-white hover:bg-white/10'
        }`}
      >
        English
      </button>
      <button
        onClick={() => setLanguage('ur')}
        className={`px-3 py-1 rounded-full text-xs font-medium transition-all ${
          language === 'ur' ? 'bg-white text-emerald-600 shadow-sm' : 'text-white hover:bg-white/10'
        }`}
      >
        اردو
      </button>
    </div>
  );
}
