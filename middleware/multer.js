const multer = require("multer");

// Store files in memory (RAM), not on disk
const storage = multer.memoryStorage();

// Filter to allow only image files
const fileFilter = (req, file, cb) => {
  if (file.mimetype.startsWith("image/")) {
    cb(null, true);
  } else {
    const error = new Error("Only image files are allowed!");
    error.code = "LIMIT_FILE_TYPE";
    cb(error, false);
  }
};

// Set file size limit to 5 MB
const upload = multer({
  storage: storage,
  fileFilter: fileFilter,
  limits: {
    fileSize: 5 * 1024 * 1024, // 5MB
  },
});

// Custom middleware to catch multer errors
const handleMulterErrors = (err, req, res, next) => {
  if (err instanceof multer.MulterError) {
    // Multer-specific errors
    if (err.code === "LIMIT_FILE_SIZE") {
      return res
        .status(400)
        .json({ status: false, message: "File too large. Max 5MB allowed." });
    }
    return res
      .status(400)
      .json({ status: false, message: `Multer error: ${err.message}` });
  } else if (err && err.code === "LIMIT_FILE_TYPE") {
    return res.status(400).json({
      status: false,
      message: "Only image files are allowed (JPG, PNG, etc.).",
    });
  } else if (err) {
    // Other unknown errors
    return res.status(500).json({
      status: false,
      message: "Unexpected upload error.",
      error: err.message,
    });
  }
  next(); // No error? Pass to the next middleware
};

module.exports = {
  upload,
  handleMulterErrors,
};
