'use client';

import { useEffect, useMemo, useState } from 'react';

const STORAGE_KEY = 'bang-stick-animation-studio-v1';
const makeScene = (index = 1) => ({
  id: 'scene-' + Date.now() + '-' + Math.random().toString(36).slice(2, 7),
  title: 'Adegan ' + index,
  duration: 5,
  description: '',
  action: 'Bang Stick berdiri, lalu menoleh perlahan',
  expression: 'Terkejut',
  background: '',
  lighting: 'Cinematic lembut',
  camera: 'Medium shot',
  cameraMove: 'Slow push-in',
  notes: '',
  pose: { head: 0, torso: 0, leftArm: -25, rightArm: 25, leftLeg: -8, rightLeg: 8 },
});

const JOINTS = [
  ['head', 'Kepala', -35, 35],
  ['torso', 'Badan', -25, 25],
  ['leftArm', 'Lengan kiri', -150, 150],
  ['rightArm', 'Lengan kanan', -150, 150],
  ['leftLeg', 'Kaki kiri', -65, 65],
  ['rightLeg', 'Kaki kanan', -65, 65],
];

function downloadFile(name, value, type) {
  const blob = new Blob([value], { type });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = name;
  anchor.click();
  URL.revokeObjectURL(url);
}

function CharacterPreview({ pose, style }) {
  const line = { stroke: '#f8fafc', strokeWidth: 8, strokeLinecap: 'round', fill: 'none' };
  const pivot = (x, y, angle, length) => {
    const rad = (angle * Math.PI) / 180;
    return { x: x + Math.sin(rad) * length, y: y + Math.cos(rad) * length };
  };
  const leftHand = pivot(78, 105, pose.leftArm, 48);
  const rightHand = pivot(122, 105, pose.rightArm, 48);
  const leftFoot = pivot(88, 166, pose.leftLeg, 55);
  const rightFoot = pivot(112, 166, pose.rightLeg, 55);
  const headTransform = 'rotate(' + pose.head + ' 100 48)';
  const bodyTransform = 'rotate(' + pose.torso + ' 100 82)';
  return (
    <svg viewBox="0 0 200 235" role="img" aria-label="Pratinjau pose karakter stickman" className="h-full w-full">
      <ellipse cx="100" cy="218" rx="52" ry="7" fill="#000" opacity=".35" />
      <g transform={bodyTransform}>
        <path d="M100 91 L100 164" {...line} />
        <path d={'M78 105 L' + leftHand.x + ' ' + leftHand.y} {...line} />
        <path d={'M122 105 L' + rightHand.x + ' ' + rightHand.y} {...line} />
        <path d={'M88 166 L' + leftFoot.x + ' ' + leftFoot.y} {...line} />
        <path d={'M112 166 L' + rightFoot.x + ' ' + rightFoot.y} {...line} />
        <path d={'M' + (leftHand.x - 4) + ' ' + (leftHand.y + 5) + ' l-4 7 m4 -7 l5 6'} stroke="#fff" strokeWidth="5" strokeLinecap="round" fill="none" />
        <path d={'M' + (rightHand.x - 4) + ' ' + (rightHand.y + 5) + ' l-4 7 m4 -7 l5 6'} stroke="#fff" strokeWidth="5" strokeLinecap="round" fill="none" />
      </g>
      <g transform={headTransform}>
        <circle cx="100" cy="48" r="29" fill="#f8fafc" />
        <path d="M83 23 Q77 7 89 13 Q94 4 101 18 Q110 5 115 19 Q124 15 119 29" fill="#090b10" />
        <circle cx="91" cy="48" r="2.5" fill="#111827" />
        <circle cx="109" cy="48" r="2.5" fill="#111827" />
        <path d="M94 60 Q100 65 106 60" stroke="#111827" strokeWidth="2.5" fill="none" strokeLinecap="round" />
      </g>
      <text x="100" y="232" fill="#94a3b8" fontSize="8" textAnchor="middle">{style} · preview pose</text>
    </svg>
  );
}

