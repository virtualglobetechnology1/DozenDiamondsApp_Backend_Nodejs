const path = require("path");
const swaggerJsDoc = require("swagger-jsdoc");
const swaggerUIExpress = require("swagger-ui-express");

const ddWebRoutes = path.join(__dirname, "routes", "web", "webUserRouter.js");
const ddAppUserRoutes = path.join(__dirname, "routes", "user", "userRoute.js");
// console.log(analyticsRoutes)

const swaggerOptions = {
  definition: {
    openapi: "3.0.0",
    info: {
      title: "Dozen Diamonds WEB REST APIs",
      version: "1.0.0",
      description:
        "An intuitive trading strategy that ensures an executable plan in every market condition",
    },
    components: {
      securitySchemas: {
        bearerAuth: {
          type: "http",
          scheme: "bearer",
          bearerFormate: "JWt",
        },
      },
    },
    server: [
      {
        bearerAuth: [],
        url: "http://localhost:3000",
      },
    ],
  },
  apis: [ddAppUserRoutes, ddWebRoutes],
};

const swagerSpecs = swaggerJsDoc(swaggerOptions);
module.exports = { swagerSpecs, swaggerUIExpress };
