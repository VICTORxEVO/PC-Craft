import type { HardwareCategory } from './categories.js';
import type { HardwareSpecsMap } from './specs.schemas.js';

// ============================================================================
// Core Compatibility Types
// ============================================================================

export type CompatibilitySeverity = 'ERROR' | 'WARNING';

export type CompatibilityIssueCode =
  // Hard Errors
  | 'MULTIPLE_SINGLE_SLOT_PARTS'
  | 'CPU_MOTHERBOARD_SOCKET_MISMATCH'
  | 'CPU_RAM_MEMORY_TYPE_MISMATCH'
  | 'MOTHERBOARD_RAM_MEMORY_TYPE_MISMATCH'
  | 'RAM_MIXED_MEMORY_TYPES'
  | 'RAM_SLOTS_EXCEEDED'
  | 'RAM_CAPACITY_EXCEEDED'
  | 'COOLER_CPU_SOCKET_MISMATCH'
  | 'COOLER_MOTHERBOARD_SOCKET_MISMATCH'
  | 'MOTHERBOARD_CASE_FORM_FACTOR_MISMATCH'
  | 'GPU_CASE_LENGTH_EXCEEDED'
  | 'AIR_COOLER_CASE_HEIGHT_EXCEEDED'
  | 'AIO_RADIATOR_NOT_SUPPORTED_BY_CASE'
  | 'STORAGE_M2_SLOTS_EXCEEDED'
  | 'STORAGE_SATA_PORTS_EXCEEDED'
  | 'CASE_HDD_35_BAYS_EXCEEDED'
  | 'PSU_CASE_FORM_FACTOR_MISMATCH'
  | 'PSU_INSUFFICIENT_WATTAGE'
  // Helpful Warnings
  | 'MISSING_CPU_COOLER'
  | 'COOLER_TDP_INSUFFICIENT'
  | 'NO_DISPLAY_OUTPUT'
  | 'PSU_TIGHT_HEADROOM'
  | 'NVIDIA_HIGH_TDP_NON_ATX3_PSU'
  | 'RAM_MISMATCHED_SPECS'
  | 'AIO_LONG_GPU_FRONT_MOUNT_CLEARANCE';

export interface CompatibilityIssue {
  severity: CompatibilitySeverity;
  code: CompatibilityIssueCode;
  message: string;
  involvedCategories: HardwareCategory[];
}

export interface WattageBreakdown {
  cpu: number;
  gpu: number;
  motherboard: number;
  ram: number;
  storage: number;
  cooling: number;
  estimatedTotalWatts: number;
  recommendedPsuWatts: number;
}

export interface BuildPart<C extends HardwareCategory = HardwareCategory> {
  id: string;
  name: string;
  category: C;
  specs: HardwareSpecsMap[C];
  quantity?: number;
}

export type AnyBuildPart = {
  [K in HardwareCategory]: BuildPart<K>;
}[HardwareCategory];

export interface BuildPartsInput {
  cpu?: BuildPart<'CPU'> | null;
  cpuCooler?: BuildPart<'CPU_COOLER'> | null;
  motherboard?: BuildPart<'MOTHERBOARD'> | null;
  ram?: BuildPart<'RAM'>[];
  storage?: BuildPart<'STORAGE'>[];
  gpu?: BuildPart<'GPU'> | null;
  case?: BuildPart<'CASE'> | null;
  psu?: BuildPart<'PSU'> | null;
}

export interface NormalizedBuildParts {
  cpu: BuildPart<'CPU'> | null;
  cpuCooler: BuildPart<'CPU_COOLER'> | null;
  motherboard: BuildPart<'MOTHERBOARD'> | null;
  ram: BuildPart<'RAM'>[];
  storage: BuildPart<'STORAGE'>[];
  gpu: BuildPart<'GPU'> | null;
  case: BuildPart<'CASE'> | null;
  psu: BuildPart<'PSU'> | null;
  duplicateSingleSlotCategories: HardwareCategory[];
}

