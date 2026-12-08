import { describe, expect, it } from 'vitest';
import {
  type BuildPart,
  type BuildPartsInput,
  calculateWattageBreakdown,
  checkCandidateCompatibility,
  evaluateBuildCompatibility,
  isCandidateCompatibleWithBuild,
} from './index.js';

// ============================================================================
// Realistic Hardware Fixtures
// ============================================================================

const cpuAm5: BuildPart<'CPU'> = {
  id: 'cpu-7800x3d',
  name: 'AMD Ryzen 7 7800X3D',
  category: 'CPU',
  specs: {
    socket: 'AM5',
    cores: 8,
    threads: 16,
    baseClockGhz: 4.2,
    boostClockGhz: 5.0,
    l3CacheMb: 96,
    tdpWatts: 120,
    supportedMemoryTypes: ['DDR5'],
    integratedGraphics: true,
    includesCooler: false,
  },
};

const cpuIntelNoIgpu: BuildPart<'CPU'> = {
  id: 'cpu-14700kf',
  name: 'Intel Core i7-14700KF',
  category: 'CPU',
  specs: {
    socket: 'LGA1700',
    cores: 20,
    threads: 28,
    baseClockGhz: 3.4,
    boostClockGhz: 5.6,
    l3CacheMb: 33,
    tdpWatts: 253,
    supportedMemoryTypes: ['DDR4', 'DDR5'],
    integratedGraphics: false,
    includesCooler: false,
  },
};

const airCoolerTower: BuildPart<'CPU_COOLER'> = {
  id: 'cooler-pa120',
  name: 'Thermalright Peerless Assassin 120 SE',
  category: 'CPU_COOLER',
  specs: {
    coolerType: 'AIR',
    supportedSockets: ['AM4', 'AM5', 'LGA1700'],
    heightMm: 155,
    radiatorSizeMm: null,
    maxTdpWatts: 245,
  },
};

const aio360: BuildPart<'CPU_COOLER'> = {
  id: 'cooler-aio360',
  name: 'Arctic Liquid Freezer III 360',
  category: 'CPU_COOLER',
  specs: {
    coolerType: 'AIO',
    supportedSockets: ['AM4', 'AM5', 'LGA1700', 'LGA1851'],
    heightMm: 68,
    radiatorSizeMm: 360,
    maxTdpWatts: 300,
  },
};

const moboAm5Atx: BuildPart<'MOTHERBOARD'> = {
  id: 'mobo-b650-atx',
  name: 'MSI MAG B650 Tomahawk WiFi',
  category: 'MOTHERBOARD',
  specs: {
    socket: 'AM5',
    chipset: 'B650',
    formFactor: 'ATX',
    memoryType: 'DDR5',
    memorySlots: 4,
    maxMemoryGb: 192,
    m2Slots: 3,
    sataPorts: 6,
    wifiIncluded: true,
    pcieGpuGeneration: '4.0',
  },
};

const moboLga1700Itx: BuildPart<'MOTHERBOARD'> = {
  id: 'mobo-z790-itx',
  name: 'ASUS ROG Strix Z790-I',
  category: 'MOTHERBOARD',
  specs: {
    socket: 'LGA1700',
    chipset: 'Z790',
    formFactor: 'MINI_ITX',
    memoryType: 'DDR5',
    memorySlots: 2,
    maxMemoryGb: 96,
    m2Slots: 2,
    sataPorts: 2,
    wifiIncluded: true,
    pcieGpuGeneration: '5.0',
  },
};

const ramDdr5Cl30: BuildPart<'RAM'> = {
  id: 'ram-ddr5-6000-cl30',
  name: 'G.Skill Flare X5 32GB (2x16GB) DDR5-6000 CL30',
  category: 'RAM',
  specs: {
    memoryType: 'DDR5',
    speedMhz: 6000,
    modulesCount: 2,
    moduleCapacityGb: 16,
    totalCapacityGb: 32,
    casLatency: 'CL30',
    rgb: false,
  },
};

