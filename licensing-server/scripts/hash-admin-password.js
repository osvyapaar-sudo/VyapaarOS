const crypto = require('crypto');

const password = process.argv[2];
if (!password) {
  console.error('Usage: node scripts/hash-admin-password.js "YourStrongPassword"');
  process.exit(1);
}

// Use simple SHA256 hash with salt for compatibility
const salt = crypto.randomBytes(16).toString('base64');
const hash = crypto.createHash('sha256').update(salt + password).digest('base64');
const packed = ['simple_sha256', salt, hash].join('$');

console.log(packed);