export interface CompatibilityEvaluationResult {
  isCompatible: boolean;
  issues: CompatibilityIssue[];
  errors: CompatibilityIssue[];
  warnings: CompatibilityIssue[];
  wattageBreakdown: WattageBreakdown;
}

export interface CandidateCompatibilityOptions {
  /**
   * For multi-slot categories (`RAM`, `STORAGE`):
   * - `'append'` (default): checks if adding another kit/drive alongside existing ones is valid.
   * - `'replace'`: checks if replacing existing kits/drives in that category is valid.
   */
  multiSlotMode?: 'append' | 'replace';
}

export interface CandidateCompatibilityResult {
  compatible: boolean;
  errors: CompatibilityIssue[];
  warnings: CompatibilityIssue[];
}

// ============================================================================
// Constants
// ============================================================================

const MOTHERBOARD_BASE_WATTS = 55;
const RAM_WATTS_PER_MODULE = 5;
const NVME_WATTS_PER_DRIVE = 8;
const SATA_SSD_WATTS_PER_DRIVE = 6;
const HDD_WATTS_PER_DRIVE = 12;
const AIR_COOLER_WATTS = 10;
const AIO_COOLER_WATTS = 25;
const PSU_HEADROOM_MULTIPLIER = 1.3;
const PSU_ROUNDING_STEP_WATTS = 50;
const MIN_DISCRETE_GPU_PSU_WATTS = 450;
const HIGH_TDP_NVIDIA_THRESHOLD_WATTS = 220;
const AIO_FRONT_MOUNT_CLEARANCE_MARGIN_MM = 35;

// ============================================================================
// Build Normalization & Wattage Calculator
// ============================================================================

function expandByQuantity<C extends 'RAM' | 'STORAGE'>(
  items: readonly BuildPart<C>[] | undefined
): BuildPart<C>[] {
  if (!items || items.length === 0) return [];
  const expanded: BuildPart<C>[] = [];
  for (const item of items) {
    const qty = Math.max(1, Math.floor(item.quantity ?? 1));
    for (let i = 0; i < qty; i++) {
      expanded.push({ ...item, quantity: 1 });
    }
  }
  return expanded;
}

export function normalizeBuildParts(
  input: BuildPartsInput | readonly AnyBuildPart[]
): NormalizedBuildParts {
  const duplicateSet = new Set<HardwareCategory>();

  if (Array.isArray(input)) {
    const normalized: NormalizedBuildParts = {
      cpu: null,
      cpuCooler: null,
      motherboard: null,
      ram: [],
      storage: [],
      gpu: null,
      case: null,
      psu: null,
      duplicateSingleSlotCategories: [],
    };

    for (const part of input as readonly AnyBuildPart[]) {
      const qty = Math.max(1, Math.floor(part.quantity ?? 1));
      switch (part.category) {
        case 'CPU':
          if (normalized.cpu || qty > 1) duplicateSet.add('CPU');
          normalized.cpu = { ...part, quantity: 1 };
          break;
        case 'CPU_COOLER':
          if (normalized.cpuCooler || qty > 1) duplicateSet.add('CPU_COOLER');
          normalized.cpuCooler = { ...part, quantity: 1 };
          break;
        case 'MOTHERBOARD':
          if (normalized.motherboard || qty > 1) duplicateSet.add('MOTHERBOARD');
          normalized.motherboard = { ...part, quantity: 1 };
          break;
        case 'RAM':
          for (let i = 0; i < qty; i++) {
            normalized.ram.push({ ...part, quantity: 1 });
          }
          break;
        case 'STORAGE':
          for (let i = 0; i < qty; i++) {
            normalized.storage.push({ ...part, quantity: 1 });
          }
          break;
        case 'GPU':
          if (normalized.gpu || qty > 1) duplicateSet.add('GPU');
          normalized.gpu = { ...part, quantity: 1 };
          break;
        case 'CASE':
          if (normalized.case || qty > 1) duplicateSet.add('CASE');
          normalized.case = { ...part, quantity: 1 };
          break;
        case 'PSU':
          if (normalized.psu || qty > 1) duplicateSet.add('PSU');
          normalized.psu = { ...part, quantity: 1 };
          break;
      }
    }

    normalized.duplicateSingleSlotCategories = Array.from(duplicateSet);
    return normalized;
  }

  const structured = input as BuildPartsInput;
  const singleSlotChecks: Array<[HardwareCategory, AnyBuildPart | null | undefined]> = [
    ['CPU', structured.cpu],
    ['CPU_COOLER', structured.cpuCooler],
    ['MOTHERBOARD', structured.motherboard],
    ['GPU', structured.gpu],
    ['CASE', structured.case],
    ['PSU', structured.psu],
  ];

  for (const [cat, part] of singleSlotChecks) {
    if (part && (part.quantity ?? 1) > 1) {
      duplicateSet.add(cat);
    }
  }

  return {
    cpu: structured.cpu ? { ...structured.cpu, quantity: 1 } : null,
    cpuCooler: structured.cpuCooler
      ? { ...structured.cpuCooler, quantity: 1 }
      : null,
    motherboard: structured.motherboard
      ? { ...structured.motherboard, quantity: 1 }
      : null,
    ram: expandByQuantity(structured.ram),
    storage: expandByQuantity(structured.storage),
    gpu: structured.gpu ? { ...structured.gpu, quantity: 1 } : null,
    case: structured.case ? { ...structured.case, quantity: 1 } : null,
    psu: structured.psu ? { ...structured.psu, quantity: 1 } : null,
    duplicateSingleSlotCategories: Array.from(duplicateSet),
  };
}