const ramDdr5Slow: BuildPart<'RAM'> = {
  id: 'ram-ddr5-5200-cl40',
  name: 'Crucial 32GB (2x16GB) DDR5-5200 CL40',
  category: 'RAM',
  specs: {
    memoryType: 'DDR5',
    speedMhz: 5200,
    modulesCount: 2,
    moduleCapacityGb: 16,
    totalCapacityGb: 32,
    casLatency: 'CL40',
    rgb: false,
  },
};

const ramDdr4: BuildPart<'RAM'> = {
  id: 'ram-ddr4-3200',
  name: 'Corsair Vengeance LPX 32GB (2x16GB) DDR4-3200',
  category: 'RAM',
  specs: {
    memoryType: 'DDR4',
    speedMhz: 3200,
    modulesCount: 2,
    moduleCapacityGb: 16,
    totalCapacityGb: 32,
    casLatency: 'CL16',
    rgb: false,
  },
};

const nvmeDrive: BuildPart<'STORAGE'> = {
  id: 'ssd-nvme-2tb',
  name: 'WD Black SN850X 2TB',
  category: 'STORAGE',
  specs: {
    storageType: 'NVME_M2',
    capacityGb: 2000,
    interface: 'PCIe 4.0 x4',
    formFactor: 'M.2 2280',
    readSpeedMb: 7300,
    writeSpeedMb: 6600,
  },
};

const hddDrive: BuildPart<'STORAGE'> = {
  id: 'hdd-4tb',
  name: 'Seagate Barracuda 4TB 3.5"',
  category: 'STORAGE',
  specs: {
    storageType: 'HDD_35',
    capacityGb: 4000,
    interface: 'SATA III',
    formFactor: '3.5-inch',
    readSpeedMb: 190,
    writeSpeedMb: 190,
  },
};

const gpu4070Super: BuildPart<'GPU'> = {
  id: 'gpu-4070-super',
  name: 'ASUS Dual GeForce RTX 4070 Super',
  category: 'GPU',
  specs: {
    chipsetBrand: 'NVIDIA',
    chipset: 'GeForce RTX 4070 Super',
    vramGb: 12,
    vramType: 'GDDR6X',
    lengthMm: 267,
    slotWidth: 2.56,
    tdpWatts: 220,
    recommendedPsuWatts: 650,
    boostClockMhz: 2550,
  },
};

const gpuLong340: BuildPart<'GPU'> = {
  id: 'gpu-4080s-strix',
  name: 'ROG Strix RTX 4080 Super',
  category: 'GPU',
  specs: {
    chipsetBrand: 'NVIDIA',
    chipset: 'GeForce RTX 4080 Super',
    vramGb: 16,
    vramType: 'GDDR6X',
    lengthMm: 340,
    slotWidth: 3.5,
    tdpWatts: 320,
    recommendedPsuWatts: 850,
    boostClockMhz: 2640,
  },
};

const caseMidTower: BuildPart<'CASE'> = {
  id: 'case-north',
  name: 'Fractal Design North',
  category: 'CASE',
  specs: {
    caseType: 'MID_TOWER',
    supportedFormFactors: ['ATX', 'MICRO_ATX', 'MINI_ITX'],
    maxGpuLengthMm: 355,
    maxCpuCoolerHeightMm: 170,
    supportedRadiatorSizesMm: [120, 240, 280, 360],
    driveBays35: 2,
    psuFormFactor: ['ATX'],
    includedFansCount: 2,
  },
};

const caseSffItx: BuildPart<'CASE'> = {
  id: 'case-terra',
  name: 'Fractal Design Terra SFF',
  category: 'CASE',
  specs: {
    caseType: 'SFF',
    supportedFormFactors: ['MINI_ITX'],
    maxGpuLengthMm: 322,
    maxCpuCoolerHeightMm: 77,
    supportedRadiatorSizesMm: [120],
    driveBays35: 0,
    psuFormFactor: ['SFX'],
    includedFansCount: 0,
  },
};

