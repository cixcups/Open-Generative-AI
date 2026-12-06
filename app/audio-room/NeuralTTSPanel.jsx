'use client';

import { useEffect, useRef, useState } from 'react';

const MODEL_URL = 'https://huggingface.co/okasi/piper-indonesian-news-tts-onnx-q8/resolve/main/id_ID-news_tts-medium-q8.onnx';
const CONFIG_URL = 'https://huggingface.co/okasi/piper-indonesian-news-tts-onnx-q8/resolve/main/id_ID-news_tts-medium-q8.onnx.json';
const ORT_VERSION = '1.31.1';

let ortPromise;
let phonemizerPromise;

function loadScript(src) {
  return new Promise((resolve, reject) => {
    const existing = document.querySelector('script[data-ort-runtime]');
    if (existing) {
      if (window.ort) return resolve(window.ort);
      existing.addEventListener('load', () => resolve(window.ort), { once: true });
      existing.addEventListener('error', reject, { once: true });
      return;
    }
    const script = document.createElement('script');
    script.src = src;
    script.async = true;
    script.dataset.ortRuntime = 'true';
    script.onload = () => window.ort ? resolve(window.ort) : reject(new Error('Runtime ONNX tidak ditemukan.'));
    script.onerror = () => reject(new Error('Gagal memuat runtime ONNX dari CDN.'));
    document.head.appendChild(script);
  });
}

async function loadRuntime() {
  if (!ortPromise) {
    ortPromise = (async () => {
      const ort = await loadScript(`https://cdn.jsdelivr.net/npm/onnxruntime-web@${ORT_VERSION}/dist/ort.min.js`);
      ort.env.wasm.wasmPaths = `https://cdn.jsdelivr.net/npm/onnxruntime-web@${ORT_VERSION}/dist/`;
      ort.env.wasm.numThreads = 1;
      return ort;
    })();
  }
  return ortPromise;
}

async function loadPhonemizer() {
  if (!phonemizerPromise) {
    phonemizerPromise = import(/* webpackIgnore: true */ 'https://esm.sh/@spelling-creator/spellophone@0.2.1/browser')
      .then((mod) => mod.createEspeak({ cdn: 'jsdelivr', languages: ['id'] }));
  }
  return phonemizerPromise;
}

