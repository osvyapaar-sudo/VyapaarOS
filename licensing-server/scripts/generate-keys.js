const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const outDir = process.argv[2]
  ? path.resolve(process.argv[2])
  : path.join(process.cwd(), 'keys');

fs.mkdirSync(outDir, { recursive: true });

const keyPair = crypto.generateKeyPairSync('rsa', {
  modulusLength: 2048,
  publicKeyEncoding: { type: 'spki', format: 'pem' },
  privateKeyEncoding: { type: 'pkcs8', format: 'pem' }
});

const privatePath = path.join(outDir, 'license-private.pem');
const publicPath = path.join(outDir, 'license-public.pem');

fs.writeFileSync(privatePath, keyPair.privateKey, 'utf8');
fs.writeFileSync(publicPath, keyPair.publicKey, 'utf8');

console.log('Keys generated:');
console.log('Private:', privatePath);
console.log('Public :', publicPath);
console.log('Do not ship the private key.');
