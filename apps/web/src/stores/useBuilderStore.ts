'use client';

import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import {
  type BuildItemInput,
  type BuildPartsInput,
  type CompatibilityEvaluationResult,
  type HardwareCategory,
  CATEGORY_METADATA,
  evaluateBuildCompatibility,
} from '@ibuildit/shared';
import type { BundleDto, CustomBuildDto, ProductDto } from '@/lib/types';
import { isProductAvailable } from '@/lib/format';

export interface BuilderSlotsState {
  cpu: ProductDto | null;
  cpuCooler: ProductDto | null;
  motherboard: ProductDto | null;
  ram: ProductDto[];
  storage: ProductDto[];
  gpu: ProductDto | null;
  case: ProductDto | null;
  psu: ProductDto | null;
}

interface BuilderStore extends BuilderSlotsState {
  buildName: string;
  setBuildName: (name: string) => void;
  setPart: (product: ProductDto) => void;
  replaceMultiItem: (
    category: 'RAM' | 'STORAGE',
    index: number,
    product: ProductDto
  ) => void;
  removeSingleSlot: (
    category: Exclude<HardwareCategory, 'RAM' | 'STORAGE'>
  ) => void;
  removeMultiItem: (category: 'RAM' | 'STORAGE', index: number) => void;
  loadFromBundle: (bundle: BundleDto) => void;
  loadFromSavedBuild: (
    build: CustomBuildDto,
    options?: { skipUnavailable?: boolean }
  ) => void;
  clearBuild: () => void;
}

const EMPTY_SLOTS: BuilderSlotsState = {
  cpu: null,
  cpuCooler: null,
  motherboard: null,
  ram: [],
  storage: [],
  gpu: null,
  case: null,
  psu: null,
};

export const useBuilderStore = create<BuilderStore>()(
  persist(
    (set) => ({
      ...EMPTY_SLOTS,
      buildName: 'My Custom Rig',

      setBuildName: (buildName) => set({ buildName }),

      setPart: (product) =>
        set((state) => {
          switch (product.category) {
            case 'CPU':
              return { cpu: product };
            case 'CPU_COOLER':
              return { cpuCooler: product };
            case 'MOTHERBOARD':
              return { motherboard: product };
            case 'RAM': {
              const maxRam = CATEGORY_METADATA.RAM.maxItems;
              if (state.ram.length >= maxRam) {
                return { ram: [...state.ram.slice(0, maxRam - 1), product] };
              }
              return { ram: [...state.ram, product] };
            }
            case 'STORAGE': {
              const maxStorage = CATEGORY_METADATA.STORAGE.maxItems;
              if (state.storage.length >= maxStorage) {
                return {
                  storage: [...state.storage.slice(0, maxStorage - 1), product],
                };
              }
              return { storage: [...state.storage, product] };
            }
            case 'GPU':
              return { gpu: product };
            case 'CASE':
              return { case: product };
            case 'PSU':
              return { psu: product };
          }
        }),

      replaceMultiItem: (category, index, product) =>
        set((state) => {
          if (category === 'RAM') {
            const next = [...state.ram];
            if (index >= 0 && index < next.length) {
              next[index] = product;
            } else {
              next.push(product);
            }
            return { ram: next };
          }
          const next = [...state.storage];
          if (index >= 0 && index < next.length) {
            next[index] = product;
          } else {
            next.push(product);
          }
          return { storage: next };
        }),

      removeSingleSlot: (category) =>
        set(() => {
          switch (category) {
            case 'CPU':
              return { cpu: null };
            case 'CPU_COOLER':
              return { cpuCooler: null };
            case 'MOTHERBOARD':
              return { motherboard: null };
            case 'GPU':
              return { gpu: null };
            case 'CASE':
              return { case: null };
            case 'PSU':
              return { psu: null };
          }
        }),

      removeMultiItem: (category, index) =>
        set((state) => {
          if (category === 'RAM') {
            return { ram: state.ram.filter((_, idx) => idx !== index) };
          }
          return { storage: state.storage.filter((_, idx) => idx !== index) };
        }),

      loadFromBundle: (bundle) =>
        set(() => {
          const next: BuilderSlotsState = {
            cpu: null,
            cpuCooler: null,
            motherboard: null,
            ram: [],
            storage: [],
            gpu: null,
            case: null,
            psu: null,
          };

          for (const item of bundle.items) {
            switch (item.slotCategory) {
              case 'CPU':
                next.cpu = item.product;
                break;
              case 'CPU_COOLER':
                next.cpuCooler = item.product;
                break;
              case 'MOTHERBOARD':
                next.motherboard = item.product;
                break;
              case 'RAM':
                for (let q = 0; q < item.quantity; q++) {
                  next.ram.push(item.product);
                }
                break;
              case 'STORAGE':
                for (let q = 0; q < item.quantity; q++) {
                  next.storage.push(item.product);
                }
                break;
              case 'GPU':
                next.gpu = item.product;
                break;
              case 'CASE':
                next.case = item.product;
                break;
              case 'PSU':
                next.psu = item.product;
                break;
            }
          }

          return {
            ...next,
            buildName: `${bundle.name} (Custom)`,
          };
        }),

      loadFromSavedBuild: (build, options) =>
        set(() => {
          const next: BuilderSlotsState = {
            cpu: null,
            cpuCooler: null,
            motherboard: null,
            ram: [],
            storage: [],
            gpu: null,
            case: null,
            psu: null,
          };

          for (const item of build.items) {
            const unavailable = !isProductAvailable(item.product, item.quantity);
            if (options?.skipUnavailable && unavailable) {
              continue;
            }
            if (!item.product.isActive) {
              continue;
            }

            switch (item.slotCategory) {
              case 'CPU':
                next.cpu = item.product;
                break;
              case 'CPU_COOLER':
                next.cpuCooler = item.product;
                break;
              case 'MOTHERBOARD':
                next.motherboard = item.product;
                break;
              case 'RAM':
                for (let q = 0; q < item.quantity; q++) {
                  next.ram.push(item.product);
                }
                break;
              case 'STORAGE':
                for (let q = 0; q < item.quantity; q++) {
                  next.storage.push(item.product);
                }
                break;
              case 'GPU':
                next.gpu = item.product;
                break;
              case 'CASE':
                next.case = item.product;
                break;
              case 'PSU':
                next.psu = item.product;
                break;
            }
          }

          return {
            ...next,
            buildName: build.name,
          };
        }),

      clearBuild: () => set({ ...EMPTY_SLOTS, buildName: 'My Custom Rig' }),
    }),
    {
      name: 'ibuildit-builder-v1',
    }
  )
);

