import "./config/env.js";
import path from "node:path";
import { fileURLToPath } from "node:url";
import express from "express";
import cors from "cors";
import mongoose from "mongoose";
import { createServer } from "http";
import { Server } from "socket.io";
import connectDB from "./config/db.js";
import { errorHandler } from "./middleware/errorMiddleware.js";
import authRoutes from "./routes/authRoutes.js";
import adminRoutes from "./routes/adminRoutes.js";
import leaderRoutes from "./routes/leaderRoutes.js";
import employeeRoutes from "./routes/employeeRoutes.js";
import hrRoutes from "./routes/hrRoutes.js";
import notificationRoutes from "./routes/notificationRoutes.js";
import vacancyRoutes from "./routes/vacancyRoutes.js";
import issueRoutes from "./routes/issueRoutes.js";
import { startCelebrationJob } from "./utils/celebrationJob.js";
import { getSocketIdentity } from "./utils/socketIdentity.js";

const app = express();
const configuredOrigins = (process.env.CLIENT_URLS || "http://localhost:5173")
  .split(",")
  .map((origin) => origin.trim().replace(/\/$/, ""))
  .filter(Boolean);

export const createOriginChecker = ({
  allowedOrigins = configuredOrigins,
  isProduction = process.env.NODE_ENV === "production",
} = {}) => (origin) => {
  if (!origin) return true;
  const normalizedOrigin = origin.replace(/\/$/, "");
  if (allowedOrigins.includes(normalizedOrigin)) return true;
  if (!isProduction) {
    try {
      const parsedOrigin = new URL(normalizedOrigin);
      if (parsedOrigin.hostname === "localhost") return true;
    } catch {
      return false;
    }
  }
  return false;
};

const isAllowedOrigin = createOriginChecker();
const server = createServer(app);
const io = new Server(server, {
  cors: {
    origin: (origin, callback) => {
      if (isAllowedOrigin(origin)) return callback(null, true);
      return callback(new Error("Not allowed by CORS"), false);
    },
    credentials: true,
  },
});
app.use(express.json());
app.use(cors({
  origin: (origin, callback) => {
    if (isAllowedOrigin(origin)) return callback(null, true);
    return callback(new Error("Not allowed by CORS"));
  },
  credentials: true,
}));

export const createHealthHandler = (dbConnection = mongoose.connection) => (req, res) => {
  const readyState = Number(dbConnection?.readyState ?? 0);
  const timestamp = new Date().toISOString();
  if (readyState !== 1) {
    return res.status(503).json({
      status: "ERROR",
      message: "Database disconnected",
      databaseReadyState: readyState,
      timestamp,
    });
  }
  return res.status(200).json({
    status: "OK",
    message: "Server is running",
    databaseReadyState: readyState,
    timestamp,
  });
};

// Routes
app.get("/health", createHealthHandler());
app.use("/api/auth", authRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/leader", leaderRoutes);
app.use("/api/employee", employeeRoutes);
app.use("/api/hr", hrRoutes);
app.use("/api/notifications", notificationRoutes);
app.use("/api/vacancies", vacancyRoutes);
app.use("/api/issues", issueRoutes);

// Socket.io middleware: only signed JWT claims can assign user and role rooms.
io.use((socket, next) => {
  const token = socket.handshake.auth?.token || socket.handshake.query?.token;
  if (!token) {
    socket.userId = null;
    socket.userRole = null;
    return next();
  }
  const identity = getSocketIdentity(token);
  if (!identity) return next(new Error("Unauthorized"));
  socket.userId = identity.userId;
  socket.userRole = identity.role;
  return next();
});

io.on("connection", (socket) => {
  console.log(`User connected: ${socket.id} | userId: ${socket.userId} | role: ${socket.userRole}`);

  // Join user-specific and role-specific rooms
  if (socket.userId) {
    socket.join(`user:${socket.userId}`);
  }
  if (socket.userRole) {
    socket.join(`role:${socket.userRole}`);
    if (socket.userRole === "manager") socket.join("role:admin");
  }

  // A socket that connected before login can register only with a signed token.
  socket.on("register", (payload = {}) => {
    const token = payload && typeof payload === "object" ? payload.token : null;
    const identity = getSocketIdentity(token);
    if (!identity) {
      socket.emit("registration-error", { message: "Authentication required" });
      return;
    }

    if (socket.userId && (socket.userId !== identity.userId || socket.userRole !== identity.role)) {
      socket.leave(`user:${socket.userId}`);
      socket.leave(`role:${socket.userRole}`);
      if (socket.userRole === "manager") socket.leave("role:admin");
    }
    socket.userId = identity.userId;
    socket.userRole = identity.role;
    socket.join(`user:${identity.userId}`);
    socket.join(`role:${identity.role}`);
    if (identity.role === "manager") socket.join("role:admin");
  });

  socket.on("disconnect", () => {
    console.log(`User disconnected: ${socket.id}`);
  });
});

// Make io available globally for emitting notifications
global.io = io;

// Error middleware
app.use(errorHandler);

export const createGracefulShutdown = ({
  httpServer = server,
  socketServer = io,
  dbConnection = mongoose.connection,
  timeoutMs = 10000,
} = {}) => {
  let shutdownPromise = null;

  return (signal = "SIGTERM") => {
    if (shutdownPromise) {
      return shutdownPromise;
    }

    shutdownPromise = (async () => {
      console.log(`Received ${signal}. Starting graceful shutdown...`);
      const forceTimer = setTimeout(() => {
        console.error("Graceful shutdown timed out; forcing exit.");
        process.exitCode = 1;
      }, timeoutMs);
      forceTimer.unref?.();

      try {
        if (httpServer?.listening) {
          await new Promise((resolve) => {
            httpServer.close(() => resolve());
          });
        }
        if (socketServer?.close) {
          await new Promise((resolve) => {
            socketServer.close(() => resolve());
          });
        }
        if (dbConnection && dbConnection.readyState !== 0 && dbConnection.close) {
          await dbConnection.close(false);
        }
      } finally {
        clearTimeout(forceTimer);
      }
    })();

    return shutdownPromise;
  };
};

const PORT = process.env.PORT || 5000;

const startServer = async () => {
  try {
    await connectDB();
    startCelebrationJob();
    const shutdown = createGracefulShutdown();
    process.on("SIGTERM", () => {
      void shutdown("SIGTERM");
    });
    process.on("SIGINT", () => {
      void shutdown("SIGINT");
    });
    server.listen(PORT, () => console.log(`Server running on port ${PORT}`));
  } catch (error) {
    console.error(`Server startup failed: ${error.message}`);
    process.exitCode = 1;
  }
};

const isDirectExecution =
  process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isDirectExecution) {
  startServer();
}
