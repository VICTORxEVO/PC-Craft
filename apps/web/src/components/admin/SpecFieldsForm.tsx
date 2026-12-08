'use client';

import type { HardwareCategory } from '@ibuildit/shared';
import { Input } from '@/components/ui/primitives';

const SOCKETS = ['AM5', 'AM4', 'LGA1700', 'LGA1851'] as const;
const MEMORY_TYPES = ['DDR4', 'DDR5'] as const;
const FORM_FACTORS = ['E_ATX', 'ATX', 'MICRO_ATX', 'MINI_ITX'] as const;
const RADIATOR_SIZES = [120, 240, 280, 360, 420] as const;
const PSU_FORM_FACTORS = ['ATX', 'SFX'] as const;

export function getDefaultSpecsForCategory(
  category: HardwareCategory
): Record<string, unknown> {
  switch (category) {
    case 'CPU':
      return {
        socket: 'AM5',
        cores: 8,
        threads: 16,
        baseClockGhz: 4.2,
        boostClockGhz: 5.0,
        l3CacheMb: 32,
        tdpWatts: 105,
        supportedMemoryTypes: ['DDR5'],
        integratedGraphics: true,
        includesCooler: false,
      };
    case 'CPU_COOLER':
      return {
        coolerType: 'AIR',
        supportedSockets: ['AM5', 'AM4', 'LGA1700'],
        heightMm: 155,
        radiatorSizeMm: null,
        maxTdpWatts: 220,
        noiseLevelDb: 26,
      };
    case 'MOTHERBOARD':
      return {
        socket: 'AM5',
        chipset: 'B650',
        formFactor: 'ATX',
        memoryType: 'DDR5',
        memorySlots: 4,
        maxMemoryGb: 192,
        m2Slots: 3,
        sataPorts: 4,
        wifiIncluded: true,
        pcieGpuGeneration: '5.0',
      };
    case 'RAM':
      return {
        memoryType: 'DDR5',
        speedMhz: 6000,
        modulesCount: 2,
        moduleCapacityGb: 16,
        totalCapacityGb: 32,
        casLatency: 'CL30',
        rgb: false,
      };
    case 'STORAGE':
      return {
        storageType: 'NVME_M2',
        capacityGb: 1000,
        interface: 'PCIe 4.0 x4',
        formFactor: 'M.2 2280',
        readSpeedMb: 7000,
        writeSpeedMb: 6000,
      };
    case 'GPU':
      return {
        chipsetBrand: 'NVIDIA',
        chipset: 'GeForce RTX 4070 Super',
        vramGb: 12,
        vramType: 'GDDR6X',
        lengthMm: 295,
        slotWidth: 2.5,
        tdpWatts: 220,
        recommendedPsuWatts: 650,
        boostClockMhz: 2475,
      };
    case 'CASE':
      return {
        caseType: 'MID_TOWER',
        supportedFormFactors: ['ATX', 'MICRO_ATX', 'MINI_ITX'],
        maxGpuLengthMm: 360,
        maxCpuCoolerHeightMm: 170,
        supportedRadiatorSizesMm: [240, 280, 360],
        driveBays35: 2,
        psuFormFactor: ['ATX'],
        includedFansCount: 3,
      };
    case 'PSU':
      return {
        wattage: 850,
        efficiencyRating: '80+ Gold',
        modular: 'FULL',
        formFactor: 'ATX',
        atx3Ready: true,
      };
  }
}

const selectClass =
  'h-10 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 text-sm text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none focus:ring-2 focus:ring-[color-mix(in_srgb,var(--accent-primary)_25%,transparent)]';

interface SpecFieldsFormProps {
  category: HardwareCategory;
  specs: Record<string, unknown>;
  onChange: (nextSpecs: Record<string, unknown>) => void;
}

