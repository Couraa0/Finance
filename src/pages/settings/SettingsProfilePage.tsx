import { useEffect, useState, type FormEvent } from 'react';
import { Check, Loader2, Users } from 'lucide-react';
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
      <section className="finora-card rounded-[26px] p-5 flex flex-col items-center text-center space-y-2.5">
        <div className="p-1 rounded-full bg-gradient-to-tr from-sky-600 via-sky-400 to-sky-100 shadow-lg shadow-sky-600/15">
          <div className="w-24 h-24 rounded-full overflow-hidden border-[3px] border-white bg-sky-50">
            <img
              src={activeAvatar.src}
              alt={activeAvatar.label}
              className="w-full h-full object-cover"
            />
          </div>
        </div>
        <div>
          <h2 className="text-base font-extrabold text-slate-900">
            {profileName.trim() || user?.email?.split('@')[0] || 'Pengguna'}
          </h2>
          <p className="text-xs text-slate-500">{user?.email}</p>
        </div>
        {hasProfileChanges && (
          <span className="px-3 py-1 rounded-full bg-amber-50 border border-amber-200 text-[11px] font-bold text-amber-700">
            Ada perubahan — klik Simpan untuk menerapkan
          </span>
        )}
      </section>

      {/* Edit Name & Avatar Picker */}
      <form onSubmit={handleSaveProfile} className="finora-card rounded-[26px] p-4 space-y-4">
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

        <div className="space-y-2">
          <label className="text-xs font-extrabold text-slate-600">
            Pilih Karakter Avatar
          </label>
          <div className="grid grid-cols-4 gap-2">
            {AVATAR_PRESETS.map((av) => {
              const isSelected = selectedAvatar === av.id;
              return (
                <button
                  key={av.id}
                  type="button"
                  onClick={() => setSelectedAvatar(av.id)}
                  className={`relative flex flex-col items-center gap-1.5 p-2 rounded-2xl border transition-all cursor-pointer ${
                    isSelected
                      ? 'bg-sky-50 border-sky-500 ring-2 ring-sky-500/20 shadow-sm'
                      : 'bg-slate-50/70 border-slate-200/80 hover:border-sky-300'
                  }`}
                >
                  {isSelected && (
                    <span className="absolute top-1.5 right-1.5 w-4 h-4 rounded-full bg-sky-600 text-white flex items-center justify-center shadow-sm">
                      <Check size={10} strokeWidth={3} />
                    </span>
                  )}
                  <img
                    src={av.src}
                    alt={av.label}
                    className="w-12 h-12 rounded-full object-cover shadow-sm"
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
          className="finora-cta-btn w-full h-11 rounded-2xl text-white text-sm font-extrabold flex items-center justify-center gap-2 cursor-pointer"
        >
          {savingProfile ? <Loader2 size={16} className="animate-spin" /> : <Check size={16} />}
          <span>Simpan Perubahan</span>
        </button>
      </form>

      <button
        type="button"
        onClick={() => void switchUser()}
        className="w-full h-11 rounded-2xl bg-rose-50 hover:bg-rose-100/80 text-rose-600 border border-rose-200/90 text-xs font-extrabold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
      >
        <Users size={15} /> Ganti User / Log Out
      </button>
    </div>
  );
}
