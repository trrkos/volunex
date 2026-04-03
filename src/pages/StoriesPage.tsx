import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { getAuthToken } from '../../api';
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

const FILTERS = ['All', 'Ecology', 'Children', 'Animals', 'Education', 'Health', 'Community'];

const resolveCategory = (story: StoryItem): string => {
  const source = `${story.opportunity?.category ?? ''} ${story.title} ${story.content}`.toLowerCase();
  if (source.includes('eco') || source.includes('ecology') || source.includes('clean')) return 'Ecology';
  if (source.includes('child') || source.includes('kids') || source.includes('children')) return 'Children';
  if (source.includes('animal') || source.includes('shelter') || source.includes('pet')) return 'Animals';
  if (source.includes('school') || source.includes('education') || source.includes('teach')) return 'Education';
  if (source.includes('health') || source.includes('hospital') || source.includes('medical')) return 'Health';
  return 'Community';
};

const getStoryImage = (story: StoryItem): string => {
  return story.imageUrl || story.images[0] || '/placeholder.svg';
};

const getInitials = (value: string): string => {
  const parts = value.trim().split(/\s+/).slice(0, 2);
  return parts.map((p) => p.charAt(0).toUpperCase()).join('') || '?';
};

export const StoriesPage: React.FC = () => {
  const [stories, setStories] = useState<StoryItem[]>([]);
  const [activeFilter, setActiveFilter] = useState<string>('All');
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
      } catch (e) {
        setError('Failed to load stories feed.');
      } finally {
        setLoading(false);
      }
    };
    void loadStories();
  }, [baseUrl]);

  const filteredStories = useMemo(() => {
    if (activeFilter === 'All') return stories;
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
      const token = getAuthToken();
      if (!token) return;
      await fetch(`${baseUrl}/stories/${story.id}/like`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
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
          <p className="text-sm uppercase tracking-[0.25em] text-stone-500">Community feed</p>
          <h1 className="text-4xl font-serif text-stone-900 dark:text-gray-100">Impact Stories 🌟</h1>
        </header>

        <div className="flex flex-wrap gap-2">
          {FILTERS.map((filter) => (
            <button
              key={filter}
              type="button"
              onClick={() => setActiveFilter(filter)}
              className={`rounded-full px-4 py-2 text-sm transition ${
                activeFilter === filter
                  ? 'bg-stone-900 text-white'
                  : 'bg-white text-stone-600 hover:bg-stone-100 dark:bg-gray-900 dark:text-gray-200 dark:hover:bg-gray-800'
              }`}
            >
              {filter}
            </button>
          ))}
        </div>

        {loading && <p className="text-stone-500">Loading stories...</p>}
        {error && <p className="text-red-600">{error}</p>}

        <div className="space-y-6">
          {filteredStories.map((story) => {
            const orgName = story.organization?.name ?? 'Organization';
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
                        <p className="text-emerald-600">✓ Verified</p>
                      )}
                    </div>
                  </div>
                  <span className="rounded-full bg-stone-100 px-3 py-1 text-xs text-stone-600 dark:bg-gray-800 dark:text-gray-300">
                    {category}
                  </span>
                </div>

                <img
                  src={getStoryImage(story)}
                  alt={story.title}
                  className="aspect-video w-full object-cover"
                  loading="lazy"
                />

                <div className="space-y-4 p-6">
                  <h2 className="text-2xl font-serif text-stone-900 dark:text-gray-100">{story.title}</h2>
                  <p className="line-clamp-3 text-stone-600 dark:text-gray-300">{story.content}</p>

                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="flex -space-x-2">
                        {taggedPreview.map((user) => (
                          <img
                            key={user.id}
                            src={user.avatar || '/placeholder.svg'}
                            alt={user.name}
                            className="h-8 w-8 rounded-full border-2 border-white object-cover"
                          />
                        ))}
                        {taggedCount > 0 && taggedPreview.length === 0 && (
                          <div className="flex h-8 w-8 items-center justify-center rounded-full border-2 border-white bg-stone-200 text-xs">
                            👤
                          </div>
                        )}
                      </div>
                      <span className="text-sm text-stone-500">
                        👤👤👤 {taggedCount > 0 ? `+${taggedCount} volunteers` : '+0 volunteers'}
                      </span>
                    </div>
                    {story.opportunity && (
                      <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-medium text-amber-700">
                        Linked: {story.opportunity.title}
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <p className="text-sm text-stone-500">
                      👁️ {story.viewsCount} views | ❤️ {story.likesCount} likes
                    </p>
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
                        {likedIds.has(story.id) ? '♥ Liked' : '♡ Like'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setSelectedStory(story)}
                        className="text-sm font-medium text-stone-700 underline underline-offset-4 dark:text-gray-200"
                      >
                        Read more
                      </button>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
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
                  Close
                </button>
              </div>

              <p className="mb-5 whitespace-pre-wrap text-stone-700 dark:text-gray-200">
                {selectedStory.content}
              </p>

              <div className="mb-6 grid gap-3 sm:grid-cols-2">
                {[selectedStory.imageUrl, ...selectedStory.images]
                  .filter((item): item is string => Boolean(item))
                  .map((image, index) => (
                    <img
                      key={`${image}-${index}`}
                      src={image}
                      alt={`${selectedStory.title} ${index + 1}`}
                      className="aspect-video w-full rounded-2xl object-cover"
                    />
                  ))}
              </div>

              <div className="mb-6">
                <p className="mb-3 text-sm uppercase tracking-[0.2em] text-stone-500">
                  Tagged volunteers
                </p>
                <div className="flex flex-wrap gap-2">
                  {(selectedStory.taggedUsers ?? []).map((user) => (
                    <Link
                      key={user.id}
                      to={`/profile/${user.id}`}
                      className="flex items-center gap-2 rounded-full border border-stone-200 px-3 py-2 text-sm hover:bg-stone-50 dark:border-gray-700 dark:hover:bg-gray-800"
                    >
                      <img
                        src={user.avatar || '/placeholder.svg'}
                        alt={user.name}
                        className="h-6 w-6 rounded-full object-cover"
                      />
                      {user.name}
                    </Link>
                  ))}
                  {(selectedStory.taggedUsers ?? []).length === 0 && (
                    <span className="text-sm text-stone-500">No tagged volunteers.</span>
                  )}
                </div>
              </div>

              <button
                type="button"
                onClick={() => shareStory(selectedStory)}
                className="rounded-full bg-stone-900 px-5 py-2 text-sm text-white"
              >
                Share
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </PageContainer>
  );
};

export default StoriesPage;
