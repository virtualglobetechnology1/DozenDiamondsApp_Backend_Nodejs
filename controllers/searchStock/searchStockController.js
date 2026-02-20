const { dd_ticker_list } = require("../../models/symbolModels/symbolModel");
const {
  errorResponse,
  successResponse,
  InternalServerError,
  BadRequestError,
} = require("../errorhandler/responseHandler");
const querystring = require("querystring");
const { fn, col, Op, Sequelize } = require("sequelize");
const numberToWords = require("number-to-words");
const { dd_sector_list } = require("../../models/stock/sectorListModel");
const searchStockSymbol = async (req, res) => {
  try {
    let data = {};
    let input = querystring.unescape(req.query.ticker);
    console.log("input", input);
    let ingSpChar = input.replace(/[^a-zA-Z0-9 ]/g, "");
    let ingMltiplSpace = ingSpChar.replace(/[^\S+]+/g, " ");
    ingMltiplSpace = ingMltiplSpace.trim();
    let ingSpace = ingSpChar.replace(/[^\S+]+/g, "");
    let onlyChar = ingSpace.replace(/[^a-zA-Z]/g, "");
    let onlyNum = ingSpace.replace(/[^0-9]/g, "");
    console.log("num--.", onlyNum.length);
    if (onlyNum.length > 0) {
      let numInWords = numberToWords.toWords(onlyNum);
      numInWords = numInWords.replace(/[^a-zA-Z0-9 ]/g, "");
      data.numInWords = numInWords;
      let concateNumChar = (onlyChar + " " + numInWords).trim();
      data.concateNumChar = concateNumChar;
    }

    data.ingSpChar = ingSpChar;
    data.onlyChar = onlyChar;
    data.onlyNum = onlyNum;
    data.ingMltiplSpace = ingMltiplSpace;
    data.ingSpace = ingSpace;

    let pageNumber = req.query.pageNumber;
    let sector = req.query.sector;
    let country = req.query.country;
    let pageLimit = 50;
    let mySqlquery = {
      attributes: {
        exclude: [
          "ticker_security_name",
          "ticker_isin_no",
          "ticker_isubgroup_name",
          "ticker_security_code",
          "ticker_status",
          "ticker_group",
          "ticker_face_value",
          "ticker_instrument",
          "ticker_industry",
          "ticker_industry_new_name",
          "ticker_igroup_name",
          "ltp_angle_one_present",
          "market_available_quantity",
        ],
      },
      limit: pageLimit,
      offset: pageNumber * pageLimit,

      where: {
        [Op.or]: [
          {
            ticker_instrument: { [Op.ne]: "AMXIDX" },
            ticker: {
              [Op.or]: {
                [Op.startsWith]: `${data.numInWords ||
                  data.onlyChar ||
                  data.onlyNum ||
                  data.ingSpace
                  }%`,
                [Op.like]: `%${data.numInWords ||
                  data.onlyChar ||
                  data.onlyNum ||
                  data.ingSpace
                  }%`,
              },
              [Op.endsWith]: `%${data.numInWords ||
                data.onlyChar ||
                data.onlyNum ||
                data.ingSpace
                }`,
            },
          },
          {
            ticker_issuer_name: {
              [Op.or]: {
                [Op.startsWith]: `${data.numInWords ||
                  data.onlyChar ||
                  data.onlyNum ||
                  data.ingSpace
                  }%`,
                [Op.like]: `%${data.numInWords ||
                  data.onlyChar ||
                  data.onlyNum ||
                  data.ingSpace
                  }%`,
              },
              [Op.endsWith]: `%${data.numInWords ||
                data.onlyChar ||
                data.onlyNum ||
                data.ingSpace
                }`,
            },
          },

          {
            ticker: {
              [Op.or]: {
                [Op.startsWith]: `${data.onlyChar || data.onlyNum || data.ingSpace
                  }%`,
                [Op.like]: `%${data.onlyChar || data.onlyNum || data.ingSpace
                  }%`,
              },
              [Op.endsWith]: `%${data.onlyChar || data.onlyNum || data.ingSpace
                }`,
            },
          },
          {
            ticker_issuer_name: {
              [Op.or]: {
                [Op.startsWith]: `${data.onlyChar || data.onlyNum || data.ingSpace
                  }%`,
                [Op.like]: `%${data.onlyChar || data.onlyNum || data.ingSpace
                  }%`,
              },
              [Op.endsWith]: `%${data.onlyChar || data.onlyNum || data.ingSpace
                }`,
            },
          },

          {
            ticker: {
              [Op.or]: {
                [Op.startsWith]: `${data.onlyNum || data.ingSpace}%`,
                [Op.like]: `%${data.onlyNum || data.ingSpace}%`,
              },
              [Op.endsWith]: `%${data.onlyNum || data.ingSpace}`,
            },
          },
          {
            ticker_issuer_name: {
              [Op.or]: {
                [Op.startsWith]: `${data.onlyNum || data.ingSpace}%`,
                [Op.like]: `%${data.onlyNum || data.ingSpace}%`,
              },
              [Op.endsWith]: `%${data.onlyNum || data.ingSpace}`,
            },
          },
        ],
      },
      order: [
        [
          Sequelize.literal(`
      CASE
        WHEN ticker = '${data.ingSpace}' THEN 0
        WHEN ticker_issuer_name = '${data.ingSpace}' THEN 1
        WHEN ticker LIKE '${data.ingSpace}%' THEN 2
        WHEN ticker_issuer_name LIKE '${data.ingSpace}%' THEN 3
        WHEN ticker LIKE '%${data.ingSpace}%' THEN 4
        WHEN ticker_issuer_name LIKE '%${data.ingSpace}%' THEN 5
        ELSE 6
      END
    `),
          'ASC'
        ]
      ],
      // [
      //   Sequelize.literal(
      //     `CASE WHEN ticker LIKE '${
      //       data.numInWords || data.onlyChar || data.onlyNum || data.ingSpace
      //     }%' THEN 1  WHEN ticker LIKE '%${
      //       data.numInWords || data.onlyChar || data.onlyNum || data.ingSpace
      //     }%' THEN 2 WHEN ticker LIKE '%${
      //       data.numInWords || data.onlyChar || data.onlyNum || data.ingSpace
      //     }' THEN 3  ELSE 0 END`
      //   ),
      //   "ASC",
      // ],
      // [
      //   Sequelize.literal(
      //     `CASE WHEN ticker_issuer_name LIKE '${
      //       data.numInWords || data.onlyChar || data.onlyNum || data.ingSpace
      //     }%' THEN 1  WHEN ticker_issuer_name LIKE '%${
      //       data.numInWords || data.onlyChar || data.onlyNum || data.ingSpace
      //     }%' THEN 2 WHEN ticker_issuer_name LIKE '%${
      //       data.numInWords || data.onlyChar || data.onlyNum || data.ingSpace
      //     }' THEN 3  ELSE 0 END`
      //   ),
      //   "ASC",
      // ],
      // ],
    };
    if (sector != "") {
      mySqlquery.where.ticker_sector_name = sector;
    }
    if (country != "") {
      mySqlquery.where.ticker_country = country;
    }
    let symbolList = await dd_ticker_list.findAll(mySqlquery);

    return successResponse(res, 200, "Success", symbolList);
  } catch (err) {
    console.log("err", err);
    return errorResponse(
      res,
      new InternalServerError(err.message, 500, "An unexpected error occurred."),
      req.url
    );
  }
};

