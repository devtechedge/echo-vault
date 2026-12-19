'use client';

import React, { useEffect, useState } from 'react';
import {
  Check,
  Crosshair,
  FileText,
  Lock,
  Shield,
  Sparkles,
  Unlock,
  Wrench,
  X,
  Zap,
} from 'lucide-react';
import {
  ATTACHMENTS,
  DIFFICULTIES,
  GADGETS,
  INTEL_LOGS,
  OPERATIONS,
  OPERATION_MAP,
  SKILL_NODES,
  WEAPON_LIST,
  computeEffectiveWeaponStats,
} from '@/lib/game/campaignData';
import {
  canUnlockAttachment,
  canUnlockGadget,
  canUnlockWeapon,
  getSkillUpgradeCost,
  isOperationUnlocked,
} from '@/lib/game/progression';
import { HubTab } from '@/lib/game/store';
import {
  AttachmentId,
  AttachmentSlot,
  DifficultyId,
  GadgetId,
  OperationId,
  PlayerProfile,
  SkillLevels,
  WEAPON_SPECS,
  WeaponId,
} from '@/lib/game/types';

interface OperationsHubProps {
  profile: PlayerProfile;
  selectedOpId: OperationId;
  activeTab: HubTab;
  onTabChange: (tab: HubTab) => void;
  onSelectOp: (opId: OperationId) => void;
  onDeploy: (opId: OperationId) => void;
  onSetDifficulty: (diff: DifficultyId) => void;
  onToggleShowcase: () => void;
  onUnlockWeapon: (weaponId: WeaponId) => void;
  onEquipWeapon: (slot: 'primary' | 'secondary', weaponId: WeaponId) => void;
  onUnlockAttachment: (attId: AttachmentId) => void;
  onEquipAttachment: (weaponId: WeaponId, slot: AttachmentSlot, attId: AttachmentId) => void;
  onUnlockGadget: (gadgetId: GadgetId) => void;
  onEquipGadget: (slotIdx: 0 | 1, gadgetId: GadgetId) => void;
  onUpgradeSkill: (skillId: keyof SkillLevels) => void;
  onClose: () => void;
}

const TABS: Array<{ id: HubTab; label: string }> = [
  { id: 'operations', label: 'Operations' },
  { id: 'armory', label: 'Armory' },
  { id: 'loadout', label: 'Loadout' },
  { id: 'skills', label: 'Skills' },
  { id: 'intel', label: 'Intel' },
];

const ATTACHMENT_SLOTS: Array<{ id: AttachmentSlot; label: string }> = [
  { id: 'muzzle', label: 'Muzzle' },
  { id: 'mag', label: 'Magazine' },
  { id: 'optic', label: 'Optic' },
  { id: 'core', label: 'Core' },
];

function StatBar({ label, value, max, display, color }: { label: string; value: number; max: number; display: string; color: string }) {
  const pct = Math.max(4, Math.min(100, (value / max) * 100));
  return (
    <div>
      <div className="flex justify-between font-mono text-[10px] text-[#9eb1c2]">
        <span className="uppercase">{label}</span>
        <span className="tabular-nums text-[#e6edf3]">{display}</span>
      </div>
      <div className="mt-0.5 h-1.5 w-full bg-[#1a242e]">
        <div className="h-full transition-all duration-150" style={{ width: `${pct}%`, backgroundColor: color }} />
      </div>
    </div>
  );
}

