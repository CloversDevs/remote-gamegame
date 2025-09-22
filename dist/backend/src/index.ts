/**
 * Node.js + TypeScript server (index.ts)
 *
 * Persistent storage: each user gets a folder under ./data
 *   ./data/{userId}/{key}.json
 *
 * Body size limit: JSON payloads up to **5 MB**
 *
 * Endpoints
 * =========
 *  POST   /api/data                 { userId: string, key: string, data: any }
 *  GET    /api/data/:userId/:key    Retrieve a file
 *  DELETE /api/data/:userId/:key    Remove a file
 *  GET    /api/data/:userId         List all keys for a user
 *  GET    /api/users                List all userIds
 *
 * NOTE: swap filesystem for a real DB in production.
 */

import express from 'express';
import cors from 'cors';
import path from 'path';
import { promises as fs } from 'fs';

const app = express();
const port = Number(process.env.PORT) || 3000;

app.use(cors());
// Accept up to 5 MB JSON bodies
app.use(express.json({ limit: '5mb' }));
// (Optional) If clients send urlencoded forms, bump that too
app.use(express.urlencoded({ limit: '5mb', extended: true }));

const DATA_DIR = path.resolve(__dirname, 'data');

/** Ensure directory exists. */
async function ensureDir(dir: string) {
  await fs.mkdir(dir, { recursive: true });
}

/** Sanitize key to safe filename. */
function sanitizeKey(key: string): string {
  return key.replace(/[^a-zA-Z0-9_-]/g, '_');
}

/** Build full path for a user's key file. */
function userFile(userId: string, key: string): string {
  return path.join(DATA_DIR, userId, `${sanitizeKey(key)}.json`);
}

/** ------------------------- Routes ------------------------- */

// POST /api/data — create/update file
app.post('/api/data', async (req, res) => {
  const { userId, key, data } = req.body as {
    userId?: string;
    key?: string;
    data: unknown;
  };

  if (!userId || !key) {
    return res.status(400).json({ error: 'userId and key are required' });
  }

  try {
    const userDir = path.join(DATA_DIR, userId);
    await ensureDir(userDir);
    const filePath = userFile(userId, key);
    await fs.writeFile(filePath, JSON.stringify(data, null, 2));
    return res.status(201).json({ message: 'Data stored', userId, key });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Unable to store data' });
  }
});

// GET /api/data/:userId/:key — retrieve file
app.get('/api/data/:userId/:key', async (req, res) => {
  const { userId, key } = req.params;
  const filePath = userFile(userId, key);

  try {
    const json = await fs.readFile(filePath, 'utf8');
    return res.json({ userId, key, data: JSON.parse(json) });
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === 'ENOENT') {
      return res.status(404).json({ error: 'No data found for this user/key' });
    }
    console.error(err);
    return res.status(500).json({ error: 'Unable to read data' });
  }
});

// DELETE /api/data/:userId/:key — delete file
app.delete('/api/data/:userId/:key', async (req, res) => {
  const { userId, key } = req.params;
  const filePath = userFile(userId, key);

  try {
    await fs.unlink(filePath);
    return res.json({ message: 'Data deleted', userId, key });
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === 'ENOENT') {
      return res.status(404).json({ error: 'No data found for this user/key' });
    }
    console.error(err);
    return res.status(500).json({ error: 'Unable to delete data' });
  }
});

// GET /api/data/:userId — list keys
app.get('/api/data/:userId', async (req, res) => {
  const { userId } = req.params;
  const dir = path.join(DATA_DIR, userId);

  try {
    const files = await fs.readdir(dir);
    const keys = files
      .filter((f) => f.endsWith('.json'))
      .map((f) => path.basename(f, '.json'));
    return res.json({ userId, keys });
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === 'ENOENT') {
      return res.status(404).json({ error: 'No data found for this user' });
    }
    console.error(err);
    return res.status(500).json({ error: 'Unable to list keys' });
  }
});

// GET /api/users — list all userIds
app.get('/api/users', async (_req, res) => {
  try {
    const items = await fs.readdir(DATA_DIR, { withFileTypes: true });
    const users = items
      .filter((d) => d.isDirectory())
      .map((d) => d.name);
    return res.json({ users });
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === 'ENOENT') {
      return res.json({ users: [] });
    }
    console.error(err);
    return res.status(500).json({ error: 'Unable to list users' });
  }
});



const PICTURES_DIR = path.resolve(__dirname, 'pictures');

/** Sanitize filename (allow dot for extensions). */
function sanitizeFilename(name: string): string {
  return name.replace(/[^a-zA-Z0-9._-]/g, '_');
}

async function exportImagesFromBackup(userId: string, backupKey: string) {
  const srcPath = userFile(userId, backupKey);
  const destDir = path.join(PICTURES_DIR, userId);

  try {
    const raw = await fs.readFile(srcPath, 'utf8');
    const payload = JSON.parse(raw) as Record<string, unknown>;

    if (!payload || typeof payload !== 'object') {
      console.warn(`[startup] Backup at ${srcPath} is not an object; skipping.`);
      return;
    }

    await ensureDir(destDir);

    let count = 0;
    for (const [name, value] of Object.entries(payload)) {
      if (typeof value !== 'string') continue;

      // Match data URLs like: data:image/png;base64,AAAA...
      const m = /^data:(image\/[a-zA-Z0-9.+-]+);base64,([a-zA-Z0-9+/=\s]+)$/.exec(value);
      if (!m) {
        console.warn(`[startup] "${name}" is not a base64 image data URL; skipping.`);
        continue;
      }
      const mime = m[1];
      const b64 = m[2].replace(/\s+/g, ''); // trim whitespace/newlines if any
      const buf = Buffer.from(b64, 'base64');

      // Decide extension
      let ext: string;
      switch (mime) {
        case 'image/png':
          ext = 'png';
          break;
        case 'image/jpeg':
        case 'image/jpg':
          ext = 'jpg';
          break;
        case 'image/webp':
          ext = 'webp';
          break;
        case 'image/gif':
          ext = 'gif';
          break;
        default:
          ext = mime.split('/')[1] || 'bin';
      }

      // If the key already contains an extension, keep it; otherwise add one.
      const filenameHasExt = /\.[a-zA-Z0-9]+$/.test(name);
      const filename = sanitizeFilename(filenameHasExt ? name : `${name}.${ext}`);

      await fs.writeFile(path.join(destDir, filename), buf);
      count++;
    }

    console.log(`[startup] Exported ${count} image(s) to ${destDir}`);
  } catch (err) {
    const code = (err as NodeJS.ErrnoException).code;
    if (code === 'ENOENT') {
      console.log(`[startup] No backup found at ${srcPath}; nothing to export.`);
      return;
    }
    console.error('[startup] Failed exporting images from backup:', err);
  }
}

// POST /api/data — create/update file
app.post('/api/export-images', async (req, res) => {
  const { userId, key } = req.body as {
    userId?: string;
    key?: string;
  };

  if (!userId || !key) {
    return res.status(400).json({ error: 'userId and key are required' });
  }
  await exportImagesFromBackup('defaultUser', 'key');
  return res.status(201).json({ message: 'Images Generated', userId, key });
});

/** Start server. */
ensureDir(DATA_DIR).then(async () => {

  // Export defaultUser's drawing board backup images on startup
  await exportImagesFromBackup('defaultUser', 'drawingBoard_backup');

  const host = '0.0.0.0'; 
  app.listen(port, () => {
    console.log(`Server running at http://${host}:${port}`);
  });
});

export default app;