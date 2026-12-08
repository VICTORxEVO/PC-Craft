import 'dotenv/config';
import { PrismaClient, Prisma } from '@prisma/client';
import bcrypt from 'bcryptjs';
import {
  type AnyBuildPart,
  type HardwareCategory,
  evaluateBuildCompatibility,
  validateSpecsByCategory,
} from '@ibuildit/shared';

const prisma = new PrismaClient();

interface SeedProductDef {
  slug: string;
  sku: string;
  name: string;
  brand: string;
  category: HardwareCategory;
  price: number;
  discountPrice?: number;
  stock: number;
  isFeatured?: boolean;
  description: string;
  imageUrl: string;
  specs: Record<string, unknown>;
}

const PRODUCTS: SeedProductDef[] = [
  // ==========================================================================
  // 1. CPU (6)
  // ==========================================================================
  {
    slug: 'amd-ryzen-5-5600x',
    sku: 'CPU-AMD-5600X',
    name: 'AMD Ryzen 5 5600X',
    brand: 'AMD',
    category: 'CPU',
    price: 134.99,
    stock: 25,
    description:
      'Proven 6-core, 12-thread Zen 3 desktop processor for reliable 1080p gaming builds on AM4, complete with Wraith Stealth cooler.',
    imageUrl: 'https://placehold.co/600x600/28211d/f5efe6?text=Ryzen+5+5600X',
    specs: {
      socket: 'AM4',
      cores: 6,
      threads: 12,
      baseClockGhz: 3.7,
      boostClockGhz: 4.6,
      l3CacheMb: 32,
      tdpWatts: 65,
      supportedMemoryTypes: ['DDR4'],
      integratedGraphics: false,
      includesCooler: true,
    },
  },
  {
    slug: 'amd-ryzen-5-7600x',
    sku: 'CPU-AMD-7600X',
    name: 'AMD Ryzen 5 7600X',
    brand: 'AMD',
    category: 'CPU',
    price: 199.99,
    stock: 30,
    description:
      'High-frequency 6-core, 12-thread Zen 4 processor for modern AM5 DDR5 gaming and compact creator rigs.',
    imageUrl: 'https://placehold.co/600x600/28211d/f5efe6?text=Ryzen+5+7600X',
    specs: {
      socket: 'AM5',
      cores: 6,
      threads: 12,
      baseClockGhz: 4.7,
      boostClockGhz: 5.3,
      l3CacheMb: 32,
      tdpWatts: 105,
      supportedMemoryTypes: ['DDR5'],
      integratedGraphics: true,
      includesCooler: false,
    },
  },
  {
    slug: 'amd-ryzen-7-7800x3d',
    sku: 'CPU-AMD-7800X3D',
    name: 'AMD Ryzen 7 7800X3D',
    brand: 'AMD',
    category: 'CPU',
    price: 399.99,
    discountPrice: 379.99,
    stock: 18,
    isFeatured: true,
    description:
      'Flagship 8-core, 16-thread gaming processor powered by 96MB of 3D V-Cache for class-leading frame rates and efficiency.',
    imageUrl: 'https://placehold.co/600x600/28211d/f0753a?text=Ryzen+7+7800X3D',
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
  },
  {
    slug: 'amd-ryzen-9-7950x',
    sku: 'CPU-AMD-7950X',
    name: 'AMD Ryzen 9 7950X',
    brand: 'AMD',
    category: 'CPU',
    price: 529.99,
    stock: 10,
    description:
      '16-core, 32-thread Zen 4 workstation powerhouse built for 3D rendering, code compilation, and heavy multitasking.',
    imageUrl: 'https://placehold.co/600x600/28211d/f5efe6?text=Ryzen+9+7950X',
    specs: {
      socket: 'AM5',
      cores: 16,
      threads: 32,
      baseClockGhz: 4.5,
      boostClockGhz: 5.7,
      l3CacheMb: 64,
      tdpWatts: 170,
      supportedMemoryTypes: ['DDR5'],
      integratedGraphics: true,
      includesCooler: false,
    },
  },
  {
    slug: 'intel-core-i5-14600k',
    sku: 'CPU-INT-14600K',
    name: 'Intel Core i5-14600K',
    brand: 'Intel',
    category: 'CPU',
    price: 289.99,
    stock: 22,
    description:
      '14-core (6P+8E), 20-thread unlocked hybrid LGA1700 processor supporting both DDR4 and DDR5 memory platforms.',
    imageUrl: 'https://placehold.co/600x600/28211d/f5efe6?text=Core+i5-14600K',
    specs: {
      socket: 'LGA1700',
      cores: 14,
      threads: 20,
      baseClockGhz: 3.5,
      boostClockGhz: 5.3,
      l3CacheMb: 24,
      tdpWatts: 181,
      supportedMemoryTypes: ['DDR4', 'DDR5'],
      integratedGraphics: true,
      includesCooler: false,
    },
  },
  {
    slug: 'intel-core-i7-14700k',
    sku: 'CPU-INT-14700K',
    name: 'Intel Core i7-14700K',
    brand: 'Intel',
    category: 'CPU',
    price: 389.99,
    stock: 14,
    isFeatured: true,
    description:
      '20-core (8P+12E), 28-thread enthusiast processor delivering strong multi-core productivity and high-refresh gaming.',
    imageUrl: 'https://placehold.co/600x600/28211d/f0753a?text=Core+i7-14700K',
    specs: {
      socket: 'LGA1700',
      cores: 20,
      threads: 28,
      baseClockGhz: 3.4,
      boostClockGhz: 5.6,
      l3CacheMb: 33,
      tdpWatts: 253,
      supportedMemoryTypes: ['DDR4', 'DDR5'],
      integratedGraphics: true,
      includesCooler: false,
    },
  },

  // ==========================================================================
  // 2. CPU_COOLER (6)
  // ==========================================================================
  {
    slug: 'thermalright-assassin-x-120-refined-se',
    sku: 'CLR-TR-AX120',
    name: 'Thermalright Assassin X 120 Refined SE',
    brand: 'Thermalright',
    category: 'CPU_COOLER',
    price: 22.9,
    stock: 40,
    description:
      'Compact 4-heatpipe single-tower air cooler offering quiet acoustics and effortless fitment in micro-ATX and mid-tower builds.',
    imageUrl: 'https://placehold.co/600x600/28211d/f5efe6?text=Assassin+X+120',
    specs: {
      coolerType: 'AIR',
      supportedSockets: ['AM4', 'AM5', 'LGA1700'],
      heightMm: 148,
      radiatorSizeMm: null,
      maxTdpWatts: 180,
      noiseLevelDb: 25.6,
    },
  },
  {
    slug: 'thermalright-peerless-assassin-120-se',
    sku: 'CLR-TR-PA120SE',
    name: 'Thermalright Peerless Assassin 120 SE',
    brand: 'Thermalright',
    category: 'CPU_COOLER',
    price: 36.9,
    stock: 35,
    isFeatured: true,
    description:
      '6-heatpipe dual-tower air cooler renowned for rivaling 240mm liquid coolers at a fraction of the price.',
    imageUrl: 'https://placehold.co/600x600/28211d/f0753a?text=Peerless+120+SE',
    specs: {
      coolerType: 'AIR',
      supportedSockets: ['AM4', 'AM5', 'LGA1700'],
      heightMm: 155,
      radiatorSizeMm: null,
      maxTdpWatts: 245,
      noiseLevelDb: 25.6,
    },
  },
  {
    slug: 'noctua-nh-l9x65-chromax-black',
    sku: 'CLR-NOC-L9X65',
    name: 'Noctua NH-L9x65 chromax.black',
    brand: 'Noctua',
    category: 'CPU_COOLER',
    price: 59.95,
    stock: 15,
    description:
      'Premium 65mm low-profile SFF air cooler engineered specifically for compact Mini-ITX cases like the Fractal Terra.',
    imageUrl: 'https://placehold.co/600x600/28211d/f5efe6?text=Noctua+NH-L9x65',
    specs: {
      coolerType: 'AIR',
      supportedSockets: ['AM4', 'AM5', 'LGA1700', 'LGA1851'],
      heightMm: 65,
      radiatorSizeMm: null,
      maxTdpWatts: 130,
      noiseLevelDb: 23.6,
    },
  },
  {
    slug: 'noctua-nh-d15-g2',
    sku: 'CLR-NOC-NHD15G2',
    name: 'Noctua NH-D15 G2',
    brand: 'Noctua',
    category: 'CPU_COOLER',
    price: 149.95,
    stock: 8,
    description:
      'Flagship 8-heatpipe dual-tower air cooler in signature warm brown & bronze with whisper-quiet NF-A14x25r G2 fans.',
    imageUrl: 'https://placehold.co/600x600/28211d/e5a93c?text=Noctua+NH-D15+G2',
    specs: {
      coolerType: 'AIR',
      supportedSockets: ['AM4', 'AM5', 'LGA1700', 'LGA1851'],
      heightMm: 168,
      radiatorSizeMm: null,
      maxTdpWatts: 280,
      noiseLevelDb: 24.8,
    },
  },
  {
    slug: 'corsair-nautilus-240-rs',
    sku: 'CLR-COR-NAUT240',
    name: 'Corsair Nautilus 240 RS AIO',
    brand: 'Corsair',
    category: 'CPU_COOLER',
    price: 99.99,
    stock: 20,
    description:
      'Clean, cable-simplified 240mm all-in-one liquid CPU cooler with high static-pressure RS120 magnetic dome fans.',
    imageUrl: 'https://placehold.co/600x600/28211d/f5efe6?text=Nautilus+240+AIO',
    specs: {
      coolerType: 'AIO',
      supportedSockets: ['AM4', 'AM5', 'LGA1700', 'LGA1851'],
      heightMm: 52,
      radiatorSizeMm: 240,
      maxTdpWatts: 250,
      noiseLevelDb: 30.0,
    },
  },
  {
    slug: 'arctic-liquid-freezer-iii-360',
    sku: 'CLR-ARC-LF3-360',
    name: 'ARCTIC Liquid Freezer III 360',
    brand: 'ARCTIC',
    category: 'CPU_COOLER',
    price: 119.99,
    stock: 16,
    isFeatured: true,
    description:
      'Thick 38mm radiator 360mm AIO liquid cooler with integrated VRM cooling fan, built to tame 250W+ flagship CPUs.',
    imageUrl: 'https://placehold.co/600x600/28211d/f0753a?text=Liquid+Freezer+360',
    specs: {
      coolerType: 'AIO',
      supportedSockets: ['AM4', 'AM5', 'LGA1700', 'LGA1851'],
      heightMm: 68,
      radiatorSizeMm: 360,
      maxTdpWatts: 300,
      noiseLevelDb: 28.0,
    },
  },

  // ==========================================================================
  // 3. MOTHERBOARD (6)
  // ==========================================================================
  {
    slug: 'msi-b550m-pro-vdh-wifi',
    sku: 'MB-MSI-B550M-VDH',
    name: 'MSI B550M PRO-VDH WIFI',
    brand: 'MSI',
    category: 'MOTHERBOARD',
    price: 109.99,
    stock: 24,
    description:
      'Dependable AM4 Micro-ATX motherboard with PCIe 4.0 M.2 heatsink, Wi-Fi, and BIOS Flashback button.',
    imageUrl: 'https://placehold.co/600x600/28211d/f5efe6?text=MSI+B550M+VDH',
    specs: {
      socket: 'AM4',
      chipset: 'B550',
      formFactor: 'MICRO_ATX',
      memoryType: 'DDR4',
      memorySlots: 4,
      maxMemoryGb: 128,
      m2Slots: 2,
      sataPorts: 4,
      wifiIncluded: true,
      pcieGpuGeneration: '4.0',
    },
  },
  {
    slug: 'gigabyte-b650m-aorus-elite-ax',
    sku: 'MB-GIG-B650M-AORUS',
    name: 'GIGABYTE B650M AORUS Elite AX',
    brand: 'GIGABYTE',
    category: 'MOTHERBOARD',
    price: 179.99,
    stock: 19,
    description:
      '12+2+2 phase VRM AM5 Micro-ATX DDR5 motherboard with Wi-Fi 6E, 2.5GbE LAN, and EZ-Latch PCIe/M.2 mounts.',
    imageUrl: 'https://placehold.co/600x600/28211d/f5efe6?text=B650M+AORUS+AX',
    specs: {
      socket: 'AM5',
      chipset: 'B650',
      formFactor: 'MICRO_ATX',
      memoryType: 'DDR5',
      memorySlots: 4,
      maxMemoryGb: 192,
      m2Slots: 2,
      sataPorts: 4,
      wifiIncluded: true,
      pcieGpuGeneration: '4.0',
    },
  },
  {
    slug: 'msi-mag-b650-tomahawk-wifi',
    sku: 'MB-MSI-B650-TOMA',
    name: 'MSI MAG B650 Tomahawk WiFi',
    brand: 'MSI',
    category: 'MOTHERBOARD',
    price: 199.99,
    stock: 26,
    isFeatured: true,
    description:
      'Full-featured ATX AM5 DDR5 motherboard with 14-duet rail VRM, triple M.2 Shield Frozr slots, and Wi-Fi 6E.',
    imageUrl: 'https://placehold.co/600x600/28211d/f0753a?text=B650+Tomahawk',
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
  },
  {
    slug: 'asus-rog-strix-b650e-i-gaming-wifi',
    sku: 'MB-ASU-B650EI-ITX',
    name: 'ASUS ROG Strix B650E-I Gaming WiFi',
    brand: 'ASUS',
    category: 'MOTHERBOARD',
    price: 289.99,
    stock: 9,
    description:
      'Mini-ITX AM5 powerhouse featuring PCIe 5.0 GPU & M.2 support, 10+2 power stages, and USB4 Type-C connectivity.',
    imageUrl: 'https://placehold.co/600x600/28211d/f5efe6?text=ROG+B650E-I+ITX',
    specs: {
      socket: 'AM5',
      chipset: 'B650E',
      formFactor: 'MINI_ITX',
      memoryType: 'DDR5',
      memorySlots: 2,
      maxMemoryGb: 96,
      m2Slots: 2,
      sataPorts: 2,
      wifiIncluded: true,
      pcieGpuGeneration: '5.0',
    },
  },
  {
    slug: 'asus-tuf-gaming-z790-plus-wifi',
    sku: 'MB-ASU-Z790-TUF',
    name: 'ASUS TUF Gaming Z790-Plus WiFi',
    brand: 'ASUS',
    category: 'MOTHERBOARD',
    price: 229.99,
    stock: 15,
    description:
      'Durable LGA1700 ATX DDR5 board with 16+1 DrMOS stages, PCIe 5.0 x16 SafeSlot, and quad PCIe 4.0 M.2 slots.',
    imageUrl: 'https://placehold.co/600x600/28211d/f5efe6?text=TUF+Z790-Plus',
    specs: {
      socket: 'LGA1700',
      chipset: 'Z790',
      formFactor: 'ATX',
      memoryType: 'DDR5',
      memorySlots: 4,
      maxMemoryGb: 192,
      m2Slots: 4,
      sataPorts: 4,
      wifiIncluded: true,
      pcieGpuGeneration: '5.0',
    },
  },
  {
    slug: 'msi-pro-b760-p-wifi-ddr4',
    sku: 'MB-MSI-B760P-D4',
    name: 'MSI PRO B760-P WIFI DDR4',
    brand: 'MSI',
    category: 'MOTHERBOARD',
    price: 149.99,
    stock: 17,
    description:
      'Cost-effective LGA1700 ATX motherboard allowing Intel 12th–14th Gen CPUs to pair with affordable DDR4 memory.',
    imageUrl: 'https://placehold.co/600x600/28211d/f5efe6?text=PRO+B760-P+DDR4',
    specs: {
      socket: 'LGA1700',
      chipset: 'B760',
      formFactor: 'ATX',
      memoryType: 'DDR4',
      memorySlots: 4,
      maxMemoryGb: 128,
      m2Slots: 2,
      sataPorts: 4,
      wifiIncluded: true,
      pcieGpuGeneration: '4.0',
    },
  },

  // ==========================================================================
  // 4. RAM (6)
  // ==========================================================================
  {
    slug: 'corsair-vengeance-lpx-16gb-ddr4-3200',
    sku: 'RAM-COR-16G-D4-3200',
    name: 'Corsair Vengeance LPX 16GB (2x8GB) DDR4-3200 CL16',
    brand: 'Corsair',
    category: 'RAM',
    price: 42.99,
    stock: 40,
    description:
      'Low-profile anodized aluminum DDR4-3200 memory kit guaranteed to clear large dual-tower air coolers.',
    imageUrl: 'https://placehold.co/600x600/28211d/f5efe6?text=Vengeance+16GB+D4',
    specs: {
      memoryType: 'DDR4',
      speedMhz: 3200,
      modulesCount: 2,
      moduleCapacityGb: 8,
      totalCapacityGb: 16,
      casLatency: 'CL16',
      rgb: false,
    },
  },
  {
    slug: 'teamgroup-vulcan-z-32gb-ddr4-3600',
    sku: 'RAM-TG-32G-D4-3600',
    name: 'TEAMGROUP T-Force Vulcan Z 32GB (2x16GB) DDR4-3600 CL18',
    brand: 'TEAMGROUP',
    category: 'RAM',
    price: 64.99,
    stock: 28,
    description:
      'High-bandwidth 32GB DDR4-3600 dual-channel kit ideal for Ryzen 5000 and Intel DDR4 gaming systems.',
    imageUrl: 'https://placehold.co/600x600/28211d/f5efe6?text=Vulcan+Z+32GB+D4',
    specs: {
      memoryType: 'DDR4',
      speedMhz: 3600,
      modulesCount: 2,
      moduleCapacityGb: 16,
      totalCapacityGb: 32,
      casLatency: 'CL18',
      rgb: false,
    },
  },
  {
    slug: 'crucial-pro-32gb-ddr5-5600',
    sku: 'RAM-CRU-32G-D5-5600',
    name: 'Crucial Pro 32GB (2x16GB) DDR5-5600 CL46',
    brand: 'Crucial',
    category: 'RAM',
    price: 89.99,
    stock: 30,
    description:
      'Matte-black low-profile DDR5 memory supporting both Intel XMP 3.0 and AMD EXPO profiles.',
    imageUrl: 'https://placehold.co/600x600/28211d/f5efe6?text=Crucial+32GB+D5',
    specs: {
      memoryType: 'DDR5',
      speedMhz: 5600,
      modulesCount: 2,
      moduleCapacityGb: 16,
      totalCapacityGb: 32,
      casLatency: 'CL46',
      rgb: false,
    },
  },
  {
    slug: 'gskill-flare-x5-32gb-ddr5-6000-cl30',
    sku: 'RAM-GSK-32G-D5-6000',
    name: 'G.Skill Flare X5 32GB (2x16GB) DDR5-6000 CL30',
    brand: 'G.Skill',
    category: 'RAM',
    price: 109.99,
    stock: 32,
    isFeatured: true,
    description:
      'Sweet-spot 6000MT/s CL30 AMD EXPO memory kit with compact 33mm height for effortless air cooler clearance.',
    imageUrl: 'https://placehold.co/600x600/28211d/f0753a?text=Flare+X5+32GB',
    specs: {
      memoryType: 'DDR5',
      speedMhz: 6000,
      modulesCount: 2,
      moduleCapacityGb: 16,
      totalCapacityGb: 32,
      casLatency: 'CL30',
      rgb: false,
    },
  },
  {
    slug: 'corsair-vengeance-rgb-32gb-ddr5-6000-cl30',
    sku: 'RAM-COR-32G-D5-RGB',
    name: 'Corsair Vengeance RGB 32GB (2x16GB) DDR5-6000 CL30',
    brand: 'Corsair',
    category: 'RAM',
    price: 124.99,
    stock: 22,
    description:
      'Tightly screened DDR5-6000 CL30 modules topped with a diffused panoramic light bar perfect for warm amber lighting.',
    imageUrl: 'https://placehold.co/600x600/28211d/e5a93c?text=Vengeance+RGB+32G',
    specs: {
      memoryType: 'DDR5',
      speedMhz: 6000,
      modulesCount: 2,
      moduleCapacityGb: 16,
      totalCapacityGb: 32,
      casLatency: 'CL30',
      rgb: true,
    },
  },
  {
    slug: 'gskill-trident-z5-neo-64gb-ddr5-6000-cl30',
    sku: 'RAM-GSK-64G-D5-6000',
    name: 'G.Skill Trident Z5 Neo RGB 64GB (2x32GB) DDR5-6000 CL30',
    brand: 'G.Skill',
    category: 'RAM',
    price: 214.99,
    stock: 12,
    description:
      'High-capacity 64GB dual-rank DDR5-6000 CL30 workstation & creator kit with brushed aluminum heatspreaders.',
    imageUrl: 'https://placehold.co/600x600/28211d/f5efe6?text=Trident+Z5+64GB',
    specs: {
      memoryType: 'DDR5',
      speedMhz: 6000,
      modulesCount: 2,
      moduleCapacityGb: 32,
      totalCapacityGb: 64,
      casLatency: 'CL30',
      rgb: true,
    },
  },

  // ==========================================================================
  // 5. STORAGE (6)
  // ==========================================================================
  {
    slug: 'kingston-nv2-1tb-nvme',
    sku: 'STR-KNG-NV2-1TB',
    name: 'Kingston NV2 1TB PCIe 4.0 NVMe M.2 SSD',
    brand: 'Kingston',
    category: 'STORAGE',
    price: 62.99,
    stock: 45,
    description:
      'Single-sided M.2 2280 PCIe 4.0 NVMe SSD delivering snappy boot and game load times on a tight budget.',
    imageUrl: 'https://placehold.co/600x600/28211d/f5efe6?text=Kingston+NV2+1TB',
    specs: {
      storageType: 'NVME_M2',
      capacityGb: 1000,
      interface: 'PCIe 4.0 x4',
      formFactor: 'M.2 2280',
      readSpeedMb: 3500,
      writeSpeedMb: 2100,
    },
  },
  {
    slug: 'wd-black-sn850x-1tb-nvme',
    sku: 'STR-WD-SN850X-1TB',
    name: 'WD_BLACK SN850X 1TB PCIe 4.0 NVMe M.2 SSD',
    brand: 'Western Digital',
    category: 'STORAGE',
    price: 89.99,
    stock: 30,
    description:
      'High-end DRAM-equipped PCIe Gen4 SSD reaching 7,300 MB/s sequential reads for OS and competitive titles.',
    imageUrl: 'https://placehold.co/600x600/28211d/f5efe6?text=SN850X+1TB',
    specs: {
      storageType: 'NVME_M2',
      capacityGb: 1000,
      interface: 'PCIe 4.0 x4',
      formFactor: 'M.2 2280',
      readSpeedMb: 7300,
      writeSpeedMb: 6300,
    },
  },
  {
    slug: 'wd-black-sn850x-2tb-nvme',
    sku: 'STR-WD-SN850X-2TB',
    name: 'WD_BLACK SN850X 2TB PCIe 4.0 NVMe M.2 SSD',
    brand: 'Western Digital',
    category: 'STORAGE',
    price: 154.99,
    discountPrice: 139.99,
    stock: 28,
    isFeatured: true,
    description:
      'Spacious 2TB flagship Gen4 NVMe SSD with TLC NAND and onboard DRAM cache for large Steam libraries and 4K video.',
    imageUrl: 'https://placehold.co/600x600/28211d/f0753a?text=SN850X+2TB',
    specs: {
      storageType: 'NVME_M2',
      capacityGb: 2000,
      interface: 'PCIe 4.0 x4',
      formFactor: 'M.2 2280',
      readSpeedMb: 7300,
      writeSpeedMb: 6600,
    },
  },
  {
    slug: 'samsung-990-pro-4tb-nvme',
    sku: 'STR-SAM-990PRO-4TB',
    name: 'Samsung 990 PRO 4TB PCIe 4.0 NVMe M.2 SSD',
    brand: 'Samsung',
    category: 'STORAGE',
    price: 309.99,
    stock: 11,
    description:
      'Massive single-sided 4TB workstation NVMe drive with 7,450 MB/s reads—fits even cramped Mini-ITX M.2 slots.',
    imageUrl: 'https://placehold.co/600x600/28211d/f5efe6?text=990+PRO+4TB',
    specs: {
      storageType: 'NVME_M2',
      capacityGb: 4000,
      interface: 'PCIe 4.0 x4',
      formFactor: 'M.2 2280',
      readSpeedMb: 7450,
      writeSpeedMb: 6900,
    },
  },
  {
    slug: 'crucial-mx500-1tb-sata-ssd',
    sku: 'STR-CRU-MX500-1TB',
    name: 'Crucial MX500 1TB 2.5" SATA III SSD',
    brand: 'Crucial',
    category: 'STORAGE',
    price: 69.99,
    stock: 20,
    description:
      'Reliable DRAM-cached 2.5-inch SATA SSD for expanding secondary storage when M.2 slots are full.',
    imageUrl: 'https://placehold.co/600x600/28211d/f5efe6?text=MX500+1TB+SATA',
    specs: {
      storageType: 'SATA_SSD',
      capacityGb: 1000,
      interface: 'SATA III',
      formFactor: '2.5-inch',
      readSpeedMb: 560,
      writeSpeedMb: 510,
    },
  },
  {
    slug: 'seagate-barracuda-4tb-hdd',
    sku: 'STR-SEA-BARRA-4TB',
    name: 'Seagate BarraCuda 4TB 3.5" SATA HDD',
    brand: 'Seagate',
    category: 'STORAGE',
    price: 84.99,
    stock: 18,
    description:
      'High-capacity 3.5-inch mass storage hard drive for project archives, backups, and media libraries.',
    imageUrl: 'https://placehold.co/600x600/28211d/f5efe6?text=BarraCuda+4TB',
    specs: {
      storageType: 'HDD_35',
      capacityGb: 4000,
      interface: 'SATA III',
      formFactor: '3.5-inch',
      readSpeedMb: 190,
      writeSpeedMb: 190,
    },
  },

  // ==========================================================================
  // 6. GPU (6)
  // ==========================================================================
  {
    slug: 'sapphire-pulse-radeon-rx-7600-8gb',
    sku: 'GPU-SAP-RX7600',
    name: 'Sapphire PULSE Radeon RX 7600 8GB',
    brand: 'Sapphire',
    category: 'GPU',
    price: 269.99,
    stock: 16,
    description:
      'Quiet dual-fan RDNA 3 graphics card purpose-built for smooth high-refresh 1080p esports and AAA gaming.',
    imageUrl: 'https://placehold.co/600x600/28211d/f5efe6?text=RX+7600+8GB',
    specs: {
      chipsetBrand: 'AMD',
      chipset: 'Radeon RX 7600',
      vramGb: 8,
      vramType: 'GDDR6',
      lengthMm: 240,
      slotWidth: 2.0,
      tdpWatts: 165,
      recommendedPsuWatts: 550,
      boostClockMhz: 2755,
    },
  },
  {
    slug: 'msi-ventus-2x-rtx-4060-8gb',
    sku: 'GPU-MSI-RTX4060',
    name: 'MSI GeForce RTX 4060 Ventus 2X Black 8GB OC',
    brand: 'MSI',
    category: 'GPU',
    price: 299.99,
    stock: 20,
    description:
      'Ultra-efficient 115W 199mm compact NVIDIA Ada Lovelace GPU with DLSS 3 Frame Generation and AV1 encoding.',
    imageUrl: 'https://placehold.co/600x600/28211d/f5efe6?text=RTX+4060+8GB',
    specs: {
      chipsetBrand: 'NVIDIA',
      chipset: 'GeForce RTX 4060',
      vramGb: 8,
      vramType: 'GDDR6',
      lengthMm: 199,
      slotWidth: 2.0,
      tdpWatts: 115,
      recommendedPsuWatts: 550,
      boostClockMhz: 2505,
    },
  },
  {
    slug: 'powercolor-hellhound-rx-7800-xt-16gb',
    sku: 'GPU-PWC-RX7800XT',
    name: 'PowerColor Hellhound Radeon RX 7800 XT 16GB',
    brand: 'PowerColor',
    category: 'GPU',
    price: 499.99,
    stock: 14,
    isFeatured: true,
    description:
      '16GB GDDR6 1440p rasterization powerhouse with near-silent triple-fan cooling and dual BIOS switch.',
    imageUrl: 'https://placehold.co/600x600/28211d/f0753a?text=RX+7800+XT+16GB',
    specs: {
      chipsetBrand: 'AMD',
      chipset: 'Radeon RX 7800 XT',
      vramGb: 16,
      vramType: 'GDDR6',
      lengthMm: 322,
      slotWidth: 2.5,
      tdpWatts: 263,
      recommendedPsuWatts: 700,
      boostClockMhz: 2520,
    },
  },
  {
    slug: 'asus-dual-rtx-4070-super-12gb',
    sku: 'GPU-ASU-4070S-DUAL',
    name: 'ASUS Dual GeForce RTX 4070 Super EVO OC 12GB',
    brand: 'ASUS',
    category: 'GPU',
    price: 599.99,
    discountPrice: 579.99,
    stock: 15,
    isFeatured: true,
    description:
      'SFF-friendly 267mm RTX 4070 Super delivering outstanding 1440p ray tracing, DLSS 3.5, and CUDA creator speed.',
    imageUrl: 'https://placehold.co/600x600/28211d/f0753a?text=RTX+4070+Super',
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
  },
  {
    slug: 'gigabyte-gaming-oc-rtx-4070-ti-super-16gb',
    sku: 'GPU-GIG-4070TIS',
    name: 'GIGABYTE GeForce RTX 4070 Ti Super Gaming OC 16GB',
    brand: 'GIGABYTE',
    category: 'GPU',
    price: 799.99,
    stock: 9,
    description:
      '256-bit 16GB GDDR6X GPU bridging high-refresh 1440p Ultra gaming and demanding 4K / AI / Blender workloads.',
    imageUrl: 'https://placehold.co/600x600/28211d/f5efe6?text=RTX+4070+Ti+Super',
    specs: {
      chipsetBrand: 'NVIDIA',
      chipset: 'GeForce RTX 4070 Ti Super',
      vramGb: 16,
      vramType: 'GDDR6X',
      lengthMm: 300,
      slotWidth: 2.8,
      tdpWatts: 285,
      recommendedPsuWatts: 750,
      boostClockMhz: 2655,
    },
  },
  {
    slug: 'asus-proart-rtx-4080-super-16gb',
    sku: 'GPU-ASU-4080S-PROART',
    name: 'ASUS ProArt GeForce RTX 4080 Super OC 16GB',
    brand: 'ASUS',
    category: 'GPU',
    price: 1049.99,
    stock: 7,
    isFeatured: true,
    description:
      'Minimalist matte-black & warm gold accented 300mm 2.5-slot RTX 4080 Super engineered for 4K Ultra rigs and studio builds.',
    imageUrl: 'https://placehold.co/600x600/28211d/e5a93c?text=ProArt+4080+Super',
    specs: {
      chipsetBrand: 'NVIDIA',
      chipset: 'GeForce RTX 4080 Super',
      vramGb: 16,
      vramType: 'GDDR6X',
      lengthMm: 300,
      slotWidth: 2.5,
      tdpWatts: 320,
      recommendedPsuWatts: 850,
      boostClockMhz: 2640,
    },
  },

  // ==========================================================================
  // 7. CASE (6)
  // ==========================================================================
  {
    slug: 'montech-air-100-argb-matx',
    sku: 'CASE-MON-AIR100',
    name: 'Montech AIR 100 ARGB Micro-ATX Tower',
    brand: 'Montech',
    category: 'CASE',
    price: 69.99,
    stock: 22,
    description:
      'High-airflow fine-mesh Micro-ATX chassis bundled with four 120mm fans and a swivel tempered glass side panel.',
    imageUrl: 'https://placehold.co/600x600/28211d/f5efe6?text=Montech+AIR+100',
    specs: {
      caseType: 'MINI_TOWER',
      supportedFormFactors: ['MICRO_ATX', 'MINI_ITX'],
      maxGpuLengthMm: 330,
      maxCpuCoolerHeightMm: 161,
      supportedRadiatorSizesMm: [120, 240, 280],
      driveBays35: 2,
      psuFormFactor: ['ATX'],
      includedFansCount: 4,
    },
  },
  {
    slug: 'nzxt-h5-flow-2024',
    sku: 'CASE-NZX-H5FLOW',
    name: 'NZXT H5 Flow Compact Mid-Tower',
    brand: 'NZXT',
    category: 'CASE',
    price: 94.99,
    stock: 18,
    description:
      'Clean perforated mid-tower ATX case with dedicated bottom PSU shroud intake for direct GPU cooling.',
    imageUrl: 'https://placehold.co/600x600/28211d/f5efe6?text=NZXT+H5+Flow',
    specs: {
      caseType: 'MID_TOWER',
      supportedFormFactors: ['ATX', 'MICRO_ATX', 'MINI_ITX'],
      maxGpuLengthMm: 365,
      maxCpuCoolerHeightMm: 165,
      supportedRadiatorSizesMm: [120, 240, 280],
      driveBays35: 1,
      psuFormFactor: ['ATX'],
      includedFansCount: 2,
    },
  },
  {
    slug: 'fractal-design-north-charcoal-walnut',
    sku: 'CASE-FRC-NORTH-BLK',
    name: 'Fractal Design North (Charcoal Black / Walnut)',
    brand: 'Fractal Design',
    category: 'CASE',
    price: 139.99,
    stock: 16,
    isFeatured: true,
    description:
      'Iconic warm-modern mid-tower featuring real American walnut front slats, brass power button accents, and open mesh airflow.',
    imageUrl: 'https://placehold.co/600x600/28211d/f0753a?text=Fractal+North',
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
  },
  {
    slug: 'lian-li-lancool-216',
    sku: 'CASE-LLI-LC216',
    name: 'Lian Li LANCOOL 216 Airflow Mid-Tower',
    brand: 'Lian Li',
    category: 'CASE',
    price: 99.99,
    stock: 20,
    description:
      'Builder-friendly E-ATX/ATX chassis equipped with dual custom 160mm front intake fans and roomy 392mm GPU clearance.',
    imageUrl: 'https://placehold.co/600x600/28211d/f5efe6?text=LANCOOL+216',
    specs: {
      caseType: 'MID_TOWER',
      supportedFormFactors: ['E_ATX', 'ATX', 'MICRO_ATX', 'MINI_ITX'],
      maxGpuLengthMm: 392,
      maxCpuCoolerHeightMm: 180,
      supportedRadiatorSizesMm: [120, 240, 280, 360],
      driveBays35: 2,
      psuFormFactor: ['ATX'],
      includedFansCount: 3,
    },
  },
  {
    slug: 'fractal-design-north-xl-charcoal',
    sku: 'CASE-FRC-NORTHXL',
    name: 'Fractal Design North XL (Charcoal / Walnut)',
    brand: 'Fractal Design',
    category: 'CASE',
    price: 179.99,
    stock: 10,
    description:
      'Spacious full-tower evolution of the walnut-accented North supporting top-mounted 360mm AIOs and 413mm flagship GPUs.',
    imageUrl: 'https://placehold.co/600x600/28211d/e5a93c?text=Fractal+North+XL',
    specs: {
      caseType: 'FULL_TOWER',
      supportedFormFactors: ['E_ATX', 'ATX', 'MICRO_ATX', 'MINI_ITX'],
      maxGpuLengthMm: 413,
      maxCpuCoolerHeightMm: 185,
      supportedRadiatorSizesMm: [120, 240, 280, 360, 420],
      driveBays35: 2,
      psuFormFactor: ['ATX'],
      includedFansCount: 3,
    },
  },
  {
    slug: 'fractal-design-terra-jade-sff',
    sku: 'CASE-FRC-TERRA',
    name: 'Fractal Design Terra Mini-ITX SFF',
    brand: 'Fractal Design',
    category: 'CASE',
    price: 179.99,
    stock: 11,
    isFeatured: true,
    description:
      '10.4L anodized aluminum small-form-factor case with solid walnut front accent and stepless sliding central spine.',
    imageUrl: 'https://placehold.co/600x600/28211d/f0753a?text=Fractal+Terra+SFF',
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
  },

  // ==========================================================================
  // 8. PSU (6)
  // ==========================================================================
  {
    slug: 'msi-mag-a650bn-650w',
    sku: 'PSU-MSI-A650BN',
    name: 'MSI MAG A650BN 650W 80+ Bronze',
    brand: 'MSI',
    category: 'PSU',
    price: 64.99,
    stock: 30,
    description:
      'Dependable DC-to-DC 650W 80+ Bronze power supply for budget 1080p gaming rigs.',
    imageUrl: 'https://placehold.co/600x600/28211d/f5efe6?text=MAG+A650BN+650W',
    specs: {
      wattage: 650,
      efficiencyRating: '80+ Bronze',
      modular: 'NON',
      formFactor: 'ATX',
      atx3Ready: false,
    },
  },
  {
    slug: 'evga-supernova-750-g6',
    sku: 'PSU-EVG-750G6',
    name: 'EVGA SuperNOVA 750 G6 750W 80+ Gold',
    brand: 'EVGA',
    category: 'PSU',
    price: 104.99,
    stock: 14,
    description:
      'Fully modular 750W 80+ Gold ATX power supply built on a Seasonic platform with traditional 8-pin PCIe cables.',
    imageUrl: 'https://placehold.co/600x600/28211d/f5efe6?text=SuperNOVA+750+G6',
    specs: {
      wattage: 750,
      efficiencyRating: '80+ Gold',
      modular: 'FULL',
      formFactor: 'ATX',
      atx3Ready: false,
    },
  },
  {
    slug: 'corsair-rm750e-750w-atx3',
    sku: 'PSU-COR-RM750E',
    name: 'Corsair RM750e (ATX 3.0) 750W 80+ Gold',
    brand: 'Corsair',
    category: 'PSU',
    price: 99.99,
    stock: 28,
    isFeatured: true,
    description:
      'Zero-RPM quiet fully modular 750W ATX 3.0 power supply with native 12VHPWR / 12V-2x6 GPU cable included.',
    imageUrl: 'https://placehold.co/600x600/28211d/f0753a?text=RM750e+ATX+3.0',
    specs: {
      wattage: 750,
      efficiencyRating: '80+ Gold',
      modular: 'FULL',
      formFactor: 'ATX',
      atx3Ready: true,
    },
  },
  {
    slug: 'seasonic-focus-gx-850-atx3',
    sku: 'PSU-SEA-GX850-ATX3',
    name: 'Seasonic FOCUS GX-850 ATX 3.0 850W 80+ Gold',
    brand: 'Seasonic',
    category: 'PSU',
    price: 129.99,
    stock: 22,
    isFeatured: true,
    description:
      'Gold-standard 850W ATX 3.0 fully modular PSU backed by tight voltage regulation and native 12V-2x6 delivery.',
    imageUrl: 'https://placehold.co/600x600/28211d/f0753a?text=FOCUS+GX-850',
    specs: {
      wattage: 850,
      efficiencyRating: '80+ Gold',
      modular: 'FULL',
      formFactor: 'ATX',
      atx3Ready: true,
    },
  },
  {
    slug: 'be-quiet-pure-power-12-m-1000w',
    sku: 'PSU-BQT-PP12M-1000',
    name: 'be quiet! Pure Power 12 M 1000W 80+ Gold ATX 3.0',
    brand: 'be quiet!',
    category: 'PSU',
    price: 159.99,
    stock: 12,
    description:
      'Whisper-quiet 1000W ATX 3.0 dual-rail PSU providing massive transient spike headroom for 4K flagship GPUs.',
    imageUrl: 'https://placehold.co/600x600/28211d/f5efe6?text=Pure+Power+1000W',
    specs: {
      wattage: 1000,
      efficiencyRating: '80+ Gold',
      modular: 'FULL',
      formFactor: 'ATX',
      atx3Ready: true,
    },
  },
  {
    slug: 'corsair-sf850l-sfx-atx3',
    sku: 'PSU-COR-SF850L',
    name: 'Corsair SF850L 850W 80+ Gold SFX-L ATX 3.0',
    brand: 'Corsair',
    category: 'PSU',
    price: 149.99,
    stock: 13,
    description:
      'Compact SFX form-factor 850W ATX 3.0 fully modular PSU built for high-power Mini-ITX small-form-factor builds.',
    imageUrl: 'https://placehold.co/600x600/28211d/f5efe6?text=Corsair+SF850L+SFX',
    specs: {
      wattage: 850,
      efficiencyRating: '80+ Gold',
      modular: 'FULL',
      formFactor: 'SFX',
      atx3Ready: true,
    },
  },
];

