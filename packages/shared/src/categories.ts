import { z } from 'zod';

export const HARDWARE_CATEGORIES = [
  'CPU',
  'CPU_COOLER',
  'MOTHERBOARD',
  'RAM',
  'STORAGE',
  'GPU',
  'CASE',
  'PSU',
] as const;

export const HardwareCategorySchema = z.enum(HARDWARE_CATEGORIES);
export type HardwareCategory = z.infer<typeof HardwareCategorySchema>;

export const HardwareCategoryEnum = {
  CPU: 'CPU',
  CPU_COOLER: 'CPU_COOLER',
  MOTHERBOARD: 'MOTHERBOARD',
  RAM: 'RAM',
  STORAGE: 'STORAGE',
  GPU: 'GPU',
  CASE: 'CASE',
  PSU: 'PSU',
} as const satisfies Record<HardwareCategory, HardwareCategory>;

export interface BuilderSlotMetadata {
  category: HardwareCategory;
  label: string;
  shortLabel: string;
  slug: string;
  order: number;
  allowMultiple: boolean;
  maxItems: number;
  requiredForBoot: boolean;
  iconName:
    | 'Cpu'
    | 'Fan'
    | 'CircuitBoard'
    | 'MemoryStick'
    | 'HardDrive'
    | 'MonitorPlay'
    | 'Box'
    | 'Zap';
}

export const BUILDER_SLOTS: readonly BuilderSlotMetadata[] = [
  {
    category: 'CPU',
    label: 'Processor (CPU)',
    shortLabel: 'CPU',
    slug: 'cpu',
    order: 1,
    allowMultiple: false,
    maxItems: 1,
    requiredForBoot: true,
    iconName: 'Cpu',
  },
  {
    category: 'CPU_COOLER',
    label: 'CPU Cooler',
    shortLabel: 'Cooler',
    slug: 'cpu-cooler',
    order: 2,
    allowMultiple: false,
    maxItems: 1,
    requiredForBoot: false, // Optional if CPU includes a stock cooler
    iconName: 'Fan',
  },
  {
    category: 'MOTHERBOARD',
    label: 'Motherboard',
    shortLabel: 'Motherboard',
    slug: 'motherboard',
    order: 3,
    allowMultiple: false,
    maxItems: 1,
    requiredForBoot: true,
    iconName: 'CircuitBoard',
  },
  {
    category: 'RAM',
    label: 'Memory (RAM)',
    shortLabel: 'RAM',
    slug: 'ram',
    order: 4,
    allowMultiple: true,
    maxItems: 2,
    requiredForBoot: true,
    iconName: 'MemoryStick',
  },
  {
    category: 'STORAGE',
    label: 'Storage (SSD / HDD)',
    shortLabel: 'Storage',
    slug: 'storage',
    order: 5,
    allowMultiple: true,
    maxItems: 4,
    requiredForBoot: true,
    iconName: 'HardDrive',
  },
  {
    category: 'GPU',
    label: 'Graphics Card (GPU)',
    shortLabel: 'GPU',
    slug: 'gpu',
    order: 6,
    allowMultiple: false,
    maxItems: 1,
    requiredForBoot: false, // Optional if CPU has integrated graphics
    iconName: 'MonitorPlay',
  },
  {
    category: 'CASE',
    label: 'PC Case / Chassis',
    shortLabel: 'Case',
    slug: 'case',
    order: 7,
    allowMultiple: false,
    maxItems: 1,
    requiredForBoot: true,
    iconName: 'Box',
  },
  {
    category: 'PSU',
    label: 'Power Supply (PSU)',
    shortLabel: 'PSU',
    slug: 'psu',
    order: 8,
    allowMultiple: false,
    maxItems: 1,
    requiredForBoot: true,
    iconName: 'Zap',
  },
] as const;

export const CATEGORY_METADATA: Record<HardwareCategory, BuilderSlotMetadata> = {
  CPU: BUILDER_SLOTS[0]!,
  CPU_COOLER: BUILDER_SLOTS[1]!,
  MOTHERBOARD: BUILDER_SLOTS[2]!,
  RAM: BUILDER_SLOTS[3]!,
  STORAGE: BUILDER_SLOTS[4]!,
  GPU: BUILDER_SLOTS[5]!,
  CASE: BUILDER_SLOTS[6]!,
  PSU: BUILDER_SLOTS[7]!,
};

export function isMultiSlotCategory(category: HardwareCategory): boolean {
  return CATEGORY_METADATA[category].allowMultiple;
}
