require("dotenv/config");

const express = require("express");
const axios = require("axios");
const cors = require("cors");
const http = require("http");
const { Server } = require("socket.io");

const app = express();
app.use(cors());
app.use(express.json());

const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: "*",
    methods: ["GET", "POST"],
  },
});

const PORT = process.env.PORT;

// In-memory store for rooms
const rooms = {};

// Socket.io Logic
io.on("connection", (socket) => {
  console.log(`[Socket] New connection: ${socket.id}`);

  socket.on("join-room", ({ roomId, userName }) => {
    socket.join(roomId);
    console.log(`[Socket] User ${userName || "Host"} joined room: ${roomId}`);

    // Send current room state to the newly joined user
    if (rooms[roomId]) {
      socket.emit("sync-state", {
        highlightedUser: rooms[roomId].highlightedUser || null,
      });
    }
  });

  socket.on("request-highlight", ({ roomId, user }) => {
    if (rooms[roomId]) {
      rooms[roomId].highlightedUser = user;
      // Broadcast to everyone in the room (including sender to confirm)
      io.to(roomId).emit("focus-updated", { highlightedUser: user });
      console.log(`[Socket] Room ${roomId} focus changed to: ${user}`);
    }
  });

  socket.on("disconnect", () => {
    console.log(`[Socket] Disconnected: ${socket.id}`);
  });
});

// Create a new Sync Room
app.post("/api/rooms", (req, res) => {
  const { domain, email, apiToken, boardId } = req.body;

  if (!domain || !email || !apiToken || !boardId) {
    return res
      .status(400)
      .json({ message: "Missing required Jira credentials" });
  }

  const roomId = Math.random().toString(36).substring(2, 8).toUpperCase();
  rooms[roomId] = {
    domain,
    email,
    apiToken,
    boardId,
    createdAt: new Date(),
    highlightedUser: null, // Track focus per room
  };

  console.log(`[Server] Room Created: ${roomId} for domain ${domain}`);
  res.json({ roomId });
});

// Join/Fetch Board Data for a Room
app.get("/api/rooms/:roomId", async (req, res) => {
  const { roomId } = req.params;
  const room = rooms[roomId];

  if (!room) {
    return res.status(404).json({ message: "Room not found or expired" });
  }

  const authHeader = Buffer.from(`${room.email}:${room.apiToken}`).toString(
    "base64"
  );
  const url = `https://${room.domain}/rest/agile/1.0/board/${room.boardId}/issue`;

  try {
    const response = await axios.get(url, {
      params: {
        maxResults: 100,
      },
      headers: {
        Authorization: `Basic ${authHeader}`,
        Accept: "application/json",
      },
    });

    // Transform Jira data to our internal format
    const issues = response.data.issues.map((issue) => ({
      id: issue.id,
      key: issue.key,
      summary: issue.fields.summary,
      status: issue.fields.status.name,
      assignee: issue.fields.assignee?.displayName || "Unassigned",
      assigneeAvatar: issue.fields.assignee?.avatarUrls?.["48x48"],
      priority: issue.fields.priority?.name || "Medium",
    }));

    const users = Array.from(new Set(issues.map((i) => i.assignee))).filter(
      (name) => name !== "Unassigned"
    );

    res.json({
      name: `Jira Board: ${room.boardId}`,
      issues,
      users,
    });
  } catch (error) {
    console.error(`[Server] Error fetching room ${roomId}:`, error);
    res.status(500).json({ message: "Failed to connect to Jira" });
  }
});

server.listen(PORT, () => {
  console.log(
    `[Jira-BFF] Server (with WebSockets) running at http://localhost:${PORT}`
  );
});
