
import Message from "./models/Message.js";
import express from "express";
import http from "http";
import { Server } from "socket.io";
import mongoose from "mongoose";
import cors from "cors";
import multer from "multer";
import path from "path";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import dotenv from "dotenv";
import fetch from 'node-fetch';
import User from "./models/User.js";
import Roadmap from "./models/Roadmap.js";
import SavedItem from "./models/SavedItem.js";
import Note from "./models/Note.js";

dotenv.config();

 

const app = express();
const server = http.createServer(app);

// --- CORS FIX for 127.0.0.1 and localhost ---
const io = new Server(server, {
  cors: {
    origin: ["http://127.0.0.1:5500", "http://localhost:5500"],
    methods: ["GET", "POST"],
    allowedHeaders: ["Content-Type", "Authorization"],
    credentials: true,
  },
});

app.use(
  cors({
    origin: ["http://127.0.0.1:5500", "http://localhost:5500"],
    methods: ["GET", "POST"],
    allowedHeaders: ["Content-Type", "Authorization"],
    credentials: true,
  }) 
);

app.use(express.json());
app.use("/uploads", express.static("uploads"));

// --- Auth helpers ---
const JWT_SECRET = process.env.JWT_SECRET || "please_change_this_secret";

function authMiddleware(req, res, next) {
  const auth = req.headers.authorization;
  if (!auth || !auth.startsWith("Bearer ")) return res.status(401).json({ error: "Unauthorized" });
  const token = auth.split(" ")[1];
  try {
    const payload = jwt.verify(token, JWT_SECRET);
    req.user = payload;
    return next();
  } catch (err) {
    return res.status(401).json({ error: "Invalid token" });
  }
}

// --- Auth routes: signup / signin / me ---
app.post("/api/auth/signup", async (req, res) => {
  try {
    const { name, email, password } = req.body;
    if (!email || !password) return res.status(400).json({ error: "email and password required" });
    const existing = await User.findOne({ email }).lean();
    if (existing) return res.status(409).json({ error: "Email already registered" });
    const passwordHash = await bcrypt.hash(password, 10);
    const user = new User({ name, email, passwordHash });
    await user.save();
    const token = jwt.sign({ id: user._id, email: user.email }, JWT_SECRET, { expiresIn: "7d" });
    return res.json({ token, user: { id: user._id, name: user.name, email: user.email } });
  } catch (err) {
    console.error("Signup error", err);
    return res.status(500).json({ error: err.message });
  }
});

app.post("/api/auth/signin", async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) return res.status(400).json({ error: "email and password required" });
    const user = await User.findOne({ email });
    if (!user) return res.status(401).json({ error: "Invalid credentials" });
    const ok = await bcrypt.compare(password, user.passwordHash);
    if (!ok) return res.status(401).json({ error: "Invalid credentials" });
    const token = jwt.sign({ id: user._id, email: user.email }, JWT_SECRET, { expiresIn: "7d" });
    return res.json({ token, user: { id: user._id, name: user.name, email: user.email } });
  } catch (err) {
    console.error("Signin error", err);
    return res.status(500).json({ error: err.message });
  }
});

app.get("/api/auth/me", authMiddleware, async (req, res) => {
  try {
    const user = await User.findById(req.user.id).select("-passwordHash").lean();
    if (!user) return res.status(404).json({ error: "User not found" });
    return res.json({ user });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});
// 📁 Multer setup for file uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, "./uploads/");
  },
  filename: (req, file, cb) => {
    cb(null, Date.now() + path.extname(file.originalname));
  },
});
const upload = multer({ storage });


// --- MongoDB Connection ---
mongoose
  .connect(process.env.MONGO_URI, { useNewUrlParser: true, useUnifiedTopology: true })
  .then(() => console.log("✅ MongoDB connected"))
  .catch((err) => console.error("❌ MongoDB connection error:", err));


// --- REST route (optional test) ---
app.get("/api/workshops", (req, res) => {
  res.json([
    { name: "Web Development", participants: 45 },
    { name: "AI & ML Basics", participants: 28 },
    { name: "Cybersecurity", participants: 32 },
    { name: "UI/UX Design", participants: 18 },
  ]);
});