interface SeedBundleDef {
  slug: string;
  name: string;
  tagline: string;
  description: string;
  targetTier: string;
  discountDollars: number;
  coverImageUrl: string;
  isFeatured: boolean;
  partSlugs: Array<{ slug: string; slotCategory: HardwareCategory; quantity?: number }>;
}

const BUNDLES: SeedBundleDef[] = [
  {
    slug: 'esports-forge-1080p',
    name: 'Esports Forge 1080p',
    tagline: 'High-FPS 1080p gaming without wasted spend.',
    description:
      'Built around the Ryzen 5 5600X and Radeon RX 7600 inside a high-airflow Montech mesh tower, tuned for 144Hz+ competitive shooters and smooth AAA 1080p play.',
    targetTier: '1080p Gaming',
    discountDollars: 45,
    coverImageUrl:
      'https://placehold.co/800x600/1e1916/f5efe6?text=Esports+Forge+1080p',
    isFeatured: false,
    partSlugs: [
      { slug: 'amd-ryzen-5-5600x', slotCategory: 'CPU' },
      { slug: 'thermalright-assassin-x-120-refined-se', slotCategory: 'CPU_COOLER' },
      { slug: 'msi-b550m-pro-vdh-wifi', slotCategory: 'MOTHERBOARD' },
      { slug: 'corsair-vengeance-lpx-16gb-ddr4-3200', slotCategory: 'RAM' },
      { slug: 'kingston-nv2-1tb-nvme', slotCategory: 'STORAGE' },
      { slug: 'sapphire-pulse-radeon-rx-7600-8gb', slotCategory: 'GPU' },
      { slug: 'montech-air-100-argb-matx', slotCategory: 'CASE' },
      { slug: 'msi-mag-a650bn-650w', slotCategory: 'PSU' },
    ],
  },
  {
    slug: 'warm-sweetspot-1440p',
    name: 'Warm Sweet Spot 1440p',
    tagline: 'Walnut craftsmanship meets 7800X3D + RTX 4070 Super speed.',
    description:
      'Our signature build pairing AMD’s 3D V-Cache gaming king and NVIDIA’s RTX 4070 Super inside the walnut-slatted Fractal Design North.',
    targetTier: '1440p Enthusiast',
    discountDollars: 85,
    coverImageUrl:
      'https://placehold.co/800x600/1e1916/f0753a?text=Warm+Sweet+Spot+1440p',
    isFeatured: true,
    partSlugs: [
      { slug: 'amd-ryzen-7-7800x3d', slotCategory: 'CPU' },
      { slug: 'thermalright-peerless-assassin-120-se', slotCategory: 'CPU_COOLER' },
      { slug: 'msi-mag-b650-tomahawk-wifi', slotCategory: 'MOTHERBOARD' },
      { slug: 'gskill-flare-x5-32gb-ddr5-6000-cl30', slotCategory: 'RAM' },
      { slug: 'wd-black-sn850x-2tb-nvme', slotCategory: 'STORAGE' },
      { slug: 'asus-dual-rtx-4070-super-12gb', slotCategory: 'GPU' },
      { slug: 'fractal-design-north-charcoal-walnut', slotCategory: 'CASE' },
      { slug: 'corsair-rm750e-750w-atx3', slotCategory: 'PSU' },
    ],
  },
  {
    slug: 'copper-flagship-4k',
    name: 'Copper Flagship 4K',
    tagline: 'Whisper-quiet 4K Ultra & studio rendering powerhouse.',
    description:
      'Combines the Ryzen 7 7800X3D, ARCTIC 360mm liquid cooling, and the warm gold-accented ASUS ProArt RTX 4080 Super inside Fractal North XL.',
    targetTier: '4K Ultra',
    discountDollars: 130,
    coverImageUrl:
      'https://placehold.co/800x600/1e1916/e5a93c?text=Copper+Flagship+4K',
    isFeatured: true,
    partSlugs: [
      { slug: 'amd-ryzen-7-7800x3d', slotCategory: 'CPU' },
      { slug: 'arctic-liquid-freezer-iii-360', slotCategory: 'CPU_COOLER' },
      { slug: 'msi-mag-b650-tomahawk-wifi', slotCategory: 'MOTHERBOARD' },
      { slug: 'corsair-vengeance-rgb-32gb-ddr5-6000-cl30', slotCategory: 'RAM' },
      { slug: 'wd-black-sn850x-2tb-nvme', slotCategory: 'STORAGE' },
      { slug: 'asus-proart-rtx-4080-super-16gb', slotCategory: 'GPU' },
      { slug: 'fractal-design-north-xl-charcoal', slotCategory: 'CASE' },
      { slug: 'seasonic-focus-gx-850-atx3', slotCategory: 'PSU' },
    ],
  },
  {
    slug: 'terra-compact-creator-itx',
    name: 'Terra Compact Creator ITX',
    tagline: '64GB DDR5 & 4TB NVMe studio rig in a 10.4L walnut-trimmed SFF shell.',
    description:
      'Precision-matched Mini-ITX workstation packing 64GB DDR5, 4TB Samsung 990 PRO storage, and an RTX 4070 Super into the anodized Fractal Design Terra.',
    targetTier: 'Workstation',
    discountDollars: 95,
    coverImageUrl:
      'https://placehold.co/800x600/1e1916/f0753a?text=Terra+Creator+ITX',
    isFeatured: true,
    partSlugs: [
      { slug: 'amd-ryzen-5-7600x', slotCategory: 'CPU' },
      { slug: 'noctua-nh-l9x65-chromax-black', slotCategory: 'CPU_COOLER' },
      { slug: 'asus-rog-strix-b650e-i-gaming-wifi', slotCategory: 'MOTHERBOARD' },
      { slug: 'gskill-trident-z5-neo-64gb-ddr5-6000-cl30', slotCategory: 'RAM' },
      { slug: 'samsung-990-pro-4tb-nvme', slotCategory: 'STORAGE' },
      { slug: 'asus-dual-rtx-4070-super-12gb', slotCategory: 'GPU' },
      { slug: 'fractal-design-terra-jade-sff', slotCategory: 'CASE' },
      { slug: 'corsair-sf850l-sfx-atx3', slotCategory: 'PSU' },
    ],
  },
];

