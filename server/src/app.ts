import compression from "compression";
import cookieParser from "cookie-parser";
import cors from "cors";
import express, { Express, Request, Response } from "express";
import helmet from "helmet";
import morgan from "morgan";
import path from "path";
import swaggerUi from "swagger-ui-express";
import { env } from "./config/env";
import { logger } from "./config/logger";
import { loadOpenApiSpec } from "./config/openapi";
import { globalErrorHandler, notFoundHandler } from "./middleware/errorHandler";
import { inputSecurityMiddleware } from "./middleware/inputSecurity";
import { apiRateLimiter } from "./middleware/rateLimiter";
import { requestIdMiddleware } from "./middleware/requestId";
import { accountingRouter } from "./modules/accounting/accounting.routes";
import { adminRouter } from "./modules/admin/admin.routes";
import { attachmentsRouter } from "./modules/attachments/attachments.routes";
import { authRouter } from "./modules/auth/auth.routes";
import { branchesRouter } from "./modules/branches/branches.routes";
import { businessesRouter } from "./modules/businesses/businesses.routes";
import { businessTypesRouter } from "./modules/businesses/businessTypes.routes";
import { customersRouter } from "./modules/customers/customers.routes";
import { employeesRouter } from "./modules/employees/employees.routes";
import { goldLoansRouter } from "./modules/goldLoans/goldLoans.routes";
import { gstRouter } from "./modules/gst/gst.routes";
import { healthRouter } from "./modules/health/health.routes";
import { categoriesRouter } from "./modules/inventory/categories.routes";
import { inventoryRouter } from "./modules/inventory/inventory.routes";
import { stockRouter } from "./modules/inventory/stock.routes";
import { jewelleryRouter } from "./modules/jewellery/jewellery.routes";
import { notificationsRouter } from "./modules/notifications/notifications.routes";
import { organizationsRouter } from "./modules/organizations/organizations.routes";
import { paymentsRouter } from "./modules/payments/payments.routes";
import { purchasesRouter } from "./modules/purchases/purchases.routes";
import { rentalRouter } from "./modules/rental/rental.routes";
import { reportsRouter } from "./modules/reports/reports.routes";
import { permissionsRouter, rolesRouter } from "./modules/roles/roles.routes";
import { salesRouter } from "./modules/sales/sales.routes";
import { subscriptionsRouter } from "./modules/subscriptions/subscriptions.routes";
import { suppliersRouter } from "./modules/suppliers/suppliers.routes";
import { systemRouter } from "./modules/system/system.routes";
import { usersRouter } from "./modules/users/users.routes";
import { sendSuccess } from "./utils/apiResponse";

export function createApp(): Express {
  const app = express();
  const openApiSpec = loadOpenApiSpec();

  app.disable("x-powered-by");
  app.use(requestIdMiddleware);

  app.use(
    helmet({
      contentSecurityPolicy: false
    })
  );

  const allowedOrigins = Array.from(
    new Set(
      [
        ...env.CLIENT_ORIGIN.split(","),
        ...(env.CDN_BASE_URL ? [env.CDN_BASE_URL] : [])
      ]
        .map((origin) => origin.trim())
        .filter(Boolean)
    )
  );
  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin || allowedOrigins.includes(origin)) {
          callback(null, true);
          return;
        }
        callback(new Error(`Origin ${origin} is not allowed by CORS policy`));
      },
      credentials: true
    })
  );

  app.use(compression());
  app.use(express.json({ limit: "2mb" }));
  app.use(express.urlencoded({ extended: true, limit: "2mb" }));
  app.use(cookieParser());
  app.use(inputSecurityMiddleware);

  if (env.NODE_ENV !== "test") {
    app.use(
      morgan("combined", {
        stream: {
          write: (message: string) => logger.info(message.trim(), { channel: "http" })
        }
      })
    );
  }

  app.get("/", (_req: Request, res: Response) => {
    return sendSuccess(res, 200, "Upayog Business Management Platform API", {
      apiPrefix: env.API_PREFIX,
      healthEndpoint: `${env.API_PREFIX}/health`,
      livenessEndpoint: `${env.API_PREFIX}/health/live`,
      readinessEndpoint: `${env.API_PREFIX}/health/ready`,
      databaseHealthEndpoint: `${env.API_PREFIX}/health/db`,
      docsEndpoint: `${env.API_PREFIX}/docs`
    });
  });

  app.get(`${env.API_PREFIX}/openapi.json`, (_req: Request, res: Response) => {
    return res.status(200).json(openApiSpec);
  });

  app.use(`${env.API_PREFIX}/docs`, swaggerUi.serve, swaggerUi.setup(openApiSpec));
  app.use(env.API_PREFIX, apiRateLimiter);
  app.use(`${env.API_PREFIX}/health`, healthRouter);
  app.use(`${env.API_PREFIX}/system`, systemRouter);
  app.use(`${env.API_PREFIX}/auth`, authRouter);
  app.use(`${env.API_PREFIX}/users`, usersRouter);
  app.use(`${env.API_PREFIX}/organizations`, organizationsRouter);
  app.use(`${env.API_PREFIX}/business-types`, businessTypesRouter);
  app.use(`${env.API_PREFIX}/businesses`, businessesRouter);
  app.use(`${env.API_PREFIX}/branches`, branchesRouter);
  app.use(`${env.API_PREFIX}/roles`, rolesRouter);
  app.use(`${env.API_PREFIX}/permissions`, permissionsRouter);
  app.use(`${env.API_PREFIX}/employees`, employeesRouter);
  app.use(`${env.API_PREFIX}/categories`, categoriesRouter);
  app.use(`${env.API_PREFIX}/inventory`, inventoryRouter);
  app.use(`${env.API_PREFIX}/stock`, stockRouter);
  app.use(`${env.API_PREFIX}/customers`, customersRouter);
  app.use(`${env.API_PREFIX}/suppliers`, suppliersRouter);
  app.use(`${env.API_PREFIX}/sales`, salesRouter);
  app.use(`${env.API_PREFIX}/purchases`, purchasesRouter);
  app.use(`${env.API_PREFIX}/payments`, paymentsRouter);
  app.use(`${env.API_PREFIX}/accounting`, accountingRouter);
  app.use(`${env.API_PREFIX}/gst`, gstRouter);
  app.use(`${env.API_PREFIX}/jewellery`, jewelleryRouter);
  app.use(`${env.API_PREFIX}/gold-loans`, goldLoansRouter);
  app.use(`${env.API_PREFIX}/rental`, rentalRouter);
  app.use(`${env.API_PREFIX}/reports`, reportsRouter);
  app.use(`${env.API_PREFIX}/notifications`, notificationsRouter);
  app.use(`${env.API_PREFIX}/subscriptions`, subscriptionsRouter);
  app.use(`${env.API_PREFIX}/admin`, adminRouter);
  app.use(`${env.API_PREFIX}/attachments`, attachmentsRouter);
  app.use(
    "/uploads",
    express.static(path.resolve(process.cwd(), "uploads"), {
      etag: true,
      lastModified: true,
      maxAge: "365d",
      immutable: true,
      setHeaders: (res) => {
        res.setHeader("Cross-Origin-Resource-Policy", "cross-origin");
        res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
        res.setHeader("Vary", "Origin");
      }
    })
  );

  app.use(notFoundHandler);
  app.use(globalErrorHandler);

  return app;
}
