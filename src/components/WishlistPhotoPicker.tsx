import React, { useRef, useState } from 'react';
import { ImagePlus, Link2, Trash2 } from 'lucide-react';

export interface WishlistPhotoDraft {
  file: Blob | null;
  previewUrl: string | null;
  url: string | null;
}

interface WishlistPhotoPickerProps {
  value: WishlistPhotoDraft;
  onChange: (next: WishlistPhotoDraft) => void;
  disabled?: boolean;
}

async function compressImageToBlob(file: File): Promise<Blob> {
  if (!['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(file.type)) {
    throw new Error('Please choose a JPG, PNG, WebP, or GIF picture.');
  }
  if (file.size > 10 * 1024 * 1024) {
    throw new Error('Selected picture is too large (maximum 10 MB before compression).');
  }
  if (file.type === 'image/gif' && file.size <= 1.8 * 1024 * 1024) {
    return file;
  }

  const bitmapUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not read the selected image file.'));
      el.src = bitmapUrl;
    });

    const maxDim = 900;
    const scale = Math.min(1, maxDim / Math.max(img.width, img.height, 1));
    const width = Math.max(1, Math.round(img.width * scale));
    const height = Math.max(1, Math.round(img.height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return file;
    ctx.drawImage(img, 0, 0, width, height);

    const blob = await new Promise<Blob | null>((resolve) => {
      canvas.toBlob((b) => resolve(b), 'image/webp', 0.84);
    });
    if (blob && blob.size <= 1.8 * 1024 * 1024) {
      return blob;
    }

    const fallbackJpeg = await new Promise<Blob | null>((resolve) => {
      canvas.toBlob((b) => resolve(b), 'image/jpeg', 0.8);
    });
    if (fallbackJpeg && fallbackJpeg.size <= 1.8 * 1024 * 1024) {
      return fallbackJpeg;
    }
    throw new Error('Picture could not be compressed under 2 MB. Try a smaller image.');
  } finally {
    URL.revokeObjectURL(bitmapUrl);
  }
}

export function WishlistPhotoPicker({
  value,
  onChange,
  disabled = false,
}: WishlistPhotoPickerProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [linkMode, setLinkMode] = useState(false);
  const [draftLink, setDraftLink] = useState(
    value.url && value.url.startsWith('https://') ? value.url : ''
  );
  const [localError, setLocalError] = useState<string | null>(null);

  const activePreview = value.previewUrl || value.url;

  const handleFilePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setLocalError(null);
    try {
      const compressed = await compressImageToBlob(file);
      if (value.previewUrl && value.previewUrl.startsWith('blob:')) {
        URL.revokeObjectURL(value.previewUrl);
      }
      const previewUrl = URL.createObjectURL(compressed);
      onChange({ file: compressed, previewUrl, url: null });
      setLinkMode(false);
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Unable to process image.');
    }
  };

  const handleApplyLink = () => {
    const trimmed = draftLink.trim();
    setLocalError(null);
    if (!trimmed) {
      handleRemove();
      setLinkMode(false);
      return;
    }
    if (!trimmed.startsWith('https://')) {
      setLocalError('Image link must start with https://');
      return;
    }
    if (trimmed.length > 500) {
      setLocalError('Image link must be 500 characters or fewer.');
      return;
    }
    if (value.previewUrl && value.previewUrl.startsWith('blob:')) {
      URL.revokeObjectURL(value.previewUrl);
    }
    onChange({ file: null, previewUrl: null, url: trimmed });
    setLinkMode(false);
  };

  const handleRemove = () => {
    if (value.previewUrl && value.previewUrl.startsWith('blob:')) {
      URL.revokeObjectURL(value.previewUrl);
    }
    setDraftLink('');
    setLocalError(null);
    onChange({ file: null, previewUrl: null, url: null });
  };

  return (
    <div className="bg-[#FAF8F5] border border-[#E6DFD5] rounded-xl p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-sm font-medium text-[#1C1917]">
            Gift Reference Picture <span className="text-xs font-normal text-[#57534E]">(Optional)</span>
          </p>
          <p className="text-xs text-[#57534E]">
            Upload a photo or paste a link showing what you&apos;d like to receive.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif"
            disabled={disabled}
            onChange={handleFilePick}
            className="hidden"
          />
          <button
            type="button"
            disabled={disabled}
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-[#E6DFD5] rounded-lg text-xs font-medium text-[#1C1917] hover:bg-[#F3EFEA] min-h-[36px] disabled:opacity-50"
          >
            <ImagePlus className="w-3.5 h-3.5 text-[#1B4332]" />
            <span>{activePreview ? 'Change Photo' : 'Upload Photo'}</span>
          </button>

          <button
            type="button"
            disabled={disabled}
            onClick={() => {
              setLinkMode((v) => !v);
              setLocalError(null);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-[#E6DFD5] rounded-lg text-xs font-medium text-[#57534E] hover:text-[#1C1917] hover:bg-[#F3EFEA] min-h-[36px] disabled:opacity-50"
          >
            <Link2 className="w-3.5 h-3.5" />
            <span>Image Link</span>
          </button>
        </div>
      </div>

      {linkMode && (
        <div className="flex flex-col sm:flex-row gap-2">
          <input
            type="url"
            value={draftLink}
            onChange={(e) => setDraftLink(e.target.value)}
            placeholder="https://example.com/gift-photo.jpg"
            className="flex-1 px-3 py-2 bg-white border border-[#E6DFD5] rounded-lg text-xs text-[#1C1917] focus:outline-none focus:ring-2 focus:ring-[#1B4332] min-h-[38px]"
          />
          <button
            type="button"
            onClick={handleApplyLink}
            className="px-3.5 py-2 bg-[#1B4332] text-white text-xs font-medium rounded-lg hover:bg-[#143326] min-h-[38px]"
          >
            Use Link
          </button>
        </div>
      )}

      {localError && (
        <p className="text-xs text-[#9B2226]">{localError}</p>
      )}

      {activePreview && (
        <div className="flex items-center gap-3 pt-1">
          <img
            src={activePreview}
            alt="Wishlist reference preview"
            referrerPolicy="no-referrer"
            onError={() =>
              setLocalError('Could not load preview from this link. Check the URL or upload a photo.')
            }
            className="w-20 h-20 rounded-xl object-cover border border-[#E6DFD5] bg-white shrink-0"
          />
          <div className="flex-1 min-w-0 space-y-1">
            <p className="text-xs font-medium text-[#1C1917] truncate">
              {value.file ? 'Photo ready to upload' : 'Picture attached'}
            </p>
            <button
              type="button"
              disabled={disabled}
              onClick={handleRemove}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#9B2226] hover:underline"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Remove picture</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