const psu850Atx3: BuildPart<'PSU'> = {
  id: 'psu-rm850e',
  name: 'Corsair RM850e (2025) ATX 3.0',
  category: 'PSU',
  specs: {
    wattage: 850,
    efficiencyRating: '80+ Gold',
    modular: 'FULL',
    formFactor: 'ATX',
    atx3Ready: true,
  },
};

const psu650NonAtx3: BuildPart<'PSU'> = {
  id: 'psu-650-legacy',
  name: 'EVGA SuperNOVA 650 G5',
  category: 'PSU',
  specs: {
    wattage: 650,
    efficiencyRating: '80+ Gold',
    modular: 'FULL',
    formFactor: 'ATX',
    atx3Ready: false,
  },
};

function createValidAm5Build(): BuildPartsInput {
  return {
    cpu: cpuAm5,
    cpuCooler: airCoolerTower,
    motherboard: moboAm5Atx,
    ram: [ramDdr5Cl30],
    storage: [nvmeDrive],
    gpu: gpu4070Super,
    case: caseMidTower,
    psu: psu850Atx3,
  };
}

// ============================================================================
// Compatibility & Wattage Suite
// ============================================================================

describe('evaluateBuildCompatibility & wattage engine', () => {
  it('evaluates a balanced AM5 DDR5 build with zero errors, zero warnings, and exact wattage math', () => {
    const build = createValidAm5Build();
    const result = evaluateBuildCompatibility(build);

    // CPU(120) + GPU(220) + Mobo(55) + RAM(2*5=10) + NVMe(8) + AirCooler(10) = 423W
    // Recommended PSU = ceil((423 * 1.3) / 50) * 50 = ceil(549.9 / 50) * 50 = 550W
    expect(result.isCompatible).toBe(true);
    expect(result.errors).toEqual([]);
    expect(result.warnings).toEqual([]);
    expect(result.wattageBreakdown).toEqual({
      cpu: 120,
      gpu: 220,
      motherboard: 55,
      ram: 10,
      storage: 8,
      cooling: 25 - 15, // 10W AIR
      estimatedTotalWatts: 423,
      recommendedPsuWatts: 550,
    });
  });

  it('enforces a minimum 450W recommended PSU when a low-power discrete GPU is present', () => {
    const breakdown = calculateWattageBreakdown([
      {
        ...gpu4070Super,
        specs: { ...gpu4070Super.specs, tdpWatts: 115 },
      },
    ]);
    expect(breakdown.estimatedTotalWatts).toBe(115);
    expect(breakdown.recommendedPsuWatts).toBe(450);
  });

  it('detects socket, memory type, RAM slots, and RAM capacity hard errors (#1-#4)', () => {
    const result = evaluateBuildCompatibility({
      cpu: cpuAm5, // AM5, DDR5 only
      motherboard: moboLga1700Itx, // LGA1700, 2 slots, 96GB max
      ram: [
        ramDdr4, // DDR4 (2 sticks, 32GB)
        {
          ...ramDdr5Cl30,
          specs: {
            ...ramDdr5Cl30.specs,
            modulesCount: 2,
            moduleCapacityGb: 48,
            totalCapacityGb: 96,
          },
        },
      ],
    });

    const errorCodes = result.errors.map((e) => e.code);
    expect(result.isCompatible).toBe(false);
    expect(errorCodes).toContain('CPU_MOTHERBOARD_SOCKET_MISMATCH');
    expect(errorCodes).toContain('RAM_MIXED_MEMORY_TYPES');
    expect(errorCodes).toContain('CPU_RAM_MEMORY_TYPE_MISMATCH');
    expect(errorCodes).toContain('MOTHERBOARD_RAM_MEMORY_TYPE_MISMATCH');
    expect(errorCodes).toContain('RAM_SLOTS_EXCEEDED');
    expect(errorCodes).toContain('RAM_CAPACITY_EXCEEDED');
  });

  it('detects cooler socket, motherboard/case form factor, GPU length, air height & AIO radiator errors (#5-#9)', () => {
    const airBuild = evaluateBuildCompatibility({
      cpu: {
        ...cpuIntelNoIgpu,
        specs: { ...cpuIntelNoIgpu.specs, socket: 'LGA1851' },
      },
      cpuCooler: airCoolerTower, // Only AM4/AM5/LGA1700, height 155mm
      motherboard: moboAm5Atx, // ATX
      gpu: gpuLong340, // 340mm
      case: caseSffItx, // MINI_ITX only, max GPU 322mm, max cooler 77mm
    });

    const airCodes = airBuild.errors.map((e) => e.code);
    expect(airCodes).toContain('COOLER_CPU_SOCKET_MISMATCH');
    expect(airCodes).toContain('MOTHERBOARD_CASE_FORM_FACTOR_MISMATCH');
    expect(airCodes).toContain('GPU_CASE_LENGTH_EXCEEDED');
    expect(airCodes).toContain('AIR_COOLER_CASE_HEIGHT_EXCEEDED');

    const aioBuild = evaluateBuildCompatibility({
      cpuCooler: aio360, // 360mm radiator
      case: caseSffItx, // Only supports [120]
    });
    expect(aioBuild.errors.map((e) => e.code)).toContain(
      'AIO_RADIATOR_NOT_SUPPORTED_BY_CASE'
    );
  });

  it('detects M.2 slot overflow, SATA port overflow, and 3.5" HDD drive bay overflow (#10-#11)', () => {
    const result = evaluateBuildCompatibility({
      motherboard: moboLga1700Itx, // 2 M.2 slots, 2 SATA ports
      case: caseSffItx, // 0 3.5" HDD drive bays
      storage: [
        { ...nvmeDrive, quantity: 3 }, // 3 NVMe > 2 M.2 slots
        { ...hddDrive, quantity: 3 }, // 3 SATA > 2 SATA ports AND 3 HDD > 0 3.5" bays
      ],
    });

    const codes = result.errors.map((e) => e.code);
    expect(codes).toContain('STORAGE_M2_SLOTS_EXCEEDED');
    expect(codes).toContain('STORAGE_SATA_PORTS_EXCEEDED');
    expect(codes).toContain('CASE_HDD_35_BAYS_EXCEEDED');
  });

  it('detects PSU form factor mismatch and insufficient PSU wattage (#12-#13)', () => {
    const result = evaluateBuildCompatibility({
      cpu: cpuIntelNoIgpu, // 253W
      motherboard: moboLga1700Itx, // 55W
      gpu: gpuLong340, // 320W -> total > 628W
      case: caseSffItx, // SFX only
      psu: {
        ...psu650NonAtx3,
        specs: { ...psu650NonAtx3.specs, wattage: 500, formFactor: 'ATX' },
      },
    });

    const codes = result.errors.map((e) => e.code);
    expect(codes).toContain('PSU_CASE_FORM_FACTOR_MISMATCH');
    expect(codes).toContain('PSU_INSUFFICIENT_WATTAGE');
  });

  it('flags duplicate single-slot parts passed in a flat array', () => {
    const result = evaluateBuildCompatibility([cpuAm5, cpuIntelNoIgpu]);
    expect(result.isCompatible).toBe(false);
    expect(result.errors.map((e) => e.code)).toContain(
      'MULTIPLE_SINGLE_SLOT_PARTS'
    );
  });

  it('triggers all 7 helpful WARNING rules without marking the build incompatible', () => {
    // Warnings #1 (missing cooler) & #3 (no display output)
    const bareCpu = evaluateBuildCompatibility({
      cpu: cpuIntelNoIgpu, // includesCooler: false, integratedGraphics: false
    });
    expect(bareCpu.isCompatible).toBe(true);
    expect(bareCpu.warnings.map((w) => w.code)).toEqual(
      expect.arrayContaining(['MISSING_CPU_COOLER', 'NO_DISPLAY_OUTPUT'])
    );

    // Warnings #2 (cooler TDP), #4 (tight PSU headroom), #5 (NVIDIA >=220W non-ATX3),
    // #6 (mismatched multi-kit RAM), and #7 (AIO + long GPU within 35mm of case max)
    const fullWarningsBuild = evaluateBuildCompatibility({
      cpu: cpuIntelNoIgpu, // 253W TDP
      cpuCooler: {
        ...aio360,
        specs: { ...aio360.specs, maxTdpWatts: 200 }, // < 253W -> COOLER_TDP_INSUFFICIENT
      },
      motherboard: {
        ...moboAm5Atx,
        specs: { ...moboAm5Atx.specs, socket: 'LGA1700' },
      },
      ram: [ramDdr5Cl30, ramDdr5Slow], // 6000 CL30 + 5200 CL40 -> RAM_MISMATCHED_SPECS
      gpu: {
        ...gpuLong340, // 320W NVIDIA, recommendedPSU 850W
        specs: { ...gpuLong340.specs, lengthMm: 330 }, // Case max 355mm -> 330 > 320 -> AIO_LONG_GPU_FRONT_MOUNT_CLEARANCE
      },
      case: caseMidTower, // maxGpuLengthMm: 355
      psu: {
        ...psu650NonAtx3, // atx3Ready: false -> NVIDIA_HIGH_TDP_NON_ATX3_PSU
        specs: { ...psu650NonAtx3.specs, wattage: 750 }, // >= 673W draw, < 850W GPU/recommended -> PSU_TIGHT_HEADROOM
      },
    });

    expect(fullWarningsBuild.isCompatible).toBe(true);
    expect(fullWarningsBuild.warnings.map((w) => w.code)).toEqual(
      expect.arrayContaining([
        'COOLER_TDP_INSUFFICIENT',
        'PSU_TIGHT_HEADROOM',
        'NVIDIA_HIGH_TDP_NON_ATX3_PSU',
        'RAM_MISMATCHED_SPECS',
        'AIO_LONG_GPU_FRONT_MOUNT_CLEARANCE',
      ])
    );
  });

  it('filters candidates accurately via isCandidateCompatibleWithBuild & checkCandidateCompatibility', () => {
    const partialBuild: BuildPartsInput = {
      cpu: cpuAm5,
      // Simulate an existing unrelated conflict between GPU and Case
      gpu: gpuLong340,
      case: caseSffItx,
      psu: {
        ...psu850Atx3,
        specs: { ...psu850Atx3.specs, wattage: 400, formFactor: 'SFX' },
      },
    };

    // Compatible AM5 motherboard is NOT blamed for unrelated GPU/Case conflict
    expect(
      isCandidateCompatibleWithBuild(
        {
          ...moboLga1700Itx,
          specs: { ...moboLga1700Itx.specs, socket: 'AM5' },
        },
        partialBuild
      )
    ).toBe(true);

    // LGA1700 motherboard fails socket check against AM5 CPU
    const badMoboCheck = checkCandidateCompatibility(
      moboLga1700Itx,
      partialBuild
    );
    expect(badMoboCheck.compatible).toBe(false);
    expect(badMoboCheck.errors[0]?.code).toBe(
      'CPU_MOTHERBOARD_SOCKET_MISMATCH'
    );

    // Power-hungry GPU that exceeds an already-chosen 400W PSU is caught
    const tightPsuBuild: BuildPartsInput = {
      cpu: cpuAm5, // 120W
      motherboard: moboAm5Atx, // 55W
      psu: {
        ...psu850Atx3,
        specs: { ...psu850Atx3.specs, wattage: 350 },
      },
    };
    expect(isCandidateCompatibleWithBuild(gpuLong340, tightPsuBuild)).toBe(
      false
    );
    // Whereas adding a 0W PC Case does not trigger PSU wattage blame
    expect(isCandidateCompatibleWithBuild(caseMidTower, tightPsuBuild)).toBe(
      true
    );
  });
});
