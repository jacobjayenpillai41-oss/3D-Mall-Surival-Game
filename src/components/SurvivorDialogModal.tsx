import {
  ArrowLeftRight,
  Bandage,
  HeartHandshake,
  ShieldAlert,
  UserPlus,
  Utensils,
  X,
} from 'lucide-react';
import { useGameStore } from '../store/useGameStore';
import { playLootChime } from '../audio/sfx';

export function SurvivorDialogModal() {
  const status = useGameStore((s) => s.status);
  const dialog = useGameStore((s) => s.activeSurvivorDialog);
  const closeSurvivorDialog = useGameStore((s) => s.closeSurvivorDialog);
  const offerToSurvivor = useGameStore((s) => s.offerToSurvivor);
  const tradeWithSurvivor = useGameStore((s) => s.tradeWithSurvivor);
  const recruitActiveSurvivor = useGameStore((s) => s.recruitActiveSurvivor);
  const hasActiveTeamArchetype = useGameStore((s) => s.hasActiveTeamArchetype);

  const foodCount = useGameStore((s) => s.foodCount);
  const bandageCount = useGameStore((s) => s.bandageCount);
  const backpackCount = useGameStore((s) => s.backpack.length);
  const maxBackpackSlots = useGameStore((s) => s.maxBackpackSlots);

  if (status !== 'playing' || !dialog) return null;

  const isFriendly = dialog.disposition === 'friendly';
  const isHostile = dialog.disposition === 'hostile';
  const hasDiplomat = hasActiveTeamArchetype('diplomat');
  const neededGifts = hasDiplomat ? 1 : 2;
  const canRecruit = isFriendly && (dialog.giftsReceived >= neededGifts || dialog.taskAssisted);

  const statusColor = isFriendly
    ? 'text-emerald-400'
    : isHostile
      ? 'text-red-400'
      : 'text-amber-400';

  const statusLabel = isFriendly
    ? 'Friendly Survivor'
    : isHostile
      ? `Hostile (${dialog.hostileWeapon === 'pistol_9mm' ? '9mm Pistol' : 'Crowbar'})`
      : 'Wary Thief Survivor';

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-[#07090D]/72 backdrop-blur-[10px]">
      <div className="w-full max-w-md max-h-[90vh] flex flex-col rounded-2xl tactical-glass-modal shadow-[0_24px_70px_rgba(0,0,0,0.75)] overflow-hidden">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 px-5 py-4 border-b border-white/10 shrink-0">
          <div className="flex items-center gap-3">
            {isFriendly ? (
              <HeartHandshake className="w-5 h-5 text-emerald-400 shrink-0" />
            ) : (
              <ShieldAlert className={`w-5 h-5 shrink-0 ${statusColor}`} />
            )}
            <div>
              <h2 className="font-display text-xl font-extrabold uppercase tracking-wider text-white leading-tight">
                {dialog.name}
              </h2>
              <p className={`text-xs font-mono-num font-semibold mt-0.5 ${statusColor}`}>
                {statusLabel}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={closeSurvivorDialog}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-white/12 border border-white/12 text-xs font-mono-num font-semibold text-slate-200 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
            <span>[T / ESC]</span>
          </button>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto flex flex-col gap-4">
          {/* Vitals & Goodwill */}
          <div className="grid grid-cols-2 gap-3">
            <div className="p-2.5 rounded-xl bg-[#0B0E13]/85 border border-white/10">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-slate-400">Survivor HP</span>
                <span className="font-mono-num font-bold text-white">
                  {dialog.hp} / {dialog.maxHp}
                </span>
              </div>
              <div className="w-full h-1.5 bg-black/60 rounded mt-1.5 overflow-hidden">
                <div
                  className={`h-full ${isFriendly ? 'bg-emerald-400' : 'bg-red-400'}`}
                  style={{ width: `${Math.max(0, Math.min(100, (dialog.hp / dialog.maxHp) * 100))}%` }}
                />
              </div>
            </div>

            <div className="p-2.5 rounded-xl bg-[#0B0E13]/85 border border-white/10">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-slate-400">Trust / Gifts</span>
                <span className="font-mono-num font-bold text-amber-300">
                  {dialog.giftsReceived}/{neededGifts} · {dialog.goodwill}%
                </span>
              </div>
              <div className="w-full h-1.5 bg-black/60 rounded mt-1.5 overflow-hidden">
                <div
                  className="h-full bg-amber-400"
                  style={{ width: `${Math.max(0, Math.min(100, dialog.goodwill))}%` }}
                />
              </div>
            </div>
          </div>

          {/* Non-Friendly Safeguard & Task Hint */}
          {!isFriendly && (
            <div className="p-3 rounded-xl bg-amber-950/45 border border-amber-400/30 text-xs text-amber-100 leading-relaxed">
              <div className="font-display font-bold uppercase tracking-wider text-amber-300">
                Stand-off Paused (2s safe window on exit)
              </div>
              <div className="mt-1 text-slate-300">
                {hasDiplomat
                  ? 'Diplomat active: 100% pacification chance when offering Food or a Bandage!'
                  : dialog.taskHint ??
                    'Offering Food or a Bandage has an 80% chance to pacify them into a Friendly survivor (20% chance they snatch it and sprint away).'}
              </div>
            </div>
          )}

          {/* Offer Supplies Section */}
          <div>
            <div className="font-display text-xs font-bold uppercase tracking-wider text-slate-300 mb-2">
              {isFriendly
                ? 'Gift Supplies (Heals + Reward + Trust)'
                : hasDiplomat
                  ? 'Offer Peace Gift (100% Diplomat Pacify)'
                  : 'Offer Peace Gift (80% Pacify / 20% Snatch)'}
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={bandageCount <= 0}
                onClick={() => offerToSurvivor('bandage')}
                className={`flex items-center justify-between px-3 py-2.5 rounded-xl border text-xs font-semibold transition-colors ${
                  bandageCount > 0
                    ? 'bg-emerald-500/15 hover:bg-emerald-500/25 border-emerald-400/35 text-emerald-100 cursor-pointer'
                    : 'bg-white/4 border-white/8 text-slate-500 cursor-not-allowed'
                }`}
              >
                <span className="inline-flex items-center gap-1.5">
                  <Bandage className="w-3.5 h-3.5 text-emerald-400" />
                  Offer Bandage
                </span>
                <span className="font-mono-num">{bandageCount}</span>
              </button>

              <button
                type="button"
                disabled={foodCount <= 0}
                onClick={() => offerToSurvivor('food')}
                className={`flex items-center justify-between px-3 py-2.5 rounded-xl border text-xs font-semibold transition-colors ${
                  foodCount > 0
                    ? 'bg-orange-500/15 hover:bg-orange-500/25 border-orange-400/35 text-orange-100 cursor-pointer'
                    : 'bg-white/4 border-white/8 text-slate-500 cursor-not-allowed'
                }`}
              >
                <span className="inline-flex items-center gap-1.5">
                  <Utensils className="w-3.5 h-3.5 text-orange-400" />
                  Offer Food
                </span>
                <span className="font-mono-num">{foodCount}</span>
              </button>
            </div>
          </div>

          {/* Recruit to Squad Section */}
          {isFriendly && (
            <div className="p-3.5 rounded-xl bg-[#0B0E13]/85 border border-amber-400/30 flex flex-col gap-2">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-display font-bold uppercase tracking-wider text-white">
                  <UserPlus className="w-4 h-4 text-amber-400 shrink-0" />
                  Recruit {dialog.name} to Squad
                </span>
                <span className="text-[11px] font-mono-num text-amber-300 font-bold">
                  {canRecruit
                    ? 'READY'
                    : `${dialog.giftsReceived}/${neededGifts} GIFT${neededGifts > 1 ? 'S' : ''}`}
                </span>
              </div>
              <p className="text-[11px] text-slate-300 leading-snug">
                Joins with a random perk (Forager, Brawler, Spotter, or Field Nurse), persists across
                days, and obeys [4–7] orders.{' '}
                <span className="text-red-400 font-semibold">Strict Permadeath at 0 HP.</span>
                {hasDiplomat && (
                  <span className="text-rose-300 font-semibold">
                    {' '}
                    Diplomat Bonus: +40 Max HP & +30% DMG!
                  </span>
                )}
              </p>
              <button
                type="button"
                disabled={!canRecruit}
                onClick={() => {
                  if (recruitActiveSurvivor()) playLootChime();
                }}
                className={`w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl text-xs font-display font-extrabold uppercase tracking-wider transition-colors ${
                  canRecruit
                    ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 cursor-pointer'
                    : 'bg-white/6 border border-white/10 text-slate-400 cursor-not-allowed'
                }`}
              >
                <UserPlus className="w-3.5 h-3.5" />
                {canRecruit
                  ? `Recruit ${dialog.name} (Unlimited Roster)`
                  : `Offer ${neededGifts - dialog.giftsReceived} more gift${neededGifts - dialog.giftsReceived > 1 ? 's' : ''} or eliminate a nearby threat`}
              </button>
            </div>
          )}

          {/* Exchange / Trade Section */}
          {isFriendly && (
            <div className="pt-3 border-t border-white/10">
              <div className="flex items-center justify-between mb-2">
                <span className="inline-flex items-center gap-1.5 font-display text-xs font-bold uppercase tracking-wider text-white">
                  <ArrowLeftRight className="w-3.5 h-3.5 text-amber-400" />
                  Supply Exchange & Trade
                </span>
                <span className="text-[11px] font-mono-num text-slate-400">
                  Pack {backpackCount}/{maxBackpackSlots}
                </span>
              </div>

              <div className="flex flex-col gap-2">
                <button
                  type="button"
                  disabled={foodCount < 2}
                  onClick={() => tradeWithSurvivor('food_for_ammo')}
                  className={`flex items-center justify-between px-3.5 py-2.5 rounded-xl border text-xs transition-colors ${
                    foodCount >= 2
                      ? 'bg-[#0B0E13]/85 hover:bg-white/10 border-white/14 text-slate-100 cursor-pointer'
                      : 'bg-white/4 border-white/6 text-slate-500 cursor-not-allowed'
                  }`}
                >
                  <span className="font-semibold">2 Food → +18 Rifle / Handgun Ammo</span>
                  <span className="font-mono-num text-[11px] text-orange-300">
                    {foodCount}/2 Food
                  </span>
                </button>

                <button
                  type="button"
                  disabled={bandageCount < 2}
                  onClick={() => tradeWithSurvivor('bandages_for_weapon')}
                  className={`flex items-center justify-between px-3.5 py-2.5 rounded-xl border text-xs transition-colors ${
                    bandageCount >= 2
                      ? 'bg-[#0B0E13]/85 hover:bg-white/10 border-white/14 text-slate-100 cursor-pointer'
                      : 'bg-white/4 border-white/6 text-slate-500 cursor-not-allowed'
                  }`}
                >
                  <span className="font-semibold">2 Bandages → Random Tier 1–2 Weapon</span>
                  <span className="font-mono-num text-[11px] text-emerald-300">
                    {bandageCount}/2 Bandages
                  </span>
                </button>

                <button
                  type="button"
                  disabled={bandageCount < 2}
                  onClick={() => tradeWithSurvivor('bandages_for_ammo')}
                  className={`flex items-center justify-between px-3.5 py-2.5 rounded-xl border text-xs transition-colors ${
                    bandageCount >= 2
                      ? 'bg-[#0B0E13]/85 hover:bg-white/10 border-white/14 text-slate-100 cursor-pointer'
                      : 'bg-white/4 border-white/6 text-slate-500 cursor-not-allowed'
                  }`}
                >
                  <span className="font-semibold">2 Bandages → +24 Extra Ammo Pack</span>
                  <span className="font-mono-num text-[11px] text-emerald-300">
                    {bandageCount}/2 Bandages
                  </span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
