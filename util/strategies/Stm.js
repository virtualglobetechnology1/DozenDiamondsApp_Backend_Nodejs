const BrokerageCalculator = require("../../broker/brokerageCalculation");
const { convertToCurrency, convertToUnits } = require("../../controllers/reuse/conversion");

class Stm {
    // total 14 functions
    constructor(broker) {
    }

    calculateFutureStockToBuy(
        openOrderPrice,
        orderSize,
        stepSize,
        orderUnits,
        previousFutureStockToBuy,
        isInitialBuy = false
    ) {
        if (isInitialBuy == false) {
            const currentFutureStockToBuy = convertToCurrency((convertToCurrency(previousFutureStockToBuy) - convertToCurrency(orderUnits)).toFixed(6));
            return currentFutureStockToBuy;
        } else {
            const nb = convertToCurrency(openOrderPrice) / convertToCurrency(stepSize)
            const currentFutureStockToBuy = convertToCurrency((nb * convertToUnits(orderSize)).toFixed(6));
            return currentFutureStockToBuy;
        }
    };

    calculateCashNeededForCurrentOrder(
        ladder,
        executedUnits,
        currentFutureStockToBuy
    ) {
        const fstb = convertToCurrency(currentFutureStockToBuy);
        const s = convertToCurrency(ladder.lad_step_size);
        const d = convertToUnits(ladder.lad_default_buy_sell_quantity);
        const p01 = convertToCurrency(ladder.lad_initial_buy_price);
        const i = convertToCurrency(ladder.lad_initial_buy_quantity);
        const stockOwn = convertToUnits(executedUnits) + convertToUnits(ladder.lad_current_quantity);

        const app = convertToCurrency(((p01 - (stockOwn - i) * s / d) / 2).toFixed(6));
        const cashNeededForCurrentOrder = convertToCurrency((app * fstb).toFixed(4));
        return cashNeededForCurrentOrder;
    }

    calculateExtraCashGenerated(
        previousCashNeeded,
        cashGainForCurrentOrder,
        cashNeededForCurrentOrder
    ) {
        const extraCashGeneratedForCurrentOrder =
            convertToCurrency(previousCashNeeded) -
            convertToCurrency(cashNeededForCurrentOrder) +
            convertToCurrency(cashGainForCurrentOrder);

        return extraCashGeneratedForCurrentOrder;
    };

    async calculateExtraCashAfterBrokerageAndOtherTaxApplied(brokerName, orderDetails, extraCash) {
        const calculator = new BrokerageCalculator(brokerName);
        await calculator.loadBrokerDetails();

        const isBuy = orderDetails.order_type == "BUY" ? true : false;
        const units = orderDetails.order_units;
        const price = orderDetails.order_open_price;
        const brokerage = calculator.calculationBrokerage(units, price);
        const taxes = calculator.taxCalculation(units, price, brokerage, isBuy);

        const updatedExtraCash = convertToCurrency(extraCash) - (brokerage + taxes);
        return updatedExtraCash;
    }