export function calculateWattageBreakdown(
  input: BuildPartsInput | readonly AnyBuildPart[]
): WattageBreakdown {
  const parts = normalizeBuildParts(input);

  const cpu = parts.cpu ? parts.cpu.specs.tdpWatts : 0;
  const gpu = parts.gpu ? parts.gpu.specs.tdpWatts : 0;
  const motherboard = parts.motherboard ? MOTHERBOARD_BASE_WATTS : 0;

  const totalRamModules = parts.ram.reduce(
    (sum, kit) => sum + kit.specs.modulesCount,
    0
  );
  const ram = totalRamModules * RAM_WATTS_PER_MODULE;

  let storage = 0;
  for (const drive of parts.storage) {
    if (drive.specs.storageType === 'NVME_M2') {
      storage += NVME_WATTS_PER_DRIVE;
    } else if (drive.specs.storageType === 'SATA_SSD') {
      storage += SATA_SSD_WATTS_PER_DRIVE;
    } else {
      storage += HDD_WATTS_PER_DRIVE;
    }
  }

  const cooling = !parts.cpuCooler
    ? 0
    : parts.cpuCooler.specs.coolerType === 'AIR'
      ? AIR_COOLER_WATTS
      : AIO_COOLER_WATTS;

  const estimatedTotalWatts =
    cpu + gpu + motherboard + ram + storage + cooling;

  let recommendedPsuWatts = 0;
  if (estimatedTotalWatts > 0) {
    const buffered =
      Math.ceil(
        (estimatedTotalWatts * PSU_HEADROOM_MULTIPLIER) /
          PSU_ROUNDING_STEP_WATTS
      ) * PSU_ROUNDING_STEP_WATTS;
    recommendedPsuWatts = parts.gpu
      ? Math.max(MIN_DISCRETE_GPU_PSU_WATTS, buffered)
      : buffered;
  }

  return {
    cpu,
    gpu,
    motherboard,
    ram,
    storage,
    cooling,
    estimatedTotalWatts,
    recommendedPsuWatts,
  };
}

// ============================================================================
// Main Compatibility Evaluator
// ============================================================================

