import mongoose from "mongoose";

const ProgressSchema = new mongoose.Schema({
  userId: { type: String, default: "anon" },
  workshopId: { type: mongoose.Schema.Types.ObjectId, ref: "Workshop", default: null },
  skills: { type: Map, of: Number },
  timeSpentMinutes: { type: Number, default: 0 },
  createdAt: { type: Date, default: Date.now }
});

export default mongoose.model("Progress", ProgressSchema);
