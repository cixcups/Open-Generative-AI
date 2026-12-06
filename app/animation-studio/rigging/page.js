'use client';

import { useEffect, useMemo, useRef, useState } from 'react';

const DB = 'bang-stick-rig-blueprints';
const STORE = 'rigs';
const PARTS = [
  ['head', 'Tengah kepala'],
  ['neck', 'Leher'],
  ['shoulderL', 'Bahu kiri'],
  ['elbowL', 'Siku kiri'],
  ['wristL', 'Pergelangan kiri'],
  ['shoulderR', 'Bahu kanan'],
  ['elbowR', 'Siku kanan'],
  ['wristR', 'Pergelangan kanan'],
  ['hip', 'Panggul'],
  ['kneeL', 'Lutut kiri'],
  ['ankleL', 'Pergelangan kaki kiri'],
  ['kneeR', 'Lutut kanan'],
  ['ankleR', 'Pergelangan kaki kanan'],
];
const BONES = [
  ['head', 'neck'], ['neck', 'shoulderL'], ['shoulderL', 'elbowL'], ['elbowL', 'wristL'],
  ['neck', 'shoulderR'], ['shoulderR', 'elbowR'], ['elbowR', 'wristR'], ['neck', 'hip'],
  ['hip', 'kneeL'], ['kneeL', 'ankleL'], ['hip', 'kneeR'], ['kneeR', 'ankleR'],
];

function openDb() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: 'id' });
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
async function saveRig(item) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite');
    tx.objectStore(STORE).put(item);
    tx.oncomplete = () => { db.close(); resolve(); };
    tx.onerror = () => { db.close(); reject(tx.error); };
  });
}
async function getRigs() {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const req = db.transaction(STORE, 'readonly').objectStore(STORE).getAll();
    req.onsuccess = () => { db.close(); resolve(req.result || []); };
    req.onerror = () => { db.close(); reject(req.error); };
  });
}

