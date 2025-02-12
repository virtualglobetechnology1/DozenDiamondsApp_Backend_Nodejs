const fomoInitialBuyCash = async (
  newInitialBuyPrice,
  targetPrice,
  stepSize,
  cashAllocated
) => {
  let k = targetPrice / newInitialBuyPrice;
  let initialBuyCash = (cashAllocated * (2 * k - 2)) / (2 * k - 1);
  let initialBuyQuantity = Math.floor(initialBuyCash / newInitialBuyPrice);
  let actualBuyCash = initialBuyQuantity * newInitialBuyPrice;
  let orderSize = Math.floor(
    initialBuyQuantity / ((targetPrice - newInitialBuyPrice) / stepSize)
  );
  console.log(
    "here is the result ",
    k,
    initialBuyCash,
    initialBuyQuantity,
    actualBuyCash,
    orderSize
  );
};
fomoInitialBuyCash(56, 75, 1, 100000);
