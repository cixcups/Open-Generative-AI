'use client';

import { useEffect, useMemo, useState } from 'react';

const DB = 'bang-stick-rig-blueprints';
const STORE = 'meshes';
function openDb() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 2);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains('rigs')) db.createObjectStore('rigs', { keyPath: 'id' });
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE, { keyPath: 'id' });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
async function getMeshes() {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const req = db.transaction(STORE, 'readonly').objectStore(STORE).getAll();
    req.onsuccess = () => { db.close(); resolve(req.result || []); };
    req.onerror = () => { db.close(); reject(req.error); };
  });
}
async function putLayers(id, layers) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite');
    const store = tx.objectStore(STORE);
    const req = store.get(id);
    req.onsuccess = () => {
      const item = req.result;
      if (!item) { tx.abort(); return; }
      item.extractedLayers = layers;
      item.extractedAt = Date.now();
      item.status = 'alpha-cutout-layers-created';
      store.put(item);
    };
    tx.oncomplete = () => { db.close(); resolve(); };
    tx.onerror = () => { db.close(); reject(tx.error); };
    tx.onabort = () => { db.close(); reject(tx.error || new Error('Blueprint tidak ditemukan.')); };
  });
}
function blobFromCanvas(canvas) {
  return new Promise((resolve, reject) => canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('Gagal membuat PNG transparan.')), 'image/png'));
}
function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = filename; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}
function labelFor(key, segments) { return segments?.find(s => s[0] === key)?.[1] || key; }

