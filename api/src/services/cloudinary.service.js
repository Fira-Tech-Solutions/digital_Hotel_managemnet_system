const path = require('path');
const { v2: cloudinary } = require('cloudinary');

function isPlaceholder(val) {
  if (!val) return true;
  const s = String(val).trim();
  return !s || /^x+$/i.test(s) || /^your[-_]/i.test(s) || /placeholder/i.test(s);
}

function isCloudinaryConfigured() {
  return (
    !isPlaceholder(process.env.CLOUDINARY_CLOUD_NAME) &&
    !isPlaceholder(process.env.CLOUDINARY_API_KEY) &&
    !isPlaceholder(process.env.CLOUDINARY_API_SECRET)
  );
}

function configureCloudinary() {
  cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
    secure: true,
  });
}

function sanitizeFolder(subFolder = 'general') {
  const root = (
    process.env.CLOUDINARY_FOLDER ||
    process.env.CLOUDINARY_UPLOAD_FOLDER ||
    'hms/dembel-view'
  )
    .trim()
    .replace(/[^a-zA-Z0-9/_-]/g, '')
    .replace(/^\/+|\/+$/g, '');
  const sub = String(subFolder || 'general')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, '');
  return sub ? `${root}/${sub}` : root;
}

/**
 * Stream an in-memory image buffer directly to Cloudinary CDN.
 */
function uploadBufferToCloudinary(buffer, options = {}) {
  if (!isCloudinaryConfigured()) {
    throw new Error('Cloudinary credentials are not configured');
  }
  configureCloudinary();

  const folder = sanitizeFolder(options.folder);

  return new Promise((resolve, reject) => {
    const uploadStream = cloudinary.uploader.upload_stream(
      {
        folder,
        resource_type: 'image',
        transformation: [{ quality: 'auto', fetch_format: 'auto' }],
        ...(options.publicId ? { public_id: options.publicId } : {}),
      },
      (error, result) => {
        if (error) return reject(error);
        return resolve({
          url: result.secure_url,
          publicId: result.public_id,
          width: result.width,
          height: result.height,
          format: result.format,
          bytes: result.bytes,
        });
      }
    );

    uploadStream.end(buffer);
  });
}

/**
 * Extract Cloudinary public_id from a res.cloudinary.com secure_url.
 */
function extractPublicIdFromUrl(url) {
  if (!url || typeof url !== 'string' || !url.includes('res.cloudinary.com')) {
    return null;
  }
  const match = url.match(/\/image\/upload\/(?:v\d+\/)?(.+?)(?:\.[a-zA-Z0-9]+)?$/);
  if (!match || !match[1]) return null;
  // Strip transformation segments if present before public_id
  const segments = match[1].split('/');
  const clean = segments.filter((seg) => !seg.includes(',') && !/^[a-z]_[^/]+$/.test(seg));
  return clean.join('/') || null;
}

async function deleteImageByUrl(url) {
  if (!isCloudinaryConfigured()) return null;
  const publicId = extractPublicIdFromUrl(url);
  if (!publicId) return null;
  configureCloudinary();
  try {
    return await cloudinary.uploader.destroy(publicId, { resource_type: 'image' });
  } catch (err) {
    console.warn('Cloudinary cleanup warning:', err.message);
    return null;
  }
}

module.exports = {
  isCloudinaryConfigured,
  uploadBufferToCloudinary,
  extractPublicIdFromUrl,
  deleteImageByUrl,
  sanitizeFolder,
  path,
};
