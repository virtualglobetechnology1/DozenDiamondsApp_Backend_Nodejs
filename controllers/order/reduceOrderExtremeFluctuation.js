async function checkWithPriceForReduceOrder(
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
      return {
        lctSellPrice,
        lctSellQuantity,
        lctBuyPrice,
        lctBuyQuantity,
        valuesChanged,
      };
    }
    let valuesChanged = false;
    const gap = lctSellPrice - lctBuyPrice;
    const numsteps = Math.round(gap / ladderStepSize);
    const buygap = lctActualPrice - lctBuyPrice;
    const sellgap = lctSellPrice - lctActualPrice;
    const bnsteps = Math.floor(buygap / ladderStepSize) + 1;
    const snsteps = Math.floor(sellgap / ladderStepSize) + 1;
    console.log("here is  te snSteps", sellgap, snsteps);
    if (lctSellPrice <= lctActualPrice || lctActualPrice <= lctBuyPrice) {
      console.log("inside checkWithPriceForReduceOrder");
      const lctBuyOrSell = lctSellPrice <= lctActualPrice ? "Sell" : "Buy";
      console.log(lctBuyOrSell);
      [lctSellPrice, lctSellQuantity, lctBuyPrice, lctBuyQuantity] =
        await checkWithExecutedOrderForReduceOrder(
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
      return {
        lctSellPrice,
        lctSellQuantity,
        lctBuyPrice,
        lctBuyQuantity,
        valuesChanged,
      };
    }

    if (numsteps > 2) {
      console.log("Numstep", numsteps);
      console.log("bnsteps", bnsteps);
      console.log("lctBuyQuantity", lctBuyQuantity);
      console.log("ladderQuantity", ladderQuantity);
      if (bnsteps > 0 && lctBuyQuantity > ladderQuantity) {
        const bctsteps = Math.ceil(lctBuyQuantity / ladderQuantity);
        console.log("here is the bctsteps: ", bctsteps);
        const finbsteps = Math.min(bnsteps, bctsteps - 1);
        console.log("finbsteps", finbsteps);
        lctBuyPrice += finbsteps * ladderStepSize;
        lctBuyQuantity -= ladderQuantity * finbsteps;
        if (finbsteps > 0) valuesChanged = true;
      }

      if (snsteps > 0 && lctSellQuantity > ladderQuantity) {
        const sctsteps = Math.ceil(lctSellQuantity / ladderQuantity);
        const finssteps = Math.min(snsteps, sctsteps - 1);
        console.log("finbsteps", finssteps);
        lctSellPrice -= finssteps * ladderStepSize;
        lctSellQuantity -= ladderQuantity * finssteps;
        if (finssteps > 0) valuesChanged = true;
      }
      console.log("here is the function");
    }

    return {
      lctSellPrice,
      lctSellQuantity,
      lctBuyPrice,
      lctBuyQuantity,
      valuesChanged,
    };
  } catch (err) {
    console.error(
      "here is the error of the checkWithPriceForReduceOrder ",
      err
    );
    throw err;
  }
}

async function checkWithExecutedOrderForReduceOrder(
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
        newBuyPrice = lctBuyPrice + ladderStepSize;
        newSellQuantity = lctSellQuantity + (numSteps - 1) * ladderQuantity;
        newBuyQuantity = lctBuyQuantity;
      } else {
        newBuyPrice = lctBuyPrice - numSteps * ladderStepSize;
        newSellPrice = lctSellPrice - ladderStepSize;
        newBuyQuantity = lctBuyQuantity + (numSteps - 1) * ladderQuantity;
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

module.exports = { checkWithPriceForReduceOrder };
