const charges = require("./brokerTax.json");

class BrokerageCalculator {
  calculationBrokerage(units, price) {
    const orderExecutionCost = units * price;
    let brokerage = (orderExecutionCost * 0.1) / 100;
    return Math.max(2, Math.min(20, brokerage));
  }

  taxCalculation(units, price, brokerage, isBuy) {
    const cost = units * price;

    const stt = (cost * charges.ST) / 100;
    const transactionCharges = (cost * charges.Transaction_Charges.NSE) / 100;
    const sebiCharges = (cost * charges.SEBI_Chargers) / 100;
    const gst =
      ((brokerage + transactionCharges + sebiCharges) * charges.GST) / 100;
    const ipft = (cost * charges.IPFT) / 100;

    const stampOrDpCharges = isBuy ? (cost * charges.Stamp_Duty) / 100 : 20;

    const total =
      brokerage +
      stt +
      transactionCharges +
      sebiCharges +
      gst +
      ipft +
      stampOrDpCharges;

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

const calculator = new BrokerageCalculator();

const units = 100;
const price = 150;
const isBuy = true;

const brokerage = calculator.calculationBrokerage(units, price);
const taxes = calculator.taxCalculation(units, price, brokerage, isBuy);

console.log(`Brokerage: ₹${brokerage.toFixed(2)}`);
console.log("Tax Breakdown:", taxes, "on a purchase of", units * price);
const units1 = 100;
const price1 = 150;
const brokerage1 = calculator.calculationBrokerage(units1, price1);
const taxes1 = calculator.taxCalculation(units, price, brokerage, false);

console.log(`Brokerage: ₹${brokerage1.toFixed(2)}`);
console.log("Tax Breakdown:", taxes1, "on a purchase of", units * price);

module.exports = BrokerageCalculator;
