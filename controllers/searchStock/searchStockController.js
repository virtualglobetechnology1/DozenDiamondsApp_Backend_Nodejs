const { dd_ticker_list } = require("../../models/symbolModels/symbolModel");
const {
  errorResponse,
  successResponse,
  InternalServerError,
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
    const {
      sector = '',
      pageNumber = 0,
    } = req.query
    let country = req.query.country;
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
    console.log("here is the number462", data);

    const pageLimit = 50;
    const isWatchlistRoute = req.originalUrl.includes('/watchlist-ticker/search');

    const whereConditions = {
      [Op.or]: [
        {
          ticker: {
            [Op.or]: {
              [Op.startsWith]: `${data.numInWords || data.onlyChar || data.onlyNum || data.ingSpace}%`,
              [Op.like]: `%${data.numInWords || data.onlyChar || data.onlyNum || data.ingSpace}%`,
            },
            [Op.endsWith]: `%${data.numInWords || data.onlyChar || data.onlyNum || data.ingSpace}`,
          },
        },
        {
          ticker_issuer_name: {
            [Op.or]: {
              [Op.startsWith]: `${data.numInWords || data.onlyChar || data.onlyNum || data.ingSpace}%`,
              [Op.like]: `%${data.numInWords || data.onlyChar || data.onlyNum || data.ingSpace}%`,
            },
            [Op.endsWith]: `%${data.numInWords || data.onlyChar || data.onlyNum || data.ingSpace}`,
          },
        },
      ],
    };

    if (isWatchlistRoute) {
      whereConditions.ticker_instrument = { [Op.ne]: 'AMXIDX' };
    }
    if (sector) {
      whereConditions.ticker_sector_name = sector;
    }

    if (country) {
      whereConditions.ticker_country = country;
    }
    whereConditions[Op.and] = whereConditions[Op.and] || []
    whereConditions[Op.and].push(
      Sequelize.where(Sequelize.fn('LOWER', Sequelize.col('ticker_status')), 'active')
    );
    const queryOptions = {
      attributes: {
        exclude: [
          'ticker_security_name',
          'ticker_isin_no',
          'ticker_isubgroup_name',
          'ticker_security_code',
          'ticker_status',
          'ticker_group',
          'ticker_face_value',
          'ticker_instrument',
          'ticker_industry',
          'ticker_industry_new_name',
          'ticker_igroup_name',
          'ltp_angle_one_present',
          'market_available_quantity',
        ],
      },
      where: whereConditions,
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
          'ASC',
        ],
      ],
    };

    if (!isWatchlistRoute) {
      queryOptions.limit = pageLimit;
      queryOptions.offset = pageNumber * pageLimit;
    }

    const result = await dd_ticker_list.findAll(queryOptions);

    return successResponse(res, 200, 'Success', result);
  } catch (error) {
    console.error('Search error:', error);
    return errorResponse(
      res,
      new InternalServerError(error.message, 500, "An unexpected error occurred."),
      req.url
    );
  }
}

module.exports = {
  searchStockSymbol,
  searchSectorSymbolList,
  searchStockAndIndices,
  searchTickerOrWatchList
};