// External ideas endpoint (uses OpenAI). POST { topic, count }
app.post('/api/external-ideas', async (req, res) => {
  try {
    const { topic = 'General', count = 5 } = req.body || {};
    const apiKey = process.env.OPENAI_API_KEY;
    if (!apiKey) return res.status(400).json({ error: 'OPENAI_API_KEY not configured on server. Set environment variable and restart.' });

    const system = { role: 'system', content: 'You are a helpful assistant that returns JSON.' };
    const user = { role: 'user', content: `Generate ${count} short project ideas for the topic: "${topic}". Respond with a JSON array of objects with keys: title, description, difficulty (Beginner|Intermediate|Advanced). Keep descriptions short (1-2 sentences).` };

    const resp = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({ model: 'gpt-4o-mini', messages: [system, user], max_tokens: 800, temperature: 0.8 }),
    });

    if (!resp.ok) {
      const text = await resp.text();
      return res.status(502).json({ error: 'External API error', detail: text });
    }

    const body = await resp.json();
    const reply = body?.choices?.[0]?.message?.content || '';

    // Try to parse JSON from the assistant. Many outputs will include JSON; if parsing fails, do a simple fallback.
    let ideas = [];
    try {
      ideas = JSON.parse(reply);
      if (!Array.isArray(ideas)) throw new Error('parsed non-array');
    } catch (e) {
      // Fallback: extract lines and create simple objects
      const lines = reply.split(/\n+/).filter(l => l.trim());
      ideas = lines.slice(0, count).map((l, i) => ({ id: `ext-${Date.now()}-${i}`, title: l.slice(0, 80), description: l.slice(0, 200), difficulty: 'Intermediate' }));
    }

    return res.json({ ideas });
  } catch (err) {
    console.error('external-ideas error', err);
    return res.status(500).json({ error: err.message });
  }
});

// Roadmap endpoint: fetch roadmap by career path
app.get('/api/roadmaps/:careerPath', async (req, res) => {
  try {
    const { careerPath } = req.params;
    // Try to fetch from DB; if not found, return default
    const roadmap = await Roadmap.findOne({ careerPath }).lean();
    if (roadmap) return res.json(roadmap);
    
    // Fallback defaults if DB fetch fails or returns empty
    const defaults = {
      web: {
        title: "Web Development",
        flowchart: `graph TD;
          A["🎯 Interest: Web Development"]-->B["📚 Learn HTML, CSS, JS"];
          B-->C["⚙️ Master React, Node.js"];
          C-->D["🧩 Build Projects & Portfolio"];
          D-->E["💼 Frontend/Full Stack Developer"];`,
        resources: [
          { title: "HTML & CSS Basics - MDN Docs", url: "https://developer.mozilla.org/en-US/docs/Learn" },
          { title: "JavaScript Crash Course - YouTube", url: "https://www.youtube.com/watch?v=PkZNo7MFNFg" },
          { title: "React Official Docs", url: "https://react.dev/learn" },
          { title: "Node.js & Express Guide", url: "https://expressjs.com/en/starter/installing.html" },
        ],
      },
      data: {
        title: "Data Science",
        flowchart: `graph TD;
          A["📊 Interest: Data Science"]-->B["🐍 Learn Python & Pandas"];
          B-->C["🧠 Study Machine Learning"];
          C-->D["📈 Learn Data Visualization"];
          D-->E["💼 Data Analyst / ML Engineer"];`,
        resources: [
          { title: "Python for Beginners", url: "https://www.w3schools.com/python/" },
          { title: "Pandas Documentation", url: "https://pandas.pydata.org/docs/" },
          { title: "Machine Learning Course (Andrew Ng)", url: "https://www.coursera.org/learn/machine-learning" },
          { title: "Kaggle Datasets & Projects", url: "https://www.kaggle.com/" },
        ],
      },
      design: {
        title: "UI/UX Design",
        flowchart: `graph TD;
          A["🎨 Interest: UI/UX Design"]-->B["🖌️ Learn Figma & Adobe XD"];
          B-->C["🎯 Understand Design Principles"];
          C-->D["🚀 Create UI Projects"];
          D-->E["💼 Become UI/UX Designer"];`,
        resources: [
          { title: "Figma Tutorials", url: "https://www.figma.com/resources/learn-design/" },
          { title: "UI Design Principles", url: "https://www.interaction-design.org/literature/topics/ui-design" },
          { title: "Adobe XD Guides", url: "https://helpx.adobe.com/xd/tutorials.html" },
          { title: "Dribbble for Inspiration", url: "https://dribbble.com/" },
        ],
      },
      cyber: {
        title: "Cybersecurity",
        flowchart: `graph TD;
          A["🛡️ Interest: Cybersecurity"]-->B["🔍 Learn Networking Basics"];
          B-->C["💾 Study Ethical Hacking"];
          C-->D["⚙️ Practice using Security Tools"];
          D-->E["💼 Become Cybersecurity Analyst"];`,
        resources: [
          { title: "Networking Basics", url: "https://www.cisco.com/c/en/us/solutions/small-business/resource-center/networking/networking-basics.html" },
          { title: "Ethical Hacking for Beginners", url: "https://www.geeksforgeeks.org/ethical-hacking-basics/" },
          { title: "TryHackMe Labs", url: "https://tryhackme.com/" },
          { title: "OWASP Top 10", url: "https://owasp.org/www-project-top-ten/" },
        ],
      },
    };

    const def = defaults[careerPath];
    if (def) return res.json({ careerPath, ...def });
    return res.status(404).json({ error: "Career path not found" });
  } catch (err) {
    console.error('roadmaps error', err);
    return res.status(500).json({ error: err.message });
  }
});

