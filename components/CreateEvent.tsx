/* eslint-disable react-hooks/exhaustive-deps -- existing intentionally excluded; see LINT-WARNINGS.md */
import React, { useEffect, useMemo, useState } from 'react';
import { PageContainer } from './ui/Layouts';
import { Calendar, MapPin, Image as ImageIcon, Sparkles, ArrowRight, Layers, Users, AlignLeft } from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useAppStore } from '../store';
import { Opportunity, OpportunityType } from '../types';
import { Button, FormError, SelectField, TextAreaField, TextField, toast } from './ui';
import { useTranslation } from 'react-i18next';
import { parseFormError } from '../hooks/useFormError';

export const CreateEventPage = () => {
    const navigate = useNavigate();
    const { id } = useParams();
    const { createOpportunity, updateOpportunity, opportunities, currentUser, orgMembers } = useAppStore();
    const { t } = useTranslation();
    const editing = Boolean(id);
    const existing = useMemo(() => (editing ? opportunities.find((o) => o.id === id) ?? null : null), [editing, id, opportunities]);
    const orgId = currentUser ? (orgMembers.find((m) => m.userId === currentUser.id)?.organizationId ?? `org_${currentUser.id}`) : '';

    // Form State
    const [title, setTitle] = useState(existing?.title ?? '');
    const [description, setDescription] = useState(existing?.description ?? '');
    const [date, setDate] = useState(existing?.date ?? '');
    const [location, setLocation] = useState(existing?.location ?? '');
    const [category, setCategory] = useState(existing?.category ?? 'Экология');
    const [type, setType] = useState(existing?.type === OpportunityType.REMOTE ? 'Онлайн / Удаленно' : existing?.type === OpportunityType.LONG_TERM ? 'Долгосрочный проект' : 'Офлайн мероприятие');
    const [lat, setLat] = useState(existing?.geo ? String(existing.geo.lat) : '');
    const [lng, setLng] = useState(existing?.geo ? String(existing.geo.lng) : '');
    const [formErrors, setFormErrors] = useState<{ field?: string; message: string }[]>([]);

    useEffect(() => {
        if (!editing || !existing) return;
        setTitle(existing.title ?? '');
        setDescription(existing.description ?? '');
        setDate(existing.date ?? '');
        setLocation(existing.location ?? '');
        setCategory(existing.category ?? 'Экология');
        setType(existing.type === OpportunityType.REMOTE ? 'Онлайн / Удаленно' : existing.type === OpportunityType.LONG_TERM ? 'Долгосрочный проект' : 'Офлайн мероприятие');
        setLat(existing.geo ? String(existing.geo.lat) : '');
        setLng(existing.geo ? String(existing.geo.lng) : '');
    }, [editing, existing?.id]);

    const handlePublish = async () => {
        const typeNormalized = type.trim();
        const mappedType =
            typeNormalized === 'Онлайн / Удаленно'
                ? OpportunityType.REMOTE
                : typeNormalized === 'Долгосрочный проект'
                    ? OpportunityType.LONG_TERM
                    : typeNormalized === 'Сбор средств'
                        ? OpportunityType.REMOTE
                        : OpportunityType.EVENT;

        if (!title || !description) {
            toast.error(t('toast.requiredFields'), { title: t('toast.formCheckTitle') });
            return;
        }

        if (mappedType !== OpportunityType.REMOTE && !location.trim()) {
            toast.error('Укажите адрес/место проведения.', { title: t('toast.formCheckTitle') });
            return;
        }

        const latStr = lat.trim();
        const lngStr = lng.trim();
        const hasCoords = latStr.length > 0 || lngStr.length > 0;
        let geo: Opportunity['geo'] | undefined = undefined;
        if (mappedType !== OpportunityType.REMOTE && hasCoords) {
            const latNum = Number(latStr);
            const lngNum = Number(lngStr);
            const ok =
                Number.isFinite(latNum) &&
                Number.isFinite(lngNum) &&
                Math.abs(latNum) <= 90 &&
                Math.abs(lngNum) <= 180;
            if (!ok) {
                toast.error('Координаты должны быть числами: широта (-90..90), долгота (-180..180).', { title: t('toast.formCheckTitle') });
                return;
            }
            geo = { lat: latNum, lng: lngNum };
        }

        if (editing) {
            if (!existing) {
                toast.error(t('details.notFoundDesc'));
                return;
            }
            if (currentUser && currentUser.id !== existing.organizerId) {
                toast.error(t('common.accessDenied'));
                return;
            }
            const res = await updateOpportunity(existing.id, {
                title: title.trim(),
                description: description.trim(),
                date: date.trim() || "Скоро",
                location: mappedType === OpportunityType.REMOTE ? (location.trim() || "Онлайн") : location.trim(),
                type: mappedType,
                category,
                tags: [category, type],
                geo,
                isDraft: false,
            });
            if ('error' in res) {
                setFormErrors(parseFormError(res.error));
                return;
            }
            setFormErrors([]);
            toast.success(t('toast.publishedDemo'), { title: t('common.save') });
            navigate('/my-initiatives');
            return;
        }

        setFormErrors([]);
        const res = await createOpportunity({
            organizerId: currentUser?.id || 'org_unknown',
            organizationId: orgId,
            title: title.trim(),
            organization: currentUser?.name || "Новая Организация",
            location: mappedType === OpportunityType.REMOTE ? (location.trim() || "Онлайн") : location.trim(),
            date: date.trim() || "Скоро",
            type: mappedType,
            description: description.trim(),
            imageUrl: '/placeholder.svg',
            category,
            spotsTotal: 20,
            tags: [category, type],
            geo,
            isDraft: false,
        });
        if ('error' in res) {
            setFormErrors(parseFormError(res.error));
            return;
        }
        setFormErrors([]);
        toast.success(t('toast.publishedDemo'), { title: t('toast.publishSuccessTitle') });
        navigate('/my-initiatives');
    };

    const handleSaveDraft = async () => {
        if (!title.trim()) {
            toast.error(t('toast.requiredFields'), { title: t('toast.formCheckTitle') });
            return;
        }
        const typeNormalized = type.trim();
        const mappedType =
            typeNormalized === 'Онлайн / Удаленно'
                ? OpportunityType.REMOTE
                : typeNormalized === 'Долгосрочный проект'
                    ? OpportunityType.LONG_TERM
                    : OpportunityType.EVENT;

        if (editing && existing) {
            const res = await updateOpportunity(existing.id, {
                title: title.trim(),
                description: description.trim(),
                date: date.trim() || "Скоро",
                location: mappedType === OpportunityType.REMOTE ? (location.trim() || "Онлайн") : location.trim(),
                type: mappedType,
                category,
                tags: [category, type],
                geo: undefined,
                isDraft: true,
            });
            if ('error' in res) {
                setFormErrors(parseFormError(res.error));
                return;
            }
            setFormErrors([]);
            toast.success(t('createEvent.draftSaved'), { title: t('common.save') });
            navigate('/my-initiatives');
            return;
        }

        setFormErrors([]);
        const res = await createOpportunity({
            organizerId: currentUser?.id || 'org_unknown',
            organizationId: orgId,
            title: title.trim(),
            organization: currentUser?.name || "Новая Организация",
            location: mappedType === OpportunityType.REMOTE ? (location.trim() || "Онлайн") : location.trim(),
            date: date.trim() || "Скоро",
            type: mappedType,
            description: description.trim() || '',
            imageUrl: '/placeholder.svg',
            category: category || 'other',
            spotsTotal: 1,
            tags: [category, type],
            geo: undefined,
            isDraft: true,
        });
        if ('error' in res) {
            setFormErrors(parseFormError(res.error));
            return;
        }
        setFormErrors([]);
        toast.success(t('createEvent.draftSaved'), { title: t('common.save') });
        navigate('/my-initiatives');
    };

    return (
        <PageContainer>
            <div className="max-w-6xl mx-auto mb-20">
                <div className="mb-12">
                    <Link to="/org" className="text-xs font-bold uppercase tracking-widest text-stone-400 hover:text-stone-900 mb-4 block transition-colors">← Вернуться в дэшборд</Link>
                    <h1 className="text-5xl md:text-6xl font-serif text-stone-900 mb-4 tracking-tight">{editing ? t('createEvent.editTitle') : t('createEvent.createTitle')}</h1>
                    <p className="text-stone-500 font-light text-xl max-w-2xl">Заполните детали, чтобы найти единомышленников для вашего доброго дела.</p>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-12">
                    {/* Left: Form */}
                    <div className="lg:col-span-8 space-y-10">
                        {/* Section 1: Basics */}
                        <div className="bg-white p-8 md:p-10 rounded-[2.5rem] border border-stone-200 shadow-sm space-y-8">
                            <h2 className="text-2xl font-serif text-stone-900 mb-6 flex items-center gap-3">
                                <span className="w-8 h-8 rounded-full bg-stone-100 flex items-center justify-center text-stone-500 text-sm font-sans font-bold">1</span>
                                Основная информация
                            </h2>

                            <TextField
                                label="Название события"
                                icon={Calendar}
                                type="text"
                                value={title}
                                onChange={(e) => setTitle(e.target.value)}
                                placeholder="Например: Уборка пляжа «Солнечный»"
                                className="text-xl font-serif py-4 placeholder:italic"
                            />

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                                <SelectField 
                                    label="Категория"
                                    value={category}
                                    onChange={setCategory}
                                    options={['Экология', 'Образование', 'Помощь животным', 'Социальная помощь', 'Культура', 'Спорт']}
                                    icon={Layers}
                                />
                                <SelectField 
                                    label="Тип участия"
                                    value={type}
                                    onChange={setType}
                                    options={['Офлайн мероприятие', 'Онлайн / Удаленно', 'Долгосрочный проект', 'Сбор средств']}
                                    icon={Users}
                                />
                            </div>
                        </div>

                        {/* Section 2: Details */}
                        <div className="bg-white p-8 md:p-10 rounded-[2.5rem] border border-stone-200 shadow-sm space-y-8">
                            <h2 className="text-2xl font-serif text-stone-900 mb-6 flex items-center gap-3">
                                <span className="w-8 h-8 rounded-full bg-stone-100 flex items-center justify-center text-stone-500 text-sm font-sans font-bold">2</span>
                                Детали и логистика
                            </h2>

                            <TextAreaField
                                label="Описание"
                                icon={AlignLeft}
                                value={description}
                                onChange={(e) => setDescription(e.target.value)}
                                className="h-48"
                                placeholder="Опишите цель, задачи волонтеров и что они получат взамен..."
                            />

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                                <TextField
                                    label="Дата и время"
                                    icon={Calendar}
                                    type="text"
                                    value={date}
                                    onChange={(e) => setDate(e.target.value)}
                                    placeholder="12 Окт, 10:00"
                                    className="py-4 rounded-2xl"
                                />
                                <TextField
                                    label="Место проведения"
                                    icon={MapPin}
                                    type="text"
                                    value={location}
                                    onChange={(e) => setLocation(e.target.value)}
                                    placeholder="Адрес или ссылка"
                                    className="py-4 rounded-2xl"
                                />
                            </div>

                            {type !== 'Онлайн / Удаленно' && (
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                                    <TextField
                                        label="Широта (опционально)"
                                        icon={MapPin}
                                        type="text"
                                        value={lat}
                                        onChange={(e) => setLat(e.target.value)}
                                        placeholder="Например: 55.751244"
                                        className="py-4 rounded-2xl"
                                    />
                                    <TextField
                                        label="Долгота (опционально)"
                                        icon={MapPin}
                                        type="text"
                                        value={lng}
                                        onChange={(e) => setLng(e.target.value)}
                                        placeholder="Например: 37.618423"
                                        className="py-4 rounded-2xl"
                                    />
                                </div>
                            )}
                        </div>
                        
                        {/* Section 3: Media */}
                         <div className="bg-white p-8 md:p-10 rounded-[2.5rem] border border-stone-200 shadow-sm space-y-8">
                            <h2 className="text-2xl font-serif text-stone-900 mb-6 flex items-center gap-3">
                                <span className="w-8 h-8 rounded-full bg-stone-100 flex items-center justify-center text-stone-500 text-sm font-sans font-bold">3</span>
                                Визуализация
                            </h2>
                            <div>
                                <label className="block text-xs font-bold uppercase text-stone-400 mb-2 ml-1">Обложка мероприятия</label>
                                <div className="border-2 border-dashed border-stone-200 rounded-[2rem] h-64 flex flex-col items-center justify-center text-stone-400 hover:border-amber-400 hover:bg-amber-50/10 hover:text-stone-600 transition-all cursor-pointer bg-stone-50 group">
                                    <div className="w-16 h-16 bg-white rounded-full border border-stone-200 flex items-center justify-center mb-4 group-hover:scale-110 group-hover:border-amber-200 group-hover:text-amber-600 transition-all shadow-sm">
                                        <ImageIcon size={28} />
                                    </div>
                                    <span className="text-sm font-bold">Перетащите изображение</span>
                                    <span className="text-xs mt-2 opacity-60">или нажмите для загрузки</span>
                                </div>
                            </div>
                        </div>

                        <FormError errors={formErrors} className="mb-4" />
                        <div className="flex flex-wrap justify-end gap-4 pt-4">
                            <Button variant="ghost" className="px-10 py-5 text-stone-500 font-bold uppercase tracking-wider text-xs" onClick={() => navigate(-1)}>
                                {t('common.cancel')}
                            </Button>
                            <Button variant="secondary" onClick={handleSaveDraft}>
                                {editing && existing?.isDraft ? t('createEvent.saveDraft') : t('createEvent.saveAsDraft')}
                            </Button>
                            <Button className="px-12 py-5 rounded-2xl shadow-xl shadow-stone-900/10 hover:-translate-y-1 active:translate-y-0" onClick={handlePublish}>
                                {editing && existing?.isDraft ? t('createEvent.publish') : t('createEvent.publishButton')} <ArrowRight size={20} />
                            </Button>
                        </div>
                    </div>

                    {/* Right: Tips (Sticky) */}
                    <div className="lg:col-span-4 space-y-6">
                        <div className="sticky top-32 space-y-6">
                            <div className="bg-amber-50/80 backdrop-blur p-8 rounded-[2.5rem] border border-amber-100 shadow-sm">
                                <div className="w-14 h-14 bg-white text-amber-500 rounded-2xl flex items-center justify-center mb-6 shadow-sm">
                                    <Sparkles size={28} />
                                </div>
                                <h3 className="text-2xl font-serif font-bold text-amber-900 mb-4">Советы по заполнению</h3>
                                <ul className="space-y-4 text-sm text-amber-900/70 leading-relaxed font-medium">
                                    <li className="flex gap-3">
                                        <div className="w-1.5 h-1.5 mt-2 rounded-full bg-amber-400 shrink-0" />
                                        <span>Используйте яркий, призывающий к действию заголовок.</span>
                                    </li>
                                    <li className="flex gap-3">
                                        <div className="w-1.5 h-1.5 mt-2 rounded-full bg-amber-400 shrink-0" />
                                        <span>Четко опишите, что нужно делать. Прозрачность повышает доверие.</span>
                                    </li>
                                    <li className="flex gap-3">
                                        <div className="w-1.5 h-1.5 mt-2 rounded-full bg-amber-400 shrink-0" />
                                        <span>Добавьте качественное фото. Это лицо вашего проекта.</span>
                                    </li>
                                </ul>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </PageContainer>
    )
}