export function evaluateBuildCompatibility(
  input: BuildPartsInput | readonly AnyBuildPart[]
): CompatibilityEvaluationResult {
  const parts = normalizeBuildParts(input);
  const wattageBreakdown = calculateWattageBreakdown(parts);
  const issues: CompatibilityIssue[] = [];

  const {
    cpu,
    cpuCooler,
    motherboard,
    ram: ramKits,
    storage: drives,
    gpu,
    case: pcCase,
    psu,
  } = parts;

  // Guard: Multiple items supplied for a single-slot category
  for (const dupCat of parts.duplicateSingleSlotCategories) {
    issues.push({
      severity: 'ERROR',
      code: 'MULTIPLE_SINGLE_SLOT_PARTS',
      message: `Only one ${dupCat} can be installed in a single build.`,
      involvedCategories: [dupCat],
    });
  }

  // --------------------------------------------------------------------------
  // Hard Errors (severity: 'ERROR')
  // --------------------------------------------------------------------------

  // 1. CPU <-> Motherboard Socket
  if (cpu && motherboard && cpu.specs.socket !== motherboard.specs.socket) {
    issues.push({
      severity: 'ERROR',
      code: 'CPU_MOTHERBOARD_SOCKET_MISMATCH',
      message: `CPU socket (${cpu.specs.socket}) does not match Motherboard socket (${motherboard.specs.socket}).`,
      involvedCategories: ['CPU', 'MOTHERBOARD'],
    });
  }

  // Mixed DDR4 + DDR5 across multiple RAM kits
  const distinctRamTypes = new Set(ramKits.map((k) => k.specs.memoryType));
  if (distinctRamTypes.size > 1) {
    issues.push({
      severity: 'ERROR',
      code: 'RAM_MIXED_MEMORY_TYPES',
      message: 'Cannot mix DDR4 and DDR5 memory kits in the same build.',
      involvedCategories: ['RAM'],
    });
  }

  // 2. CPU <-> Memory Generation
  if (cpu && ramKits.length > 0) {
    for (const memType of distinctRamTypes) {
      if (!cpu.specs.supportedMemoryTypes.includes(memType)) {
        issues.push({
          severity: 'ERROR',
          code: 'CPU_RAM_MEMORY_TYPE_MISMATCH',
          message: `CPU (${cpu.name}) supports ${cpu.specs.supportedMemoryTypes.join('/')} memory, which is incompatible with ${memType} RAM.`,
          involvedCategories: ['CPU', 'RAM'],
        });
      }
    }
  }

  // 3. Motherboard <-> RAM Generation
  if (motherboard && ramKits.length > 0) {
    for (const memType of distinctRamTypes) {
      if (motherboard.specs.memoryType !== memType) {
        issues.push({
          severity: 'ERROR',
          code: 'MOTHERBOARD_RAM_MEMORY_TYPE_MISMATCH',
          message: `Motherboard requires ${motherboard.specs.memoryType} memory, but ${memType} RAM is selected.`,
          involvedCategories: ['MOTHERBOARD', 'RAM'],
        });
      }
    }
  }

  // 4. RAM Slot & Capacity Overflow
  if (motherboard && ramKits.length > 0) {
    const totalRamModules = ramKits.reduce(
      (sum, k) => sum + k.specs.modulesCount,
      0
    );
    const totalRamCapacityGb = ramKits.reduce(
      (sum, k) => sum + k.specs.totalCapacityGb,
      0
    );

    if (totalRamModules > motherboard.specs.memorySlots) {
      issues.push({
        severity: 'ERROR',
        code: 'RAM_SLOTS_EXCEEDED',
        message: `Selected RAM uses ${totalRamModules} modules, exceeding Motherboard's ${motherboard.specs.memorySlots} memory slots.`,
        involvedCategories: ['MOTHERBOARD', 'RAM'],
      });
    }

    if (totalRamCapacityGb > motherboard.specs.maxMemoryGb) {
      issues.push({
        severity: 'ERROR',
        code: 'RAM_CAPACITY_EXCEEDED',
        message: `Total RAM capacity (${totalRamCapacityGb}GB) exceeds Motherboard maximum (${motherboard.specs.maxMemoryGb}GB).`,
        involvedCategories: ['MOTHERBOARD', 'RAM'],
      });
    }
  }

  // 5. Cooler <-> CPU Socket (or Motherboard socket if CPU not yet chosen)
  if (
    cpu &&
    cpuCooler &&
    !cpuCooler.specs.supportedSockets.includes(cpu.specs.socket)
  ) {
    issues.push({
      severity: 'ERROR',
      code: 'COOLER_CPU_SOCKET_MISMATCH',
      message: `CPU Cooler (${cpuCooler.name}) does not support CPU socket ${cpu.specs.socket} (supports: ${cpuCooler.specs.supportedSockets.join(', ')}).`,
      involvedCategories: ['CPU', 'CPU_COOLER'],
    });
  } else if (
    !cpu &&
    motherboard &&
    cpuCooler &&
    !cpuCooler.specs.supportedSockets.includes(motherboard.specs.socket)
  ) {
    issues.push({
      severity: 'ERROR',
      code: 'COOLER_MOTHERBOARD_SOCKET_MISMATCH',
      message: `CPU Cooler (${cpuCooler.name}) does not support Motherboard socket ${motherboard.specs.socket}.`,
      involvedCategories: ['MOTHERBOARD', 'CPU_COOLER'],
    });
  }

  // 6. Motherboard <-> Case Form Factor
  if (
    motherboard &&
    pcCase &&
    !pcCase.specs.supportedFormFactors.includes(motherboard.specs.formFactor)
  ) {
    issues.push({
      severity: 'ERROR',
      code: 'MOTHERBOARD_CASE_FORM_FACTOR_MISMATCH',
      message: `Case (${pcCase.name}) does not fit ${motherboard.specs.formFactor} motherboards (supports: ${pcCase.specs.supportedFormFactors.join(', ')}).`,
      involvedCategories: ['MOTHERBOARD', 'CASE'],
    });
  }

  // 7. GPU <-> Case Length Clearance
  if (gpu && pcCase && gpu.specs.lengthMm > pcCase.specs.maxGpuLengthMm) {
    issues.push({
      severity: 'ERROR',
      code: 'GPU_CASE_LENGTH_EXCEEDED',
      message: `GPU length (${gpu.specs.lengthMm}mm) exceeds Case maximum GPU clearance (${pcCase.specs.maxGpuLengthMm}mm).`,
      involvedCategories: ['GPU', 'CASE'],
    });
  }

  // 8. Air Cooler <-> Case Height Clearance
  if (
    cpuCooler &&
    pcCase &&
    cpuCooler.specs.coolerType === 'AIR' &&
    cpuCooler.specs.heightMm > pcCase.specs.maxCpuCoolerHeightMm
  ) {
    issues.push({
      severity: 'ERROR',
      code: 'AIR_COOLER_CASE_HEIGHT_EXCEEDED',
      message: `Air cooler height (${cpuCooler.specs.heightMm}mm) exceeds Case maximum CPU cooler clearance (${pcCase.specs.maxCpuCoolerHeightMm}mm).`,
      involvedCategories: ['CPU_COOLER', 'CASE'],
    });
  }

  // 9. AIO Radiator <-> Case Support
  if (
    cpuCooler &&
    pcCase &&
    cpuCooler.specs.coolerType === 'AIO' &&
    cpuCooler.specs.radiatorSizeMm !== null &&
    !pcCase.specs.supportedRadiatorSizesMm.includes(
      cpuCooler.specs.radiatorSizeMm
    )
  ) {
    issues.push({
      severity: 'ERROR',
      code: 'AIO_RADIATOR_NOT_SUPPORTED_BY_CASE',
      message: `Case (${pcCase.name}) does not support a ${cpuCooler.specs.radiatorSizeMm}mm AIO radiator.`,
      involvedCategories: ['CPU_COOLER', 'CASE'],
    });
  }

  // Storage counts
  const nvmeCount = drives.filter(
    (d) => d.specs.storageType === 'NVME_M2'
  ).length;
  const sataSsdCount = drives.filter(
    (d) => d.specs.storageType === 'SATA_SSD'
  ).length;
  const hddCount = drives.filter(
    (d) => d.specs.storageType === 'HDD_35'
  ).length;
  const totalSataDrives = sataSsdCount + hddCount;

  // 10. Storage Port Overflow (M.2 & SATA)
  if (motherboard && nvmeCount > motherboard.specs.m2Slots) {
    issues.push({
      severity: 'ERROR',
      code: 'STORAGE_M2_SLOTS_EXCEEDED',
      message: `Selected ${nvmeCount} NVMe M.2 drive(s), exceeding Motherboard's ${motherboard.specs.m2Slots} M.2 slot(s).`,
      involvedCategories: ['MOTHERBOARD', 'STORAGE'],
    });
  }

  if (motherboard && totalSataDrives > motherboard.specs.sataPorts) {
    issues.push({
      severity: 'ERROR',
      code: 'STORAGE_SATA_PORTS_EXCEEDED',
      message: `Selected ${totalSataDrives} SATA drive(s), exceeding Motherboard's ${motherboard.specs.sataPorts} SATA port(s).`,
      involvedCategories: ['MOTHERBOARD', 'STORAGE'],
    });
  }

  // 11. 3.5" HDD Bay Overflow
  if (pcCase && hddCount > pcCase.specs.driveBays35) {
    issues.push({
      severity: 'ERROR',
      code: 'CASE_HDD_35_BAYS_EXCEEDED',
      message: `Selected ${hddCount} 3.5" HDD(s), but Case (${pcCase.name}) only provides ${pcCase.specs.driveBays35} 3.5" drive bay(s).`,
      involvedCategories: ['CASE', 'STORAGE'],
    });
  }

  // 12. PSU <-> Case Form Factor
  if (psu && pcCase && !pcCase.specs.psuFormFactor.includes(psu.specs.formFactor)) {
    issues.push({
      severity: 'ERROR',
      code: 'PSU_CASE_FORM_FACTOR_MISMATCH',
      message: `PSU form factor (${psu.specs.formFactor}) is incompatible with Case (supports: ${pcCase.specs.psuFormFactor.join(', ')}).`,
      involvedCategories: ['PSU', 'CASE'],
    });
  }

  // 13. Insufficient PSU Wattage
  if (psu && psu.specs.wattage < wattageBreakdown.estimatedTotalWatts) {
    issues.push({
      severity: 'ERROR',
      code: 'PSU_INSUFFICIENT_WATTAGE',
      message: `PSU wattage (${psu.specs.wattage}W) is below estimated system power draw (${wattageBreakdown.estimatedTotalWatts}W).`,
      involvedCategories: ['PSU'],
    });
  }

  // --------------------------------------------------------------------------
  // Helpful Warnings (severity: 'WARNING')
  // --------------------------------------------------------------------------

  // 1. Missing CPU Cooler
  if (cpu && !cpu.specs.includesCooler && !cpuCooler) {
    issues.push({
      severity: 'WARNING',
      code: 'MISSING_CPU_COOLER',
      message: `${cpu.name} does not include a stock cooler. Add a compatible CPU cooler.`,
      involvedCategories: ['CPU', 'CPU_COOLER'],
    });
  }

  // 2. Cooler Thermal Headroom
  if (cpu && cpuCooler && cpu.specs.tdpWatts > cpuCooler.specs.maxTdpWatts) {
    issues.push({
      severity: 'WARNING',
      code: 'COOLER_TDP_INSUFFICIENT',
      message: `CPU TDP (${cpu.specs.tdpWatts}W) exceeds CPU Cooler thermal rating (${cpuCooler.specs.maxTdpWatts}W), which may cause thermal throttling under heavy load.`,
      involvedCategories: ['CPU', 'CPU_COOLER'],
    });
  }

  // 3. No Display Output
  if (cpu && !cpu.specs.integratedGraphics && !gpu) {
    issues.push({
      severity: 'WARNING',
      code: 'NO_DISPLAY_OUTPUT',
      message: `${cpu.name} has no integrated graphics. A dedicated GPU is required for display output.`,
      involvedCategories: ['CPU', 'GPU'],
    });
  }

  // 4. Tight PSU Headroom
  if (
    psu &&
    psu.specs.wattage >= wattageBreakdown.estimatedTotalWatts &&
    (psu.specs.wattage < wattageBreakdown.recommendedPsuWatts ||
      (gpu ? psu.specs.wattage < gpu.specs.recommendedPsuWatts : false))
  ) {
    const targetWatts = Math.max(
      wattageBreakdown.recommendedPsuWatts,
      gpu ? gpu.specs.recommendedPsuWatts : 0
    );
    issues.push({
      severity: 'WARNING',
      code: 'PSU_TIGHT_HEADROOM',
      message: `PSU (${psu.specs.wattage}W) covers estimated draw (${wattageBreakdown.estimatedTotalWatts}W) but has tight transient spike headroom; ${targetWatts}W+ is recommended.`,
      involvedCategories:
        gpu && psu.specs.wattage < gpu.specs.recommendedPsuWatts
          ? ['PSU', 'GPU']
          : ['PSU'],
    });
  }

  // 5. High-Wattage NVIDIA GPU on Non-ATX 3.0 PSU
  if (
    gpu &&
    psu &&
    gpu.specs.chipsetBrand === 'NVIDIA' &&
    gpu.specs.tdpWatts >= HIGH_TDP_NVIDIA_THRESHOLD_WATTS &&
    psu.specs.atx3Ready === false
  ) {
    issues.push({
      severity: 'WARNING',
      code: 'NVIDIA_HIGH_TDP_NON_ATX3_PSU',
      message: `High-wattage NVIDIA GPU (${gpu.name}) paired with a non-ATX 3.0 PSU (${psu.name}) requires a PCIe 8-pin to 12VHPWR/12V-2x6 adapter cable. An ATX 3.0+ PSU is recommended.`,
      involvedCategories: ['GPU', 'PSU'],
    });
  }

  // 6. Mismatched Multi-Kit RAM (speedMhz or casLatency)
  if (ramKits.length > 1 && distinctRamTypes.size === 1) {
    const distinctSpeeds = new Set(ramKits.map((k) => k.specs.speedMhz));
    const distinctLatencies = new Set(
      ramKits.map((k) => k.specs.casLatency.toUpperCase())
    );
    if (distinctSpeeds.size > 1 || distinctLatencies.size > 1) {
      issues.push({
        severity: 'WARNING',
        code: 'RAM_MISMATCHED_SPECS',
        message:
          'Multiple RAM kits have mismatched speed or CAS latency; all modules will downclock to the slowest kit and XMP/EXPO stability may require manual tuning.',
        involvedCategories: ['RAM'],
      });
    }
  }

  // 7. AIO Radiator + Long GPU Front-Mount Clearance
  if (
    cpuCooler &&
    gpu &&
    pcCase &&
    cpuCooler.specs.coolerType === 'AIO' &&
    gpu.specs.lengthMm <= pcCase.specs.maxGpuLengthMm &&
    gpu.specs.lengthMm >
      pcCase.specs.maxGpuLengthMm - AIO_FRONT_MOUNT_CLEARANCE_MARGIN_MM
  ) {
    issues.push({
      severity: 'WARNING',
      code: 'AIO_LONG_GPU_FRONT_MOUNT_CLEARANCE',
      message: `Long GPU (${gpu.specs.lengthMm}mm) paired with an AIO liquid cooler in ${pcCase.name} (${pcCase.specs.maxGpuLengthMm}mm max): front-mounting a radiator reduces GPU clearance by ~27–55mm. Top-mount the radiator or verify chassis clearance.`,
      involvedCategories: ['CPU_COOLER', 'GPU', 'CASE'],
    });
  }

  const errors = issues.filter((i) => i.severity === 'ERROR');
  const warnings = issues.filter((i) => i.severity === 'WARNING');

  return {
    isCompatible: errors.length === 0,
    issues,
    errors,
    warnings,
    wattageBreakdown,
  };
}

