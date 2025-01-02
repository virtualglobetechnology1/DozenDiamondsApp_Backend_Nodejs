const { WebSocket } = require("ws");
const { ddStockWebSocket } = require("./internalWebSocketController");

const userActivityWs = new WebSocket.Server({ noServer: true });
// Initialize the WebSocket server
const genericWs = new WebSocket.Server({ noServer: true });

const ddStockTableWs = new WebSocket.Server({ noServer: true });
const userddstocks = new Map(); 
ddStockTableWs.on("connection", async (socket, req) => {
  const params = new URLSearchParams(req.url.split("?")[1]);
  const userId = params.get("userId");
  // socket.userId = userId;
  // console.log(`Client with userId ${userId} connected.`);
  socket.userId = userId;
  userSockets.set(userId, socket);
  console.log(`Client with userId ${userId} connected.`);
  await ddStockWebSocket(ddStockTableWs);

  // Handle messages received from the client
  socket.on("message", (message, isBinary) => {
    ddStockTableWs.clients.forEach((client) => {
      if (client.readyState === WebSocket.OPEN) {
        client.send(message, { binary: isBinary });
      }
    });
    console.log(`Received message from userId ${userId}: ${message}`);
    socket.send(`Echo from server: ${message}`);
  });

  // Handle socket disconnection
  socket.on("close", () => {
    console.log(`Client with userId ${userId} disconnected.`);
  });

  // Handle socket errors
  socket.on("error", (error) => {
    console.error(`WebSocket error for userId ${userId}: ${error}`);
  });
});

// Attach event listeners for the generic WebSocket server
userActivityWs.on("connection", (socket, req) => {
  socket.on("message", (message) => {
    console.log(`Received: ${message}`);
  });
  socket.on("close", () => {
    console.log("Client disconnected from /generic WebSocket.");
  });
});
genericWs.on("connection", (socket, req) => {
  const params = new URLSearchParams(req.url.split("?")[1]);
  const userId = params.get("userId");
  socket.userId = userId;

  console.log("New client connected to /generic WebSocket.");
  socket.on("message", (message) => {
    console.log(`Received: ${message}`);
  });
  socket.on("close", () => {
    console.log("Client disconnected from /generic WebSocket.");
  });
});

module.exports = { genericWs, userActivityWs, ddStockTableWs }; // Export the instance directly
