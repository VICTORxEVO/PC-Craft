import { z } from 'zod';
import type { HardwareCategory } from './categories.js';

// ============================================================================
// Shared Hardware Value Enums
// ============================================================================

export const CpuSocketSchema = z.enum(['AM5', 'AM4', 'LGA1700', 'LGA1851']);
export type CpuSocket = z.infer<typeof CpuSocketSchema>;

export const MemoryTypeSchema = z.enum(['DDR4', 'DDR5']);
export type MemoryType = z.infer<typeof MemoryTypeSchema>;

export const CoolerTypeSchema = z.enum(['AIR', 'AIO']);
export type CoolerType = z.infer<typeof CoolerTypeSchema>;

export const RadiatorSizeSchema = z.union([
  z.literal(120),
  z.literal(240),
  z.literal(280),
  z.literal(360),
  z.literal(420),
]);
export type RadiatorSize = z.infer<typeof RadiatorSizeSchema>;

export const MotherboardFormFactorSchema = z.enum([
  'E_ATX',
  'ATX',
  'MICRO_ATX',
  'MINI_ITX',
]);
export type MotherboardFormFactor = z.infer<typeof MotherboardFormFactorSchema>;

export const PcieGenerationSchema = z.enum(['4.0', '5.0']);
export type PcieGeneration = z.infer<typeof PcieGenerationSchema>;

export const StorageTypeSchema = z.enum(['NVME_M2', 'SATA_SSD', 'HDD_35']);
export type StorageType = z.infer<typeof StorageTypeSchema>;

export const StorageInterfaceSchema = z.enum([
  'PCIe 5.0 x4',
  'PCIe 4.0 x4',
  'PCIe 3.0 x4',
  'SATA III',
]);
export type StorageInterface = z.infer<typeof StorageInterfaceSchema>;

export const StorageFormFactorSchema = z.enum([
  'M.2 2280',
  '2.5-inch',
  '3.5-inch',
]);
export type StorageFormFactor = z.infer<typeof StorageFormFactorSchema>;

export const GpuChipsetBrandSchema = z.enum(['NVIDIA', 'AMD', 'INTEL']);
export type GpuChipsetBrand = z.infer<typeof GpuChipsetBrandSchema>;

export const VramTypeSchema = z.enum(['GDDR6', 'GDDR6X', 'GDDR7']);
export type VramType = z.infer<typeof VramTypeSchema>;

export const CaseTypeSchema = z.enum([
  'FULL_TOWER',
  'MID_TOWER',
  'MINI_TOWER',
  'SFF',
]);
export type CaseType = z.infer<typeof CaseTypeSchema>;

export const PsuFormFactorSchema = z.enum(['ATX', 'SFX']);
export type PsuFormFactor = z.infer<typeof PsuFormFactorSchema>;

export const PsuEfficiencySchema = z.enum([
  '80+ White',
  '80+ Bronze',
  '80+ Gold',
  '80+ Platinum',
  '80+ Titanium',
]);
export type PsuEfficiency = z.infer<typeof PsuEfficiencySchema>;

export const PsuModularSchema = z.enum(['FULL', 'SEMI', 'NON']);
export type PsuModular = z.infer<typeof PsuModularSchema>;

// ============================================================================
// 8 Core Hardware Category Spec Schemas
// ============================================================================

export const CpuSpecsSchema = z.object({
  socket: CpuSocketSchema,
  cores: z.number().int().positive(),
  threads: z.number().int().positive(),
  baseClockGhz: z.number().positive(),
  boostClockGhz: z.number().positive(),
  l3CacheMb: z.number().nonnegative(),
  tdpWatts: z.number().int().positive(),
  supportedMemoryTypes: z.array(MemoryTypeSchema).min(1),
  integratedGraphics: z.boolean(),
  includesCooler: z.boolean(),
});
export type CpuSpecs = z.infer<typeof CpuSpecsSchema>;

export const CpuCoolerSpecsSchema = z
  .object({
    coolerType: CoolerTypeSchema,
    supportedSockets: z.array(z.string().min(1)).min(1),
    heightMm: z.number().positive(),
    radiatorSizeMm: RadiatorSizeSchema.nullable(),
    maxTdpWatts: z.number().int().positive(),
    noiseLevelDb: z.number().nonnegative().optional(),
  })
  .superRefine((data, ctx) => {
    if (data.coolerType === 'AIO' && data.radiatorSizeMm === null) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['radiatorSizeMm'],
        message: 'AIO liquid coolers must specify radiatorSizeMm',
      });
    }
    if (data.coolerType === 'AIR' && data.radiatorSizeMm !== null) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['radiatorSizeMm'],
        message: 'AIR coolers must set radiatorSizeMm to null',
      });
    }
  });
export type CpuCoolerSpecs = z.infer<typeof CpuCoolerSpecsSchema>;

