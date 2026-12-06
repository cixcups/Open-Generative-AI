'use client';

import { useEffect, useMemo, useRef, useState } from 'react';

const DB_NAME = 'bang-stick-studio';
const STORE_NAME = 'character-references';
const CHARACTER_RULES = [
  'Kepala bulat berwarna putih.',
  'Tepat dua jambul rambut hitam.',
  'Tubuh stickman ramping berwarna hitam.',
  'Sarung tangan putih dan sepatu putih.',
  'Wajah, proporsi, bentuk, dan detail harus mengikuti referensi resmi.',
];

function StoredReferenceImage({ blob, label }) {
  const [src, setSrc] = useState('');
  useEffect(() => {
    const url = URL.createObjectURL(blob);
    setSrc(url);
    return () => URL.revokeObjectURL(url);
  }, [blob]);
  return src ? <img src={src} alt={label} className="max-h-full max-w-full object-contain" /> : null;
}

function openReferenceDb() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('Penyimpanan browser tidak tersedia di perangkat ini.'));
      return;
    }
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('Gagal membuka penyimpanan lokal.'));
  });
}

async function readReferences() {
  const db = await openReferenceDb();
  return new Promise((resolve, reject) => {
    const request = db.transaction(STORE_NAME, 'readonly').objectStore(STORE_NAME).getAll();
    request.onsuccess = () => {
      db.close();
      resolve((request.result || []).sort((a, b) => b.createdAt - a.createdAt));
    };
    request.onerror = () => {
      db.close();
      reject(request.error || new Error('Gagal membaca referensi.'));
    };
  });
}

async function writeReference(reference) {
  const db = await openReferenceDb();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE_NAME, 'readwrite');
    transaction.objectStore(STORE_NAME).put(reference);
    transaction.oncomplete = () => { db.close(); resolve(); };
    transaction.onerror = () => { db.close(); reject(transaction.error || new Error('Gagal menyimpan referensi.')); };
  });
}

async function deleteReference(id) {
  const db = await openReferenceDb();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE_NAME, 'readwrite');
    transaction.objectStore(STORE_NAME).delete(id);
    transaction.oncomplete = () => { db.close(); resolve(); };
    transaction.onerror = () => { db.close(); reject(transaction.error || new Error('Gagal menghapus referensi.')); };
  });
}

