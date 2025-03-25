const {
  checkWithPrice,
} = require("./controllers/order/orderGenerationMethods");

const { multipleOfTick } = require("./controllers/order/orderMethods");

test("order price adjustment to nearest multiple of 0.05", async () => {
  const testCases = [
    { orderId: 79442, price: 245.23, action: "BUY", expected: 245.2 },
    { orderId: 79443, price: 263.02, action: "SELL", expected: 263.05 },
    { orderId: 79444, price: 251.16, action: "BUY", expected: 251.15 },
    { orderId: 79445, price: 268.95, action: "SELL", expected: 268.95 },
    { orderId: 79446, price: 257.09, action: "BUY", expected: 257.05 },
    { orderId: 79447, price: 274.88, action: "SELL", expected: 274.9 },
    { orderId: 79448, price: 263.02, action: "BUY", expected: 263.0 },
    { orderId: 79449, price: 280.81, action: "SELL", expected: 280.85 },
    { orderId: 79450, price: 268.95, action: "BUY", expected: 268.95 },

    { orderId: 79571, price: 263.93, action: "SELL", expected: 263.95 }, // Adjusted for SELL
    { orderId: 79573, price: 280.89, action: "SELL", expected: 280.9 }, // Adjusted for SELL
    { orderId: 79575, price: 297.85, action: "SELL", expected: 297.85 }, // No change for SELL
    { orderId: 79576, price: 263.93, action: "BUY", expected: 263.9 }, // Adjusted for BUY
    { orderId: 79577, price: 280.89, action: "SELL", expected: 280.9 }, // Adjusted for SELL
    { orderId: 79579, price: 263.93, action: "SELL", expected: 263.95 }, // Adjusted for SELL
    { orderId: 79581, price: 504.32, action: "SELL", expected: 504.3 }, // Adjusted for SELL
    { orderId: 79582, price: 492.2, action: "BUY", expected: 492.2 }, // No change for BUY
    { orderId: 79583, price: 606.95, action: "BUY", expected: 606.95 }, // No change for BUY
    { orderId: 79584, price: 616.5, action: "SELL", expected: 616.5 }, // No change for SELL
    { orderId: 79585, price: 587.85, action: "BUY", expected: 587.85 }, // No change for BUY
  ];

  const results = await Promise.all(
    testCases.map(({ orderId, price, action }) => multipleOfTick(orderId))
  );
  console.log(results);
  const expectedValues = testCases.map(({ expected }) => expected);
  console.log(expectedValues);
  expect(results).toEqual(expectedValues);
});
test("Initial buy", async () => {
  await expect(
    checkWithPrice(50, 1000, null, 50, null, 1000, 5, 10)
  ).resolves.toEqual([55, 10, 45, 10, true]);
});
test("Initial buy", async () => {
  await expect(
    checkWithPrice(49, 1000, null, 50, null, 1000, 5, 10)
  ).resolves.toEqual([55, 10, 45, 10, true]);
});
test("Initial buy", async () => {
  await expect(
    checkWithPrice(44, 1000, null, 50, null, 1000, 5, 10)
  ).resolves.toEqual([55, 10, 45, 10, true]);
});

test("Initial buy", async () => {
  await expect(
    checkWithPrice(42, 1000, null, 50, null, 1000, 5, 10)
  ).resolves.toEqual([55, 10, 45, 10, true]);
});
test("Initial buy", async () => {
  await expect(
    checkWithPrice(39, 1000, null, 50, null, 1000, 5, 10)
  ).resolves.toEqual([55, 10, 40, 20, true]);
});
test("Initial buy", async () => {
  await expect(
    checkWithPrice(35, 1000, null, 50, null, 1000, 5, 10)
  ).resolves.toEqual([55, 10, 35, 30, true]);
});