    checkWithPrice(
        lctActualPrice,
        lctActualQuantity,
        lctSellPrice,
        lctBuyPrice,
        lctSellQuantity,
        lctBuyQuantity,
        ladderStepSize,
        ladderQuantity
    ) {
        try {
            if (lctSellPrice == null) {
                const gap = lctBuyPrice - lctActualPrice;
                const numSteps = Math.floor(gap / ladderStepSize);
                if (numSteps >= 1) {
                    lctSellPrice = lctBuyPrice + ladderStepSize;
                    lctSellQuantity = ladderQuantity;
                    lctBuyPrice = lctBuyPrice - numSteps * ladderStepSize;
                    lctBuyQuantity = numSteps * ladderQuantity;
                } else {
                    lctSellPrice = lctBuyPrice + ladderStepSize;
                    lctSellQuantity = ladderQuantity;
                    lctBuyPrice = lctBuyPrice - (numSteps + 1) * ladderStepSize;
                    lctBuyQuantity = (numSteps + 1) * ladderQuantity;
                }
                const valuesChanged = true;
                return [
                    lctSellPrice,
                    lctSellQuantity,
                    lctBuyPrice,
                    lctBuyQuantity,
                    valuesChanged,
                ];
            }
            let valuesChanged = false;
            const gap = lctSellPrice - lctBuyPrice;
            const numsteps = Math.round(gap / ladderStepSize);
            const buygap = lctActualPrice - lctBuyPrice;
            const sellgap = lctSellPrice - lctActualPrice;
            const bnsteps = Math.floor(buygap / ladderStepSize);
            const snsteps = Math.floor(sellgap / ladderStepSize);

            if (lctSellPrice <= lctActualPrice || lctActualPrice <= lctBuyPrice) {
                const lctBuyOrSell = lctSellPrice <= lctActualPrice ? "Sell" : "Buy";
                [lctSellPrice, lctSellQuantity, lctBuyPrice, lctBuyQuantity] =
                    this.checkWithExecutedOrder(
                        lctBuyOrSell,
                        lctActualPrice,
                        lctActualQuantity,
                        lctSellPrice,
                        lctBuyPrice,
                        lctSellQuantity,
                        lctBuyQuantity,
                        ladderStepSize,
                        ladderQuantity
                    );
                valuesChanged = true;
                return [
                    lctSellPrice,
                    lctSellQuantity,
                    lctBuyPrice,
                    lctBuyQuantity,
                    valuesChanged,
                ];
            }

            if (numsteps > 2) {
                if (bnsteps > 0 && lctBuyQuantity > ladderQuantity) {
                    const bctsteps = Math.ceil(lctBuyQuantity / ladderQuantity);
                    const finbsteps = Math.min(bnsteps, bctsteps - 1);
                    lctBuyPrice += finbsteps * ladderStepSize;
                    lctBuyQuantity -= ladderQuantity * finbsteps;
                    if (finbsteps > 0) valuesChanged = true;
                }

                if (snsteps > 0 && lctSellQuantity > ladderQuantity) {
                    const sctsteps = Math.ceil(lctSellQuantity / ladderQuantity);
                    const finssteps = Math.min(snsteps, sctsteps - 1);
                    lctSellPrice -= finssteps * ladderStepSize;
                    lctSellQuantity -= ladderQuantity * finssteps;
                    if (finssteps > 0) valuesChanged = true;
                }
            }

            return [
                lctSellPrice,
                lctSellQuantity,
                lctBuyPrice,
                lctBuyQuantity,
                valuesChanged,
            ];
        } catch (error) {
            throw error;
        }

    }

    checkWithExecutedOrder(
        lctBuyOrSell,
        lctActualPrice,
        lctActualQuantity,
        lctSellPrice,
        lctBuyPrice,
        lctSellQuantity,
        lctBuyQuantity,
        ladderStepSize,
        ladderQuantity
    ) {
        let newSellPrice, newSellQuantity, newBuyPrice, newBuyQuantity;

        if (
            (lctBuyOrSell === "Sell" && lctActualQuantity >= lctSellQuantity) ||
            (lctBuyOrSell === "Buy" && lctActualQuantity >= lctBuyQuantity)
        ) {
            const numSteps =
                lctBuyOrSell === "Sell"
                    ? Math.floor(
                        (lctActualPrice - lctSellPrice).toFixed(2) / ladderStepSize
                    )
                    : Math.floor(
                        (lctBuyPrice - lctActualPrice).toFixed(2) / ladderStepSize
                    );
            if (numSteps > 0) {
                if (lctBuyOrSell === "Sell") {
                    newSellPrice = lctSellPrice + numSteps * ladderStepSize;
                    newBuyPrice = lctSellPrice - ladderStepSize;
                    newSellQuantity = numSteps * ladderQuantity;
                    newBuyQuantity = ladderQuantity;
                } else {
                    newBuyPrice = lctBuyPrice - numSteps * ladderStepSize;
                    newSellPrice = lctBuyPrice + ladderStepSize;
                    newBuyQuantity = numSteps * ladderQuantity;
                    newSellQuantity = ladderQuantity;
                }
            } else {
                newSellQuantity = ladderQuantity;
                newBuyQuantity = ladderQuantity;
                if (lctBuyOrSell === "Sell") {
                    newSellPrice = lctSellPrice + ladderStepSize;
                    newBuyPrice = newSellPrice - 2 * ladderStepSize;
                } else {
                    newBuyPrice = lctBuyPrice - ladderStepSize;
                    newSellPrice = newBuyPrice + 2 * ladderStepSize;
                }
            }
        } else {
            if (lctBuyOrSell === "Sell") {
                newBuyPrice = lctSellPrice - ladderStepSize;
                newSellPrice = lctSellPrice;
                newSellQuantity = lctSellQuantity - lctActualQuantity;
                newBuyQuantity = lctActualQuantity % ladderQuantity;
            } else {
                newSellPrice = lctBuyPrice + ladderStepSize;
                newBuyPrice = lctBuyPrice;
                newBuyQuantity = lctBuyQuantity - lctActualQuantity;
                newSellQuantity = lctActualQuantity % ladderQuantity;
            }
        }

        return [
            newSellPrice,
            newSellQuantity,
            newBuyPrice,
            newBuyQuantity,
            lctBuyOrSell,
        ];
    }

