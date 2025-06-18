const { BrokerList } = require("../models/broker/brokerModel");
const charges = require("./brokerTax.json");

class BrokerageCalculator {
  constructor(brokerName) {
    this.brokerName = brokerName || "Angel One";
    this.brokerDetails = null;
  }

  // Helper to round to 2 decimals
  twoDecimal(value) {
    return Number(value.toFixed(2));
  }

  // Load broker details (async, call this before calculation)
  async loadBrokerDetails() {
    console.log("here is the brokerDetails");
    this.brokerDetails = await BrokerList.findOne({
      where: { broker_name: this.brokerName },
    });
    console.log(
      "here is the data from the brokerDetails: ",
      this.brokerDetails
    );
    if (!this.brokerDetails) {
      throw new Error(`Broker "${this.brokerName}" not found`);
    }
  }

  // Calculate brokerage cost
  calculationBrokerage(units, price) {
    if (!this.brokerDetails) {
      throw new Error(
        "Broker details not loaded. Call loadBrokerDetails() first."
      );
    }

    const minBrokerage = this.brokerDetails.minimum_brokerage_cost_per_order;
    const maxBrokerage = this.brokerDetails.maximum_brokerage_cost_per_order;

    const orderExecutionCost = units * price;
    let brokerage = (orderExecutionCost * 0.1) / 100;
    brokerage = Math.max(minBrokerage, Math.min(maxBrokerage, brokerage));
    return this.twoDecimal(brokerage);
  }

  taxCalculation(units, price, brokerage, isBuy) {
    const cost = units * price;

    const stt = this.twoDecimal((cost * charges.ST) / 100);
    const transactionCharges = this.twoDecimal(
      (cost * charges.Transaction_Charges.NSE) / 100
    );
    const sebiCharges = this.twoDecimal((cost * charges.SEBI_Chargers) / 100);
    let gstBase =
      ((brokerage + transactionCharges + sebiCharges) * charges.GST) / 100;
    let extraGst = isBuy ? 0 : (20 * 18) / 100; // GST on DP Charges for sell side
    const gst = this.twoDecimal(gstBase + extraGst);
    const ipft = this.twoDecimal((cost * charges.IPFT) / 100);
    const stampOrDpCharges = this.twoDecimal(
      isBuy ? (cost * charges.Stamp_Duty) / 100 : 20
    );

    const total = this.twoDecimal(
      stt + transactionCharges + sebiCharges + gst + ipft + stampOrDpCharges
    );

    return {
      stt,
      transactionCharges,
      sebiCharges,
      gst,
      ipft,
      stampOrDpCharges,
      total,
    };
  }
}
// (async () => {
//   const calculator = new BrokerageCalculator("Angel one");
//   await calculator.loadBrokerDetails(); // Load details from DB
//   const cost = calculator.calculationBrokerage(100, 25); // Example: 100 shares @ ₹25
//   console.log("Brokerage:", cost);
// })();
// async () => {
//   const calculator = new BrokerageCalculator("Angel One");
//   await calculator.loadBrokerDetails();

//   const units = 100;
//   const price = 150;
//   const isBuy = true;

//   const brokerage = calculator.calculationBrokerage(units, price);
//   const taxes = calculator.taxCalculation(units, price, brokerage, isBuy);

//   console.log(`Brokerage: ₹${brokerage}`);
//   console.log("Tax Breakdown:", taxes, "on a purchase of", units * price);

//   const units1 = 100;
//   const price1 = 150;
//   const brokerage1 = calculator.calculationBrokerage(units1, price1);
//   const taxes1 = calculator.taxCalculation(units1, price1, brokerage1, false);

//   console.log(`Brokerage: ₹${brokerage1}`);
//   console.log("Tax Breakdown:", taxes1, "on a sale of", units1 * price1);
// };

module.exports = BrokerageCalculator;
