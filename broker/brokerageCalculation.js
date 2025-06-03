const charges = require("./brokerTax.json");

class BrokerageCalculator {
  twoDecimal(value) {
    return Number(value.toFixed(2));
  }

  calculationBrokerage(units, price) {
    const orderExecutionCost = units * price;
    let brokerage = (orderExecutionCost * 0.1) / 100;
    brokerage = Math.max(2, Math.min(20, brokerage));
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

// const calculator = new BrokerageCalculator();

// const units = 100;
// const price = 150;
// const isBuy = true;

// const brokerage = calculator.calculationBrokerage(units, price);
// const taxes = calculator.taxCalculation(units, price, brokerage, isBuy);

// console.log(`Brokerage: ₹${brokerage}`);
// console.log("Tax Breakdown:", taxes, "on a purchase of", units * price);

// const units1 = 100;
// const price1 = 150;
// const brokerage1 = calculator.calculationBrokerage(units1, price1);
// const taxes1 = calculator.taxCalculation(units1, price1, brokerage1, false);

// console.log(`Brokerage: ₹${brokerage1}`);
// console.log("Tax Breakdown:", taxes1, "on a sale of", units1 * price1);

module.exports = BrokerageCalculator;
