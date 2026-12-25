import { ROLE_MAP, type NavarasRoleKey } from '../db/permissions';

interface RoleBadgeProps {
  roleKey?: NavarasRoleKey | string | null;
  compact?: boolean;
  className?: string;
}

/**
 * Clean semantic role badge displaying assigned NAVARAS RBAC role without
 * revealing any private account information.
 */
export function RoleBadge({ roleKey, compact = false, className = '' }: RoleBadgeProps) {
  const key = (roleKey && roleKey in ROLE_MAP ? roleKey : 'general_student') as NavarasRoleKey;
  const def = ROLE_MAP[key];

  // Quiet text label for standard student role unless explicitly shown in tables
  if (compact && key === 'general_student') {
    return (
      <span className={`text-[11px] font-medium text-slate-500 dark:text-slate-400 whitespace-nowrap ${className}`}>
        {def.shortLabel}
      </span>
    );
  }

  return (
    <span
      className={`inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-semibold tracking-tight whitespace-nowrap shrink-0 border ${className}`}
      style={{
        color: def.badgeColor,
        borderColor: `${def.badgeColor}40`,
        backgroundColor: `${def.badgeColor}14`,
      }}
    >
      {compact ? def.shortLabel : def.label}
    </span>
  );
}
