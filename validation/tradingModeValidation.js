const Joi = require("joi");

const validateToggleTradingMode = (req, res, next) => {
  const bodySchema = Joi.object({
    trading_mode: Joi.string()
      .valid("REAL", "SIMULATION-PAPER", "REALTIME-PAPER")
      .required(),
  });

  const bodyValidation = bodySchema.validate(req.body);

  if (bodyValidation.error) {
    return res.status(400).json({
      success: false,
      message: "Validation Error",
      error: bodyValidation.error?.details[0]?.message,
    });
  }

  next();
};

module.exports = { validateToggleTradingMode };
