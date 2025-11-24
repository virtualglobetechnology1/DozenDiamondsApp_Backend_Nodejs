const axios = require("axios");
const csv = require("csv-parser");
const unzipper = require("unzipper");
const { logger } = require("../../util/logger");
const { dd_ticker_list } = require("../../models/symbolModels/symbolModel");
const { getPreviousTradeISTDate } = require("./updateBSETicker");
const { sequelizeInstance } = require("../../util/database");
const { Op } = require("sequelize");

//config to remove unwanted keywords 
const ALLOWED_SERIES = new Set(["EQ", "BE", "SM", "ST", "BL", "BZ"])
const SERIES_PRIORITY = { EQ: 0, BE: 1, SM: 2, ST: 3, BL: 4, BZ: 5 }

//Getter function
const fieldGetter = (row, keys = []) => {
    for (const k of keys) {
        if (row[k] !== undefined && row[k] !== null) {
            const value = String(row[k]).trim()
            if (value !== "") return value
        }
    }
    return ""
}

//to add proper name convention to ticekr issuer name in db
const toTitleCase = (str = "") => {
    return str.toLowerCase().split(" ").map((word) => (word ? word[0].toUpperCase() + word.slice(1) : "")).join(" ")
}

//mapping nse rows 
function mapNseRow(row) {
    if (!row.TckrSymb || !row.FinInstrmId) return null

    const symbol = String(row.TckrSymb).trim().toUpperCase()
    const series = String(row.SctySrs || "").trim().toUpperCase()
    const isin = String(row.ISIN || "").trim().toUpperCase()
    const name = String(row.FinInstrmNm || symbol).trim()

    return {
        ticker: symbol,
        ticker_exchange: 'NSE',
        ticker_isin_no: isin,
        ticker_security_name: name,
        ticker_issuer_name: toTitleCase(name),
        ticker_security_code: Number(row.FinInstrmId),
        ticker_country: 'INDIA',
        ticker_group: series,
        ticker_status: 'ACTIVE',
        ticker_instrument: 'EQUITY',
        ticker_face_value: row.PrvsClsgPric ? Number(row.PrvsClsgPric) : 0
    }

}

//function to update our db with nse ticker data
const updateNSETickerData = async () => {
    const tradeDate = getPreviousTradeISTDate()
    const url = `https://nsearchives.nseindia.com/content/cm/BhavCopy_NSE_CM_0_0_0_${tradeDate}_F_0000.csv.zip`

    try {
        const response = await axios.get(url, {
            responseType: "stream",
            headers: {
                "User-Agent":
                    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/123.0.0.0 Safari/537.36",
                "Referer": "https://www.nseindia.com/",
                "Accept": "application/zip,application/octet-stream;q=0.9,*/*;q=0.8",
                "Accept-Language": "en-IN,en;q=0.9",
                "Accept-Encoding": "identity",
                "Connection": "keep-alive",
            },
            maxBodyLength: Infinity,
            maxContentLength: Infinity,
        })

        const filteredTicker = {}

        await new Promise((resolve, reject) => {
            response.data
                .pipe(unzipper.ParseOne(/\.csv$/i))
                .on("error", reject)
                .pipe(csv())
                .on("data", (row) => {
                    const series = String(row.SctySrs || "").trim().toUpperCase()
                    if (!ALLOWED_SERIES.has(series)) return

                    const mapped = mapNseRow(row)
                    if (!mapped) return

                    const tkr = mapped.ticker
                    const newPriority = SERIES_PRIORITY[mapped.ticker_group] ?? 99
                    const previous = filteredTicker[tkr]
                    if (!previous) {
                        filteredTicker[tkr] = mapped
                    } else {
                        const oldPriority = SERIES_PRIORITY[previous.ticker_group] ?? 99
                        if (newPriority < oldPriority) filteredTicker[tkr] = mapped
                    }
                })
                .on("end", resolve)
                .on("error", reject);
        })

        const result = Object.values(filteredTicker)
        if (!result.length) {
            logger.info(`NSE ${tradeDate}: no equity rows after filtering`)
            return
        }

        const runTime = new Date()
        const resultParsed = result.map(r => ({ ...r, ticker_last_seen: runTime, updatedAt: runTime }))

        await sequelizeInstance.transaction(async (t) => {
            await dd_ticker_list.bulkCreate(resultParsed, {
                updateOnDuplicate: [
                    "ticker_isin_no",
                    "ticker_security_name",
                    "ticker_issuer_name",
                    "ticker_country",
                    "ticker_group",
                    "ticker_status",
                    "ticker_instrument",
                    "ticker_security_code",
                    "ticker_face_value",
                    "ticker_last_seen",
                    "updatedAt"
                ],
                transaction: t
            })

            logger.info(`NSE for trade date ${tradeDate}: insereted/updated ${result.length} tickers`)

            await dd_ticker_list.update(
                { ticker_status: "ACTIVE", updatedAt: new Date() },
                { where: { ticker_exchange: "NSE", ticker_last_seen: runTime }, transaction: t }
            )

            //Mark ticker not seen today as inactive
            await dd_ticker_list.update(
                { ticker_status: "INACTIVE", ticker_status_changed_at: new Date(), updatedAt: new Date() },
                {
                    where: {
                        ticker_exchange: "NSE",
                        [Op.or]: [
                            { ticker_last_seen: { [Op.lt]: runTime } },
                            { ticker_last_seen: null }
                        ]
                    },
                    transaction: t
                }
            )
            logger.info(`NSE ${tradeDate}: synced ticker statuses (ACTIVE for present; INACTIVE for absent)`);
        })
    } catch (error) {
        logger.error(`NSE ${tradeDate}: failed to update ticker data - ${error.message}`)
        throw error
    }
}

module.exports = { updateNSETickerData }