export const OperationsHub: React.FC<OperationsHubProps> = ({
  profile,
  selectedOpId,
  activeTab,
  onTabChange,
  onSelectOp,
  onDeploy,
  onSetDifficulty,
  onToggleShowcase,
  onUnlockWeapon,
  onEquipWeapon,
  onUnlockAttachment,
  onEquipAttachment,
  onUnlockGadget,
  onEquipGadget,
  onUpgradeSkill,
  onClose,
}) => {
  const [armoryWeapon, setArmoryWeapon] = useState<WeaponId>(profile.primaryWeapon);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [onClose]);

  const selectedOp = OPERATION_MAP[selectedOpId];
  const opUnlocked = isOperationUnlocked(profile, selectedOpId);
  const effectiveArmoryStats = computeEffectiveWeaponStats(
    armoryWeapon,
    profile.weaponConfigs[armoryWeapon],
    profile.skills
  );
  const armorySpec = WEAPON_SPECS[armoryWeapon];
  const armoryUnlocked =
    profile.showcaseUnlockAll || profile.unlockedWeapons.includes(armoryWeapon);

  const xpNext = profile.level * 350;
  const xpCurr = profile.xp % 350;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="ops-hub-title"
      className="fixed inset-0 z-50 flex flex-col bg-[#080d12]/94 text-[#e6edf3] safe-top safe-bottom safe-x"
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#2a3946] pb-3">
        <div className="flex items-center gap-3">
          <div>
            <h2
              id="ops-hub-title"
              className="font-display text-xl font-bold uppercase tracking-[0.12em] text-[#f2f6fa] sm:text-2xl"
            >
              Operations Hub
            </h2>
            <div className="mt-0.5 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 font-mono text-[11px] tabular-nums text-[#9eb1c2]">
              <span className="text-[#f1f5f9]">LVL {profile.level}</span>
              <span className="text-[#5c7082]">({xpCurr}/{xpNext} XP)</span>
              <span aria-hidden="true">·</span>
              <span className="text-[#fbbf24]">{profile.salvage} Salvage</span>
              <span aria-hidden="true">·</span>
              <span className="text-[#6ee7b7]">{profile.credits} Credits</span>
              <span aria-hidden="true">·</span>
              <span className="text-[#22d3ee]">
                {profile.intelIds.length}/{INTEL_LOGS.length} Intel
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            aria-pressed={profile.showcaseUnlockAll}
            onClick={onToggleShowcase}
            className={`inline-flex items-center gap-1.5 border px-2.5 py-1.5 font-mono text-[10px] uppercase tracking-wider cursor-pointer ${
              profile.showcaseUnlockAll
                ? 'border-[#a78bfa] bg-[#1e1730] text-[#ddd6fe]'
                : 'border-[#334454] bg-[#121a22] text-[#9eb1c2] hover:border-[#a78bfa]'
            }`}
          >
            <Unlock className="h-3 w-3" />
            Showcase All: {profile.showcaseUnlockAll ? 'On' : 'Off'}
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Operations Hub"
            className="flex h-9 w-9 items-center justify-center border border-[#334454] bg-[#121a22] text-[#cbd8e3] hover:border-[#f59e0b] hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="mt-3 flex gap-1 overflow-x-auto border-b border-[#23303c] pb-2">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            aria-pressed={activeTab === t.id}
            onClick={() => onTabChange(t.id)}
            className={`shrink-0 border px-3.5 py-1.5 font-display text-xs font-semibold uppercase tracking-[0.12em] cursor-pointer ${
              activeTab === t.id
                ? 'border-[#f59e0b] bg-[#2a2013] text-[#fbbf24]'
                : 'border-[#263542] bg-[#10171e] text-[#9db0c1] hover:border-[#4b6073] hover:text-white'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Scrollable Body */}
      <div className="mt-3 flex-1 overflow-y-auto pr-1">
        {activeTab === 'operations' && (
          <div className="grid gap-4 lg:grid-cols-[1.35fr_1fr]">
            <div className="grid gap-2.5 sm:grid-cols-2">
              {OPERATIONS.map((op) => {
                const unlocked = isOperationUnlocked(profile, op.id);
                const rec = profile.opRecords[op.id];
                const isSelected = op.id === selectedOpId;
                return (
                  <button
                    key={op.id}
                    type="button"
                    onClick={() => onSelectOp(op.id)}
                    className={`flex flex-col border p-3.5 text-left transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-[#141e27]'
                        : 'bg-[#0e151c] hover:bg-[#121b24]'
                    }`}
                    style={{
                      borderTopColor: isSelected ? op.palette.accentHex : '#2a3946',
                      borderRightColor: isSelected ? op.palette.accentHex : '#2a3946',
                      borderBottomColor: isSelected ? op.palette.accentHex : '#2a3946',
                      borderLeftWidth: 3,
                      borderLeftColor: op.palette.accentHex,
                    }}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span
                        className="font-mono text-[10px] font-semibold uppercase tracking-[0.18em]"
                        style={{ color: op.palette.accentHex }}
                      >
                        {op.code} · {op.estimatedMinutes}
                      </span>
                      {unlocked ? (
                        rec?.completed ? (
                          <span className="inline-flex items-center gap-1 font-mono text-[10px] uppercase text-[#6ee7b7]">
                            <Check className="h-3 w-3" /> {rec.bestRank}
                          </span>
                        ) : (
                          <span className="font-mono text-[10px] uppercase text-[#9fb2c4]">Ready</span>
                        )
                      ) : (
                        <span className="inline-flex items-center gap-1 font-mono text-[10px] uppercase text-[#7b8e9f]">
                          <Lock className="h-3 w-3" /> Locked
                        </span>
                      )}
                    </div>
                    <div className="mt-1 font-display text-lg font-bold uppercase tracking-[0.06em] text-[#f2f6fa]">
                      {op.name}
                    </div>
                    <div className="mt-0.5 text-[11px] text-[#9eb1c2]">{op.environmentTag}</div>
                    {op.bossName && (
                      <div className="mt-1.5 font-mono text-[10px] uppercase text-[#f87171]">
                        Target: {op.bossName}
                      </div>
                    )}
                    {rec && (
                      <div className="mt-2 border-t border-[#22303c] pt-1.5 font-mono text-[10px] tabular-nums text-[#8ea2b3]">
                        Best {rec.bestScore} PTS · {rec.bestAccuracy}% Acc · {rec.intelFound}/2 Intel
                      </div>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Selected Op Detail + Difficulty */}
            <div className="flex flex-col border border-[#2a3946] bg-[#10171e] p-4">
              <div
                className="font-mono text-[10px] uppercase tracking-[0.2em]"
                style={{ color: selectedOp.palette.accentHex }}
              >
                {selectedOp.code} · {selectedOp.subtitle}
              </div>
              <h3 className="mt-1 font-display text-2xl font-bold uppercase tracking-[0.06em] text-[#f2f6fa]">
                {selectedOp.name}
              </h3>
              <p className="mt-2 text-xs leading-relaxed text-[#bccbd8]">{selectedOp.briefing}</p>

              <div className="mt-3 space-y-1.5 border-t border-[#23303c] pt-3">
                <div className="font-mono text-[10px] uppercase tracking-wider text-[#8ea2b3]">
                  Tactical Notes
                </div>
                {selectedOp.tacticalNotes.map((note, idx) => (
                  <div key={idx} className="text-xs text-[#cbd8e3]">
                    <span className="mr-1.5 font-mono text-[#f59e0b]">0{idx + 1}.</span>
                    {note}
                  </div>
                ))}
              </div>

              <div className="mt-3 border-t border-[#23303c] pt-3">
                <div className="mb-1.5 font-mono text-[10px] uppercase tracking-wider text-[#8ea2b3]">
                  Difficulty
                </div>
                <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
                  {DIFFICULTIES.map((d) => (
                    <button
                      key={d.id}
                      type="button"
                      aria-pressed={profile.difficulty === d.id}
                      onClick={() => onSetDifficulty(d.id)}
                      className={`border py-1.5 font-mono text-[10px] uppercase cursor-pointer ${
                        profile.difficulty === d.id
                          ? 'border-[#22d3ee] bg-[#10252f] text-[#22d3ee]'
                          : 'border-[#2a3946] bg-[#141d25] text-[#9eb1c2]'
                      }`}
                    >
                      {d.name}
                    </button>
                  ))}
                </div>
              </div>

              <div className="mt-3 flex flex-wrap gap-3 font-mono text-[10px] text-[#9eb1c2]">
                <span>Base Reward:</span>
                <span className="text-[#fbbf24]">+{selectedOp.baseRewardSalvage} Salvage</span>
                <span className="text-[#6ee7b7]">+{selectedOp.baseRewardCredits} Credits</span>
                <span className="text-[#22d3ee]">+{selectedOp.baseRewardXp} XP</span>
              </div>

              <button
                type="button"
                disabled={!opUnlocked}
                onClick={() => onDeploy(selectedOp.id)}
                className={`mt-4 w-full border py-3 font-display text-sm font-bold uppercase tracking-[0.16em] ${
                  opUnlocked
                    ? 'border-[#fbbf24] bg-[#f59e0b] text-[#0e1419] hover:bg-[#fbbf24] cursor-pointer'
                    : 'border-[#334454] bg-[#1a222a] text-[#6d8091] cursor-not-allowed'
                }`}
              >
                {opUnlocked ? `Deploy ${selectedOp.code}` : 'Complete Previous Operation'}
              </button>
            </div>
          </div>
        )}

        {activeTab === 'armory' && (
          <div className="grid gap-4 lg:grid-cols-[260px_1fr]">
            <div className="flex flex-col gap-1.5">
              {WEAPON_LIST.map((wId) => {
                const spec = WEAPON_SPECS[wId];
                const unlocked = profile.showcaseUnlockAll || profile.unlockedWeapons.includes(wId);
                const isPrimary = profile.primaryWeapon === wId;
                const isSecondary = profile.secondaryWeapon === wId;
                const selected = armoryWeapon === wId;
                return (
                  <button
                    key={wId}
                    type="button"
                    onClick={() => setArmoryWeapon(wId)}
                    className={`border p-2.5 text-left cursor-pointer ${
                      selected
                        ? 'border-[#f59e0b] bg-[#18212a]'
                        : 'border-[#263542] bg-[#10171e] hover:border-[#4b6073]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-display text-sm font-bold uppercase text-[#f2f6fa]">
                        {spec.shortName}
                      </span>
                      <span className="font-mono text-[9px] uppercase text-[#9eb1c2]">
                        {spec.fireMode}
                      </span>
                    </div>
                    <div className="mt-0.5 flex items-center justify-between font-mono text-[10px]">
                      <span className="text-[#8ea2b3]">{spec.role}</span>
                      {isPrimary ? (
                        <span className="text-[#6ee7b7]">S1</span>
                      ) : isSecondary ? (
                        <span className="text-[#22d3ee]">S2</span>
                      ) : !unlocked ? (
                        <Lock className="h-3 w-3 text-[#7b8e9f]" />
                      ) : null}
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="border border-[#2a3946] bg-[#10171e] p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="font-mono text-[10px] uppercase tracking-wider text-[#f59e0b]">
                    {armorySpec.role}
                  </div>
                  <h3 className="font-display text-2xl font-bold uppercase text-[#f2f6fa]">
                    {armorySpec.name}
                  </h3>
                  <p className="mt-1 max-w-xl text-xs text-[#bccbd8]">{armorySpec.description}</p>
                </div>

                <div className="flex flex-wrap gap-2">
                  {armoryUnlocked ? (
                    <>
                      <button
                        type="button"
                        onClick={() => onEquipWeapon('primary', armoryWeapon)}
                        className={`border px-3 py-1.5 font-mono text-[10px] uppercase cursor-pointer ${
                          profile.primaryWeapon === armoryWeapon
                            ? 'border-[#6ee7b7] bg-[#102624] text-[#6ee7b7]'
                            : 'border-[#334454] bg-[#151e26] text-[#dce6f0] hover:border-[#6ee7b7]'
                        }`}
                      >
                        {profile.primaryWeapon === armoryWeapon ? 'Primary Equipped' : 'Equip Primary'}
                      </button>
                      <button
                        type="button"
                        onClick={() => onEquipWeapon('secondary', armoryWeapon)}
                        className={`border px-3 py-1.5 font-mono text-[10px] uppercase cursor-pointer ${
                          profile.secondaryWeapon === armoryWeapon
                            ? 'border-[#22d3ee] bg-[#10232b] text-[#22d3ee]'
                            : 'border-[#334454] bg-[#151e26] text-[#dce6f0] hover:border-[#22d3ee]'
                        }`}
                      >
                        {profile.secondaryWeapon === armoryWeapon ? 'Secondary Equipped' : 'Equip Secondary'}
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      disabled={!canUnlockWeapon(profile, armoryWeapon)}
                      onClick={() => onUnlockWeapon(armoryWeapon)}
                      className={`border px-3.5 py-2 font-mono text-[11px] uppercase ${
                        canUnlockWeapon(profile, armoryWeapon)
                          ? 'border-[#fbbf24] bg-[#f59e0b] text-[#0e1419] font-bold cursor-pointer'
                          : 'border-[#334454] bg-[#1a222a] text-[#7b8e9f] cursor-not-allowed'
                      }`}
                    >
                      Unlock ({armorySpec.unlockCostSalvage} Salvage · {armorySpec.unlockCostCredits} Cr)
                    </button>
                  )}
                </div>
              </div>

              {/* Effective stats */}
              <div className="mt-4 grid gap-3 border-y border-[#23303c] py-3 sm:grid-cols-2 lg:grid-cols-4">
                <StatBar
                  label="Damage"
                  value={effectiveArmoryStats.damage * effectiveArmoryStats.pellets}
                  max={110}
                  display={
                    effectiveArmoryStats.pellets > 1
                      ? `${effectiveArmoryStats.damage}×${effectiveArmoryStats.pellets}`
                      : `${effectiveArmoryStats.damage}`
                  }
                  color="#f59e0b"
                />
                <StatBar
                  label="Magazine"
                  value={effectiveArmoryStats.magSize}
                  max={48}
                  display={`${effectiveArmoryStats.magSize} rds`}
                  color="#22d3ee"
                />
                <StatBar
                  label="Reload"
                  value={Math.max(0.4, 2.8 - effectiveArmoryStats.reloadTime)}
                  max={2.4}
                  display={`${effectiveArmoryStats.reloadTime}s`}
                  color="#6ee7b7"
                />
                <StatBar
                  label="Noise Radius"
                  value={Math.max(5, 45 - effectiveArmoryStats.soundRadius)}
                  max={40}
                  display={`${effectiveArmoryStats.soundRadius}m`}
                  color="#a78bfa"
                />
              </div>

              {/* 4-slot attachment customization */}
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                {ATTACHMENT_SLOTS.map((slot) => {
                  const options = ATTACHMENTS.filter(
                    (a) => a.id === 'none' || a.slot === slot.id
                  );
                  const equippedId = profile.weaponConfigs[armoryWeapon][slot.id];
                  return (
                    <div key={slot.id} className="border border-[#23303c] bg-[#0c1218] p-2.5">
                      <div className="mb-1.5 flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-[#9eb1c2]">
                        <Wrench className="h-3 w-3" />
                        {slot.label}
                      </div>
                      <div className="space-y-1.5">
                        {options.map((att) => {
                          const owned =
                            att.id === 'none' ||
                            profile.showcaseUnlockAll ||
                            profile.unlockedAttachments.includes(att.id);
                          const equipped = equippedId === att.id;
                          return (
                            <div
                              key={att.id}
                              className={`flex items-center justify-between gap-2 border px-2 py-1.5 ${
                                equipped
                                  ? 'border-[#6ee7b7] bg-[#0e201e]'
                                  : 'border-[#23303c] bg-[#121a22]'
                              }`}
                            >
                              <div className="min-w-0">
                                <div className="truncate font-mono text-[11px] font-medium text-[#e6edf3]">
                                  {att.name}
                                </div>
                                <div className="truncate text-[10px] text-[#8ea2b3]">
                                  {att.description}
                                </div>
                              </div>
                              {owned ? (
                                <button
                                  type="button"
                                  disabled={!armoryUnlocked}
                                  onClick={() => onEquipAttachment(armoryWeapon, slot.id, att.id)}
                                  className={`shrink-0 border px-2 py-1 font-mono text-[9px] uppercase cursor-pointer ${
                                    equipped
                                      ? 'border-[#6ee7b7] text-[#6ee7b7]'
                                      : 'border-[#3a4a59] text-[#dce6f0] hover:border-[#f59e0b]'
                                  }`}
                                >
                                  {equipped ? 'On' : 'Fit'}
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  disabled={!canUnlockAttachment(profile, att.id)}
                                  onClick={() => onUnlockAttachment(att.id)}
                                  className={`shrink-0 border px-2 py-1 font-mono text-[9px] uppercase ${
                                    canUnlockAttachment(profile, att.id)
                                      ? 'border-[#f59e0b] bg-[#2a2013] text-[#fbbf24] cursor-pointer'
                                      : 'border-[#2f3f4d] text-[#6d8091] cursor-not-allowed'
                                  }`}
                                >
                                  {att.costSalvage}S
                                </button>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {activeTab === 'loadout' && (
          <div className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div className="border border-[#6ee7b7]/60 bg-[#0e1918] p-3">
                <div className="font-mono text-[10px] uppercase text-[#6ee7b7]">Slot 1 · Primary</div>
                <div className="mt-1 font-display text-lg font-bold uppercase text-[#f2f6fa]">
                  {WEAPON_SPECS[profile.primaryWeapon].name}
                </div>
                <div className="mt-0.5 text-[11px] text-[#9eb1c2]">
                  {WEAPON_SPECS[profile.primaryWeapon].role}
                </div>
              </div>
              <div className="border border-[#22d3ee]/60 bg-[#0d1920] p-3">
                <div className="font-mono text-[10px] uppercase text-[#22d3ee]">Slot 2 · Secondary</div>
                <div className="mt-1 font-display text-lg font-bold uppercase text-[#f2f6fa]">
                  {WEAPON_SPECS[profile.secondaryWeapon].name}
                </div>
                <div className="mt-0.5 text-[11px] text-[#9eb1c2]">
                  {WEAPON_SPECS[profile.secondaryWeapon].role}
                </div>
              </div>
              {[0, 1].map((idx) => {
                const gId = profile.equippedGadgets[idx as 0 | 1];
                const g = GADGETS.find((item) => item.id === gId)!;
                return (
                  <div key={idx} className="border border-[#f59e0b]/60 bg-[#1a1610] p-3">
                    <div className="font-mono text-[10px] uppercase text-[#fbbf24]">
                      [{idx === 0 ? 'G' : 'H'}] Gadget {idx + 1}
                    </div>
                    <div className="mt-1 font-display text-lg font-bold uppercase text-[#f2f6fa]">
                      {g.name}
                    </div>
                    <div className="mt-0.5 text-[11px] text-[#9eb1c2]">
                      {g.startCharges} charges · {g.cooldown}s CD
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              {GADGETS.map((g) => {
                const owned =
                  profile.showcaseUnlockAll || profile.unlockedGadgets.includes(g.id);
                const in0 = profile.equippedGadgets[0] === g.id;
                const in1 = profile.equippedGadgets[1] === g.id;
                return (
                  <div key={g.id} className="border border-[#2a3946] bg-[#10171e] p-3.5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="font-mono text-[10px] uppercase text-[#22d3ee]">
                          {g.shortLabel} · Radius {g.radius}m · {g.duration}s
                        </div>
                        <div className="font-display text-lg font-bold uppercase text-[#f2f6fa]">
                          {g.name}
                        </div>
                      </div>
                      <span className="font-mono text-[10px] text-[#9eb1c2]">
                        {g.startCharges}/{g.maxCharges}
                      </span>
                    </div>
                    <p className="mt-1.5 text-xs text-[#bccbd8]">{g.description}</p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      {owned ? (
                        <>
                          <button
                            type="button"
                            onClick={() => onEquipGadget(0, g.id)}
                            className={`border px-3 py-1.5 font-mono text-[10px] uppercase cursor-pointer ${
                              in0
                                ? 'border-[#fbbf24] bg-[#2a2013] text-[#fbbf24]'
                                : 'border-[#334454] bg-[#151e26] text-[#dce6f0] hover:border-[#f59e0b]'
                            }`}
                          >
                            {in0 ? '[G] Equipped' : 'Assign [G]'}
                          </button>
                          <button
                            type="button"
                            onClick={() => onEquipGadget(1, g.id)}
                            className={`border px-3 py-1.5 font-mono text-[10px] uppercase cursor-pointer ${
                              in1
                                ? 'border-[#22d3ee] bg-[#10232b] text-[#22d3ee]'
                                : 'border-[#334454] bg-[#151e26] text-[#dce6f0] hover:border-[#22d3ee]'
                            }`}
                          >
                            {in1 ? '[H] Equipped' : 'Assign [H]'}
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          disabled={!canUnlockGadget(profile, g.id)}
                          onClick={() => onUnlockGadget(g.id)}
                          className={`border px-3.5 py-1.5 font-mono text-[10px] uppercase ${
                            canUnlockGadget(profile, g.id)
                              ? 'border-[#fbbf24] bg-[#f59e0b] text-[#0e1419] font-bold cursor-pointer'
                              : 'border-[#2f3f4d] text-[#6d8091] cursor-not-allowed'
                          }`}
                        >
                          Unlock ({g.costSalvage} Salvage)
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {activeTab === 'skills' && (
          <div className="grid gap-4 md:grid-cols-3">
            {(['Combat', 'Survival', 'Tactical'] as const).map((branch) => {
              const Icon =
                branch === 'Combat' ? Crosshair : branch === 'Survival' ? Shield : Zap;
              const accent =
                branch === 'Combat'
                  ? '#f59e0b'
                  : branch === 'Survival'
                    ? '#6ee7b7'
                    : '#22d3ee';
              return (
                <div key={branch} className="space-y-2.5 border border-[#2a3946] bg-[#10171e] p-3.5">
                  <div className="flex items-center gap-2 font-display text-base font-bold uppercase tracking-[0.12em]" style={{ color: accent }}>
                    <Icon className="h-4 w-4" />
                    {branch}
                  </div>
                  {SKILL_NODES.filter((n) => n.branch === branch).map((node) => {
                    const curr = profile.skills[node.id];
                    const maxed = curr >= node.maxRank;
                    const cost = getSkillUpgradeCost(node.id, curr);
                    const canAfford = !maxed && profile.credits >= cost;
                    return (
                      <div key={node.id} className="border border-[#23303c] bg-[#0c1218] p-3">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-display text-sm font-bold uppercase text-[#f2f6fa]">
                            {node.name}
                          </span>
                          <span className="font-mono text-[10px] tabular-nums" style={{ color: accent }}>
                            {curr}/{node.maxRank}
                          </span>
                        </div>
                        <p className="mt-1 text-[11px] text-[#9eb1c2]">{node.description}</p>
                        <div className="mt-2 flex items-center justify-between gap-2">
                          <div className="flex gap-1">
                            {Array.from({ length: node.maxRank }).map((_, idx) => (
                              <span
                                key={idx}
                                className="inline-block h-2 w-5"
                                style={{ backgroundColor: idx < curr ? accent : '#1f2a35' }}
                              />
                            ))}
                          </div>
                          <button
                            type="button"
                            disabled={!canAfford}
                            onClick={() => onUpgradeSkill(node.id)}
                            className={`border px-2.5 py-1 font-mono text-[10px] uppercase ${
                              maxed
                                ? 'border-[#2f4a41] text-[#6ee7b7] cursor-default'
                                : canAfford
                                  ? 'border-[#fbbf24] bg-[#2a2013] text-[#fbbf24] cursor-pointer'
                                  : 'border-[#2c3a46] text-[#6d8091] cursor-not-allowed'
                            }`}
                          >
                            {maxed ? 'Maxed' : `${cost} Cr`}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              );
            })}
          </div>
        )}

        {activeTab === 'intel' && (
          <div className="grid gap-3 sm:grid-cols-2">
            {INTEL_LOGS.map((log) => {
              const found = profile.showcaseUnlockAll || profile.intelIds.includes(log.id);
              const op = OPERATION_MAP[log.opId];
              return (
                <div
                  key={log.id}
                  className="border border-[#2a3946] bg-[#10171e] p-3.5"
                  style={{ borderLeftWidth: 3, borderLeftColor: found ? op.palette.accentHex : '#2a3946' }}
                >
                  <div className="flex items-center justify-between font-mono text-[10px] uppercase">
                    <span style={{ color: found ? op.palette.accentHex : '#6f8293' }}>
                      {op.code} · {log.code}
                    </span>
                    {found ? (
                      <FileText className="h-3.5 w-3.5 text-[#6ee7b7]" />
                    ) : (
                      <Lock className="h-3.5 w-3.5 text-[#6f8293]" />
                    )}
                  </div>
                  <div className="mt-1 font-display text-base font-bold uppercase text-[#f2f6fa]">
                    {found ? log.title : 'Encrypted Transmission'}
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#bccbd8]">
                    {found
                      ? log.body
                      : `Recover this field log during ${op.code}: ${op.name} to decrypt.`}
                  </p>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Footer Quick Deploy */}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#2a3946] pt-3">
        <div className="flex items-center gap-2 font-mono text-[11px] text-[#9eb1c2]">
          <Sparkles className="h-3.5 w-3.5 text-[#f59e0b]" />
          <span>
            Selected: <strong className="text-[#f1f5f9]">{selectedOp.code} {selectedOp.name}</strong> ·{' '}
            {profile.difficulty.toUpperCase()}
          </span>
        </div>
        <button
          type="button"
          disabled={!opUnlocked}
          onClick={() => onDeploy(selectedOp.id)}
          className={`border px-6 py-2 font-display text-xs font-bold uppercase tracking-[0.14em] ${
            opUnlocked
              ? 'border-[#fbbf24] bg-[#f59e0b] text-[#0e1419] hover:bg-[#fbbf24] cursor-pointer'
              : 'border-[#334454] bg-[#1a222a] text-[#6d8091] cursor-not-allowed'
          }`}
        >
          Deploy
        </button>
      </div>
    </div>
  );
};
