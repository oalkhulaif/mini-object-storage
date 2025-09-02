const express = require("express");
const path = require("path");
require("dotenv").config();

const blobRoutes = require("./routes/blobs");
const authMiddleware = require("./middleware/auth");
const { initializeDatabase } = require("./models/blob");
const { createStorageAdapter } = require("./config/storage-config");

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(express.json({ limit: "50mb" }));
app.use(authMiddleware);

// database
async function initializeApp() {
  try {
    await initializeDatabase();
    const storageAdapter = createStorageAdapter();

    app.locals.storageAdapter = storageAdapter;

    console.log(`Storage backend: ${process.env.STORAGE_BACKEND}`);
    console.log("Database initialized successfully");
  } catch (error) {
    console.error("Failed to initialize app:", error);
    process.exit(1);
  }
}

// Routes
app.use("/v1/blobs", blobRoutes);

app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ error: "Internal server error" });
});

app.use("*", (req, res) => {
  res.status(404).json({ error: "Endpoint not found" });
});

initializeApp().then(() => {
  app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
  });
});

module.exports = app;
