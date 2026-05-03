import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { PageContainer } from '../../components/ui/Layouts';

type StoryUser = {
  id: string;
  name: string;
  avatar?: string | null;
};

type StoryItem = {
  id: string;
  title: string;
  content: string;
  imageUrl?: string | null;
  images: string[];
  taggedUserIds: string[];
  likesCount: number;
  viewsCount: number;
  opportunityId?: string | null;
  organizationId: string;
  createdAt: string;
  organization?: { id: string; name: string; isVerified: boolean } | null;
  author?: StoryUser | null;
  opportunity?: { id: string; title: string; category: string } | null;
  taggedUsers?: StoryUser[];
};

type StoryCategory = 'ecology' | 'children' | 'animals' | 'education' | 'health' | 'community';
type StoryFilter = 'all' | StoryCategory;

const FILTERS: { value: StoryFilter; label: string }[] = [
  { value: 'all', label: 'Все' },
  { value: 'ecology', label: 'Экология' },
  { value: 'children', label: 'Дети' },
  { value: 'animals', label: 'Животные' },
  { value: 'education', label: 'Образование' },
  { value: 'health', label: 'Здоровье' },
  { value: 'community', label: 'Сообщество' },
];

const CATEGORY_LABELS: Record<StoryCategory, string> = {
  ecology: 'Экология',
  children: 'Дети',
  animals: 'Животные',
  education: 'Образование',
  health: 'Здоровье',
  community: 'Сообщество',
};

const resolveCategory = (story: StoryItem): StoryCategory => {
  const source = `${story.opportunity?.category ?? ''} ${story.title} ${story.content}`.toLowerCase();
  if (source.includes('eco') || source.includes('ecology') || source.includes('clean') || source.includes('эколог') || source.includes('парк')) return 'ecology';
  if (source.includes('child') || source.includes('kids') || source.includes('children') || source.includes('дет')) return 'children';
  if (source.includes('animal') || source.includes('shelter') || source.includes('pet') || source.includes('приют') || source.includes('пёс') || source.includes('собак')) return 'animals';
  if (source.includes('school') || source.includes('education') || source.includes('teach') || source.includes('школ') || source.includes('образован') || source.includes('чтен')) return 'education';
  if (source.includes('health') || source.includes('hospital') || source.includes('medical') || source.includes('здоров') || source.includes('больниц')) return 'health';
  return 'community';
};

const getStoryImage = (story: StoryItem): string | null => {
  return story.imageUrl || story.images.find(Boolean) || null;
};

const getStoryImages = (story: StoryItem): string[] => {
  return [story.imageUrl, ...story.images].filter((item): item is string => Boolean(item));
};

const getInitials = (value: string): string => {
  const parts = value.trim().split(/\s+/).slice(0, 2);
  return parts.map((part) => part.charAt(0).toUpperCase()).join('') || '?';
};

const StoryImage: React.FC<{ src: string | null; title: string; className?: string }> = ({
  src,
  title,
  className = '',
}) => {
  const [failed, setFailed] = useState(false);
  const fallbackClassName = className.replace(/\baspect-video\b/g, '').replace(/\bobject-cover\b/g, '');
  const baseClass = `${fallbackClassName} h-56 md:h-64 flex items-center justify-center overflow-hidden bg-gradient-to-br from-amber-100 via-stone-100 to-emerald-100`;

  if (!src || failed) {
    return (
      <div className={baseClass} role="img" aria-label={title}>
        <div className="px-6 text-center">
          <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-white/80 text-2xl font-serif text-stone-700 shadow-sm">
            {getInitials(title)}
          </div>
          <p className="text-sm font-medium text-stone-700">Доброе дело в фокусе</p>
          <p className="mt-1 text-xs text-stone-500">Обложка появится позже</p>
        </div>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={title}
      className={`${className} object-cover`}
      loading="lazy"
      onError={() => setFailed(true)}
    />
  );
};

const UserAvatar: React.FC<{ user: StoryUser; className?: string }> = ({ user, className = '' }) => {
  const [failed, setFailed] = useState(false);

  if (!user.avatar || failed) {
    return (
      <div className={`${className} flex items-center justify-center bg-stone-200 text-xs font-semibold text-stone-700`}>
        {getInitials(user.name)}
      </div>
    );
  }

  return (
    <img
      src={user.avatar}
      alt={user.name}
      className={`${className} object-cover`}
      loading="lazy"
      onError={() => setFailed(true)}
    />
  );
};

const formatRussianCount = (count: number, one: string, few: string, many: string): string => {
  const mod10 = count % 10;
  const mod100 = count % 100;
  const word = mod10 === 1 && mod100 !== 11
    ? one
    : mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)
      ? few
      : many;
  return `${count} ${word}`;
};

