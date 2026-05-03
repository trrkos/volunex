import React, { useState, useEffect } from 'react';
import { Helmet } from 'react-helmet-async';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowRight, Globe, MessageCircle, Clock, MoveRight, ArrowUpRight, Zap, Users2, FileSpreadsheet, Sparkles, Heart, HandHeart, Sun, Smile } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { BrandMark } from './ui/BrandMark';

// --- INTRO SEQUENCE COMPONENT ---
const IntroSequence = ({ onComplete }: { onComplete: () => void }) => {
    const [step, setStep] = useState(0);
    const { t } = useTranslation();

    useEffect(() => {
        const t1 = setTimeout(() => setStep(1), 2250);
        const t2 = setTimeout(() => setStep(2), 4650);
        const t3 = setTimeout(() => onComplete(), 7800);

        return () => { clearTimeout(t1); clearTimeout(t2); clearTimeout(t3); };
    }, [onComplete]);

    const wordVariants = {
        hidden: { opacity: 0, y: 14 },
        visible: { opacity: 1, y: 0, transition: { duration: 0.65, ease: [0.22, 1, 0.36, 1] } },
        exit: { opacity: 0, y: -10, transition: { duration: 0.35, ease: "easeOut" } }
    };

    const steps = [
        { word: t('landing.intro.word1'), caption: t('landing.intro.caption1') },
        { word: t('landing.intro.word2'), caption: t('landing.intro.caption2') },
        { word: t('brand.name'), caption: t('landing.intro.caption3'), brand: true },
    ];
    const activeStep = steps[step] ?? steps[2];

    return (
        <motion.div
            className="fixed inset-0 z-[100] flex items-center justify-center pointer-events-none bg-[#0c0a09]"
            exit={{ opacity: 0 }}
            transition={{ duration: 0.65, ease: "easeOut" }}
        >
            <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(255,255,255,0.035),transparent_28%,transparent_72%,rgba(16,185,129,0.045))]" />

            {/* Content Container (On top of blinds until they open) */}
            <div className="relative z-10 min-h-52 w-full max-w-xl px-6 flex items-center justify-center text-center">
                <AnimatePresence mode="wait">
                    <motion.div
                        key={step}
                        variants={wordVariants}
                        initial="hidden"
                        animate="visible"
                        exit="exit"
                        className="min-h-52 flex flex-col items-center justify-center"
                    >
                        <div className={activeStep.brand ? "text-7xl md:text-8xl font-serif text-white tracking-tighter" : "text-5xl md:text-6xl font-serif text-stone-100 font-light italic leading-none"}>
                            {activeStep.brand ? <BrandMark name={activeStep.word} /> : activeStep.word}
                        </div>
                        <div className="mt-6 h-px w-28 bg-emerald-500/70" />
                        <p className="mt-5 min-h-6 text-sm md:text-base font-medium tracking-[0.18em] uppercase text-stone-400">
                            {activeStep.caption}
                        </p>
                    </motion.div>
                </AnimatePresence>
            </div>
        </motion.div>
    );
};

