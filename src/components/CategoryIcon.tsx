import React from 'react';
import {
  Briefcase,
  Car,
  Coffee,
  Cookie,
  Dumbbell,
  Gamepad2,
  Gift,
  GraduationCap,
  HeartPulse,
  Home,
  Leaf,
  LucideIcon,
  Music,
  Plane,
  ShoppingBag,
  Smartphone,
  Sparkles,
  Tag,
  Utensils,
  Zap,
} from 'lucide-react';

export const CUSTOM_CATEGORY_ICONS: { key: string; label: string; Icon: LucideIcon }[] = [
  { key: 'icon:tag', label: 'Tag', Icon: Tag },
  { key: 'icon:coffee', label: 'Coffee', Icon: Coffee },
  { key: 'icon:home', label: 'Home', Icon: Home },
  { key: 'icon:zap', label: 'Bills', Icon: Zap },
  { key: 'icon:plane', label: 'Travel', Icon: Plane },
  { key: 'icon:gift', label: 'Gift', Icon: Gift },
  { key: 'icon:dumbbell', label: 'Fitness', Icon: Dumbbell },
  { key: 'icon:gamepad', label: 'Gaming', Icon: Gamepad2 },
  { key: 'icon:graduation', label: 'Study', Icon: GraduationCap },
  { key: 'icon:music', label: 'Music', Icon: Music },
  { key: 'icon:briefcase', label: 'Work', Icon: Briefcase },
  { key: 'icon:sparkles', label: 'Other', Icon: Sparkles },
];

const BY_NAME: Record<string, { Icon: LucideIcon; color: string }> = {
  shopping: { Icon: ShoppingBag, color: '#FF6B6B' },
  'upi payment': { Icon: Smartphone, color: '#0FA39A' },
  'food & dining': { Icon: Utensils, color: '#D98E04' },
  transport: { Icon: Car, color: '#3A86FF' },
  medical: { Icon: HeartPulse, color: '#E11D48' },
  festival: { Icon: Sparkles, color: '#9333EA' },
  vegetables: { Icon: Leaf, color: '#1B8A4E' },
  snacks: { Icon: Cookie, color: '#EA580C' },
};

const BY_KEY: Record<string, LucideIcon> = {
  'icon:shopping': ShoppingBag,
  'icon:upi': Smartphone,
  'icon:food': Utensils,
  'icon:transport': Car,
  'icon:medical': HeartPulse,
  'icon:festival': Sparkles,
  'icon:vegetables': Leaf,
  'icon:snacks': Cookie,
  'icon:tag': Tag,
  'icon:coffee': Coffee,
  'icon:home': Home,
  'icon:zap': Zap,
  'icon:plane': Plane,
  'icon:gift': Gift,
  'icon:dumbbell': Dumbbell,
  'icon:gamepad': Gamepad2,
  'icon:graduation': GraduationCap,
  'icon:music': Music,
  'icon:briefcase': Briefcase,
  'icon:sparkles': Sparkles,
};

export function resolveCategoryIcon(
  iconKey?: string,
  categoryName?: string
): { Icon: LucideIcon; color: string } {
  if (iconKey && BY_KEY[iconKey]) {
    const byName = categoryName ? BY_NAME[categoryName.toLowerCase()] : undefined;
    return { Icon: BY_KEY[iconKey], color: byName?.color ?? '#FF6B00' };
  }
  const byName = categoryName ? BY_NAME[categoryName.toLowerCase()] : undefined;
  if (byName) return byName;
  return { Icon: Tag, color: '#FF6B00' };
}

interface CategoryIconProps {
  iconKey?: string;
  name?: string;
  size?: number;
  className?: string;
}

export const CategoryIcon: React.FC<CategoryIconProps> = ({
  iconKey,
  name,
  size = 18,
  className = '',
}) => {
  const { Icon } = resolveCategoryIcon(iconKey, name);
  return <Icon size={size} strokeWidth={2} className={className} aria-hidden="true" />;
};

interface CategoryIconBoxProps {
  iconKey?: string;
  name?: string;
  size?: 'sm' | 'md' | 'lg';
  colorHex?: string;
}

export const CategoryIconBox: React.FC<CategoryIconBoxProps> = ({
  iconKey,
  name,
  size = 'md',
  colorHex,
}) => {
  const resolved = resolveCategoryIcon(iconKey, name);
  const accent = colorHex || resolved.color;
  const dims =
    size === 'sm'
      ? 'h-8 w-8 rounded-lg'
      : size === 'lg'
      ? 'h-12 w-12 rounded-[14px]'
      : 'h-11 w-11 rounded-xl';
  const iconSize = size === 'sm' ? 15 : size === 'lg' ? 22 : 19;

  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center ${dims}`}
      style={{
        backgroundColor: `${accent}18`,
        color: accent,
      }}
      aria-hidden="true"
    >
      <resolved.Icon size={iconSize} strokeWidth={2} />
    </span>
  );
};
