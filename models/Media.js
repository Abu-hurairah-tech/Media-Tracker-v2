const mongoose = require("mongoose");

// 1. Define the Blueprint (Schema)
const mediaSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, "Please add a title"],
      trim: true,
    },
    mediaType: {
      type: String,
      required: true,
      enum: ["Movie", "TV Show", "Anime", "Game"], // Restricts allowed values
    },
    status: {
      type: String,
      required: true,
      enum: ["Plan to Watch", "In Progress", "Completed", "Dropped"],
      default: "Completed",
    },
    rating: {
      type: Number,
      min: 1,
      max: 10,
    },
    review: {
      type: String,
    },
    isFavorite: {
      type: Boolean,
      default: false,
    },
    genre: {
      type: [String],
      default: [],
    },
    completedOn: {
      type: Date,
    },
    startedOn: {
      type: Date,
    }
  },
  {
    timestamps: true, // 2. Automatically add 'createdAt' and 'updatedAt'
  },
);

// 3. Export the Model
module.exports = mongoose.model("Media", mediaSchema);