const HeroSection = () => {
    const { t } = useTranslation();

    return (
        <div className="relative h-[100vh] w-full overflow-hidden flex items-center justify-center bg-stone-950">
            {/* Parallax Background Layer */}
            <div className="absolute inset-0 z-0 scale-[1.04]">
                <div className="absolute inset-0 bg-gradient-to-b from-stone-950/60 via-transparent to-stone-950/90 z-10" />
                <div className="h-full w-full bg-[radial-gradient(circle_at_18%_20%,rgba(16,185,129,0.32),transparent_34%),radial-gradient(circle_at_82%_28%,rgba(245,158,11,0.22),transparent_30%),linear-gradient(135deg,#1c1917_0%,#0c0a09_54%,#14532d_100%)]" />
                <div className="absolute inset-x-0 bottom-0 h-1/2 bg-[linear-gradient(180deg,transparent,rgba(12,10,9,0.96))]" />
                <div className="absolute left-[12%] top-[28%] h-44 w-44 rounded-full border border-white/10" />
                <div className="absolute right-[14%] top-[20%] h-28 w-28 rounded-full bg-white/5 blur-sm" />
            </div>

            {/* Typography Layer */}
            <motion.div 
                initial={{ opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
                className="relative z-20 text-center max-w-6xl px-4 flex flex-col items-center"
            >
                <motion.div
                    initial={{ opacity: 0, scale: 0.9, filter: "blur(10px)" }}
                    animate={{ opacity: 1, scale: 1, filter: "blur(0px)" }}
                    transition={{ duration: 1.2, delay: 0.2, ease: [0.22, 1, 0.36, 1] }} 
                >
                    <h1 className="text-[15vw] leading-[0.85] font-serif text-white tracking-tighter mix-blend-overlay opacity-90 select-none">
                        <BrandMark name={t('brand.name')} />
                    </h1>
                </motion.div>
                
                <motion.div
                    initial={{ opacity: 0, y: 40 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.8, duration: 1, ease: "easeOut" }}
                    className="mt-8 md:mt-12 backdrop-blur-sm bg-white/5 border border-white/10 p-6 md:p-8 rounded-3xl max-w-2xl"
                >
                    <p className="text-xl md:text-2xl text-stone-200 font-light leading-relaxed tracking-wide">
                        {t('landing.hero.leadPrefix')} <span className="text-white font-serif italic">{t('landing.hero.empathy')}</span> {t('landing.hero.leadSuffix')}
                    </p>
                </motion.div>

                <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ delay: 1.5, duration: 1 }}
                    className="mt-12"
                >
                     <Link to="/opportunities" className="group flex items-center gap-4 text-white text-lg tracking-widest uppercase text-xs font-bold hover:gap-6 transition-all duration-300">
                        <span className="w-12 h-[1px] bg-white/50 group-hover:bg-white transition-colors" />
                        {t('landing.hero.cta')}
                        <span className="w-12 h-[1px] bg-white/50 group-hover:bg-white transition-colors" />
                     </Link>
                </motion.div>
            </motion.div>
        </div>
    );
};

// --- STICKY MANIFESTO SECTION ---
const StickyCard = ({ text, index }: { text: string, index: number }) => {
    return (
        <div className="sticky top-32 mb-32 last:mb-0">
             <motion.div 
                initial={{ opacity: 0, y: 50, scale: 0.95 }}
                whileInView={{ opacity: 1, y: 0, scale: 1 }}
                viewport={{ margin: "-20% 0px -20% 0px" }}
                transition={{ duration: 0.8 }}
                className={`bg-stone-100 border border-stone-200 p-12 md:p-24 rounded-3xl shadow-xl flex items-center justify-center text-center min-h-[50vh] origin-top`}
                style={{ 
                    rotate: index % 2 === 0 ? -1 : 1,
                    zIndex: index 
                }}
             >
                <p className="text-3xl md:text-5xl lg:text-6xl font-serif text-stone-900 leading-tight">
                    {text}
                </p>
             </motion.div>
        </div>
    )
}

const ManifestoSection = () => {
    const { t } = useTranslation();
    const cards = t('landing.manifesto.cards', { returnObjects: true }) as string[];
    return (
        <section className="py-32 px-4 max-w-5xl mx-auto">
            <div className="mb-24 text-center">
                <span className="text-xs font-bold tracking-widest text-stone-400 uppercase">{t('landing.manifesto.kicker')}</span>
            </div>
            <StickyCard index={1} text={cards[0] || ''} />
            <StickyCard index={2} text={cards[1] || ''} />
            <StickyCard index={3} text={cards[2] || ''} />
        </section>
    )
}