    calculateAddCashToLadderValues(ca, p, ladder, executionPrice) {
        p = convertToCurrency(p);
        executionPrice = executionPrice ? convertToCurrency(executionPrice) : p;
        const t = convertToCurrency(ladder.lad_target_price);
        const s = convertToCurrency(ladder.lad_step_size);
        const d = convertToUnits(ladder.lad_default_buy_sell_quantity);
        const q = convertToUnits(ladder.lad_current_quantity);
        const x = (ca / p) * (2 * t - 2 * p) / (2 * t - p);
        const newX = Math.floor(x);
        const r = d / s;
        const r1 = r + newX / (t - p);
        const D = Math.floor(s * r1);
        const newR1 = D / s;
        const cashToBeReturned = ca - x * executionPrice - (p * p * (newR1 - r) / 2);
        const extraCashGeneratedPerTrade = D * s / 2;
        const i1 = q + newX;
        const Q1 = q + newX;
        const t1 = t;
        const P01 = p;
        const fstb = D * p / s;
        const cn = fstb * p / 2;
        const na = (t1 - p) / s;
        const nb = p / s;

        return {
            newX: newX,
            newOrderSize: D,
            cashToBeReturned: cashToBeReturned,
            extraCashGeneratedPerTrade: extraCashGeneratedPerTrade,
            newCashNeeded: cn,
            newInitialBuyQuantity: i1,
            newCurrentQuantity: Q1,
            newTargetPrice: t1,
            newInitialBuyPrice: P01,
            newFutureStockToBuy: fstb,
            newNumberOfStepsBelow: nb,
            newNumberOfStepsAbove: na,
        }
    }

    calculateWithdrawCashFromLadderValues(ca, p, ladder, executionPrice) {
        p = convertToCurrency(p);
        executionPrice = executionPrice ? convertToCurrency(executionPrice) : p;
        const t = convertToCurrency(ladder.lad_target_price);
        const s = convertToCurrency(ladder.lad_step_size);
        const d = convertToUnits(ladder.lad_default_buy_sell_quantity);
        const q = convertToUnits(ladder.lad_current_quantity);
        p = convertToCurrency(p);
        const x = (ca / p) * (2 * t - 2 * p) / (2 * t - p);
        const newX = Math.floor(x);
        const r = d / s;
        const r1 = r + newX / (t - p);
        const D = Math.floor(s * r1);
        const newR1 = D / s;
        const cashToBeReturned = ca - x * executionPrice - (p * p * (newR1 - r) / 2);
        const extraCashGeneratedPerTrade = D * s / 2;
        const i1 = q + newX;
        const Q1 = q + newX;
        const t1 = t;
        const P01 = p;
        const fstb = D * p / s;
        const cn = fstb * p / 2;
        const na = p / s;
        const nb = p / s;

        return {
            newX: newX,
            newOrderSize: D,
            cashToBeReturned: cashToBeReturned,
            extraCashGeneratedPerTrade: extraCashGeneratedPerTrade,
            newCashNeeded: cn,
            newInitialBuyQuantity: i1,
            newCurrentQuantity: Q1,
            newTargetPrice: t1,
            newInitialBuyPrice: P01,
            newFutureStockToBuy: fstb,
            newNumberOfStepsBelow: nb,
            newNumberOfStepsAbove: na,
        }
    }

    calculateModifyTargetLadderValues = (mt, p, ladder) => {
        mt = convertToCurrency(mt);
        p = convertToCurrency(p);
        const q = convertToUnits(ladder.lad_current_quantity);
        const t = convertToCurrency(ladder.lad_target_price);
        const s = convertToCurrency(ladder.lad_step_size);
        const d = convertToUnits(ladder.lad_default_buy_sell_quantity);
        const r1 = d / s;

        let D = 0;
        let x = 0;

        if (convertToCurrency(mt) > convertToCurrency(t)) {
            x = Math.floor(r1 * ((mt - p) * (t - p / 2) / (mt - p / 2) - (t - p)));
            D = Math.ceil((q + x) / (mt - p) * s);
        } else {
            x = Math.ceil(r1 * ((mt - p) * (t - p / 2) / (mt - p / 2) - (t - p)))
            D = Math.floor((q + x) / (mt - p) * s);
        }

        const na = (mt - p) / s;
        const newS = s;
        const newNb = p / newS;
        const qNew = q + x;
        const app = p / 2;
        const fstb = newNb * D;
        const cn = app * fstb;
        const i = q + x;
        const P01 = p;
        const k = mt / P01;

        return {
            newX: x,
            newOrderSize: D,
            newStepSize: newS,
            newCashNeeded: cn,
            newInitialBuyQuantity: i,
            newCurrentQuantity: qNew,
            newTargetPrice: mt,
            newInitialBuyPrice: P01,
            newFutureStockToBuy: fstb,
            newNumberOfStepsAbove: na,
            newNumberOfStepsBelow: newNb,
            k: k
        }
    }

