'use client';

import { useEffect, useMemo, useRef, useState } from 'react';

const SEGMENTS = [
  ['head', 'Kepala'], ['torso', 'Badan'],
  ['upperArmL', 'Lengan atas kiri'], ['lowerArmL', 'Lengan bawah kiri'], ['gloveL', 'Sarung tangan kiri'],
  ['upperArmR', 'Lengan atas kanan'], ['lowerArmR', 'Lengan bawah kanan'], ['gloveR', 'Sarung tangan kanan'],
  ['upperLegL', 'Paha kiri'], ['lowerLegL', 'Betis kiri'], ['shoeL', 'Sepatu kiri'],
  ['upperLegR', 'Paha kanan'], ['lowerLegR', 'Betis kanan'], ['shoeR', 'Sepatu kanan'],
];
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
async function putMesh(item) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite');
    tx.objectStore(STORE).put(item);
    tx.oncomplete = () => { db.close(); resolve(); };
    tx.onerror = () => { db.close(); reject(tx.error); };
  });
}
async function listMeshes() {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const req = db.transaction(STORE, 'readonly').objectStore(STORE).getAll();
    req.onsuccess = () => { db.close(); resolve(req.result || []); };
    req.onerror = () => { db.close(); reject(req.error); };
  });
}

export default function MeshSegmentationPage() {
  const inputRef = useRef(null);
  const [file, setFile] = useState(null);
  const [src, setSrc] = useState('');
  const [dimensions, setDimensions] = useState({ width: 1, height: 1 });
  const [segment, setSegment] = useState('head');
  const [polygons, setPolygons] = useState({});
  const [draft, setDraft] = useState([]);
  const [name, setName] = useState('Bang Stick — 2D Mesh Blueprint');
  const [items, setItems] = useState([]);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => { listMeshes().then(setItems).catch(() => setError('Penyimpanan lokal tidak tersedia.')); }, []);
  useEffect(() => {
    if (!file) { setSrc(''); return undefined; }
    const url = URL.createObjectURL(file);
    setSrc(url);
    const img = new Image();
    img.onload = () => setDimensions({ width: img.naturalWidth, height: img.naturalHeight });
    img.src = url;
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const complete = SEGMENTS.filter(([key]) => (polygons[key] || []).length >= 3).length;
  const allPoints = useMemo(() => Object.values(polygons).reduce((n, p) => n + p.length, 0) + draft.length, [polygons, draft]);

  function addVertex(e) {
    if (!src) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const y = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
    setDraft(old => [...old, { x, y }]);
    setNotice('');
  }
  function closePolygon() {
    if (draft.length < 3) { setError('Satu bagian minimal memiliki tiga titik.'); return; }
    setPolygons(old => ({ ...old, [segment]: draft }));
    setDraft([]); setError(''); setNotice('Poligon ' + (SEGMENTS.find(s => s[0] === segment)?.[1] || segment) + ' disimpan sementara.');
    const next = SEGMENTS.find(([key]) => key !== segment && !(polygons[key] || []).length);
    if (next) setSegment(next[0]);
  }
  function undoVertex() { setDraft(old => old.slice(0, -1)); }
  function resetCurrent() { setDraft([]); setPolygons(old => { const copy = { ...old }; delete copy[segment]; return copy; }); }
  function exportJson() {
    const payload = { name, style: '2D', dimensions, coordinateSystem: 'normalized-0-to-1', polygons, segments: SEGMENTS, status: 'manual-mesh-blueprint-only', note: 'Polygon masks are guides only. No automatic cutout, skinning, deformation, or animation is performed.' };
    const url = URL.createObjectURL(new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' }));
    const a = document.createElement('a'); a.href = url; a.download = 'bang-stick-2d-mesh-blueprint.json'; a.click(); URL.revokeObjectURL(url);
  }
  async function save() {
    if (!file || !complete || saving) return;
    setSaving(true); setError(''); setNotice('');
    try {
      await putMesh({ id: 'mesh-' + Date.now(), name, image: file, imageName: file.name, dimensions, polygons, savedAt: Date.now(), status: 'manual-mesh-blueprint-only' });
      setItems(await listMeshes()); setNotice('Blueprint dan gambar sumber tersimpan di browser ini.');
    } catch (e) { setError(e?.message || 'Gagal menyimpan. Coba gambar dengan ukuran file lebih kecil.'); }
    finally { setSaving(false); }
  }

  return <main className="min-h-screen bg-[#080a10] text-white">
    <div className="mx-auto max-w-6xl px-4 py-7 sm:px-6">
      <nav className="flex flex-wrap gap-4 text-xs font-semibold text-cyan-300">
        <a href="/animation-studio">← Animation Studio</a>
        <a href="/animation-studio/rigging">Official 2D Rigging</a>\n        <a href="/animation-studio/rigging/extract">Layer Extraction</a>\n        <a href="/animation-studio/rigging/skinning">Skinning & IK</a>
        <a href="/animation-studio/keyframes">Keyframe Lab</a>
      </nav>
      <header className="mt-7">
        <p className="text-xs font-bold uppercase tracking-[.2em] text-cyan-300">Bang Stick AI Studio · 2D character pipeline</p>
        <h1 className="mt-2 text-3xl font-black sm:text-4xl">Mesh Segmentation Lab</h1>
        <p className="mt-3 max-w-3xl text-sm leading-6 text-white/60">Tandai area bagian tubuh pada satu gambar karakter 2D. Setiap bagian dibuat sebagai poligon terpisah untuk menjadi panduan pemotongan aset dan rig deformasi pada tahap berikutnya.</p>
      </header>

      <div className="mt-6 grid gap-4 lg:grid-cols-[minmax(0,1.25fr)_minmax(280px,.75fr)]">
        <section className="rounded-2xl border border-white/10 bg-[#111620] p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div><h2 className="font-bold">Kanvas referensi</h2><p className="mt-1 text-xs text-white/40">Pakai satu pose utuh, bukan lembar kolase.</p></div>
            <button onClick={() => inputRef.current?.click()} className="rounded-xl bg-cyan-300 px-4 py-3 text-xs font-black text-black">Unggah karakter 2D</button>
            <input ref={inputRef} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={e => { setFile(e.target.files?.[0] || null); setPolygons({}); setDraft([]); setNotice(''); setError(''); }} />
          </div>
          {src ? <div className="mt-4 overflow-hidden rounded-xl border border-white/10 bg-black/30 p-2">
            <div className="relative mx-auto" style={{ aspectRatio: dimensions.width + '/' + dimensions.height, width: '100%', maxHeight: '70vh' }}>
              <img src={src} alt="Karakter Bang Stick 2D" className="absolute inset-0 h-full w-full object-contain" />
              <svg viewBox="0 0 1000 1000" preserveAspectRatio="none" className="absolute inset-0 h-full w-full cursor-crosshair" onClick={addVertex}>
                {Object.entries(polygons).map(([key, pts]) => <g key={key}>
                  <polygon points={pts.map(p => (p.x*1000)+','+(p.y*1000)).join(' ')} fill="#22d3ee" fillOpacity=".17" stroke="#67e8f9" strokeWidth="4" />
                  <text x={pts[0].x*1000+8} y={pts[0].y*1000-8} fontSize="25" fill="white" stroke="#111827" strokeWidth="5" paintOrder="stroke">{SEGMENTS.find(s=>s[0]===key)?.[1]}</text>
                </g>)}
                {draft.length > 0 && <><polyline points={draft.map(p=>(p.x*1000)+','+(p.y*1000)).join(' ')} fill="none" stroke="#fbbf24" strokeWidth="5" strokeDasharray="10 7" />{draft.map((p,i)=><circle key={i} cx={p.x*1000} cy={p.y*1000} r="10" fill="#fbbf24" stroke="#111827" strokeWidth="3" />)}</>}
              </svg>
            </div>
          </div> : <div className="mt-4 grid min-h-64 place-items-center rounded-xl border border-dashed border-white/15 bg-black/20 p-6 text-center"><div><p className="text-sm font-bold text-white/70">Belum ada aset tunggal</p><p className="mt-2 text-xs leading-5 text-white/40">Lembar referensi yang berisi banyak pose perlu dipotong menjadi satu karakter terlebih dahulu agar batas anggota tubuh tidak tercampur.</p></div></div>}
          <div className="mt-4 flex flex-wrap justify-between gap-2 text-xs text-white/50"><span>{complete}/{SEGMENTS.length} bagian selesai</span><span>{allPoints} titik poligon</span></div>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-white/10"><div className="h-full bg-cyan-300" style={{ width: (complete / SEGMENTS.length * 100) + '%' }} /></div>
        </section>

        <aside className="rounded-2xl border border-white/10 bg-[#111620] p-4">
          <h2 className="font-bold">Pemetaan bagian tubuh</h2>
          <p className="mt-2 text-xs leading-5 text-white/45">Pilih bagian, ketuk beberapa titik mengelilingi bentuknya, lalu tekan Selesaikan poligon.</p>
          <label className="mt-4 block text-xs font-semibold text-white/60">Nama aset<input value={name} onChange={e=>setName(e.target.value)} className="mt-2 w-full rounded-lg border border-white/10 bg-black/30 p-3 text-sm text-white" /></label>
          <div className="mt-4 space-y-1.5">{SEGMENTS.map(([key,label],i)=><button key={key} disabled={!src} onClick={()=>{setSegment(key);setDraft([]);}} className={'flex w-full items-center justify-between rounded-lg border px-3 py-2.5 text-left text-xs '+(segment===key?'border-cyan-300/50 bg-cyan-300/10 text-cyan-100':'border-white/5 bg-black/20 text-white/65')}><span>{i+1}. {label}</span><span>{(polygons[key]||[]).length>=3?'✓':segment===key?draft.length+' titik':'—'}</span></button>)}</div>
          <div className="mt-4 grid grid-cols-2 gap-2">
            <button disabled={!src || draft.length===0} onClick={undoVertex} className="rounded-lg border border-white/15 px-3 py-2.5 text-xs font-bold disabled:opacity-30">Urungkan titik</button>
            <button disabled={!src || draft.length<3} onClick={closePolygon} className="rounded-lg bg-cyan-300 px-3 py-2.5 text-xs font-black text-black disabled:opacity-30">Selesaikan poligon</button>
            <button disabled={!src} onClick={resetCurrent} className="col-span-2 rounded-lg border border-white/15 px-3 py-2.5 text-xs font-bold disabled:opacity-30">Reset bagian terpilih</button>
          </div>
          <button disabled={!src || complete===0} onClick={exportJson} className="mt-3 w-full rounded-lg border border-white/15 px-3 py-3 text-xs font-bold disabled:opacity-30">Ekspor blueprint JSON</button>
          <button disabled={!src || complete===0 || saving} onClick={save} className="mt-2 w-full rounded-xl bg-cyan-300 px-4 py-3 text-xs font-black text-black disabled:opacity-30">{saving?'Menyimpan…':'Simpan blueprint lokal'}</button>
          {notice && <p role="status" className="mt-3 text-xs leading-5 text-emerald-300">{notice}</p>}
          {error && <p role="alert" className="mt-3 text-xs leading-5 text-red-300">{error}</p>}
        </aside>
      </div>

      <section className="mt-5 rounded-2xl border border-white/10 bg-[#111620] p-4">
        <h2 className="font-bold">Blueprint tersimpan di perangkat ini</h2>
        {items.length ? <div className="mt-3 grid gap-2 sm:grid-cols-2">{items.map(item=><div key={item.id} className="rounded-xl border border-white/10 bg-black/20 p-3"><p className="text-sm font-bold">{item.name}</p><p className="mt-1 text-xs text-white/40">{item.imageName} · {Object.keys(item.polygons||{}).length} bagian</p></div>)}</div> : <p className="mt-2 text-xs text-white/40">Belum ada blueprint tersimpan.</p>}
      </section>

      <section className="mt-5 rounded-2xl border border-amber-300/20 bg-amber-300/[.04] p-4">
        <h2 className="text-sm font-bold text-amber-100">Batas teknis tahap ini</h2>
        <p className="mt-2 text-xs leading-6 text-white/60">Tool ini menyimpan panduan poligon dan gambar sumber. Ia belum memotong gambar menjadi layer transparan, belum membuat mesh deformasi, belum melakukan skinning atau inverse kinematics, dan belum merender MP4. Setiap bagian harus ditandai manual agar batasnya mengikuti gambar asli dengan akurat.</p>
      </section>
    </div>
  </main>;
}