// --- COMPARISON SECTION ---
const ComparisonSection = () => {
    const [activeTab, setActiveTab] = useState<'old' | 'new'>('old');
    const { t } = useTranslation();

    return (
        <section className="relative py-32 bg-stone-50 overflow-hidden">
            <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                
                {/* Header & Toggle */}
                <div className="flex flex-col items-center mb-20">
                    <motion.h2 
                        initial={{ opacity: 0, y: 20 }}
                        whileInView={{ opacity: 1, y: 0 }}
                        viewport={{ once: true }}
                        className="text-4xl md:text-7xl font-serif mb-6 text-center text-stone-900 tracking-tight"
                    >
                        {activeTab === 'old' ? t('landing.comparison.titleOld') : t('landing.comparison.titleNew')}
                    </motion.h2>
                    <p className="text-stone-500 max-w-lg text-center mb-10 font-light text-lg">
                        {activeTab === 'old' 
                            ? t('landing.comparison.subtitleOld')
                            : t('landing.comparison.subtitleNew')}
                    </p>
                    
                    <div className="relative inline-flex bg-white p-2 rounded-full border border-stone-200 shadow-sm">
                        <div 
                            className={`absolute top-2 bottom-2 w-[calc(50%-8px)] bg-stone-900 rounded-full shadow-md transition-all duration-500 ease-[0.22,1,0.36,1] ${activeTab === 'old' ? 'left-2' : 'left-[calc(50%+4px)]'}`}
                        />
                        <button 
                            onClick={() => setActiveTab('old')}
                            className={`relative z-10 px-10 py-4 rounded-full text-sm font-medium transition-colors duration-300 ${activeTab === 'old' ? 'text-white' : 'text-stone-500 hover:text-stone-900'}`}
                        >
                            {t('landing.comparison.toggleOld')}
                        </button>
                        <button 
                            onClick={() => setActiveTab('new')}
                            className={`relative z-10 px-10 py-4 rounded-full text-sm font-medium transition-colors duration-300 ${activeTab === 'new' ? 'text-white' : 'text-stone-500 hover:text-stone-900'}`}
                        >
                            {t('landing.comparison.toggleNew')}
                        </button>
                    </div>
                </div>

                {/* Content Stage */}
                <div className="relative min-h-[500px] flex items-center justify-center">
                    <AnimatePresence mode="wait">
                        {activeTab === 'old' ? (
                            <motion.div 
                                key="old"
                                initial={{ opacity: 0, scale: 0.95, filter: "blur(10px)" }}
                                animate={{ opacity: 1, scale: 1, filter: "blur(0px)" }}
                                exit={{ opacity: 0, scale: 1.05, filter: "blur(10px)" }}
                                transition={{ duration: 0.5 }}
                                className="relative w-full max-w-4xl h-[450px]"
                            >
                                <motion.div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-full max-w-2xl bg-white p-16 rounded-sm border border-stone-300 shadow-2xl rotate-[-2deg]">
                                     <div className="space-y-6 opacity-30 grayscale blur-[1px]">
                                        <div className="h-4 bg-stone-900 w-3/4 rounded" />
                                        <div className="h-4 bg-stone-900 w-full rounded" />
                                        <div className="h-4 bg-stone-900 w-5/6 rounded" />
                                        <div className="h-4 bg-stone-900 w-1/2 rounded" />
                                     </div>
                                </motion.div>

                                <motion.div 
                                    animate={{ y: [0, -10, 0], rotate: [5, 8, 5] }} 
                                    transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }} 
                                    className="absolute top-0 right-[5%] bg-[#fffcdb] text-stone-800 p-8 shadow-xl rotate-[6deg] max-w-[280px] z-20 font-serif italic"
                                >
                                    <FileSpreadsheet className="mb-4 text-amber-600" size={32} />
                                    <p className="font-serif leading-tight text-xl break-words">{t('landing.comparison.oldNote1')}</p>
                                </motion.div>

                                <motion.div 
                                    animate={{ y: [0, 15, 0], rotate: [-4, -6, -4] }} 
                                    transition={{ duration: 5, repeat: Infinity, delay: 0.5, ease: "easeInOut" }} 
                                    className="absolute bottom-10 left-[10%] bg-white p-6 shadow-xl rotate-[-4deg] max-w-[260px] z-20 border border-stone-100 rounded-lg"
                                >
                                    <div className="flex items-center gap-2 mb-3 text-red-500">
                                        <MessageCircle size={20} />
                                        <span className="text-xs font-bold uppercase tracking-widest">Alarm</span>
                                    </div>
                                    <p className="text-stone-600 italic font-serif text-lg">{t('landing.comparison.oldNote2')}</p>
                                </motion.div>
                            </motion.div>
                        ) : (
                            <motion.div 
                                key="new"
                                initial={{ opacity: 0, y: 40 }}
                                animate={{ opacity: 1, y: 0 }}
                                exit={{ opacity: 0, y: -40 }}
                                transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
                                className="w-full max-w-5xl"
                            >
                                <div className="grid grid-cols-1 md:grid-cols-3 gap-6 h-[450px]">
                                    <div className="col-span-1 md:col-span-2 bg-white rounded-[2rem] p-10 border border-stone-200 shadow-2xl shadow-stone-200/40 relative overflow-hidden group hover:border-emerald-200/50 transition-colors duration-500">
                                        <div className="flex justify-between items-center mb-10">
                                            <div>
                                                <h3 className="text-2xl font-serif text-stone-900">{t('landing.comparison.monitoring')}</h3>
                                                <p className="text-xs text-stone-400 uppercase tracking-widest mt-2">Real-time Data</p>
                                            </div>
                                            <div className="w-10 h-10 bg-emerald-50 text-emerald-600 rounded-full flex items-center justify-center">
                                                <Zap size={20} />
                                            </div>
                                        </div>

                                        <div className="space-y-4 relative z-10">
                                            {[1, 2].map((i) => (
                                                <motion.div 
                                                    key={i}
                                                    initial={{ x: -20, opacity: 0 }}
                                                    animate={{ x: 0, opacity: 1 }}
                                                    transition={{ delay: i * 0.1 }}
                                                    className="flex items-center justify-between p-4 bg-stone-50/50 rounded-xl border border-stone-100 hover:bg-white hover:shadow-lg transition-all cursor-default"
                                                >
                                                    <div className="flex items-center gap-4">
                                                        <div className="w-10 h-10 rounded-full bg-stone-200 flex items-center justify-center text-stone-500"><Users2 size={18} /></div>
                                                        <div>
                                                            <div className="text-sm font-semibold text-stone-900">{t('landing.comparison.newApplication')}</div>
                                                            <div className="text-xs text-stone-500">{t('landing.comparison.justNow')}</div>
                                                        </div>
                                                    </div>
                                                    <div className="w-2 h-2 bg-emerald-500 rounded-full" />
                                                </motion.div>
                                            ))}
                                        </div>
                                        
                                        <div className="absolute bottom-0 left-0 right-0 h-48 opacity-5">
                                             <div className="flex items-end justify-between px-10 gap-4 h-full">
                                                {[40, 70, 50, 80, 60, 90, 75, 45, 65, 85].map((h, i) => (
                                                    <motion.div 
                                                        key={i} 
                                                        initial={{ height: 0 }}
                                                        animate={{ height: `${h}%` }}
                                                        transition={{ duration: 1, delay: i * 0.05 }}
                                                        className="w-full bg-stone-900 rounded-t-lg" 
                                                    />
                                                ))}
                                             </div>
                                        </div>
                                    </div>

                                    <div className="flex flex-col gap-6">
                                        <div className="flex-1 bg-stone-900 rounded-[2rem] p-8 text-white relative overflow-hidden flex flex-col justify-center items-center text-center">
                                            <div className="absolute inset-0 bg-gradient-to-br from-white/10 to-transparent" />
                                            <Sparkles size={32} className="mb-4 text-amber-300" />
                                            <h4 className="font-serif text-xl mb-2">{t('landing.comparison.aiTitle')}</h4>
                                            <p className="text-sm text-stone-400 font-light">{t('landing.comparison.aiDesc')}</p>
                                        </div>

                                        <div className="flex-1 bg-emerald-50 rounded-[2rem] p-8 border border-emerald-100 flex flex-col justify-between">
                                            <div className="flex justify-between items-start">
                                                <span className="text-xs uppercase tracking-widest text-emerald-800">Status</span>
                                                <div className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse" />
                                            </div>
                                            <div className="text-3xl font-serif text-emerald-900">100%</div>
                                        </div>
                                    </div>
                                </div>
                            </motion.div>
                        )}
                    </AnimatePresence>
                </div>
            </div>
        </section>
    );
}

