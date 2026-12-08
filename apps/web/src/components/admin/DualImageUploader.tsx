'use client';

import { useEffect, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  Cloud,
  HardDrive,
  ImagePlus,
  Link2,
  Star,
  Trash2,
  Upload,
} from 'lucide-react';
import type { ProductImageInput, UploadFolder } from '@ibuildit/shared';
import { Badge, Button, Input } from '@/components/ui/primitives';
import { ApiError, apiFetch } from '@/lib/api-client';
import type { UploadConfigDto } from '@/lib/types';

interface DualImageUploaderProps {
  images: ProductImageInput[];
  onChange: (nextImages: ProductImageInput[]) => void;
  folder?: UploadFolder;
}

export function DualImageUploader({
  images,
  onChange,
  folder = 'products',
}: DualImageUploaderProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [mode, setMode] = useState<'UPLOAD' | 'URL'>('UPLOAD');
  const [provider, setProvider] = useState<'LOCAL' | 'SUPABASE'>('LOCAL');
  const [externalUrl, setExternalUrl] = useState('');
  const [externalAlt, setExternalAlt] = useState('');
  const [isUploading, setIsUploading] = useState(false);

  const { data: config } = useQuery<UploadConfigDto>({
    queryKey: ['uploads', 'config'],
    queryFn: () => apiFetch<UploadConfigDto>('/uploads/config'),
    staleTime: 60_000,
  });

  useEffect(() => {
    if (config) {
      if (config.defaultProvider === 'SUPABASE' && config.providers.SUPABASE) {
        setProvider('SUPABASE');
      } else if (config.providers.LOCAL) {
        setProvider('LOCAL');
      } else if (config.providers.SUPABASE) {
        setProvider('SUPABASE');
      }
    }
  }, [config]);

  const appendImage = (newImg: Omit<ProductImageInput, 'sortOrder'>) => {
    const isFirst = images.length === 0;
    const next: ProductImageInput[] = [
      ...images,
      {
        ...newImg,
        isPrimary: isFirst ? true : newImg.isPrimary,
        sortOrder: images.length,
      },
    ];
    onChange(next);
  };

  const handleFileSelected = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const file = files[0];
    if (!file) return;

    setIsUploading(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('folder', folder);
      formData.append('provider', provider);

      const uploaded = await apiFetch<{
        url: string;
        storageProvider: 'LOCAL' | 'SUPABASE';
        storageKey: string;
      }>('/uploads/image', {
        method: 'POST',
        body: formData,
      });

      appendImage({
        url: uploaded.url,
        storageProvider: uploaded.storageProvider,
        storageKey: uploaded.storageKey,
        altText: file.name.replace(/\.[^.]+$/, ''),
        isPrimary: images.length === 0,
      });
      toast.success(`Uploaded image to ${uploaded.storageProvider} storage`);
    } catch (err) {
      toast.error(
        err instanceof ApiError ? err.message : 'Failed to upload image'
      );
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleAddExternalUrl = () => {
    const trimmed = externalUrl.trim();
    if (!trimmed) {
      toast.error('Please enter an image URL');
      return;
    }
    if (!/^https?:\/\/.+|^\//.test(trimmed)) {
      toast.error('URL must start with https://, http://, or /');
      return;
    }

    appendImage({
      url: trimmed,
      storageProvider: 'EXTERNAL_URL',
      storageKey: null,
      altText: externalAlt.trim() || null,
      isPrimary: images.length === 0,
    });
    setExternalUrl('');
    setExternalAlt('');
    toast.success('External image URL attached');
  };

  const setPrimary = (index: number) => {
    onChange(
      images.map((img, idx) => ({
        ...img,
        isPrimary: idx === index,
      }))
    );
  };

  const removeImage = (index: number) => {
    const filtered = images
      .filter((_, idx) => idx !== index)
      .map((img, idx) => ({ ...img, sortOrder: idx }));
    if (filtered.length > 0 && !filtered.some((img) => img.isPrimary)) {
      filtered[0] = { ...filtered[0]!, isPrimary: true };
    }
    onChange(filtered);
  };

  const updateAltText = (index: number, altText: string) => {
    onChange(
      images.map((img, idx) =>
        idx === index ? { ...img, altText: altText || null } : img
      )
    );
  };

  const localAvailable = config?.providers.LOCAL ?? true;
  const supabaseAvailable = config?.providers.SUPABASE ?? false;

  return (
    <div className="space-y-4">
      {/* Mode Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-1">
          <button
            type="button"
            onClick={() => setMode('UPLOAD')}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
              mode === 'UPLOAD'
                ? 'bg-[var(--accent-primary)] text-white'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            <Upload className="h-3.5 w-3.5" />
            Upload File
          </button>
          <button
            type="button"
            onClick={() => setMode('URL')}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
              mode === 'URL'
                ? 'bg-[var(--accent-primary)] text-white'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            <Link2 className="h-3.5 w-3.5" />
            External URL
          </button>
        </div>

        {config && (
          <span className="text-[11px] text-[var(--text-secondary)]">
            Max {config.maxFileSizeMb}MB · JPG, PNG, WebP, AVIF
          </span>
        )}
      </div>

      {/* Upload Mode */}
      {mode === 'UPLOAD' ? (
        <div className="space-y-3 rounded-xl border border-dashed border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium text-[var(--text-secondary)]">
              Storage Target:
            </span>
            <button
              type="button"
              disabled={!localAvailable}
              onClick={() => setProvider('LOCAL')}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-45 ${
                provider === 'LOCAL'
                  ? 'border-[var(--accent-primary)] bg-[color-mix(in_srgb,var(--accent-primary)_14%,transparent)] text-[var(--accent-primary)]'
                  : 'border-[var(--border-subtle)] text-[var(--text-secondary)]'
              }`}
            >
              <HardDrive className="h-3.5 w-3.5" />
              Local Disk (Dev)
            </button>
            <button
              type="button"
              disabled={!supabaseAvailable}
              onClick={() => setProvider('SUPABASE')}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-45 ${
                provider === 'SUPABASE'
                  ? 'border-[var(--accent-primary)] bg-[color-mix(in_srgb,var(--accent-primary)_14%,transparent)] text-[var(--accent-primary)]'
                  : 'border-[var(--border-subtle)] text-[var(--text-secondary)]'
              }`}
              title={
                supabaseAvailable
                  ? 'Upload directly to Supabase Storage bucket'
                  : 'Configure SUPABASE_URL & SUPABASE_SERVICE_ROLE_KEY in apps/api/.env to enable'
              }
            >
              <Cloud className="h-3.5 w-3.5" />
              Supabase Storage (Prod)
              {!supabaseAvailable && (
                <span className="text-[10px] opacity-75">(Not configured)</span>
              )}
            </button>
          </div>

          <div className="flex flex-col items-center justify-center gap-2 py-4 text-center">
            <ImagePlus className="h-7 w-7 text-[var(--accent-primary)]" />
            <p className="text-xs text-[var(--text-secondary)]">
              Select a hardware product photo to upload via{' '}
              <strong className="text-[var(--text-primary)]">{provider}</strong>
            </p>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/avif"
              onChange={(e) => handleFileSelected(e.target.files)}
              className="hidden"
            />
            <Button
              type="button"
              size="sm"
              variant="secondary"
              disabled={isUploading}
              onClick={() => fileInputRef.current?.click()}
            >
              <Upload className="h-3.5 w-3.5" />
              {isUploading ? 'Uploading...' : 'Choose Image File'}
            </Button>
          </div>
        </div>
      ) : (
        <div className="space-y-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-4">
          <div className="grid gap-3 sm:grid-cols-12">
            <div className="sm:col-span-7">
              <label className="mb-1 block text-xs font-medium">
                Image URL *
              </label>
              <Input
                value={externalUrl}
                onChange={(e) => setExternalUrl(e.target.value)}
                placeholder="https://images.unsplash.com/..."
              />
            </div>
            <div className="sm:col-span-5">
              <label className="mb-1 block text-xs font-medium">
                Alt Text (Optional)
              </label>
              <Input
                value={externalAlt}
                onChange={(e) => setExternalAlt(e.target.value)}
                placeholder="Front view of component"
              />
            </div>
          </div>
          <Button
            type="button"
            size="sm"
            variant="secondary"
            onClick={handleAddExternalUrl}
          >
            <ImagePlus className="h-3.5 w-3.5" />
            Attach Image URL
          </Button>
        </div>
      )}

      {/* Attached Images Gallery */}
      {images.length > 0 && (
        <div className="grid gap-3 sm:grid-cols-2">
          {images.map((img, idx) => (
            <div
              key={`${img.url}-${idx}`}
              className={`flex gap-3 rounded-xl border p-3 ${
                img.isPrimary
                  ? 'border-[var(--accent-primary)] bg-[color-mix(in_srgb,var(--accent-primary)_6%,var(--bg-elevated))]'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)]'
              }`}
            >
              <img
                src={img.url}
                alt={img.altText ?? 'Product preview'}
                className="h-16 w-16 shrink-0 rounded-lg border border-[var(--border-subtle)] object-cover"
              />
              <div className="min-w-0 flex-1 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-1">
                  <div className="flex items-center gap-1.5">
                    {img.isPrimary && (
                      <Badge tone="accent" className="text-[10px]">
                        Primary
                      </Badge>
                    )}
                    <Badge className="text-[10px]">{img.storageProvider}</Badge>
                  </div>
                  <div className="flex items-center gap-1">
                    {!img.isPrimary && (
                      <button
                        type="button"
                        onClick={() => setPrimary(idx)}
                        className="cursor-pointer rounded-md p-1 text-[var(--text-secondary)] hover:bg-[var(--bg-surface)] hover:text-[var(--accent-secondary)]"
                        title="Set as primary image"
                      >
                        <Star className="h-3.5 w-3.5" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => removeImage(idx)}
                      className="cursor-pointer rounded-md p-1 text-[var(--text-secondary)] hover:bg-[var(--bg-surface)] hover:text-[var(--status-error)]"
                      title="Remove image"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
                <Input
                  value={img.altText ?? ''}
                  onChange={(e) => updateAltText(idx, e.target.value)}
                  placeholder="Alt description..."
                  className="h-8 text-xs"
                />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
