import { useEffect, useState, type FormEvent } from 'react';
import { Check, Loader2, Sparkles, Users } from 'lucide-react';
import { toast } from 'sonner';
import { useFinanceAuth } from '@/hooks/useFinanceAuth';
import { AVATAR_PRESETS, resolveProfileAvatar } from '@/lib/avatars';

export function SettingsProfilePage() {
  const { user, profile, updateProfile, switchUser } = useFinanceAuth();

  const [profileName, setProfileName] = useState(profile?.full_name || '');
  const [selectedAvatar, setSelectedAvatar] = useState(
    resolveProfileAvatar(profile?.avatar_color).id
  );
  const [savingProfile, setSavingProfile] = useState(false);

  useEffect(() => {
    if (profile) {
      setProfileName(profile.full_name);
      setSelectedAvatar(resolveProfileAvatar(profile.avatar_color).id);
    }
  }, [profile]);

  const activeAvatar = resolveProfileAvatar(selectedAvatar);
  const savedAvatarId = resolveProfileAvatar(profile?.avatar_color).id;
  const hasProfileChanges =
    selectedAvatar !== savedAvatarId ||
    profileName.trim() !== (profile?.full_name || '');

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    if (!profileName.trim()) {
      toast.error('Nama profil tidak boleh kosong.');
      return;
    }
    setSavingProfile(true);
    try {
      await updateProfile({
        full_name: profileName.trim(),
        avatar_color: selectedAvatar,
      });
      toast.success('Profil & maskot diperbarui!');
    } catch (err) {
      toast.error((err as Error).message || 'Gagal memperbarui profil.');
    } finally {
      setSavingProfile(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Live 3D Mascot Preview */}
      <section className="finora-card rounded-[30px] p-5 flex flex-col items-center text-center space-y-3">
        <div className="w-28 h-28 rounded-[34px] overflow-hidden border-4 border-sky-50 shadow-[0_18px_38px_-12px_rgba(40,117,251,0.24)] bg-white">
          <img
            src={activeAvatar.src}
            alt={activeAvatar.label}
            className="w-full h-full object-cover"
          />
        </div>

        <div className="space-y-0.5">
          <span className="inline-flex items-center gap-1 px-3 py-0.5 rounded-full bg-sky-50 text-[10px] font-extrabold text-sky-700">
            <Sparkles size={10} /> Buddy: {activeAvatar.label} &bull; {activeAvatar.tagline}
          </span>
          <h2 className="text-lg font-bold text-slate-900 pt-0.5">
            {profileName.trim() || user?.email?.split('@')[0] || 'Pengguna'}
          </h2>
          <p className="text-xs text-slate-400">{user?.email}</p>
        </div>

        {hasProfileChanges && (
          <span className="px-3 py-1 rounded-full bg-amber-50 border border-amber-200 text-[11px] font-bold text-amber-700">
            Ada perubahan — klik Simpan untuk menerapkan
          </span>
        )}
      </section>

      {/* Edit Name & 3D Mascot Buddy Picker */}
      <form onSubmit={handleSaveProfile} className="finora-card rounded-[30px] p-4 space-y-4">
        <div className="space-y-1.5">
          <label className="text-xs font-extrabold text-slate-600">
            Nama Panggilan
          </label>
          <input
            type="text"
            value={profileName}
            onChange={(e) => setProfileName(e.target.value)}
            placeholder="Nama tampilan kamu"
            className="finora-input w-full h-11 px-3.5 rounded-2xl text-sm font-semibold text-slate-900"
          />
        </div>

        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <label className="text-xs font-extrabold text-slate-700">
              Pilih Teman Maskot 3D
            </label>
            <span className="text-[10px] font-bold text-slate-400">
              {AVATAR_PRESETS.length} Karakter
            </span>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            {AVATAR_PRESETS.map((av) => {
              const isSelected = selectedAvatar === av.id;
              return (
                <button
                  key={av.id}
                  type="button"
                  onClick={() => setSelectedAvatar(av.id)}
                  className={`relative flex flex-col items-center gap-1.5 p-2.5 rounded-[24px] border transition-all cursor-pointer group ${
                    isSelected
                      ? 'bg-sky-50/80 border-sky-500 ring-2 ring-sky-500/20 shadow-sm'
                      : 'bg-slate-50/70 border-slate-200/70 hover:border-sky-300 hover:bg-white'
                  }`}
                >
                  {isSelected && (
                    <span className="absolute top-2 right-2 w-5 h-5 rounded-full finora-cta-btn text-white flex items-center justify-center shadow-sm z-10">
                      <Check size={11} strokeWidth={3} />
                    </span>
                  )}

                  <div className="w-16 h-16 rounded-[20px] overflow-hidden border-2 border-white shadow-sm bg-white group-hover:scale-105 transition-transform">
                    <img
                      src={av.src}
                      alt={av.label}
                      className="w-full h-full object-cover"
                    />
                  </div>

                  <div className="text-center leading-tight pt-0.5">
                    <span
                      className={`block font-display text-xs font-bold ${
                        isSelected ? 'text-sky-700' : 'text-slate-800'
                      }`}
                    >
                      {av.label}
                    </span>
                    <span className="block text-[9.5px] font-semibold text-slate-400 mt-0.5">
                      {av.tagline}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <button
          type="submit"
          disabled={savingProfile}
          className="finora-cta-btn w-full h-11 rounded-full text-white text-sm font-extrabold flex items-center justify-center gap-2 cursor-pointer"
        >
          {savingProfile ? <Loader2 size={16} className="animate-spin" /> : <Check size={16} />}
          <span>Simpan Perubahan</span>
        </button>
      </form>

      <button
        type="button"
        onClick={() => void switchUser()}
        className="w-full h-11 rounded-full bg-white hover:bg-rose-50 text-rose-600 border border-rose-200 text-xs font-extrabold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
      >
        <Users size={15} /> Ganti User / Log Out
      </button>
    </div>
  );
}