// --- PRINCIPLES SECTION ---
const PrincipleCard = ({ title, desc, num }: { title: string, desc: string, num: string }) => (
    <motion.div 
        className="min-w-[320px] md:min-w-[420px] p-10 md:p-14 border-r border-stone-200 flex flex-col justify-between h-[450px] bg-white hover:bg-stone-50 transition-colors group relative"
        whileHover={{ y: -5 }}
    >
        <div>
            <span className="text-sm font-bold tracking-widest text-stone-300 mb-6 block font-mono">/ 0{num}</span>
            <h3 className="text-4xl font-serif text-stone-900 mb-6 leading-[1.1] group-hover:translate-x-2 transition-transform duration-500">{title}</h3>
        </div>
        <div>
            <p className="text-stone-500 font-light leading-relaxed max-w-xs text-lg">{desc}</p>
            <div className="mt-10 opacity-0 group-hover:opacity-100 transition-opacity duration-500 text-stone-900">
                <MoveRight size={32} strokeWidth={1} />
            </div>
        </div>
    </motion.div>
)

const PrinciplesSection = () => {
    const { t } = useTranslation();
    const items = t('landing.principles.items', { returnObjects: true }) as Array<{ num: string; title: string; desc: string }>;
    return (
        <section className="bg-white border-b border-stone-200 overflow-hidden">
            <div className="py-24 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto border-b border-stone-100 flex justify-between items-end">
                <h2 className="text-sm font-bold uppercase tracking-widest text-stone-400">{t('landing.principles.title')}</h2>
                <div className="hidden md:block text-stone-300">
                    Scroll <ArrowRight className="inline ml-2" size={14} />
                </div>
            </div>
            <div className="flex overflow-x-auto no-scrollbar pb-0 border-b border-stone-200 cursor-grab active:cursor-grabbing">
                <div className="flex pl-4 md:pl-[max(0px,calc((100vw-80rem)/2))]">
                    {items.map((p) => (
                        <React.Fragment key={p.num}>
                            <PrincipleCard num={p.num} title={p.title} desc={p.desc} />
                        </React.Fragment>
                    ))}
                </div>
            </div>
        </section>
    )
}

