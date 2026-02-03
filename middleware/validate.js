const {
  errorResponse,
  successResponse,
  BadRequestError,
  InternalServerError,
  NotFoundError,
} = require("../controllers/errorhandler/responseHandler");
const { convertToUnits } = require("../controllers/reuse/conversion");
const { dd_ladders_implementation } = require("../models/ladder/ladderModels");
const {
  ladderSchema,
  updateLadderStatusSchema,
  ladderUpdateSchema,
  addCashToLadderSchema,
  withdrawCashToLadderSchema,
  updateAllLadderStatusSchema,
} = require("../schemas/ladderSchema");
const {
  dd_selected_stocks,
  dd_registrations,
} = require("../util/associations");
const querystring = require("querystring");
const Joi = require("joi");
const validateCreateLadderdata = (req, res, next) => {
  try {
    if (!req.body.lad_cash_assigned) {
      lad_cash_allocated = parseFloat(req.body.lad_cash_allocated);

      if (isNaN(lad_cash_allocated) || lad_cash_allocated <= 0) {
        return errorResponse(
          res,
          new InternalServerError(
            "Invalid Input",
            400,
            "lad_cash_allocated must be a valid positive number."
          ),
          req.url
        );
      }

      let divisor = Math.pow(10, Math.floor(Math.log10(lad_cash_allocated)));
      console.log(divisor);
      let lad_cash_assigned = Math.ceil(lad_cash_allocated / divisor) * divisor;
      req.body.lad_cash_assigned = lad_cash_assigned;
    }
    const { error: bodyError } = ladderSchema.validate(req.body);
    console.log("bodyError", bodyError);
    if (bodyError) {
      return errorResponse(
        res,
        new BadRequestError(
          "Validation Error",
          400,
          bodyError.details[0].message
        ),
        req.url
      );
    }
    next();
  } catch (error) {
    return errorResponse(
      res,
      new InternalServerError(
        "Internal Server Error",
        500,
        "An unexpected error occurred on the server."
      ),
      req.url
    );
  }
};
const isUserStockInSelectedStockList = async (req, res, next) => {
  try {
    const userId = convertToUnits(req.userId);
    const isOneclick = req.query.is_oneclick === 'true'
    const ladtickerId = req.body.lad_ticker_id;

    req.isOneClickLadder = isOneclick ? 1 : 0
    console.log("isOneclick", isOneclick);

    if(isOneclick){
      return next()
    }

    const result = await dd_selected_stocks.findOne({
      where: {
        ss_ticker_id: ladtickerId,
        ss_reg_id: userId,
        ss_removed: 0,
        isDeletedSelectedStocks: false,
      },
      raw: true,
    });
    console.log("dd_selected_stocks ..result", result);

    if (!result) {
      return errorResponse(
        res,
        new BadRequestError(
          "Ladder creation failed",
          400,
          "Please select this stock in your stock list first. Ensure all stock values are accurate before proceeding."
        ),
        req.url
      );
    }
    next();
  } catch (error) {
    return errorResponse(
      res,
      new InternalServerError(
        error.message,
        500,
        "An unexpected error occurred while verifying stock selection."
      ),
      req.url
    );
  }
};
const isDuplicateLadder = async (req, res, next) => {
  try {
    const userId = convertToUnits(req.userId);
    let requestedData = req.body;
    requestedData.lad_user_id = userId;
    requestedData.isDeleteLadImp = false;
    const isDuplicate = await dd_ladders_implementation.findOne({
      where: requestedData,
      raw: true,
    });
    if (isDuplicate) {
      return errorResponse(
        res,
        new BadRequestError("Ladder creation failed", 400, "Duplicate ladder."),
        req.url
      );
    }
    next();
  } catch (error) {
    return errorResponse(
      res,
      new InternalServerError(
        error.message,
        500,
        "An unexpected error occurred while verifying stock selection."
      ),
      req.url
    );
  }
};

const { Op } = require("sequelize");
const { dd_ticker_list } = require("../models/symbolModels/symbolModel");
const { addFundsSchema } = require("../schemas/accountSchema");
const { dd_user_stock } = require("../models/stock/userStocksModel");

