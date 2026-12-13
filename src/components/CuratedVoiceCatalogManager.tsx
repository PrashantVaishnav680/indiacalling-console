'use client';

import { useEffect, useState, useRef } from 'react';
import { Volume2, Plus, Trash2, Save, Play, Square, CheckCircle2, Search, Loader2 } from 'lucide-react';
import { useToast } from '@/components/ToastProvider';

interface VoiceItem {
  id: string;
  voiceId: string;
  name: string;
  provider: 'elevenlabs' | 'sarvam' | string;
  model: string;
  gender: 'Female' | 'Male';
  accent: string;
  languages: string[];
  description: string;
  enabled: boolean;
}

export default function CuratedVoiceCatalogManager() {
  const toast = useToast();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [curatedVoices, setCuratedVoices] = useState<VoiceItem[]>([]);
  const [bolnaCatalog, setBolnaCatalog] = useState<VoiceItem[]>([]);
  const [bolnaConnected, setBolnaConnected] = useState(false);
  const [catalogSearch, setCatalogSearch] = useState('');
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const [playingId, setPlayingId] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const utterRef = useRef<SpeechSynthesisUtterance | null>(null);

  const [newVoice, setNewVoice] = useState({
    voiceId: '',
    name: '',
    provider: 'elevenlabs' as 'elevenlabs' | 'sarvam',
    gender: 'Female' as 'Female' | 'Male',
    accent: 'Indian English & Hindi',
    description: '',
  });

  useEffect(() => {
    fetch('/api/super-admin/voices')
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (json) {
          setCuratedVoices(Array.isArray(json.curatedVoices) ? json.curatedVoices : []);
          setBolnaCatalog(Array.isArray(json.bolnaCatalog) ? json.bolnaCatalog : []);
          setBolnaConnected(Boolean(json.bolnaConnected));
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const stopPreview = () => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    utterRef.current = null;
    setLoadingId(null);
    setPlayingId(null);
  };

  const handlePreviewVoice = async (voice: {
    voiceId: string;
    name: string;
    gender: string;
    provider?: string;
  }) => {
    if (playingId === voice.voiceId || loadingId === voice.voiceId) {
      stopPreview();
      return;
    }
    stopPreview();
    setLoadingId(voice.voiceId);
    try {
      const qs = new URLSearchParams({
        voiceId: voice.voiceId,
        provider: voice.provider || 'elevenlabs',
        name: voice.name,
        gender: voice.gender,
      });
      const res = await fetch(`/api/bolna/voices/sample?${qs.toString()}`);
      const contentType = res.headers.get('content-type') || '';
      if (res.ok && contentType.includes('audio/')) {
        const blob = await res.blob();
        const url = URL.createObjectURL(blob);
        const audio = new Audio(url);
        audioRef.current = audio;
        audio.onended = () => {
          URL.revokeObjectURL(url);
          setLoadingId(null);
          setPlayingId(null);
        };
        audio.onerror = () => {
          URL.revokeObjectURL(url);
          setLoadingId(null);
          setPlayingId(null);
        };
        setLoadingId(null);
        setPlayingId(voice.voiceId);
        await audio.play();
        return;
      }

      const data = await res.json().catch(() => ({}));
      if (data?.fallbackReason) {
        toast.warning(data.fallbackReason, 'Voice Preview Fallback');
      }
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        const first = voice.name.split('-')[0].trim() || 'Aditi';
        const text =
          data?.sampleText ||
          (voice.gender === 'Male'
            ? `Namaste! Main ${first} bol raha hoon, IndiaCalling AI se.`
            : `Namaste! Main ${first} bol rahi hoon, IndiaCalling AI se.`);
        const utter = new SpeechSynthesisUtterance(text);
        utterRef.current = utter;
        utter.lang = 'en-IN';
        utter.pitch = voice.gender === 'Male' ? 0.92 : 1.06;
        utter.onend = () => {
          utterRef.current = null;
          setLoadingId(null);
          setPlayingId(null);
        };
        utter.onerror = () => {
          utterRef.current = null;
          setLoadingId(null);
          setPlayingId(null);
        };
        setLoadingId(null);
        setPlayingId(voice.voiceId);
        window.speechSynthesis.speak(utter);
      } else {
        setLoadingId(null);
        setPlayingId(null);
      }
    } catch {
      setLoadingId(null);
      setPlayingId(null);
    }
  };

  const toggleEnabled = (voiceId: string) => {
    setCuratedVoices((prev) =>
      prev.map((v) => (v.voiceId === voiceId ? { ...v, enabled: !v.enabled } : v))
    );
  };

  const removeVoice = (voiceId: string) => {
    setCuratedVoices((prev) => prev.filter((v) => v.voiceId !== voiceId));
  };

  const addCustomVoice = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newVoice.voiceId.trim() || !newVoice.name.trim()) {
      toast.error('Voice ID and Display Name are required.');
      return;
    }
    const exists = curatedVoices.some(
      (v) => v.voiceId.toLowerCase() === newVoice.voiceId.trim().toLowerCase()
    );
    if (exists) {
      toast.error('This Voice ID is already in the curated catalog.');
      return;
    }
    const entry: VoiceItem = {
      id: `voice_${newVoice.provider}_${newVoice.voiceId.trim()}`,
      voiceId: newVoice.voiceId.trim(),
      name: newVoice.name.trim(),
      provider: newVoice.provider,
      model: newVoice.provider === 'sarvam' ? 'bulbul:v3' : 'eleven_turbo_v2_5',
      gender: newVoice.gender,
      accent: newVoice.accent.trim() || 'Indian English & Hindi',
      languages: ['English + Hindi', 'Hindi', 'English'],
      description:
        newVoice.description.trim() || 'Curated realistic voice added by Platform Admin.',
      enabled: true,
    };
    setCuratedVoices((prev) => [entry, ...prev]);
    setNewVoice({
      voiceId: '',
      name: '',
      provider: 'elevenlabs',
      gender: 'Female',
      accent: 'Indian English & Hindi',
      description: '',
    });
    toast.success(`Added ${entry.name}. Click Save Voice Allowlist to publish.`);
  };

  const addFromBolnaCatalog = (item: VoiceItem) => {
    if (curatedVoices.some((v) => v.voiceId === item.voiceId)) {
      toast.info(`${item.name} is already in your curated catalog.`);
      return;
    }
    setCuratedVoices((prev) => [{ ...item, enabled: true }, ...prev]);
    toast.success(`Added ${item.name} to curated catalog.`);
  };

  const handleSaveCatalog = async () => {
    setSaving(true);
    try {
      const res = await fetch('/api/super-admin/voices', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ curatedVoices }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json.error || 'Failed to save curated voice catalog.');
      } else {
        setCuratedVoices(json.curatedVoices || curatedVoices);
        toast.success('Organization voice allowlist saved and live.');
      }
    } catch {
      toast.error('Network error while saving voice allowlist.');
    } finally {
      setSaving(false);
    }
  };

  const filteredBolna = bolnaCatalog.filter((v) => {
    const q = catalogSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      v.name.toLowerCase().includes(q) ||
      v.voiceId.toLowerCase().includes(q) ||
      v.provider.toLowerCase().includes(q)
    );
  });

  return (
    <section className="rounded-2xl border border-[#E8EAF1] bg-white p-5 sm:p-6 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#E8EAF1] pb-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#EEF0FF] text-[#635BFF] flex items-center justify-center flex-shrink-0">
            <Volume2 className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-[#20243A]">
              Curated Voice Catalog (Organization Allowlist)
            </h2>
            <p className="text-xs text-[#747B91]">
              Control exactly which realistic Bolna / ElevenLabs / Sarvam voices organizations can see in Agent Studio.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={handleSaveCatalog}
          disabled={saving || loading}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#635BFF] hover:bg-[#5046E5] text-white text-xs font-semibold shadow-sm disabled:opacity-50 self-start sm:self-auto"
        >
          <Save className="w-3.5 h-3.5" />
          {saving ? 'Saving...' : 'Save Voice Allowlist'}
        </button>
      </div>

      {/* Add Specific Realistic Voice Form */}
      <form
        onSubmit={addCustomVoice}
        className="rounded-xl bg-[#F7F8FC] border border-[#E8EAF1] p-4 space-y-3"
      >
        <p className="text-xs font-bold text-[#20243A]">
          Add Specific Voice ID for Organizations
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs">
          <input
            type="text"
            value={newVoice.voiceId}
            onChange={(e) => setNewVoice({ ...newVoice, voiceId: e.target.value })}
            placeholder="Bolna / Provider Voice ID"
            className="px-3.5 py-2.5 rounded-xl border border-[#E8EAF1] bg-white text-[#20243A] focus:outline-none focus:border-[#635BFF]"
          />
          <input
            type="text"
            value={newVoice.name}
            onChange={(e) => setNewVoice({ ...newVoice, name: e.target.value })}
            placeholder="Display Name (e.g. Riya - Natural)"
            className="px-3.5 py-2.5 rounded-xl border border-[#E8EAF1] bg-white text-[#20243A] focus:outline-none focus:border-[#635BFF]"
          />
          <select
            value={newVoice.provider}
            onChange={(e) =>
              setNewVoice({
                ...newVoice,
                provider: e.target.value as 'elevenlabs' | 'sarvam',
              })
            }
            className="px-3.5 py-2.5 rounded-xl border border-[#E8EAF1] bg-white text-[#20243A] focus:outline-none focus:border-[#635BFF]"
          >
            <option value="elevenlabs">ElevenLabs</option>
            <option value="sarvam">Sarvam AI (bulbul:v3)</option>
          </select>
          <select
            value={newVoice.gender}
            onChange={(e) =>
              setNewVoice({
                ...newVoice,
                gender: e.target.value as 'Female' | 'Male',
              })
            }
            className="px-3.5 py-2.5 rounded-xl border border-[#E8EAF1] bg-white text-[#20243A] focus:outline-none focus:border-[#635BFF]"
          >
            <option value="Female">Female</option>
            <option value="Male">Male</option>
          </select>
          <button
            type="submit"
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#20243A] hover:bg-[#635BFF] text-white font-semibold transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Voice
          </button>
        </div>
      </form>

      {/* Active Curated Allowlist */}
      <div className="space-y-2.5">
        <p className="text-xs font-bold text-[#20243A]">
          Active Organization Allowlist ({curatedVoices.filter((v) => v.enabled).length} enabled / {curatedVoices.length} total)
        </p>
        {loading ? (
          <div className="h-24 rounded-xl shimmer-loading" />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {curatedVoices.map((v) => (
              <div
                key={v.voiceId}
                className={`p-3.5 rounded-xl border flex items-start justify-between gap-2 ${
                  v.enabled
                    ? 'bg-white border-[#E8EAF1]'
                    : 'bg-[#F7F8FC] border-dashed border-[#E8EAF1] opacity-70'
                }`}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs font-bold text-[#20243A] truncate">
                      {v.name}
                    </span>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[#EEF0FF] text-[#635BFF]">
                      {v.provider}
                    </span>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[#F7F8FC] border border-[#E8EAF1] text-[#747B91]">
                      {v.gender}
                    </span>
                  </div>
                  <p className="text-[11px] font-mono text-[#747B91] truncate mt-0.5">
                    ID: {v.voiceId}
                  </p>
                </div>
                <div className="flex items-center gap-1.5 flex-shrink-0">
                  <button
                    type="button"
                    onClick={() => handlePreviewVoice(v)}
                    className="p-1.5 rounded-lg border border-[#E8EAF1] hover:border-[#635BFF] text-[#20243A]"
                    title="Preview sample"
                  >
                    {loadingId === v.voiceId ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin text-[#635BFF]" />
                    ) : playingId === v.voiceId ? (
                      <Square className="w-3.5 h-3.5 text-[#635BFF]" />
                    ) : (
                      <Play className="w-3.5 h-3.5" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleEnabled(v.voiceId)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border ${
                      v.enabled
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        : 'bg-white text-[#747B91] border-[#E8EAF1]'
                    }`}
                  >
                    {v.enabled ? 'Visible' : 'Hidden'}
                  </button>
                  <button
                    type="button"
                    onClick={() => removeVoice(v.voiceId)}
                    className="p-1.5 rounded-lg text-[#747B91] hover:text-rose-600 hover:bg-rose-50"
                    title="Remove from allowlist"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Live Bolna Backend Browser */}
      {bolnaConnected && bolnaCatalog.length > 0 && (
        <div className="pt-4 border-t border-[#E8EAF1] space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <p className="text-xs font-bold text-[#20243A]">
              Browse Live Bolna Backend Catalog ({bolnaCatalog.length})
            </p>
            <div className="relative w-full sm:w-64">
              <Search className="w-3.5 h-3.5 text-[#747B91] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={catalogSearch}
                onChange={(e) => setCatalogSearch(e.target.value)}
                placeholder="Search Bolna voices..."
                className="w-full pl-8 pr-3 py-2 rounded-xl border border-[#E8EAF1] bg-[#F7F8FC] text-xs"
              />
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5 max-h-72 overflow-y-auto pr-1">
            {filteredBolna.slice(0, 30).map((b) => {
              const alreadyAdded = curatedVoices.some((c) => c.voiceId === b.voiceId);
              return (
                <div
                  key={b.id}
                  className="p-3 rounded-xl border border-[#E8EAF1] bg-[#F7F8FC] flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-[#20243A] truncate">{b.name}</p>
                    <p className="text-[10px] text-[#747B91] truncate">
                      {b.provider} · {b.gender}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={alreadyAdded}
                    onClick={() => addFromBolnaCatalog(b)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-[#E8EAF1] hover:border-[#635BFF] text-[11px] font-semibold text-[#635BFF] disabled:opacity-50 flex-shrink-0"
                  >
                    {alreadyAdded ? (
                      <>
                        <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                        Added
                      </>
                    ) : (
                      <>
                        <Plus className="w-3 h-3" />
                        Add
                      </>
                    )}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