    mergeTwoLadder(ladder1, ladder2) {
        const i1 = convertToUnits(ladder1.lad_initial_buy_quantity);
        const T1 = convertToCurrency(ladder1.lad_target_price);
        const P01 = convertToCurrency(ladder1.lad_initial_buy_price);
        const P1 = convertToCurrency(ladder1.lad_last_trade_order_price);
        const Q1 = convertToCurrency(ladder1.lad_current_quantity);
        const r1 = i1 / (T1 - P01);
        const Na1 = convertToUnits(ladder1.lad_num_of_steps_above);

        const i2 = convertToUnits(ladder2.lad_initial_buy_quantity);
        const T2 = convertToCurrency(ladder2.lad_target_price);
        const P02 = convertToCurrency(ladder2.lad_initial_buy_price);
        const P2 = convertToCurrency(ladder2.lad_last_trade_order_price);
        const Q2 = convertToUnits(ladder2.lad_current_quantity);
        const r2 = i2 / (T2 - P02);
        const Na2 = convertToUnits(ladder2.lad_num_of_steps_above);

        const i3 = i1 + i2;
        const r3 = r1 + r2;
        const Q3 = Q1 + Q2;
        const P3 = convertToCurrency((((P1 * r1) + (P2 * r2)) / (r1 + r2)).toFixed(2));
        const T3 = P3 + (Q3 / r3);
        const P03 = T3 - (i3 / r3);
        const Na3 = (Na1 + Na2) / 2;
        const D3 = Math.round(i3 / Na3);
        const S3 = convertToCurrency((D3 / r3).toFixed(2));
        const Nb3 = P3 / S3;
        const app = P3 / 2;
        const fstb = D3 * Nb3;
        const CN3 = app * fstb;

        return {
            newInitialBuyQuantity: i3,
            newCurrentQuantity: Q3,
            newLastTradePrice: P3,
            newTargetPrice: T3,
            newInitialBuyPrice: P03,
            newNumberOfStepsAbove: Na3,
            newOrderSize: D3,
            newStepSize: S3,
            newNumberOfStepsBelow: Nb3,
            newFutureStockToBuy: fstb,
            newCashNeeded: CN3
        }

    }

    moveFundsToLadder(fromLadder, toLadder) {
        const Q1 = convertToUnits(toLadder.lad_current_quantity);
        const s1 = convertToUnits(toLadder.lad_step_size);
        const t1 = convertToCurrency(toLadder.lad_target_price);

        const Q2 = convertToUnits(fromLadder.lad_current_quantity);

        const Q = Q1 + Q2;
        const i = Q;
        const p = toLadder?.lad_last_trade_order_price ? convertToCurrency(toLadder.lad_last_trade_order_price) : convertToCurrency(toLadder.lad_initial_buy_price);
        const d = Math.floor((Q / (t1 - p)) / s1);
        const Na = Q / d;
        const s = (t1 - p) / Na;
        const Nb = p / s;
        const fstb = Nb * d;
        const app = p / 2;
        const CN = app * fstb;


        return {
            newInitialBuyQuantity: i,
            newInitialBuyPrice: p,
            newCurrentQuantity: Q,
            newLastTradePrice: p,
            newNumberOfStepsAbove: Na,
            newOrderSize: d,
            newStepSize: s,
            newNumberOfStepsBelow: Nb,
            newFutureStockToBuy: fstb,
            newCashNeeded: CN,
        }

    }