export function SpecFieldsForm({
  category,
  specs,
  onChange,
}: SpecFieldsFormProps) {
  const setField = (key: string, value: unknown) => {
    onChange({ ...specs, [key]: value });
  };

  const toggleArrayValue = <T extends string | number>(
    key: string,
    item: T
  ) => {
    const current = Array.isArray(specs[key]) ? (specs[key] as T[]) : [];
    const exists = current.includes(item);
    const next = exists
      ? current.filter((v) => v !== item)
      : [...current, item];
    setField(key, next);
  };

  const numVal = (key: string) => {
    const v = specs[key];
    return typeof v === 'number' && !Number.isNaN(v) ? v : '';
  };

  const strVal = (key: string) => {
    const v = specs[key];
    return typeof v === 'string' ? v : '';
  };

  const boolVal = (key: string) => Boolean(specs[key]);

  const parseNum = (raw: string, isFloat = false) => {
    if (raw === '') return 0;
    return isFloat ? parseFloat(raw) : parseInt(raw, 10);
  };

  switch (category) {
    case 'CPU':
      return (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs font-semibold">Socket *</label>
            <select
              className={selectClass}
              value={strVal('socket')}
              onChange={(e) => setField('socket', e.target.value)}
            >
              {SOCKETS.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">Cores *</label>
            <Input
              type="number"
              min={1}
              value={numVal('cores')}
              onChange={(e) => setField('cores', parseNum(e.target.value))}
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">Threads *</label>
            <Input
              type="number"
              min={1}
              value={numVal('threads')}
              onChange={(e) => setField('threads', parseNum(e.target.value))}
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">
              Base Clock (GHz) *
            </label>
            <Input
              type="number"
              step="0.1"
              min={0.5}
              value={numVal('baseClockGhz')}
              onChange={(e) =>
                setField('baseClockGhz', parseNum(e.target.value, true))
              }
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">
              Boost Clock (GHz) *
            </label>
            <Input
              type="number"
              step="0.1"
              min={0.5}
              value={numVal('boostClockGhz')}
              onChange={(e) =>
                setField('boostClockGhz', parseNum(e.target.value, true))
              }
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">
              L3 Cache (MB) *
            </label>
            <Input
              type="number"
              min={0}
              value={numVal('l3CacheMb')}
              onChange={(e) => setField('l3CacheMb', parseNum(e.target.value))}
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">
              TDP (Watts) *
            </label>
            <Input
              type="number"
              min={15}
              value={numVal('tdpWatts')}
              onChange={(e) => setField('tdpWatts', parseNum(e.target.value))}
            />
          </div>
          <div className="sm:col-span-2">
            <label className="mb-1.5 block text-xs font-semibold">
              Supported Memory Types *
            </label>
            <div className="flex flex-wrap gap-2">
              {MEMORY_TYPES.map((mem) => {
                const active =
                  Array.isArray(specs.supportedMemoryTypes) &&
                  (specs.supportedMemoryTypes as string[]).includes(mem);
                return (
                  <button
                    key={mem}
                    type="button"
                    onClick={() =>
                      toggleArrayValue('supportedMemoryTypes', mem)
                    }
                    className={`cursor-pointer rounded-xl border px-3 py-1.5 text-xs font-medium ${
                      active
                        ? 'border-[var(--accent-primary)] bg-[color-mix(in_srgb,var(--accent-primary)_14%,transparent)] text-[var(--accent-primary)]'
                        : 'border-[var(--border-subtle)] text-[var(--text-secondary)]'
                    }`}
                  >
                    {mem}
                  </button>
                );
              })}
            </div>
          </div>
          <label className="flex cursor-pointer items-center gap-2 text-xs font-medium">
            <input
              type="checkbox"
              checked={boolVal('integratedGraphics')}
              onChange={(e) =>
                setField('integratedGraphics', e.target.checked)
              }
              className="h-4 w-4 accent-[var(--accent-primary)]"
            />
            Integrated Graphics (iGPU)
          </label>
          <label className="flex cursor-pointer items-center gap-2 text-xs font-medium">
            <input
              type="checkbox"
              checked={boolVal('includesCooler')}
              onChange={(e) => setField('includesCooler', e.target.checked)}
              className="h-4 w-4 accent-[var(--accent-primary)]"
            />
            Includes Stock Cooler
          </label>
        </div>
      );

    case 'CPU_COOLER': {
      const coolerType = strVal('coolerType') || 'AIR';
      return (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs font-semibold">
              Cooler Type *
            </label>
            <select
              className={selectClass}
              value={coolerType}
              onChange={(e) => {
                const nextType = e.target.value;
                onChange({
                  ...specs,
                  coolerType: nextType,
                  radiatorSizeMm: nextType === 'AIO' ? 240 : null,
                });
              }}
            >
              <option value="AIR">Air Cooler</option>
              <option value="AIO">AIO Liquid Cooler</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">
              {coolerType === 'AIR' ? 'Tower Height (mm) *' : 'Pump Height (mm) *'}
            </label>
            <Input
              type="number"
              min={20}
              value={numVal('heightMm')}
              onChange={(e) => setField('heightMm', parseNum(e.target.value))}
            />
          </div>
          {coolerType === 'AIO' && (
            <div>
              <label className="mb-1 block text-xs font-semibold">
                Radiator Size (mm) *
              </label>
              <select
                className={selectClass}
                value={String(specs.radiatorSizeMm ?? 240)}
                onChange={(e) =>
                  setField('radiatorSizeMm', parseInt(e.target.value, 10))
                }
              >
                {RADIATOR_SIZES.map((sz) => (
                  <option key={sz} value={sz}>
                    {sz} mm
                  </option>
                ))}
              </select>
            </div>
          )}
          <div>
            <label className="mb-1 block text-xs font-semibold">
              Max Thermal Rating (TDP W) *
            </label>
            <Input
              type="number"
              min={65}
              value={numVal('maxTdpWatts')}
              onChange={(e) =>
                setField('maxTdpWatts', parseNum(e.target.value))
              }
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">
              Noise Level (dBA)
            </label>
            <Input
              type="number"
              step="0.5"
              min={0}
              value={numVal('noiseLevelDb')}
              onChange={(e) =>
                setField('noiseLevelDb', parseNum(e.target.value, true))
              }
            />
          </div>
          <div className="sm:col-span-2 lg:col-span-3">
            <label className="mb-1.5 block text-xs font-semibold">
              Supported CPU Sockets *
            </label>
            <div className="flex flex-wrap gap-2">
              {SOCKETS.map((sock) => {
                const active =
                  Array.isArray(specs.supportedSockets) &&
                  (specs.supportedSockets as string[]).includes(sock);
                return (
                  <button
                    key={sock}
                    type="button"
                    onClick={() => toggleArrayValue('supportedSockets', sock)}
                    className={`cursor-pointer rounded-xl border px-3 py-1.5 text-xs font-medium ${
                      active
                        ? 'border-[var(--accent-primary)] bg-[color-mix(in_srgb,var(--accent-primary)_14%,transparent)] text-[var(--accent-primary)]'
                        : 'border-[var(--border-subtle)] text-[var(--text-secondary)]'
                    }`}
                  >
                    {sock}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      );
    }

    case 'MOTHERBOARD':
      return (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs font-semibold">Socket *</label>
            <select
              className={selectClass}
              value={strVal('socket')}
              onChange={(e) => setField('socket', e.target.value)}
            >
              {SOCKETS.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">Chipset *</label>
            <Input
              value={strVal('chipset')}
              onChange={(e) => setField('chipset', e.target.value)}
              placeholder="B650, X870E, Z790..."
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">
              Form Factor *
            </label>
            <select
              className={selectClass}
              value={strVal('formFactor')}
              onChange={(e) => setField('formFactor', e.target.value)}
            >
              {FORM_FACTORS.map((ff) => (
                <option key={ff} value={ff}>
                  {ff.replace('_', '-')}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">
              Memory Type *
            </label>
            <select
              className={selectClass}
              value={strVal('memoryType')}
              onChange={(e) => setField('memoryType', e.target.value)}
            >
              {MEMORY_TYPES.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">
              DIMM Slots *
            </label>
            <Input
              type="number"
              min={2}
              max={8}
              value={numVal('memorySlots')}
              onChange={(e) =>
                setField('memorySlots', parseNum(e.target.value))
              }
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">
              Max Memory (GB) *
            </label>
            <Input
              type="number"
              min={32}
              value={numVal('maxMemoryGb')}
              onChange={(e) =>
                setField('maxMemoryGb', parseNum(e.target.value))
              }
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">
              M.2 NVMe Slots *
            </label>
            <Input
              type="number"
              min={0}
              value={numVal('m2Slots')}
              onChange={(e) => setField('m2Slots', parseNum(e.target.value))}
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">
              SATA III Ports *
            </label>
            <Input
              type="number"
              min={0}
              value={numVal('sataPorts')}
              onChange={(e) => setField('sataPorts', parseNum(e.target.value))}
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">
              PCIe GPU Gen *
            </label>
            <select
              className={selectClass}
              value={strVal('pcieGpuGeneration')}
              onChange={(e) => setField('pcieGpuGeneration', e.target.value)}
            >
              <option value="4.0">PCIe 4.0</option>
              <option value="5.0">PCIe 5.0</option>
            </select>
          </div>
          <label className="flex cursor-pointer items-center gap-2 text-xs font-medium">
            <input
              type="checkbox"
              checked={boolVal('wifiIncluded')}
              onChange={(e) => setField('wifiIncluded', e.target.checked)}
              className="h-4 w-4 accent-[var(--accent-primary)]"
            />
            Built-in Wi-Fi
          </label>
        </div>
      );

    case 'RAM':
      return (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs font-semibold">
              Memory Type *
            </label>
            <select
              className={selectClass}
              value={strVal('memoryType')}
              onChange={(e) => setField('memoryType', e.target.value)}
            >
              {MEMORY_TYPES.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">
              Speed (MHz) *
            </label>
            <Input
              type="number"
              min={1600}
              value={numVal('speedMhz')}
              onChange={(e) => setField('speedMhz', parseNum(e.target.value))}
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">
              CAS Latency *
            </label>
            <Input
              value={strVal('casLatency')}
              onChange={(e) => setField('casLatency', e.target.value)}
              placeholder="CL30"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">
              Modules Count *
            </label>
            <Input
              type="number"
              min={1}
              max={8}
              value={numVal('modulesCount')}
              onChange={(e) => {
                const count = parseNum(e.target.value);
                const perMod = Number(specs.moduleCapacityGb ?? 16);
                onChange({
                  ...specs,
                  modulesCount: count,
                  totalCapacityGb: count * perMod,
                });
              }}
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">
              Per-Module Capacity (GB) *
            </label>
            <Input
              type="number"
              min={4}
              value={numVal('moduleCapacityGb')}
              onChange={(e) => {
                const perMod = parseNum(e.target.value);
                const count = Number(specs.modulesCount ?? 2);
                onChange({
                  ...specs,
                  moduleCapacityGb: perMod,
                  totalCapacityGb: count * perMod,
                });
              }}
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">
              Total Capacity (GB, auto)
            </label>
            <Input
              type="number"
              disabled
              value={numVal('totalCapacityGb')}
              className="opacity-70"
            />
          </div>
          <label className="flex cursor-pointer items-center gap-2 text-xs font-medium">
            <input
              type="checkbox"
              checked={boolVal('rgb')}
              onChange={(e) => setField('rgb', e.target.checked)}
              className="h-4 w-4 accent-[var(--accent-primary)]"
            />
            RGB Lighting
          </label>
        </div>
      );

    case 'STORAGE':
      return (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs font-semibold">
              Drive Type *
            </label>
            <select
              className={selectClass}
              value={strVal('storageType')}
              onChange={(e) => setField('storageType', e.target.value)}
            >
              <option value="NVME_M2">NVMe M.2 SSD</option>
              <option value="SATA_SSD">2.5&quot; SATA SSD</option>
              <option value="HDD_35">3.5&quot; Hard Drive (HDD)</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">
              Capacity (GB) *
            </label>
            <Input
              type="number"
              min={120}
              value={numVal('capacityGb')}
              onChange={(e) => setField('capacityGb', parseNum(e.target.value))}
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">
              Interface *
            </label>
            <select
              className={selectClass}
              value={strVal('interface')}
              onChange={(e) => setField('interface', e.target.value)}
            >
              <option value="PCIe 5.0 x4">PCIe 5.0 x4</option>
              <option value="PCIe 4.0 x4">PCIe 4.0 x4</option>
              <option value="PCIe 3.0 x4">PCIe 3.0 x4</option>
              <option value="SATA III">SATA III</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">
              Form Factor *
            </label>
            <select
              className={selectClass}
              value={strVal('formFactor')}
              onChange={(e) => setField('formFactor', e.target.value)}
            >
              <option value="M.2 2280">M.2 2280</option>
              <option value="2.5-inch">2.5-inch</option>
              <option value="3.5-inch">3.5-inch</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">
              Seq. Read (MB/s) *
            </label>
            <Input
              type="number"
              min={50}
              value={numVal('readSpeedMb')}
              onChange={(e) =>
                setField('readSpeedMb', parseNum(e.target.value))
              }
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">
              Seq. Write (MB/s) *
            </label>
            <Input
              type="number"
              min={50}
              value={numVal('writeSpeedMb')}
              onChange={(e) =>
                setField('writeSpeedMb', parseNum(e.target.value))
              }
            />
          </div>
        </div>
      );

    case 'GPU':
      return (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs font-semibold">
              Chipset Brand *
            </label>
            <select
              className={selectClass}
              value={strVal('chipsetBrand')}
              onChange={(e) => setField('chipsetBrand', e.target.value)}
            >
              <option value="NVIDIA">NVIDIA</option>
              <option value="AMD">AMD</option>
              <option value="INTEL">Intel</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">
              GPU Model / Chipset *
            </label>
            <Input
              value={strVal('chipset')}
              onChange={(e) => setField('chipset', e.target.value)}
              placeholder="GeForce RTX 4070 Super"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">
              VRAM (GB) *
            </label>
            <Input
              type="number"
              min={4}
              value={numVal('vramGb')}
              onChange={(e) => setField('vramGb', parseNum(e.target.value))}
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">
              VRAM Type *
            </label>
            <select
              className={selectClass}
              value={strVal('vramType')}
              onChange={(e) => setField('vramType', e.target.value)}
            >
              <option value="GDDR6">GDDR6</option>
              <option value="GDDR6X">GDDR6X</option>
              <option value="GDDR7">GDDR7</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">
              Card Length (mm) *
            </label>
            <Input
              type="number"
              min={120}
              value={numVal('lengthMm')}
              onChange={(e) => setField('lengthMm', parseNum(e.target.value))}
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">
              Slot Width *
            </label>
            <Input
              type="number"
              step="0.5"
              min={1}
              value={numVal('slotWidth')}
              onChange={(e) =>
                setField('slotWidth', parseNum(e.target.value, true))
              }
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">
              TDP (Watts) *
            </label>
            <Input
              type="number"
              min={50}
              value={numVal('tdpWatts')}
              onChange={(e) => setField('tdpWatts', parseNum(e.target.value))}
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">
              Recommended PSU (W) *
            </label>
            <Input
              type="number"
              min={300}
              value={numVal('recommendedPsuWatts')}
              onChange={(e) =>
                setField('recommendedPsuWatts', parseNum(e.target.value))
              }
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">
              Boost Clock (MHz) *
            </label>
            <Input
              type="number"
              min={1000}
              value={numVal('boostClockMhz')}
              onChange={(e) =>
                setField('boostClockMhz', parseNum(e.target.value))
              }
            />
          </div>
        </div>
      );

    case 'CASE':
      return (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs font-semibold">
              Chassis Type *
            </label>
            <select
              className={selectClass}
              value={strVal('caseType')}
              onChange={(e) => setField('caseType', e.target.value)}
            >
              <option value="FULL_TOWER">Full Tower</option>
              <option value="MID_TOWER">Mid Tower</option>
              <option value="MINI_TOWER">Mini Tower</option>
              <option value="SFF">Small Form Factor (SFF)</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">
              Max GPU Length (mm) *
            </label>
            <Input
              type="number"
              min={150}
              value={numVal('maxGpuLengthMm')}
              onChange={(e) =>
                setField('maxGpuLengthMm', parseNum(e.target.value))
              }
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">
              Max CPU Cooler Height (mm) *
            </label>
            <Input
              type="number"
              min={40}
              value={numVal('maxCpuCoolerHeightMm')}
              onChange={(e) =>
                setField('maxCpuCoolerHeightMm', parseNum(e.target.value))
              }
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">
              3.5&quot; Drive Bays (driveBays35) *
            </label>
            <Input
              type="number"
              min={0}
              value={numVal('driveBays35')}
              onChange={(e) =>
                setField('driveBays35', parseNum(e.target.value))
              }
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">
              Included Fans Count *
            </label>
            <Input
              type="number"
              min={0}
              value={numVal('includedFansCount')}
              onChange={(e) =>
                setField('includedFansCount', parseNum(e.target.value))
              }
            />
          </div>
          <div className="sm:col-span-2 lg:col-span-3">
            <label className="mb-1.5 block text-xs font-semibold">
              Supported Motherboard Form Factors *
            </label>
            <div className="flex flex-wrap gap-2">
              {FORM_FACTORS.map((ff) => {
                const active =
                  Array.isArray(specs.supportedFormFactors) &&
                  (specs.supportedFormFactors as string[]).includes(ff);
                return (
                  <button
                    key={ff}
                    type="button"
                    onClick={() =>
                      toggleArrayValue('supportedFormFactors', ff)
                    }
                    className={`cursor-pointer rounded-xl border px-3 py-1.5 text-xs font-medium ${
                      active
                        ? 'border-[var(--accent-primary)] bg-[color-mix(in_srgb,var(--accent-primary)_14%,transparent)] text-[var(--accent-primary)]'
                        : 'border-[var(--border-subtle)] text-[var(--text-secondary)]'
                    }`}
                  >
                    {ff.replace('_', '-')}
                  </button>
                );
              })}
            </div>
          </div>
          <div className="sm:col-span-2">
            <label className="mb-1.5 block text-xs font-semibold">
              Supported Radiator Sizes (mm)
            </label>
            <div className="flex flex-wrap gap-2">
              {RADIATOR_SIZES.map((sz) => {
                const active =
                  Array.isArray(specs.supportedRadiatorSizesMm) &&
                  (specs.supportedRadiatorSizesMm as number[]).includes(sz);
                return (
                  <button
                    key={sz}
                    type="button"
                    onClick={() =>
                      toggleArrayValue('supportedRadiatorSizesMm', sz)
                    }
                    className={`cursor-pointer rounded-xl border px-3 py-1.5 text-xs font-medium ${
                      active
                        ? 'border-[var(--accent-primary)] bg-[color-mix(in_srgb,var(--accent-primary)_14%,transparent)] text-[var(--accent-primary)]'
                        : 'border-[var(--border-subtle)] text-[var(--text-secondary)]'
                    }`}
                  >
                    {sz}mm
                  </button>
                );
              })}
            </div>
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold">
              Supported PSU Form Factors *
            </label>
            <div className="flex flex-wrap gap-2">
              {PSU_FORM_FACTORS.map((pf) => {
                const active =
                  Array.isArray(specs.psuFormFactor) &&
                  (specs.psuFormFactor as string[]).includes(pf);
                return (
                  <button
                    key={pf}
                    type="button"
                    onClick={() => toggleArrayValue('psuFormFactor', pf)}
                    className={`cursor-pointer rounded-xl border px-3 py-1.5 text-xs font-medium ${
                      active
                        ? 'border-[var(--accent-primary)] bg-[color-mix(in_srgb,var(--accent-primary)_14%,transparent)] text-[var(--accent-primary)]'
                        : 'border-[var(--border-subtle)] text-[var(--text-secondary)]'
                    }`}
                  >
                    {pf}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      );

    case 'PSU':
      return (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs font-semibold">
              Wattage (W) *
            </label>
            <Input
              type="number"
              min={300}
              step={50}
              value={numVal('wattage')}
              onChange={(e) => setField('wattage', parseNum(e.target.value))}
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">
              Efficiency Rating *
            </label>
            <select
              className={selectClass}
              value={strVal('efficiencyRating')}
              onChange={(e) => setField('efficiencyRating', e.target.value)}
            >
              <option value="80+ White">80+ White</option>
              <option value="80+ Bronze">80+ Bronze</option>
              <option value="80+ Gold">80+ Gold</option>
              <option value="80+ Platinum">80+ Platinum</option>
              <option value="80+ Titanium">80+ Titanium</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">
              Modularity *
            </label>
            <select
              className={selectClass}
              value={strVal('modular')}
              onChange={(e) => setField('modular', e.target.value)}
            >
              <option value="FULL">Full Modular</option>
              <option value="SEMI">Semi Modular</option>
              <option value="NON">Non-Modular</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">
              PSU Form Factor *
            </label>
            <select
              className={selectClass}
              value={strVal('formFactor')}
              onChange={(e) => setField('formFactor', e.target.value)}
            >
              <option value="ATX">ATX</option>
              <option value="SFX">SFX</option>
            </select>
          </div>
          <label className="flex cursor-pointer items-center gap-2 text-xs font-medium sm:col-span-2">
            <input
              type="checkbox"
              checked={boolVal('atx3Ready')}
              onChange={(e) => setField('atx3Ready', e.target.checked)}
              className="h-4 w-4 accent-[var(--accent-primary)]"
            />
            ATX 3.0 / Native 12VHPWR Ready (`atx3Ready`)
          </label>
        </div>
      );
  }
}
