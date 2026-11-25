import express from 'express';
import cors from 'cors';
import path from 'node:path';
import dgram from 'node:dgram';
import os from 'node:os';
import { config } from './config.js';
import { db, initializeDatabase } from './db.js';
import { seedDatabase } from './seed-data.js';
import authRoutes from './routes/auth.js';
import reportRoutes from './routes/reports.js';
import { uploadDirectory } from './middleware/upload.js';

const app = express();
// Tailscale Funnel terminates HTTPS before proxying to this local Express app.
// Trust its forwarded protocol so generated update links stay HTTPS.
app.set('trust proxy', true);
const discoveryPort = 30303;
const discoveryMessage = 'CAMPUSFIX_DISCOVER_V1';
const releaseDirectory = path.resolve('../android/app/build/outputs/apk/debug');
const configuredOrigins = config.clientOrigin.split(',').map((origin) => origin.trim());
const localNetworkOrigin = /^http:\/\/(localhost|127\.0\.0\.1|192\.168\.\d{1,3}\.\d{1,3}|10\.\d{1,3}\.\d{1,3}\.\d{1,3}|172\.(1[6-9]|2\d|3[0-1])\.\d{1,3}\.\d{1,3})(?::\d+)?$/;
app.use(cors({
  origin(origin, callback) {
    if (!origin || configuredOrigins.includes(origin) || localNetworkOrigin.test(origin)) return callback(null, true);
    return callback(null, false);
  },
  credentials: true,
}));
app.use(express.json({ limit: '1mb' }));
app.use('/uploads', express.static(uploadDirectory));
app.get('/releases/app-debug.apk', (_req, res, next) => {
  res.download(path.join(releaseDirectory, 'app-debug.apk'), 'CampusFix-update.apk', (error) => {
    if (error && !res.headersSent) next(error);
  });
});
app.use('/releases', express.static(releaseDirectory));

app.get('/api/health', async (_req, res, next) => {
  try { db.prepare('SELECT 1').get(); res.json({ ok: true, service: 'CampusFix API', database: 'sqlite' }); } catch (error) { next(error); }
});

app.get('/api/app-update', (req, res) => {
  const { versionCode, versionName, apkUrl } = config.update;
  const requestHost = req.get('host');
  const currentLanApkUrl = requestHost ? `${req.protocol}://${requestHost}/releases/app-debug.apk` : apkUrl || null;
  return res.json({ ok: true, version_code: versionCode, version_name: versionName, apk_url: currentLanApkUrl });
});

app.use('/api/auth', authRoutes);
app.use('/api/reports', reportRoutes);
app.use((error, _req, res, _next) => {
  if (error.code === 'LIMIT_FILE_SIZE') return res.status(413).json({ ok: false, message: 'Images must be 5 MB or smaller.' });
  console.error(error);
  return res.status(500).json({ ok: false, message: 'An unexpected server error occurred.' });
});

function isPrivateIpv4(address) {
  return /^(192\.168\.|10\.|172\.(1[6-9]|2\d|3[0-1])\.)/.test(address);
}

function serverAddressFor(clientAddress) {
  const clientPrefix = clientAddress.split('.').slice(0, 3).join('.');
  const addresses = Object.values(os.networkInterfaces()).flat().filter((network) => network && network.family === 'IPv4' && !network.internal && isPrivateIpv4(network.address));
  return addresses.find((network) => network.address.startsWith(`${clientPrefix}.`))?.address || addresses[0]?.address || null;
}

function startLocalDiscovery() {
  const discovery = dgram.createSocket('udp4');
  discovery.on('message', (message, remote) => {
    if (message.toString('utf8') !== discoveryMessage) return;
    const address = serverAddressFor(remote.address);
    if (!address) return;
    const reply = Buffer.from(JSON.stringify({ ok: true, service: 'CampusFix', serverUrl: `http://${address}:${config.port}` }));
    discovery.send(reply, remote.port, remote.address);
  });
  discovery.on('error', (error) => console.error('CampusFix LAN discovery error:', error.message));
  discovery.bind(discoveryPort, '0.0.0.0', () => console.log(`CampusFix LAN discovery listening on UDP port ${discoveryPort}`));
}

try {
  initializeDatabase();
  await seedDatabase();
  db.prepare('SELECT 1').get();
  app.listen(config.port, '0.0.0.0', () => console.log(`CampusFix API listening on all LAN interfaces at port ${config.port}`));
  startLocalDiscovery();
} catch (error) {
  console.error('Could not initialize the SQLite database.', error.message);
  process.exit(1);
}
