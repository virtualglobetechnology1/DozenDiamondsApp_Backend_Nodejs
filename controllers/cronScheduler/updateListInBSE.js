const axios = require("axios");
const csv = require("csv-parser");
const moment = require("moment-timezone");
const {
  dd_ticker_list_test,
} = require("../../models/symbolModels/symbolModel");
const {
  HOLIDAYS_2025,
} = require("../brokerApis/angelOneApis/angelOneApiConstant");

const getPreviousTradeISTDate = () => {
  let date = moment.tz("Asia/Kolkata").subtract(1, "day");

  while (
    date.day() === 0 ||
    date.day() === 6 ||
    HOLIDAYS_2025[date.format("DD-MM-YYYY")]
  ) {
    date = date.subtract(1, "day");
  }

  return date.format("YYYYMMDD");
};

function toTitleCase(str) {
  return str
    .toLowerCase()
    .split(" ")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

function isValidEquity(row) {
  const name = row["FinInstrmNm"].trim().toUpperCase();
  const series = row["SctySrs"].toUpperCase();
  const ticker = (row["TckrSymb"] || "").toUpperCase();

  const unwantedKeywords = [
    "MUTUAL FUND",
    "NCD",
    "NCRPS",
    "BOND",
    "PVT",
    "ETF",
    "GOLD BONDS",
    "GOLD BOND",
    "MUTUAL F",
  ];

  const digits = ticker.match(/\d/g);
  const totalDigitCount = digits ? digits.length : 0;

  const hasUnwantedKeyword = unwantedKeywords.some(
    (keyword) =>
      name.includes(keyword) ||
      series.includes(keyword) ||
      ticker.includes(keyword)
  );

  const isValid = !hasUnwantedKeyword && totalDigitCount < 5;

  // if (!isValid) {
  //     console.log("Filtered Out →", {
  //         name,
  //         series,
  //         ticker,
  //         hasUnwantedKeyword,
  //         totalDigitCount
  //     })
  // }

  return isValid;
}

const updateBSETickerData = async () => {
  const tradeDate = getPreviousTradeISTDate();
  const fileName = `BhavCopy_BSE_CM_0_0_0_${tradeDate}_F_0000.CSV`;
  const url = `https://www.bseindia.com/download/BhavCopy/Equity/${fileName}`;

  try {
    const response = await axios.get(url, {
      responseType: "stream",
    });

    const results = [];

    await new Promise((resolve, reject) => {
      response.data
        .pipe(csv())
        .on("data", (row) => {
          if (isValidEquity(row)) {
            results.push({
              ticker: row["TckrSymb"]?.toString(),
              ticker_exchange: row["Src"],
              ticker_isin_no: row["ISIN"],
              ticker_security_name: row["FinInstrmNm"],
              ticker_issuer_name: toTitleCase(row["FinInstrmNm"]),
              ticker_security_code: row["FinInstrmId"],
              ticker_country: "India",
              ticker_group: row["SctySrs"],
              ticker_status: "Active",
              ticker_instrument: "Equity",
            });
          }
        })
        .on("end", resolve)
        .on("error", reject);
    });

    if (results.length > 0) {
      console.time("Insertion started");
      await dd_ticker_list_test.bulkCreate(results, {
        updateOnDuplicate: [
          "ticker",
          "ticker_exchange",
          "ticker_isin_no",
          "ticker_security_name",
          "ticker_issuer_name",
          "ticker_country",
          "ticker_group",
          "ticker_status",
          "ticker_instrument",
        ],
      });
      console.timeEnd("Insertion started");
      console.log(
        `Inserted/Updated ${results.length} tickers for ${tradeDate}`
      );
    } else {
      console.log(`No data found for ${tradeDate}`);
    }
  } catch (error) {
    console.error(`Failed to process Bhavcopy for ${tradeDate}`, error.message);
  }
};

module.exports = {
  updateBSETickerData,
};
