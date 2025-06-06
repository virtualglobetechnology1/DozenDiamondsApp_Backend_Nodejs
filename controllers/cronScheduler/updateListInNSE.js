const axios = require("axios");
const {
  dd_ticker_list_test,
} = require("../../models/symbolModels/symbolModel");

function toTitleCase(str) {
  return str
    .toLowerCase()
    .split(" ")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

function isValidEquity(entry) {
  const symbol = (entry.symbol || "").toUpperCase();
  const name = (entry.name || "").toUpperCase();
  const instrument = (entry.instrumenttype || "").toUpperCase();
  const exch = (entry.exch_seg || "").toUpperCase();

  if (exch !== "NSE") return false;
  if (!symbol.endsWith("-EQ")) return false;

  return true;
}

const updateNSETickerData = async () => {
  const url =
    "https://margincalculator.angelone.in/OpenAPI_File/files/OpenAPIScripMaster.json";
  try {
    const response = await axios.get(url, {
      responseType: "json",
    });

    const data = response.data;

    const filteredData = data.filter(isValidEquity).map((entry) => {
      const baseSymbol = entry.symbol.split("-")[0];
      return {
        ticker_security_code: entry.token,
        ticker: baseSymbol,
        ticker_isin_no: null,
        ticker_security_name: entry.name,
        ticker_issuer_name: toTitleCase(entry.name),
        ticker_exchange: entry.exch_seg,
        ticker_status: "Active",
        ticker_country: "India",
        ticker_instrument: "Equity",
        ticker_group: "EQ",
      };
    });
    console.log(filteredData);

    if (filteredData.length > 0) {
      console.time("NSE insertion started");
      await dd_ticker_list_test.bulkCreate(filteredData, {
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
      console.timeEnd("NSE insertion started");
      console.log(`Inserted/Updated ${filteredData.length} NSE tickers.`);
    } else {
      console.log("No valid NSE equity tickers found.");
    }
  } catch (error) {
    console.error(error);
  }
};

module.exports = updateNSETickerData;