const searchSectorSymbolList = async (req, res) => {
  try {
    const sectorList = await dd_sector_list.findAll();

    return successResponse(res, 200, "Success", sectorList);
  } catch (error) {
    return errorResponse(
      res,
      new InternalServerError(error.message, 500, "An unexpected error occurred."),
      req.url
    );
  }
};
const searchStockAndIndices = async (req, res) => {
  try {
    let country = req.query.country;
    console.log("in the search stock ", country);
    let data = {};
    let input = querystring.unescape(req.query.ticker);
    console.log("input", input);
    let ingSpChar = input.replace(/[^a-zA-Z0-9 ]/g, "");
    let ingMltiplSpace = ingSpChar.replace(/[^\S+]+/g, " ");
    ingMltiplSpace = ingMltiplSpace.trim();
    let ingSpace = ingSpChar.replace(/[^\S+]+/g, "");
    let onlyChar = ingSpace.replace(/[^a-zA-Z]/g, "");
    let onlyNum = ingSpace.replace(/[^0-9]/g, "");
    console.log("num--.", onlyNum.length);
    if (onlyNum.length > 0) {
      let numInWords = numberToWords.toWords(onlyNum);
      numInWords = numInWords.replace(/[^a-zA-Z0-9 ]/g, "");
      data.numInWords = numInWords;
      let concateNumChar = (onlyChar + " " + numInWords).trim();
      data.concateNumChar = concateNumChar;
    }
    data.ingSpChar = ingSpChar;
    data.onlyChar = onlyChar;
    data.onlyNum = onlyNum;
    data.ingMltiplSpace = ingMltiplSpace;
    data.ingSpace = ingSpace;
    console.log("here is the number", data);
    const stockAndIndicesList = await dd_ticker_list.findAll({
      attributes: {
        exclude: [
          "ticker_security_name",
          "ticker_isin_no",
          "ticker_isubgroup_name",
          "ticker_security_code",
          "ticker_status",
          "ticker_group",
          "ticker_face_value",
          "ticker_instrument",
          "ticker_industry",
          "ticker_industry_new_name",
          "ticker_igroup_name",
          "ltp_angle_one_present",
          "market_available_quantity",
        ],
      },
      // where: {
      //   ticker_country: country,
      //   [Op.or]: [
      //     {
      //       ticker: {
      //         [Op.or]: {
      //           [Op.startsWith]: `${data.numInWords ||
      //             data.onlyChar ||
      //             data.onlyNum ||
      //             data.ingSpace
      //             }%`,
      //           [Op.like]: `%${data.numInWords ||
      //             data.onlyChar ||
      //             data.onlyNum ||
      //             data.ingSpace
      //             }%`,
      //         },
      //         [Op.endsWith]: `%${data.numInWords ||
      //           data.onlyChar ||
      //           data.onlyNum ||
      //           data.ingSpace
      //           }`,
      //       },
      //     },

      where: {
        [Op.or]: [
          {
            ticker_instrument: { [Op.ne]: "AMXIDX" },
            ticker: {
              [Op.or]: {
                [Op.startsWith]: `${data.numInWords ||
                  data.onlyChar ||
                  data.onlyNum ||
                  data.ingSpace
                  }%`,
                [Op.like]: `%${data.numInWords ||
                  data.onlyChar ||
                  data.onlyNum ||
                  data.ingSpace
                  }%`,
              },
              [Op.endsWith]: `%${data.numInWords ||
                data.onlyChar ||
                data.onlyNum ||
                data.ingSpace
                }`,
            },
          },
          {
            ticker_issuer_name: {
              [Op.or]: {
                [Op.startsWith]: `${data.numInWords ||
                  data.onlyChar ||
                  data.onlyNum ||
                  data.ingSpace
                  }%`,
                [Op.like]: `%${data.numInWords ||
                  data.onlyChar ||
                  data.onlyNum ||
                  data.ingSpace
                  }%`,
              },
              [Op.endsWith]: `%${data.numInWords ||
                data.onlyChar ||
                data.onlyNum ||
                data.ingSpace
                }`,
            },
          },

          {
            ticker: {
              [Op.or]: {
                [Op.startsWith]: `${data.onlyChar || data.onlyNum || data.ingSpace
                  }%`,
                [Op.like]: `%${data.onlyChar || data.onlyNum || data.ingSpace
                  }%`,
              },
              [Op.endsWith]: `%${data.onlyChar || data.onlyNum || data.ingSpace
                }`,
            },
          },
          {
            ticker_issuer_name: {
              [Op.or]: {
                [Op.startsWith]: `${data.onlyChar || data.onlyNum || data.ingSpace
                  }%`,
                [Op.like]: `%${data.onlyChar || data.onlyNum || data.ingSpace
                  }%`,
              },
              [Op.endsWith]: `%${data.onlyChar || data.onlyNum || data.ingSpace
                }`,
            },
          },

          {
            ticker: {
              [Op.or]: {
                [Op.startsWith]: `${data.onlyNum || data.ingSpace}%`,
                [Op.like]: `%${data.onlyNum || data.ingSpace}%`,
              },
              [Op.endsWith]: `%${data.onlyNum || data.ingSpace}`,
            },
          },
          {
            ticker_issuer_name: {
              [Op.or]: {
                [Op.startsWith]: `${data.onlyNum || data.ingSpace}%`,
                [Op.like]: `%${data.onlyNum || data.ingSpace}%`,
              },
              [Op.endsWith]: `%${data.onlyNum || data.ingSpace}`,
            },
          },
        ],
      },
      order: [
        [
          Sequelize.literal(`
      CASE
        WHEN ticker = '${data.ingSpace}' THEN 0
        WHEN ticker_issuer_name = '${data.ingSpace}' THEN 1
        WHEN ticker LIKE '${data.ingSpace}%' THEN 2
        WHEN ticker_issuer_name LIKE '${data.ingSpace}%' THEN 3
        WHEN ticker LIKE '%${data.ingSpace}%' THEN 4
        WHEN ticker_issuer_name LIKE '%${data.ingSpace}%' THEN 5
        ELSE 6
      END
    `),
          'ASC'
        ]
      ],
      // order: [
      //   [
      //     Sequelize.literal(
      //       `CASE 
      //         WHEN ticker = '${data.ingSpChar}' THEN 1
      //         WHEN ticker_issuer_name = '${data.ingSpChar}' THEN 2
      //         WHEN ticker LIKE '${data.ingSpChar}%' THEN 3
      //         WHEN ticker_issuer_name LIKE '${data.ingSpChar}%' THEN 4
      //         ELSE 5 
      //       END`
      //     ),
      //     'ASC',
      //   ],
      //   ['ticker', 'ASC'],
      // ]
    });

    return successResponse(res, 200, "Success", stockAndIndicesList);
  } catch (error) {
    return errorResponse(
      res,
      new InternalServerError(err.message, 500, "An unexpected error occurred."),
      req.url
    );
  }
};

