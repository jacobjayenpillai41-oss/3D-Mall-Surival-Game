import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Backpack,
  Bandage,
  Crosshair,
  Shield,
  Sparkles,
  Utensils,
  Wrench,
  X,
} from 'lucide-react';
import { ARCHETYPES, RECRUIT_PERKS } from '../data/archetypes';
import { getWeaponDamage, getWeaponDisplayName, WEAPONS } from '../data/weapons';
import { useGameStore } from '../store/useGameStore';
import { playLootChime } from '../audio/sfx';

export function AllyGearModal() {
  const status = useGameStore((s) => s.status);
  const activeAllyDialogId = useGameStore((s) => s.activeAllyDialogId);
  const closeAllyDialog = useGameStore((s) => s.closeAllyDialog);
  const squadMembers = useGameStore((s) => s.squadMembers);

  const bandageCount = useGameStore((s) => s.bandageCount);
  const foodCount = useGameStore((s) => s.foodCount);
  const slots = useGameStore((s) => s.slots);
  const backpack = useGameStore((s) => s.backpack);
  const maxBackpackSlots = useGameStore((s) => s.maxBackpackSlots);

  const giveBandagesToAlly = useGameStore((s) => s.giveBandagesToAlly);
  const giveFoodToAlly = useGameStore((s) => s.giveFoodToAlly);
  const giveAmmoToAlly = useGameStore((s) => s.giveAmmoToAlly);
  const equipWeaponOnAlly = useGameStore((s) => s.equipWeaponOnAlly);
  const getTotalPlayerReserveAmmo = useGameStore((s) => s.getTotalPlayerReserveAmmo);

  const [bandageAmt, setBandageAmt] = useState(1);
  const [foodAmt, setFoodAmt] = useState(1);
  const [ammoAmt, setAmmoAmt] = useState(10);

  const ally = squadMembers.find((m) => m.id === activeAllyDialogId) ?? null;
  const totalReserveAmmo = getTotalPlayerReserveAmmo();

  useEffect(() => {
    setBandageAmt((prev) => Math.max(1, Math.min(prev, Math.max(1, bandageCount))));
  }, [bandageCount, activeAllyDialogId]);

  useEffect(() => {
    setFoodAmt((prev) => Math.max(1, Math.min(prev, Math.max(1, foodCount))));
  }, [foodCount, activeAllyDialogId]);

  useEffect(() => {
    setAmmoAmt((prev) =>
      Math.max(1, Math.min(prev, Math.max(1, totalReserveAmmo)))
    );
  }, [totalReserveAmmo, activeAllyDialogId]);

  if (status !== 'playing' || !activeAllyDialogId || !ally) return null;

  const archDef = ally.archetypeId ? ARCHETYPES[ally.archetypeId] : null;
  const perkDef = ally.recruitPerk ? RECRUIT_PERKS[ally.recruitPerk] : null;
  const equippedDef = WEAPONS[ally.weapon.id];
  const isRangedEquipped = equippedDef.kind === 'ranged';

  const hotbarWeapons = ([0, 1, 2] as const)
    .map((slotIdx) => ({ slotIdx, weapon: slots[slotIdx] }))
    .filter((entry) => entry.weapon !== null);

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-[#07090D]/72 backdrop-blur-[10px]">
      <div className="w-full max-w-2xl max-h-[90vh] flex flex-col rounded-2xl tactical-glass-modal shadow-[0_24px_70px_rgba(0,0,0,0.75)] overflow-hidden">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 px-5 py-4 border-b border-white/10 shrink-0">
          <div className="flex items-start gap-3 min-w-0">
            <span
              className="w-3.5 h-3.5 rounded-sm mt-1 shrink-0"
              style={{ backgroundColor: ally.accentColor }}
            />
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="font-display text-xl font-extrabold uppercase tracking-wider text-white leading-tight">
                  {ally.name}
                </h2>
                <span
                  className="text-xs font-mono-num font-bold"
                  style={{ color: ally.accentColor }}
                >
                  {archDef
                    ? `Core · ${archDef.name}`
                    : `Recruit · ${perkDef?.name ?? 'Survivor'}`}
                </span>
                {!ally.isCore && ally.diplomatBuffed && (
                  <span className="text-[11px] font-mono-num font-semibold text-rose-300">
                    +40 HP / +30% DMG (Diplomat)
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-400 mt-0.5 leading-snug">
                {archDef ? archDef.summary : perkDef?.description}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={closeAllyDialog}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-white/12 border border-white/12 text-xs font-mono-num font-semibold text-slate-200 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
            <span>[T / ESC]</span>
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="p-5 overflow-y-auto flex flex-col gap-4">
          {/* Status Row */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div className="p-3 rounded-xl bg-[#0B0E13]/85 border border-white/10">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-slate-400">Health</span>
                <span className="font-mono-num font-bold text-emerald-400">
                  {Math.ceil(ally.hp)} / {ally.maxHp}
                </span>
              </div>
              <div className="w-full h-1.5 bg-black/60 rounded mt-1.5 overflow-hidden">
                <div
                  className={`h-full ${ally.hp <= ally.maxHp * 0.35 ? 'bg-red-500' : 'bg-emerald-400'}`}
                  style={{ width: `${Math.max(0, Math.min(100, (ally.hp / ally.maxHp) * 100))}%` }}
                />
              </div>
              <div className="text-[10px] font-mono-num text-slate-400 mt-1.5 flex items-center justify-between">
                <span>AI: {ally.aiState}</span>
                {!ally.isCore && <span className="text-red-400">Strict Permadeath</span>}
              </div>
            </div>

            <div className="p-3 rounded-xl bg-[#0B0E13]/85 border border-white/10">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-slate-400">Hunger</span>
                <span className="font-mono-num font-bold text-orange-300">
                  {Math.round(ally.hunger)}%
                </span>
              </div>
              <div className="w-full h-1.5 bg-black/60 rounded mt-1.5 overflow-hidden">
                <div
                  className="h-full bg-orange-400"
                  style={{ width: `${Math.max(0, Math.min(100, ally.hunger))}%` }}
                />
              </div>
              <div className="text-[10px] text-slate-400 mt-1.5">
                Food restores Hunger & +15 HP
              </div>
            </div>

            <div className="p-3 rounded-xl bg-[#0B0E13]/85 border border-white/10">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-slate-400">Equipped Gear</span>
                <span className="font-mono-num font-semibold text-amber-300">
                  {isRangedEquipped
                    ? `${ally.weapon.ammo}/${ally.weapon.reserve}`
                    : 'Melee ∞'}
                </span>
              </div>
              <div className="font-display text-sm font-bold uppercase tracking-wide text-white truncate mt-1">
                {getWeaponDisplayName(ally.weapon)}
              </div>
              {ally.usingBackupMelee ? (
                <div className="inline-flex items-center gap-1 text-[10px] font-mono-num text-amber-300 mt-1">
                  <AlertTriangle className="w-3 h-3 shrink-0" />
                  <span>Out of ammo · Backup Crowbar</span>
                </div>
              ) : (
                <div className="text-[10px] font-mono-num text-slate-400 mt-1">
                  DMG {getWeaponDamage(ally.weapon)} · {equippedDef.weightClass}
                </div>
              )}
            </div>
          </div>

          {/* Gift Supplies Section with Sliders */}
          <div className="p-4 rounded-xl bg-[#0B0E13]/80 border border-white/10 flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 font-display text-xs font-bold uppercase tracking-widest text-white">
                <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                Share Supplies & Ammo
              </span>
              <span className="text-[11px] font-mono-num text-slate-400">
                Choose exact quantity
              </span>
            </div>

            {/* Give Bandages */}
            <div className="flex flex-wrap sm:flex-nowrap items-center gap-3 p-2.5 rounded-lg bg-[#080A0E] border border-white/8">
              <div className="flex items-center gap-2 min-w-[130px] shrink-0">
                <Bandage className="w-4 h-4 text-emerald-400 shrink-0" />
                <div>
                  <div className="text-xs font-semibold text-white">Bandages</div>
                  <div className="text-[10px] font-mono-num text-slate-400">
                    You have {bandageCount}
                  </div>
                </div>
              </div>

              <input
                type="range"
                min={1}
                max={Math.max(1, bandageCount)}
                value={Math.min(bandageAmt, Math.max(1, bandageCount))}
                disabled={bandageCount <= 0}
                onChange={(e) => setBandageAmt(Number(e.target.value))}
                className="flex-1 tactical-range cursor-pointer disabled:opacity-40"
              />

              <span className="font-mono-num text-xs font-bold text-emerald-300 w-8 text-right shrink-0">
                {bandageCount > 0 ? Math.min(bandageAmt, bandageCount) : 0}
              </span>

              <button
                type="button"
                disabled={bandageCount <= 0}
                onClick={() => {
                  const qty = Math.min(bandageAmt, bandageCount);
                  if (giveBandagesToAlly(ally.id, qty)) playLootChime();
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                  bandageCount > 0
                    ? 'bg-emerald-500/20 hover:bg-emerald-500/35 border border-emerald-400/40 text-emerald-100 cursor-pointer'
                    : 'bg-white/4 border border-white/8 text-slate-500 cursor-not-allowed'
                }`}
              >
                Give Bandages
              </button>
            </div>

            {/* Give Food */}
            <div className="flex flex-wrap sm:flex-nowrap items-center gap-3 p-2.5 rounded-lg bg-[#080A0E] border border-white/8">
              <div className="flex items-center gap-2 min-w-[130px] shrink-0">
                <Utensils className="w-4 h-4 text-orange-400 shrink-0" />
                <div>
                  <div className="text-xs font-semibold text-white">Food Rations</div>
                  <div className="text-[10px] font-mono-num text-slate-400">
                    You have {foodCount}
                  </div>
                </div>
              </div>

              <input
                type="range"
                min={1}
                max={Math.max(1, foodCount)}
                value={Math.min(foodAmt, Math.max(1, foodCount))}
                disabled={foodCount <= 0}
                onChange={(e) => setFoodAmt(Number(e.target.value))}
                className="flex-1 tactical-range cursor-pointer disabled:opacity-40"
              />

              <span className="font-mono-num text-xs font-bold text-orange-300 w-8 text-right shrink-0">
                {foodCount > 0 ? Math.min(foodAmt, foodCount) : 0}
              </span>

              <button
                type="button"
                disabled={foodCount <= 0}
                onClick={() => {
                  const qty = Math.min(foodAmt, foodCount);
                  if (giveFoodToAlly(ally.id, qty)) playLootChime();
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                  foodCount > 0
                    ? 'bg-orange-500/20 hover:bg-orange-500/35 border border-orange-400/40 text-orange-100 cursor-pointer'
                    : 'bg-white/4 border border-white/8 text-slate-500 cursor-not-allowed'
                }`}
              >
                Give Food
              </button>
            </div>

            {/* Give Ammo */}
            {isRangedEquipped && (
              <div className="flex flex-wrap sm:flex-nowrap items-center gap-3 p-2.5 rounded-lg bg-[#080A0E] border border-white/8">
                <div className="flex items-center gap-2 min-w-[130px] shrink-0">
                  <Crosshair className="w-4 h-4 text-amber-400 shrink-0" />
                  <div>
                    <div className="text-xs font-semibold text-white">Reserve Ammo</div>
                    <div className="text-[10px] font-mono-num text-slate-400">
                      Pool: {totalReserveAmmo} rds
                    </div>
                  </div>
                </div>

                <input
                  type="range"
                  min={1}
                  max={Math.max(1, totalReserveAmmo)}
                  value={Math.min(ammoAmt, Math.max(1, totalReserveAmmo))}
                  disabled={totalReserveAmmo <= 0}
                  onChange={(e) => setAmmoAmt(Number(e.target.value))}
                  className="flex-1 tactical-range cursor-pointer disabled:opacity-40"
                />

                <span className="font-mono-num text-xs font-bold text-amber-300 w-8 text-right shrink-0">
                  {totalReserveAmmo > 0 ? Math.min(ammoAmt, totalReserveAmmo) : 0}
                </span>

                <button
                  type="button"
                  disabled={totalReserveAmmo <= 0}
                  onClick={() => {
                    const qty = Math.min(ammoAmt, totalReserveAmmo);
                    if (giveAmmoToAlly(ally.id, qty)) playLootChime();
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                    totalReserveAmmo > 0
                      ? 'bg-amber-500/20 hover:bg-amber-500/35 border border-amber-400/40 text-amber-100 cursor-pointer'
                      : 'bg-white/4 border border-white/8 text-slate-500 cursor-not-allowed'
                  }`}
                >
                  Give Ammo
                </button>
              </div>
            )}
          </div>

          {/* Equip Better Weapon */}
          <div className="p-4 rounded-xl bg-[#0B0E13]/80 border border-white/10 flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 font-display text-xs font-bold uppercase tracking-widest text-white">
                <Wrench className="w-3.5 h-3.5 text-amber-400" />
                Equip Weapon on {ally.name}
              </span>
              <span className="inline-flex items-center gap-1 text-[11px] font-mono-num text-slate-400">
                <Backpack className="w-3.5 h-3.5 text-amber-400" />
                Pack {backpack.length}/{maxBackpackSlots} · Swaps to Pack
              </span>
            </div>

            {backpack.length === 0 && hotbarWeapons.length === 0 ? (
              <div className="py-5 text-center text-xs text-slate-400 border border-dashed border-white/10 rounded-lg">
                No spare weapons in your Backpack or Hotbar. Loot store shelves to upgrade {ally.name}.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-52 overflow-y-auto pr-1">
                {backpack.map((item) => {
                  const def = WEAPONS[item.weapon.id];
                  return (
                    <div
                      key={item.uid}
                      className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-[#080A0E] border border-white/10"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-display font-bold uppercase tracking-wide text-white truncate">
                          {getWeaponDisplayName(item.weapon)}
                        </div>
                        <div className="text-[10px] font-mono-num text-slate-400">
                          Backpack · DMG {getWeaponDamage(item.weapon)} ·{' '}
                          {def.kind === 'ranged'
                            ? `${item.weapon.ammo}/${item.weapon.reserve}`
                            : 'Melee'}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          if (equipWeaponOnAlly(ally.id, { from: 'backpack', uid: item.uid })) {
                            playLootChime();
                          }
                        }}
                        className="px-2.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-[11px] font-display font-bold uppercase tracking-wider whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                      >
                        Equip
                      </button>
                    </div>
                  );
                })}

                {hotbarWeapons.map(({ slotIdx, weapon }) => {
                  if (!weapon) return null;
                  const def = WEAPONS[weapon.id];
                  return (
                    <div
                      key={`hb-${slotIdx}`}
                      className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-[#080A0E] border border-amber-400/25"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-display font-bold uppercase tracking-wide text-white truncate">
                          {getWeaponDisplayName(weapon)}
                        </div>
                        <div className="text-[10px] font-mono-num text-amber-300">
                          Hotbar [{slotIdx + 1}] · DMG {getWeaponDamage(weapon)} ·{' '}
                          {def.kind === 'ranged'
                            ? `${weapon.ammo}/${weapon.reserve}`
                            : 'Melee'}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          if (equipWeaponOnAlly(ally.id, { from: 'hotbar', slotIdx })) {
                            playLootChime();
                          }
                        }}
                        className="px-2.5 py-1.5 rounded-lg bg-white/8 hover:bg-amber-500 hover:text-slate-950 border border-white/15 text-slate-100 text-[11px] font-mono-num font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                      >
                        Give [{slotIdx + 1}]
                      </button>
                    </div>
                  );
                })}
              </div>
            )}

            {archDef && (
              <div className="flex items-start gap-2 pt-2 border-t border-white/8 text-[11px] text-slate-300">
                <Shield className="w-3.5 h-3.5 text-amber-400 mt-0.5 shrink-0" />
                <span>
                  <strong className="text-white">{archDef.name} Perks:</strong>{' '}
                  {archDef.perks.join(' · ')}
                </span>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
