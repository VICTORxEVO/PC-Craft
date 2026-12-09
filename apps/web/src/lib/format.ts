import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatPrice(amount: number): string {
  const hasCents = Math.abs(amount % 1) > 0.005;
  const formatted = new Intl.NumberFormat('en-US', {
    minimumFractionDigits: hasCents ? 2 : 0,
    maximumFractionDigits: hasCents ? 2 : 0,
  }).format(amount);
  return `${formatted} DH`;
}

export function isProductAvailable(
  product: {
    stock: number;
    isActive?: boolean;
    offersCount?: number;
    inStockOffersCount?: number;
  },
  requiredQuantity = 1
): boolean {
  if (product.isActive === false) return false;
  if ((product.offersCount ?? 0) > 0) {
    return (product.inStockOffersCount ?? 0) > 0;
  }
  return product.stock >= requiredQuantity;
}

export function getStockStatusMeta(
  status: 'IN_STOCK' | 'LOW_STOCK' | 'OUT_OF_STOCK' | 'PREORDER'
): { label: string; tone: 'ok' | 'warn' | 'error' | 'amber' } {
  switch (status) {
    case 'IN_STOCK':
      return { label: 'In Stock', tone: 'ok' };
    case 'LOW_STOCK':
      return { label: 'Low Stock', tone: 'warn' };
    case 'PREORDER':
      return { label: 'Pre-Order', tone: 'amber' };
    case 'OUT_OF_STOCK':
    default:
      return { label: 'Out of Stock', tone: 'error' };
  }
}

export function formatWattage(watts: number): string {
  return `${Math.round(watts)}W`;
}

export function formatDate(isoString: string): string {
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(new Date(isoString));
}

const SPEC_LABELS: Record<string, string> = {
  socket: 'CPU Socket',
  cores: 'Cores',
  threads: 'Threads',
  baseClockGhz: 'Base Clock',
  boostClockGhz: 'Boost Clock',
  l3CacheMb: 'L3 Cache',
  tdpWatts: 'TDP',
  supportedMemoryTypes: 'Memory Support',
  integratedGraphics: 'Integrated Graphics',
  includesCooler: 'Stock Cooler Included',
  coolerType: 'Cooler Type',
  supportedSockets: 'Supported Sockets',
  heightMm: 'Cooler Height',
  radiatorSizeMm: 'Radiator Size',
  maxTdpWatts: 'Max Thermal Rating',
  noiseLevelDb: 'Noise Level',
  chipset: 'Chipset',
  formFactor: 'Form Factor',
  memoryType: 'Memory Type',
  memorySlots: 'DIMM Slots',
  maxMemoryGb: 'Max Memory',
  m2Slots: 'M.2 NVMe Slots',
  sataPorts: 'SATA III Ports',
  wifiIncluded: 'Built-in Wi-Fi',
  pcieGpuGeneration: 'PCIe GPU Gen',
  speedMhz: 'Speed',
  modulesCount: 'Modules',
  moduleCapacityGb: 'Per-Module Capacity',
  totalCapacityGb: 'Total Capacity',
  casLatency: 'CAS Latency',
  rgb: 'RGB Lighting',
  storageType: 'Drive Type',
  capacityGb: 'Capacity',
  interface: 'Interface',
  readSpeedMb: 'Seq. Read',
  writeSpeedMb: 'Seq. Write',
  chipsetBrand: 'GPU Architecture',
  vramGb: 'VRAM',
  vramType: 'VRAM Type',
  lengthMm: 'Card Length',
  slotWidth: 'Slot Width',
  recommendedPsuWatts: 'Recommended PSU',
  boostClockMhz: 'Boost Clock',
  caseType: 'Chassis Type',
  supportedFormFactors: 'Motherboard Support',
  maxGpuLengthMm: 'Max GPU Length',
  maxCpuCoolerHeightMm: 'Max Cooler Height',
  supportedRadiatorSizesMm: 'Radiator Support',
  driveBays35: '3.5" Drive Bays',
  psuFormFactor: 'PSU Form Factor',
  includedFansCount: 'Included Fans',
  wattage: 'Output Wattage',
  efficiencyRating: 'Efficiency Rating',
  modular: 'Modularity',
  atx3Ready: 'ATX 3.0 / 12VHPWR',
};

export function formatSpecLabel(key: string): string {
  if (SPEC_LABELS[key]) return SPEC_LABELS[key]!;
  return key
    .replace(/([A-Z])/g, ' $1')
    .replace(/^./, (c) => c.toUpperCase());
}

export function formatSpecValue(key: string, value: unknown): string {
  if (value === null || value === undefined) return '—';
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  if (Array.isArray(value)) {
    if (value.length === 0) return 'None';
    if (key === 'supportedRadiatorSizesMm') {
      return value.map((v) => `${v}mm`).join(', ');
    }
    return value.map((v) => String(v).replaceAll('_', ' ')).join(', ');
  }
  if (typeof value === 'number') {
    if (key.endsWith('Ghz')) return `${value} GHz`;
    if (key.endsWith('Mhz')) return `${value} MHz`;
    if (key.endsWith('Watts') || key === 'wattage') return `${value}W`;
    if (key.endsWith('Mm')) return `${value} mm`;
    if (key.endsWith('Gb')) {
      return value >= 1000 && key === 'capacityGb'
        ? `${value / 1000} TB`
        : `${value} GB`;
    }
    if (key.endsWith('Mb')) {
      return key.includes('Speed') ? `${value.toLocaleString()} MB/s` : `${value} MB`;
    }
    if (key === 'noiseLevelDb') return `${value} dBA`;
    if (key === 'slotWidth') return `${value}-slot`;
    return String(value);
  }
  return String(value).replaceAll('_', ' ');
}
