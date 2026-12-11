const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const morgan = require("morgan");

const pool = require("./config/database");

const authRoutes = require("./routes/auth.routes");

const errorMiddleware =
    require("./middlewares/error.middleware");

const notFoundMiddleware =
    require("./middlewares/notFound.middleware");
//admin
const adminUserRoutes =
    require("./routes/adminUser.routes");
const adminDepartmentRoutes =
    require("./routes/adminDepartment.routes");
const ResourceRoutes =
    require("./routes/adminResourceCategories.routes");
const suppliersRoutes = require("./routes/suppliers.routes");
const adminDashboardRoutes = require("./routes/adminDashboard.routes");
const adminSettingsRoutes =
    require("./routes/adminSettings.routes");


//employee
const employeeRequestsRoutes = require("./routes/employeeRequests.routes");
const employeeRoutes = require("./routes/employeeRequests.routes");

//manager
const managerRequestsRoutes = require("./routes/managerRequests.routes");

//responsable achat
const responsableAchatRoutes = require(
    "./routes/responsableAchat.routes"
);

//notification
const notificationsRoutes = require(
    "./routes/notifications.routes"
);

const app = express();

// ========================================
// Security
// ========================================

app.use(helmet());

// ========================================
// CORS
// ========================================

app.use(
    cors({
        origin: "http://localhost:3000",
        credentials: true,
    })
);

// ========================================
// Body parser
// ========================================

app.use(express.json({ limit: "1mb" }));

app.use(
    express.urlencoded({
        extended: true,
        limit: "1mb",
    })
);

// ========================================
// Logger
// ========================================

if (process.env.NODE_ENV === "development") {
    app.use(morgan("dev"));
}

// ========================================
// Health
// ========================================

app.get("/api/health", (req, res) => {
    res.status(200).json({
        success: true,
        message: "IT Resource Management API is running",
        timestamp: new Date().toISOString(),
    });
});

// ========================================
// Database health
// ========================================

app.get(
    "/api/health/database",
    async (req, res) => {
        try {
            const result = await pool.query(`
                SELECT
                    current_database() AS database,
                    NOW() AS server_time
            `);

            res.status(200).json({
                success: true,
                message:
                    "PostgreSQL connection is working",
                data: result.rows[0],
            });
        } catch (error) {
            console.error(
                "Database health check error:",
                error
            );

            res.status(500).json({
                success: false,
                message:
                    "Database connection failed",
            });
        }
    }
);

// ========================================
// API Routes
// ========================================

app.use("/api/auth", authRoutes);
app.use("/api/admin/dashboard", adminDashboardRoutes);
app.use("/api/admin/users",adminUserRoutes);
app.use("/api/admin/departments",adminDepartmentRoutes);
app.use("/api/admin/resource-categories",ResourceRoutes);
app.use("/api/admin/suppliers", suppliersRoutes);
app.use("/api/admin/settings", adminSettingsRoutes);

app.use("/api/employee", employeeRequestsRoutes);
app.use("/api/employee", employeeRoutes);

// Diagnostic temporaire des routes employé
console.log(
    "[ROUTES DEBUG] employeeRequestsRoutes:",
    typeof employeeRequestsRoutes
);

app.use("/api/manager", managerRequestsRoutes);

app.use(
    "/api/responsable-achat",
    responsableAchatRoutes
);
app.use("/api/responsable-achat",
    responsableAchatRoutes
);


app.use("/api/notifications", notificationsRoutes);


app.use((req, res, next) => {
    console.log(
        "[REQUEST DEBUG]",
        req.method,
        req.originalUrl
    );
    next();
});

// ========================================
// 404
// ========================================

app.use(notFoundMiddleware);

// ========================================
// Global error handler
// ========================================

app.use(errorMiddleware);

module.exports = app;