// ============================================================================
// Smart Part Picker Candidate Filter Helpers
// ============================================================================

export function checkCandidateCompatibility(
  candidate: AnyBuildPart,
  currentBuild: BuildPartsInput | readonly AnyBuildPart[],
  options?: CandidateCompatibilityOptions
): CandidateCompatibilityResult {
  const baseNormalized = normalizeBuildParts(currentBuild);
  const baselineResult = evaluateBuildCompatibility(baseNormalized);
  const multiSlotMode = options?.multiSlotMode ?? 'append';

  const nextBuild: BuildPartsInput = {
    cpu: baseNormalized.cpu,
    cpuCooler: baseNormalized.cpuCooler,
    motherboard: baseNormalized.motherboard,
    ram: [...baseNormalized.ram],
    storage: [...baseNormalized.storage],
    gpu: baseNormalized.gpu,
    case: baseNormalized.case,
    psu: baseNormalized.psu,
  };

  switch (candidate.category) {
    case 'CPU':
      nextBuild.cpu = { ...candidate, quantity: 1 };
      break;
    case 'CPU_COOLER':
      nextBuild.cpuCooler = { ...candidate, quantity: 1 };
      break;
    case 'MOTHERBOARD':
      nextBuild.motherboard = { ...candidate, quantity: 1 };
      break;
    case 'RAM':
      nextBuild.ram =
        multiSlotMode === 'replace'
          ? expandByQuantity([candidate])
          : [...baseNormalized.ram, ...expandByQuantity([candidate])];
      break;
    case 'STORAGE':
      nextBuild.storage =
        multiSlotMode === 'replace'
          ? expandByQuantity([candidate])
          : [...baseNormalized.storage, ...expandByQuantity([candidate])];
      break;
    case 'GPU':
      nextBuild.gpu = { ...candidate, quantity: 1 };
      break;
    case 'CASE':
      nextBuild.case = { ...candidate, quantity: 1 };
      break;
    case 'PSU':
      nextBuild.psu = { ...candidate, quantity: 1 };
      break;
  }

  const simulated = evaluateBuildCompatibility(nextBuild);
  const hadBaselinePsuShortage = baselineResult.errors.some(
    (err) => err.code === 'PSU_INSUFFICIENT_WATTAGE'
  );
  const increasedPowerDraw =
    simulated.wattageBreakdown.estimatedTotalWatts >
    baselineResult.wattageBreakdown.estimatedTotalWatts;

  const relevantIssues = simulated.issues.filter((issue) => {
    if (issue.involvedCategories.includes(candidate.category)) {
      return true;
    }
    // Flag PSU wattage overflow only if the baseline PSU was sufficient and adding
    // this power-drawing component newly pushed total draw past PSU wattage
    if (
      issue.code === 'PSU_INSUFFICIENT_WATTAGE' &&
      !hadBaselinePsuShortage &&
      increasedPowerDraw
    ) {
      return true;
    }
    return false;
  });

  const errors = relevantIssues.filter((i) => i.severity === 'ERROR');
  const warnings = relevantIssues.filter((i) => i.severity === 'WARNING');

  return {
    compatible: errors.length === 0,
    errors,
    warnings,
  };
}

export function isCandidateCompatibleWithBuild(
  candidate: AnyBuildPart,
  currentBuild: BuildPartsInput | readonly AnyBuildPart[],
  options?: CandidateCompatibilityOptions
): boolean {
  return checkCandidateCompatibility(candidate, currentBuild, options)
    .compatible;
}
