module.exports = {
  manualBuyOrdderValidations: (req, res, next) => {
    try {
      let data = req.body;
      console.log(req.body);
      let missingFields = [];
      const requiredFieldList = [
        "m_opo_buy_unit",
        "m_opo_buy_stock_name",
        "m_opo_buy_ladder_name",
        "m_opo_buy_entry",
        "m_opo_buy_order_cost",
        "m_opo_buy_remaining_cash",
        "m_opo_buy_step_size",
        "m_opo_def_buy_qty",
        "lad_id",
      ];

      for (let i = 0; i < requiredFieldList.length; i++) {
        const hasField = data.hasOwnProperty(requiredFieldList[i]);
        if (!hasField) {
          missingFields.push(requiredFieldList[i]);
        }
      }

      if (missingFields.length > 0) {
        return res.status(400).send({
          //   status: false,
          //   error: "Validation error",
          //   message: `Missing required fields:${missingFields}`,
          // });
          status: false,
          message: "Validation error",
          error: {
            description: `Missing required fields: ${missingFields}`,
            suggestion: `Ensure that the request body includes ${missingFields} fields or contact support for assistance.`,
            // name: "Validation error",
          },
        });
      }
      next();
    } catch (err) {
      console.log(err);
      return res.status(500).send({
        status: false,
        message: "Internal Server Error",
        error: {
          code: "SERVER_ERROR",
          description: "An unexpected error occurred on the server.",
          suggestion:
            "Please try again later or contact support if the issue persists.",
        },
        err: err.message,
      });
    }
  },
  manualSellOrdderValidations: (req, res, next) => {
    try {
      let data = req.body;
      console.log(req.body);
      let missingFields = [];
      const requiredFieldList = [
        "m_opo_sell_unit",
        "m_opo_sell_stock_name",
        "m_opo_sell_ladder_name",
        "m_opo_sell_entry",
        "m_opo_sell_order_return",
        "m_opo_sell_remaining_cash",
        "m_opo_sell_step_size",
        "m_opo_def_sell_qty",
        "lad_id",
      ];

      for (let i = 0; i < requiredFieldList.length; i++) {
        const hasField = data.hasOwnProperty(requiredFieldList[i]);
        if (!hasField) {
          missingFields.push(requiredFieldList[i]);
        }
      }

      if (missingFields.length > 0) {
        return res.status(400).send({
          //   status: false,
          //   error: "Validation error",
          //   message: `Missing required fields:${missingFields}`,
          // });
          status: false,
          message: "Validation error",
          error: {
            description: `Missing required fields: ${missingFields}`,
            suggestion: `Ensure that the request body includes ${missingFields} fields or contact support for assistance.`,
            // name: "Validation error",
          },
        });
      }
      next();
    } catch (err) {
      console.log(err);
      return res.status(500).send({
        status: false,
        message: "Internal Server Error",
        error: {
          code: "SERVER_ERROR",
          description: "An unexpected error occurred on the server.",
          suggestion:
            "Please try again later or contact support if the issue persists.",
        },
        err: err.message,
      });
    }
  },
};
