import express, { NextFunction, Request, Response } from "express";
import cors from "cors";
import { config } from "./config";
import { connectDb } from "./db";
import { addClient, startHeartbeat } from "./events";
import { HttpError, verifyToken } from "./middleware/auth";
import auth from "./routes/auth";
import cars from "./routes/cars";
import parts from "./routes/parts";
import posts from "./routes/posts";
import reviews from "./routes/reviews";
import users from "./routes/users";

const app = express();
app.use(cors({ origin: config.clientOrigins }));
app.use(express.json({ limit: "100kb" }));

app.get("/api/health", (_req, res) => res.json({ ok: true }));
app.use("/api/auth", auth);
app.use("/api/cars", cars);
app.use("/api/parts", parts);
app.use("/api/posts", posts);
app.use("/api/reviews", reviews);
app.use("/api/users", users);

// Real-time stream. EventSource can't set headers, so the token travels in the query string.
app.get("/api/events", (req, res) => {
  const userId = verifyToken(String(req.query.token ?? ""));
  if (!userId) return res.status(401).end();
  res.writeHead(200, {
    "Content-Type": "text/event-stream", "Cache-Control": "no-cache, no-transform",
    Connection: "keep-alive", "X-Accel-Buffering": "no",
  });
  res.write("retry: 3000\n\n");
  addClient(userId, res);
});

app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  if (err instanceof HttpError) return res.status(err.status).json({ error: err.message });
  if ((err as any)?.name === "CastError") return res.status(400).json({ error: "Invalid id." });
  console.error(err);
  res.status(500).json({ error: "Something went wrong on our side. Please try again." });
});

connectDb()
  .then(() => {
    startHeartbeat();
    app.listen(config.port, () => console.log(`API listening on http://localhost:${config.port}`));
  })
  .catch((e) => { console.error("Failed to start:", e.message); process.exit(1); });