    modifyStepSize(ladder, modifiedStepSize) {
        const ms = convertToCurrency(modifiedStepSize);
        const p = ladder.lad_initial_buy_executed ? convertToCurrency(ladder.lad_last_trade_order_price) : convertToCurrency(ladder.lad_initial_buy_price);
        const d = convertToUnits(ladder.lad_default_buy_sell_quantity);
        const s = convertToCurrency(ladder.lad_step_size);
        const q = convertToUnits(ladder.lad_current_quantity);
        const T = convertToCurrency(ladder.lad_target_price);
        const Na = q / d;

        const d1 = Math.ceil(ms * d / s)
        const na1 = Na * d / d1;
        const s1 = (T - p) / na1;
        const nb1 = p / s1;
        const app = p / 2;
        const fstb = d1 * nb1;
        const CN = app * fstb;
        const i1 = q;
        const p01 = p;

        return {
            newStepSize: s1,
            newOrderSize: d1,
            newNumberOfStepsAbove: na1,
            newNumberOfStepsBelow: nb1,
            newFutureStockToBuy: fstb,
            newCashNeeded: CN,
            newInitialBuyQuantity: i1,
            newInitialBuyPrice: p01,
        }
    }

    modifyOrderSize(ladder, modifiedOrderSize) {
        const newD = convertToUnits(modifiedOrderSize);
        const p = ladder.lad_initial_buy_executed ? convertToCurrency(ladder.lad_last_trade_order_price) : convertToCurrency(ladder.lad_initial_buy_price);
        const d = convertToUnits(ladder.lad_default_buy_sell_quantity);
        const q = convertToUnits(ladder.lad_current_quantity);
        const s = convertToCurrency(ladder.lad_step_size);
        const T = convertToCurrency(ladder.lad_target_price);
        const Na = (T - p) / s;

        const newNa = Na * d / newD;
        const newS = (T - p) / newNa;
        const newNb = p / newS;
        const app = p / 2;
        const fstb = newD * newNb;
        const CN = app * fstb;
        const i1 = q;
        const p01 = p;

        return {
            newStepSize: newS,
            newOrderSize: newD,
            newNumberOfStepsAbove: newNa,
            newNumberOfStepsBelow: newNb,
            newFutureStockToBuy: fstb,
            newCashNeeded: CN,
            newInitialBuyQuantity: i1,
            newInitialBuyPrice: p01,
        }
    }

    calculateValuesForFomoInitialBuyOrder(ladder, P2) {
        const C = convertToCurrency(ladder.lad_cash_assigned);
        P2 = convertToCurrency(P2);
        const T = convertToCurrency(ladder.lad_target_price);
        const S = convertToCurrency(ladder.lad_step_size);

        const X = Math.floor((C / P2) * ((2 * T - 2 * P2) / (2 * T - P2)));
        const R = (C / P2) * (2 / (2 * T - P2));
        const D = Math.floor(R * S);
        const i = X;
        const nb = P2 / S;
        const na = (T - P2) / S;
        const k = T / P2;

        return {
            newInitialBuyPrice: P2,
            newInitialBuyQuantity: i,
            newBuyQuantity: i,
            newOrderSize: D,
            newTargetPriceMultiplier: k,
            newNumberOfStepsAbove: na,
            newNumberOfStepsBelow: nb,
        }
    }

    calculateValuesForFomoPartialInitialBuyOrder(ladder, x1, P2) {
        const C = convertToCurrency(ladder.lad_cash_assigned);
        const P1 = convertToCurrency(ladder.lad_initial_buy_price);
        P2 = convertToCurrency(P2);
        const T = convertToCurrency(ladder.lad_target_price);
        const S = convertToCurrency(ladder.lad_step_size);

        x1 = convertToUnits(x1); // initially partial executed units
        const a = (x1 * (P1 - P2)) - (2 * C);
        const b = (x1 * (P2 - P1) * 2 * T) + (2 * C * (T + P2));
        const c = - 2 * T * C * P2;
        const b_square = b * b;
        const b_square_minus_4_ac = b_square - (4 * a * c);
        const root_of_b_square_minus_4_ac = Math.sqrt(b_square_minus_4_ac);
        const P = (-b + root_of_b_square_minus_4_ac) / (2 * a);
        const x2 = Math.floor(x1 * (P - P1) / (P2 - P));
        let R = (x1 + x2) / (T - P);
        const D = Math.floor(R * S);
        R = D / S;
        const _x2 = Math.floor(x2 - R * (P2 - P));
        const i = x1 + x2;
        const nb = P2 / S;
        const na = (T - P2) / S;
        const k = T / P;

        return {
            newInitialBuyPrice: P,
            newInitialBuyQuantity: i,
            newBuyQuantity: _x2,
            newOrderSize: D,
            newTargetPriceMultiplier: k,
            newNumberOfStepsAbove: na,
            newNumberOfStepsBelow: nb,
        }
    }

}
module.exports = { Stm };
