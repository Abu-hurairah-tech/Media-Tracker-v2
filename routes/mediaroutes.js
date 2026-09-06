const express = require("express");
const router = express.Router();
const Media = require("../models/Media"); // Import the blueprint

// @route   POST /api/media
// @desc    Add a new media item
router.post("/", async (req, res) => {
  try {
    // 1. Grab the data sent by the user
    const {
      title,
      mediaType,
      status,
      rating,
      review,
      isFavorite,
      genre,
      completedOn,
      startedOn,
    } = req.body;

    // 2. Use the Model to create a new database entry
    const newMedia = new Media({
      title,
      mediaType,
      status,
      rating,
      review,
      isFavorite,
      genre,
      completedOn,
      startedOn,
    });

    // 3. Save it to MongoDB
    const savedMedia = await newMedia.save();
    // 4. Send the saved data back as confirmation
    res.status(201).json(savedMedia);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

// @route   GET /api/media
// @desc    Get all media items
router.get("/", async (req, res) => {
  try {
    // 1. Find all documents in the 'Media' collection
    const mediaList = await Media.find();

    //2. Send the list back to thee user
    res.status(200).json(mediaList);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

module.exports = router;