import express from "express";
import Workshop from "../models/Workshop.js";

const router = express.Router();

// Join group
router.post("/:id/join", async (req, res) => {
  try {
    const { name, userId } = req.body;
    const workshop = await Workshop.findById(req.params.id);

    if (!workshop) return res.status(404).json({ message: "Workshop not found" });

    const alreadyMember = workshop.members.find(m => m.userId === userId);
    if (alreadyMember) return res.status(400).json({ message: "Already joined" });

    workshop.members.push({ name, userId });
    await workshop.save();

    res.json({ message: "Joined successfully", workshop });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Send message
router.post("/:id/message", async (req, res) => {
  try {
    const { sender, text } = req.body;
    const workshop = await Workshop.findById(req.params.id);

    if (!workshop) return res.status(404).json({ message: "Workshop not found" });

    workshop.messages.push({ sender, text });
    await workshop.save();

    res.json({ message: "Message sent", workshop });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Add resource
router.post("/:id/resource", async (req, res) => {
  try {
    const { title, link, addedBy } = req.body;
    const workshop = await Workshop.findById(req.params.id);

    if (!workshop) return res.status(404).json({ message: "Workshop not found" });

    workshop.resources.push({ title, link, addedBy });
    await workshop.save();

    res.json({ message: "Resource added", workshop });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});
 
export default router;


