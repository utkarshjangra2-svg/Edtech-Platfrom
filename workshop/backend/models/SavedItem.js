import mongoose from "mongoose";

const SavedItemSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    title: { type: String },
    text: { type: String, required: true },
  },
  { timestamps: true }
);

export default mongoose.models.SavedItem || mongoose.model('SavedItem', SavedItemSchema);
