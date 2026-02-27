import express from "express";
import { createServer as createViteServer } from "vite";
import cors from "cors";
import Database from "better-sqlite3";
import multer from "multer";
import { v4 as uuidv4 } from "uuid";
import * as XLSX from "xlsx";
import fs from "fs";
import path from "path";
import { GoogleGenAI } from "@google/genai";

// Initialize Database
const db = new Database("evaluator.db");
db.pragma("journal_mode = WAL");

// Initialize Tables
db.exec(`
  CREATE TABLE IF NOT EXISTS agent_config (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    endpoint TEXT,
    apiKey TEXT,
    model TEXT,
    temperature REAL,
    topK INTEGER,
    topP REAL
  );

  CREATE TABLE IF NOT EXISTS datasets (
    id TEXT PRIMARY KEY,
    name TEXT,
    createdAt TEXT,
    rowCount INTEGER
  );

  CREATE TABLE IF NOT EXISTS dataset_rows (
    id TEXT PRIMARY KEY,
    datasetId TEXT,
    input TEXT,
    expectedOutput TEXT,
    FOREIGN KEY(datasetId) REFERENCES datasets(id) ON DELETE CASCADE
  );
  
  CREATE TABLE IF NOT EXISTS test_results (
    id TEXT PRIMARY KEY,
    timestamp TEXT,
    totalRequests INTEGER,
    successRequests INTEGER,
    failedRequests INTEGER,
    avgLatency REAL,
    avgQualityScore REAL
  );
`);

// Ensure upload directory exists
const UPLOAD_DIR = path.join(process.cwd(), "uploads");
if (!fs.existsSync(UPLOAD_DIR)) {
  fs.mkdirSync(UPLOAD_DIR);
}

