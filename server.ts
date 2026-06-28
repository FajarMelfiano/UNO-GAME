import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { Server } from "socket.io";
import http from "http";

async function startServer() {
  const app = express();
  const server = http.createServer(app);
  const io = new Server(server, {
    cors: {
      origin: "*",
      methods: ["GET", "POST"]
    }
  });

  const PORT = 3000;

  // Real-time Multiplayer Logic
  const rooms: Record<string, any> = {};
  const userToRoom = new Map<string, { roomId: string, player: any }>();

  io.on("connection", (socket) => {
    console.log("User connected:", socket.id);

    socket.on("join_room", (roomId) => {
      socket.join(roomId);
      console.log(`Socket ${socket.id} joined room ${roomId}`);
      if (rooms[roomId]) {
        socket.emit("game_state_update", rooms[roomId]);
      }
    });

    socket.on("update_game_state", ({ roomId, gameState }) => {
      rooms[roomId] = gameState;
      socket.to(roomId).emit("game_state_update", gameState);
    });
    
    socket.on("request_sync", (roomId) => {
        if (rooms[roomId]) {
            socket.emit("game_state_update", rooms[roomId]);
        }
    });

    socket.on("chat_message", ({ roomId, message }) => {
      socket.to(roomId).emit("chat_message", message);
    });

    socket.on("player_join", ({ roomId, player }) => {
      userToRoom.set(socket.id, { roomId, player });
      socket.to(roomId).emit("player_join", player);
    });

    socket.on("disconnect", () => {
      console.log("User disconnected:", socket.id);
      const data = userToRoom.get(socket.id);
      if (data) {
        socket.to(data.roomId).emit("player_leave", data.player);
        userToRoom.delete(socket.id);
      }
    });
  });

  // API routes FIRST
  app.get("/api/health", (req, res) => {
    res.json({ status: "ok" });
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*all', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  server.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