export default function CharacterLibraryPage() {
  const inputRef = useRef(null);
  const [references, setReferences] = useState([]);
  const [selectedReferenceId, setSelectedReferenceId] = useState('');
  const [style, setStyle] = useState('2D');
  const [label, setLabel] = useState('');
  const [notes, setNotes] = useState('');
  const [selectedFile, setSelectedFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const filteredReferences = useMemo(
    () => references.filter((item) => item.style === style),
    [references, style]
  );
  const selectedReference = useMemo(
    () => references.find((item) => item.id === selectedReferenceId && item.style === style) || null,
    [references, selectedReferenceId, style]
  );

  const productionPrompt = selectedReference
    ? `Gunakan gambar referensi karakter terlampir sebagai identitas utama Bang Stick. Gaya wajib: ${selectedReference.style}. Jangan mencampur gaya 2D dan 3D. Pertahankan kepala bulat putih, tepat dua jambul hitam, tubuh stickman hitam ramping, sarung tangan putih, sepatu putih, wajah, proporsi, dan seluruh detail sesuai referensi. Jangan mendesain ulang, mengganti warna, menambah atau mengurangi anggota/ciri karakter. Integrasikan karakter secara alami ke pencahayaan, perspektif, bayangan, dan lingkungan adegan. Buat gerakan tubuh dan sendi yang nyata, halus, ekspresif, serta konsisten antar-frame; hindari slideshow dan motion graphic statis. Format default YouTube Shorts 9:16. Referensi terpilih: ${selectedReference.label}.${selectedReference.notes ? ` Catatan: ${selectedReference.notes}.` : ''} ${selectedReference.style === '2D' ? 'Gunakan ilustrasi dan animasi 2D; jangan ubah menjadi 3D.' : 'Gunakan karakter 3D; jangan ubah menjadi 2D.'}`
    : '';

  async function refresh() {
    try {
      setReferences(await readReferences());
      setError('');
    } catch (err) {
      setError(err.message || 'Tidak dapat membaca penyimpanan lokal.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { refresh(); }, []);

  useEffect(() => {
    if (!selectedFile) {
      setPreviewUrl('');
      return undefined;
    }
    const url = URL.createObjectURL(selectedFile);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [selectedFile]);

  async function handleSave(event) {
    event.preventDefault();
    if (!selectedFile || saving) return;
    if (!selectedFile.type.startsWith('image/')) {
      setError('Pilih file gambar, seperti PNG, JPG, atau WEBP.');
      return;
    }
    setSaving(true);
    setError('');
    setMessage('');
    try {
      const reference = {
        id: globalThis.crypto?.randomUUID?.() || `ref-${Date.now()}-${Math.random().toString(36).slice(2)}`,
        style,
        label: label.trim() || `Bang Stick resmi ${style}`,
        notes: notes.trim(),
        fileName: selectedFile.name,
        mimeType: selectedFile.type,
        blob: selectedFile,
        createdAt: Date.now(),
      };
      await writeReference(reference);
      setSelectedFile(null);
      setLabel('');
      setNotes('');
      if (inputRef.current) inputRef.current.value = '';
      await refresh();
      setMessage('Referensi tersimpan di perangkat ini. Tidak diunggah ke server.');
    } catch (err) {
      setError(err.message || 'Penyimpanan gagal. Coba gambar berukuran lebih kecil.');
    } finally {
      setSaving(false);
    }
  }

  async function handleCopyPrompt() {
    if (!productionPrompt) return;
    try {
      await navigator.clipboard.writeText(productionPrompt);
      setMessage('Prompt identitas berhasil disalin. Lampirkan juga gambar referensi saat menggunakan generator.');
    } catch {
      setError('Clipboard tidak tersedia. Coba buka halaman melalui browser yang mendukung penyalinan.');
    }
  }

  function handleDownloadReference(item) {
    const url = URL.createObjectURL(item.blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = item.fileName || `bang-stick-${item.style.toLowerCase()}-reference`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function handleDelete(item) {
    if (!window.confirm(`Hapus referensi "${item.label}" dari perangkat ini?`)) return;
    try {
      await deleteReference(item.id);
      await refresh();
      setMessage('Referensi dihapus dari penyimpanan lokal.');
    } catch (err) {
      setError(err.message || 'Gagal menghapus referensi.');
    }
  }

  return (
    <main className="min-h-screen bg-[#07090d] text-white">
      <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-10">
        <a href="/studio" className="inline-flex items-center gap-2 text-sm text-cyan-300 hover:text-cyan-200">
          <span aria-hidden="true">←</span> Kembali ke Studio
        </a>

        <header className="mt-7 max-w-3xl">
          <p className="text-xs font-bold uppercase tracking-[0.24em] text-cyan-300">Bang Stick AI Studio</p>
          <h1 className="mt-2 text-3xl font-black tracking-tight sm:text-4xl">Character Library</h1>
          <p className="mt-3 text-sm leading-6 text-white/60 sm:text-base">
            Simpan referensi resmi karakter Bang Stick agar bisa dipakai kembali saat menyiapkan produksi.
            File disimpan lokal di browser perangkat ini.
          </p>
        </header>

        <section className="mt-7 rounded-2xl border border-white/10 bg-white/[0.035] p-4 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold">Aturan identitas karakter</h2>
              <p className="mt-1 text-xs text-white/45">Jangan mengubah ciri-ciri resmi berikut.</p>
            </div>
            <span className="rounded-full border border-cyan-300/20 bg-cyan-300/10 px-3 py-1 text-[11px] font-semibold text-cyan-200">Referensi terkunci</span>
          </div>
          <ul className="mt-4 grid gap-2 sm:grid-cols-2">
            {CHARACTER_RULES.map((rule) => (
              <li key={rule} className="flex gap-2 text-sm leading-5 text-white/75">
                <span className="text-cyan-300">✓</span><span>{rule}</span>
              </li>
            ))}
          </ul>
        </section>

        <section className="mt-6">
          <div className="flex flex-wrap gap-2" role="tablist" aria-label="Gaya karakter">
            {['2D', '3D'].map((item) => (
              <button
                key={item}
                type="button"
                role="tab"
                aria-selected={style === item}
                onClick={() => setStyle(item)}
                className={`rounded-xl px-5 py-2.5 text-sm font-bold transition ${style === item ? 'bg-cyan-300 text-black' : 'border border-white/10 bg-white/5 text-white/65 hover:bg-white/10'}`}
              >
                Referensi {item}
              </button>
            ))}
          </div>

          <form onSubmit={handleSave} className="mt-4 grid gap-4 rounded-2xl border border-white/10 bg-[#10141c] p-4 sm:p-6">
            <div>
              <h2 className="font-bold">Tambah referensi {style}</h2>
              <p className="mt-1 text-xs leading-5 text-white/45">
                Unggah gambar resmi yang sudah kamu berikan atau setujui. Jangan campur referensi 2D dan 3D.
              </p>
            </div>
            <label className="grid cursor-pointer place-items-center rounded-xl border border-dashed border-cyan-300/30 bg-cyan-300/[0.04] px-4 py-7 text-center hover:bg-cyan-300/[0.08]">
              <span className="text-2xl text-cyan-200">＋</span>
              <span className="mt-2 text-sm font-semibold">Pilih gambar karakter</span>
              <span className="mt-1 text-xs text-white/40">PNG, JPG, atau WEBP</span>
              <input ref={inputRef} type="file" accept="image/png,image/jpeg,image/webp,image/*" className="sr-only" onChange={(event) => setSelectedFile(event.target.files?.[0] || null)} />
            </label>
            {selectedFile && (
              <div className="flex flex-wrap items-center gap-3 rounded-xl bg-black/20 p-3">
                {previewUrl && <img src={previewUrl} alt="Pratinjau referensi karakter" className="h-20 w-20 rounded-lg object-contain bg-black/30" />}
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold">{selectedFile.name}</p>
                  <p className="text-xs text-white/40">{(selectedFile.size / 1024 / 1024).toFixed(2)} MB</p>
                </div>
                <button type="button" onClick={() => { setSelectedFile(null); if (inputRef.current) inputRef.current.value = ''; }} className="text-xs text-white/50 hover:text-white">Batal</button>
              </div>
            )}
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="text-xs font-semibold text-white/60">
                Nama referensi
                <input value={label} onChange={(event) => setLabel(event.target.value)} placeholder={`Bang Stick resmi ${style}`} className="mt-2 w-full rounded-lg border border-white/10 bg-black/25 px-3 py-3 text-sm text-white outline-none focus:border-cyan-300/50" />
              </label>
              <label className="text-xs font-semibold text-white/60">
                Catatan produksi
                <input value={notes} onChange={(event) => setNotes(event.target.value)} placeholder="Contoh: gunakan untuk adegan close-up" className="mt-2 w-full rounded-lg border border-white/10 bg-black/25 px-3 py-3 text-sm text-white outline-none focus:border-cyan-300/50" />
              </label>
            </div>
            <button type="submit" disabled={!selectedFile || saving} className="rounded-xl bg-cyan-300 px-4 py-3 text-sm font-black text-black transition hover:bg-cyan-200 disabled:cursor-not-allowed disabled:opacity-40">
              {saving ? 'Menyimpan…' : 'Simpan referensi di perangkat'}
            </button>
          </form>
        </section>

        {message && <p role="status" className="mt-4 rounded-lg border border-emerald-400/20 bg-emerald-400/10 px-4 py-3 text-sm text-emerald-200">{message}</p>}
        {error && <p role="alert" className="mt-4 rounded-lg border border-red-400/20 bg-red-400/10 px-4 py-3 text-sm text-red-200">{error}</p>}

        <section className="mt-8">
          <div className="flex items-end justify-between gap-3">
            <div>
              <h2 className="text-xl font-bold">Referensi tersimpan — {style}</h2>
              <p className="mt-1 text-xs text-white/45">{filteredReferences.length} file tersimpan di browser ini</p>
            </div>
          </div>
          {loading ? (
            <p className="mt-5 text-sm text-white/45">Memuat referensi…</p>
          ) : filteredReferences.length === 0 ? (
            <div className="mt-4 rounded-2xl border border-dashed border-white/10 px-5 py-12 text-center">
              <p className="text-sm font-semibold text-white/70">Belum ada referensi {style}.</p>
              <p className="mt-2 text-xs text-white/40">Tambahkan gambar resmi di atas untuk mulai membangun pustaka karakter.</p>
            </div>
          ) : (
            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
              {filteredReferences.map((item) => (
                <article key={item.id} className="overflow-hidden rounded-xl border border-white/10 bg-white/[0.04]">
                  <div className="grid aspect-square place-items-center bg-black/30 p-3">
                    <StoredReferenceImage blob={item.blob} label={item.label} />
                  </div>
                  <div className="p-3">
                    <p className="truncate text-sm font-bold">{item.label}</p>
                    <p className="mt-1 truncate text-[11px] text-white/40">{item.notes || item.fileName}</p>
                    <div className="mt-3 flex flex-wrap gap-3">
                      <button type="button" onClick={() => { setSelectedReferenceId(item.id); setMessage(`Referensi ${item.style} dipilih untuk persiapan produksi.`); setError(''); }} className="text-xs font-bold text-cyan-300 hover:text-cyan-200">Pilih untuk produksi</button>
                      <button type="button" onClick={() => handleDownloadReference(item)} className="text-xs font-semibold text-white/60 hover:text-white">Unduh</button>
                      <button type="button" onClick={() => handleDelete(item)} className="text-xs font-semibold text-red-300 hover:text-red-200">Hapus</button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>

        {selectedReference && (
          <section className="mt-8 rounded-2xl border border-cyan-300/20 bg-cyan-300/[0.05] p-4 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-cyan-300">Production handoff</p>
                <h2 className="mt-1 text-lg font-black">Prompt identitas Bang Stick — {selectedReference.style}</h2>
                <p className="mt-1 text-xs text-white/50">Referensi terpilih: {selectedReference.label}</p>
              </div>
              <button type="button" onClick={handleCopyPrompt} className="rounded-xl bg-cyan-300 px-4 py-3 text-xs font-black text-black hover:bg-cyan-200">Salin prompt</button>
            </div>
            <p className="mt-4 rounded-xl border border-white/10 bg-black/30 p-4 text-sm leading-6 text-white/75">{productionPrompt}</p>
            <p className="mt-3 text-xs leading-5 text-white/45">Langkah berikutnya saat produksi: unduh gambar referensi dari kartu di atas, lalu lampirkan bersama prompt ini. Belum ada pengiriman otomatis ke API.</p>
            <button type="button" onClick={() => setSelectedReferenceId('')} className="mt-3 text-xs text-white/50 hover:text-white">Batalkan pilihan</button>
          </section>
        )}

        <p className="mt-8 border-t border-white/10 pt-4 text-xs leading-5 text-white/35">
          Catatan: pustaka ini saat ini tersimpan hanya pada browser dan perangkat tempat kamu mengunggahnya.
          Menghapus data situs/browser dapat menghapus referensi. Belum tersambung otomatis ke generator gambar/video.
        </p>
      </div>
    </main>
  );
}
