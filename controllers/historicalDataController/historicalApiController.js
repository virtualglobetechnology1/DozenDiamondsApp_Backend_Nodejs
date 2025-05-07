const { Readable } = require("stream");
const fs = require("fs").promises;
const path = require("path");
const os = require("os");
const moment = require("moment");
const csv = require("csv-parser");
const dotenv = require("dotenv");
dotenv.config();
const {
  BadRequestError,
  NotFoundError,
  InternalServerError,
  errorResponse,
  successResponse,
} = require("../errorhandler/responseHandler");
const {
  S3Client,
  GetObjectCommand,
  HeadObjectCommand,
} = require("@aws-sdk/client-s3");
const { getAvailableSymbols } = require("../../services/s3SymbolCache");

const s3 = new S3Client({
  region: process.env.AWS_REGION,
  credentials: {
    accessKeyId: process.env.S3_ACCESS_KEY,
    secretAccessKey: process.env.S3_SECRET_KEY,
  },
});

async function csvToJsonRev(csvFilePath, reqData) {
  try {
    const jsonArray = [];
    let requestedData = reqData;
    monthframe = reqData.monthframe;

    const stream = Readable.from(csvFilePath);

    await new Promise((resolve, reject) => {
      stream
        .pipe(csv())
        .on("data", (row) => {
          try {
            const tempObj = {};
            tempObj.Ticker = row.Ticker;
            const parsedDate = moment(row.Date, "YYYYMMDD");
            tempObj.Date = parsedDate;
            tempObj.Close = row.Close;
            tempObj.Time = row.Time;
            jsonArray.push(tempObj);
          } catch (innerErr) {
            console.error("Row parsing error:", innerErr);
          }
        })
        .on("end", resolve)
        .on("error", reject);
    });

    const startDate = moment(); // Now
    const endDate = startDate.clone().subtract(monthframe, "months");

    const finalResult = jsonArray.filter((row) => {
      const rowDate = moment(row.Date);
      if (rowDate.isBetween(endDate, startDate, null, "[]")) {
        row.Date = rowDate.format("YYYY-MM-DD");
        return true;
      }
      return false;
    });
    return JSON.stringify(finalResult, null, 4);
  } catch (err) {
    console.error("Error:", err);
    throw err; // Re-throw the error to handle it outside this function
  }
}

const getHistoricalDataBytickerCheck = async (req, res) => {
  try {
    const data = req.body;

    if (!data.symbolName) {
      return errorResponse(
        res,
        new BadRequestError(
          "symbolName is a required field.",
          400,
          "Please include the 'symbolName' in your request and try again."
        )
      );
    }

    const symbolName = data.symbolName.toUpperCase();
    const availableSymbols = getAvailableSymbols();

    if (availableSymbols.has(symbolName)) {
      let data = [];
      return res.status(200).send({
        status: true,
        message: `Data for symbol ${symbolName} is available`,
        data,
      });
    } else {
      return errorResponse(
        res,
        new NotFoundError(
          "Symbol Not Found",
          404,
          `The symbol name is not found.`,
          "Please check if the symbol is correct or contact support."
        ),
        req.url
      );
    }
  } catch (error) {
    console.log("Error in getHistoricalDataBytickerCheck:", error);
    if (error.code) {
      return errorResponse(res, error, req.url);
    }
    return errorResponse(
      res,
      new InternalServerError(
        "An unexpected error occurred while checking data availability.",
        500,
        "Please try again later or contact support if the issue persists."
      ),
      req.url
    );
  }
};

const getHistoricalDataByticker = async (req, res) => {
  try {
    let data = req.body;
    console.log(data);
    if (!data.symbolName) {
      return errorResponse(
        res,
        new BadRequestError(
          "ladsymbolName_id is a required field.",
          400,
          "Please include the 'symbolName' in your request and try again. Make sure that all required fields are filled out to proceed with the operation."
        )
      );
    }

    if (!data.monthframe) {
      return errorResponse(
        res,
        new BadRequestError(
          "monthframe is a required field.",
          400,
          "Please include the 'monthframe' in your request and try again. Timeframe should be minutes or hours only."
        ),
        req.url
      );
    }
    const symbolName = data.symbolName.toUpperCase();
    const bucketName = "dd-historical-data";
    const objectKey = `EQ-2023/${symbolName}.csv`;

    const getS3CsvData = async () => {
      try {
        const command = new GetObjectCommand({
          Bucket: bucketName,
          Key: objectKey,
        });

        const response = await s3.send(command);

        const streamToString = async (stream) => {
          return new Promise((resolve, reject) => {
            const chunks = [];
            stream.on("data", (chunk) => chunks.push(chunk));
            stream.on("error", reject);
            stream.on("end", () =>
              resolve(Buffer.concat(chunks).toString("utf-8"))
            );
          });
        };

        return await streamToString(response.Body);
      } catch (err) {
        if (err.name === "NoSuchKey") {
          throw new NotFoundError(
            "Symbol Not Found",
            404,
            `The symbol name is not found.`,
            "Please check if the symbol is correct or contact support."
          );
        }
        throw err;
      }
    };

    const csvString = await getS3CsvData();
    const filteredData = await csvToJsonRev(csvString, data);
    return res.status(200).send({
      message: "Request successful",
      suggestion:
        "Ensure to provide valid symbol, date, and month parameters for accurate results.",
      description:
        "This API endpoint retrieves filtered data based on symbol, date, and month parameters from S3.",
      totalCount: JSON.parse(filteredData).length,
      data: JSON.parse(filteredData),
    });
  } catch (error) {
    console.log("here is the error in get HistoricaldataByTicker", error);
    if (error.code) {
      return errorResponse(res, error, req.url);
    }
    return errorResponse(
      res,
      new InternalServerError(
        "An unexpected error occurred on the server.",
        500,
        "Please try again later or contact support if the issue persists."
      ),
      req.url
    );
  }
};
module.exports = { getHistoricalDataByticker, getHistoricalDataBytickerCheck };
