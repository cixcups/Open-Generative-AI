'use client';

import { useEffect, useMemo, useRef, useState } from 'react';

const DURATION = 8;
const JOINTS = [
  ['head', 'Kepala', -30, 30],
  ['torso', 'Badan', -20, 20],
  ['leftArm', 'Lengan kiri', -150, 150],
  ['rightArm', 'Lengan kanan', -150, 150],
  ['leftLeg', 'Kaki kiri', -65, 65],
  ['rightLeg', 'Kaki kanan', -65, 65],
];
const START = { head: 0, torso: 0, leftArm: -25, rightArm: 25, leftLeg: -8, rightLeg: 8 };
const END = { head: 12, torso: -5, leftArm: -95, rightArm: 65, leftLeg: 18, rightLeg: -18 };
const initialFrames = [
  { id: 'kf-0', time: 0, pose: START, label: 'Pose awal' },
  { id: 'kf-1', time: 2, pose: END, label: 'Menoleh & mengangkat tangan' },
  { id: 'kf-2', time: 4, pose: START, label: 'Kembali seimbang' },
];

function interpolate(frames, time) {
  if (!frames.length) return START;
  const sorted = [...frames].sort((a, b) => a.time - b.time);
  if (time <= sorted[0].time) return sorted[0].pose;
  if (time >= sorted[sorted.length - 1].time) return sorted[sorted.length - 1].pose;
  let left = sorted[0], right = sorted[sorted.length - 1];
  for (let i = 0; i < sorted.length - 1; i += 1) {
    if (time >= sorted[i].time && time <= sorted[i + 1].time) {
      left = sorted[i]; right = sorted[i + 1]; break;
    }
  }
  const span = Math.max(0.0001, right.time - left.time);
  const raw = (time - left.time) / span;
  const eased = raw * raw * (3 - 2 * raw);
  return Object.fromEntries(JOINTS.map(([key]) => [
    key, left.pose[key] + (right.pose[key] - left.pose[key]) * eased,
  ]));
}

function RigPreview({ pose }) {
  const point = (x, y, angle, length) => {
    const r = angle * Math.PI / 180;
    return { x: x + Math.sin(r) * length, y: y + Math.cos(r) * length };
  };
  const lh = point(78, 105, pose.leftArm, 48);
  const rh = point(122, 105, pose.rightArm, 48);
  const lf = point(88, 166, pose.leftLeg, 55);
  const rf = point(112, 166, pose.rightLeg, 55);
  const stroke = { stroke: '#f8fafc', strokeWidth: 8, strokeLinecap: 'round', fill: 'none' };
  return <svg viewBox="0 0 200 230" className="h-full w-full" role="img" aria-label="Proxy rig Bang Stick untuk uji keyframe">
    <ellipse cx="100" cy="218" rx="52" ry="7" fill="#000" opacity=".4" />
    <g transform={'rotate(' + pose.torso + ' 100 82)'}>
      <path d="M100 91 L100 164" {...stroke} />
      <path d={'M78 105 L' + lh.x + ' ' + lh.y} {...stroke} />
      <path d={'M122 105 L' + rh.x + ' ' + rh.y} {...stroke} />
      <path d={'M88 166 L' + lf.x + ' ' + lf.y} {...stroke} />
      <path d={'M112 166 L' + rf.x + ' ' + rf.y} {...stroke} />
      <circle cx={lh.x} cy={lh.y} r="6" fill="#fff" /><circle cx={rh.x} cy={rh.y} r="6" fill="#fff" />
    </g>
    <g transform={'rotate(' + pose.head + ' 100 48)'}>
      <circle cx="100" cy="48" r="29" fill="#f8fafc" />
      <path d="M83 23 Q77 7 89 13 Q94 4 101 18 Q110 5 115 19 Q124 15 119 29" fill="#090b10" />
      <circle cx="91" cy="48" r="2.5" fill="#111827" /><circle cx="109" cy="48" r="2.5" fill="#111827" />
      <path d="M94 60 Q100 65 106 60" stroke="#111827" strokeWidth="2.5" fill="none" strokeLinecap="round" />
    </g>
    <text x="100" y="229" fill="#94a3b8" fontSize="7" textAnchor="middle">PROXY RIG · NOT OFFICIAL ASSET</text>
  </svg>;
}

