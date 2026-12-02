import mongoose from "mongoose";

const WorkshopSchema = new mongoose.Schema({
  title: String,
  description: String,
  createdBy: String,
  date: Date,
  members: [
    {
      userId: String,
      name: String,
    }
  ],
  messages: [
    {
      sender: String,
      text: String,
      timestamp: { type: Date, default: Date.now },
    }
  ],
  resources: [
    {
      title: String,
      link: String,
      addedBy: String,
    }
  ],
  skills: [String]
});

export default mongoose.model("Workshop", WorkshopSchema);
