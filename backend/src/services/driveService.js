import { google } from 'googleapis';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DATA_DIR = path.join(__dirname, '../data');
const DRIVE_AUTH_FILE = path.join(DATA_DIR, 'drive_auth.json');
const SOCIALHUB_ROOT = path.resolve(__dirname, '../../..');

export const DEFAULT_DRIVE_FOLDER_ID = '1T2pcMZODd3rpphyG7d5CrTBh8O4vOweV';

export const CHANNEL_FOLDERS = [
  { dir: 'onisbankai', label: 'Onis Bankai' },
  { dir: 'kaizorespawn', label: 'Kaizo Respawn' },
  { dir: 'vutrutoigian', label: 'Vũ Trụ Tối Giản' },
  { dir: 'suthuccuocsong', label: 'Sự Thực Cuộc Sống' },
  { dir: 'toibiet1chut', label: 'Tôi Biết 1 Chút' },
  { dir: 'ngoquanhthegioi', label: 'Ngó Quanh Thế Giới' },
  { dir: 'baotintuc', label: 'Báo Tin Tức' },
];

const ALLOWED_EXTS = new Set(['.mp4', '.jpg', '.jpeg', '.png', '.md']);
const SKIP_DIRS = new Set(['_work', '_raw', 'node_modules', '.git']);

function getOAuth2Client() {
  const clientId = process.env.DRIVE_CLIENT_ID || process.env.YOUTUBE_CLIENT_ID;
  const clientSecret = process.env.DRIVE_CLIENT_SECRET || process.env.YOUTUBE_CLIENT_SECRET;
  const redirectUri = process.env.YOUTUBE_REDIRECT_URI || 'http://localhost:5000/api/auth/youtube/callback';
  if (!clientId || !clientSecret) {
    throw new Error('Chưa cấu hình DRIVE_CLIENT_ID hoặc DRIVE_CLIENT_SECRET trong .env');
  }
  return new google.auth.OAuth2(clientId, clientSecret, redirectUri);
}

function readDriveAuth() {
  try {
    if (fs.existsSync(DRIVE_AUTH_FILE)) {
      return JSON.parse(fs.readFileSync(DRIVE_AUTH_FILE, 'utf8'));
    }
  } catch {}
  return null;
}

function saveDriveAuth(data) {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(DRIVE_AUTH_FILE, JSON.stringify(data, null, 2), 'utf8');
}

export function getDriveAuthUrl() {
  const oauth2Client = getOAuth2Client();
  return oauth2Client.generateAuthUrl({
    access_type: 'offline',
    prompt: 'consent',
    scope: ['https://www.googleapis.com/auth/drive'],
    state: 'drive',
  });
}

export async function handleDriveCallback(code) {
  const oauth2Client = getOAuth2Client();
  const { tokens } = await oauth2Client.getToken(code);
  oauth2Client.setCredentials(tokens);

  const drive = google.drive({ version: 'v3', auth: oauth2Client });
  const about = await drive.about.get({ fields: 'user(displayName,emailAddress)' });
  const existing = readDriveAuth() || {};

  const saved = {
    tokens: { ...existing.tokens, ...tokens },
    user: about.data.user || null,
    rootFolderId: existing.rootFolderId || DEFAULT_DRIVE_FOLDER_ID,
    connectedAt: new Date().toISOString(),
  };
  saveDriveAuth(saved);
  return saved;
}

export function getDriveStatus() {
  const auth = readDriveAuth();
  const rootFolderId = auth?.rootFolderId || DEFAULT_DRIVE_FOLDER_ID;
  return {
    connected: Boolean(auth?.tokens?.refresh_token || auth?.tokens?.access_token),
    user: auth?.user || null,
    rootFolderId,
    folderUrl: `https://drive.google.com/drive/folders/${rootFolderId}`,
    channels: CHANNEL_FOLDERS,
  };
}

function getAuthedDrive() {
  const auth = readDriveAuth();
  if (!auth?.tokens) {
    throw new Error('Chưa kết nối Google Drive. Vui lòng bấm "Kết nối Google Drive" trước.');
  }
  const client = getOAuth2Client();
  client.setCredentials(auth.tokens);
  client.on('tokens', (newTokens) => {
    const cur = readDriveAuth() || {};
    saveDriveAuth({ ...cur, tokens: { ...cur.tokens, ...newTokens } });
  });
  return { drive: google.drive({ version: 'v3', auth: client }), rootFolderId: auth.rootFolderId || DEFAULT_DRIVE_FOLDER_ID };
}

