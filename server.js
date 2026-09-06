//1. Import Tools
const express = require("express");
const cors = require("cors");
require("dotenv").config();
const connectDB = require("./config/db");

//2. Initialize App
const app = express();
connectDB();

//3. Set up Middleware
app.use(cors());
app.use(express.json());
app.use(express.static('public'));

// Import the routes we just made
const mediaRoutes = require("./routes/mediaroutes");

// Tell the server to use these routes whenever someone visits /api/media
app.use("/api/media", mediaRoutes);

//4. Create a test route
app.get("/api/test", (req, res) => {
  res.json({ message: "Server is sucessfully running" });
});


const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`Server is running at port: ${PORT}`);
});