// --- BENTO GRID STATS ---
const CommunityBento = () => {
    const { t } = useTranslation();
    return (
        <section className="py-40 bg-stone-50">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                <div className="mb-24 flex flex-col md:flex-row items-end justify-between gap-8">
                    <div className="max-w-2xl">
                        <h2 className="text-5xl md:text-7xl font-serif text-stone-900 mb-8 tracking-tight">{t('landing.community.title')}</h2>
                        <p className="text-stone-500 text-xl font-light leading-relaxed">
                            {t('landing.community.subtitle')}
                        </p>
                    </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-4 grid-rows-4 md:grid-rows-2 gap-6 h-auto md:h-[700px]">
                    {/* Large Photo Card */}
                    <motion.div 
                        initial={{ opacity: 0, scale: 0.95 }}
                        whileInView={{ opacity: 1, scale: 1 }}
                        transition={{ duration: 0.5 }}
                        className="col-span-1 md:col-span-2 row-span-2 relative rounded-[2rem] overflow-hidden group shadow-2xl"
                    >
                        <div className="absolute inset-0 bg-[radial-gradient(circle_at_20%_18%,rgba(255,255,255,0.45),transparent_26%),radial-gradient(circle_at_75%_30%,rgba(16,185,129,0.34),transparent_28%),linear-gradient(135deg,#064e3b_0%,#1c1917_58%,#92400e_100%)] transition-transform duration-[2s] ease-out group-hover:scale-105" />
                        <div className="absolute left-10 top-10 flex -space-x-4">
                            {['Д', 'В', 'О', '+'].map((item, index) => (
                                <div
                                    key={item}
                                    className={`flex h-14 w-14 items-center justify-center rounded-full border-2 border-white/70 text-sm font-bold shadow-lg ${index === 3 ? 'bg-stone-950 text-white' : 'bg-white/90 text-stone-800'}`}
                                >
                                    {item}
                                </div>
                            ))}
                        </div>
                        <div className="absolute inset-0 bg-black/20 group-hover:bg-black/10 transition-colors duration-500" />
                        <div className="absolute bottom-10 left-10 text-white">
                            <div className="text-7xl font-serif font-medium mb-2 tracking-tighter">15+</div>
                            <div className="text-sm uppercase tracking-widest opacity-80 border-t border-white/30 pt-4 inline-block">{t('landing.community.volunteersWithUs')}</div>
                        </div>
                    </motion.div>

                    {/* Stat Card 1 */}
                    <motion.div 
                         initial={{ opacity: 0, y: 20 }}
                         whileInView={{ opacity: 1, y: 0 }}
                         transition={{ duration: 0.5, delay: 0.1 }}
                         className="col-span-1 md:col-span-1 row-span-1 bg-white p-10 rounded-[2rem] border border-stone-100 flex flex-col justify-between hover:shadow-xl transition-all hover:-translate-y-1"
                    >
                        <div className="w-12 h-12 bg-amber-50 text-amber-700 rounded-2xl flex items-center justify-center">
                            <Clock size={24} />
                        </div>
                        <div>
                            <div className="text-5xl font-serif text-stone-900 mb-2">890</div>
                            <div className="text-xs text-stone-400 uppercase tracking-widest">{t('landing.community.hours')}</div>
                        </div>
                    </motion.div>

                    {/* Stat Card 2 (Dark) */}
                    <motion.div 
                        initial={{ opacity: 0, y: 20 }}
                        whileInView={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.5, delay: 0.2 }}
                        className="col-span-1 md:col-span-1 row-span-1 bg-stone-900 p-10 rounded-[2rem] flex flex-col justify-between text-stone-50 hover:bg-stone-800 transition-colors"
                    >
                        <div className="w-12 h-12 bg-white/10 rounded-2xl flex items-center justify-center backdrop-blur-md">
                            <Globe size={24} />
                        </div>
                        <div>
                            <div className="text-5xl font-serif mb-2">12</div>
                            <div className="text-xs text-stone-400 uppercase tracking-widest">{t('landing.community.cities')}</div>
                        </div>
                    </motion.div>

                    {/* Wide Text/Stat Card */}
                    <motion.div 
                        initial={{ opacity: 0, y: 20 }}
                        whileInView={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.5, delay: 0.3 }}
                        className="col-span-1 md:col-span-2 row-span-1 bg-stone-200 p-10 rounded-[2rem] flex items-center justify-between relative overflow-hidden group"
                    >
                         <div className="relative z-10 max-w-sm">
                            <h3 className="text-3xl font-serif text-stone-900 mb-3">{t('landing.community.trendingTitle')}</h3>
                            <p className="text-stone-600 text-sm leading-relaxed">{t('landing.community.trendingDesc')}</p>
                         </div>
                         <div className="hidden md:flex gap-4 relative z-10">
                            <div className="w-20 h-20 rounded-full bg-white flex items-center justify-center shadow-lg group-hover:scale-110 transition-transform">
                                <ArrowUpRight size={32} className="text-stone-900" />
                            </div>
                         </div>
                         <div className="absolute inset-0 bg-gradient-to-r from-transparent via-transparent to-white/40 pointer-events-none" />
                    </motion.div>
                </div>
            </div>
        </section>
    )
}

