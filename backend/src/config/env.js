import dotenv from 'dotenv';

dotenv.config();

const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: parseInt(process.env.PORT || '5000', 10),
  mongoUri: process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/dci_portal',
  jwtSecret: process.env.JWT_SECRET || 'dev-insecure-secret-change-me',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  corsOrigin: (process.env.CORS_ORIGIN || 'http://localhost:5273')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean),
  storageDir: process.env.STORAGE_DIR || 'uploads',
  publicBaseUrl: process.env.PUBLIC_BASE_URL || 'http://localhost:5000',
  // Local LLM (Ollama) for AI report generation — no external API key/cost.
  ollamaUrl: process.env.OLLAMA_URL || 'http://localhost:11434',
  ollamaModel: process.env.OLLAMA_MODEL || 'llama3.2',
  // Google Maps (server-side road-distance for geo-compliance). Optional —
  // the geo-compliance service falls back to haversine when this is unset.
  googleMapsApiKey: process.env.GOOGLE_MAPS_API_KEY || '',
};

export default env;
