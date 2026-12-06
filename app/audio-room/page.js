'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import NeuralTTSPanel from './NeuralTTSPanel';

const STORAGE_KEY = 'bang-stick-audio-room-v1';

export default function AudioRoomPage() {
  const [script, setScript] = useState('');
  const [voices, setVoices] = useState([]);
  const [voiceURI, setVoiceURI] = useState('');
  const [rate, setRate] = useState(0.92);
  const [pitch, setPitch] = useState(1.08);
  const [volume, setVolume] = useState(1);
  const [status, setStatus] = useState('Siap');
  const [supported, setSupported] = useState(true);

  const loadVoices = useCallback(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      setSupported(false);
      return;
    }
    const available = window.speechSynthesis.getVoices();
    setVoices(available);
    if (available.length && !voiceURI) {
      const preferred = available.find((voice) => voice.lang?.toLowerCase() === 'id-id')
        || available.find((voice) => voice.lang?.toLowerCase().startsWith('id'))
        || available.find((voice) => voice.default)
        || available[0];
      if (preferred) setVoiceURI(preferred.voiceURI);
    }
  }, [voiceURI]);

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
      if (typeof saved.script === 'string') setScript(saved.script);
      if (typeof saved.voiceURI === 'string') setVoiceURI(saved.voiceURI);
      if (typeof saved.rate === 'number') setRate(saved.rate);
      if (typeof saved.pitch === 'number') setPitch(saved.pitch);
    } catch {}
    loadVoices();
    if ('speechSynthesis' in window) {
      window.speechSynthesis.onvoiceschanged = loadVoices;
    } else {
      setSupported(false);
    }
    return () => {
      if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    };
  }, [loadVoices]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ script, voiceURI, rate, pitch }));
    } catch {}
  }, [script, voiceURI, rate, pitch]);

  const selectedVoice = useMemo(
    () => voices.find((voice) => voice.voiceURI === voiceURI) || null,
    [voices, voiceURI]
  );
  const indonesianVoices = useMemo(
    () => voices.filter((voice) => voice.lang?.toLowerCase().startsWith('id')),
    [voices]
  );

  const stop = () => {
    if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    setStatus('Dihentikan');
  };

  const speak = () => {
    if (!script.trim()) {
      setStatus('Masukkan naskah terlebih dahulu');
      return;
    }
    if (!('speechSynthesis' in window)) {
      setSupported(false);
      setStatus('Browser ini tidak mendukung Text-to-Speech');
      return;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(script.trim());
    utterance.lang = selectedVoice?.lang || 'id-ID';
    if (selectedVoice) utterance.voice = selectedVoice;
    utterance.rate = rate;
    utterance.pitch = pitch;
    utterance.volume = volume;
    utterance.onstart = () => setStatus('Sedang membacakan naskah…');
    utterance.onend = () => setStatus('Selesai diputar');
    utterance.onerror = (event) => setStatus('Gagal memutar: ' + event.error);
    window.speechSynthesis.speak(utterance);
  };

  const copyScript = async () => {
    try {
      await navigator.clipboard.writeText(script);
      setStatus('Naskah disalin');
    } catch {
      setStatus('Clipboard tidak tersedia di browser ini');
    }
  };

  const downloadText = () => {
    const blob = new Blob([script], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'naskah-bang-stick.txt';
    anchor.click();
    URL.revokeObjectURL(url);
  };

  return (
    <main className="min-h-screen bg-[#080b12] text-white px-4 py-6 sm:px-8 sm:py-10">
      <div className="mx-auto max-w-5xl">
        <a href="/" className="text-sm text-cyan-300 hover:text-cyan-200">← Kembali ke Bang Stick AI Studio</a>
        <div className="mt-6 flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-[.25em] text-cyan-300">Bang Stick AI Studio</p>
            <h1 className="mt-2 text-3xl font-black sm:text-4xl">Audio Room</h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-white/60">Ubah naskah menjadi suara narator langsung di browser. Tidak memerlukan akun API atau kredit cloud.</p>
          </div>
          <span className="rounded-full border border-emerald-300/20 bg-emerald-300/10 px-3 py-1.5 text-xs font-bold text-emerald-200">Mode browser gratis</span>
        </div>

        {!supported && (
          <div className="mt-6 rounded-xl border border-amber-300/30 bg-amber-300/10 p-4 text-sm text-amber-100">
            Browser ini tidak menyediakan fitur suara bawaan. Coba buka halaman ini melalui Chrome atau browser lain yang mendukung Speech Synthesis.
          </div>
        )}

        <section className="mt-8 grid gap-6 lg:grid-cols-[1.4fr_.8fr]">
          <div className="rounded-2xl border border-white/10 bg-white/[.035] p-4 sm:p-6">
            <div className="flex items-center justify-between gap-3">
              <label htmlFor="audio-script" className="text-sm font-bold">Naskah narasi</label>
              <span className="text-xs text-white/40">{script.length.toLocaleString('id-ID')} karakter</span>
            </div>
            <textarea
              id="audio-script"
              value={script}
              onChange={(event) => setScript(event.target.value)}
              placeholder="Tempel naskah Bang Stick di sini…"
              rows={16}
              className="mt-3 w-full resize-y rounded-xl border border-white/10 bg-black/30 p-4 text-sm leading-7 text-white outline-none placeholder:text-white/25 focus:border-cyan-300/50"
            />
            <div className="mt-4 flex flex-wrap gap-2">
              <button onClick={speak} disabled={!supported || !script.trim()} className="rounded-xl bg-cyan-300 px-5 py-3 text-sm font-black text-slate-950 disabled:cursor-not-allowed disabled:opacity-40">▶ Putar suara</button>
              <button onClick={stop} className="rounded-xl border border-white/15 bg-white/5 px-4 py-3 text-sm font-bold hover:bg-white/10">■ Hentikan</button>
              <button onClick={copyScript} className="rounded-xl border border-white/15 bg-white/5 px-4 py-3 text-sm font-bold hover:bg-white/10">Salin naskah</button>
              <button onClick={downloadText} disabled={!script.trim()} className="rounded-xl border border-white/15 bg-white/5 px-4 py-3 text-sm font-bold hover:bg-white/10 disabled:opacity-40">Simpan TXT</button>
            </div>
            <p role="status" aria-live="polite" className="mt-3 text-xs text-cyan-200">{status}</p>
          </div>

          <aside className="space-y-5">
            <div className="rounded-2xl border border-white/10 bg-white/[.035] p-5">
              <h2 className="font-bold">Pengaturan narator</h2>
              <label htmlFor="voice" className="mt-4 block text-xs font-semibold text-white/60">Pilih suara perangkat</label>
              <select id="voice" value={voiceURI} onChange={(event) => setVoiceURI(event.target.value)} className="mt-2 w-full rounded-lg border border-white/10 bg-[#111722] p-3 text-sm text-white">
                {voices.length === 0 && <option value="">Memuat suara perangkat…</option>}
                {voices.map((voice) => <option key={voice.voiceURI} value={voice.voiceURI}>{voice.name} — {voice.lang}{voice.default ? ' (default)' : ''}</option>)}
              </select>
              <p className="mt-2 text-xs leading-5 text-white/40">{indonesianVoices.length ? indonesianVoices.length + ' suara Bahasa Indonesia terdeteksi.' : 'Belum terdeteksi suara Bahasa Indonesia. Hasil bergantung pada suara TTS yang terpasang di perangkat.'}</p>

              <div className="mt-5">
                <div className="flex justify-between text-xs"><label htmlFor="rate">Kecepatan</label><span className="text-cyan-200">{rate.toFixed(2)}×</span></div>
                <input id="rate" type="range" min="0.65" max="1.25" step="0.05" value={rate} onChange={(event) => setRate(Number(event.target.value))} className="mt-3 w-full accent-cyan-300" />
              </div>
              <div className="mt-5">
                <div className="flex justify-between text-xs"><label htmlFor="pitch">Pitch / tinggi suara</label><span className="text-cyan-200">{pitch.toFixed(2)}</span></div>
                <input id="pitch" type="range" min="0.7" max="1.4" step="0.05" value={pitch} onChange={(event) => setPitch(Number(event.target.value))} className="mt-3 w-full accent-cyan-300" />
              </div>
              <div className="mt-5">
                <div className="flex justify-between text-xs"><label htmlFor="volume">Volume</label><span className="text-cyan-200">{Math.round(volume * 100)}%</span></div>
                <input id="volume" type="range" min="0" max="1" step="0.05" value={volume} onChange={(event) => setVolume(Number(event.target.value))} className="mt-3 w-full accent-cyan-300" />
              </div>
            </div>

            <div className="rounded-2xl border border-amber-300/20 bg-amber-300/[.06] p-5">
              <h2 className="text-sm font-bold text-amber-100">Catatan penting</h2>
              <p className="mt-2 text-xs leading-6 text-white/60">Versi ini memakai suara TTS bawaan browser/perangkat untuk pratinjau langsung. Kualitas dan pilihan suara bergantung pada Android/browser. Browser tidak menyediakan hasil suara sebagai file MP3/WAV dari fitur ini, jadi ekspor audio belum tersedia. Tidak ada API berbayar yang dipanggil.</p>
            </div>
          </aside>
        </section>

        <NeuralTTSPanel script={script} />

        <section className="mt-6 rounded-2xl border border-cyan-300/20 bg-cyan-300/[.045] p-4 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-xs font-bold uppercase tracking-[.2em] text-cyan-200">Neural TTS · Uji suara Indonesia</p>
              <h2 className="mt-2 text-xl font-black">Studio suara neural gratis</h2>
              <p className="mt-2 max-w-2xl text-sm leading-6 text-white/60">
                Panel ini memuat demo ArboTTS resmi dari pengembangnya. Pemrosesan berjalan di browser dan model diunduh saat pertama kali digunakan. Salin naskah dari kolom di atas, lalu tempel ke panel ini untuk mencoba suara neural Bahasa Indonesia.
              </p>
            </div>
            <a href="https://arbo-team.github.io/arbotts-demo/" target="_blank" rel="noreferrer" className="rounded-xl border border-cyan-200/30 bg-cyan-200/10 px-4 py-2.5 text-sm font-bold text-cyan-100 hover:bg-cyan-200/20">
              Buka demo resmi ↗
            </a>
          </div>
          <div className="mt-4 overflow-hidden rounded-xl border border-white/10 bg-white">
            <iframe
              title="Demo neural text-to-speech ArboTTS"
              src="https://arbo-team.github.io/arbotts-demo/"
              loading="lazy"
              referrerPolicy="strict-origin-when-cross-origin"
              allow="clipboard-read; clipboard-write"
              className="h-[760px] w-full bg-white"
            />
          </div>
          <p className="mt-3 text-xs leading-5 text-white/45">
            Catatan: ini masih panel demo eksternal yang disematkan, belum mesin TTS internal Bang Stick Studio. Jika panel tidak tampil karena kebijakan situs asal, gunakan tombol “Buka demo resmi”. Tidak ada API berbayar yang dipanggil oleh Bang Stick Studio.
          </p>
        </section>
      </div>
    </main>
  );
}