function encodeWav(samples, sampleRate) {
  const bytes = new ArrayBuffer(44 + samples.length * 2);
  const view = new DataView(bytes);
  const write = (offset, value) => {
    for (let i = 0; i < value.length; i += 1) view.setUint8(offset + i, value.charCodeAt(i));
  };
  write(0, 'RIFF');
  view.setUint32(4, 36 + samples.length * 2, true);
  write(8, 'WAVE');
  write(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  write(36, 'data');
  view.setUint32(40, samples.length * 2, true);
  let offset = 44;
  for (let i = 0; i < samples.length; i += 1) {
    const value = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(offset, value < 0 ? value * 0x8000 : value * 0x7fff, true);
    offset += 2;
  }
  return new Blob([bytes], { type: 'audio/wav' });
}

export default function NeuralTTSPanel({ script }) {
  const [speed, setSpeed] = useState(0.92);
  const [status, setStatus] = useState('Siap memuat mesin neural saat tombol ditekan.');
  const [busy, setBusy] = useState(false);
  const [audioUrl, setAudioUrl] = useState('');
  const [duration, setDuration] = useState(0);
  const sessionRef = useRef(null);
  const audioUrlRef = useRef('');

  useEffect(() => () => {
    if (audioUrlRef.current) URL.revokeObjectURL(audioUrlRef.current);
    sessionRef.current = null;
  }, []);

  const generate = async () => {
    if (!script?.trim()) {
      setStatus('Tempel naskah terlebih dahulu di kolom Audio Room.');
      return;
    }
    if (script.length > 1800) {
      setStatus('Untuk uji awal, batasi naskah hingga 1.800 karakter agar ponsel tidak kehabisan memori.');
      return;
    }

    setBusy(true);
    setStatus('Menyiapkan fonem dan model suara. Pengunduhan pertama dapat memerlukan waktu…');
    try {
      const [ort, phonemizer, configResponse] = await Promise.all([
        loadRuntime(),
        loadPhonemizer(),
        fetch(CONFIG_URL),
      ]);
      if (!configResponse.ok) throw new Error('Konfigurasi model tidak dapat diunduh.');
      const config = await configResponse.json();
      if (!sessionRef.current) {
        setStatus('Mengunduh model suara neural (sekitar 15,75 MiB)…');
        sessionRef.current = await ort.InferenceSession.create(MODEL_URL, {
          executionProviders: ['wasm'],
          graphOptimizationLevel: 'all',
        });
      }

      await phonemizer.loadVoice('id');
      const rawPhonemes = phonemizer.phonemes(script.trim(), { ipa: true }).replace(/\r?\n/g, ' ');
      const normalized = rawPhonemes.normalize('NFD');
      const map = config.phoneme_id_map || {};
      const ids = [map['^']?.[0] ?? 1];
      for (const symbol of normalized) {
        const token = map[symbol]?.[0];
        if (Number.isInteger(token)) ids.push(token, map['_']?.[0] ?? 0);
      }
      ids.push(map[' throw new Error('Teks belum berhasil diubah menjadi fonem Bahasa Indonesia.');

      const int64 = (values) => BigInt64Array.from(values, (value) => BigInt(value));
      const feeds = {
        input: new ort.Tensor('int64', int64(ids), [1, ids.length]),
        input_lengths: new ort.Tensor('int64', int64([ids.length]), [1]),
        scales: new ort.Tensor('float32', Float32Array.from([0.667, 1 / speed, 0.8]), [3]),
      };
      const inputNames = sessionRef.current.inputNames || [];
      if (inputNames.includes('sid')) feeds.sid = new ort.Tensor('int64', int64([0]), [1]);

      setStatus('Menghasilkan suara… proses berjalan di perangkat ini.');
      const result = await sessionRef.current.run(feeds);
      const output = result.output?.data;
      if (!output?.length) throw new Error('Model tidak menghasilkan audio.');
      const samples = Float32Array.from(output);
      let peak = 0;
      for (let i = 0; i < samples.length; i += 1) peak = Math.max(peak, Math.abs(samples[i]));
      if (peak > 1) {
        for (let i = 0; i < samples.length; i += 1) samples[i] /= peak;
      } else if (peak > 0.01) {
        for (let i = 0; i < samples.length; i += 1) samples[i] *= 0.95;
      }

      const sampleRate = config.audio?.sample_rate || 22050;
      const blob = encodeWav(samples, sampleRate);
      const nextUrl = URL.createObjectURL(blob);
      if (audioUrlRef.current) URL.revokeObjectURL(audioUrlRef.current);
      audioUrlRef.current = nextUrl;
      setAudioUrl(nextUrl);
      setDuration(samples.length / sampleRate);
      setStatus('Audio WAV berhasil dibuat di browser. Silakan dengarkan atau simpan.');
    } catch (error) {
      setStatus(`Belum berhasil: ${error?.message || 'Terjadi kesalahan saat membuat audio.'}`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="mt-7 rounded-2xl border border-violet-300/20 bg-violet-300/[.045] p-4 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-[.2em] text-violet-200">Neural TTS · Lokal di browser</p>
          <h2 className="mt-2 text-xl font-black">Generator suara Bahasa Indonesia</h2>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-white/60">
            Uji model Piper Q8. Model diproses di perangkat, tanpa API berbayar. Pengunduhan model dan data fonem diperlukan saat pertama kali digunakan.
          </p>
        </div>
        <span className="rounded-full border border-violet-200/20 bg-violet-200/10 px-3 py-1.5 text-xs font-bold text-violet-100">WAV · 22,05 kHz</span>
      </div>

      <div className="mt-5 rounded-xl border border-white/10 bg-black/20 p-4">
        <div className="flex items-center justify-between gap-3 text-sm">
          <label htmlFor="neural-speed" className="font-semibold">Kecepatan narator</label>
          <span className="text-violet-200">{speed.toFixed(2)}×</span>
        </div>
        <input id="neural-speed" type="range" min="0.75" max="1.15" step="0.05" value={speed} onChange={(event) => setSpeed(Number(event.target.value))} className="mt-3 w-full accent-violet-300" />
        <button type="button" onClick={generate} disabled={busy || !script?.trim()} className="mt-4 w-full rounded-xl bg-violet-300 px-5 py-3 text-sm font-black text-slate-950 disabled:cursor-not-allowed disabled:opacity-40">
          {busy ? 'Memproses…' : 'Buat audio WAV'}
        </button>
        <p role="status" aria-live="polite" className="mt-3 text-xs leading-5 text-violet-100/90">{status}</p>
      </div>

      {audioUrl && (
        <div className="mt-4 rounded-xl border border-emerald-300/20 bg-emerald-300/[.06] p-4">
          <p className="text-sm font-bold text-emerald-100">Hasil audio · {duration.toFixed(1)} detik</p>
          <audio controls preload="metadata" src={audioUrl} className="mt-3 w-full" />
          <a href={audioUrl} download="bang-stick-narasi.wav" className="mt-3 inline-flex rounded-lg bg-emerald-200 px-4 py-2.5 text-sm font-black text-slate-950">Simpan WAV</a>
        </div>
      )}

      <p className="mt-4 text-[11px] leading-5 text-white/40">
        Model Piper Q8: MIT. Fonemisasi eSpeak NG / Spellophone: GPL-3.0-or-later. Runtime ONNX dimuat dari jsDelivr; model diunduh dari Hugging Face. Audio yang dihasilkan tidak dikirim ke server Bang Stick Studio. Uji awal dibatasi 1.800 karakter untuk menjaga memori ponsel.
      </p>
    </section>
  );
}
]?.[0] ?? 2);
      if (ids.length < 5) throw new Error('Teks belum berhasil diubah menjadi fonem Bahasa Indonesia.');

      const int64 = (values) => BigInt64Array.from(values, (value) => BigInt(value));
      const feeds = {
        input: new ort.Tensor('int64', int64(ids), [1, ids.length]),
        input_lengths: new ort.Tensor('int64', int64([ids.length]), [1]),
        scales: new ort.Tensor('float32', Float32Array.from([0.667, 1 / speed, 0.8]), [3]),
      };
      const inputNames = sessionRef.current.inputNames || [];
      if (inputNames.includes('sid')) feeds.sid = new ort.Tensor('int64', int64([0]), [1]);

      setStatus('Menghasilkan suara… proses berjalan di perangkat ini.');
      const result = await sessionRef.current.run(feeds);
      const output = result.output?.data;
      if (!output?.length) throw new Error('Model tidak menghasilkan audio.');
      const samples = Float32Array.from(output);
      let peak = 0;
      for (let i = 0; i < samples.length; i += 1) peak = Math.max(peak, Math.abs(samples[i]));
      if (peak > 1) {
        for (let i = 0; i < samples.length; i += 1) samples[i] /= peak;
      } else if (peak > 0.01) {
        for (let i = 0; i < samples.length; i += 1) samples[i] *= 0.95;
      }

      const sampleRate = config.audio?.sample_rate || 22050;
      const blob = encodeWav(samples, sampleRate);
      const nextUrl = URL.createObjectURL(blob);
      if (audioUrlRef.current) URL.revokeObjectURL(audioUrlRef.current);
      audioUrlRef.current = nextUrl;
      setAudioUrl(nextUrl);
      setDuration(samples.length / sampleRate);
      setStatus('Audio WAV berhasil dibuat di browser. Silakan dengarkan atau simpan.');
    } catch (error) {
      setStatus(`Belum berhasil: ${error?.message || 'Terjadi kesalahan saat membuat audio.'}`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="mt-7 rounded-2xl border border-violet-300/20 bg-violet-300/[.045] p-4 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-[.2em] text-violet-200">Neural TTS · Lokal di browser</p>
          <h2 className="mt-2 text-xl font-black">Generator suara Bahasa Indonesia</h2>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-white/60">
            Uji model Piper Q8. Model diproses di perangkat, tanpa API berbayar. Pengunduhan model dan data fonem diperlukan saat pertama kali digunakan.
          </p>
        </div>
        <span className="rounded-full border border-violet-200/20 bg-violet-200/10 px-3 py-1.5 text-xs font-bold text-violet-100">WAV · 22,05 kHz</span>
      </div>

      <div className="mt-5 rounded-xl border border-white/10 bg-black/20 p-4">
        <div className="flex items-center justify-between gap-3 text-sm">
          <label htmlFor="neural-speed" className="font-semibold">Kecepatan narator</label>
          <span className="text-violet-200">{speed.toFixed(2)}×</span>
        </div>
        <input id="neural-speed" type="range" min="0.75" max="1.15" step="0.05" value={speed} onChange={(event) => setSpeed(Number(event.target.value))} className="mt-3 w-full accent-violet-300" />
        <button type="button" onClick={generate} disabled={busy || !script?.trim()} className="mt-4 w-full rounded-xl bg-violet-300 px-5 py-3 text-sm font-black text-slate-950 disabled:cursor-not-allowed disabled:opacity-40">
          {busy ? 'Memproses…' : 'Buat audio WAV'}
        </button>
        <p role="status" aria-live="polite" className="mt-3 text-xs leading-5 text-violet-100/90">{status}</p>
      </div>

      {audioUrl && (
        <div className="mt-4 rounded-xl border border-emerald-300/20 bg-emerald-300/[.06] p-4">
          <p className="text-sm font-bold text-emerald-100">Hasil audio · {duration.toFixed(1)} detik</p>
          <audio controls preload="metadata" src={audioUrl} className="mt-3 w-full" />
          <a href={audioUrl} download="bang-stick-narasi.wav" className="mt-3 inline-flex rounded-lg bg-emerald-200 px-4 py-2.5 text-sm font-black text-slate-950">Simpan WAV</a>
        </div>
      )}

      <p className="mt-4 text-[11px] leading-5 text-white/40">
        Model Piper Q8: MIT. Fonemisasi eSpeak NG / Spellophone: GPL-3.0-or-later. Runtime ONNX dimuat dari jsDelivr; model diunduh dari Hugging Face. Audio yang dihasilkan tidak dikirim ke server Bang Stick Studio. Uji awal dibatasi 1.800 karakter untuk menjaga memori ponsel.
      </p>
    </section>
  );
}
]?.[0] ?? 2);
      if (ids.length < 5) throw new Error('Teks belum berhasil diubah menjadi fonem Bahasa Indonesia.');

      const int64 = (values) => BigInt64Array.from(values, (value) => BigInt(value));
      const feeds = {
        input: new ort.Tensor('int64', int64(ids), [1, ids.length]),
        input_lengths: new ort.Tensor('int64', int64([ids.length]), [1]),
        scales: new ort.Tensor('float32', Float32Array.from([0.667, 1 / speed, 0.8]), [3]),
      };
      const inputNames = sessionRef.current.inputNames || [];
      if (inputNames.includes('sid')) feeds.sid = new ort.Tensor('int64', int64([0]), [1]);

      setStatus('Menghasilkan suara… proses berjalan di perangkat ini.');
      const result = await sessionRef.current.run(feeds);
      const output = result.output?.data;
      if (!output?.length) throw new Error('Model tidak menghasilkan audio.');
      const samples = Float32Array.from(output);
      let peak = 0;
      for (let i = 0; i < samples.length; i += 1) peak = Math.max(peak, Math.abs(samples[i]));
      if (peak > 1) {
        for (let i = 0; i < samples.length; i += 1) samples[i] /= peak;
      } else if (peak > 0.01) {
        for (let i = 0; i < samples.length; i += 1) samples[i] *= 0.95;
      }

      const sampleRate = config.audio?.sample_rate || 22050;
      const blob = encodeWav(samples, sampleRate);
      const nextUrl = URL.createObjectURL(blob);
      if (audioUrlRef.current) URL.revokeObjectURL(audioUrlRef.current);
      audioUrlRef.current = nextUrl;
      setAudioUrl(nextUrl);
      setDuration(samples.length / sampleRate);
      setStatus('Audio WAV berhasil dibuat di browser. Silakan dengarkan atau simpan.');
    } catch (error) {
      setStatus(`Belum berhasil: ${error?.message || 'Terjadi kesalahan saat membuat audio.'}`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="mt-7 rounded-2xl border border-violet-300/20 bg-violet-300/[.045] p-4 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-[.2em] text-violet-200">Neural TTS · Lokal di browser</p>
          <h2 className="mt-2 text-xl font-black">Generator suara Bahasa Indonesia</h2>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-white/60">
            Uji model Piper Q8. Model diproses di perangkat, tanpa API berbayar. Pengunduhan model dan data fonem diperlukan saat pertama kali digunakan.
          </p>
        </div>
        <span className="rounded-full border border-violet-200/20 bg-violet-200/10 px-3 py-1.5 text-xs font-bold text-violet-100">WAV · 22,05 kHz</span>
      </div>

      <div className="mt-5 rounded-xl border border-white/10 bg-black/20 p-4">
        <div className="flex items-center justify-between gap-3 text-sm">
          <label htmlFor="neural-speed" className="font-semibold">Kecepatan narator</label>
          <span className="text-violet-200">{speed.toFixed(2)}×</span>
        </div>
        <input id="neural-speed" type="range" min="0.75" max="1.15" step="0.05" value={speed} onChange={(event) => setSpeed(Number(event.target.value))} className="mt-3 w-full accent-violet-300" />
        <button type="button" onClick={generate} disabled={busy || !script?.trim()} className="mt-4 w-full rounded-xl bg-violet-300 px-5 py-3 text-sm font-black text-slate-950 disabled:cursor-not-allowed disabled:opacity-40">
          {busy ? 'Memproses…' : 'Buat audio WAV'}
        </button>
        <p role="status" aria-live="polite" className="mt-3 text-xs leading-5 text-violet-100/90">{status}</p>
      </div>

      {audioUrl && (
        <div className="mt-4 rounded-xl border border-emerald-300/20 bg-emerald-300/[.06] p-4">
          <p className="text-sm font-bold text-emerald-100">Hasil audio · {duration.toFixed(1)} detik</p>
          <audio controls preload="metadata" src={audioUrl} className="mt-3 w-full" />
          <a href={audioUrl} download="bang-stick-narasi.wav" className="mt-3 inline-flex rounded-lg bg-emerald-200 px-4 py-2.5 text-sm font-black text-slate-950">Simpan WAV</a>
        </div>
      )}

      <p className="mt-4 text-[11px] leading-5 text-white/40">
        Model Piper Q8: MIT. Fonemisasi eSpeak NG / Spellophone: GPL-3.0-or-later. Runtime ONNX dimuat dari jsDelivr; model diunduh dari Hugging Face. Audio yang dihasilkan tidak dikirim ke server Bang Stick Studio. Uji awal dibatasi 1.800 karakter untuk menjaga memori ponsel.
      </p>
    </section>
  );
}
]?.[0] ?? 2);
      if (ids.length < 5) throw new Error('Teks belum berhasil diubah menjadi fonem Bahasa Indonesia.');

      const int64 = (values) => BigInt64Array.from(values, (value) => BigInt(value));
      const feeds = {
        input: new ort.Tensor('int64', int64(ids), [1, ids.length]),
        input_lengths: new ort.Tensor('int64', int64([ids.length]), [1]),
        scales: new ort.Tensor('float32', Float32Array.from([0.667, 1 / speed, 0.8]), [3]),
      };
      const inputNames = sessionRef.current.inputNames || [];
      if (inputNames.includes('sid')) feeds.sid = new ort.Tensor('int64', int64([0]), [1]);

      setStatus('Menghasilkan suara… proses berjalan di perangkat ini.');
      const result = await sessionRef.current.run(feeds);
      const output = result.output?.data;
      if (!output?.length) throw new Error('Model tidak menghasilkan audio.');
      const samples = Float32Array.from(output);
      let peak = 0;
      for (let i = 0; i < samples.length; i += 1) peak = Math.max(peak, Math.abs(samples[i]));
      if (peak > 1) {
        for (let i = 0; i < samples.length; i += 1) samples[i] /= peak;
      } else if (peak > 0.01) {
        for (let i = 0; i < samples.length; i += 1) samples[i] *= 0.95;
      }

      const sampleRate = config.audio?.sample_rate || 22050;
      const blob = encodeWav(samples, sampleRate);
      const nextUrl = URL.createObjectURL(blob);
      if (audioUrlRef.current) URL.revokeObjectURL(audioUrlRef.current);
      audioUrlRef.current = nextUrl;
      setAudioUrl(nextUrl);
      setDuration(samples.length / sampleRate);
      setStatus('Audio WAV berhasil dibuat di browser. Silakan dengarkan atau simpan.');
    } catch (error) {
      setStatus(`Belum berhasil: ${error?.message || 'Terjadi kesalahan saat membuat audio.'}`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="mt-7 rounded-2xl border border-violet-300/20 bg-violet-300/[.045] p-4 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-[.2em] text-violet-200">Neural TTS · Lokal di browser</p>
          <h2 className="mt-2 text-xl font-black">Generator suara Bahasa Indonesia</h2>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-white/60">
            Uji model Piper Q8. Model diproses di perangkat, tanpa API berbayar. Pengunduhan model dan data fonem diperlukan saat pertama kali digunakan.
          </p>
        </div>
        <span className="rounded-full border border-violet-200/20 bg-violet-200/10 px-3 py-1.5 text-xs font-bold text-violet-100">WAV · 22,05 kHz</span>
      </div>

      <div className="mt-5 rounded-xl border border-white/10 bg-black/20 p-4">
        <div className="flex items-center justify-between gap-3 text-sm">
          <label htmlFor="neural-speed" className="font-semibold">Kecepatan narator</label>
          <span className="text-violet-200">{speed.toFixed(2)}×</span>
        </div>
        <input id="neural-speed" type="range" min="0.75" max="1.15" step="0.05" value={speed} onChange={(event) => setSpeed(Number(event.target.value))} className="mt-3 w-full accent-violet-300" />
        <button type="button" onClick={generate} disabled={busy || !script?.trim()} className="mt-4 w-full rounded-xl bg-violet-300 px-5 py-3 text-sm font-black text-slate-950 disabled:cursor-not-allowed disabled:opacity-40">
          {busy ? 'Memproses…' : 'Buat audio WAV'}
        </button>
        <p role="status" aria-live="polite" className="mt-3 text-xs leading-5 text-violet-100/90">{status}</p>
      </div>

      {audioUrl && (
        <div className="mt-4 rounded-xl border border-emerald-300/20 bg-emerald-300/[.06] p-4">
          <p className="text-sm font-bold text-emerald-100">Hasil audio · {duration.toFixed(1)} detik</p>
          <audio controls preload="metadata" src={audioUrl} className="mt-3 w-full" />
          <a href={audioUrl} download="bang-stick-narasi.wav" className="mt-3 inline-flex rounded-lg bg-emerald-200 px-4 py-2.5 text-sm font-black text-slate-950">Simpan WAV</a>
        </div>
      )}

      <p className="mt-4 text-[11px] leading-5 text-white/40">
        Model Piper Q8: MIT. Fonemisasi eSpeak NG / Spellophone: GPL-3.0-or-later. Runtime ONNX dimuat dari jsDelivr; model diunduh dari Hugging Face. Audio yang dihasilkan tidak dikirim ke server Bang Stick Studio. Uji awal dibatasi 1.800 karakter untuk menjaga memori ponsel.
      </p>
    </section>
  );
}
