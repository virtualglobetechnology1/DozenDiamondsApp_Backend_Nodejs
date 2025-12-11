const { S3Client, PutObjectCommand, GetObjectCommand } = require("@aws-sdk/client-s3");
const crypto = require("crypto");
const path = require("path");
const dotenv = require("dotenv");
dotenv.config();

const s3 = new S3Client({ region: process.env.AWS_REGION,
  credentials: {
    accessKeyId: process.env.S3_ACCESS_KEY,
    secretAccessKey: process.env.S3_SECRET_KEY,
  }, });

const BUCKET_NAME = "contact-support-bucket";

async function uploadFileToS3(buffer, originalName, mimetype) {
  
  const extension = path.extname(originalName);
  const key = `support/${new Date().toISOString().slice(0,10)}/${crypto.randomUUID()}${extension}`;

  const params = {
    Bucket: BUCKET_NAME,
    Key: key,
    Body: buffer,
    ContentType: mimetype,
  };

  await s3.send(new PutObjectCommand(params));
  return key;
}

module.exports = {uploadFileToS3};
