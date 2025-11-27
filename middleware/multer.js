// uploadMiddleware.js
const multer = require("multer");
const path = require("path");

// Use memory storage (you already had this)
const storage = multer.memoryStorage();

// Whitelisted mimetypes (expanded)
const allowedMimeTypes = new Set([
  // Images
  "image/png",
  "image/jpeg",
  "image/jpg",
  "image/webp",
  "image/gif",

  // PDF
  "application/pdf",

  // CSV / Excel / Text / Docs
  "text/csv",
  "text/plain",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.ms-excel",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  // sometimes CSV arrives as octet-stream or vnd.ms-excel, include both above

  // Audio
  "audio/mpeg",
  "audio/mp3",
  "audio/wav",
  "audio/x-wav",
  "audio/wave",
  "audio/x-pn-wav",
  "audio/m4a",
  "audio/ogg",

  // fallback common generics
  "application/octet-stream",
]);

// Allowed file extensions as fallback (without dot)
const allowedExtensions = new Set([
  "png", "jpg", "jpeg", "webp", "gif",
  "pdf",
  "csv", "txt", "doc", "docx", "xls", "xlsx",
  "mp3", "wav", "m4a", "ogg", "zip"
]);

const fileFilter = (req, file, cb) => {
  try {
    const mimetype = (file.mimetype || "").toLowerCase();
    const ext = (path.extname(file.originalname || "").toLowerCase() || "").replace(".", "");

    // Accept if mimetype is in whitelist (fast path)
    if (allowedMimeTypes.has(mimetype) && mimetype !== "application/octet-stream") {
      return cb(null, true);
    }

    // If mimetype is application/octet-stream or not in whitelist, fall back to extension check
    if (allowedExtensions.has(ext)) {
      return cb(null, true);
    }

    // Rejected — log details to help debugging
    console.warn("Rejected file upload. originalname:", file.originalname, "mimetype:", file.mimetype, "ext:", ext);

    const error = new Error(`Invalid file type: mimetype=${file.mimetype}, ext=${ext}`);
    error.code = "LIMIT_FILE_TYPE";
    return cb(error, false);
  } catch (err) {
    // If anything unexpected happens, block and bubble an error
    const error = new Error("File validation failed");
    error.code = "LIMIT_FILE_TYPE";
    return cb(error, false);
  }
};

const upload = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: 10 * 1024 * 1024, // 10 MB per file (adjust as needed)
  },
});

// Multer error handler (to use after upload middleware)
const handleMulterErrors = (err, req, res, next) => {
  // If multer produced an error instance (MulterError)
  if (err instanceof multer.MulterError) {
    if (err.code === "LIMIT_FILE_SIZE") {
      return res.status(400).json({ status: false, message: "File too large. Max 10MB allowed." });
    }
    // any other multer error
    return res.status(400).json({ status: false, message: `Multer error: ${err.message}` });
  }

  // Our custom rejected-type check
  if (err && err.code === "LIMIT_FILE_TYPE") {
    // helpful message + original details (but not full buffer)
    return res.status(400).json({ status: false, message: err.message || "Invalid file type." });
  }

  // Unknown error
  if (err) {
    return res.status(500).json({ status: false, message: "Unexpected upload error", error: err.message });
  }

  // No error, continue
  next();
};

module.exports = {
  upload,
  handleMulterErrors,
  // export these to help debugging from routes if necessary
  allowedMimeTypes: Array.from(allowedMimeTypes),
  allowedExtensions: Array.from(allowedExtensions),
};