export function toBuildPartsInput(state: BuilderSlotsState): BuildPartsInput {
  return {
    cpu: state.cpu
      ? {
          id: state.cpu.id,
          name: state.cpu.name,
          category: 'CPU',
          specs: state.cpu.specs as never,
        }
      : null,
    cpuCooler: state.cpuCooler
      ? {
          id: state.cpuCooler.id,
          name: state.cpuCooler.name,
          category: 'CPU_COOLER',
          specs: state.cpuCooler.specs as never,
        }
      : null,
    motherboard: state.motherboard
      ? {
          id: state.motherboard.id,
          name: state.motherboard.name,
          category: 'MOTHERBOARD',
          specs: state.motherboard.specs as never,
        }
      : null,
    ram: state.ram.map((r) => ({
      id: r.id,
      name: r.name,
      category: 'RAM' as const,
      specs: r.specs as never,
    })),
    storage: state.storage.map((s) => ({
      id: s.id,
      name: s.name,
      category: 'STORAGE' as const,
      specs: s.specs as never,
    })),
    gpu: state.gpu
      ? {
          id: state.gpu.id,
          name: state.gpu.name,
          category: 'GPU',
          specs: state.gpu.specs as never,
        }
      : null,
    case: state.case
      ? {
          id: state.case.id,
          name: state.case.name,
          category: 'CASE',
          specs: state.case.specs as never,
        }
      : null,
    psu: state.psu
      ? {
          id: state.psu.id,
          name: state.psu.name,
          category: 'PSU',
          specs: state.psu.specs as never,
        }
      : null,
  };
}

export function toBuildItemsPayload(
  state: BuilderSlotsState
): BuildItemInput[] {
  const items: BuildItemInput[] = [];
  if (state.cpu) {
    items.push({ productId: state.cpu.id, slotCategory: 'CPU', quantity: 1 });
  }
  if (state.cpuCooler) {
    items.push({
      productId: state.cpuCooler.id,
      slotCategory: 'CPU_COOLER',
      quantity: 1,
    });
  }
  if (state.motherboard) {
    items.push({
      productId: state.motherboard.id,
      slotCategory: 'MOTHERBOARD',
      quantity: 1,
    });
  }
  for (const r of state.ram) {
    const existing = items.find(
      (i) => i.slotCategory === 'RAM' && i.productId === r.id
    );
    if (existing) {
      existing.quantity += 1;
    } else {
      items.push({ productId: r.id, slotCategory: 'RAM', quantity: 1 });
    }
  }
  for (const s of state.storage) {
    const existing = items.find(
      (i) => i.slotCategory === 'STORAGE' && i.productId === s.id
    );
    if (existing) {
      existing.quantity += 1;
    } else {
      items.push({ productId: s.id, slotCategory: 'STORAGE', quantity: 1 });
    }
  }
  if (state.gpu) {
    items.push({ productId: state.gpu.id, slotCategory: 'GPU', quantity: 1 });
  }
  if (state.case) {
    items.push({ productId: state.case.id, slotCategory: 'CASE', quantity: 1 });
  }
  if (state.psu) {
    items.push({ productId: state.psu.id, slotCategory: 'PSU', quantity: 1 });
  }
  return items;
}

export function getBuilderSummary(state: BuilderSlotsState): {
  selectedParts: ProductDto[];
  totalPrice: number;
  compatibility: CompatibilityEvaluationResult;
} {
  const selectedParts: ProductDto[] = [];
  if (state.cpu) selectedParts.push(state.cpu);
  if (state.cpuCooler) selectedParts.push(state.cpuCooler);
  if (state.motherboard) selectedParts.push(state.motherboard);
  selectedParts.push(...state.ram);
  selectedParts.push(...state.storage);
  if (state.gpu) selectedParts.push(state.gpu);
  if (state.case) selectedParts.push(state.case);
  if (state.psu) selectedParts.push(state.psu);

  const totalPrice =
    Math.round(
      selectedParts.reduce((sum, p) => sum + p.effectivePrice, 0) * 100
    ) / 100;

  const compatibility = evaluateBuildCompatibility(toBuildPartsInput(state));

  return { selectedParts, totalPrice, compatibility };
}
