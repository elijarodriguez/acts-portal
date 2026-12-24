'use strict';

const fs = require('fs');
const path = require('path');

function createStorage(root = path.join(__dirname, 'media')) {
  return {
    exists(videoKey) {
      return Boolean(videoKey) && fs.existsSync(path.join(root, videoKey));
    },
    localPath(videoKey) {
      if (!this.exists(videoKey)) return null;
      return path.join(root, videoKey);
    }
  };
}

module.exports = { createStorage };