const validateUpdateLadStatus = (req, res, next) => {
  const { error } = updateLadderStatusSchema.validate({
    lad_user_id: req.userId,
    lad_id: req.body.lad_id,
    lad_status: req.body.lad_status,
  });
  console.log(error);
  if (error) {
    return errorResponse(
      res,
      new BadRequestError(
        "Validation while updating All ladder Status Error",
        400,
        error.details[0].message
      ),
      req.url
    );
  }
  next();
};
const validateUpdateAllLadderStatus = (req, res, next) => {
  const { error } = updateAllLadderStatusSchema.validate({
    lad_user_id: req.userId,
    lad_status: req.body.lad_status,
  });
  if (error) {
    return errorResponse(
      res,
      new BadRequestError(
        "Validation while updating All ladder Status Error",
        400,
        error.details[0].message
      ),
      req.url
    );
  }
  next();
};
const validateUpdateLadder = async (req, res, next) => {
  try {
    const { error } = ladderUpdateSchema.validate(req.body);
    if (error) {
      return errorResponse(
        res,
        new BadRequestError(
          "Validation while updating ladder Error",
          400,
          error.details[0].message
        ),
        req.url
      );
    }
    next();
  } catch (error) {
    return errorResponse(
      res,
      new InternalServerError(
        "Internal Server Error",
        500,
        "An unexpected error occurred on the server."
      ),
      req.url
    );
  }
};
const validateWithdrawCashToLadder = async (req, res, next) => {
  try {
    const { error } = withdrawCashToLadderSchema.validate(req.body);
    console.log(error, "error");
    if (error) {
      return errorResponse(res, 400, error.details[0].message);
    }
    next();
  } catch {
    errorResponse(res, 500);
  }
};
const validateAddCashToLadder = async (req, res, next) => {
  try {
    const { error } = addCashToLadderSchema.validate(req.body);
    console.log(error, "error");
    if (error) {
      return errorResponse(res, 400, error.details[0].message);
    }
    next();
  } catch {
    errorResponse(res, 500);
  }
};