// Saved items (per-user)
app.get('/api/saved', authMiddleware, async (req, res) => {
  try {
    const list = await SavedItem.find({ userId: req.user.id }).sort({ createdAt: -1 }).lean();
    return res.json(list);
  } catch (err) {
    console.error('saved get error', err);
    return res.status(500).json({ error: err.message });
  }
});

app.post('/api/saved', authMiddleware, async (req, res) => {
  try {
    const { text, title } = req.body || {};
    if (!text) return res.status(400).json({ error: 'text required' });
    const it = new SavedItem({ userId: req.user.id, text: text, title: title || '' });
    await it.save();
    return res.json(it);
  } catch (err) {
    console.error('saved post error', err);
    return res.status(500).json({ error: err.message });
  }
});

app.delete('/api/saved/:id', authMiddleware, async (req, res) => {
  try {
    const it = await SavedItem.findById(req.params.id);
    if (!it) return res.status(404).json({ error: 'not found' });
    if (String(it.userId) !== String(req.user.id)) return res.status(403).json({ error: 'forbidden' });
    await it.remove();
    return res.json({ ok: true });
  } catch (err) {
    console.error('saved delete error', err);
    return res.status(500).json({ error: err.message });
  }
});

// Notes endpoints (per-user)
app.get('/api/notes', authMiddleware, async (req, res) => {
  try {
    const notes = await Note.find({ userId: req.user.id }).sort({ updatedAt: -1 }).lean();
    return res.json(notes);
  } catch (err) {
    console.error('notes get error', err);
    return res.status(500).json({ error: err.message });
  }
});

app.post('/api/notes', authMiddleware, async (req, res) => {
  try {
    const { content, title } = req.body || {};
    if (!content) return res.status(400).json({ error: 'content required' });
    const n = new Note({ userId: req.user.id, content, title: title || 'Untitled' });
    await n.save();
    return res.json(n);
  } catch (err) {
    console.error('notes post error', err);
    return res.status(500).json({ error: err.message });
  }
});

app.delete('/api/notes/:id', authMiddleware, async (req, res) => {
  try {
    const n = await Note.findById(req.params.id);
    if (!n) return res.status(404).json({ error: 'not found' });
    if (String(n.userId) !== String(req.user.id)) return res.status(403).json({ error: 'forbidden' });
    await n.remove();
    return res.json({ ok: true });
  } catch (err) {
    console.error('notes delete error', err);
    return res.status(500).json({ error: err.message });
  }
});

// --- SOCKET.IO CHAT HANDLERS ---
io.on("connection", (socket) => {
  console.log("✅ New client connected:", socket.id);

  socket.on("joinRoom", async (roomId) => {
    socket.join(roomId);
    console.log(`📚 Joined room: ${roomId}`);

    try {
      const messages = await Message.find({ roomId }).sort({ timestamp: 1 });
      console.log(`Sending ${messages.length} old messages`);
      socket.emit("previousMessages", messages);
    } catch (error) {
      console.error("Error fetching messages:", error);
    }
  });

  socket.on("sendMessage", async (data) => {
    try {
      const newMsg = new Message(data);
      await newMsg.save();
      io.to(data.roomId).emit("receiveMessage", data);
    } catch (error) {
      console.error("Error saving message:", error);
    }
  });
  
  socket.on("deleteMessage", async (data) => {
    try {
      const { msgId, roomId } = data;
      if (msgId && msgId.match(/^[0-9a-f]{24}$/i)) {
        await Message.findByIdAndDelete(msgId);
      }
      io.to(roomId).emit("messageDeleted", msgId);
      console.log(`Message deleted: ${msgId} in room: ${roomId}`);
    } catch (error) {
      console.error("Error deleting message:", error);
    }
  });
  socket.on("deleteMessage", ({ id, roomId }) => {
  io.to(roomId).emit("deleteMessage", id);
});


  socket.on("disconnect", () => {
    console.log("❌ Client disconnected:", socket.id);
  });
});
// ✅ File Upload Route

app.post("/upload", upload.single("file"), (req, res) => {
  if (!req.file) return res.status(400).json({ error: "No file uploaded" });
  const fileUrl = `http://localhost:4000/uploads/${req.file.filename}`;
  res.json({ fileUrl });
});



// --- Start Server ---
const PORT = 4000;
server.listen(PORT, () =>
  console.log(`🚀 Backend running on http://localhost:${PORT}`)
);
