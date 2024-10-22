const Joi = require('joi');

const addFundsSchema = Joi.object({
    amount: Joi.number()
        .positive()
        .required()
        .messages({
            'number.base': 'Amount must be a number.',
            'number.positive': 'Amount should not be in negative.',
            'any.required': 'Amount is a required field.',
        }),
});

module.exports = { addFundsSchema }