export default function KeyframeLabPage() {
  const [frames, setFrames] = useState(initialFrames);
  const [playhead, setPlayhead] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [selectedId, setSelectedId] = useState('kf-0');
  const [pose, setPose] = useState(START);
  const [message, setMessage] = useState('');
  const raf = useRef(null);
  const last = useRef(null);
  const selected = frames.find((frame) => frame.id === selectedId);
  const previewPose = useMemo(() => interpolate(frames, playhead), [frames, playhead]);

  useEffect(() => {
    if (!playing) return undefined;
    last.current = null;
    const tick = (now) => {
      if (last.current == null) last.current = now;
      const delta = (now - last.current) / 1000;
      last.current = now;
      setPlayhead((current) => {
        const next = current + delta;
        if (next >= DURATION) { setPlaying(false); return DURATION; }
        return next;
      });
      raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
    return () => { if (raf.current) cancelAnimationFrame(raf.current); };
  }, [playing]);

  useEffect(() => {
    if (selected) setPose({ ...selected.pose });
  }, [selectedId]); // load pose when choosing a keyframe

  function updateJoint(key, value) {
    setPose((current) => ({ ...current, [key]: Number(value) }));
    setMessage('');
  }
  function addKeyframe() {
    const existing = frames.find((frame) => Math.abs(frame.time - playhead) < 0.04);
    if (existing) {
      setFrames((current) => current.map((frame) => frame.id === existing.id ? { ...frame, pose: { ...pose }, label: 'Keyframe diperbarui' } : frame));
      setSelectedId(existing.id);
    } else {
      const frame = { id: 'kf-' + Date.now(), time: Number(playhead.toFixed(2)), pose: { ...pose }, label: 'Keyframe ' + (frames.length + 1) };
      setFrames((current) => [...current, frame].sort((a, b) => a.time - b.time));
      setSelectedId(frame.id);
    }
    setMessage('Keyframe tersimpan pada ' + playhead.toFixed(2) + ' detik.');
  }
  function loadFrame(frame) {
    setSelectedId(frame.id);
    setPlayhead(frame.time);
    setPose({ ...frame.pose });
  }
  function removeFrame() {
    if (!selected || frames.length <= 1) return;
    const next = frames.filter((frame) => frame.id !== selectedId);
    setFrames(next);
    setSelectedId(next[0].id);
    setPlayhead(next[0].time);
  }
  function exportFrames() {
    const data = { project: 'Bang Stick Keyframe Test', duration: DURATION, interpolation: 'smoothstep', frames: [...frames].sort((a, b) => a.time - b.time) };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url; link.download = 'bang-stick-keyframes.json'; link.click();
    URL.revokeObjectURL(url);
  }

  return <main className="min-h-screen bg-[#07090d] text-white">
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-9">
      <nav className="flex flex-wrap gap-4 text-xs font-semibold text-cyan-300"><a href="/animation-studio">← Animation Studio</a><a href="/character-library">Character Library</a><a href="/quality-control">Quality Control</a></nav>
      <header className="mt-7"><p className="text-xs font-bold uppercase tracking-[.22em] text-cyan-300">Bang Stick AI Studio · Motion lab</p><h1 className="mt-2 text-3xl font-black sm:text-4xl">Keyframe & Motion Lab</h1><p className="mt-3 max-w-3xl text-sm leading-6 text-white/60">Buat pose pada titik waktu, lalu sistem mengisi gerakan di antaranya dengan interpolasi halus. Seluruh proses berjalan lokal di browser.</p></header>
      <div className="mt-6 grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(280px,.8fr)]">
        <section className="rounded-2xl border border-white/10 bg-[#10141c] p-4 sm:p-5">
          <div className="flex items-center justify-between"><h2 className="font-black">Preview gerakan</h2><span className="text-xs tabular-nums text-cyan-200">{playhead.toFixed(2)}s / {DURATION}s</span></div>
          <div className="mx-auto mt-3 h-72 max-w-[270px] rounded-xl bg-[radial-gradient(ellipse_at_center,_#263244,_#090d14)] p-3"><RigPreview pose={previewPose} /></div>
          <div className="mt-4 flex flex-wrap gap-2">
            <button onClick={() => { setPlayhead(0); setPlaying(true); }} className="rounded-xl bg-cyan-300 px-4 py-3 text-xs font-black text-black">▶ Putar</button>
            <button onClick={() => setPlaying(false)} className="rounded-xl border border-white/15 px-4 py-3 text-xs font-bold">Ⅱ Jeda</button>
            <button onClick={() => { setPlaying(false); setPlayhead(0); }} className="rounded-xl border border-white/15 px-4 py-3 text-xs font-bold">↺ Awal</button>
          </div>
          <label className="mt-5 block text-xs font-semibold text-white/55">Geser playhead <input type="range" min="0" max={DURATION} step=".01" value={playhead} onChange={(e) => { setPlaying(false); setPlayhead(Number(e.target.value)); }} className="mt-3 w-full accent-cyan-300" /></label>
          <div className="mt-3 grid grid-cols-5 gap-1">{Array.from({ length: 9 }, (_, i) => <button key={i} onClick={() => { setPlaying(false); setPlayhead(i); }} className={'rounded-lg py-2 text-[10px] ' + (Math.abs(playhead - i) < .1 ? 'bg-cyan-300 text-black' : 'bg-white/5 text-white/50')}>{i}s</button>)}</div>
        </section>
        <section className="rounded-2xl border border-white/10 bg-[#10141c] p-4 sm:p-5">
          <h2 className="font-black">Editor pose keyframe</h2><p className="mt-1 text-xs leading-5 text-white/40">Pilih keyframe di timeline atau geser waktu, lalu atur sudut sendi.</p>
          <div className="mt-4 space-y-4">{JOINTS.map(([key, label, min, max]) => <label key={key} className="block text-xs text-white/60"><span className="flex justify-between"><span>{label}</span><b className="text-cyan-200">{Math.round(pose[key])}°</b></span><input type="range" min={min} max={max} value={pose[key]} onChange={(e) => updateJoint(key, e.target.value)} className="mt-2 w-full accent-cyan-300" /></label>)}</div>
          <div className="mt-5 flex flex-wrap gap-2"><button onClick={addKeyframe} className="rounded-xl bg-cyan-300 px-4 py-3 text-xs font-black text-black">＋ Simpan keyframe</button><button onClick={exportFrames} className="rounded-xl border border-white/15 px-4 py-3 text-xs font-bold">Ekspor JSON</button></div>
          {selected && <button onClick={removeFrame} disabled={frames.length <= 1} className="mt-3 text-xs text-red-200 disabled:opacity-30">Hapus keyframe terpilih</button>}
          {message && <p role="status" className="mt-3 text-xs text-emerald-300">{message}</p>}
        </section>
      </div>
      <section className="mt-5 rounded-2xl border border-white/10 bg-[#10141c] p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="font-black">Timeline keyframe</h2><span className="text-xs text-white/40">{frames.length} titik gerak</span></div>
        <div className="relative mt-5 h-16 rounded-xl border border-white/10 bg-black/20">
          <div className="absolute left-3 right-3 top-1/2 h-px bg-white/20" />
          {frames.map((frame) => <button key={frame.id} onClick={() => loadFrame(frame)} title={frame.label + ' · ' + frame.time + 's'} className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2" style={{ left: (frame.time / DURATION) * 100 + '%' }}><span className={'block h-4 w-4 rotate-45 border-2 ' + (frame.id === selectedId ? 'border-cyan-200 bg-cyan-300' : 'border-white/60 bg-slate-600')} /></button>)}
          <div className="absolute bottom-1 left-3 right-3 flex justify-between text-[9px] text-white/30"><span>0s</span><span>2s</span><span>4s</span><span>6s</span><span>8s</span></div>
        </div>
        <div className="mt-3 grid gap-2 sm:grid-cols-2">{[...frames].sort((a, b) => a.time - b.time).map((frame) => <button key={frame.id} onClick={() => loadFrame(frame)} className={'rounded-xl border p-3 text-left ' + (frame.id === selectedId ? 'border-cyan-300/50 bg-cyan-300/[.08]' : 'border-white/10 bg-white/[.025]')}><div className="flex justify-between gap-2 text-xs"><b>{frame.label}</b><span className="text-cyan-200">{frame.time.toFixed(2)}s</span></div><p className="mt-1 text-[10px] text-white/40">Pose sendi tersimpan · klik untuk edit</p></button>)}</div>
      </section>
      <section className="mt-5 rounded-2xl border border-amber-300/20 bg-amber-300/[.04] p-4"><h2 className="font-bold text-amber-100">Catatan teknis penting</h2><p className="mt-2 text-xs leading-6 text-white/60">Ini adalah uji interpolasi gerak menggunakan proxy rig stickman, bukan rig karakter resmi Bang Stick. Bentuk kepala, rambut, wajah, sarung tangan, sepatu, dan proporsi pada preview belum berasal dari file referensi resmi. Tahap berikutnya adalah membuat rig yang mengikuti aset resmi 2D terpisah dari aset 3D, lalu menghubungkan data keyframe ini ke renderer video. Tidak ada MP4 final yang dihasilkan pada tahap ini.</p></section>
    </div>
  </main>;
}