export default function OfficialRiggingPage() {
  const fileRef = useRef(null);
  const [file, setFile] = useState(null);
  const [imageUrl, setImageUrl] = useState('');
  const [dimensions, setDimensions] = useState({ width: 1, height: 1 });
  const [points, setPoints] = useState({});
  const [activePart, setActivePart] = useState('head');
  const [name, setName] = useState('Bang Stick — Official 2D Rig');
  const [savedRigs, setSavedRigs] = useState([]);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    getRigs().then(setSavedRigs).catch(() => setError('Penyimpanan lokal tidak tersedia.'));
  }, []);
  useEffect(() => {
    if (!file) { setImageUrl(''); return undefined; }
    const url = URL.createObjectURL(file);
    setImageUrl(url);
    const img = new Image();
    img.onload = () => setDimensions({ width: img.naturalWidth, height: img.naturalHeight });
    img.src = url;
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const placed = PARTS.filter(([key]) => points[key]).length;
  const complete = placed === PARTS.length;
  const pointList = useMemo(() => Object.entries(points), [points]);

  function placePoint(event) {
    if (!activePart || !imageUrl) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const x = Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width));
    const y = Math.max(0, Math.min(1, (event.clientY - rect.top) / rect.height));
    setPoints((current) => ({ ...current, [activePart]: { x, y } }));
    const next = PARTS.find(([key]) => key !== activePart && !points[key]);
    if (next) setActivePart(next[0]);
    setMessage('');
  }

  function clearPoints() {
    setPoints({});
    setActivePart('head');
    setMessage('Titik sendi direset. Gambar referensi tetap dipertahankan.');
  }

  async function handleSave() {
    if (!file || !complete || busy) return;
    setBusy(true); setError(''); setMessage('');
    try {
      const item = {
        id: 'rig-' + Date.now(),
        name: name.trim() || 'Bang Stick 2D Rig',
        style: '2D',
        image: file,
        imageName: file.name,
        width: dimensions.width,
        height: dimensions.height,
        points,
        bones: BONES,
        savedAt: Date.now(),
        status: 'blueprint-only',
      };
      await saveRig(item);
      setSavedRigs(await getRigs());
      setMessage('Blueprint rig 2D tersimpan lokal bersama gambar referensi.');
    } catch (e) {
      setError(e?.message || 'Gagal menyimpan blueprint. Coba gambar yang lebih kecil.');
    } finally { setBusy(false); }
  }

  async function loadRig(item) {
    setFile(item.image);
    setPoints(item.points || {});
    setName(item.name);
    setMessage('Blueprint dimuat. Pastikan gambar dan titik sendi sesuai sebelum melanjutkan.');
  }

  function exportRig() {
    if (!complete) return;
    const payload = {
      name, style: '2D', dimensions, coordinateSystem: 'normalized-0-to-1',
      points, bones: BONES, status: 'blueprint-only',
      note: 'Blueprint posisi sendi. Belum berisi skinning, mesh deformation, IK, atau keyframe animation.',
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = 'bang-stick-official-2d-rig-blueprint.json'; a.click();
    URL.revokeObjectURL(url);
  }

  return <main className="min-h-screen bg-[#07090d] text-white">
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-9">
      <nav className="flex flex-wrap gap-4 text-xs font-semibold text-cyan-300">
        <a href="/animation-studio">← Animation Studio</a>
        <a href="/animation-studio/keyframes">Keyframe Lab</a><a href="/animation-studio/rigging/mesh">Mesh Segmentation</a><a href="/animation-studio/rigging/skinning">Skinning & IK</a>
        <a href="/character-library">Character Library</a>
      </nav>
      <header className="mt-7">
        <p className="text-xs font-bold uppercase tracking-[.22em] text-cyan-300">Bang Stick AI Studio · Character pipeline</p>
        <h1 className="mt-2 text-3xl font-black sm:text-4xl">Official 2D Rigging Setup</h1>
        <p className="mt-3 max-w-3xl text-sm leading-6 text-white/60">Unggah gambar karakter resmi 2D, lalu tandai titik sendi langsung pada gambar. Sistem menyimpan koordinat rig tanpa menggambar ulang atau mengubah aset karakter.</p>
      </header>

      <section className="mt-6 grid gap-4 lg:grid-cols-[minmax(0,1.2fr)_minmax(280px,.8fr)]">
        <div className="rounded-2xl border border-white/10 bg-[#10141c] p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div><h2 className="font-black">Gambar referensi resmi</h2><p className="mt-1 text-xs text-white/40">Gunakan file 2D yang tepat, bukan sketsa proxy.</p></div>
            <button onClick={() => fileRef.current?.click()} className="rounded-xl bg-cyan-300 px-4 py-3 text-xs font-black text-black">Pilih gambar 2D</button>
            <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={(e) => { setFile(e.target.files?.[0] || null); setPoints({}); setMessage(''); }} />
          </div>
          {imageUrl ? <div className="mt-4 overflow-hidden rounded-xl border border-white/10 bg-black/30 p-2">
            <div className="relative mx-auto" style={{ aspectRatio: dimensions.width + '/' + dimensions.height, maxHeight: '68vh', width: '100%' }}>
              <img src={imageUrl} alt="Referensi resmi Bang Stick 2D" className="absolute inset-0 h-full w-full object-contain" />
              <svg viewBox="0 0 1000 1000" preserveAspectRatio="none" className="absolute inset-0 h-full w-full touch-none" onClick={placePoint}>
                {BONES.map(([a,b]) => points[a] && points[b] ? <line key={a+b} x1={points[a].x*1000} y1={points[a].y*1000} x2={points[b].x*1000} y2={points[b].y*1000} stroke="#22d3ee" strokeWidth="5" strokeLinecap="round" opacity=".85" /> : null)}
                {pointList.map(([key,p]) => <g key={key}>
                  <circle cx={p.x*1000} cy={p.y*1000} r="15" fill="#fbbf24" stroke="#111827" strokeWidth="5" />
                  <text x={p.x*1000+18} y={p.y*1000-12} fill="white" stroke="#111827" strokeWidth="4" paintOrder="stroke" fontSize="24">{PARTS.find(([k])=>k===key)?.[1]}</text>
                </g>)}
              </svg>
              <button aria-label="Tempatkan titik sendi pada gambar" onClick={(e) => { const svg=e.currentTarget.previousSibling; const rect=svg.getBoundingClientRect(); const x=e.clientX; const y=e.clientY; placePoint({currentTarget:svg,clientX:x,clientY:y}); }} className="absolute inset-0 h-full w-full cursor-crosshair opacity-0">Tempatkan titik</button>
            </div>
          </div> : <div className="mt-4 grid min-h-64 place-items-center rounded-xl border border-dashed border-white/15 bg-black/20 p-6 text-center">
            <div><p className="text-sm font-bold text-white/70">Belum ada gambar dipilih</p><p className="mt-2 text-xs text-white/40">Pilih referensi resmi Bang Stick 2D dari perangkatmu.</p></div>
          </div>}
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="text-white/50">{placed} / {PARTS.length} titik sendi ditempatkan</span>
            <span className={complete ? 'text-emerald-300' : 'text-amber-200'}>{complete ? 'Semua titik sudah ditandai' : 'Blueprint belum lengkap'}</span>
          </div>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full bg-cyan-300" style={{width:(placed/PARTS.length*100)+'%'}} /></div>
        </div>

        <aside className="rounded-2xl border border-white/10 bg-[#10141c] p-4 sm:p-5">
          <h2 className="font-black">Panduan penempatan sendi</h2>
          <p className="mt-2 text-xs leading-5 text-white/45">Pilih nama titik, lalu ketuk lokasi anatomis yang sesuai pada gambar. Garis biru akan menghubungkan titik yang sudah lengkap.</p>
          <label className="mt-4 block text-xs font-semibold text-white/55">Nama rig<input value={name} onChange={(e)=>setName(e.target.value)} className="mt-2 w-full rounded-lg border border-white/10 bg-black/30 p-3 text-sm text-white" /></label>
          <div className="mt-4 space-y-1.5">
            {PARTS.map(([key,label],i) => <button key={key} disabled={!imageUrl} onClick={()=>setActivePart(key)} className={'flex w-full items-center justify-between gap-2 rounded-lg border px-3 py-2.5 text-left text-xs '+(activePart===key?'border-cyan-300/50 bg-cyan-300/10 text-cyan-100':'border-white/5 bg-black/20 text-white/65')}>
              <span>{i+1}. {label}</span><span>{points[key]?'✓':activePart===key?'Ketuk gambar':'—'}</span>
            </button>)}
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <button disabled={!imageUrl} onClick={clearPoints} className="rounded-lg border border-white/15 px-3 py-2.5 text-xs font-bold disabled:opacity-30">Reset titik</button>
            <button disabled={!complete} onClick={exportRig} className="rounded-lg border border-white/15 px-3 py-2.5 text-xs font-bold disabled:opacity-30">Ekspor JSON</button>
          </div>
          <button disabled={!file || !complete || busy} onClick={handleSave} className="mt-3 w-full rounded-xl bg-cyan-300 px-4 py-3 text-xs font-black text-black disabled:opacity-30">{busy?'Menyimpan…':'Simpan blueprint rig lokal'}</button>
          {message && <p role="status" className="mt-3 text-xs leading-5 text-emerald-300">{message}</p>}
          {error && <p role="alert" className="mt-3 text-xs leading-5 text-red-300">{error}</p>}
        </aside>
      </section>

      <section className="mt-5 rounded-2xl border border-white/10 bg-[#10141c] p-4 sm:p-5">
        <h2 className="font-black">Blueprint rig tersimpan</h2>
        {savedRigs.length ? <div className="mt-3 grid gap-2 sm:grid-cols-2">{savedRigs.map((rig)=><button key={rig.id} onClick={()=>loadRig(rig)} className="rounded-xl border border-white/10 bg-black/20 p-3 text-left"><p className="text-sm font-bold">{rig.name}</p><p className="mt-1 text-xs text-white/40">{rig.style} · {rig.imageName} · {Object.keys(rig.points||{}).length} titik</p></button>)}</div> : <p className="mt-2 text-xs text-white/40">Belum ada blueprint yang disimpan pada browser ini.</p>}
      </section>

      <section className="mt-5 rounded-2xl border border-amber-300/20 bg-amber-300/[.04] p-4 sm:p-5">
        <h2 className="font-bold text-amber-100">Batas tahap ini — transparan</h2>
        <p className="mt-2 text-xs leading-6 text-white/60">Halaman ini membuat blueprint titik sendi dan koneksi tulang berdasarkan gambar asli. Belum melakukan mesh cutting, skinning/deformasi gambar, inverse kinematics, interpolasi gerak pada aset asli, atau rendering MP4. Setelah titik disimpan dan diperiksa, tahap berikutnya adalah membangun mesh/rig deformasi 2D agar anggota tubuh benar-benar bergerak tanpa mengubah identitas karakter.</p>
      </section>
    </div>
  </main>;
}