const validateAddFunds = async (req, res, next) => {
  try {
    const { error } = addFundsSchema.validate(req.body);
    console.log(error, "error");
    if (error) {
      return errorResponse(res, 400, error.details[0].message);
    }
    next();
  } catch (error) {
    errorResponse(res, 500);
  }
};
const validateAndSearchticker = async (req, res, next) => {
  try {
    console.log("inside ValidateSt");
    let input = querystring.unescape(req.query.ticker);
    let pageNumber = req.query.pageNumber;
    let sector = req.query.sector;
    let country = req.query.country;
    let pageLimit = 50;

    let whereConditions = {
      ticker_issuer_name: {
        [Op.notIn]: [
          "Nippon India Mutual Fund",
          "First Custodian Fund (India) Ltd.,",
        ],
      },
    };

    if (sector) {
      whereConditions.ticker_sector_name = sector;
    }
    if (country) {
      whereConditions.ticker_country = country;
    }

    let mySqlquery = {
      attributes: {
        exclude: [
          "ticker_security_name",
          "ticker_isin_no",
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
          "ticker_isubgroup_name",
        ],
      },
      limit: pageLimit,
      offset: pageNumber * pageLimit,
      where: whereConditions,
    };

    let result = await dd_ticker_list.findAll(mySqlquery);
    if (input.trim().length == " ") {
      return successResponse(res, 200, "Success", result);
    }
    if (input.trim().length == 0) {
      return successResponse(res, 200, "Success", []);
    }
    if (input.length >= 51) {
      return successResponse(res, 200, "Success", []);
    }
    if (/\*/.test(req.query.ticker)) {
      let afterRmvDot = req.query.ticker.replace(/\*[^*]*$/, "");
      let beforeRmvDot = req.query.ticker.replace(/.*\*/, "");
      let strendWith = afterRmvDot + "%" + beforeRmvDot + "%" + beforeRmvDot;
      let strtmidlWith = afterRmvDot + "%" + beforeRmvDot + "%";
      let pageNumber = req.query.pageNumber;
      let pageLimit = 10;
      let result = await dd_ticker_list.findAll({
        limit: pageLimit,
        offset: pageNumber * pageLimit,
        where: {
          ...whereConditions,
          [Op.or]: [
            { ticker_issuer_name: { [Op.like]: `${strendWith}` } },
            { ticker: { [Op.like]: `${strendWith}` } },
            { ticker_issuer_name: { [Op.like]: `${strtmidlWith}` } },
            { ticker: { [Op.like]: `${strtmidlWith}` } },
          ],
        },
      });
      return successResponse(res, 200, "Success", result);
    }
    if (/\./.test(req.query.ticker)) {
      let afterRmvDot = req.query.ticker.replace(/\.[^.]*$/, "");
      let beforeRmvDot = req.query.ticker.replace(/.*\./, "");
      let pageNumber = req.query.pageNumber;
      let pageLimit = 10;
      let result = await dd_ticker_list.findAll({
        limit: pageLimit,
        offset: pageNumber * pageLimit,
        where: {
          ...whereConditions,
          [Op.or]: [
            { ticker: { [Op.like]: `${afterRmvDot + "_" + beforeRmvDot}%` } },
            {
              ticker_issuer_name: {
                [Op.like]: `${afterRmvDot + "_" + beforeRmvDot}%`,
              },
            },
          ],
          order: [],
        },
      });
      return successResponse(res, 200, "Success", result);
    }
    if (/^[^A-Za-z0-9]*$/.test(input)) {
      return successResponse(res, 200, "Success", result);
    }
    if (!req.query.pageNumber) {
      return errorResponse(
        res,
        new BadRequestError("", 400, "pageNumber is required in query params"),
        req.url
      );
    }
    next();
  } catch (error) {
    console.log(error);
    return errorResponse(
      res,
      new InternalServerError(
        error.message,
        500,
        "An unexpected error occurred on the server."
      ),
      req.url
    );
  }
};
const validateCountry = (req, res, next) => {
  const schema = Joi.object({
    country: Joi.string().valid("INDIA", "USA").required(),
  });

  const { error } = schema.validate(req.body);

  if (error) {
    // return res.status(400).json({ message: error.details[0].message });
    return errorResponse(res, 400, error.details[0].message);
  }

  next(); // Proceed to the next middleware or route handler if validation is successful
};
const validateAddStockInSstbl = (req, res, next) => {
  const schema = Joi.object({
    userId: Joi.required(),
    tickerId: Joi.number().integer().required(),
  });

  const { error } = schema.validate({
    userId: Number(req.params.id),
    tickerId: req.body.tickerId,
  });

  if (error) {
    return errorResponse(
      res,
      new BadRequestError("Validation Error", 400, error.details[0].message),
      req.url
    );
  }

  next();
};
const validateMaxStockLimit = async (req, res, next) => {
  try {
    const userId = convertToUnits(req.userId);
    const stockInUsedCount = await dd_selected_stocks.count({
      where: {
        ss_reg_id: userId,
        ss_removed: 0,
        isDeletedSelectedStocks: false,
      },
    });
    console.log("stockInUsedCount", stockInUsedCount);
    if (stockInUsedCount >= 12) {
      return errorResponse(
        res,
        new BadRequestError(
          "Limit Exceeded",
          400,
          "User cannot add more than the allowed limit (12)."
        ),
        req.url
      );
    } else {
      next();
    }
  } catch (error) {
    console.error("Error in validateMaxStockLimit:", error);
    return errorResponse(
      res,
      new InternalServerError("Server Error", 500, error.message),
      req.url
    );
  }
};

const validateTradingIsEnable = async (req, res, next) => {
  try {
    const userId = convertToUnits(req.userId);
    const userDetails = await dd_registrations.findByPk(userId, { raw: true });

    if (!userDetails) {
      return errorResponse(
        res,
        new NotFoundError(
          "User not found",
          404,
          "No user found with the given ID."
        ),
        req.url
      );
    }

    if (userDetails.reg_enable_trading === 0) {
      return errorResponse(
        res,
        new InternalServerError(
          "Trading Disabled",
          403,
          "Your trading account has been blocked by the admin. Please contact support for further assistance."
        ),
        req.url
      );
    }

    next();
  } catch (error) {
    console.log("error", error);
    return errorResponse(
      res,
      new InternalServerError("Server Error", 500, error.message),
      req.url
    );
  }
};

module.exports = {
  validateCountry,
  validateAddCashToLadder,
  validateWithdrawCashToLadder,
  validateCreateLadderdata,
  validateMaxStockLimit,
  isUserStockInSelectedStockList,
  validateAddFunds,
  isDuplicateLadder,
  validateAndSearchticker,
  validateUpdateLadStatus,
  validateUpdateLadder,
  validateUpdateAllLadderStatus,
  validateAddStockInSstbl,
  validateTradingIsEnable,
};
