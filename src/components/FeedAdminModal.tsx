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
} from 'lucide-react';
import { Session } from '@supabase/supabase-js';
import { supabase, isSupabaseConfigured } from '../lib/supabase';
import { InstagramFeed } from '../types';

interface FeedAdminModalProps {
  isOpen: boolean;
  onClose: () => void;
  feeds: InstagramFeed[];
  onFeedsUpdated: () => void;
}

const SUGGESTED_CATEGORIES = ['BPPP Ambon', 'HMSE', 'Desain Grafis', 'Event', 'Personal'];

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
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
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
    }
  }, [isOpen]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setFeedback({ type: 'error', message: 'File harus berupa gambar (JPG, PNG, atau WEBP).' });
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setFeedback({ type: 'error', message: 'Ukuran gambar maksimal 5 MB.' });
      return;
    }

    setFeedback(null);
    setImageFile(file);
    setImagePreview(URL.createObjectURL(file));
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

    if (!imageFile) {
      setFeedback({ type: 'error', message: 'Pilih gambar feed terlebih dahulu.' });
      return;
    }
    if (!title.trim()) {
      setFeedback({ type: 'error', message: 'Judul feed tidak boleh kosong.' });
      return;
    }

    setSubmitting(true);
    setFeedback(null);

    try {
      // 1. Upload image to Supabase Storage bucket 'instagram-feeds'
      const fileExt = imageFile.name.split('.').pop()?.toLowerCase() || 'png';
      const fileName = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${fileExt}`;

      const { error: uploadError } = await supabase.storage
        .from('instagram-feeds')
        .upload(fileName, imageFile, { cacheControl: '3600', upsert: false });

      if (uploadError) {
        throw new Error(`Gagal upload gambar: ${uploadError.message}`);
      }

      // 2. Get public URL
      const { data: publicUrlData } = supabase.storage
        .from('instagram-feeds')
        .getPublicUrl(fileName);

      // 3. Insert record into instagram_feeds table
      const { error: insertError } = await supabase.from('instagram_feeds').insert({
        title: title.trim(),
        category: category.trim() || 'Desain Grafis',
        caption: caption.trim() || null,
        instagram_url: instagramUrl.trim() || null,
        image_url: publicUrlData.publicUrl,
      });

      if (insertError) {
        throw new Error(`Gagal simpan data feed: ${insertError.message}`);
      }

      // Reset form & refresh gallery
      setTitle('');
      setInstagramUrl('');
      setCaption('');
      setImageFile(null);
      setImagePreview(null);
      setFeedback({ type: 'success', message: 'Feed berhasil ditambahkan ke portfolio!' });
      onFeedsUpdated();
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err instanceof Error ? err.message : 'Terjadi kesalahan saat mengunggah feed.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteFeed = async (feed: InstagramFeed) => {
    if (!supabase) return;
    if (!window.confirm(`Hapus feed "${feed.title}"?`)) return;

    setDeletingId(feed.id);
    setFeedback(null);

    try {
      // Remove image from storage if it belongs to our bucket
      const bucketMarker = '/storage/v1/object/public/instagram-feeds/';
      const idx = feed.image_url.indexOf(bucketMarker);
      if (idx !== -1) {
        const storagePath = feed.image_url.slice(idx + bucketMarker.length);
        await supabase.storage.from('instagram-feeds').remove([storagePath]);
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
                      {/* Image Upload Picker */}
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                          Gambar Feed (JPG/PNG/WEBP, maks 5MB) *
                        </label>
                        <label className="flex flex-col items-center justify-center w-full min-h-40 rounded-2xl border-2 border-dashed border-slate-300 dark:border-slate-700 hover:border-pink-400 dark:hover:border-pink-500 bg-slate-50 dark:bg-slate-800/50 cursor-pointer transition-colors overflow-hidden p-3">
                          {imagePreview ? (
                            <img
                              src={imagePreview}
                              alt="Preview feed"
                              className="max-h-56 rounded-xl object-contain"
                            />
                          ) : (
                            <div className="text-center py-4">
                              <Upload className="w-7 h-7 text-slate-400 mx-auto mb-2" />
                              <span className="text-xs font-semibold text-slate-600 dark:text-slate-300 block">
                                Klik untuk pilih gambar feed
                              </span>
                              <span className="text-[11px] text-slate-400 mt-0.5 block">
                                Rasio 1:1 atau 4:5 paling cocok
                              </span>
                            </div>
                          )}
                          <input
                            type="file"
                            accept="image/*"
                            onChange={handleFileChange}
                            className="hidden"
                          />
                        </label>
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
                          placeholder="Contoh: Infografis Pelatihan Perikanan BPPP Ambon"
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
                        <span>{submitting ? 'Mengunggah...' : 'Simpan Feed ke Portfolio'}</span>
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
                        feeds.map((feed) => (
                          <div
                            key={feed.id}
                            className="flex items-center justify-between gap-3 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/60"
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <img
                                src={feed.image_url}
                                alt={feed.title}
                                className="w-12 h-12 rounded-lg object-cover shrink-0 bg-slate-200 dark:bg-slate-700"
                              />
                              <div className="min-w-0">
                                <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                                  {feed.title}
                                </p>
                                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                                  {feed.category}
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
                        ))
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
