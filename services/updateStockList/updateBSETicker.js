const axios = require("axios");
const csv = require("csv-parser");
const moment = require("moment-timezone");
const { HOLIDAYS_2025 } = require("../../controllers/brokerApis/angelOneApis/angelOneApiConstant");
const { logger } = require("../../util/logger");
const { dd_ticker_list } = require("../../models/symbolModels/symbolModel");
const { sequelizeInstance } = require("../../util/database");
const { Op } = require("sequelize");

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

const ALLOWED_SERIES_BSE = new Set(["A", "B", "T", "X", "XT", "Z", "P", "M", "MT", "MS"]);
const SERIES_PRIORITY_BSE = { A: 0, B: 1, X: 2, XT: 3, T: 4, Z: 5, P: 6, M: 7, MT: 8, MS: 9 };

function mapBSERow(row) {
    const sym = (row.TckrSymb || "").trim();
    const finId = (row.FinInstrmId || "").trim();
    if (!sym || !finId) return null;
    if (sym.endsWith("#")) return null;

    const series = (row.SctySrs || "").trim().toUpperCase();
    if (!ALLOWED_SERIES_BSE.has(series)) return null;

    const symbol = sym.toUpperCase();
    const isin = (row.ISIN || "").trim().toUpperCase();
    const name = (row.FinInstrmNm || symbol).trim();

    return {
        ticker: symbol,
        ticker_exchange: "BSE",
        ticker_isin_no: isin,
        ticker_security_name: name.toUpperCase(),
        ticker_issuer_name: toTitleCase(name),
        ticker_security_code: Number(finId),
        ticker_country: "INDIA",
        ticker_group: series,
        ticker_status: "ACTIVE",
        ticker_instrument: "EQUITY",
        ticker_face_value: row.PrvsClsgPric ? Number(row.PrvsClsgPric) : 0,
    };
}

const updateBSETickerData = async () => {
    const tradeDate = getPreviousTradeISTDate();
    const fileName = `BhavCopy_BSE_CM_0_0_0_${tradeDate}_F_0000.CSV`;
    const url = `https://www.bseindia.com/download/BhavCopy/Equity/${fileName}`;

    try {
        const response = await axios.get(url, { responseType: "stream", timeout: 120000 });
        const bestByTicker = {};
        let seen = 0, kept = 0, skippedSeries = 0, skippedInvalid = 0;

        await new Promise((resolve, reject) => {
            response.data
                .pipe(csv())
                .on("data", (row) => {
                    seen++;
                    const mapped = mapBSERow(row);
                    if (!mapped) {
                        // quick counters
                        const sym = (row.TckrSymb || "").trim();
                        const series = (row.SctySrs || "").trim().toUpperCase();
                        if (!sym || !row.FinInstrmId || sym.endsWith("#")) skippedInvalid++;
                        else if (!ALLOWED_SERIES_BSE.has(series)) skippedSeries++;
                        return;
                    }

                    const tkr = mapped.ticker;
                    const newPri = SERIES_PRIORITY_BSE[mapped.ticker_group] ?? 99;
                    const prev = bestByTicker[tkr];
                    if (!prev) {
                        bestByTicker[tkr] = mapped;
                        kept++;
                    } else {
                        const oldPri = SERIES_PRIORITY_BSE[prev.ticker_group] ?? 99;
                        if (newPri < oldPri) bestByTicker[tkr] = mapped;
                    }
                })
                .on("end", resolve)
                .on("error", reject);
        });

        const rows = Object.values(bestByTicker);

        logger.info(
            `BSE ${tradeDate}: seen=${seen}, kept=${rows.length}, skippedSeries=${skippedSeries}, skippedInvalid=${skippedInvalid}`
        );

        if (!rows.length) {
            logger.info(`BSE ${tradeDate}: no equity rows after filtering`);
            return;
        }

        const runTime = new Date()

        const rowsParsed = rows.map(r => ({ ...r, ticker_last_seen: runTime, updatedAt: runTime }));

        await sequelizeInstance.transaction(async (t) => {
            await dd_ticker_list.bulkCreate(rowsParsed, {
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
                transaction: t,
            });

            logger.info(`BSE ${tradeDate}: inserted/updated ${rows.length} tickers`);

            // Mark tickers seen today as active
            await dd_ticker_list.update(
                { ticker_status: "ACTIVE", updatedAt: new Date() },
                { where: { ticker_exchange: "BSE", ticker_last_seen: runTime }, transaction: t }
            )

            //Mark ticker not seen today as inactive
            await dd_ticker_list.update(
                { ticker_status: "INACTIVE", ticker_status_changed_at: new Date(), updatedAt: new Date() },
                {
                    where: {
                        ticker_exchange: "BSE",
                        [Op.or]: [
                            { ticker_last_seen: { [Op.lt]: runTime } },
                            { ticker_last_seen: null }
                        ]
                    },
                    transaction: t
                }
            )
            logger.info(`BSE ${tradeDate}: synced ticker statuses (ACTIVE for present; INACTIVE for absent)`);
        })
    } catch (error) {
        logger.error(`BSE ${tradeDate}: failed to process bhavcopy - ${error.message}`);
    }
};

module.exports = { updateBSETickerData, getPreviousTradeISTDate };