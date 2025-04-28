const { ListObjectsV2Command, S3Client } = require("@aws-sdk/client-s3");
const path = require("path");

const s3 = new S3Client({
  region: process.env.AWS_REGION,
  credentials: {
    accessKeyId: process.env.S3_ACCESS_KEY,
    secretAccessKey: process.env.S3_SECRET_KEY,
  },
});

let availableSymbols = new Set();

const refreshAvailableSymbols = async () => {
  try {
    console.log("🔄 Refreshing available symbols list...");
    let allSymbols = new Set();
    let continuationToken = undefined;

    do {
      const command = new ListObjectsV2Command({
        Bucket: "dd-historical-data",
        Prefix: "EQ-2023/",
        ContinuationToken: continuationToken,
      });

      const response = await s3.send(command);

      response.Contents.forEach((obj) => {
        const symbol = path.basename(obj.Key, ".csv").toUpperCase();
        allSymbols.add(symbol);
      });

      continuationToken = response.NextContinuationToken;
    } while (continuationToken);

    availableSymbols = allSymbols;

    console.log(
      "✅ Refreshed available symbols list — Total:",
      availableSymbols.size
    );
  } catch (err) {
    console.error("❌ Error refreshing available symbols:", err);
  }
};

const getAvailableSymbols = () => availableSymbols;

refreshAvailableSymbols();

module.exports = {
  getAvailableSymbols,
};