async function main() {
  console.log('[seed] Validating all 48 hardware part specs via @ibuildit/shared...');

  for (const prod of PRODUCTS) {
    validateSpecsByCategory(prod.category, prod.specs);
  }

  console.log('[seed] Clearing existing development data...');
  await prisma.orderItem.deleteMany();
  await prisma.order.deleteMany();
  await prisma.buildLike.deleteMany();
  await prisma.buildItem.deleteMany();
  await prisma.customBuild.deleteMany();
  await prisma.bundleItem.deleteMany();
  await prisma.prebuiltBundle.deleteMany();
  await prisma.review.deleteMany();
  await prisma.wishlistItem.deleteMany();
  await prisma.merchantOffer.deleteMany();
  await prisma.merchant.deleteMany();
  await prisma.productImage.deleteMany();
  await prisma.product.deleteMany();
  await prisma.refreshToken.deleteMany();
  await prisma.user.deleteMany();

  const DEFAULT_WOO_SCRAPE_CONFIG = {
    useJsonLd: true,
    priceSelector: '.price ins .woocommerce-Price-amount, .price .woocommerce-Price-amount',
    stockSelector: '.stock',
    inStockKeywords: ['en stock', 'in stock', 'disponible'],
    outOfStockKeywords: ['rupture', 'out of stock', 'indisponible', 'épuisé'],
  };

  const MOROCCAN_STORE_DEFS: Array<{
    name: string;
    slug: string;
    websiteUrl: string;
    city: string;
    deliveryNotes: string;
    initials: string;
    scrapeSelectorConfig?: Record<string, unknown>;
  }> = [
    { name: 'Setup Game', slug: 'setupgame', websiteUrl: 'https://www.setupgame.ma', city: 'Casablanca, Rabat, Tangier, Marrakech', deliveryNotes: '24–48h across Morocco · Multi-city showrooms', initials: 'SG' },
    { name: 'Ultra PC', slug: 'ultrapc', websiteUrl: 'https://www.ultrapc.ma', city: 'Casablanca, Rabat, Marrakech, Tangier, Agadir', deliveryNotes: 'Nationwide express courier · 5 city stores', initials: 'UP', scrapeSelectorConfig: { useJsonLd: true, priceSelector: '.current-price-value, [itemprop="price"]', stockSelector: '#product-availability, .product-availability', inStockKeywords: ['en stock', 'in stock', 'disponible'], outOfStockKeywords: ['rupture', 'indisponible', 'épuisé'] } },
    { name: 'PC Gamer', slug: 'pcgamer-ma', websiteUrl: 'https://www.pcgamer.ma', city: 'Tétouan', deliveryNotes: '24–72h nationwide shipping', initials: 'PG' },
    { name: 'Iris.ma', slug: 'iris-ma', websiteUrl: 'https://www.iris.ma', city: 'Casablanca, Temara', deliveryNotes: 'Authorized distributor · Casablanca & nationwide delivery', initials: 'IR', scrapeSelectorConfig: { useJsonLd: true, priceSelector: '.current-price span[itemprop="price"], .product-price', stockSelector: '#product-availability', inStockKeywords: ['en stock', 'disponible'], outOfStockKeywords: ['rupture', 'indisponible'] } },
    { name: 'TechSpace', slug: 'techspace', websiteUrl: 'https://www.techspace.ma', city: 'Casablanca, Marrakech', deliveryNotes: 'Nationwide delivery · Casablanca & Marrakech', initials: 'TS' },
    { name: 'CasaConfig', slug: 'casaconfig', websiteUrl: 'https://www.casaconfig.ma', city: 'Casablanca', deliveryNotes: 'Casablanca pickup & Morocco-wide shipping', initials: 'CC' },
    { name: 'Osaka', slug: 'osaka', websiteUrl: 'https://www.osaka.ma', city: 'Casablanca, Rabat, Oujda', deliveryNotes: 'Multi-city showrooms & express delivery', initials: 'OS' },
    { name: 'NextLevel PC', slug: 'nextlevel-pc', websiteUrl: 'https://www.nextlevelpc.ma', city: 'Casablanca, Rabat, Marrakech', deliveryNotes: '24–48h express courier across Morocco', initials: 'NL' },
    { name: 'PC Gamer Casa', slug: 'pc-gamer-casa', websiteUrl: 'https://www.pcgamercasa.ma', city: 'Casablanca', deliveryNotes: 'Casablanca specialist · Nationwide delivery', initials: 'GC' },
    { name: 'ZoneTech', slug: 'zonetech', websiteUrl: 'https://zonetech.ma', city: 'Marrakech', deliveryNotes: 'Marrakech (Mhamid) & nationwide shipping', initials: 'ZT' },
    { name: 'PCStore', slug: 'pcstore', websiteUrl: 'https://www.pcstore.ma', city: 'Salé', deliveryNotes: 'Salé / Rabat pickup & Morocco delivery', initials: 'PS' },
    { name: 'IronTech', slug: 'irontech', websiteUrl: 'https://irontech.ma', city: 'Salé', deliveryNotes: 'Salé (Bab Bouhaja) & nationwide shipping', initials: 'IT' },
    { name: 'AgaGaming', slug: 'agagaming', websiteUrl: 'https://www.agagaming.ma', city: 'Agadir', deliveryNotes: 'Agadir store & nationwide delivery', initials: 'AG' },
    { name: 'Link Solutions', slug: 'link-solutions', websiteUrl: 'https://www.linksolutions.ma', city: 'Casablanca', deliveryNotes: 'Casablanca hardware & workstation specialist', initials: 'LS' },
    { name: 'Duga', slug: 'duga', websiteUrl: 'https://www.duga.ma', city: 'Casablanca', deliveryNotes: 'Casablanca showroom & Morocco shipping', initials: 'DG' },
    { name: 'ProGear', slug: 'progear', websiteUrl: 'https://www.progear.ma', city: 'Casablanca', deliveryNotes: 'Gaming peripherals & PC components · Casablanca', initials: 'PR' },
    { name: 'Gigabit', slug: 'gigabit', websiteUrl: 'https://www.gigabit.ma', city: 'Salé / Rabat', deliveryNotes: 'Rabat-Salé express & nationwide shipping', initials: 'GB' },
    { name: 'Workstation', slug: 'workstation', websiteUrl: 'https://www.workstation.ma', city: 'Rabat', deliveryNotes: 'Workstation & creator hardware · Rabat', initials: 'WS' },
    { name: 'Myordi', slug: 'myordi', websiteUrl: 'https://www.myordi.ma', city: 'Casablanca', deliveryNotes: 'Casablanca (Maarif) & nationwide delivery', initials: 'MY' },
    { name: 'Lehardware', slug: 'lehardware', websiteUrl: 'https://www.lehardware.com', city: 'Casablanca', deliveryNotes: 'Casablanca hardware specialist', initials: 'LH' },
    { name: 'Materiel Maroc', slug: 'materiel-maroc', websiteUrl: 'https://www.materielmaroc.com', city: 'Nador', deliveryNotes: 'Nador store & nationwide courier', initials: 'MM' },
    { name: 'IderGame', slug: 'idergame', websiteUrl: 'https://idergame.ma', city: 'Casablanca', deliveryNotes: 'Casablanca (Maarif) & online shipping', initials: 'IG' },
    { name: 'GamingZone', slug: 'gamingzone', websiteUrl: 'https://www.gamingzone.ma', city: 'Rabat (Online)', deliveryNotes: 'Online store · Nationwide delivery', initials: 'GZ' },
    { name: 'Maydan', slug: 'maydan', websiteUrl: 'https://www.maydan.ma', city: 'Casablanca (Online)', deliveryNotes: 'Online store · Nationwide delivery', initials: 'MD' },
    { name: 'Tera Gaming', slug: 'tera-gaming', websiteUrl: 'https://www.tera.ma', city: 'Temara', deliveryNotes: 'Temara / Rabat & Morocco shipping', initials: 'TG' },
    { name: 'MaxGaming', slug: 'maxgaming', websiteUrl: 'https://www.maxgaming.ma', city: 'Sala Al Jadida / Rabat', deliveryNotes: 'Rabat region & nationwide delivery', initials: 'MG' },
    { name: 'SetupDream', slug: 'setupdream', websiteUrl: 'https://www.setupdream.ma', city: 'Rabat', deliveryNotes: 'Rabat (L’Océan) & nationwide shipping', initials: 'SD' },
    { name: 'Rightech', slug: 'rightech', websiteUrl: 'https://www.rightech.ma', city: 'Casablanca, Béni Mellal', deliveryNotes: 'Casablanca & Béni Mellal stores', initials: 'RT' },
    { name: 'Gamer Store Maroc', slug: 'gamer-store-maroc', websiteUrl: 'https://www.gamerstoremaroc.com', city: 'Tangier', deliveryNotes: 'Tangier store & nationwide courier', initials: 'GS' },
    { name: 'Africa Gaming', slug: 'africa-gaming', websiteUrl: 'https://www.africagaming.ma', city: 'Tangier', deliveryNotes: 'Tangier showroom & Morocco shipping', initials: 'AF' },
    { name: 'Espace Gamers', slug: 'espace-gamers', websiteUrl: 'https://www.espacegamers.ma', city: 'Agadir', deliveryNotes: 'Agadir store & nationwide delivery', initials: 'EG' },
    { name: 'Inbit', slug: 'inbit', websiteUrl: 'https://www.inbit.ma', city: 'Casablanca', deliveryNotes: 'Casablanca (Oulfa) & nationwide delivery', initials: 'IB' },
    { name: 'SiliconTech', slug: 'silicontech', websiteUrl: 'https://silicontech.ma', city: 'Inezgane / Agadir', deliveryNotes: 'Agadir / Inezgane & Morocco shipping', initials: 'ST' },
    { name: 'ArtGaming', slug: 'artgaming', websiteUrl: 'https://www.artgaming.ma', city: 'Fez', deliveryNotes: 'Fez store & nationwide delivery', initials: 'AR' },
    { name: 'DigiHub', slug: 'digihub', websiteUrl: 'https://micromagma.ma/seller/DigiHub', city: 'Larache (Marketplace)', deliveryNotes: 'MicroMagma seller · Nationwide shipping', initials: 'DH' },
    { name: 'Electroplanet', slug: 'electroplanet', websiteUrl: 'https://www.electroplanet.ma', city: 'Nationwide (60+ stores)', deliveryNotes: 'Casablanca, Rabat, Marrakech, Tangier, Agadir, Fez', initials: 'EP' },
    { name: 'Mediazone', slug: 'mediazone', websiteUrl: 'https://www.mediazone.ma', city: 'Rabat, Casablanca', deliveryNotes: 'Rabat & Casablanca showrooms', initials: 'MZ' },
    { name: 'Elhaj4Gaming', slug: 'elhaj4gaming', websiteUrl: 'https://elhaj4gaming.ma', city: 'Tangier (Online)', deliveryNotes: 'Online store · Nationwide delivery', initials: 'EH' },
    { name: 'PureHardware', slug: 'purehardware', websiteUrl: 'https://www.purehardware.ma', city: 'Online Store', deliveryNotes: 'Morocco-wide courier delivery', initials: 'PH' },
    { name: 'EliteVersus', slug: 'eliteversus', websiteUrl: 'https://www.eliteversus.net', city: 'Rabat (Online)', deliveryNotes: 'Online store · Nationwide delivery', initials: 'EV' },
    { name: 'UNO', slug: 'uno', websiteUrl: 'https://uno.ma', city: 'Casablanca, Rabat', deliveryNotes: 'Casablanca & Rabat stores · Authorized reseller', initials: 'UN' },
    { name: 'InMedia', slug: 'inmedia', websiteUrl: 'https://inmedia.ma', city: 'Casablanca', deliveryNotes: 'Casablanca hardware & IT retailer', initials: 'IM' },
  ];

  const PALETTE = ['d95d24', '1e1916', 'c88a2b', '2e7d5b', '332a24'];
  console.log(`[seed] Creating ${MOROCCAN_STORE_DEFS.length} Moroccan PC hardware retailers...`);

  const createdMerchants = [];
  for (let idx = 0; idx < MOROCCAN_STORE_DEFS.length; idx++) {
    const m = MOROCCAN_STORE_DEFS[idx]!;
    const bg = PALETTE[idx % PALETTE.length]!;
    const rec = await prisma.merchant.create({
      data: {
        name: m.name,
        slug: m.slug,
        websiteUrl: m.websiteUrl,
        logoUrl: `https://placehold.co/120x120/${bg}/f5efe6?text=${encodeURIComponent(m.initials)}`,
        city: m.city,
        deliveryNotes: m.deliveryNotes,
        isActive: true,
        scrapeSelectorConfig: (m.scrapeSelectorConfig ?? DEFAULT_WOO_SCRAPE_CONFIG) as Prisma.InputJsonValue,
      },
    });
    createdMerchants.push(rec);
  }

  console.log('[seed] Creating Admin and Demo Customer accounts...');
  const adminPasswordHash = await bcrypt.hash('Admin123!', 10);
  const customerPasswordHash = await bcrypt.hash('Builder123!', 10);

  const adminUser = await prisma.user.create({
    data: {
      name: 'I Build It Admin',
      email: 'admin@ibuildit.com',
      passwordHash: adminPasswordHash,
      role: 'ADMIN',
      phone: '+212661000001',
      city: 'Casablanca',
      streetAddress: '10 Boulevard Zerktouni, Maarif',
    },
  });

  const builderOne = await prisma.user.create({
    data: {
      name: 'Youssef Benali',
      email: 'builder@ibuildit.com',
      passwordHash: customerPasswordHash,
      role: 'CUSTOMER',
      phone: '+212661112233',
      city: 'Rabat',
      streetAddress: '24 Avenue Mohammed V, Agdal',
    },
  });

  const builderTwo = await prisma.user.create({
    data: {
      name: 'Salma El Idrissi',
      email: 'lina@ibuildit.com',
      passwordHash: customerPasswordHash,
      role: 'CUSTOMER',
      phone: '+212661445566',
      city: 'Marrakech',
      streetAddress: '8 Avenue Mohammed VI, Guéliz',
    },
  });

  console.log(`[seed] Inserting ${PRODUCTS.length} PC hardware components + Moroccan store offers (MAD)...`);
  const productBySlug = new Map<
    string,
    {
      id: string;
      slug: string;
      name: string;
      category: HardwareCategory;
      effectivePrice: number;
      specs: Record<string, unknown>;
    }
  >();

  let totalOffersCreated = 0;

  for (let prodIdx = 0; prodIdx < PRODUCTS.length; prodIdx++) {
    const prod = PRODUCTS[prodIdx]!;
    const validatedSpecs = validateSpecsByCategory(prod.category, prod.specs);

    // Convert USD reference to realistic Moroccan Dirham (MAD, rounded to nearest 10 DH)
    const baseMad = Math.max(150, Math.round(((prod.discountPrice ?? prod.price) * 10.6) / 10) * 10);

    // Deterministic 3 or 4 Moroccan store offers per product with realistic price spread & stock status
    const offerCount = prodIdx % 3 === 0 ? 4 : 3;
    const offerDrafts: Array<{
      merchantId: string;
      productUrl: string;
      priceMad: number;
      originalPriceMad: number | null;
      stockStatus: 'IN_STOCK' | 'LOW_STOCK' | 'OUT_OF_STOCK' | 'PREORDER';
    }> = [];

    const spreadFactors = [0.97, 1.0, 1.03, 1.06];
    for (let j = 0; j < offerCount; j++) {
      const merchant = createdMerchants[(prodIdx + j) % createdMerchants.length]!;
      const factor = spreadFactors[j] ?? 1.04;
      const offerPriceMad = Math.round((baseMad * factor) / 10) * 10;
      const hasPromo = j === 0 && prodIdx % 2 === 0;
      const originalPriceMad = hasPromo
        ? Math.round((offerPriceMad * 1.08) / 10) * 10
        : null;

      let stockStatus: 'IN_STOCK' | 'LOW_STOCK' | 'OUT_OF_STOCK' | 'PREORDER' =
        'IN_STOCK';
      if (j === offerCount - 1 && prodIdx % 4 === 1) {
        stockStatus = 'OUT_OF_STOCK';
      } else if (j === 1 && prodIdx % 5 === 2) {
        stockStatus = 'LOW_STOCK';
      }

      offerDrafts.push({
        merchantId: merchant.id,
        productUrl: `${merchant.websiteUrl}/produit/${prod.slug}`,
        priceMad: offerPriceMad,
        originalPriceMad,
        stockStatus,
      });
    }

    const inStockOffers = offerDrafts.filter(
      (o) => o.stockStatus === 'IN_STOCK' || o.stockStatus === 'LOW_STOCK'
    );
    const lowestPool = inStockOffers.length > 0 ? inStockOffers : offerDrafts;
    const lowestPriceMad = Math.min(...lowestPool.map((o) => o.priceMad));
    const inStockOffersCount = inStockOffers.length;

    const created = await prisma.product.create({
      data: {
        name: prod.name,
        slug: prod.slug,
        sku: prod.sku,
        brand: prod.brand,
        category: prod.category,
        description: prod.description,
        price: new Prisma.Decimal(lowestPriceMad.toFixed(2)),
        discountPrice: null,
        stock: inStockOffersCount,
        specs: validatedSpecs as Prisma.InputJsonValue,
        isFeatured: prod.isFeatured ?? false,
        isActive: true,
        images: {
          create: [
            {
              url: prod.imageUrl,
              storageProvider: 'EXTERNAL_URL',
              altText: prod.name,
              isPrimary: true,
              sortOrder: 0,
            },
          ],
        },
        offers: {
          create: offerDrafts.map((o) => ({
            merchantId: o.merchantId,
            productUrl: o.productUrl,
            priceMad: new Prisma.Decimal(o.priceMad.toFixed(2)),
            originalPriceMad:
              o.originalPriceMad != null
                ? new Prisma.Decimal(o.originalPriceMad.toFixed(2))
                : null,
            stockStatus: o.stockStatus,
            isManualOverride: false,
            isActive: true,
            scrapeStatus: 'OK',
            lastScrapedAt: new Date(),
          })),
        },
      },
    });

    totalOffersCreated += offerDrafts.length;

    productBySlug.set(prod.slug, {
      id: created.id,
      slug: prod.slug,
      name: prod.name,
      category: prod.category,
      effectivePrice: lowestPriceMad,
      specs: validatedSpecs as unknown as Record<string, unknown>,
    });
  }

  console.log(
    `[seed] Seeded ${createdMerchants.length} Moroccan stores and ${totalOffersCreated} price/stock offers.`
  );

  console.log(`[seed] Creating ${BUNDLES.length} curated pre-built bundles (verifying 100% compatibility)...`);
  for (const bundleDef of BUNDLES) {
    const buildPartsForCheck: AnyBuildPart[] = bundleDef.partSlugs.map((item) => {
      const p = productBySlug.get(item.slug);
      if (!p) {
        throw new Error(`Missing product slug "${item.slug}" in bundle "${bundleDef.slug}"`);
      }
      return {
        id: p.id,
        name: p.name,
        category: p.category,
        specs: p.specs as never,
        quantity: item.quantity ?? 1,
      };
    });

    const compat = evaluateBuildCompatibility(buildPartsForCheck);
    if (!compat.isCompatible || compat.warnings.length > 0) {
      throw new Error(
        `Bundle "${bundleDef.slug}" failed strict compatibility check: ${JSON.stringify(compat.issues)}`
      );
    }

    const partsSum = bundleDef.partSlugs.reduce((sum, item) => {
      const p = productBySlug.get(item.slug)!;
      return sum + p.effectivePrice * (item.quantity ?? 1);
    }, 0);
    const bundlePrice = Math.max(100, partsSum - bundleDef.discountDollars * 10);

    await prisma.prebuiltBundle.create({
      data: {
        name: bundleDef.name,
        slug: bundleDef.slug,
        tagline: bundleDef.tagline,
        description: bundleDef.description,
        targetTier: bundleDef.targetTier,
        bundlePrice: new Prisma.Decimal(bundlePrice.toFixed(2)),
        coverImageUrl: bundleDef.coverImageUrl,
        imageProvider: 'EXTERNAL_URL',
        isFeatured: bundleDef.isFeatured,
        isActive: true,
        items: {
          create: bundleDef.partSlugs.map((item) => ({
            productId: productBySlug.get(item.slug)!.id,
            slotCategory: item.slotCategory,
            quantity: item.quantity ?? 1,
          })),
        },
      },
    });
  }

  console.log('[seed] Creating 3 sample custom/community builds & sample reviews...');
  const sampleBuilds = [
    {
      userId: builderOne.id,
      slug: 'walnut-desk-1440p-rig',
      name: 'Walnut Desk 1440p Rig',
      description:
        'Quiet air-cooled AM5 build blending walnut wood grain with matte black hardware for ultrawide 1440p gaming.',
      isPublic: true,
      partSlugs: [
        'amd-ryzen-7-7800x3d',
        'thermalright-peerless-assassin-120-se',
        'msi-mag-b650-tomahawk-wifi',
        'gskill-flare-x5-32gb-ddr5-6000-cl30',
        'wd-black-sn850x-2tb-nvme',
        'powercolor-hellhound-rx-7800-xt-16gb',
        'fractal-design-north-charcoal-walnut',
        'corsair-rm750e-750w-atx3',
      ],
    },
    {
      userId: builderTwo.id,
      slug: 'intel-z790-creator-tower',
      name: 'Intel Z790 Creator & Blender Tower',
      description:
        '20-core i7-14700K cooled by a 360mm Liquid Freezer III with 64GB DDR5 and an RTX 4070 Ti Super 16GB.',
      isPublic: true,
      partSlugs: [
        'intel-core-i7-14700k',
        'arctic-liquid-freezer-iii-360',
        'asus-tuf-gaming-z790-plus-wifi',
        'gskill-trident-z5-neo-64gb-ddr5-6000-cl30',
        'samsung-990-pro-4tb-nvme',
        'gigabyte-gaming-oc-rtx-4070-ti-super-16gb',
        'lian-li-lancool-216',
        'seasonic-focus-gx-850-atx3',
      ],
    },
    {
      userId: builderOne.id,
      slug: 'living-room-terra-itx',
      name: 'Living Room Terra Console Killer',
      description:
        'Tiny 10.4L Fractal Terra build tucked beside the OLED TV.',
      isPublic: true,
      partSlugs: [
        'amd-ryzen-5-7600x',
        'noctua-nh-l9x65-chromax-black',
        'asus-rog-strix-b650e-i-gaming-wifi',
        'gskill-flare-x5-32gb-ddr5-6000-cl30',
        'wd-black-sn850x-2tb-nvme',
        'asus-dual-rtx-4070-super-12gb',
        'fractal-design-terra-jade-sff',
        'corsair-sf850l-sfx-atx3',
      ],
    },
  ];

  for (const sb of sampleBuilds) {
    const parts: AnyBuildPart[] = sb.partSlugs.map((slug) => {
      const p = productBySlug.get(slug)!;
      return {
        id: p.id,
        name: p.name,
        category: p.category,
        specs: p.specs as never,
        quantity: 1,
      };
    });
    const compat = evaluateBuildCompatibility(parts);
    const totalPrice = sb.partSlugs.reduce(
      (sum, slug) => sum + productBySlug.get(slug)!.effectivePrice,
      0
    );

    const createdBuild = await prisma.customBuild.create({
      data: {
        userId: sb.userId,
        name: sb.name,
        slug: sb.slug,
        description: sb.description,
        totalPrice: new Prisma.Decimal(totalPrice.toFixed(2)),
        estimatedWattage: compat.wattageBreakdown.estimatedTotalWatts,
        isCompatible: compat.isCompatible,
        isPublic: sb.isPublic,
        likesCount: 2,
        items: {
          create: sb.partSlugs.map((slug) => {
            const p = productBySlug.get(slug)!;
            return {
              productId: p.id,
              slotCategory: p.category,
              quantity: 1,
            };
          }),
        },
      },
    });

    await prisma.buildLike.createMany({
      data: [
        { buildId: createdBuild.id, userId: builderOne.id },
        { buildId: createdBuild.id, userId: builderTwo.id },
      ],
    });
  }

  // Seed sample verified reviews on popular parts
  const reviewedSlugs = [
    {
      slug: 'amd-ryzen-7-7800x3d',
      userId: builderOne.id,
      rating: 5,
      title: 'Unbeatable gaming efficiency',
      comment:
        'Runs super cool under a Peerless Assassin 120 and doubled my 1% lows at 1440p.',
    },
    {
      slug: 'fractal-design-north-charcoal-walnut',
      userId: builderTwo.id,
      rating: 5,
      title: 'Finally a PC case that looks like furniture',
      comment:
        'The real walnut front panel and brass power button look incredible on a warm desk setup.',
    },
  ];

  for (const rev of reviewedSlugs) {
    const prod = productBySlug.get(rev.slug)!;
    await prisma.review.create({
      data: {
        productId: prod.id,
        userId: rev.userId,
        rating: rev.rating,
        title: rev.title,
        comment: rev.comment,
        isVerifiedPurchase: true,
      },
    });
    await prisma.product.update({
      where: { id: prod.id },
      data: {
        averageRating: rev.rating,
        reviewCount: 1,
      },
    });
  }

  console.log(
    `[seed] Seed complete! Users: 3 (admin: ${adminUser.email}), Products: ${PRODUCTS.length}, Bundles: ${BUNDLES.length}, Builds: ${sampleBuilds.length}.`
  );
}

main()
  .catch((err) => {
    console.error('[seed] Failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