export default function LayerExtractionPage() {
  const [items, setItems] = useState([]);
  const [selectedId, setSelectedId] = useState('');
  const [selected, setSelected] = useState(null);
  const [layers, setLayers] = useState([]);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [padding, setPadding] = useState(8);
  const [sourceUrl, setSourceUrl] = useState('');
  const [layerUrls, setLayerUrls] = useState({});

  useEffect(() => {
    getMeshes().then(found => {
      setItems(found);
      const first = found.find(x => x.image && Object.keys(x.polygons || {}).length) || found[0];
      if (first) setSelectedId(first.id);
    }).catch(e => setError(e?.message || 'Tidak dapat membaca penyimpanan lokal.'));
  }, []);
  useEffect(() => {
    const item = items.find(x => x.id === selectedId) || null;
    setSelected(item);
    setLayers(item?.extractedLayers || []);
    setNotice('');
  }, [items, selectedId]);

  useEffect(() => {
    if (!selected?.image) { setSourceUrl(''); return undefined; }
    const url = URL.createObjectURL(selected.image); setSourceUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [selected]);
  useEffect(() => {
    const urls = {};
    for (const layer of layers) if (layer.blob) urls[layer.key] = URL.createObjectURL(layer.blob);
    setLayerUrls(urls);
    return () => Object.values(urls).forEach(URL.revokeObjectURL);
  }, [layers]);

  const eligible = useMemo(() => Object.entries(selected?.polygons || {}).filter(([, pts]) => Array.isArray(pts) && pts.length >= 3), [selected]);
  async function extract() {
    if (!selected?.image || !eligible.length || busy) return;
    setBusy(true); setError(''); setNotice('Memotong area transparan…');
    try {
      const bitmap = await createImageBitmap(selected.image);
      const w = bitmap.width, h = bitmap.height;
      const made = [];
      for (const [key, points] of eligible) {
        const coords = points.map(p => ({ x: p.x * w, y: p.y * h }));
        const minX = Math.max(0, Math.floor(Math.min(...coords.map(p => p.x)) - padding));
        const minY = Math.max(0, Math.floor(Math.min(...coords.map(p => p.y)) - padding));
        const maxX = Math.min(w, Math.ceil(Math.max(...coords.map(p => p.x)) + padding));
        const maxY = Math.min(h, Math.ceil(Math.max(...coords.map(p => p.y)) + padding));
        const cw = Math.max(1, maxX - minX), ch = Math.max(1, maxY - minY);
        const canvas = document.createElement('canvas');
        canvas.width = cw; canvas.height = ch;
        const ctx = canvas.getContext('2d');
        if (!ctx) throw new Error('Canvas 2D tidak tersedia pada browser ini.');
        ctx.save();
        ctx.beginPath();
        coords.forEach((p, i) => i ? ctx.lineTo(p.x - minX, p.y - minY) : ctx.moveTo(p.x - minX, p.y - minY));
        ctx.closePath(); ctx.clip();
        ctx.drawImage(bitmap, -minX, -minY);
        ctx.restore();
        const blob = await blobFromCanvas(canvas);
        made.push({ key, label: labelFor(key, selected.segments), blob, width: cw, height: ch, left: minX, top: minY, sourceWidth: w, sourceHeight: h, mimeType: 'image/png' });
      }
      bitmap.close?.();
      await putLayers(selected.id, made);
      const refreshed = await getMeshes();
      setItems(refreshed);
      setLayers(made);
      setNotice(made.length + ' layer PNG transparan berhasil dibuat dan disimpan pada browser ini.');
    } catch (e) {
      setError(e?.message || 'Ekstraksi gagal. Periksa blueprint dan coba lagi.');
      setNotice('');
    } finally { setBusy(false); }
  }
  function downloadLayer(layer) {
    if (layer?.blob) downloadBlob(layer.blob, 'BangStick_' + layer.key + '.png');
  }
  function downloadAll() {
    layers.forEach((layer, i) => setTimeout(() => downloadLayer(layer), i * 350));
  }

  return <main className="min-h-screen bg-[#080a10] text-white">
    <div className="mx-auto max-w-6xl px-4 py-7 sm:px-6">
      <nav className="flex flex-wrap gap-4 text-xs font-semibold text-cyan-300">
        <a href="/animation-studio">← Animation Studio</a>
        <a href="/animation-studio/rigging/mesh">Mesh Segmentation</a>
        <a href="/animation-studio/rigging">Official 2D Rigging</a>
      </nav>
      <header className="mt-7">
        <p className="text-xs font-bold uppercase tracking-[.2em] text-cyan-300">Bang Stick AI Studio · asset pipeline</p>
        <h1 className="mt-2 text-3xl font-black sm:text-4xl">Transparent Layer Extraction</h1>
        <p className="mt-3 max-w-3xl text-sm leading-6 text-white/60">Ubah poligon blueprint menjadi file PNG transparan terpisah menggunakan kanvas browser. Gambar sumber tidak ditimpa; setiap potongan disimpan sebagai layer baru.</p>
      </header>

      <section className="mt-6 rounded-2xl border border-white/10 bg-[#111620] p-4">
        <div className="grid gap-4 sm:grid-cols-[1fr_auto] sm:items-end">
          <label className="block text-xs font-semibold text-white/60">Pilih blueprint tersimpan
            <select value={selectedId} onChange={e=>setSelectedId(e.target.value)} className="mt-2 w-full rounded-lg border border-white/10 bg-[#080a10] p-3 text-sm text-white">
              <option value="">Pilih blueprint…</option>
              {items.map(item=><option key={item.id} value={item.id}>{item.name} — {item.imageName}</option>)}
            </select>
          </label>
          <label className="block text-xs font-semibold text-white/60">Padding tepi: {padding}px
            <input type="range" min="0" max="32" value={padding} onChange={e=>setPadding(Number(e.target.value))} className="mt-3 block w-full" />
          </label>
        </div>
        {selected ? <div className="mt-4 grid gap-4 md:grid-cols-2">
          <div className="rounded-xl border border-white/10 bg-black/20 p-3">
            <p className="text-sm font-bold">Gambar sumber</p>
            {selected.image ? <img src={sourceUrl} alt="Sumber karakter" className="mt-3 max-h-[440px] w-full rounded-lg object-contain" /> : <p className="mt-3 text-xs text-amber-200">Gambar sumber tidak ditemukan pada penyimpanan browser ini.</p>}
          </div>
          <div className="rounded-xl border border-white/10 bg-black/20 p-3">
            <p className="text-sm font-bold">Area yang siap diekstrak</p>
            <div className="mt-3 space-y-2">{eligible.map(([key, pts])=><div key={key} className="flex items-center justify-between rounded-lg bg-white/5 px-3 py-2 text-xs"><span>{labelFor(key, selected.segments)}</span><span className="text-white/40">{pts.length} titik</span></div>)}</div>
            <p className="mt-3 text-xs text-white/45">{eligible.length} area valid dari {Object.keys(selected.polygons || {}).length} area yang ditandai.</p>
            <button disabled={!selected.image || !eligible.length || busy} onClick={extract} className="mt-4 w-full rounded-xl bg-cyan-300 px-4 py-3 text-sm font-black text-black disabled:opacity-30">{busy?'Memproses…':'Ekstrak PNG transparan'}</button>
          </div>
        </div> : <p className="mt-4 rounded-xl border border-dashed border-white/15 p-8 text-center text-sm text-white/45">Belum ada blueprint. Buat dan simpan blueprint terlebih dahulu di Mesh Segmentation Lab.</p>}
        {notice && <p role="status" className="mt-4 text-sm text-emerald-300">{notice}</p>}
        {error && <p role="alert" className="mt-4 text-sm text-red-300">{error}</p>}
      </section>

      <section className="mt-5 rounded-2xl border border-white/10 bg-[#111620] p-4">
        <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="font-bold">Hasil layer PNG</h2><p className="mt-1 text-xs text-white/45">Latar transparan · PNG · dapat diunduh per bagian.</p></div><button disabled={!layers.length} onClick={downloadAll} className="rounded-lg border border-white/15 px-3 py-2 text-xs font-bold disabled:opacity-30">Unduh semua layer</button></div>
        {layers.length ? <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">{layers.map(layer=><div key={layer.key} className="rounded-xl border border-white/10 bg-black/20 p-3"><div className="grid aspect-square place-items-center rounded-lg bg-[linear-gradient(45deg,#202938_25%,transparent_25%,transparent_75%,#202938_75%),linear-gradient(45deg,#202938_25%,#111827_25%,#111827_75%,#202938_75%)] bg-[length:18px_18px] bg-[position:0_0,9px_9px]"><img src={layerUrls[layer.key]} alt={layer.label} className="max-h-full max-w-full object-contain" /></div><p className="mt-2 truncate text-xs font-bold">{layer.label}</p><p className="mt-1 text-[10px] text-white/40">{layer.width} × {layer.height}px</p><button onClick={()=>downloadLayer(layer)} className="mt-2 w-full rounded-lg bg-white/10 px-2 py-2 text-xs font-semibold">Unduh PNG</button></div>)}</div> : <p className="mt-4 text-sm text-white/40">Belum ada layer. Jalankan ekstraksi dari blueprint yang sudah disimpan.</p>}
      </section>

      <section className="mt-5 rounded-2xl border border-amber-300/20 bg-amber-300/[.04] p-4">
        <h2 className="text-sm font-bold text-amber-100">Batas akurasi yang perlu diketahui</h2>
        <p className="mt-2 text-xs leading-6 text-white/60">Ekstraksi ini memotong piksel di dalam poligon dan membuat bagian luar transparan. Tool belum mengisi area tubuh yang tertutup anggota lain (occlusion/inpainting), belum otomatis mengenali anatomi, dan belum membuat sambungan deformasi. Karena itu, hasil layer dari pose yang saling menutupi mungkin belum bisa digerakkan tanpa celah. Gunakan satu pose utuh dengan batas anggota tubuh yang jelas, lalu periksa setiap PNG sebelum rigging.</p>
      </section>
    </div>
  </main>;
}
