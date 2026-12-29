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

  const featuredAvatars = AVATAR_PRESETS.filter((a) => a.featured);
  const companionAvatars = AVATAR_PRESETS.filter((a) => !a.featured);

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
      toast.success('Profil & avatar diperbarui!');
    } catch (err) {
      toast.error((err as Error).message || 'Gagal memperbarui profil.');
    } finally {
      setSavingProfile(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Live Avatar Preview */}
      <section className="finora-card rounded-[28px] p-5 flex flex-col items-center text-center space-y-3 relative overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-10 left-1/2 -translate-x-1/2 w-44 h-44 rounded-full bg-sky-200/40 blur-3xl"
        />

        <div className="relative z-10 p-[3px] rounded-full bg-gradient-to-tr from-sky-700 via-amber-300 to-sky-400 shadow-xl shadow-sky-700/20">
          <div className="w-28 h-28 rounded-full overflow-hidden border-[3px] border-white bg-sky-50">
            <img
              src={activeAvatar.src}
              alt={activeAvatar.label}
              className="w-full h-full object-cover"
            />
          </div>
        </div>

        <div className="relative z-10 space-y-0.5">
          {activeAvatar.featured && (
            <span className="finora-gold-pill inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[9.5px] font-extrabold uppercase tracking-[0.12em]">
              <Sparkles size={10} /> Karakter {activeAvatar.label} &bull; {activeAvatar.subtitle}
            </span>
          )}
          <h2 className="text-lg font-bold text-slate-900 pt-0.5">
            {profileName.trim() || user?.email?.split('@')[0] || 'Pengguna'}
          </h2>
          <p className="text-xs text-slate-500">{user?.email}</p>
        </div>

        {hasProfileChanges && (
          <span className="relative z-10 px-3 py-1 rounded-full bg-amber-50 border border-amber-200 text-[11px] font-bold text-amber-700">
            Ada perubahan — klik Simpan untuk menerapkan
          </span>
        )}
      </section>

      {/* Edit Name & Avatar Picker */}
      <form onSubmit={handleSaveProfile} className="finora-card rounded-[28px] p-4 space-y-4">
        <div className="space-y-1.5">
          <label className="text-xs font-extrabold text-slate-600">
            Nama Tampilan
          </label>
          <input
            type="text"
            value={profileName}
            onChange={(e) => setProfileName(e.target.value)}
            placeholder="Nama profil tampilan"
            className="finora-input w-full h-11 px-3.5 rounded-2xl text-sm font-semibold text-slate-900"
          />
        </div>

        {/* Signature Featured 3D Pair: Rakha & Sasa */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label className="text-xs font-extrabold text-slate-700 flex items-center gap-1.5">
              <Sparkles size={13} className="text-amber-500" />
              <span>Avatar Utama (3D Eksklusif)</span>
            </label>
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-sky-700">
              Rakha &amp; Sasa
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            {featuredAvatars.map((av) => {
              const isSelected = selectedAvatar === av.id;
              const ringGrad =
                av.id === 'girl'
                  ? 'from-pink-500 via-amber-200 to-sky-400'
                  : 'from-sky-700 via-amber-300 to-sky-400';

              return (
                <button
                  key={av.id}
                  type="button"
                  onClick={() => setSelectedAvatar(av.id)}
                  className={`relative flex flex-col items-center gap-2 p-3.5 rounded-[24px] border transition-all cursor-pointer group ${
                    isSelected
                      ? 'bg-gradient-to-b from-sky-50/90 to-white border-sky-500 ring-2 ring-sky-500/20 shadow-md'
                      : 'bg-slate-50/70 border-slate-200/80 hover:border-sky-300 hover:bg-white'
                  }`}
                >
                  {isSelected && (
                    <span className="absolute top-2.5 right-2.5 w-5 h-5 rounded-full finora-cta-btn text-white flex items-center justify-center shadow-sm">
                      <Check size={11} strokeWidth={3} />
                    </span>
                  )}

                  <div
                    className={`p-[2.5px] rounded-full bg-gradient-to-tr ${ringGrad} shadow-md group-hover:scale-105 transition-transform`}
                  >
                    <div className="w-16 h-16 rounded-full overflow-hidden border-2 border-white bg-white">
                      <img
                        src={av.src}
                        alt={av.label}
                        className="w-full h-full object-cover"
                      />
                    </div>
                  </div>

                  <div className="text-center">
                    <span
                      className={`block font-display text-xs font-bold ${
                        isSelected ? 'text-sky-800' : 'text-slate-900'
                      }`}
                    >
                      {av.label}
                    </span>
                    <span className="block text-[9.5px] font-bold text-slate-400 mt-0.5">
                      {av.subtitle || 'Signature'}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Cute Companion Mascots */}
        <div className="space-y-2 pt-1">
          <label className="text-xs font-extrabold text-slate-500">
            Karakter Pendamping
          </label>
          <div className="grid grid-cols-3 gap-2">
            {companionAvatars.map((av) => {
              const isSelected = selectedAvatar === av.id;
              return (
                <button
                  key={av.id}
                  type="button"
                  onClick={() => setSelectedAvatar(av.id)}
                  className={`relative flex flex-col items-center gap-1.5 p-2.5 rounded-2xl border transition-all cursor-pointer ${
                    isSelected
                      ? 'bg-sky-50 border-sky-500 ring-2 ring-sky-500/20 shadow-sm'
                      : 'bg-slate-50/70 border-slate-200/80 hover:border-sky-300 hover:bg-white'
                  }`}
                >
                  {isSelected && (
                    <span className="absolute top-1.5 right-1.5 w-4 h-4 rounded-full finora-cta-btn text-white flex items-center justify-center shadow-sm">
                      <Check size={10} strokeWidth={3} />
                    </span>
                  )}
                  <img
                    src={av.src}
                    alt={av.label}
                    className="w-11 h-11 rounded-full object-cover ring-2 ring-white shadow-sm"
                  />
                  <span
                    className={`text-[10.5px] font-extrabold ${
                      isSelected ? 'text-sky-700' : 'text-slate-500'
                    }`}
                  >
                    {av.label}
                  </span>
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
        className="w-full h-11 rounded-full bg-rose-50 hover:bg-rose-100/80 text-rose-600 border border-rose-200/90 text-xs font-extrabold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
      >
        <Users size={15} /> Ganti User / Log Out
      </button>
    </div>
  );
}
