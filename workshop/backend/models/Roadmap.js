import mongoose from "mongoose";

const RoadmapSchema = new mongoose.Schema(
  {
    careerPath: { type: String, required: true }, // e.g., "web", "data", "design", "cyber"
    title: { type: String, required: true }, // e.g., "Web Development"
    flowchart: { type: String, required: true }, // Mermaid diagram syntax
    resources: [
      {
        title: { type: String },
        url: { type: String },
      },
    ],
  },
  { timestamps: true }
);

export default mongoose.models.Roadmap || mongoose.model("Roadmap", RoadmapSchema);
