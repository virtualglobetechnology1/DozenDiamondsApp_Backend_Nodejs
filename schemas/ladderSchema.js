const Joi = require("joi");

const ladderSchema = Joi.object({
  lad_ticker_id: Joi.number().integer().required(),
  lad_cash_allocated: Joi.number().precision(2).positive().required(),
  lad_minimum_price: Joi.number().precision(2).min(0).required(),
  lad_initial_buy_quantity: Joi.number().integer().positive().required(),
  lad_default_buy_sell_quantity: Joi.number().integer().positive().required(),
  lad_target_price: Joi.number().precision(2).positive().required(),
  lad_num_of_steps_above: Joi.number().precision(2).positive().required(),
  lad_num_of_steps_below: Joi.number().integer().positive().required(),
  lad_cash_needed: Joi.number().precision(2).positive().required(),
  lad_initial_buy_price: Joi.number().precision(2).positive().required(),
  lad_step_size: Joi.number().precision(2).positive().required(),
  // lad_cash_assigned: Joi.number().precision(2).positive().required(),
  target_price_multiplier: Joi.number().precision(2).positive().required(),
  continue_trading_after_hitting_target_price: Joi.boolean().required(),
  lad_cash_assigned: Joi.number().precision(2).positive().required(),

  // 💡 Accept null or positive number
  // estimated_extra_cash_per_month: Joi.number()
  //   .precision(2)
  //   .min(0) // Allows zero and positive numbers
  //   .allow(null)
  //   .required(),
});

const addCashToLadderSchema = Joi.object({
  new_cash_needed: Joi.number().precision(2).positive().required(),
  new_order_size: Joi.number().integer().positive().required(),
  new_step_size: Joi.number().precision(2).positive().required(),
  new_initial_buy_quantity: Joi.number().integer().required(),
  new_cash_added: Joi.number().required(),
  stocks_to_be_bought: Joi.number().integer().required(),
  lad_id: Joi.number().integer().required(),
  time: Joi.number().integer().required(),
});

const withdrawCashToLadderSchema = Joi.object({
  new_cash_needed: Joi.number().precision(2).positive().required(),
  new_order_size: Joi.number().integer().positive().required(),
  new_step_size: Joi.number().precision(2).positive().required(),
  new_initial_buy_quantity: Joi.number().integer().required(),
  new_cash_withdraw: Joi.number().precision(2).required(),
  stocks_to_be_sold: Joi.number().integer().required(),
  lad_id: Joi.number().integer().required(),
  time: Joi.number().integer().required(),
});
// const userIdSchema = Joi.object({ lad_user_id: Joi.number().integer().positive().required() })

const updateLadderStatusSchema = Joi.object({
  lad_user_id: Joi.number().integer().positive().required().messages({
    "number.base": "userId must be a number",
    "number.integer": "userId must be an integer",
    "number.positive": "userId must be a positive number",
    "any.required": "userId is required",
  }),

  lad_id: Joi.number().integer().positive().required().messages({
    "number.base": "ladderId must be a number",
    "number.integer": "ladderId must be an integer",
    "number.positive": "ladderId must be a positive number",
    "any.required": "ladderId is required",
  }),

  lad_status: Joi.string().valid("ACTIVE", "INACTIVE").required().messages({
    "string.base": "lad_status must be a string",
    "any.only": "lad_status must be one of [ACTIVE, INACTIVE]",
    "any.required": "lad_status is required",
  }),
});
const updateAllLadderStatusSchema = Joi.object({
  lad_user_id: Joi.number().integer().positive().required().messages({
    "number.base": "userId must be a number",
    "number.integer": "userId must be an integer",
    "number.positive": "userId must be a positive number",
    "any.required": "userId is required",
  }),
  lad_status: Joi.string().valid("ACTIVE", "INACTIVE").required().messages({
    "string.base": "lad_status must be a string",
    "any.only": "lad_status must be one of [ACTIVE, INACTIVE]",
    "any.required": "lad_status is required",
  }),
});

const ladderUpdateSchema = Joi.object({
  lad_id: Joi.number().min(1).required().messages({
    "number.base": "lad_id must be a number",
  }),
  // lad_total_units: Joi.number().min(0).optional()
  //     .messages({
  //         'number.base': 'lad_total_units must be a number',
  //         'number.min': 'lad_total_units must be at least 0'
  //     }),

  lad_cash_allocated: Joi.number().min(0).optional().messages({
    "number.base": "lad_cash_allocated must be a number",
    "number.min": "lad_cash_allocated must be at least 0",
  }),

  // lad_cash_gain: Joi.number().optional()
  //     .messages({
  //         'number.base': 'lad_cash_gain must be a number'
  //     }),

  // lad_cash_left: Joi.number().min(0).optional()
  //     .messages({
  //         'number.base': 'lad_cash_left must be a number',
  //         'number.min': 'lad_cash_left must be at least 0'
  //     }),

  lad_minimum_price: Joi.number().min(0).optional().messages({
    "number.base": "lad_minimum_price must be a number",
    "number.min": "lad_minimum_price must be at least 0",
  }),

  // lad_extra_cash_generated: Joi.number().min(0).optional()
  //     .messages({
  //         'number.base': 'lad_extra_cash_generated must be a number',
  //         'number.min': 'lad_extra_cash_generated must be at least 0'
  //     }),
});

module.exports = {
  withdrawCashToLadderSchema,
  addCashToLadderSchema,
  ladderSchema,
  updateLadderStatusSchema,
  updateAllLadderStatusSchema,
  ladderUpdateSchema,
};
