'use strict';

const fs = require('fs');
const path = require('path');
const config = require('./config');

function createStorage(root = path.join(__dirname, 'media'), options = {}) {
  // Tests and local SQLite development must remain deterministic even when a
  // developer has production Supabase variables in their local .env file.
  if (!options.forceLocal && process.env.NODE_ENV === 'production' && config.supabaseUrl && config.supabaseSecretKey) return createSupabaseStorage();
  return {
    kind: 'local',
    exists(videoKey) {
      return Boolean(videoKey) && fs.existsSync(path.join(root, videoKey));
    },
    localPath(videoKey) {
      if (!this.exists(videoKey)) return null;
      return path.join(root, videoKey);
    },
    async getPlaybackUrl(videoKey, sessionNumber) {
      return this.exists(videoKey) ? `/course/video?session=${encodeURIComponent(sessionNumber)}` : null;
    },
    async getDownloadUrl(videoKey, sessionNumber) {
      return this.exists(videoKey) ? `/course/download?session=${encodeURIComponent(sessionNumber)}` : null;
    }
  };
}

function createSupabaseStorage() {
  const endpoint = `${config.supabaseUrl}/storage/v1/object/sign/${encodeURIComponent(config.supabaseVideoBucket)}`;
  const signedUrl = async (videoKey, expiresIn) => {
    const response = await fetch(`${endpoint}/${videoKey.split('/').map(encodeURIComponent).join('/')}`, {
      method: 'POST',
      headers: { apikey: config.supabaseSecretKey, 'Content-Type': 'application/json' },
      body: JSON.stringify({ expiresIn })
    });
    if (!response.ok) {
      const detail = (await response.text()).slice(0, 300);
      throw new Error(`Supabase Storage signing failed: ${response.status} ${detail}`);
    }
    const data = await response.json();
    const relative = data.signedURL || data.signedUrl;
    return relative && relative.startsWith('http') ? relative : `${config.supabaseUrl}${relative}`;
  };
  return {
    kind: 'supabase',
    exists: videoKey => Boolean(videoKey),
    localPath: () => null,
    getPlaybackUrl: videoKey => signedUrl(videoKey, 600),
    getDownloadUrl: videoKey => signedUrl(videoKey, 600)
  };
}

module.exports = { createStorage };
