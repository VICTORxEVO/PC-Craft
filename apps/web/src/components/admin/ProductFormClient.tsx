'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Cpu,
  Image as ImageIcon,
  Save,
} from 'lucide-react';
import {
  BUILDER_SLOTS,
  CreateProductInputSchema,
  type HardwareCategory,
  type ProductImageInput,
} from '@ibuildit/shared';
import { DualImageUploader } from '@/components/admin/DualImageUploader';
import { ProductOffersManager } from '@/components/admin/ProductOffersManager';
import {
  getDefaultSpecsForCategory,
  SpecFieldsForm,
} from '@/components/admin/SpecFieldsForm';
import {
  Badge,
  Button,
  Card,
  CategoryIcon,
  Input,
} from '@/components/ui/primitives';
import { ApiError, apiFetch } from '@/lib/api-client';
import type { ProductDto } from '@/lib/types';

interface ProductFormClientProps {
  mode: 'create' | 'edit';
  initialProduct?: ProductDto;
}

export function ProductFormClient({
  mode,
  initialProduct,
}: ProductFormClientProps) {
  const router = useRouter();
  const queryClient = useQueryClient();

  const [name, setName] = useState(initialProduct?.name ?? '');
  const [slug, setSlug] = useState(initialProduct?.slug ?? '');
  const [sku, setSku] = useState(initialProduct?.sku ?? '');
  const [brand, setBrand] = useState(initialProduct?.brand ?? '');
  const [category, setCategory] = useState<HardwareCategory>(
    initialProduct?.category ?? 'CPU'
  );
  const [price, setPrice] = useState(
    initialProduct ? String(initialProduct.price) : ''
  );
  const [discountPrice, setDiscountPrice] = useState(
    initialProduct?.discountPrice != null
      ? String(initialProduct.discountPrice)
      : ''
  );
  const [stock, setStock] = useState(
    initialProduct ? String(initialProduct.stock) : '10'
  );
  const [description, setDescription] = useState(
    initialProduct?.description ?? ''
  );
  const [isFeatured, setIsFeatured] = useState(
    initialProduct?.isFeatured ?? false
  );
  const [isActive, setIsActive] = useState(initialProduct?.isActive ?? true);

  const [specs, setSpecs] = useState<Record<string, unknown>>(
    initialProduct?.specs ?? getDefaultSpecsForCategory('CPU')
  );

  const [images, setImages] = useState<ProductImageInput[]>(
    initialProduct
      ? initialProduct.images.map((img) => ({
          url: img.url,
          storageProvider: img.storageProvider,
          storageKey: img.storageKey,
          altText: img.altText,
          isPrimary: img.isPrimary,
          sortOrder: img.sortOrder,
        }))
      : []
  );

  const [validationError, setValidationError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const handleCategoryChange = (nextCategory: HardwareCategory) => {
    setCategory(nextCategory);
    if (
      mode === 'create' ||
      nextCategory !== initialProduct?.category
    ) {
      setSpecs(getDefaultSpecsForCategory(nextCategory));
    } else if (initialProduct) {
      setSpecs(initialProduct.specs);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setValidationError(null);

    const parsedPrice = Number(price);
    const parsedDiscount =
      discountPrice.trim() === '' ? null : Number(discountPrice);
    const parsedStock = parseInt(stock, 10);

    const payload = {
      name: name.trim(),
      ...(slug.trim() ? { slug: slug.trim().toLowerCase() } : {}),
      sku: sku.trim(),
      brand: brand.trim(),
      category,
      description: description.trim(),
      price: parsedPrice,
      discountPrice: parsedDiscount,
      stock: Number.isNaN(parsedStock) ? 0 : parsedStock,
      specs,
      images: images.map((img, idx) => ({
        ...img,
        sortOrder: idx,
      })),
      isFeatured,
      isActive,
    };

    const validated = CreateProductInputSchema.safeParse(payload);
    if (!validated.success) {
      const firstIssue = validated.error.issues[0];
      const fieldPath = firstIssue?.path.join('.') || 'Form';
      const msg = `${fieldPath}: ${firstIssue?.message ?? 'Invalid input'}`;
      setValidationError(msg);
      toast.error(msg);
      return;
    }

    setIsSaving(true);
    try {
      if (mode === 'create') {
        await apiFetch<{ product: ProductDto }>('/products', {
          method: 'POST',
          body: validated.data,
        });
        toast.success(`Created "${validated.data.name}"`);
      } else if (initialProduct) {
        await apiFetch<{ product: ProductDto }>(
          `/products/${encodeURIComponent(initialProduct.id)}`,
          {
            method: 'PATCH',
            body: validated.data,
          }
        );
        toast.success(`Updated "${validated.data.name}"`);
      }

      await queryClient.invalidateQueries({ queryKey: ['admin', 'products'] });
      await queryClient.invalidateQueries({ queryKey: ['admin', 'stats'] });
      router.push('/admin/products');
    } catch (err) {
      if (err instanceof ApiError) {
        const extra =
          err.issues && err.issues.length > 0
            ? ` (${err.issues[0]!.path}: ${err.issues[0]!.message})`
            : '';
        setValidationError(`${err.message}${extra}`);
        toast.error(err.message);
      } else {
        setValidationError('Failed to save product.');
        toast.error('Failed to save product.');
      }
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6 pb-10">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Link
            href="/admin/products"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--accent-primary)]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Hardware Catalog
          </Link>
          <h1 className="font-display mt-1.5 text-2xl font-bold">
            {mode === 'create'
              ? 'Add New Hardware Component'
              : `Edit: ${initialProduct?.name}`}
          </h1>
        </div>

        <div className="flex items-center gap-2">
          <Link href="/admin/products">
            <Button variant="secondary" type="button">
              Cancel
            </Button>
          </Link>
          <Button type="submit" disabled={isSaving}>
            <Save className="h-4 w-4" />
            {isSaving
              ? 'Saving...'
              : mode === 'create'
                ? 'Create Product'
                : 'Save Changes'}
          </Button>
        </div>
      </div>

      {validationError && (
        <div className="flex items-start gap-2.5 rounded-2xl border border-[color-mix(in_srgb,var(--status-error)_45%,transparent)] bg-[color-mix(in_srgb,var(--status-error)_10%,transparent)] p-4 text-xs text-[var(--status-error)]">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{validationError}</span>
        </div>
      )}

      {/* Core Metadata Card */}
      <Card className="space-y-5 p-6">
        <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-3">
          <h2 className="font-display text-base font-bold">
            Core Product Details & Pricing
          </h2>
          <Badge tone={isActive ? 'ok' : 'error'}>
            {isActive ? 'Active in Storefront' : 'Archived / Hidden'}
          </Badge>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-semibold">
              Product Name *
            </label>
            <Input
              required
              minLength={2}
              maxLength={160}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="AMD Ryzen 7 7800X3D 8-Core Processor"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold">
              Hardware Category *
            </label>
            <select
              value={category}
              onChange={(e) =>
                handleCategoryChange(e.target.value as HardwareCategory)
              }
              className="h-10 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 text-sm text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
            >
              {BUILDER_SLOTS.map((slot) => (
                <option key={slot.category} value={slot.category}>
                  {slot.label} ({slot.category})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold">Brand *</label>
            <Input
              required
              value={brand}
              onChange={(e) => setBrand(e.target.value)}
              placeholder="AMD, NVIDIA, Corsair, Fractal Design..."
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold">SKU *</label>
            <Input
              required
              value={sku}
              onChange={(e) => setSku(e.target.value)}
              placeholder="CPU-AMD-7800X3D"
              className="font-mono-spec"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold">
              URL Slug{' '}
              <span className="font-normal text-[var(--text-secondary)]">
                (Auto if blank)
              </span>
            </label>
            <Input
              value={slug}
              onChange={(e) => setSlug(e.target.value)}
              placeholder="amd-ryzen-7-7800x3d"
              className="font-mono-spec"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold">
              Regular Price (USD) *
            </label>
            <Input
              required
              type="number"
              step="0.01"
              min="0.01"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              placeholder="399.99"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold">
              Discount Price (Optional)
            </label>
            <Input
              type="number"
              step="0.01"
              min="0.01"
              value={discountPrice}
              onChange={(e) => setDiscountPrice(e.target.value)}
              placeholder="359.99"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold">
              Inventory Stock *
            </label>
            <Input
              required
              type="number"
              min="0"
              value={stock}
              onChange={(e) => setStock(e.target.value)}
            />
          </div>

          <div className="sm:col-span-2 lg:col-span-3">
            <label className="mb-1 block text-xs font-semibold">
              Product Description *
            </label>
            <textarea
              required
              minLength={10}
              maxLength={5000}
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Detailed overview of thermal performance, gaming benchmarks, and warranty..."
              className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-secondary)]/70 focus:border-[var(--accent-primary)] focus:outline-none focus:ring-2 focus:ring-[color-mix(in_srgb,var(--accent-primary)_25%,transparent)]"
            />
          </div>

          <div className="flex flex-wrap gap-6 sm:col-span-2 lg:col-span-3">
            <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold">
              <input
                type="checkbox"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
                className="h-4 w-4 accent-[var(--accent-primary)]"
              />
              Active & visible to customers
            </label>
            <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold">
              <input
                type="checkbox"
                checked={isFeatured}
                onChange={(e) => setIsFeatured(e.target.checked)}
                className="h-4 w-4 accent-[var(--accent-primary)]"
              />
              Featured on Storefront Homepage
            </label>
          </div>
        </div>
      </Card>

      {/* Dynamic Technical Specifications Card */}
      <Card className="space-y-5 p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-3">
          <div className="flex items-center gap-2">
            <Cpu className="h-4 w-4 text-[var(--accent-primary)]" />
            <h2 className="font-display text-base font-bold">
              Technical Specifications (JSONB · PC Builder Rules)
            </h2>
          </div>
          <Badge tone="accent">
            <CategoryIcon category={category} className="h-3.5 w-3.5" />
            {category.replace('_', ' ')} Schema
          </Badge>
        </div>

        <SpecFieldsForm
          category={category}
          specs={specs}
          onChange={setSpecs}
        />
      </Card>

      {/* Dual Image Uploader Card */}
      <Card className="space-y-4 p-6">
        <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-3">
          <div className="flex items-center gap-2">
            <ImageIcon className="h-4 w-4 text-[var(--accent-primary)]" />
            <h2 className="font-display text-base font-bold">
              Product Media (Local Disk / Supabase Storage / External URL)
            </h2>
          </div>
          <span className="text-xs text-[var(--text-secondary)]">
            {images.length} image{images.length === 1 ? '' : 's'} attached
          </span>
        </div>

        <DualImageUploader
          images={images}
          onChange={setImages}
          folder="products"
        />
      </Card>

      {mode === 'edit' && initialProduct && (
        <ProductOffersManager productId={initialProduct.id} />
      )}

      <div className="flex justify-end gap-3">
        <Link href="/admin/products">
          <Button variant="secondary" type="button">
            Cancel
          </Button>
        </Link>
        <Button type="submit" size="lg" disabled={isSaving}>
          <CheckCircle2 className="h-4 w-4" />
          {isSaving
            ? 'Saving Product...'
            : mode === 'create'
              ? 'Publish Hardware Product'
              : 'Save Product Changes'}
        </Button>
      </div>
    </form>
  );
}
