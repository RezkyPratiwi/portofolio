/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  X,
  Upload,
  Trash2,
  LogOut,
  Lock,
  Loader2,
  Plus,
  List,
  CheckCircle2,
  AlertCircle,
  Instagram,
  ChevronLeft,
  ChevronRight,
  Layers,
} from 'lucide-react';
import { Session } from '@supabase/supabase-js';
import { supabase, isSupabaseConfigured } from '../lib/supabase';
import { parseFeedImages, serializeFeedImages } from '../lib/feedImages';
import { InstagramFeed } from '../types';

interface FeedAdminModalProps {
  isOpen: boolean;
  onClose: () => void;
  feeds: InstagramFeed[];
  onFeedsUpdated: () => void;
}

interface PendingImage {
  id: string;
  file: File;
  preview: string;
}

const SUGGESTED_CATEGORIES = ['BPPP Ambon', 'HMSE', 'Desain Grafis', 'Event', 'Personal'];
const MAX_SLIDES = 10;

export default function FeedAdminModal({
  isOpen,
  onClose,
  feeds,
  onFeedsUpdated,
}: FeedAdminModalProps) {
  const [session, setSession] = useState<Session | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'upload' | 'manage'>('upload');

  // Login form state
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loginLoading, setLoginLoading] = useState(false);

  // Upload form state
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('BPPP Ambon');
  const [instagramUrl, setInstagramUrl] = useState('');
  const [caption, setCaption] = useState('');
  const [pendingImages, setPendingImages] = useState<PendingImage[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  // Feedback message
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(
    null
  );

  useEffect(() => {
    if (!supabase) {
      setAuthLoading(false);
      return;
    }

    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setAuthLoading(false);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, newSession) => {
      setSession(newSession);
    });

    return () => {
      listener.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!isOpen) {
      setFeedback(null);
      setIsDragging(false);
    }
  }, [isOpen]);

  const addFiles = (fileList: FileList | File[]) => {
    const files = Array.from(fileList);
    if (files.length === 0) return;

    const validNew: PendingImage[] = [];
    const errors: string[] = [];

    const remainingSlots = MAX_SLIDES - pendingImages.length;
    if (remainingSlots <= 0) {
      setFeedback({ type: 'error', message: `Maksimal ${MAX_SLIDES} foto per postingan feed.` });
      return;
    }

    for (const file of files.slice(0, remainingSlots)) {
      if (!file.type.startsWith('image/')) {
        errors.push(`"${file.name}" bukan file gambar.`);
        continue;
      }
      if (file.size > 5 * 1024 * 1024) {
        errors.push(`"${file.name}" melebihi ukuran maksimal 5 MB.`);
        continue;
      }
      validNew.push({
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        file,
        preview: URL.createObjectURL(file),
      });
    }

    if (files.length > remainingSlots) {
      errors.push(`Hanya ${remainingSlots} foto pertama yang ditambahkan (maksimal ${MAX_SLIDES} foto).`);
    }

    if (validNew.length > 0) {
      setPendingImages((prev) => [...prev, ...validNew]);
    }

    if (errors.length > 0) {
      setFeedback({ type: 'error', message: errors.join(' ') });
    } else {
      setFeedback(null);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      addFiles(e.target.files);
      e.target.value = '';
    }
  };

  const handleDragOver = (e: React.DragEvent<HTMLLabelElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent<HTMLLabelElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent<HTMLLabelElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      addFiles(e.dataTransfer.files);
    }
  };

  const removePendingImage = (id: string) => {
    setPendingImages((prev) => {
      const target = prev.find((img) => img.id === id);
      if (target) URL.revokeObjectURL(target.preview);
      return prev.filter((img) => img.id !== id);
    });
  };

  const movePendingImage = (index: number, direction: -1 | 1) => {
    setPendingImages((prev) => {
      const nextIndex = index + direction;
      if (nextIndex < 0 || nextIndex >= prev.length) return prev;
      const copy = [...prev];
      const [moved] = copy.splice(index, 1);
      copy.splice(nextIndex, 0, moved);
      return copy;
    });
  };

  const clearPendingImages = () => {
    pendingImages.forEach((img) => URL.revokeObjectURL(img.preview));
    setPendingImages([]);
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase) return;

    setLoginLoading(true);
    setFeedback(null);
    const { error } = await supabase.auth.signInWithPassword({ email, password });

    if (error) {
      setFeedback({ type: 'error', message: 'Email atau password salah.' });
    } else {
      setEmail('');
      setPassword('');
    }
    setLoginLoading(false);
  };

  const handleLogout = async () => {
    if (!supabase) return;
    await supabase.auth.signOut();
    setFeedback(null);
  };

  const handleUploadFeed = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase) return;

    if (pendingImages.length === 0) {
      setFeedback({ type: 'error', message: 'Pilih atau drop minimal 1 gambar feed terlebih dahulu.' });
      return;
    }
    if (!title.trim()) {
      setFeedback({ type: 'error', message: 'Judul feed tidak boleh kosong.' });
      return;
    }

    setSubmitting(true);
    setFeedback(null);

    try {
      const uploadedUrls: string[] = [];

      // 1. Upload all selected slides to Supabase Storage bucket 'instagram-feeds'
      for (let i = 0; i < pendingImages.length; i++) {
        const item = pendingImages[i];
        setUploadProgress(`Mengunggah foto ${i + 1} dari ${pendingImages.length}...`);

        const fileExt = item.file.name.split('.').pop()?.toLowerCase() || 'png';
        const fileName = `${Date.now()}-${i}-${Math.random().toString(36).slice(2, 8)}.${fileExt}`;

        const { error: uploadError } = await supabase.storage
          .from('instagram-feeds')
          .upload(fileName, item.file, { cacheControl: '3600', upsert: false });

        if (uploadError) {
          throw new Error(`Gagal upload foto #${i + 1}: ${uploadError.message}`);
        }

        const { data: publicUrlData } = supabase.storage
          .from('instagram-feeds')
          .getPublicUrl(fileName);

        uploadedUrls.push(publicUrlData.publicUrl);
      }

      setUploadProgress('Menyimpan data feed...');

      // 2. Insert record into instagram_feeds table
      const { error: insertError } = await supabase.from('instagram_feeds').insert({
        title: title.trim(),
        category: category.trim() || 'Desain Grafis',
        caption: caption.trim() || null,
        instagram_url: instagramUrl.trim() || null,
        image_url: serializeFeedImages(uploadedUrls),
      });

      if (insertError) {
        throw new Error(`Gagal simpan data feed: ${insertError.message}`);
      }

      // Reset form & refresh gallery
      setTitle('');
      setInstagramUrl('');
      setCaption('');
      clearPendingImages();
      setFeedback({
        type: 'success',
        message:
          uploadedUrls.length > 1
            ? `Feed carousel (${uploadedUrls.length} slide) berhasil ditambahkan ke portfolio!`
            : 'Feed berhasil ditambahkan ke portfolio!',
      });
      onFeedsUpdated();
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err instanceof Error ? err.message : 'Terjadi kesalahan saat mengunggah feed.',
      });
    } finally {
      setSubmitting(false);
      setUploadProgress(null);
    }
  };

  const handleDeleteFeed = async (feed: InstagramFeed) => {
    if (!supabase) return;
    if (!window.confirm(`Hapus feed "${feed.title}"?`)) return;

    setDeletingId(feed.id);
    setFeedback(null);

    try {
      // Remove all slide images belonging to this feed from storage
      const bucketMarker = '/storage/v1/object/public/instagram-feeds/';
      const urls = parseFeedImages(feed.image_url);
      const storagePaths = urls
        .map((url) => {
          const idx = url.indexOf(bucketMarker);
          return idx !== -1 ? url.slice(idx + bucketMarker.length) : null;
        })
        .filter((p): p is string => Boolean(p));

      if (storagePaths.length > 0) {
        await supabase.storage.from('instagram-feeds').remove(storagePaths);
      }

      const { error: deleteError } = await supabase
        .from('instagram_feeds')
        .delete()
        .eq('id', feed.id);

      if (deleteError) {
        throw new Error(deleteError.message);
      }

      setFeedback({ type: 'success', message: 'Feed berhasil dihapus.' });
      onFeedsUpdated();
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err instanceof Error ? err.message : 'Gagal menghapus feed.',
      });
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-slate-950/65 backdrop-blur-sm"
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 12 }}
            transition={{ duration: 0.2 }}
            className="relative z-10 w-full max-w-xl max-h-[90vh] bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 flex flex-col overflow-hidden"
          >
            {/* Header */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-pink-50 dark:bg-pink-950/40 text-pink-600 dark:text-pink-400">
                  <Instagram className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">
                    Admin Galeri Feed IG
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {session ? `Login sebagai ${session.user.email}` : 'Khusus pemilik portfolio'}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                {session && (
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="p-2 rounded-lg text-slate-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors cursor-pointer"
                    title="Logout"
                  >
                    <LogOut className="w-4 h-4" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={onClose}
                  className="p-2 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                  aria-label="Tutup modal admin"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Body */}
            <div className="p-6 overflow-y-auto space-y-5">
              {feedback && (
                <div
                  className={`flex items-start gap-2.5 p-3.5 rounded-xl text-xs font-medium ${
                    feedback.type === 'success'
                      ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-900/50'
                      : 'bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300 border border-red-200 dark:border-red-900/50'
                  }`}
                >
                  {feedback.type === 'success' ? (
                    <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                  ) : (
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  )}
                  <span>{feedback.message}</span>
                </div>
              )}

              {!isSupabaseConfigured ? (
                <div className="text-center py-6 space-y-2">
                  <Lock className="w-8 h-8 text-slate-400 mx-auto" />
                  <p className="text-sm font-bold text-slate-900 dark:text-white">
                    Supabase Belum Dikonfigurasi
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed max-w-md mx-auto">
                    Tambahkan <code className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800">VITE_SUPABASE_URL</code> dan{' '}
                    <code className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800">VITE_SUPABASE_ANON_KEY</code> ke file{' '}
                    <code className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800">.env</code> lalu jalankan SQL dari{' '}
                    <code className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800">supabase-setup.sql</code>.
                  </p>
                </div>
              ) : authLoading ? (
                <div className="flex justify-center py-10">
                  <Loader2 className="w-6 h-6 animate-spin text-primary-500" />
                </div>
              ) : !session ? (
                /* Login Form */
                <form onSubmit={handleLogin} className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                      Email Admin (Supabase Auth)
                    </label>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="rezkyprat30@gmail.com"
                      className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-primary-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                      Password
                    </label>
                    <input
                      type="password"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-primary-500"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={loginLoading}
                    className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-950 font-semibold text-sm hover:opacity-90 disabled:opacity-60 transition-opacity cursor-pointer"
                  >
                    {loginLoading ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Lock className="w-4 h-4" />
                    )}
                    <span>Masuk sebagai Admin</span>
                  </button>
                </form>
              ) : (
                /* Authenticated Admin Tabs */
                <div className="space-y-5">
                  <div className="flex gap-2 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl">
                    <button
                      type="button"
                      onClick={() => {
                        setActiveTab('upload');
                        setFeedback(null);
                      }}
                      className={`flex-1 inline-flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                        activeTab === 'upload'
                          ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                          : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Tambah Feed Baru</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setActiveTab('manage');
                        setFeedback(null);
                      }}
                      className={`flex-1 inline-flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                        activeTab === 'manage'
                          ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                          : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      <List className="w-3.5 h-3.5" />
                      <span>Kelola Feed ({feeds.length})</span>
                    </button>
                  </div>

                  {activeTab === 'upload' ? (
                    <form onSubmit={handleUploadFeed} className="space-y-4">
                      {/* Multi-Image Drag & Drop Picker */}
                      <div>
                        <div className="flex items-center justify-between mb-1.5">
                          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                            Gambar Feed (Bisa drop/pilih hingga {MAX_SLIDES} foto) *
                          </label>
                          {pendingImages.length > 0 && (
                            <span className="text-[11px] font-semibold text-pink-600 dark:text-pink-400">
                              {pendingImages.length}/{MAX_SLIDES} foto dipilih
                            </span>
                          )}
                        </div>

                        <label
                          onDragOver={handleDragOver}
                          onDragLeave={handleDragLeave}
                          onDrop={handleDrop}
                          className={`flex flex-col items-center justify-center w-full rounded-2xl border-2 border-dashed cursor-pointer transition-colors p-4 ${
                            isDragging
                              ? 'border-pink-500 bg-pink-50/70 dark:bg-pink-950/30'
                              : 'border-slate-300 dark:border-slate-700 hover:border-pink-400 dark:hover:border-pink-500 bg-slate-50 dark:bg-slate-800/50'
                          }`}
                        >
                          <div className="text-center py-2">
                            <Upload
                              className={`w-7 h-7 mx-auto mb-1.5 transition-colors ${
                                isDragging ? 'text-pink-500' : 'text-slate-400'
                              }`}
                            />
                            <span className="text-xs font-semibold text-slate-700 dark:text-slate-200 block">
                              {isDragging
                                ? 'Lepaskan foto di sini!'
                                : 'Drag & drop banyak foto di sini, atau klik untuk memilih'}
                            </span>
                            <span className="text-[11px] text-slate-400 mt-0.5 block">
                              JPG / PNG / WEBP • Maks 5MB per foto • Urutan slide 1 menjadi Cover
                            </span>
                          </div>
                          <input
                            type="file"
                            accept="image/*"
                            multiple
                            onChange={handleFileChange}
                            className="hidden"
                          />
                        </label>

                        {/* Selected Slides Preview Grid */}
                        {pendingImages.length > 0 && (
                          <div className="mt-3 space-y-2">
                            <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5">
                              {pendingImages.map((img, idx) => (
                                <div
                                  key={img.id}
                                  className="relative group aspect-[4/5] rounded-xl overflow-hidden bg-slate-200 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
                                >
                                  <img
                                    src={img.preview}
                                    alt={`Slide ${idx + 1}`}
                                    className="w-full h-full object-cover"
                                  />

                                  {/* Slide Badge */}
                                  <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded-md text-[10px] font-bold bg-slate-950/75 text-white">
                                    {idx === 0 ? 'Cover' : `#${idx + 1}`}
                                  </span>

                                  {/* Remove button */}
                                  <button
                                    type="button"
                                    onClick={() => removePendingImage(img.id)}
                                    className="absolute top-1.5 right-1.5 p-1 rounded-md bg-red-600/90 hover:bg-red-700 text-white transition-colors cursor-pointer"
                                    title="Hapus foto ini"
                                  >
                                    <X className="w-3 h-3" />
                                  </button>

                                  {/* Reorder buttons */}
                                  {pendingImages.length > 1 && (
                                    <div className="absolute bottom-1.5 inset-x-1.5 flex items-center justify-between gap-1">
                                      <button
                                        type="button"
                                        disabled={idx === 0}
                                        onClick={() => movePendingImage(idx, -1)}
                                        className="p-1 rounded-md bg-slate-950/75 text-white disabled:opacity-30 hover:bg-slate-900 cursor-pointer disabled:cursor-default"
                                        title="Geser ke kiri"
                                      >
                                        <ChevronLeft className="w-3 h-3" />
                                      </button>
                                      <button
                                        type="button"
                                        disabled={idx === pendingImages.length - 1}
                                        onClick={() => movePendingImage(idx, 1)}
                                        className="p-1 rounded-md bg-slate-950/75 text-white disabled:opacity-30 hover:bg-slate-900 cursor-pointer disabled:cursor-default"
                                        title="Geser ke kanan"
                                      >
                                        <ChevronRight className="w-3 h-3" />
                                      </button>
                                    </div>
                                  )}
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>

                      {/* Title */}
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                          Judul Feed *
                        </label>
                        <input
                          type="text"
                          required
                          value={title}
                          onChange={(e) => setTitle(e.target.value)}
                          placeholder="Contoh: 4 Layanan, Satu Komitmen - BPPP Ambon"
                          className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-primary-500"
                        />
                      </div>

                      {/* Category */}
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                          Kategori / Instansi *
                        </label>
                        <input
                          type="text"
                          required
                          value={category}
                          onChange={(e) => setCategory(e.target.value)}
                          placeholder="Contoh: BPPP Ambon, HMSE, Event"
                          className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-primary-500"
                        />
                        <div className="flex flex-wrap gap-1.5 mt-2">
                          {SUGGESTED_CATEGORIES.map((cat) => (
                            <button
                              key={cat}
                              type="button"
                              onClick={() => setCategory(cat)}
                              className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border transition-colors cursor-pointer ${
                                category === cat
                                  ? 'bg-pink-50 dark:bg-pink-950/40 border-pink-300 dark:border-pink-700 text-pink-600 dark:text-pink-400'
                                  : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                              }`}
                            >
                              {cat}
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* Instagram Link */}
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                          Link Postingan Instagram (Opsional)
                        </label>
                        <input
                          type="url"
                          value={instagramUrl}
                          onChange={(e) => setInstagramUrl(e.target.value)}
                          placeholder="https://www.instagram.com/p/..."
                          className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-primary-500"
                        />
                      </div>

                      {/* Caption */}
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                          Deskripsi Singkat (Opsional)
                        </label>
                        <textarea
                          rows={2}
                          value={caption}
                          onChange={(e) => setCaption(e.target.value)}
                          placeholder="Tools yang dipakai (misal: Canva / Figma) atau cerita singkat desainnya..."
                          className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-primary-500 resize-none"
                        />
                      </div>

                      <button
                        type="submit"
                        disabled={submitting}
                        className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-gradient-to-r from-pink-600 to-purple-600 hover:from-pink-700 hover:to-purple-700 text-white font-semibold text-sm shadow-sm disabled:opacity-60 transition-all cursor-pointer"
                      >
                        {submitting ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <Upload className="w-4 h-4" />
                        )}
                        <span>
                          {submitting
                            ? uploadProgress || 'Mengunggah...'
                            : pendingImages.length > 1
                              ? `Simpan Carousel (${pendingImages.length} Foto)`
                              : 'Simpan Feed ke Portfolio'}
                        </span>
                      </button>
                    </form>
                  ) : (
                    /* Manage Existing Feeds List */
                    <div className="space-y-2.5 max-h-80 overflow-y-auto pr-1">
                      {feeds.length === 0 ? (
                        <p className="text-center text-xs text-slate-500 dark:text-slate-400 py-8">
                          Belum ada feed yang tersimpan.
                        </p>
                      ) : (
                        feeds.map((feed) => {
                          const imgs = parseFeedImages(feed.image_url);
                          return (
                            <div
                              key={feed.id}
                              className="flex items-center justify-between gap-3 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/60"
                            >
                              <div className="flex items-center gap-3 min-w-0">
                                <div className="relative w-12 h-12 rounded-lg overflow-hidden shrink-0 bg-slate-200 dark:bg-slate-700">
                                  {imgs[0] && (
                                    <img
                                      src={imgs[0]}
                                      alt={feed.title}
                                      className="w-full h-full object-cover"
                                    />
                                  )}
                                  {imgs.length > 1 && (
                                    <span className="absolute bottom-0.5 right-0.5 px-1 rounded bg-slate-950/80 text-[9px] font-bold text-white flex items-center gap-0.5">
                                      <Layers className="w-2.5 h-2.5" />
                                      {imgs.length}
                                    </span>
                                  )}
                                </div>
                                <div className="min-w-0">
                                  <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                                    {feed.title}
                                  </p>
                                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                                    {feed.category}
                                    {imgs.length > 1 ? ` • ${imgs.length} slide` : ''}
                                  </p>
                                </div>
                              </div>
                              <button
                                type="button"
                                disabled={deletingId === feed.id}
                                onClick={() => handleDeleteFeed(feed)}
                                className="p-2 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors shrink-0 cursor-pointer disabled:opacity-50"
                                title="Hapus feed"
                              >
                                {deletingId === feed.id ? (
                                  <Loader2 className="w-4 h-4 animate-spin" />
                                ) : (
                                  <Trash2 className="w-4 h-4" />
                                )}
                              </button>
                            </div>
                          );
                        })
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