// --- FRIENDLY CTA SECTION (New Cute Design) ---
const FloatingIcon = ({ icon: Icon, delay, x, y, color: _color, size = 24 }: { icon: React.ElementType; delay: number; x: string; y: string; color: string; size?: number }) => (
    <motion.div
        animate={{ y: [0, -15, 0], rotate: [0, 5, -5, 0] }}
        transition={{ duration: 4, delay: delay, repeat: Infinity, ease: "easeInOut" }}
        className={`absolute ${x} ${y} p-4 bg-white/80 backdrop-blur-md rounded-full shadow-lg/20 border border-white/40 hidden md:flex items-center justify-center`}
    >
        <Icon size={size} fill="currentColor" className="drop-shadow-sm" />
    </motion.div>
)

const FriendlyCTA = () => {
    const { t } = useTranslation();
    // Tailwind CDN can't reliably generate dynamic classes like `text-${color}-500`.
    // Keep classes explicit to ensure colors always render.
    const floatingIconTone: Record<'rose' | 'amber' | 'yellow' | 'emerald', string> = {
        rose: 'text-rose-500',
        amber: 'text-amber-500',
        yellow: 'text-yellow-500',
        emerald: 'text-emerald-500',
    };

    return (
        <section className="relative py-32 px-4 bg-gradient-to-b from-stone-50 to-orange-50/50 overflow-hidden">
            {/* Background Decorations */}
            <div className="absolute top-0 left-0 w-full h-full overflow-hidden pointer-events-none">
                 <div className="absolute top-10 left-10 w-96 h-96 bg-yellow-200/20 rounded-full blur-[100px]" />
                 <div className="absolute bottom-10 right-10 w-[500px] h-[500px] bg-rose-200/20 rounded-full blur-[120px]" />
            </div>

            <div className={floatingIconTone.rose}>
                <FloatingIcon icon={Heart} delay={0} x="top-20 left-[20%]" y="" color="rose" size={28} />
            </div>
            <div className={floatingIconTone.amber}>
                <FloatingIcon icon={HandHeart} delay={1.5} x="bottom-32 right-[20%]" y="" color="amber" size={32} />
            </div>
            <div className={floatingIconTone.yellow}>
                <FloatingIcon icon={Sun} delay={0.5} x="top-32 right-[15%]" y="" color="yellow" size={28} />
            </div>
            <div className={floatingIconTone.emerald}>
                <FloatingIcon icon={Smile} delay={2} x="bottom-20 left-[15%]" y="" color="emerald" size={24} />
            </div>

            <div className="relative z-10 max-w-4xl mx-auto text-center">
                <motion.div
                    initial={{ opacity: 0, scale: 0.9 }}
                    whileInView={{ opacity: 1, scale: 1 }}
                    transition={{ duration: 0.8 }}
                    className="bg-white/40 backdrop-blur-xl border border-white/50 p-12 md:p-20 rounded-[3rem] shadow-xl shadow-orange-100/50"
                >
                    <motion.div 
                        initial={{ opacity: 0, y: 20 }}
                        whileInView={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.2 }}
                    >
                        <h2 className="text-4xl md:text-6xl font-serif text-stone-800 mb-6 leading-tight">
                            {t('landing.cta.titleLine1')} <br />
                            <span className="text-amber-600 italic">{t('landing.cta.titleLine2')}</span>
                        </h2>
                        <p className="text-stone-600 text-lg md:text-xl font-light mb-10 max-w-xl mx-auto leading-relaxed">
                            {t('landing.cta.subtitle')}
                        </p>
                    </motion.div>

                    <Link to="/opportunities">
                        <motion.button 
                            whileHover={{ scale: 1.05, boxShadow: "0 20px 40px rgba(245, 158, 11, 0.2)" }}
                            whileTap={{ scale: 0.95 }}
                            className="bg-stone-900 text-white px-10 py-5 rounded-full text-lg font-medium shadow-lg shadow-stone-900/10 flex items-center gap-3 mx-auto transition-all"
                        >
                            <Heart size={20} className="text-rose-400" fill="currentColor" />
                            {t('landing.cta.button')}
                        </motion.button>
                    </Link>

                    <div className="mt-10 flex items-center justify-center gap-4 opacity-70">
                          <div className="flex -space-x-3">
                            {['Д', 'В', 'О', '+'].map((item, index) => (
                                <div
                                    key={item}
                                    className={`flex h-10 w-10 items-center justify-center rounded-full border-2 border-white text-xs font-bold shadow-sm ${index === 3 ? 'bg-stone-900 text-white' : 'bg-amber-50 text-stone-700'}`}
                                >
                                    {item}
                                </div>
                            ))}
                          </div>
                         <span className="text-sm text-stone-500 font-medium">{t('landing.cta.socialProof')}</span>
                    </div>
                </motion.div>
            </div>
        </section>
    )
}

