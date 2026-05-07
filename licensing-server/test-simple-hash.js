const crypto = require('crypto');

const storedHash = 'simple_sha256$ZZKA1eQgypTxKZqAJhMTXw==$Z5neY1CJIwM5sr6BPOSWmN29J4jiLNZeu4+zIIo671o=';
const password = 'bharat21kwal';

const parts = storedHash.split('$');
const salt = parts[1];
const expected = parts[2];

const computed = crypto.createHash('sha256').update(salt + password).digest('base64');

console.log('Salt:', salt);
console.log('Expected:', expected);
console.log('Computed:', computed);
console.log('Match:', computed === expected);