import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Download, MapPin, ExternalLink, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { PageContainer } from '../../../components/ui/Layouts';
import { Button } from '../../../components/ui';
import { calendarApi } from '../../../api/client';
import type { CalendarDay } from '../../../api/client';

const WEEKDAYS_RU = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];
const WEEKDAYS_EN = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const MONTHS_RU = [
  'Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь',
  'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь',
];
const MONTHS_EN = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

function getDaysInMonth(month: number, year: number): number {
  return new Date(year, month, 0).getDate();
}

function getFirstDayOfWeek(month: number, year: number): number {
  const day = new Date(year, month - 1, 1).getDay();
  return day === 0 ? 6 : day - 1;
}

export const CalendarPage: React.FC = () => {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const isRu = i18n.language.startsWith('ru');
  const weekdays = isRu ? WEEKDAYS_RU : WEEKDAYS_EN;
  const months = isRu ? MONTHS_RU : MONTHS_EN;

  const today = useMemo(() => new Date(), []);
  const [month, setMonth] = useState(today.getMonth() + 1);
  const [year, setYear] = useState(today.getFullYear());
  const [days, setDays] = useState<CalendarDay[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);

  const fetchCalendar = useCallback(async () => {
    setLoading(true);
    try {
      const data = await calendarApi.getMyCalendar(month, year);
      setDays(data);
    } catch {
      setDays([]);
    } finally {
      setLoading(false);
    }
  }, [month, year]);

  useEffect(() => {
    fetchCalendar();
  }, [fetchCalendar]);

  const eventsByDate = useMemo(() => {
    const map = new Map<string, CalendarDay['opportunities']>();
    for (const d of days) {
      map.set(d.date, d.opportunities);
    }
    return map;
  }, [days]);

  const goPrev = () => {
    if (month === 1) {
      setMonth(12);
      setYear((y) => y - 1);
    } else {
      setMonth((m) => m - 1);
    }
    setSelectedDate(null);
  };

  const goNext = () => {
    if (month === 12) {
      setMonth(1);
      setYear((y) => y + 1);
    } else {
      setMonth((m) => m + 1);
    }
    setSelectedDate(null);
  };

  const daysInMonth = getDaysInMonth(month, year);
  const firstDay = getFirstDayOfWeek(month, year);

  const todayStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;

  const calendarCells: (number | null)[] = [];
  for (let i = 0; i < firstDay; i++) calendarCells.push(null);
  for (let d = 1; d <= daysInMonth; d++) calendarCells.push(d);
  while (calendarCells.length % 7 !== 0) calendarCells.push(null);

  const selectedEvents = selectedDate ? eventsByDate.get(selectedDate) ?? [] : [];

  const getGoogleMapsUrl = (location: string) =>
    `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(location)}`;

  return (
    <PageContainer className="pb-20">
      <div className="mb-8">
        <h1 className="text-4xl md:text-5xl font-serif text-stone-900 dark:text-gray-100 tracking-tight">
          {t('calendar.title', { defaultValue: 'Мой календарь' })}
        </h1>
        <p className="mt-2 text-stone-500 dark:text-gray-400 text-lg">
          {t('calendar.subtitle', { defaultValue: 'Расписание ваших волонтёрских мероприятий' })}
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Calendar grid */}
        <div className="lg:col-span-8">
          <div className="bg-white dark:bg-gray-800 rounded-[2rem] border border-stone-200 dark:border-gray-700 shadow-sm overflow-hidden">
            {/* Month navigation */}
            <div className="flex items-center justify-between p-6 border-b border-stone-100 dark:border-gray-700">
              <button
                type="button"
                onClick={goPrev}
                className="p-2 rounded-full hover:bg-stone-100 dark:hover:bg-gray-700 transition-colors"
                aria-label={t('calendar.prevMonth', { defaultValue: 'Предыдущий месяц' })}
              >
                <ChevronLeft size={20} className="text-stone-600 dark:text-gray-300" />
              </button>
              <h2 className="text-xl font-serif text-stone-900 dark:text-gray-100">
                {months[month - 1]} {year}
              </h2>
              <button
                type="button"
                onClick={goNext}
                className="p-2 rounded-full hover:bg-stone-100 dark:hover:bg-gray-700 transition-colors"
                aria-label={t('calendar.nextMonth', { defaultValue: 'Следующий месяц' })}
              >
                <ChevronRight size={20} className="text-stone-600 dark:text-gray-300" />
              </button>
            </div>

            {/* Weekday headers */}
            <div className="grid grid-cols-7 border-b border-stone-100 dark:border-gray-700">
              {weekdays.map((wd) => (
                <div
                  key={wd}
                  className="text-center py-3 text-xs font-bold uppercase tracking-widest text-stone-400 dark:text-gray-500"
                >
                  {wd}
                </div>
              ))}
            </div>

            {/* Day cells */}
            <div className="grid grid-cols-7">
              {calendarCells.map((day, idx) => {
                if (day === null) {
                  return (
                    <div
                      key={`empty-${idx}`}
                      className="min-h-[90px] border-b border-r border-stone-50 dark:border-gray-700/50 bg-stone-50/50 dark:bg-gray-800/50"
                    />
                  );
                }

                const dateStr = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
                const events = eventsByDate.get(dateStr) ?? [];
                const isToday = dateStr === todayStr;
                const isPast = dateStr < todayStr;
                const isSelected = dateStr === selectedDate;
                const hasEvents = events.length > 0;

                return (
                  <button
                    key={dateStr}
                    type="button"
                    onClick={() => setSelectedDate(isSelected ? null : dateStr)}
                    className={`
                      min-h-[90px] p-2 border-b border-r text-left transition-colors relative
                      ${isSelected
                        ? 'bg-stone-900 dark:bg-gray-600 text-white border-stone-800 dark:border-gray-500'
                        : isPast
                          ? 'bg-white dark:bg-gray-800 border-stone-50 dark:border-gray-700/50 opacity-60 hover:opacity-80'
                          : 'bg-white dark:bg-gray-800 border-stone-50 dark:border-gray-700/50 hover:bg-stone-50 dark:hover:bg-gray-700/50'
                      }
                    `}
                  >
                    <span
                      className={`
                        text-sm font-medium inline-flex items-center justify-center w-7 h-7 rounded-full
                        ${isToday && !isSelected ? 'bg-stone-900 dark:bg-gray-100 text-white dark:text-gray-900' : ''}
                        ${isSelected ? 'bg-white/20' : ''}
                      `}
                    >
                      {day}
                    </span>

                    {hasEvents && (
                      <div className="mt-1 space-y-1">
                        {events.slice(0, 2).map((ev) => (
                          <div
                            key={ev.id}
                            className={`
                              text-[10px] leading-tight font-medium truncate px-1.5 py-0.5 rounded
                              ${isSelected
                                ? 'bg-white/20 text-white'
                                : 'bg-emerald-50 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-300'
                              }
                            `}
                          >
                            {ev.title}
                          </div>
                        ))}
                        {events.length > 2 && (
                          <div className={`text-[10px] font-medium px-1.5 ${isSelected ? 'text-white/70' : 'text-stone-400 dark:text-gray-500'}`}>
                            +{events.length - 2} {isRu ? 'ещё' : 'more'}
                          </div>
                        )}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>

            {loading && (
              <div className="flex items-center justify-center p-8">
                <div className="w-6 h-6 border-2 border-stone-200 dark:border-gray-600 border-t-stone-900 dark:border-t-gray-200 rounded-full animate-spin" />
              </div>
            )}
          </div>

          {/* Export buttons */}
          <div className="mt-6 flex flex-wrap gap-3">
            <Button
              variant="secondary"
              onClick={() => calendarApi.downloadICS()}
              className="flex items-center gap-2"
            >
              <Download size={16} />
              {t('calendar.exportGoogle', { defaultValue: 'Экспорт в Google Calendar' })}
            </Button>
            <Button
              variant="secondary"
              onClick={() => calendarApi.downloadICS()}
              className="flex items-center gap-2"
            >
              <Download size={16} />
              {t('calendar.exportApple', { defaultValue: 'Добавить в Apple Calendar' })}
            </Button>
          </div>
        </div>

        {/* Side panel — selected day details */}
        <div className="lg:col-span-4">
          <div className="sticky top-[110px]">
            {selectedDate ? (
              <div className="bg-white dark:bg-gray-800 rounded-[2rem] border border-stone-200 dark:border-gray-700 shadow-sm overflow-hidden">
                <div className="flex items-center justify-between p-5 border-b border-stone-100 dark:border-gray-700">
                  <h3 className="text-lg font-serif text-stone-900 dark:text-gray-100">
                    {new Date(selectedDate + 'T00:00:00').toLocaleDateString(
                      isRu ? 'ru-RU' : 'en-US',
                      { day: 'numeric', month: 'long', year: 'numeric' },
                    )}
                  </h3>
                  <button
                    type="button"
                    onClick={() => setSelectedDate(null)}
                    className="p-1.5 rounded-full hover:bg-stone-100 dark:hover:bg-gray-700 transition-colors"
                  >
                    <X size={16} className="text-stone-400 dark:text-gray-500" />
                  </button>
                </div>

                {selectedEvents.length === 0 ? (
                  <div className="p-6 text-center text-stone-400 dark:text-gray-500 text-sm">
                    {t('calendar.noEvents', { defaultValue: 'Нет мероприятий' })}
                  </div>
                ) : (
                  <div className="divide-y divide-stone-100 dark:divide-gray-700">
                    {selectedEvents.map((ev) => (
                      <div key={ev.id} className="p-5 space-y-3">
                        <button
                          type="button"
                          onClick={() => navigate(`/opportunities/${ev.id}`)}
                          className="text-left w-full group"
                        >
                          <h4 className="font-medium text-stone-900 dark:text-gray-100 group-hover:text-amber-700 dark:group-hover:text-amber-400 transition-colors">
                            {ev.title}
                          </h4>
                        </button>
                        <p className="text-xs text-stone-500 dark:text-gray-400">
                          {ev.organization}
                        </p>
                        <span className="inline-flex items-center px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider bg-emerald-50 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-300">
                          {ev.status}
                        </span>
                        {ev.location && (
                          <div className="flex items-center gap-2">
                            <MapPin size={14} className="text-stone-400 dark:text-gray-500 shrink-0" />
                            <span className="text-sm text-stone-600 dark:text-gray-300 truncate">
                              {ev.location}
                            </span>
                            <a
                              href={getGoogleMapsUrl(ev.location)}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="ml-auto shrink-0 text-amber-600 hover:text-amber-700 dark:text-amber-400 dark:hover:text-amber-300"
                              title={t('calendar.getDirections', { defaultValue: 'Как добраться' })}
                            >
                              <ExternalLink size={14} />
                            </a>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <div className="bg-stone-50 dark:bg-gray-800 rounded-[2.5rem] border border-stone-200 dark:border-gray-700 p-8">
                <div className="text-xs font-bold uppercase tracking-widest text-stone-500 dark:text-gray-400">
                  {t('calendar.tipTitle', { defaultValue: 'Подсказка' })}
                </div>
                <p className="mt-3 text-sm text-stone-600 dark:text-gray-300 leading-relaxed">
                  {t('calendar.tipDesc', {
                    defaultValue: 'Нажмите на день, чтобы увидеть подробности мероприятий. Экспортируйте календарь для синхронизации с вашим устройством.',
                  })}
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </PageContainer>
  );
};

export default CalendarPage;
