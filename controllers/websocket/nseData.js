const axios = require("axios");
const moment = require("moment");
const NodeCache = require("node-cache");

class NSELive {
  constructor() {
    this.timeOut = 5000;
    this.baseUrl = "https://www.nseindia.com/api";
    this.pageUrl = "https://www.nseindia.com/get-quotes/equity?symbol=LT";
    this.cache = new NodeCache({ stdTTL: 60 }); // Cache with 60 seconds TTL
    this.routes = {
      stock_meta: "/equity-meta-info",
      stock_quote: "/quote-equity",
      stock_derivative_quote: "/quote-derivative",
      market_status: "/marketStatus",
      chart_data: "/chart-databyindex",
      market_turnover: "/market-turnover",
      equity_derivative_turnover: "/equity-stock",
      all_indices: "/allIndices",
      live_index: "/equity-stockIndices",
      index_option_chain: "/option-chain-indices",
      equity_option_chain: "/option-chain-equities",
      currency_option_chain: "/option-chain-currency",
      pre_open_market: "/market-data-pre-open",
      holiday_list: "/holiday-master?type=trading",
      corporate_announcements: "/corporate-announcements",
    };

    this.axiosInstance = axios.create({
      baseURL: this.baseUrl,
      timeout: this.timeOut,
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/80.0.3987.132 Safari/537.36",
        Accept: "application/json",
        "Cache-Control": "no-cache",
        Referer: "https://www.nseindia.com/get-quotes/equity?symbol=SBIN",
      },
    });

    this.cookies = null; // Store cookies here
  }

  // Fetch cookies from NSE website
  async fetchCookies() {
    try {
      const response = await axios.get(this.pageUrl, {
        headers: {
          "User-Agent":
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/80.0.3987.132 Safari/537.36",
        },
      });
      this.cookies = response.headers["set-cookie"].join("; ");
      console.log("Cookies fetched successfully");
    } catch (error) {
      console.error("Error fetching cookies:", error);
    }
  }

  async get(route, payload = {}) {
    if (!this.cookies) {
      await this.fetchCookies(); // Fetch cookies if not already fetched
    }

    const url = this.baseUrl + this.routes[route];
    console.log("Fetching URL:", url);
    try {
      const response = await this.axiosInstance.get(url, {
        params: payload,
        headers: {
          Cookie: this.cookies, // Include cookies in the request
        },
      });
      return response.data;
    } catch (error) {
      console.error("Error fetching data:", error);
      return null;
    }
  }

  async stockQuote(symbol) {
    const cacheKey = `stockQuote_${symbol}`;
    if (this.cache.has(cacheKey)) return this.cache.get(cacheKey);
    const data = await this.get("stock_quote", { symbol });
    if (data) this.cache.set(cacheKey, data);
    return data;
  }

  async stockQuoteFno(symbol) {
    return this.get("stock_derivative_quote", { symbol });
  }

  async marketStatus() {
    return this.get("market_status");
  }

  async chartData(symbol, indices = false) {
    const data = { index: `${symbol}EQN` };
    if (indices) data.indices = "true";
    return this.get("chart_data", data);
  }

  async tickData(symbol, indices = false) {
    return this.chartData(symbol, indices);
  }

  async marketTurnover() {
    return this.get("market_turnover");
  }

  async eqDerivativeTurnover(type = "allcontracts") {
    return this.get("equity_derivative_turnover", { index: type });
  }

  async allIndices() {
    return this.get("all_indices");
  }

  async liveIndex(symbol = "NIFTY 50") {
    return this.get("live_index", { index: symbol });
  }

  async indexOptionChain(symbol = "NIFTY") {
    return this.get("index_option_chain", { symbol });
  }

  async equitiesOptionChain(symbol) {
    return this.get("equity_option_chain", { symbol });
  }

  async currencyOptionChain(symbol = "USDINR") {
    return this.get("currency_option_chain", { symbol });
  }

  async liveFno() {
    return this.liveIndex("SECURITIES IN F&O");
  }

  async preOpenMarket(key = "NIFTY") {
    return this.get("pre_open_market", { key });
  }

  async holidayList() {
    return this.get("holiday_list");
  }

  async corporateAnnouncements(
    segment = "equities",
    fromDate = null,
    toDate = null,
    symbol = null
  ) {
    let payload = { index: segment };
    if (fromDate && toDate) {
      payload.from_date = moment(fromDate).format("DD-MM-YYYY");
      payload.to_date = moment(toDate).format("DD-MM-YYYY");
    } else if (fromDate || toDate) {
      throw new Error("Please provide both from_date and to_date");
    }
    if (symbol) payload.symbol = symbol;
    return this.get("corporate_announcements", payload);
  }
}

// Example usage
module.exports = NSELive;