const isUsefulImage = (src?: string | null): src is string => {
    const normalized = (src ?? '').trim();
    return normalized.length > 0 && !normalized.includes('placeholder.svg');
};

const StoryCover: React.FC<{ src?: string | null; title: string }> = ({ src, title }) => {
    const [failed, setFailed] = useState(false);

    if (!isUsefulImage(src) || failed) {
        return (
            <div className="aspect-video w-full bg-gradient-to-br from-emerald-50 via-amber-50 to-stone-100 flex items-center justify-center">
                <div className="text-center px-6">
                    <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-white/90 text-emerald-700 shadow-sm">
                        <HandHeart size={24} />
                    </div>
                    <p className="text-sm font-medium text-stone-700">История доброго дела</p>
                </div>
            </div>
        );
    }

    return (
        <img
            src={src}
            alt={title}
            className="aspect-video w-full object-cover"
            loading="lazy"
            onError={() => setFailed(true)}
        />
    );
};

const ImpactStoriesSection: React.FC = () => {
    const [stories, setStories] = useState<Array<{ id: string; title: string; content: string; imageUrl?: string | null }>>([]);

    useEffect(() => {
        const baseUrl = (import.meta.env.VITE_API_BASE_URL ?? '').trim().replace(/\/+$/, '');
        fetch(`${baseUrl}/stories?limit=3&offset=0`)
            .then((res) => (res.ok ? res.json() : []))
            .then((data: Array<{ id: string; title: string; content: string; imageUrl?: string | null }>) => setStories(data))
            .catch(() => setStories([]));
    }, []);

    return (
        <motion.section
            initial={{ opacity: 0, y: 30 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.6 }}
            className="py-24 bg-white border-t border-stone-200"
        >
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-6 mb-10">
                    <div>
                        <p className="text-xs uppercase tracking-[0.24em] text-stone-500 mb-3">Истории добрых дел</p>
                        <h2 className="text-4xl md:text-5xl font-serif text-stone-900">
                            Посмотрите, как добрые дела меняют жизнь
                        </h2>
                    </div>
                    <Link to="/stories" className="text-stone-700 hover:text-stone-900 font-medium">
                        Все истории →
                    </Link>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    {stories.map((story) => (
                        <motion.article
                            key={story.id}
                            whileHover={{ y: -4 }}
                            className="rounded-3xl border border-stone-200 bg-stone-50 overflow-hidden"
                        >
                            <StoryCover src={story.imageUrl} title={story.title} />
                            <div className="p-5">
                                <h3 className="text-2xl font-serif text-stone-900 mb-2 line-clamp-2">{story.title}</h3>
                                <p className="text-stone-600 line-clamp-3">{story.content}</p>
                                <Link to="/stories" className="inline-block mt-4 text-sm font-medium text-stone-700 underline underline-offset-4">
                                    Читать далее
                                </Link>
                            </div>
                        </motion.article>
                    ))}
                </div>
            </div>
        </motion.section>
    );
}

export const LandingPage: React.FC = () => {
    const { t } = useTranslation();
    const [showIntro, setShowIntro] = useState(false);

    useEffect(() => {
        setShowIntro(true);
    }, []);

    return (
        <div className="bg-stone-50 min-h-screen">
            <Helmet>
                <title>{t('brand.metaTitle')}</title>
                <meta name="description" content={t('brand.metaDescription')} />
                <meta property="og:title" content={t('brand.metaTitle')} />
                <meta property="og:description" content={t('brand.metaDescription')} />
            </Helmet>
            <AnimatePresence>
                {showIntro && <IntroSequence onComplete={() => setShowIntro(false)} />}
            </AnimatePresence>
            <HeroSection />
            <ManifestoSection />
            <ComparisonSection />
            <PrinciplesSection />
            <CommunityBento />
            <FriendlyCTA />
            <ImpactStoriesSection />
        </div>
    );
};
