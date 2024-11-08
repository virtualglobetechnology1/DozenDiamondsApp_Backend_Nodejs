async function checkWithPrice(
  lctActualPrice,
  lctActualQuantity,
  lctSellPrice,
  lctBuyPrice,
  lctSellQuantity,
  lctBuyQuantity,
  ladderStepSize,
  ladderQuantity
) {
  let valuesChanged = false;
  const gap = lctSellPrice - lctBuyPrice;
  const numsteps = Math.round(gap / ladderStepSize);
  const buygap = lctActualPrice - lctBuyPrice;
  const sellgap = lctSellPrice - lctActualPrice;
  const bnsteps = Math.floor(buygap / ladderStepSize);
  const snsteps = Math.floor(sellgap / ladderStepSize);

  if (lctSellPrice <= lctActualPrice || lctActualPrice <= lctBuyPrice) {
    console.log("inside checkWithPrice");
    const lctBuyOrSell = lctSellPrice <= lctActualPrice ? "Sell" : "Buy";
    console.log(lctBuyOrSell);
    [lctSellPrice, lctSellQuantity, lctBuyPrice, lctBuyQuantity] =
      await checkWithExecutedOrder(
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
    console.log("Numstep", numsteps);
    console.log("bnsteps", bnsteps);
    console.log("lctBuyQuantity", lctBuyQuantity);
    console.log("ladderQuantity", ladderQuantity);
    if (bnsteps > 0 && lctBuyQuantity > ladderQuantity) {
      const bctsteps = Math.ceil(lctBuyQuantity / ladderQuantity);
      const finbsteps = Math.min(bnsteps, bctsteps - 1);
      console.log("finbsteps", finbsteps);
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
}

async function checkWithExecutedOrder(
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
            parseInt(lctActualPrice - lctSellPrice) / parseInt(ladderStepSize)
          )
        : Math.floor(
            parseInt(lctBuyPrice - lctActualPrice) / parseInt(ladderStepSize)
          );
    if (numSteps > 0) {
      if (lctBuyOrSell === "Sell") {
        console.log(lctSellPrice, numSteps, ladderStepSize);
        newSellPrice = lctSellPrice + (numSteps + 1) * ladderStepSize;
        newBuyPrice = lctBuyPrice + ladderStepSize;
        newSellQuantity = lctSellQuantity + numSteps * ladderQuantity;
        newBuyQuantity = lctBuyQuantity;
      } else {
        newBuyPrice = lctBuyPrice - (numSteps - 1) * ladderStepSize;
        newSellPrice = lctSellPrice - ladderStepSize;
        newBuyQuantity = lctBuyQuantity + numSteps * ladderQuantity;
        newSellQuantity = lctSellQuantity;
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

// const result = checkWithPrice(41.5, 404, 45.5, 41.5, 4, 4, 2, 4);
// console.log(result);

module.exports = { checkWithPrice };
// lctActualPrice,
//     lctActualQuantity,
//     lctSellPrice,
//     lctBuyPrice,
//     lctSellQuantity,
//     lctBuyQuantity,
//     ladderStepSize,
//     ladderQuantity
// lctBuyorSell = "Sell",
//     lctActualPrice = 49.5,
//     lctActualQuantity = 10,
//     lctSellPrice = 57,
//     lctBuyPrice = 55,
//     lctSellQuantity = 10,
//     lctBuyQuantity = 10,
//     ladderStepSize = 1,
//     ladderQuantity = 10