async function ensureFolder(drive, parentId, name) {
  const escaped = name.replace(/'/g, "\\'");
  const q = `'${parentId}' in parents and name='${escaped}' and mimeType='application/vnd.google-apps.folder' and trashed=false`;
  const res = await drive.files.list({ q, fields: 'files(id, name)', pageSize: 5 });
  if (res.data.files?.length > 0) return res.data.files[0].id;

  const created = await drive.files.create({
    requestBody: {
      name,
      mimeType: 'application/vnd.google-apps.folder',
      parents: [parentId],
    },
    fields: 'id',
  });
  return created.data.id;
}

async function listFolderFiles(drive, folderId) {
  const map = new Map();
  let pageToken;
  do {
    const res = await drive.files.list({
      q: `'${folderId}' in parents and trashed=false`,
      fields: 'nextPageToken, files(id, name, size)',
      pageSize: 200,
      pageToken,
    });
    for (const f of res.data.files || []) {
      map.set(f.name, { id: f.id, size: Number(f.size || 0) });
    }
    pageToken = res.data.nextPageToken;
  } while (pageToken);
  return map;
}

function getMimeType(fileName) {
  const ext = path.extname(fileName).toLowerCase();
  if (ext === '.mp4') return 'video/mp4';
  if (ext === '.jpg' || ext === '.jpeg') return 'image/jpeg';
  if (ext === '.png') return 'image/png';
  if (ext === '.md') return 'text/markdown';
  return 'application/octet-stream';
}

function shouldSyncFile(name) {
  const lower = name.toLowerCase();
  if (lower.startsWith('raw_') || lower.startsWith('_')) return false;
  return ALLOWED_EXTS.has(path.extname(lower));
}

export async function syncChannelsToDrive({ rootFolderId, channels } = {}) {
  const { drive, rootFolderId: defaultRoot } = getAuthedDrive();
  const targetRoot = (rootFolderId || defaultRoot || DEFAULT_DRIVE_FOLDER_ID).trim();

  // Persist custom folder id if changed
  const curAuth = readDriveAuth();
  if (curAuth && targetRoot !== curAuth.rootFolderId) {
    saveDriveAuth({ ...curAuth, rootFolderId: targetRoot });
  }

  const selected = Array.isArray(channels) && channels.length > 0
    ? CHANNEL_FOLDERS.filter((c) => channels.includes(c.dir))
    : CHANNEL_FOLDERS;

  const summary = { uploaded: 0, skipped: 0, errors: [], details: [], folderUrl: `https://drive.google.com/drive/folders/${targetRoot}` };

  for (const ch of selected) {
    const localChDir = path.join(SOCIALHUB_ROOT, ch.dir);
    if (!fs.existsSync(localChDir)) continue;

    const driveChId = await ensureFolder(drive, targetRoot, ch.label);
    const entries = fs.readdirSync(localChDir, { withFileTypes: true });

    for (const ent of entries) {
      if (!ent.isDirectory() || SKIP_DIRS.has(ent.name)) continue;
      const isSetupOrEp = ent.name === 'setup' || /^\d{4}-\d{2}-\d{2}|^day\d+/i.test(ent.name);
      if (!isSetupOrEp) continue;

      const localSubDir = path.join(localChDir, ent.name);
      const files = fs.readdirSync(localSubDir, { withFileTypes: true })
        .filter((f) => f.isFile() && shouldSyncFile(f.name));
      if (files.length === 0) continue;

      const driveSubId = await ensureFolder(drive, driveChId, ent.name);
      const existingMap = await listFolderFiles(drive, driveSubId);

      for (const f of files) {
        const fullPath = path.join(localSubDir, f.name);
        const stat = fs.statSync(fullPath);
        const existing = existingMap.get(f.name);
        if (existing && existing.size === stat.size) {
          summary.skipped += 1;
          continue;
        }
        try {
          const media = {
            mimeType: getMimeType(f.name),
            body: fs.createReadStream(fullPath),
          };
          if (existing) {
            await drive.files.update({ fileId: existing.id, media, fields: 'id' });
          } else {
            await drive.files.create({
              requestBody: { name: f.name, parents: [driveSubId] },
              media,
              fields: 'id',
            });
          }
          summary.uploaded += 1;
          summary.details.push(`${ch.label}/${ent.name}/${f.name}`);
        } catch (err) {
          summary.errors.push(`${ch.label}/${ent.name}/${f.name}: ${err.message}`);
        }
      }
    }
  }

  return summary;
}