const upload = multer({ dest: UPLOAD_DIR });

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(cors());
  app.use(express.json());

  // --- API Routes ---

  // 1. Agent Configuration
  app.get("/api/config", (req, res) => {
    const stmt = db.prepare("SELECT * FROM agent_config WHERE id = 1");
    const config = stmt.get();
    res.json(config || {});
  });

  app.post("/api/config", (req, res) => {
    const { endpoint, apiKey, model, temperature, topK, topP } = req.body;
    const stmt = db.prepare(`
      INSERT OR REPLACE INTO agent_config (id, endpoint, apiKey, model, temperature, topK, topP)
      VALUES (1, @endpoint, @apiKey, @model, @temperature, @topK, @topP)
    `);
    stmt.run({ endpoint, apiKey, model, temperature, topK, topP });
    res.json({ success: true });
  });

  // 2. Health Check (Proxy)
  app.post("/api/health-check", async (req, res) => {
    const { endpoint, apiKey, model } = req.body;
    
    try {
      const startTime = Date.now();
      
      // If it's a Gemini endpoint, we might need specific handling, 
      // but for a generic agent, we'll assume a standard POST structure 
      // or try to use the GoogleGenAI SDK if it's a direct Gemini call.
      
      // However, the requirement implies connecting to an "Internal LLM Agent".
      // We will try a generic fetch first.
      
      const response = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${apiKey}`,
          "x-goog-api-key": apiKey // Try both common headers
        },
        body: JSON.stringify({
          prompt: "Hello",
          messages: [{ role: "user", content: "Hello" }] // Common formats
        })
      });

      const endTime = Date.now();
      const latency = endTime - startTime;

      if (response.ok) {
        res.json({ status: "ok", latency, code: response.status });
      } else {
        res.json({ status: "error", latency, code: response.status, message: response.statusText });
      }
    } catch (error: any) {
      res.json({ status: "error", latency: 0, message: error.message });
    }
  });

  // 3. Dataset Management
  app.get("/api/datasets", (req, res) => {
    const stmt = db.prepare("SELECT * FROM datasets ORDER BY createdAt DESC");
    res.json(stmt.all());
  });

  app.post("/api/datasets/upload", upload.single("file"), (req, res) => {
    if (!req.file) return res.status(400).json({ error: "No file uploaded" });

    try {
      const workbook = XLSX.readFile(req.file.path);
      const sheetName = workbook.SheetNames[0];
      const sheet = workbook.Sheets[sheetName];
      const data = XLSX.utils.sheet_to_json(sheet);

      const datasetId = uuidv4();
      const name = req.file.originalname;
      const timestamp = new Date().toISOString();

      const insertDataset = db.prepare("INSERT INTO datasets (id, name, createdAt, rowCount) VALUES (?, ?, ?, ?)");
      const insertRow = db.prepare("INSERT INTO dataset_rows (id, datasetId, input, expectedOutput) VALUES (?, ?, ?, ?)");

      const transaction = db.transaction(() => {
        insertDataset.run(datasetId, name, timestamp, data.length);
        for (const row of data as any[]) {
          // Try to map common column names
          const input = row["Input"] || row["input"] || row["Question"] || row["question"] || JSON.stringify(row);
          const output = row["Expected Output"] || row["expected output"] || row["Answer"] || row["answer"] || "";
          insertRow.run(uuidv4(), datasetId, String(input), String(output));
        }
      });

      transaction();
      
      // Cleanup file
      fs.unlinkSync(req.file.path);

      res.json({ success: true, datasetId });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.get("/api/datasets/:id", (req, res) => {
    const dataset = db.prepare("SELECT * FROM datasets WHERE id = ?").get(req.params.id);
    const rows = db.prepare("SELECT * FROM dataset_rows WHERE datasetId = ?").all(req.params.id);
    res.json({ ...dataset, rows });
  });
  
  app.delete("/api/datasets/:id", (req, res) => {
    db.prepare("DELETE FROM datasets WHERE id = ?").run(req.params.id);
    res.json({ success: true });
  });
  
  app.put("/api/datasets/:id/rows", (req, res) => {
    const { rows } = req.body; // Expects array of { id, input, expectedOutput }
    const updateRow = db.prepare("UPDATE dataset_rows SET input = ?, expectedOutput = ? WHERE id = ?");
    
    const transaction = db.transaction(() => {
      for (const row of rows) {
        updateRow.run(row.input, row.expectedOutput, row.id);
      }
    });
    
    transaction();
    res.json({ success: true });
  });

  // 4. Load Testing (In-Memory State for simplicity in this demo)
  let activeTest: any = null;
  let testStats = {
    running: false,
    rps: 0,
    failures: 0,
    latency: 0,
    totalRequests: 0,
    qualityScore: 0,
    history: [] as any[]
  };

  // Helper to evaluate quality using Gemini
  async function evaluateQuality(input: string, actual: string, expected: string) {
    if (!process.env.GEMINI_API_KEY) return 0.5; // Default if no key
    
    try {
      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
      
      const prompt = `
        Evaluate the quality of the AI response based on the ground truth.
        
        User Input: ${input}
        Ground Truth: ${expected}
        AI Response: ${actual}
        
        Rate the response on a scale of 0.0 to 1.0 based on:
        - Accuracy (0.7 weight)
        - Relevance (0.3 weight)
        
        Return ONLY the numeric score (e.g., 0.85).
      `;
      
      const result = await ai.models.generateContent({
        model: "gemini-2.5-flash",
        contents: prompt
      });
      const text = result.text;
      const score = text ? parseFloat(text.trim()) : 0;
      return isNaN(score) ? 0 : score;
    } catch (e) {
      console.error("Eval error", e);
      return 0;
    }
  }

  app.post("/api/test/start", async (req, res) => {
    if (activeTest) return res.status(400).json({ error: "Test already running" });
    
    const { datasetId, totalUsers, spawnRate, useEvaluator } = req.body;
    const config = db.prepare("SELECT * FROM agent_config WHERE id = 1").get() as any;
    const rows = db.prepare("SELECT * FROM dataset_rows WHERE datasetId = ?").all(datasetId) as any[];
    
    if (!config || !rows.length) return res.status(400).json({ error: "Missing config or dataset" });

    testStats = {
      running: true,
      rps: 0,
      failures: 0,
      latency: 0,
      totalRequests: 0,
      qualityScore: 0,
      history: []
    };

    // Start the load test loop
    // This is a simplified simulation of Locust
    let activeUsers = 0;
    let requestQueue: any[] = [];
    
    activeTest = setInterval(async () => {
      // Spawn users
      if (activeUsers < totalUsers) {
        activeUsers = Math.min(activeUsers + spawnRate, totalUsers);
      }
      
      // Generate requests based on active users
      // In a real loop, we'd have persistent workers. Here we simulate RPS based on user count.
      // Let's assume 1 user = 1 request per second roughly for simulation
      const requestsThisTick = activeUsers; 
      
      let tickLatencySum = 0;
      let tickFailures = 0;
      let tickQualitySum = 0;
      let tickQualityCount = 0;
      
      const promises = [];
      
      for (let i = 0; i < requestsThisTick; i++) {
        const row = rows[Math.floor(Math.random() * rows.length)];
        
        promises.push((async () => {
           const start = Date.now();
           try {
             // Real request to agent
             const response = await fetch(config.endpoint, {
                method: "POST",
                headers: {
                  "Content-Type": "application/json",
                  "Authorization": `Bearer ${config.apiKey}`,
                  "x-goog-api-key": config.apiKey
                },
                body: JSON.stringify({
                  prompt: row.input,
                  // Add other params from config
                  temperature: config.temperature,
                  topK: config.topK,
                  topP: config.topP
                })
             });
             
             const duration = Date.now() - start;
             tickLatencySum += duration;
             
             if (!response.ok) tickFailures++;
             
             // Evaluate quality (sample 10% to save tokens/time)
             if (useEvaluator && Math.random() < 0.1 && response.ok) {
               const data = await response.json();
               const actualOutput = data.text || data.response || data.content || JSON.stringify(data);
               const score = await evaluateQuality(row.input, actualOutput, row.expectedOutput);
               tickQualitySum += score;
               tickQualityCount++;
             }
             
           } catch (e) {
             tickFailures++;
           }
        })());
      }
      
      await Promise.all(promises);
      
      // Update stats
      testStats.totalRequests += requestsThisTick;
      testStats.failures += tickFailures;
      testStats.rps = requestsThisTick;
      testStats.latency = requestsThisTick > 0 ? tickLatencySum / requestsThisTick : 0;
      
      if (tickQualityCount > 0) {
        // Moving average for quality
        const currentAvg = testStats.qualityScore || 0;
        const tickAvg = tickQualitySum / tickQualityCount;
        testStats.qualityScore = (currentAvg * 0.9) + (tickAvg * 0.1); // Smooth it
      }
      
      testStats.history.push({
        timestamp: new Date().toISOString(),
        rps: testStats.rps,
        latency: testStats.latency,
        failures: tickFailures,
        quality: testStats.qualityScore
      });
      
      // Keep history manageable
      if (testStats.history.length > 60) testStats.history.shift();
      
    }, 1000); // 1 second tick
    
    res.json({ success: true });
  });

  app.post("/api/test/stop", (req, res) => {
    if (activeTest) {
      clearInterval(activeTest);
      activeTest = null;
      testStats.running = false;
    }
    res.json({ success: true });
  });

  app.get("/api/test/stats", (req, res) => {
    res.json(testStats);
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
