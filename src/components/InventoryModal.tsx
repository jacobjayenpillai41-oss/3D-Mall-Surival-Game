import { useEffect, useState, type DragEvent } from 'react';
import {
  ArrowDownToLine,
  Backpack,
  Bandage,
  BellRing,
  Cross,
  Crosshair,
  Hammer,
  HeartPulse,
  Layers,
  Scissors,
  ShieldAlert,
  ShieldPlus,
  Sparkles,
  Swords,
  Trash2,
  Users,
  Utensils,
  Wrench,
  X,
} from 'lucide-react';
import { ARCHETYPES, getEffectiveWeaponMoveSpeed } from '../data/archetypes';
import {
  getWeaponDamage,
  getWeaponDisplayName,
  getWeaponShortName,
  WEAPONS,
  type WeaponInstance,
} from '../data/weapons';
import {
  BLEEDOUT_DURATION_SECONDS,
  CRAFT_RECIPES,
  useGameStore,
  type CraftRecipeId,
} from '../store/useGameStore';
import { playCraftSuccess, playLootChime } from '../audio/sfx';

type DroppableStackKind =
  | 'food'
  | 'bandage'
  | 'medkit'
  | 'noisemaker'
  | 'spike_trap'
  | 'cloth'
  | 'scrap';
type StackableId =
  | 'medkit'
  | 'bandage'
  | 'food'
  | 'reviveKit'
  | 'noisemaker'
  | 'spikeTrap'
  | 'cloth'
  | 'scrap';

type InspectedTarget =
  | { kind: 'hotbar'; slotIdx: 0 | 1 | 2 }
  | { kind: 'backpack'; uid: string }
  | { kind: 'stack'; id: StackableId };

type DragPayload =
  | { from: 'backpack'; uid: string }
  | { from: 'hotbar'; slotIdx: 0 | 1 | 2 };

interface StackableMeta {
  id: StackableId;
  name: string;
  shortName: string;
  category: string;
  accentHex: string;
  description: string;
  effectLine: string;
  usageHint: string;
  droppableKind?: DroppableStackKind;
}

const STACKABLE_META: Record<StackableId, StackableMeta> = {
  medkit: {
    id: 'medkit',
    name: 'Trauma Medkit',
    shortName: 'Medkit',
    category: 'Field Medical',
    accentHex: '#10B981',
    description: 'High-potency trauma pack crafted from sterile cloth and metal splints.',
    effectLine: '+75 HP instant recovery',
    usageHint: 'Auto-used by [Q] below 45 HP or when out of Bandages',
    droppableKind: 'medkit',
  },
  bandage: {
    id: 'bandage',
    name: 'Field Bandage',
    shortName: 'Bandage',
    category: 'Field Medical',
    accentHex: '#10B981',
    description: 'Standard sterile wrap for patching lacerations and stopping minor bleeding.',
    effectLine: '+35 HP instant recovery',
    usageHint: 'Press [Q] in live gameplay or quick-give to Core allies',
    droppableKind: 'bandage',
  },
  food: {
    id: 'food',
    name: 'Food Rations',
    shortName: 'Rations',
    category: 'Sustenance',
    accentHex: '#10B981',
    description: 'Sealed mall food-court rations that restore hunger and stamina recovery.',
    effectLine: '+35 Hunger · +5 HP',
    usageHint: 'Press [Z] in live gameplay or quick-give to Core allies',
    droppableKind: 'food',
  },
  reviveKit: {
    id: 'reviveKit',
    name: 'Pharmacy Revive Kit',
    shortName: 'Revive Kit',
    category: 'Squad Pool',
    accentHex: '#10B981',
    description: 'Defibrillator & trauma injectors shared across the entire Core Quad.',
    effectLine: 'Revives a Downed Core ally',
    usageHint: 'Hold [E] near a downed teammate (shared squad pool)',
  },
  noisemaker: {
    id: 'noisemaker',
    name: 'Noisemaker Lure',
    shortName: 'Lure [C]',
    category: 'Throwable Tactical',
    accentHex: '#F59E0B',
    description: 'Clockwork buzzer beacon that flashes amber and emits piercing pings for 6 seconds.',
    effectLine: '6s distraction · 24m pull radius',
    usageHint: 'Press [C] in live gameplay to throw along your aim vector',
    droppableKind: 'noisemaker',
  },
  spikeTrap: {
    id: 'spikeTrap',
    name: 'Floor Spike Trap',
    shortName: 'Trap [B]',
    category: 'Deployable Defense',
    accentHex: '#F59E0B',
    description:
      'Spring-loaded steel spikes for defending escalators, store doorways, and Day 7 Extraction.',
    effectLine: '45 DMG + 2.5s slow · 3 charges (max 4 active)',
    usageHint: 'Press [B] in live gameplay to place on the floor ahead of you',
    droppableKind: 'spike_trap',
  },
  cloth: {
    id: 'cloth',
    name: 'Cloth Bolts',
    shortName: 'Cloth',
    category: 'Crafting Material',
    accentHex: '#94A3B8',
    description: 'Clean fabric salvaged from Clothing, Bookstore, Mattress, and Lounge shelves.',
    effectLine: 'Used in Bandages, Medkits, Lures & Traps',
    usageHint: 'Spend in Field Crafting (right panel)',
    droppableKind: 'cloth',
  },
  scrap: {
    id: 'scrap',
    name: 'Metal Scrap',
    shortName: 'Scrap',
    category: 'Crafting Material',
    accentHex: '#94A3B8',
    description: 'Hardware fasteners and alloy plates from Hardware, Electronics, Rats, and Zombies.',
    effectLine: 'Used in Medkits, Lures, Traps & [MK-II] Upgrades',
    usageHint: 'Spend in Field Crafting (right panel)',
    droppableKind: 'scrap',
  },
};

function renderStackIcon(id: StackableId, className = 'w-4 h-4') {
  switch (id) {
    case 'medkit':
      return <ShieldPlus className={`${className} text-emerald-400`} />;
    case 'bandage':
      return <Bandage className={`${className} text-emerald-400`} />;
    case 'food':
      return <Utensils className={`${className} text-emerald-300`} />;
    case 'reviveKit':
      return <HeartPulse className={`${className} text-emerald-400`} />;
    case 'noisemaker':
      return <BellRing className={`${className} text-amber-400`} />;
    case 'spikeTrap':
      return <ShieldAlert className={`${className} text-amber-400`} />;
    case 'cloth':
      return <Scissors className={`${className} text-slate-300`} />;
    case 'scrap':
      return <Wrench className={`${className} text-slate-300`} />;
  }
}

