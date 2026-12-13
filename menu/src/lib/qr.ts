import jsQR from 'jsqr';

/**
 * Extract a table QR token from either a full deep-link URL
 * (e.g. https://menu.example.com/t/<token> or ?token=<token>) or a raw token string.
 */
export function extractQrToken(rawInput: string): string {
  const trimmed = rawInput.trim();
  if (!trimmed) return '';

  try {
    const url = new URL(trimmed);
    const pathMatch = url.pathname.match(/\/t\/([^/]+)/);
    if (pathMatch?.[1]) return decodeURIComponent(pathMatch[1]);
    const paramToken = url.searchParams.get('token') || url.searchParams.get('qr');
    if (paramToken) return paramToken.trim();
  } catch {
    // Not a full URL — check relative /t/<token> pattern
    const relMatch = trimmed.match(/\/t\/([^/?#]+)/);
    if (relMatch?.[1]) return decodeURIComponent(relMatch[1]);
  }

  return trimmed;
}

/**
 * Decode a QR code from an image File (e.g. mobile camera photo or uploaded PNG).
 */
export function decodeQrFromImageFile(file: File): Promise<string | null> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();

    img.onload = () => {
      try {
        const maxDim = 1200;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(null);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const imageData = ctx.getImageData(0, 0, width, height);
        const code = jsQR(imageData.data, imageData.width, imageData.height, {
          inversionAttempts: 'attemptBoth',
        });
        resolve(code?.data || null);
      } catch (err) {
        reject(err);
      } finally {
        URL.revokeObjectURL(objectUrl);
      }
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Could not read the selected image'));
    };

    img.src = objectUrl;
  });
}
