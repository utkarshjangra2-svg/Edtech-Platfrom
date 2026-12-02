import mongoose from "mongoose";

const NoteSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: false },
  title: { type: String, default: "Untitled" },
  content: { type: String, default: "" },
  workshopId: { type: mongoose.Schema.Types.ObjectId, ref: "Workshop", default: null },
  updatedAt: { type: Date, default: Date.now }
}, { timestamps: true });

export default mongoose.model("Note", NoteSchema);
