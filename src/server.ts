import express, { Request, Response, NextFunction } from "express";
import cors from "cors";
import helmet from "helmet";
import dotenv from "dotenv";
import parentRoutes from "./routes/parent.routes";
import childRoutes from "./routes/child.routes";
import { apiLimiter } from "./middleware/rateLimit.middleware";
import { AppError } from "./utils/errors";
import { AuthService } from "./services/auth.service";
import { ENV } from "./config/env";

dotenv.config();

const app = express();
const PORT = ENV.PORT || 3000;

// Middleware
app.use(helmet());
app.use(
  cors({
    origin: ENV.ALLOWED_ORIGINS?.split(",") || "*",
    credentials: true,
  })
);
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Apply rate limiting to all routes
// app.use(apiLimiter);

// Health check
app.get("/health", (req: Request, res: Response) => {
  res.json({
    success: true,
    message: "Server is running",
    timestamp: new Date().toISOString(),
  });
});

// Routes
app.use("/api/parent", parentRoutes);
app.use("/api/child", childRoutes);

// 404 handler
app.use((req: Request, res: Response) => {
  res.status(404).json({
    success: false,
    message: "Route not found",
  });
});

// Global error handler
app.use(
  (err: Error | AppError, req: Request, res: Response, next: NextFunction) => {
    console.error("Error:", err);

    if (err instanceof AppError) {
      return res.status(err.statusCode).json({
        success: false,
        message: err.message,
      });
    }

    // Default error
    res.status(500).json({
      success: false,
      message:
        process.env.NODE_ENV === "production"
          ? "Internal server error"
          : err.message,
    });
  }
);

// Cleanup expired sessions periodically (every hour)
setInterval(async () => {
  try {
    await AuthService.cleanupExpiredSessions();
    console.log("Cleaned up expired sessions");
  } catch (error) {
    console.error("Failed to cleanup sessions:", error);
  }
}, 60 * 60 * 1000);

// Start server
app.listen(PORT, () => {
  console.log(`🚀 Server is running on port ${PORT}`);
  console.log(`📍 Environment: ${process.env.NODE_ENV}`);
  console.log(`🔗 API Base URL: http://localhost:${PORT}/api`);
});

export default app;
