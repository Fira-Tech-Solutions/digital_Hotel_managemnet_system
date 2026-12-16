const fs = require('fs');
const path = require('path');
const { v4: uuidv4 } = require('uuid');
const catchAsync = require('../utils/catchAsync');
const ApiError = require('../utils/ApiError');
const {
  isCloudinaryConfigured,
  uploadBufferToCloudinary,
  deleteImageByUrl,
} = require('../services/cloudinary.service');

// GET /api/admin/uploads/status
exports.getStorageStatus = (req, res) => {
  const configured = isCloudinaryConfigured();
  res.json({
    success: true,
    data: {
      provider: configured ? 'cloudinary' : 'local',
      configured,
      folder:
        process.env.CLOUDINARY_FOLDER ||
        process.env.CLOUDINARY_UPLOAD_FOLDER ||
        'hms/melka-adama',
    },
  });
};

// POST /api/admin/uploads  (multipart/form-data, field name "file", optional field "folder")
exports.uploadFile = catchAsync(async (req, res) => {
  if (!req.file) {
    throw new ApiError(400, 'No image file uploaded');
  }

  const folder = req.body?.folder || req.query?.folder || 'general';

  if (isCloudinaryConfigured()) {
    const result = await uploadBufferToCloudinary(req.file.buffer, { folder });
    return res.status(201).json({
      success: true,
      data: {
        ...result,
        provider: 'cloudinary',
      },
    });
  }

  // Graceful local disk fallback when Cloudinary credentials are not set yet
  const uploadDir = path.join(process.cwd(), process.env.UPLOAD_DIR || 'uploads');
  fs.mkdirSync(uploadDir, { recursive: true });
  const ext = path.extname(req.file.originalname || '') || '.jpg';
  const filename = `${uuidv4()}${ext}`;
  await fs.promises.writeFile(path.join(uploadDir, filename), req.file.buffer);

  const publicBase = process.env.PUBLIC_BASE_URL || `${req.protocol}://${req.get('host')}`;
  const url = `${publicBase}/uploads/${filename}`;

  res.status(201).json({
    success: true,
    data: {
      url,
      filename,
      provider: 'local',
    },
  });
});

// DELETE /api/admin/uploads  ({ url })
exports.deleteUploadedFile = catchAsync(async (req, res) => {
  const { url } = req.body || {};
  if (!url) throw new ApiError(400, 'url is required');

  const result = await deleteImageByUrl(url);
  res.json({ success: true, data: { deleted: Boolean(result) } });
});
