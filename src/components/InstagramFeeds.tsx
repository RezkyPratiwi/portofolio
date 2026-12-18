/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Instagram,
  ExternalLink,
  X,
  Lock,
  Image as ImageIcon,
  Loader2,
  Maximize2,
  Sparkles,
  Layers,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { supabase, isSupabaseConfigured } from '../lib/supabase';
import { parseFeedImages } from '../lib/feedImages';
import { InstagramFeed } from '../types';
import FeedAdminModal from './FeedAdminModal';

export default function InstagramFeeds() {
  const [feeds, setFeeds] = useState<InstagramFeed[]>([]);
  const [loading, setLoading] = useState<boolean>(isSupabaseConfigured);
  const [error, setError] = useState<string | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<string>('Semua');
  const [previewFeed, setPreviewFeed] = useState<InstagramFeed | null>(null);
  const [activeSlide, setActiveSlide] = useState<number>(0);
  const [isAdminOpen, setIsAdminOpen] = useState<boolean>(false);

  const fetchFeeds = useCallback(async () => {
    if (!supabase) {
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);
    const { data, error: fetchError } = await supabase
      .from('instagram_feeds')
      .select('*')
      .order('created_at', { ascending: false });

    if (fetchError) {
      setError('Gagal memuat galeri feed. Pastikan tabel instagram_feeds sudah dibuat di Supabase.');
    } else {
      setFeeds((data as InstagramFeed[]) || []);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    fetchFeeds();
  }, [fetchFeeds]);

  // Allow opening admin modal via ?admin=feeds URL parameter
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('admin') === 'feeds') {
      setIsAdminOpen(true);
    }
  }, []);

  const previewImages = previewFeed ? parseFeedImages(previewFeed.image_url) : [];

  // Lock body scroll & support keyboard navigation when preview modal is open
  useEffect(() => {
    if (!previewFeed) {
      document.body.style.overflow = '';
      return;
    }

    document.body.style.overflow = 'hidden';
    const total = parseFeedImages(previewFeed.image_url).length;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPreviewFeed(null);
      if (total > 1 && e.key === 'ArrowRight') {
        setActiveSlide((prev) => (prev + 1) % total);
      }
      if (total > 1 && e.key === 'ArrowLeft') {
        setActiveSlide((prev) => (prev - 1 + total) % total);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [previewFeed]);

  const openPreview = (feed: InstagramFeed) => {
    setActiveSlide(0);
    setPreviewFeed(feed);
  };

  const categories = ['Semua', ...Array.from(new Set(feeds.map((f) => f.category).filter(Boolean)))];

  const filteredFeeds =
    selectedCategory === 'Semua'
      ? feeds
      : feeds.filter((f) => f.category === selectedCategory);

  return (
    <section
      id="galeri-feed"
      className="py-20 md:py-28 bg-slate-50 dark:bg-slate-950 relative border-t border-slate-100 dark:border-slate-800/50 transition-colors"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Heading */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.5 }}
          className="text-center max-w-3xl mx-auto mb-10"
        >
          <span className="inline-flex items-center gap-1.5 text-xs font-mono font-bold tracking-widest text-pink-600 dark:text-pink-400 uppercase transition-colors">
            <Instagram className="w-3.5 h-3.5" />
            Desain Grafis & Konten Sosial Media
          </span>
          <h2 className="text-3xl sm:text-4xl font-black text-slate-900 dark:text-white tracking-tight mt-2 transition-colors">
            Social Media Specialist
          </h2>
          <p className="text-slate-600 dark:text-slate-400 mt-3 text-sm sm:text-base leading-relaxed transition-colors">
            Kumpulan desain feed, infografis, dan publikasi visual Instagram yang pernah dirancang dan diedit untuk berbagai instansi, organisasi, maupun proyek kreatif.
          </p>

          <div className="mt-5 flex justify-center">
            <button
              type="button"
              onClick={() => setIsAdminOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold text-slate-500 dark:text-slate-400 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:text-primary-600 dark:hover:text-primary-400 hover:border-primary-300 dark:hover:border-primary-700 transition-colors cursor-pointer"
              title="Login Admin untuk tambah atau hapus feed"
            >
              <Lock className="w-3.5 h-3.5" />
              <span>Kelola Feed (Admin)</span>
            </button>
          </div>
        </motion.div>

        {/* Category Filter */}
        {categories.length > 1 && (
          <div className="flex justify-center flex-wrap gap-2 mb-10">
            <div className="bg-white dark:bg-slate-900 p-1 rounded-xl inline-flex flex-wrap justify-center gap-1 border border-slate-200/70 dark:border-slate-800 transition-colors">
              {categories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`px-4 py-2 rounded-lg text-xs font-bold uppercase tracking-wider transition-all cursor-pointer ${
                    selectedCategory === cat
                      ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-950 shadow-xs'
                      : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Loading State */}
        {loading && (
          <div className="flex flex-col items-center justify-center py-16 text-slate-500 dark:text-slate-400">
            <Loader2 className="w-8 h-8 animate-spin text-primary-500 mb-3" />
            <p className="text-sm font-medium">Memuat galeri feed...</p>
          </div>
        )}

        {/* Error State */}
        {!loading && error && (
          <div className="max-w-lg mx-auto bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/50 rounded-2xl p-6 text-center">
            <p className="text-sm text-red-700 dark:text-red-300 font-medium">{error}</p>
          </div>
        )}

        {/* Empty / Not Configured State */}
        {!loading && !error && filteredFeeds.length === 0 && (
          <div className="max-w-xl mx-auto bg-white dark:bg-slate-900 border border-dashed border-slate-300 dark:border-slate-700 rounded-2xl p-10 text-center">
            <div className="w-12 h-12 rounded-2xl bg-pink-50 dark:bg-pink-950/40 text-pink-500 flex items-center justify-center mx-auto mb-4">
              <ImageIcon className="w-6 h-6" />
            </div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              {isSupabaseConfigured
                ? 'Belum ada feed yang diunggah'
                : 'Database Supabase belum terhubung'}
            </h3>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1.5 leading-relaxed">
              {isSupabaseConfigured
                ? 'Klik tombol "Kelola Feed (Admin)" di atas untuk mulai mengunggah desain feed Instagram kamu.'
                : 'Tambahkan VITE_SUPABASE_URL dan VITE_SUPABASE_ANON_KEY di file .env untuk mengaktifkan galeri feed dari Supabase.'}
            </p>
          </div>
        )}

        {/* Feeds Grid (Instagram 4:5 style) */}
        {!loading && !error && filteredFeeds.length > 0 && (
          <motion.div
            layout
            className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-5"
          >
            <AnimatePresence mode="popLayout">
              {filteredFeeds.map((feed) => {
                const imgs = parseFeedImages(feed.image_url);
                const coverUrl = imgs[0];
                return (
                  <motion.div
                    key={feed.id}
                    layout
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.9 }}
                    transition={{ duration: 0.3 }}
                    onClick={() => openPreview(feed)}
                    className="group relative aspect-[4/5] rounded-2xl overflow-hidden bg-slate-200 dark:bg-slate-800 border border-slate-200/70 dark:border-slate-700/60 shadow-xs hover:shadow-xl transition-all cursor-pointer"
                  >
                    {coverUrl && (
                      <img
                        src={coverUrl}
                        alt={feed.title}
                        loading="lazy"
                        className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                      />
                    )}

                    {/* Category pill */}
                    {feed.category && (
                      <span className="absolute top-3 left-3 px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider bg-slate-950/70 text-white backdrop-blur-md">
                        {feed.category}
                      </span>
                    )}

                    {/* Carousel multi-slide badge */}
                    {imgs.length > 1 && (
                      <span className="absolute top-3 right-3 inline-flex items-center gap-1 px-2 py-1 rounded-full text-[10px] font-bold bg-slate-950/70 text-white backdrop-blur-md">
                        <Layers className="w-3 h-3" />
                        {imgs.length}
                      </span>
                    )}

                    {/* Hover Overlay */}
                    <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/30 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex flex-col justify-end p-4">
                      <div className="flex items-end justify-between gap-2">
                        <div className="min-w-0">
                          <h3 className="text-sm font-bold text-white line-clamp-2 leading-snug">
                            {feed.title}
                          </h3>
                          {feed.instagram_url && (
                            <span className="inline-flex items-center gap-1 text-[11px] text-pink-300 mt-1 font-medium">
                              <Instagram className="w-3 h-3" />
                              Ada link IG
                            </span>
                          )}
                        </div>
                        <span className="shrink-0 p-2 rounded-xl bg-white/15 backdrop-blur-md text-white">
                          <Maximize2 className="w-4 h-4" />
                        </span>
                      </div>
                    </div>
                  </motion.div>
                );
              })}
            </AnimatePresence>
          </motion.div>
        )}
      </div>

      {/* Lightbox Preview Modal with Carousel Support */}
      <AnimatePresence>
        {previewFeed && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setPreviewFeed(null)}
              className="fixed inset-0 bg-slate-950/75 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 12 }}
              transition={{ duration: 0.2 }}
              className="relative z-10 w-full max-w-4xl max-h-[90vh] bg-white dark:bg-slate-900 rounded-2xl overflow-hidden shadow-2xl border border-slate-200 dark:border-slate-700 flex flex-col md:flex-row"
            >
              <button
                type="button"
                onClick={() => setPreviewFeed(null)}
                className="absolute top-3 right-3 z-20 p-2 rounded-xl bg-slate-950/60 hover:bg-slate-950/80 text-white backdrop-blur-md transition-colors cursor-pointer"
                aria-label="Tutup preview"
              >
                <X className="w-4 h-4" />
              </button>

              {/* Image Carousel Area */}
              <div className="md:w-3/5 bg-slate-100 dark:bg-slate-950 flex flex-col justify-between relative">
                <div className="relative flex-1 flex items-center justify-center min-h-[40vh] max-h-[58vh] md:max-h-[75vh] overflow-hidden">
                  {previewImages[activeSlide] && (
                    <img
                      key={previewImages[activeSlide]}
                      src={previewImages[activeSlide]}
                      alt={`${previewFeed.title} - Slide ${activeSlide + 1}`}
                      className="w-full h-full object-contain max-h-[58vh] md:max-h-[75vh]"
                    />
                  )}

                  {previewImages.length > 1 && (
                    <>
                      {/* Slide Counter */}
                      <span className="absolute top-3 left-3 px-2.5 py-1 rounded-full text-[11px] font-bold bg-slate-950/70 text-white backdrop-blur-md">
                        {activeSlide + 1} / {previewImages.length}
                      </span>

                      {/* Prev / Next Arrows */}
                      <button
                        type="button"
                        onClick={() =>
                          setActiveSlide((prev) => (prev - 1 + previewImages.length) % previewImages.length)
                        }
                        className="absolute left-3 top-1/2 -translate-y-1/2 p-2 rounded-full bg-slate-950/60 hover:bg-slate-950/85 text-white backdrop-blur-md transition-colors cursor-pointer"
                        aria-label="Slide sebelumnya"
                      >
                        <ChevronLeft className="w-5 h-5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveSlide((prev) => (prev + 1) % previewImages.length)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 p-2 rounded-full bg-slate-950/60 hover:bg-slate-950/85 text-white backdrop-blur-md transition-colors cursor-pointer"
                        aria-label="Slide berikutnya"
                      >
                        <ChevronRight className="w-5 h-5" />
                      </button>
                    </>
                  )}
                </div>

                {/* Thumbnail Strip for Multi-slide */}
                {previewImages.length > 1 && (
                  <div className="flex items-center justify-center gap-2 p-3 bg-white/80 dark:bg-slate-900/90 border-t border-slate-200/70 dark:border-slate-800 overflow-x-auto">
                    {previewImages.map((imgUrl, idx) => (
                      <button
                        key={imgUrl}
                        type="button"
                        onClick={() => setActiveSlide(idx)}
                        className={`relative w-11 h-11 rounded-lg overflow-hidden shrink-0 border-2 transition-all cursor-pointer ${
                          activeSlide === idx
                            ? 'border-pink-500 scale-105'
                            : 'border-transparent opacity-60 hover:opacity-100'
                        }`}
                      >
                        <img
                          src={imgUrl}
                          alt={`Thumbnail ${idx + 1}`}
                          className="w-full h-full object-cover"
                        />
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Info Area */}
              <div className="md:w-2/5 p-6 flex flex-col justify-between overflow-y-auto">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    {previewFeed.category && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider bg-pink-50 dark:bg-pink-950/40 text-pink-600 dark:text-pink-400">
                        <Sparkles className="w-3 h-3" />
                        {previewFeed.category}
                      </span>
                    )}
                    {previewImages.length > 1 && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                        <Layers className="w-3 h-3" />
                        {previewImages.length} Slide
                      </span>
                    )}
                  </div>
                  <h3 className="text-xl font-extrabold text-slate-900 dark:text-white mt-3 leading-snug">
                    {previewFeed.title}
                  </h3>
                  {previewFeed.caption && (
                    <p className="text-sm text-slate-600 dark:text-slate-300 mt-3 leading-relaxed whitespace-pre-line">
                      {previewFeed.caption}
                    </p>
                  )}
                </div>

                {previewFeed.instagram_url && (
                  <div className="mt-6 pt-4 border-t border-slate-100 dark:border-slate-800">
                    <a
                      href={previewFeed.instagram_url}
                      target="_blank"
                      rel="noreferrer"
                      className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-pink-600 to-purple-600 hover:from-pink-700 hover:to-purple-700 text-white text-sm font-semibold shadow-sm transition-all"
                    >
                      <Instagram className="w-4 h-4" />
                      <span>Lihat di Instagram</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Admin Upload & Manage Modal */}
      <FeedAdminModal
        isOpen={isAdminOpen}
        onClose={() => setIsAdminOpen(false)}
        feeds={feeds}
        onFeedsUpdated={fetchFeeds}
      />
    </section>
  );
}
