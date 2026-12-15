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