export default function AnimationStudioPage() {
  const [project, setProject] = useState('Bang Stick — proyek baru');
  const [style, setStyle] = useState('2D');
  const [format, setFormat] = useState('9:16');
  const [referenceNote, setReferenceNote] = useState('Gunakan referensi resmi dari Character Library. Jangan mengubah bentuk kepala, dua jambul, wajah, tubuh, sarung tangan, sepatu, atau proporsi.');
  const [scenes, setScenes] = useState([makeScene(1)]);
  const [activeId, setActiveId] = useState('');
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const data = JSON.parse(raw);
        if (data && Array.isArray(data.scenes) && data.scenes.length) {
          setProject(data.project || project);
          setStyle(data.style || '2D');
          setFormat(data.format || '9:16');
          setReferenceNote(data.referenceNote || referenceNote);
          setScenes(data.scenes);
          setActiveId(data.scenes[0].id);
        }
      }
    } catch { /* ignore invalid local backup */ }
  }, []);

  useEffect(() => {
    if (!activeId && scenes[0]) setActiveId(scenes[0].id);
  }, [activeId, scenes]);

  const active = scenes.find((scene) => scene.id === activeId) || scenes[0];
  const totalDuration = useMemo(() => scenes.reduce((sum, scene) => sum + Math.max(0, Number(scene.duration) || 0), 0), [scenes]);

  function updateScene(key, value) {
    setScenes((current) => current.map((scene) => scene.id === activeId ? { ...scene, [key]: value } : scene));
    setSaved(false);
  }
  function updatePose(key, value) {
    setScenes((current) => current.map((scene) => scene.id === activeId ? { ...scene, pose: { ...scene.pose, [key]: Number(value) } } : scene));
    setSaved(false);
  }
  function addScene() {
    const scene = makeScene(scenes.length + 1);
    setScenes((current) => [...current, scene]);
    setActiveId(scene.id);
    setSaved(false);
  }
  function removeScene() {
    if (scenes.length <= 1) return;
    const next = scenes.filter((scene) => scene.id !== activeId);
    setScenes(next);
    setActiveId(next[0].id);
    setSaved(false);
  }
  function saveProject() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ project, style, format, referenceNote, scenes }));
    setSaved(true);
  }
  const projectData = { project, style, format, referenceNote, scenes, totalDuration, exportedAt: new Date().toISOString() };
  const brief = [
    'BANG STICK AI STUDIO — ANIMATION PRODUCTION BRIEF',
    'Proyek: ' + project,
    'Gaya karakter: ' + style,
    'Format: ' + format,
    'Estimasi durasi total: ' + totalDuration + ' detik',
    '',
    'ATURAN IDENTITAS KARAKTER',
    referenceNote,
    '',
    ...scenes.flatMap((scene, index) => [
      'ADEGAN ' + (index + 1) + ' — ' + scene.title + ' (' + scene.duration + ' detik)',
      'Deskripsi: ' + scene.description,
      'Aksi: ' + scene.action,
      'Ekspresi: ' + scene.expression,
      'Latar: ' + scene.background,
      'Pencahayaan: ' + scene.lighting,
      'Kamera: ' + scene.camera + ' / ' + scene.cameraMove,
      'Pose sendi: ' + JSON.stringify(scene.pose),
      'Catatan: ' + scene.notes,
      '',
    ]),
  ].join('\n');

  return (
    <main className="min-h-screen bg-[#07090d] text-white">
      <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-9">
        <nav className="flex flex-wrap gap-4 text-xs font-semibold text-cyan-300">
          <a href="/studio">← Studio utama</a><a href="/character-library">Character Library</a><a href="/script-room">Script Room</a><a href="/quality-control">Quality Control</a><a href="/animation-studio/keyframes">Keyframe Lab</a><a href="/animation-studio/rigging">Official 2D Rigging</a>
        </nav>
        <header className="mt-7">
          <p className="text-xs font-bold uppercase tracking-[.22em] text-cyan-300">Bang Stick AI Studio · Production workspace</p>
          <h1 className="mt-2 text-3xl font-black sm:text-4xl">Animation Production Studio</h1>
          <p className="mt-3 max-w-3xl text-sm leading-6 text-white/60">Susun adegan, blocking gerakan sendi, arahan kamera, dan catatan render dalam satu workspace lokal yang nyaman digunakan dari ponsel.</p>
        </header>

        <section className="mt-7 grid gap-3 rounded-2xl border border-white/10 bg-white/[.035] p-4 sm:grid-cols-3 sm:p-5">
          <label className="text-xs font-semibold text-white/55">Nama proyek<input value={project} onChange={(e) => { setProject(e.target.value); setSaved(false); }} className="mt-2 w-full rounded-xl border border-white/10 bg-black/30 px-3 py-3 text-sm text-white" /></label>
          <label className="text-xs font-semibold text-white/55">Gaya karakter<select value={style} onChange={(e) => { setStyle(e.target.value); setSaved(false); }} className="mt-2 w-full rounded-xl border border-white/10 bg-black/30 px-3 py-3 text-sm text-white"><option>2D</option><option>3D</option></select></label>
          <label className="text-xs font-semibold text-white/55">Format video<select value={format} onChange={(e) => { setFormat(e.target.value); setSaved(false); }} className="mt-2 w-full rounded-xl border border-white/10 bg-black/30 px-3 py-3 text-sm text-white"><option>9:16</option><option>16:9</option><option>1:1</option></select></label>
        </section>

        <section className="mt-5 rounded-2xl border border-cyan-300/20 bg-cyan-300/[.045] p-4 sm:p-5">
          <h2 className="font-bold">Kunci konsistensi karakter</h2>
          <textarea value={referenceNote} onChange={(e) => { setReferenceNote(e.target.value); setSaved(false); }} rows={3} className="mt-3 w-full rounded-xl border border-white/10 bg-black/30 p-3 text-sm leading-6 text-white/80" />
          <p className="mt-2 text-xs text-white/40">Pilih referensi resmi {style} di Character Library dan lampirkan secara manual saat menggunakan perangkat render eksternal. Jangan mencampur referensi 2D dan 3D.</p>
        </section>

        <section className="mt-6 grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(300px,.85fr)]">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div><h2 className="text-xl font-black">Timeline adegan</h2><p className="mt-1 text-xs text-white/40">{scenes.length} adegan · {totalDuration} detik</p></div>
              <button onClick={addScene} className="rounded-xl bg-cyan-300 px-4 py-3 text-xs font-black text-black">+ Tambah adegan</button>
            </div>
            <div className="mt-4 space-y-2">
              {scenes.map((scene, index) => <button key={scene.id} onClick={() => setActiveId(scene.id)} className={'w-full rounded-xl border p-3 text-left transition ' + (scene.id === activeId ? 'border-cyan-300/60 bg-cyan-300/[.09]' : 'border-white/10 bg-white/[.025]')}>
                <div className="flex items-center justify-between gap-3"><span className="text-xs font-black text-cyan-200">SCENE {String(index + 1).padStart(2, '0')}</span><span className="text-[11px] text-white/40">{scene.duration}s</span></div>
                <p className="mt-1 text-sm font-bold">{scene.title}</p><p className="mt-1 line-clamp-2 text-xs text-white/45">{scene.action}</p>
              </button>)}
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              <button onClick={saveProject} className="rounded-xl bg-cyan-300 px-4 py-3 text-xs font-black text-black">Simpan di perangkat</button>
              <button onClick={() => downloadFile('bang-stick-animation-project.json', JSON.stringify(projectData, null, 2), 'application/json')} className="rounded-xl border border-white/15 px-4 py-3 text-xs font-bold">Ekspor JSON</button>
              <button onClick={() => downloadFile('bang-stick-animation-brief.txt', brief, 'text/plain;charset=utf-8')} className="rounded-xl border border-white/15 px-4 py-3 text-xs font-bold">Unduh brief produksi</button>
              {scenes.length > 1 && <button onClick={removeScene} className="rounded-xl border border-red-300/30 px-4 py-3 text-xs font-bold text-red-200">Hapus adegan aktif</button>}
            </div>
            {saved && <p role="status" className="mt-3 text-xs text-emerald-300">Proyek tersimpan di browser perangkat ini.</p>}
          </div>

          {active && <div className="min-w-0 rounded-2xl border border-white/10 bg-[#10141c] p-4 sm:p-5">
            <div className="flex items-center justify-between gap-3"><h2 className="text-lg font-black">Editor adegan</h2><span className="text-[10px] font-bold uppercase tracking-widest text-cyan-300">Scene setup</span></div>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <label className="text-xs text-white/50">Judul adegan<input value={active.title} onChange={(e) => updateScene('title', e.target.value)} className="mt-1 w-full rounded-lg border border-white/10 bg-black/30 p-2.5 text-sm text-white" /></label>
              <label className="text-xs text-white/50">Durasi (detik)<input type="number" min="1" max="120" value={active.duration} onChange={(e) => updateScene('duration', Number(e.target.value))} className="mt-1 w-full rounded-lg border border-white/10 bg-black/30 p-2.5 text-sm text-white" /></label>
              <label className="text-xs text-white/50 sm:col-span-2">Deskripsi visual<textarea rows={2} value={active.description} onChange={(e) => updateScene('description', e.target.value)} className="mt-1 w-full rounded-lg border border-white/10 bg-black/30 p-2.5 text-sm text-white" /></label>
              <label className="text-xs text-white/50 sm:col-span-2">Aksi karakter<input value={active.action} onChange={(e) => updateScene('action', e.target.value)} className="mt-1 w-full rounded-lg border border-white/10 bg-black/30 p-2.5 text-sm text-white" /></label>
              <label className="text-xs text-white/50">Ekspresi<input value={active.expression} onChange={(e) => updateScene('expression', e.target.value)} className="mt-1 w-full rounded-lg border border-white/10 bg-black/30 p-2.5 text-sm text-white" /></label>
              <label className="text-xs text-white/50">Latar / aset<input value={active.background} onChange={(e) => updateScene('background', e.target.value)} className="mt-1 w-full rounded-lg border border-white/10 bg-black/30 p-2.5 text-sm text-white" /></label>
              <label className="text-xs text-white/50">Pencahayaan<input value={active.lighting} onChange={(e) => updateScene('lighting', e.target.value)} className="mt-1 w-full rounded-lg border border-white/10 bg-black/30 p-2.5 text-sm text-white" /></label>
              <label className="text-xs text-white/50">Ukuran kamera<input value={active.camera} onChange={(e) => updateScene('camera', e.target.value)} className="mt-1 w-full rounded-lg border border-white/10 bg-black/30 p-2.5 text-sm text-white" /></label>
              <label className="text-xs text-white/50 sm:col-span-2">Gerakan kamera<input value={active.cameraMove} onChange={(e) => updateScene('cameraMove', e.target.value)} className="mt-1 w-full rounded-lg border border-white/10 bg-black/30 p-2.5 text-sm text-white" /></label>
            </div>
            <label className="mt-3 block text-xs text-white/50">Catatan animator / editor<textarea rows={2} value={active.notes} onChange={(e) => updateScene('notes', e.target.value)} className="mt-1 w-full rounded-lg border border-white/10 bg-black/30 p-2.5 text-sm text-white" /></label>
          </div>}
        </section>

        {active && <section className="mt-6 grid gap-5 lg:grid-cols-[300px_minmax(0,1fr)]">
          <div className="rounded-2xl border border-white/10 bg-[#10141c] p-4">
            <h2 className="font-black">Pratinjau pose sendi</h2>
            <div className="mx-auto mt-3 h-64 max-w-[230px] rounded-xl bg-[radial-gradient(ellipse_at_center,_#263244,_#090d14)] p-3"><CharacterPreview pose={active.pose} style={style} /></div>
            <p className="mt-3 text-[11px] leading-5 text-white/40">Sketsa stickman ini hanya untuk blocking pose. Bukan pengganti aset karakter resmi dan belum menghasilkan frame animasi final.</p>
          </div>
          <div className="rounded-2xl border border-white/10 bg-[#10141c] p-4 sm:p-5">
            <h2 className="font-black">Kontrol sendi & pose</h2>
            <p className="mt-1 text-xs text-white/40">Atur sudut dasar untuk arahan animator pada adegan aktif.</p>
            <div className="mt-5 grid gap-x-6 gap-y-5 sm:grid-cols-2">
              {JOINTS.map(([key, label, min, max]) => <label key={key} className="block text-xs text-white/60"><span className="flex justify-between gap-3"><span>{label}</span><strong className="text-cyan-200">{active.pose[key]}°</strong></span><input type="range" min={min} max={max} value={active.pose[key]} onChange={(e) => updatePose(key, e.target.value)} className="mt-3 w-full accent-cyan-300" /></label>)}
            </div>
          </div>
        </section>}

        <section className="mt-6 rounded-2xl border border-amber-300/20 bg-amber-300/[.04] p-4 sm:p-5">
          <h2 className="font-bold text-amber-100">Batas kemampuan tahap ini</h2>
          <p className="mt-2 text-xs leading-6 text-white/60">Workspace ini menyusun adegan, pose blocking, dan brief produksi secara lokal tanpa API berbayar. Ia belum melakukan rigging karakter resmi, interpolasi keyframe, compositing, atau render MP4 otomatis. Tahap render nyata memerlukan integrasi engine animasi dan aset rig yang tervalidasi. Tidak ada video yang diunggah atau dipublikasikan dari halaman ini.</p>
        </section>
      </div>
    </main>
  );
}