const searchTickerOrWatchList = async (req, res) => {
  try {
    const { sector = " ", pageNumber = 0 } = req.query
    const country = req.query.country
    const data = {}
    const rawInput = querystring.unescape(req.query.ticker || "")

    const countUSA = await dd_ticker_list.count({
      where: { ticker_country: "USA" }
    })
    console.log("countUSA", countUSA)
    const normalized = rawInput
      .replace(/[^a-zA-Z0-9 ]+/g, " ")
      .replace(/\s+/g, " ")
      .trim()
    if (!normalized) throw new BadRequestError("Ticker query is empty")

    const tokens = normalized.split(" ").filter(Boolean)

    const onlyNum = normalized.replace(/[^0-9]/g, "")
    let numInWords = null
    if (onlyNum.length > 0) {
      numInWords = numberToWords
        .toWords(onlyNum)
        .replace(/[^a-zA-Z0-9 ]/g, "")
        .toLowerCase()
      data.numInWords = numInWords
      data.concatNumChar = (
        normalized.replace(/[^a-zA-Z]/g, "") +
        " " +
        numInWords
      ).trim()
    }

    data.ingSpChar = normalized
    data.onlyNum = onlyNum
    data.ingMltiplSpace = normalized
    data.ingSpace = normalized

    const pageLimit = 50
    const isWatchlistRoute = req.originalUrl.includes(
      "/watchlist-ticker/search"
    )

    const likeLower = (col, term) => ({
      [col]: {
        [Op.like]: `%${term}%`
      }
    })

    const searchTerm = normalized.toLowerCase()
    const tokenizedPattern =
      tokens.length > 0 ? tokens.join("%").toLowerCase() : null

    const orConditions = []
    orConditions.push(likeLower("ticker", searchTerm))
    orConditions.push(likeLower("ticker_issuer_name", searchTerm))
    if (tokenizedPattern)
      orConditions.push(likeLower("ticker_issuer_name", tokenizedPattern))
    tokens.forEach(token => {
      const t = token.toLowerCase()
      orConditions.push(likeLower("ticker", t))
      orConditions.push(likeLower("ticker_issuer_name", t))
    })
    if (numInWords) {
      orConditions.push(likeLower("ticker", numInWords))
      orConditions.push(likeLower("ticker_issuer_name", numInWords))
    }
    if (searchTerm.length >= 2 && searchTerm.length <= 20) {
      const charSubseq = searchTerm.split("").join("%")
      orConditions.push(likeLower("ticker_issuer_name", charSubseq))
      orConditions.push(likeLower("ticker", charSubseq))
    }
    // const whereConditions = {
    //   ticker_country: country,
    //   [Op.or]: [
    //     { ticker: { [Op.like]: `%${searchTerm}%` } },
    //     { ticker_issuer_name: { [Op.like]: `%${searchTerm}%` } }
    //   ]
    // }
    const andConditions = []

    andConditions.push({ [Op.or]: orConditions })

    if (country) {
      andConditions.push({ ticker_country: country })
    }
    if (isWatchlistRoute) {
      andConditions.push({
        [Op.or]: [
          { ticker_instrument: { [Op.ne]: "AMXIDX" } },
          { ticker_instrument: null }
        ]
      })
    }
    if (sector && sector !== " ") {
      andConditions.push({ ticker_sector_name: sector })
    }
    const whereConditions = {
      [Op.and]: andConditions
    }

    const escapeForSql = s => (s || "").replace(/'/g, "''")
    const escSearch = escapeForSql(searchTerm)

    const queryOptions = {
      attributes: {
        exclude: [
          "ticker_security_name",
          "ticker_isin_no",
          "ticker_isubgroup_name",
          "ticker_security_code",
          "ticker_status",
          "ticker_group",
          "ticker_face_value",
          "ticker_instrument",
          "ticker_industry",
          "ticker_industry_new_name",
          "ticker_igroup_name",
          "ltp_angle_one_present",
          "market_available_quantity"
        ]
      },
      where: whereConditions,
      order: [
        [
          Sequelize.literal(`
            CASE
              WHEN LOWER(ticker) = '${escSearch}' THEN 0
              WHEN LOWER(ticker_issuer_name) = '${escSearch}' THEN 1
              WHEN LOWER(ticker) LIKE '${escSearch}%' THEN 2
              WHEN LOWER(ticker_issuer_name) LIKE '${escSearch}%' THEN 3
              WHEN LOWER(ticker) LIKE '%${escSearch}%' THEN 4
              WHEN LOWER(ticker_issuer_name) LIKE '%${escSearch}%' THEN 5
              ELSE 6
            END
          `),
          "ASC"
        ]
      ]
    }

    if (!isWatchlistRoute) {
      queryOptions.limit = pageLimit
      queryOptions.offset = pageNumber * pageLimit
    }
    const result = await dd_ticker_list.findAll(queryOptions)

    if (!result || result.length === 0) {
      throw new BadRequestError("Ticker not found")
    }

    const scoreRow = (row, s) => {
      const ticker = (row.ticker || "").toLowerCase()
      const issuer = (row.ticker_issuer_name || "").toLowerCase()
      if (ticker === s) return 0
      if (issuer === s) return 1
      if (ticker.startsWith(s)) return 2
      if (issuer.startsWith(s)) return 3
      if (ticker.includes(s)) return 4
      if (issuer.includes(s)) return 5
      return 6
    }

    const searchLower = searchTerm.toLowerCase()

    const grouped = new Map()

    for (const row of result) {
      const key = (row.ticker || "").toUpperCase()
      const sc = scoreRow(row, searchLower)
      const existing = grouped.get(key)
      if (!existing) {
        grouped.set(key, { bestScore: sc, variants: [row] })
      } else {
        if (sc < existing.bestScore) existing.bestScore = sc
        existing.variants.push(row)
      }
    }

    const tickerOrder = Array.from(grouped.entries())
      .map(([ticker, { bestScore, variants }]) => {
        const latestUpdated = variants.reduce((m, r) => {
          const t = new Date(r.updatedAt || 0).getTime()
          return t > m ? t : m
        }, 0)
        return { ticker, bestScore, latestUpdated }
      })
      .sort((a, b) => {
        if (a.bestScore !== b.bestScore) return a.bestScore - b.bestScore
        return b.latestUpdated - a.latestUpdated
      })

    const finalList = []
    for (const entry of tickerOrder) {
      const variants = grouped
        .get(entry.ticker)
        .variants.slice()
        .sort((x, y) => new Date(y.updatedAt || 0) - new Date(x.updatedAt || 0))
      finalList.push(...variants)
    }
    return successResponse(res, 200, "Success", finalList)
  } catch (error) {
    console.error("Search error:", error)
    return errorResponse(
      res,
      new InternalServerError(
        error.message,
        500,
        "An unexpected error occurred."
      ),
      req.url
    )
  }
}

module.exports = {
  searchStockSymbol,
  searchSectorSymbolList,
  searchStockAndIndices,
  searchTickerOrWatchList
};
