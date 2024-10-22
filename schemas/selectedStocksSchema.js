const Joi = require('joi');
const addStockInSstblSchema = (requestData) => {
    const schema = Joi.object({
        userId: Joi.required(),
        tickerId: Joi.number().integer().required(),
    });

    return schema.validate({
        userId: Number(requestData.params.id),
        tickerId: requestData.tickerId,
    });
};


module.exports = { addStockInSstblSchema }