export const MotherboardSpecsSchema = z.object({
  socket: CpuSocketSchema,
  chipset: z.string().min(1),
  formFactor: MotherboardFormFactorSchema,
  memoryType: MemoryTypeSchema,
  memorySlots: z.number().int().positive(),
  maxMemoryGb: z.number().int().positive(),
  m2Slots: z.number().int().nonnegative(),
  sataPorts: z.number().int().nonnegative(),
  wifiIncluded: z.boolean(),
  pcieGpuGeneration: PcieGenerationSchema,
});
export type MotherboardSpecs = z.infer<typeof MotherboardSpecsSchema>;

export const RamSpecsSchema = z
  .object({
    memoryType: MemoryTypeSchema,
    speedMhz: z.number().int().positive(),
    modulesCount: z.number().int().positive(),
    moduleCapacityGb: z.number().int().positive(),
    totalCapacityGb: z.number().int().positive(),
    casLatency: z
      .string()
      .regex(/^CL\d+$/i, 'CAS latency must follow format like CL30 or CL16'),
    rgb: z.boolean(),
  })
  .superRefine((data, ctx) => {
    const expectedTotal = data.modulesCount * data.moduleCapacityGb;
    if (data.totalCapacityGb !== expectedTotal) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['totalCapacityGb'],
        message: `totalCapacityGb (${data.totalCapacityGb}) must equal modulesCount * moduleCapacityGb (${expectedTotal})`,
      });
    }
  });
export type RamSpecs = z.infer<typeof RamSpecsSchema>;

export const StorageSpecsSchema = z.object({
  storageType: StorageTypeSchema,
  capacityGb: z.number().int().positive(),
  interface: StorageInterfaceSchema,
  formFactor: StorageFormFactorSchema,
  readSpeedMb: z.number().int().positive(),
  writeSpeedMb: z.number().int().positive(),
});
export type StorageSpecs = z.infer<typeof StorageSpecsSchema>;

export const GpuSpecsSchema = z.object({
  chipsetBrand: GpuChipsetBrandSchema,
  chipset: z.string().min(1),
  vramGb: z.number().int().positive(),
  vramType: VramTypeSchema,
  lengthMm: z.number().positive(),
  slotWidth: z.number().positive(),
  tdpWatts: z.number().int().positive(),
  recommendedPsuWatts: z.number().int().positive(),
  boostClockMhz: z.number().int().positive(),
});
export type GpuSpecs = z.infer<typeof GpuSpecsSchema>;

export const CaseSpecsSchema = z.object({
  caseType: CaseTypeSchema,
  supportedFormFactors: z.array(MotherboardFormFactorSchema).min(1),
  maxGpuLengthMm: z.number().positive(),
  maxCpuCoolerHeightMm: z.number().positive(),
  supportedRadiatorSizesMm: z.array(z.number().int().positive()),
  driveBays35: z.number().int().nonnegative(),
  psuFormFactor: z.array(PsuFormFactorSchema).min(1),
  includedFansCount: z.number().int().nonnegative(),
});
export type CaseSpecs = z.infer<typeof CaseSpecsSchema>;

export const PsuSpecsSchema = z.object({
  wattage: z.number().int().positive(),
  efficiencyRating: PsuEfficiencySchema,
  modular: PsuModularSchema,
  formFactor: PsuFormFactorSchema,
  atx3Ready: z.boolean(),
});
export type PsuSpecs = z.infer<typeof PsuSpecsSchema>;

// ============================================================================
// Category -> Spec Type & Schema Mapping
// ============================================================================

export interface HardwareSpecsMap {
  CPU: CpuSpecs;
  CPU_COOLER: CpuCoolerSpecs;
  MOTHERBOARD: MotherboardSpecs;
  RAM: RamSpecs;
  STORAGE: StorageSpecs;
  GPU: GpuSpecs;
  CASE: CaseSpecs;
  PSU: PsuSpecs;
}

export type AnyHardwareSpecs = HardwareSpecsMap[HardwareCategory];

export const CATEGORY_SPEC_SCHEMAS: {
  [K in HardwareCategory]: z.ZodType<HardwareSpecsMap[K]>;
} = {
  CPU: CpuSpecsSchema,
  CPU_COOLER: CpuCoolerSpecsSchema,
  MOTHERBOARD: MotherboardSpecsSchema,
  RAM: RamSpecsSchema,
  STORAGE: StorageSpecsSchema,
  GPU: GpuSpecsSchema,
  CASE: CaseSpecsSchema,
  PSU: PsuSpecsSchema,
};

export function validateSpecsByCategory<C extends HardwareCategory>(
  category: C,
  specs: unknown
): HardwareSpecsMap[C] {
  return CATEGORY_SPEC_SCHEMAS[category].parse(specs);
}

export function safeValidateSpecsByCategory<C extends HardwareCategory>(
  category: C,
  specs: unknown
): z.SafeParseReturnType<unknown, HardwareSpecsMap[C]> {
  return CATEGORY_SPEC_SCHEMAS[category].safeParse(specs);
}