const formatStoryStats = (story: StoryItem): string => {
  const parts = [
    story.viewsCount > 0 ? formatRussianCount(story.viewsCount, 'просмотр', 'просмотра', 'просмотров') : null,
    story.likesCount > 0 ? formatRussianCount(story.likesCount, 'отметка "Нравится"', 'отметки "Нравится"', 'отметок "Нравится"') : null,
  ].filter(Boolean);

  return parts.length > 0 ? parts.join(' · ') : 'Новая история в ленте';
};

export const StoriesPage: React.FC = () => {
  const [stories, setStories] = useState<StoryItem[]>([]);
  const [activeFilter, setActiveFilter] = useState<StoryFilter>('all');
  const [selectedStory, setSelectedStory] = useState<StoryItem | null>(null);
  const [likedIds, setLikedIds] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const baseUrl = useMemo(
    () => (import.meta.env.VITE_API_BASE_URL ?? '').trim().replace(/\/+$/, ''),
    [],
  );

  useEffect(() => {
    const loadStories = async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await fetch(`${baseUrl}/stories?limit=60&offset=0`);
        if (!res.ok) throw new Error(`Request failed: ${res.status}`);
        const data = (await res.json()) as StoryItem[];
        setStories(data);
      } catch {
        setError('Не удалось загрузить истории.');
      } finally {
        setLoading(false);
      }
    };
    void loadStories();
  }, [baseUrl]);

  const filteredStories = useMemo(() => {
    if (activeFilter === 'all') return stories;
    return stories.filter((story) => resolveCategory(story) === activeFilter);
  }, [activeFilter, stories]);

  const toggleLike = async (story: StoryItem) => {
    const alreadyLiked = likedIds.has(story.id);
    const next = new Set(likedIds);
    if (alreadyLiked) next.delete(story.id);
    else next.add(story.id);
    setLikedIds(next);

    setStories((prev) =>
      prev.map((item) =>
        item.id === story.id
          ? {
              ...item,
              likesCount: Math.max(0, item.likesCount + (alreadyLiked ? -1 : 1)),
            }
          : item,
      ),
    );

    if (!alreadyLiked) {
      await fetch(`${baseUrl}/stories/${story.id}/like`, {
        method: 'POST',
        credentials: 'include',
      }).catch(() => {});
    }
  };

  const shareStory = async (story: StoryItem) => {
    const storyUrl = `${window.location.origin}${window.location.pathname}#/stories?story=${story.id}`;
    if (navigator.share) {
      await navigator
        .share({
          title: story.title,
          text: story.content.slice(0, 120),
          url: storyUrl,
        })
        .catch(() => {});
      return;
    }
    await navigator.clipboard.writeText(storyUrl).catch(() => {});
  };

  return (
    <PageContainer className="pb-16">
      <div className="mx-auto max-w-5xl space-y-8">
        <header className="space-y-3">
          <p className="text-sm uppercase tracking-[0.25em] text-stone-500">Лента сообщества</p>
          <h1 className="text-4xl font-serif text-stone-900 dark:text-gray-100">Истории добрых дел</h1>
        </header>

        <div className="flex flex-wrap gap-2">
          {FILTERS.map((filter) => (
            <button
              key={filter.value}
              type="button"
              onClick={() => setActiveFilter(filter.value)}
              className={`rounded-full px-4 py-2 text-sm transition ${
                activeFilter === filter.value
                  ? 'bg-stone-900 text-white'
                  : 'bg-white text-stone-600 hover:bg-stone-100 dark:bg-gray-900 dark:text-gray-200 dark:hover:bg-gray-800'
              }`}
            >
              {filter.label}
            </button>
          ))}
        </div>

        {loading && <p className="text-stone-500">Загружаем истории...</p>}
        {error && <p className="text-red-600">{error}</p>}

        <div className="space-y-6">
          {filteredStories.map((story) => {
            const orgName = story.organization?.name ?? 'Организация';
            const taggedCount = story.taggedUsers?.length ?? story.taggedUserIds.length;
            const taggedPreview = (story.taggedUsers ?? []).slice(0, 3);
            const category = resolveCategory(story);

            return (
              <article
                key={story.id}
                className="overflow-hidden rounded-3xl border border-stone-200 bg-white shadow-sm dark:border-gray-800 dark:bg-gray-900"
              >
                <div className="flex items-center justify-between px-6 py-5">
                  <div className="flex items-center gap-3">
                    <div className="flex h-11 w-11 items-center justify-center rounded-full bg-stone-200 text-sm font-semibold text-stone-700">
                      {getInitials(orgName)}
                    </div>
                    <div className="text-sm">
                      <p className="font-medium text-stone-900 dark:text-gray-100">{orgName}</p>
                      {story.organization?.isVerified && (
                        <p className="text-emerald-600">Проверенная организация</p>
                      )}
                    </div>
                  </div>
                  <span className="rounded-full bg-stone-100 px-3 py-1 text-xs text-stone-600 dark:bg-gray-800 dark:text-gray-300">
                    {CATEGORY_LABELS[category]}
                  </span>
                </div>

                <StoryImage src={getStoryImage(story)} title={story.title} className="aspect-video w-full" />

                <div className="space-y-4 p-6">
                  <h2 className="text-2xl font-serif text-stone-900 dark:text-gray-100">{story.title}</h2>
                  <p className="line-clamp-3 text-stone-600 dark:text-gray-300">{story.content}</p>

                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="flex -space-x-2">
                        {taggedPreview.map((user) => (
                          <UserAvatar
                            key={user.id}
                            user={user}
                            className="h-8 w-8 rounded-full border-2 border-white object-cover"
                          />
                        ))}
                        {taggedCount > 0 && taggedPreview.length === 0 && (
                          <div className="flex h-8 w-8 items-center justify-center rounded-full border-2 border-white bg-stone-200 text-xs">
                            +
                          </div>
                        )}
                      </div>
                      <span className="text-sm text-stone-500">
                        {taggedCount > 0 ? `${formatRussianCount(taggedCount, 'волонтёр', 'волонтёра', 'волонтёров')} в истории` : 'История от команды проекта'}
                      </span>
                    </div>
                    {story.opportunity && (
                      <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-medium text-amber-700">
                        Проект: {story.opportunity.title}
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <p className="text-sm text-stone-500">{formatStoryStats(story)}</p>
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => toggleLike(story)}
                        className={`rounded-full px-4 py-2 text-sm transition ${
                          likedIds.has(story.id)
                            ? 'bg-rose-100 text-rose-700'
                            : 'bg-stone-100 text-stone-700 hover:bg-stone-200'
                        }`}
                      >
                        Нравится
                      </button>
                      <button
                        type="button"
                        onClick={() => setSelectedStory(story)}
                        className="text-sm font-medium text-stone-700 underline underline-offset-4 dark:text-gray-200"
                      >
                        Читать далее
                      </button>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}

          {!loading && !error && filteredStories.length === 0 && (
            <div className="rounded-3xl border border-dashed border-stone-200 bg-white p-10 text-center text-stone-500">
              В этой категории пока нет историй. Для демонстрации выберите фильтр «Все».
            </div>
          )}
        </div>
      </div>

      <AnimatePresence>
        {selectedStory && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[80] flex items-end justify-center bg-black/50 p-4 md:items-center"
            onClick={() => setSelectedStory(null)}
          >
            <motion.div
              initial={{ y: 24, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 24, opacity: 0 }}
              onClick={(event) => event.stopPropagation()}
              className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-3xl bg-white p-6 dark:bg-gray-900"
            >
              <div className="mb-4 flex items-start justify-between gap-4">
                <h3 className="text-3xl font-serif text-stone-900 dark:text-gray-100">
                  {selectedStory.title}
                </h3>
                <button
                  type="button"
                  onClick={() => setSelectedStory(null)}
                  className="rounded-full bg-stone-100 px-3 py-2 text-sm text-stone-600 dark:bg-gray-800 dark:text-gray-300"
                >
                  Закрыть
                </button>
              </div>

              <p className="mb-5 whitespace-pre-wrap text-stone-700 dark:text-gray-200">
                {selectedStory.content}
              </p>

              <div className="mb-6 grid gap-3 sm:grid-cols-2">
                {getStoryImages(selectedStory).map((image, index) => (
                  <StoryImage
                    key={`${image}-${index}`}
                    src={image}
                    title={`${selectedStory.title} ${index + 1}`}
                    className="aspect-video w-full rounded-2xl"
                  />
                ))}
                {getStoryImages(selectedStory).length === 0 && (
                  <StoryImage src={null} title={selectedStory.title} className="aspect-video w-full rounded-2xl" />
                )}
              </div>

              <div className="mb-6">
                <p className="mb-3 text-sm uppercase tracking-[0.2em] text-stone-500">
                  Участники истории
                </p>
                <div className="flex flex-wrap gap-2">
                  {(selectedStory.taggedUsers ?? []).map((user) => (
                    <Link
                      key={user.id}
                      to={`/profile/${user.id}`}
                      className="flex items-center gap-2 rounded-full border border-stone-200 px-3 py-2 text-sm hover:bg-stone-50 dark:border-gray-700 dark:hover:bg-gray-800"
                    >
                      <UserAvatar
                        user={user}
                        className="h-6 w-6 rounded-full object-cover"
                      />
                      {user.name}
                    </Link>
                  ))}
                  {(selectedStory.taggedUsers ?? []).length === 0 && (
                    <span className="text-sm text-stone-500">Волонтёры не отмечены.</span>
                  )}
                </div>
              </div>

              <button
                type="button"
                onClick={() => shareStory(selectedStory)}
                className="rounded-full bg-stone-900 px-5 py-2 text-sm text-white"
              >
                Поделиться
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </PageContainer>
  );
};

export default StoriesPage;