function renderRecipeIcon(id: CraftRecipeId) {
  switch (id) {
    case 'field_bandage':
      return <Bandage className="w-4 h-4 text-emerald-400 shrink-0" />;
    case 'trauma_medkit':
      return <ShieldPlus className="w-4 h-4 text-emerald-400 shrink-0" />;
    case 'noisemaker_lure':
      return <BellRing className="w-4 h-4 text-amber-400 shrink-0" />;
    case 'spike_trap':
      return <ShieldAlert className="w-4 h-4 text-amber-400 shrink-0" />;
    case 'reinforced_melee':
      return <Hammer className="w-4 h-4 text-amber-400 shrink-0" />;
  }
}

export function InventoryModal() {
  const status = useGameStore((s) => s.status);
  const isInventoryOpen = useGameStore((s) => s.isInventoryOpen);
  const setInventoryOpen = useGameStore((s) => s.setInventoryOpen);

  const selectedArchetype = useGameStore((s) => s.selectedArchetype);
  const slots = useGameStore((s) => s.slots);
  const activeSlot = useGameStore((s) => s.activeSlot);
  const backpack = useGameStore((s) => s.backpack);
  const maxBackpackSlots = useGameStore((s) => s.maxBackpackSlots);
  const squadMembers = useGameStore((s) => s.squadMembers);

  const foodCount = useGameStore((s) => s.foodCount);
  const bandageCount = useGameStore((s) => s.bandageCount);
  const medkitCount = useGameStore((s) => s.medkitCount);
  const reviveKitCount = useGameStore((s) => s.reviveKitCount);
  const noisemakerCount = useGameStore((s) => s.noisemakerCount);
  const spikeTrapCount = useGameStore((s) => s.spikeTrapCount);
  const clothCount = useGameStore((s) => s.clothCount);
  const scrapCount = useGameStore((s) => s.scrapCount);
  const hp = useGameStore((s) => s.hp);
  const maxHp = useGameStore((s) => s.maxHp);

  const equipFromBackpack = useGameStore((s) => s.equipFromBackpack);
  const dropFromBackpack = useGameStore((s) => s.dropFromBackpack);
  const moveHotbarToBackpack = useGameStore((s) => s.moveHotbarToBackpack);
  const swapHotbarSlots = useGameStore((s) => s.swapHotbarSlots);
  const dropFromHotbar = useGameStore((s) => s.dropFromHotbar);
  const consumeFood = useGameStore((s) => s.consumeFood);
  const consumeBandage = useGameStore((s) => s.consumeBandage);
  const consumeMedkit = useGameStore((s) => s.consumeMedkit);
  const dropStackableItem = useGameStore((s) => s.dropStackableItem);
  const craftRecipe = useGameStore((s) => s.craftRecipe);
  const giveBandagesToAlly = useGameStore((s) => s.giveBandagesToAlly);
  const giveFoodToAlly = useGameStore((s) => s.giveFoodToAlly);

  const [selected, setSelected] = useState<InspectedTarget | null>(null);
  const [hovered, setHovered] = useState<InspectedTarget | null>(null);
  const [dragPayload, setDragPayload] = useState<DragPayload | null>(null);
  const [dragOverHotbar, setDragOverHotbar] = useState<0 | 1 | 2 | null>(null);
  const [dragOverBag, setDragOverBag] = useState(false);

  useEffect(() => {
    if (!isInventoryOpen) {
      setSelected(null);
      setHovered(null);
      setDragPayload(null);
      setDragOverHotbar(null);
      setDragOverBag(false);
      return;
    }
    if (slots[activeSlot]) {
      setSelected({ kind: 'hotbar', slotIdx: activeSlot });
    } else if (backpack.length > 0) {
      setSelected({ kind: 'backpack', uid: backpack[0].uid });
    } else {
      setSelected({ kind: 'stack', id: 'bandage' });
    }
  }, [isInventoryOpen]);

  if (status !== 'playing' || !isInventoryOpen) return null;

  const arch = ARCHETYPES[selectedArchetype];
  const activeWeapon = slots[activeSlot];
  const activeDef = activeWeapon ? WEAPONS[activeWeapon.id] : null;
  const activeSpeedPct = Math.round(
    getEffectiveWeaponMoveSpeed(activeDef?.moveSpeedMult ?? 1, arch) * 100
  );
  const isBackpackFull = backpack.length >= maxBackpackSlots;
  const coreSquad = squadMembers.filter((m) => m.isCore);

  const stackCounts: Record<StackableId, number> = {
    medkit: medkitCount,
    bandage: bandageCount,
    food: foodCount,
    reviveKit: reviveKitCount,
    noisemaker: noisemakerCount,
    spikeTrap: spikeTrapCount,
    cloth: clothCount,
    scrap: scrapCount,
  };

  // Stackable tiles displayed in the 4-column grid WITHOUT eating weapon slots
  const visibleStackTiles: StackableId[] = (
    [
      'medkit',
      'bandage',
      'food',
      'reviveKit',
      'noisemaker',
      'spikeTrap',
      'cloth',
      'scrap',
    ] as StackableId[]
  ).filter((id) => {
    if (id === 'cloth' || id === 'scrap') return true; // Always show crafting material counters in grid
    return stackCounts[id] > 0;
  });

  // Resolve inspected target (hover previews immediately; click locks for actions)
  const effectiveTarget = hovered ?? selected;

  let inspectedWeapon: WeaponInstance | null = null;
  let inspectedHotbarIdx: 0 | 1 | 2 | null = null;
  let inspectedBpUid: string | null = null;
  let inspectedStackId: StackableId | null = null;

  if (effectiveTarget?.kind === 'hotbar') {
    const found = slots[effectiveTarget.slotIdx];
    if (found) {
      inspectedWeapon = found;
      inspectedHotbarIdx = effectiveTarget.slotIdx;
    }
  } else if (effectiveTarget?.kind === 'backpack') {
    const found = backpack.find((b) => b.uid === effectiveTarget.uid);
    if (found) {
      inspectedWeapon = found.weapon;
      inspectedBpUid = found.uid;
    }
  } else if (effectiveTarget?.kind === 'stack') {
    inspectedStackId = effectiveTarget.id;
  }

  // Fallback to selected item if hovered item no longer exists
  if (!inspectedWeapon && !inspectedStackId && selected) {
    if (selected.kind === 'hotbar' && slots[selected.slotIdx]) {
      inspectedWeapon = slots[selected.slotIdx];
      inspectedHotbarIdx = selected.slotIdx;
    } else if (selected.kind === 'backpack') {
      const found = backpack.find((b) => b.uid === selected.uid);
      if (found) {
        inspectedWeapon = found.weapon;
        inspectedBpUid = found.uid;
      }
    } else if (selected.kind === 'stack') {
      inspectedStackId = selected.id;
    }
  }

  const inspectedWeaponDef = inspectedWeapon ? WEAPONS[inspectedWeapon.id] : null;
  const inspectedStackMeta = inspectedStackId ? STACKABLE_META[inspectedStackId] : null;

  // Drag-and-drop handlers (Backpack <-> Hotbar & Hotbar <-> Hotbar)
  const handleStartDrag = (e: DragEvent, payload: DragPayload) => {
    setDragPayload(payload);
    e.dataTransfer.effectAllowed = 'move';
    try {
      e.dataTransfer.setData('text/plain', JSON.stringify(payload));
    } catch {
      // ignore sandboxed dataTransfer restrictions
    }
  };

  const handleEndDrag = () => {
    setDragPayload(null);
    setDragOverHotbar(null);
    setDragOverBag(false);
  };

  const handleDropOnHotbar = (e: DragEvent, targetSlotIdx: 0 | 1 | 2) => {
    e.preventDefault();
    let payload = dragPayload;
    if (!payload) {
      try {
        const raw = e.dataTransfer.getData('text/plain');
        if (raw) payload = JSON.parse(raw) as DragPayload;
      } catch {
        payload = null;
      }
    }
    if (payload) {
      if (payload.from === 'backpack') {
        equipFromBackpack(payload.uid, targetSlotIdx);
        playLootChime();
        setSelected({ kind: 'hotbar', slotIdx: targetSlotIdx });
      } else if (payload.from === 'hotbar' && payload.slotIdx !== targetSlotIdx) {
        swapHotbarSlots(payload.slotIdx, targetSlotIdx);
        playLootChime();
        setSelected({ kind: 'hotbar', slotIdx: targetSlotIdx });
      }
    }
    handleEndDrag();
  };

  const handleDropOnBag = (e: DragEvent) => {
    e.preventDefault();
    let payload = dragPayload;
    if (!payload) {
      try {
        const raw = e.dataTransfer.getData('text/plain');
        if (raw) payload = JSON.parse(raw) as DragPayload;
      } catch {
        payload = null;
      }
    }
    if (payload && payload.from === 'hotbar') {
      if (moveHotbarToBackpack(payload.slotIdx)) {
        playLootChime();
        setSelected(null);
      }
    }
    handleEndDrag();
  };

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-3 sm:p-5 bg-[#07090D]/74 backdrop-blur-[10px] select-none">
      <div className="w-full max-w-6xl max-h-[92vh] flex flex-col rounded-2xl tactical-glass-modal shadow-[0_28px_80px_rgba(0,0,0,0.82)] overflow-hidden">
        {/* Top Modal Header */}
        <div className="flex items-center justify-between gap-3 px-5 py-3.5 border-b border-white/12 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <Backpack className="w-5 h-5 text-amber-400 shrink-0" />
            <h2 className="font-display text-xl font-extrabold uppercase tracking-wider text-white truncate">
              Tactical Inventory & Field Crafting
            </h2>
            <span className="hidden sm:inline text-white/20" aria-hidden="true">
              |
            </span>
            <span className="hidden sm:inline font-mono-num text-xs text-slate-300">
              {arch.name} ·{' '}
              <span className={activeSpeedPct < 100 ? 'text-amber-300 font-bold' : 'text-emerald-400 font-bold'}>
                {activeSpeedPct}% SPD
              </span>
            </span>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <div className="hidden md:flex items-center gap-2.5 text-xs font-mono-num px-2.5 py-1 rounded-lg bg-[#090C11] border border-white/10">
              <span className="inline-flex items-center gap-1 text-slate-300">
                <Scissors className="w-3.5 h-3.5 text-slate-400" />
                Cloth <strong className="text-white">{clothCount}</strong>
              </span>
              <span className="text-white/15">|</span>
              <span className="inline-flex items-center gap-1 text-slate-300">
                <Wrench className="w-3.5 h-3.5 text-slate-400" />
                Scrap <strong className="text-white">{scrapCount}</strong>
              </span>
            </div>

            <button
              type="button"
              onClick={() => setInventoryOpen(false)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/6 hover:bg-white/14 border border-white/12 text-xs font-mono-num font-bold text-slate-200 hover:text-white transition-colors cursor-pointer"
            >
              <span>CLOSE [TAB / I]</span>
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* 3-Column Tactical Body */}
        <div className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-white/10 flex-1 min-h-0 overflow-y-auto lg:overflow-hidden">
          {/* LEFT COLUMN (3 cols): Equipped Hotbar [1–3] + Dynamic Core Squad Quick-Give */}
          <div className="lg:col-span-3 flex flex-col gap-4 p-4 lg:overflow-y-auto min-h-0">
            {/* Equipped Hotbar */}
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <span className="font-display text-xs font-extrabold uppercase tracking-[0.14em] text-slate-300">
                  Equipped Hotbar
                </span>
                <span className="font-mono-num text-[10px] text-slate-500">Drag or Click</span>
              </div>

              <div className="flex flex-col gap-2">
                {([0, 1, 2] as const).map((idx) => {
                  const inst = slots[idx];
                  const def = inst ? WEAPONS[inst.id] : null;
                  const isSelected = selected?.kind === 'hotbar' && selected.slotIdx === idx;
                  const isActive = activeSlot === idx;
                  const isDropTarget = dragOverHotbar === idx;
                  const slotSpd = def
                    ? Math.round(getEffectiveWeaponMoveSpeed(def.moveSpeedMult, arch) * 100)
                    : 100;

                  return (
                    <div
                      key={idx}
                      draggable={Boolean(inst)}
                      onDragStart={(e) => inst && handleStartDrag(e, { from: 'hotbar', slotIdx: idx })}
                      onDragEnd={handleEndDrag}
                      onDragOver={(e) => {
                        e.preventDefault();
                        setDragOverHotbar(idx);
                      }}
                      onDragLeave={() => setDragOverHotbar((prev) => (prev === idx ? null : prev))}
                      onDrop={(e) => handleDropOnHotbar(e, idx)}
                      onMouseEnter={() => inst && setHovered({ kind: 'hotbar', slotIdx: idx })}
                      onMouseLeave={() => setHovered(null)}
                      onClick={() => {
                        if (selected?.kind === 'backpack') {
                          equipFromBackpack(selected.uid, idx);
                          playLootChime();
                          setSelected({ kind: 'hotbar', slotIdx: idx });
                        } else if (inst) {
                          setSelected({ kind: 'hotbar', slotIdx: idx });
                        }
                      }}
                      className={`relative rounded-xl border p-2.5 transition-all ${
                        inst || selected?.kind === 'backpack' ? 'cursor-pointer' : 'cursor-default'
                      } ${
                        isDropTarget
                          ? 'bg-amber-500/20 border-amber-400 shadow-[0_0_0_1px_rgba(245,158,11,0.6)]'
                          : isSelected
                            ? 'bg-[#171C26] border-amber-400 shadow-[0_0_0_1px_rgba(245,158,11,0.35)]'
                            : isActive
                              ? 'bg-[#121720] border-white/25 hover:border-amber-400/60'
                              : 'bg-[#0B0E13]/85 border-white/10 hover:border-white/25'
                      }`}
                      style={{
                        borderLeftWidth: '3px',
                        borderLeftColor: inst ? '#F59E0B' : 'rgba(255,255,255,0.14)',
                      }}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono-num text-[10.5px] font-bold text-amber-400">
                          [{idx + 1}] {isActive ? 'ACTIVE' : 'SLOT'}
                        </span>
                        {def ? (
                          <span className="font-mono-num text-[10px] text-slate-400">
                            {slotSpd}% spd
                          </span>
                        ) : selected?.kind === 'backpack' ? (
                          <span className="font-mono-num text-[10px] text-amber-300">
                            Click to Equip
                          </span>
                        ) : null}
                      </div>

                      {def && inst ? (
                        <div className="mt-1 flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="font-display font-bold text-sm uppercase tracking-wide text-white truncate">
                                {getWeaponShortName(inst)}
                              </span>
                            </div>
                            <div className="font-mono-num text-[10.5px] text-slate-400">
                              {getWeaponDamage(inst)} dmg · {def.weightClass}
                            </div>
                          </div>
                          <span className="font-mono-num text-xs font-bold text-amber-300 shrink-0">
                            {def.kind === 'melee' ? '∞' : `${inst.ammo}/${inst.reserve}`}
                          </span>
                        </div>
                      ) : (
                        <div className="mt-2 font-mono-num text-[11px] text-slate-600">
                          {isDropTarget ? 'DROP TO EQUIP' : 'EMPTY SLOT'}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Dynamic Core Squad Quick-Give (Reads live Zustand squadMembers — never hardcoded) */}
            <div className="flex flex-col gap-2 pt-3 border-t border-white/10">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 font-display text-xs font-extrabold uppercase tracking-[0.14em] text-slate-300">
                  <Users className="w-3.5 h-3.5 text-amber-400" />
                  Core Squad Quick-Give
                </span>
                <span className="font-mono-num text-[10px] text-slate-400">
                  B:{bandageCount} · F:{foodCount}
                </span>
              </div>

              <div className="flex flex-col gap-2">
                {coreSquad.length === 0 ? (
                  <div className="p-3 rounded-xl bg-[#0B0E13]/75 border border-white/10 text-xs text-slate-500 text-center">
                    No active Core Squadmates.
                  </div>
                ) : (
                  coreSquad.map((member) => {
                    const mArch = member.archetypeId ? ARCHETYPES[member.archetypeId] : null;
                    const isAlive = member.status === 'alive';
                    const isDown = member.status === 'downed';
                    const isDead = member.status === 'dead';
                    const barPct = isDown
                      ? Math.max(0, Math.min(100, (member.bleedoutTime / BLEEDOUT_DURATION_SECONDS) * 100))
                      : isAlive
                        ? Math.max(0, Math.min(100, (member.hp / member.maxHp) * 100))
                        : 0;

                    return (
                      <div
                        key={member.id}
                        className={`p-2.5 rounded-xl border bg-[#0B0E13]/85 ${
                          isDown
                            ? 'border-red-500/45'
                            : isDead
                              ? 'border-white/8 opacity-55'
                              : 'border-white/10'
                        }`}
                        style={{
                          borderLeftWidth: '3px',
                          borderLeftColor: isDown ? '#EF4444' : isDead ? '#475569' : member.accentColor,
                        }}
                      >
                        <div className="flex items-center justify-between gap-1.5">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span className="font-display font-bold text-xs uppercase tracking-wide text-white truncate">
                              {member.name}
                            </span>
                            <span className="font-mono-num text-[9.5px] font-bold px-1 rounded bg-white/10 text-slate-300 shrink-0">
                              F{member.floor}
                            </span>
                          </div>
                          <span
                            className={`font-mono-num text-[10px] font-bold shrink-0 ${
                              isDown
                                ? 'text-red-400'
                                : isDead
                                  ? 'text-slate-500'
                                  : member.hp <= member.maxHp * 0.4
                                    ? 'text-red-400'
                                    : 'text-emerald-400'
                            }`}
                          >
                            {isDown
                              ? `DOWN ${Math.ceil(member.bleedoutTime)}s`
                              : isDead
                                ? 'OUT'
                                : `${Math.ceil(member.hp)}/${member.maxHp}`}
                          </span>
                        </div>

                        <div className="text-[10px] text-slate-400 truncate mt-0.5">
                          {mArch?.name ?? 'Squadmate'} · Hunger {Math.round(member.hunger)}%
                        </div>

                        <div className="w-full h-1.5 bg-black/60 rounded-full overflow-hidden mt-1.5">
                          <div
                            className="h-full transition-all duration-150"
                            style={{
                              width: `${barPct}%`,
                              backgroundColor: isDown
                                ? '#EF4444'
                                : member.hp <= member.maxHp * 0.35
                                  ? '#EF4444'
                                  : '#10B981',
                            }}
                          />
                        </div>

                        <div className="grid grid-cols-2 gap-1.5 mt-2">
                          <button
                            type="button"
                            disabled={!isAlive || bandageCount <= 0}
                            onClick={() => {
                              if (giveBandagesToAlly(member.id, 1)) playLootChime();
                            }}
                            className={`py-1 px-1.5 rounded-md font-mono-num text-[10px] font-bold border transition-colors ${
                              isAlive && bandageCount > 0
                                ? 'bg-emerald-500/18 hover:bg-emerald-500/32 border-emerald-400/40 text-emerald-200 cursor-pointer'
                                : 'bg-white/4 border-white/8 text-slate-600 cursor-not-allowed'
                            }`}
                          >
                            +Bandage
                          </button>
                          <button
                            type="button"
                            disabled={!isAlive || foodCount <= 0}
                            onClick={() => {
                              if (giveFoodToAlly(member.id, 1)) playLootChime();
                            }}
                            className={`py-1 px-1.5 rounded-md font-mono-num text-[10px] font-bold border transition-colors ${
                              isAlive && foodCount > 0
                                ? 'bg-amber-500/18 hover:bg-amber-500/32 border-amber-400/40 text-amber-200 cursor-pointer'
                                : 'bg-white/4 border-white/8 text-slate-600 cursor-not-allowed'
                            }`}
                          >
                            +Food
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              <div className="text-[10.5px] text-slate-500 leading-snug">
                Press <span className="font-mono-num text-slate-300">[T]</span> near allies for ammo
                sliders, weapon swaps & Recruits.
              </div>
            </div>
          </div>

          {/* CENTER COLUMN (5 cols): Dynamic 4-Column Backpack Grid (Stackables + Weapon Slots) */}
          <div
            className={`lg:col-span-5 flex flex-col gap-3 p-4 min-h-0 transition-colors ${
              dragOverBag ? 'bg-amber-500/8' : ''
            }`}
            onDragOver={(e) => {
              if (dragPayload?.from === 'hotbar') {
                e.preventDefault();
                setDragOverBag(true);
              }
            }}
            onDragLeave={() => setDragOverBag(false)}
            onDrop={handleDropOnBag}
          >
            {/* Grid Header */}
            <div className="flex items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-2">
                <span className="font-display text-xs font-extrabold uppercase tracking-[0.14em] text-slate-300">
                  Backpack Grid
                </span>
                <span
                  className={`font-mono-num text-[11px] font-bold px-2 py-0.5 rounded bg-[#090C11] border ${
                    isBackpackFull
                      ? 'border-amber-400/50 text-amber-300'
                      : 'border-white/10 text-slate-200'
                  }`}
                >
                  {backpack.length} / {maxBackpackSlots} WEAPONS
                </span>
              </div>

              <div className="flex items-center gap-1.5 font-mono-num text-[10.5px]">
                <span className="text-slate-400">{activeDef?.weightClass ?? 'Light'}</span>
                <span
                  className={`font-bold ${
                    activeSpeedPct < 100 ? 'text-amber-300' : 'text-emerald-400'
                  }`}
                >
                  {activeSpeedPct}% Spd
                </span>
              </div>
            </div>

            {/* Color Legend Strip */}
            <div className="flex items-center justify-between text-[10px] font-mono-num text-slate-400 shrink-0">
              <div className="flex items-center gap-3">
                <span className="inline-flex items-center gap-1">
                  <span className="w-2 h-2 rounded-xs bg-emerald-400" />
                  Meds / Food
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="w-2 h-2 rounded-xs bg-amber-400" />
                  Weapons / Lures
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="w-2 h-2 rounded-xs bg-slate-400" />
                  Materials
                </span>
              </div>
              <span className="text-slate-500 hidden sm:inline">Stacks don't use weapon slots</span>
            </div>

            {/* 4-Column Unified Scrollable Tile Grid */}
            <div className="grid grid-cols-4 gap-2 overflow-y-auto pr-1 flex-1 content-start max-h-[380px] lg:max-h-[430px]">
              {/* 1. Stackable Supplies & Crafting Materials (zero weapon slot cost) */}
              {visibleStackTiles.map((id) => {
                const meta = STACKABLE_META[id];
                const count = stackCounts[id];
                const isSelected = selected?.kind === 'stack' && selected.id === id;
                const isZero = count <= 0;

                return (
                  <button
                    key={`stack-${id}`}
                    type="button"
                    onMouseEnter={() => setHovered({ kind: 'stack', id })}
                    onMouseLeave={() => setHovered(null)}
                    onClick={() => setSelected({ kind: 'stack', id })}
                    className={`relative h-[78px] rounded-xl border p-2 text-left flex flex-col justify-between transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-[#171C26] border-amber-400 shadow-[0_0_0_1px_rgba(245,158,11,0.35)]'
                        : isZero
                          ? 'bg-[#0A0D12]/60 border-white/8 opacity-55 hover:opacity-85 hover:border-white/20'
                          : 'bg-[#10151E]/95 border-white/12 hover:border-white/30'
                    }`}
                    style={{
                      borderLeftWidth: '3px',
                      borderLeftColor: meta.accentHex,
                    }}
                  >
                    <div className="flex items-center justify-between gap-1">
                      {renderStackIcon(id, 'w-3.5 h-3.5')}
                      <span className="font-mono-num text-[9px] uppercase text-slate-500">
                        {id === 'cloth' || id === 'scrap'
                          ? 'MAT'
                          : id === 'noisemaker' || id === 'spikeTrap'
                            ? 'TAC'
                            : 'SUP'}
                      </span>
                    </div>

                    <div className="font-display font-bold text-xs uppercase tracking-wide text-white truncate leading-tight">
                      {meta.shortName}
                    </div>

                    <div className="flex items-center justify-between">
                      <span className="text-[9.5px] font-mono-num text-slate-500 truncate">
                        {id === 'medkit'
                          ? '+75HP'
                          : id === 'bandage'
                            ? '+35HP'
                            : id === 'food'
                              ? '+35HGR'
                              : id === 'reviveKit'
                                ? 'POOL'
                                : id === 'noisemaker'
                                  ? '6s'
                                  : id === 'spikeTrap'
                                    ? '3x45D'
                                    : 'CRAFT'}
                      </span>
                      <span
                        className={`font-mono-num text-[11px] font-bold ${
                          isZero
                            ? 'text-slate-600'
                            : id === 'noisemaker' || id === 'spikeTrap'
                              ? 'text-amber-300'
                              : id === 'cloth' || id === 'scrap'
                                ? 'text-slate-200'
                                : 'text-emerald-300'
                        }`}
                      >
                        x{count}
                      </span>
                    </div>
                  </button>
                );
              })}

              {/* 2. Dynamic Weapon Storage Slots (exact maxBackpackSlots: 12 or 36 for Scavenger) */}
              {Array.from({ length: maxBackpackSlots }).map((_, idx) => {
                const item = backpack[idx];
                if (!item) {
                  return (
                    <div
                      key={`empty-slot-${idx}`}
                      className="h-[78px] rounded-xl border border-dashed border-white/10 bg-[#0A0D12]/45 flex flex-col items-center justify-center gap-0.5"
                    >
                      <span className="font-mono-num text-[10px] text-slate-600">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      <span className="font-mono-num text-[8.5px] uppercase text-slate-700">
                        EMPTY
                      </span>
                    </div>
                  );
                }

                const def = WEAPONS[item.weapon.id];
                const isSelected = selected?.kind === 'backpack' && selected.uid === item.uid;
                const dmg = getWeaponDamage(item.weapon);

                return (
                  <button
                    key={item.uid}
                    type="button"
                    draggable
                    onDragStart={(e) => handleStartDrag(e, { from: 'backpack', uid: item.uid })}
                    onDragEnd={handleEndDrag}
                    onMouseEnter={() => setHovered({ kind: 'backpack', uid: item.uid })}
                    onMouseLeave={() => setHovered(null)}
                    onClick={() => setSelected({ kind: 'backpack', uid: item.uid })}
                    className={`relative h-[78px] rounded-xl border p-2 text-left flex flex-col justify-between transition-colors cursor-grab active:cursor-grabbing ${
                      isSelected
                        ? 'bg-[#171C26] border-amber-400 shadow-[0_0_0_1px_rgba(245,158,11,0.35)]'
                        : 'bg-[#10151E]/95 border-white/12 hover:border-amber-400/50'
                    }`}
                    style={{
                      borderLeftWidth: '3px',
                      borderLeftColor: '#F59E0B',
                    }}
                  >
                    <div className="flex items-center justify-between gap-1">
                      {def.kind === 'melee' ? (
                        <Swords className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                      ) : (
                        <Crosshair className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                      )}
                      {item.weapon.upgradedMk2 ? (
                        <span className="font-mono-num text-[8.5px] font-bold px-1 rounded bg-amber-500/25 text-amber-300 border border-amber-400/40">
                          MK-II
                        </span>
                      ) : (
                        <span className="font-mono-num text-[9px] text-slate-500">
                          {dmg}D
                        </span>
                      )}
                    </div>

                    <div className="font-display font-bold text-xs uppercase tracking-wide text-white truncate leading-tight">
                      {def.shortName}
                    </div>

                    <div className="flex items-center justify-between gap-1">
                      <span className="font-mono-num text-[9.5px] text-slate-400 truncate">
                        {def.weightClass}
                      </span>
                      <span className="font-mono-num text-[10.5px] font-bold text-amber-300 shrink-0">
                        {def.kind === 'melee'
                          ? '∞'
                          : `${item.weapon.ammo}/${item.weapon.reserve}`}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* RIGHT COLUMN (4 cols): Field Crafting */}
          <div className="lg:col-span-4 flex flex-col gap-3 p-4 min-h-0">
            <div className="flex items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-amber-400" />
                <span className="font-display text-xs font-extrabold uppercase tracking-[0.14em] text-slate-300">
                  Field Crafting
                </span>
              </div>
              <div className="flex items-center gap-2 font-mono-num text-[11px]">
                <span className="text-slate-300">
                  Cloth <strong className="text-white">{clothCount}</strong>
                </span>
                <span className="text-white/15">·</span>
                <span className="text-slate-300">
                  Scrap <strong className="text-white">{scrapCount}</strong>
                </span>
              </div>
            </div>

            <div className="flex flex-col gap-2.5 overflow-y-auto pr-0.5 flex-1 max-h-[380px] lg:max-h-[430px]">
              {CRAFT_RECIPES.map((recipe) => {
                const hasCloth = clothCount >= recipe.clothCost;
                const hasScrap = scrapCount >= recipe.scrapCost;
                let eligible = hasCloth && hasScrap;
                let statusHint = '';

                if (recipe.id === 'reinforced_melee') {
                  if (!activeWeapon || !activeDef || activeDef.kind !== 'melee') {
                    eligible = false;
                    statusHint = 'Equip a melee weapon in your active slot';
                  } else if (activeWeapon.upgradedMk2) {
                    eligible = false;
                    statusHint = `${activeDef.shortName} is already [MK-II]`;
                  } else {
                    statusHint = `Upgrades: ${activeDef.name} → ${Math.round(activeDef.damage * 1.25)} DMG`;
                  }
                }

                return (
                  <div
                    key={recipe.id}
                    className={`p-3 rounded-xl border flex flex-col gap-2 transition-colors ${
                      eligible
                        ? 'bg-[#111620]/95 border-white/16 hover:border-amber-400/45'
                        : 'bg-[#0A0D12]/80 border-white/8'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-start gap-2 min-w-0">
                        <div className="mt-0.5">{renderRecipeIcon(recipe.id)}</div>
                        <div className="min-w-0">
                          <div className="font-display font-bold text-sm uppercase tracking-wide text-white leading-tight">
                            {recipe.name}
                          </div>
                          <div className="text-[11px] text-slate-400 leading-snug mt-0.5">
                            {recipe.description}
                          </div>
                        </div>
                      </div>
                      <span className="font-mono-num text-[10px] font-bold text-emerald-300 bg-emerald-500/12 border border-emerald-400/25 px-1.5 py-0.5 rounded shrink-0">
                        {recipe.outputLabel}
                      </span>
                    </div>

                    {statusHint && (
                      <div
                        className={`text-[10.5px] font-mono-num ${
                          activeWeapon && activeDef?.kind === 'melee' && !activeWeapon.upgradedMk2
                            ? 'text-amber-300'
                            : 'text-slate-500'
                        }`}
                      >
                        {statusHint}
                      </div>
                    )}

                    <div className="flex items-center justify-between gap-2 pt-1 border-t border-white/8">
                      <div className="flex items-center gap-2 flex-wrap font-mono-num text-[11px]">
                        {recipe.clothCost > 0 && (
                          <span
                            className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#080A0F] border ${
                              hasCloth
                                ? 'border-emerald-400/35 text-emerald-300'
                                : 'border-red-500/35 text-red-400'
                            }`}
                          >
                            <Scissors className="w-3 h-3" />
                            {clothCount}/{recipe.clothCost} Cloth
                          </span>
                        )}
                        {recipe.scrapCost > 0 && (
                          <span
                            className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#080A0F] border ${
                              hasScrap
                                ? 'border-emerald-400/35 text-emerald-300'
                                : 'border-red-500/35 text-red-400'
                            }`}
                          >
                            <Wrench className="w-3 h-3" />
                            {scrapCount}/{recipe.scrapCost} Scrap
                          </span>
                        )}
                      </div>

                      <button
                        type="button"
                        disabled={!eligible}
                        onClick={() => {
                          if (craftRecipe(recipe.id)) {
                            playCraftSuccess();
                          }
                        }}
                        className={`px-3.5 py-1.5 rounded-lg font-display font-extrabold uppercase tracking-wider text-xs transition-colors shrink-0 ${
                          eligible
                            ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 cursor-pointer shadow-[0_0_16px_rgba(245,158,11,0.22)]'
                            : 'bg-white/6 text-slate-500 border border-white/8 cursor-not-allowed'
                        }`}
                      >
                        Craft
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="text-[10.5px] text-slate-400 leading-snug pt-2 border-t border-white/10 shrink-0">
              <strong className="text-slate-200">Scavenge Tip:</strong> Clothing, Bookstore & Mattress
              shelves drop <span className="text-white font-semibold">Cloth</span>; Hardware,
              Electronics, Rats & Zombies drop <span className="text-white font-semibold">Scrap</span>.
            </div>
          </div>
        </div>

        {/* BOTTOM ITEM INSPECTOR FOOTER */}
        <div className="px-5 py-3.5 border-t border-white/12 bg-[#080B10]/95 shrink-0">
          {inspectedWeapon && inspectedWeaponDef ? (
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
              {/* Name & Description */}
              <div className="flex items-start gap-3 min-w-0 flex-1">
                <div className="w-10 h-10 rounded-xl bg-amber-500/12 border border-amber-400/35 flex items-center justify-center shrink-0">
                  {inspectedWeaponDef.kind === 'melee' ? (
                    <Swords className="w-5 h-5 text-amber-400" />
                  ) : (
                    <Crosshair className="w-5 h-5 text-amber-400" />
                  )}
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="font-display text-base font-extrabold uppercase tracking-wide text-white leading-none">
                      {getWeaponDisplayName(inspectedWeapon)}
                    </h3>
                    {inspectedWeapon.upgradedMk2 && (
                      <span className="font-mono-num text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-500/20 border border-amber-400/45 text-amber-300">
                        +25% REINFORCED
                      </span>
                    )}
                    <span className="font-mono-num text-[10.5px] text-slate-400">
                      {inspectedWeaponDef.kind === 'melee' ? 'Unlimited Melee' : 'Ranged Firearm'} ·{' '}
                      {inspectedWeaponDef.weightClass}
                    </span>
                  </div>
                  <p className="text-xs text-slate-400 mt-1 line-clamp-1">
                    {inspectedWeaponDef.description}
                  </p>
                </div>
              </div>

              {/* Stat Pills */}
              <div className="flex items-center gap-3 font-mono-num text-xs shrink-0">
                <div className="px-2.5 py-1 rounded-lg bg-[#0E1219] border border-white/10">
                  <span className="text-[10px] text-slate-400 block leading-none">DMG</span>
                  <span
                    className={`font-bold ${
                      inspectedWeapon.upgradedMk2 ? 'text-amber-300' : 'text-white'
                    }`}
                  >
                    {getWeaponDamage(inspectedWeapon)}
                  </span>
                </div>
                <div className="px-2.5 py-1 rounded-lg bg-[#0E1219] border border-white/10">
                  <span className="text-[10px] text-slate-400 block leading-none">SPEED</span>
                  <span
                    className={`font-bold ${
                      getEffectiveWeaponMoveSpeed(inspectedWeaponDef.moveSpeedMult, arch) < 1
                        ? 'text-amber-300'
                        : 'text-emerald-400'
                    }`}
                  >
                    {Math.round(
                      getEffectiveWeaponMoveSpeed(inspectedWeaponDef.moveSpeedMult, arch) * 100
                    )}
                    %
                  </span>
                </div>
                <div className="px-2.5 py-1 rounded-lg bg-[#0E1219] border border-white/10">
                  <span className="text-[10px] text-slate-400 block leading-none">NOISE</span>
                  <span className="font-bold text-slate-200">{inspectedWeaponDef.noiseRadius}m</span>
                </div>
                <div className="px-2.5 py-1 rounded-lg bg-[#0E1219] border border-white/10">
                  <span className="text-[10px] text-slate-400 block leading-none">AMMO</span>
                  <span className="font-bold text-amber-300">
                    {inspectedWeaponDef.kind === 'melee'
                      ? '∞'
                      : `${inspectedWeapon.ammo}/${inspectedWeapon.reserve}`}
                  </span>
                </div>
              </div>

              {/* 1-Click Actions */}
              <div className="flex items-center gap-1.5 shrink-0 flex-wrap">
                {inspectedBpUid ? (
                  <>
                    {([0, 1, 2] as const).map((slotIdx) => (
                      <button
                        key={slotIdx}
                        type="button"
                        onClick={() => {
                          equipFromBackpack(inspectedBpUid, slotIdx);
                          playLootChime();
                          setSelected({ kind: 'hotbar', slotIdx });
                        }}
                        className="px-2.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-extrabold uppercase tracking-wider text-xs transition-colors cursor-pointer"
                      >
                        Equip [{slotIdx + 1}]
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => {
                        dropFromBackpack(inspectedBpUid);
                        setSelected(null);
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-red-950/80 hover:bg-red-900/90 border border-red-500/35 text-red-200 text-xs font-semibold transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Drop
                    </button>
                  </>
                ) : (
                  inspectedHotbarIdx !== null && (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          if (moveHotbarToBackpack(inspectedHotbarIdx)) {
                            playLootChime();
                            setSelected(null);
                          }
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/8 hover:bg-white/16 border border-white/14 text-white text-xs font-semibold transition-colors cursor-pointer"
                      >
                        <ArrowDownToLine className="w-3.5 h-3.5" />
                        Store in Bag
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          dropFromHotbar(inspectedHotbarIdx);
                          setSelected(null);
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-red-950/80 hover:bg-red-900/90 border border-red-500/35 text-red-200 text-xs font-semibold transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        Drop
                      </button>
                    </>
                  )
                )}
              </div>
            </div>
          ) : inspectedStackMeta && inspectedStackId ? (
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div className="flex items-start gap-3 min-w-0 flex-1">
                <div
                  className="w-10 h-10 rounded-xl bg-[#0E1219] border flex items-center justify-center shrink-0"
                  style={{ borderColor: `${inspectedStackMeta.accentHex}55` }}
                >
                  {renderStackIcon(inspectedStackId, 'w-5 h-5')}
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="font-display text-base font-extrabold uppercase tracking-wide text-white leading-none">
                      {inspectedStackMeta.name}
                    </h3>
                    <span className="font-mono-num text-[10.5px] text-slate-400">
                      {inspectedStackMeta.category} · Owned x{stackCounts[inspectedStackId]}
                    </span>
                  </div>
                  <p className="text-xs text-slate-400 mt-1 line-clamp-1">
                    {inspectedStackMeta.description}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 font-mono-num text-xs shrink-0">
                <div className="px-2.5 py-1 rounded-lg bg-[#0E1219] border border-white/10">
                  <span className="text-[10px] text-slate-400 block leading-none">EFFECT</span>
                  <span className="font-bold text-emerald-300">{inspectedStackMeta.effectLine}</span>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0 flex-wrap">
                {inspectedStackId === 'food' && (
                  <button
                    type="button"
                    disabled={foodCount <= 0}
                    onClick={() => {
                      if (consumeFood()) playLootChime();
                    }}
                    className={`px-3.5 py-1.5 rounded-lg font-display font-extrabold uppercase tracking-wider text-xs transition-colors ${
                      foodCount > 0
                        ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 cursor-pointer'
                        : 'bg-white/6 text-slate-500 cursor-not-allowed'
                    }`}
                  >
                    Use [Z]
                  </button>
                )}

                {inspectedStackId === 'bandage' && (
                  <button
                    type="button"
                    disabled={bandageCount <= 0 || hp >= maxHp}
                    onClick={() => {
                      if (consumeBandage()) playLootChime();
                    }}
                    className={`px-3.5 py-1.5 rounded-lg font-display font-extrabold uppercase tracking-wider text-xs transition-colors ${
                      bandageCount > 0 && hp < maxHp
                        ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 cursor-pointer'
                        : 'bg-white/6 text-slate-500 cursor-not-allowed'
                    }`}
                  >
                    Use Bandage
                  </button>
                )}

                {inspectedStackId === 'medkit' && (
                  <button
                    type="button"
                    disabled={medkitCount <= 0 || hp >= maxHp}
                    onClick={() => {
                      if (consumeMedkit()) playLootChime();
                    }}
                    className={`px-3.5 py-1.5 rounded-lg font-display font-extrabold uppercase tracking-wider text-xs transition-colors ${
                      medkitCount > 0 && hp < maxHp
                        ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 cursor-pointer'
                        : 'bg-white/6 text-slate-500 cursor-not-allowed'
                    }`}
                  >
                    Use Medkit (+75 HP)
                  </button>
                )}

                {inspectedStackId === 'noisemaker' && (
                  <span className="text-[11px] font-mono-num text-amber-300 px-2.5 py-1.5 rounded-lg bg-amber-500/12 border border-amber-400/30">
                    Press [C] in world to throw
                  </span>
                )}

                {inspectedStackId === 'spikeTrap' && (
                  <span className="text-[11px] font-mono-num text-amber-300 px-2.5 py-1.5 rounded-lg bg-amber-500/12 border border-amber-400/30">
                    Press [B] in world to place on floor
                  </span>
                )}

                {inspectedStackId === 'reviveKit' && (
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-mono-num text-emerald-300 px-2.5 py-1.5 rounded-lg bg-emerald-500/12 border border-emerald-400/30">
                    <Cross className="w-3.5 h-3.5" />
                    Shared Squad Pool · Hold [E]
                  </span>
                )}

                {inspectedStackMeta.droppableKind && (
                  <button
                    type="button"
                    disabled={stackCounts[inspectedStackId] <= 0}
                    onClick={() => {
                      if (inspectedStackMeta.droppableKind) {
                        dropStackableItem(inspectedStackMeta.droppableKind);
                      }
                    }}
                    className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                      stackCounts[inspectedStackId] > 0
                        ? 'bg-red-950/80 hover:bg-red-900/90 border-red-500/35 text-red-200 cursor-pointer'
                        : 'bg-white/4 border-white/8 text-slate-600 cursor-not-allowed'
                    }`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Drop 1
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="flex items-center justify-between text-xs text-slate-400 py-1">
              <span className="inline-flex items-center gap-2">
                <Layers className="w-4 h-4 text-slate-500" />
                Hover or click any weapon, consumable, or material tile to inspect stats and quick actions.
              </span>
              <span className="font-mono-num text-[11px] text-slate-500">
                Auto-closes immediately if attacked
              </span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
