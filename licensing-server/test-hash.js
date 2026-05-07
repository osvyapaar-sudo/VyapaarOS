const crypto = require('crypto');

const storedHash = 'pbkdf2_sha256$210000$wpgG/Lx+5zADMQzNc13r6g==$euaUSqyPh2s9wnS/VDNqnny2woHvdHPH3kZ06yliREo=';
const password = 'bharat21kwal';

const parts = storedHash.split('$');
console.log('Parts:', parts);

const salt = parts[2];
const expected = parts[3];

const computed = crypto.pbkdf2Sync(password, Buffer.from(salt, 'base64'), 210000, 32, 'sha256').toString('base64');

console.log('Salt:', salt);
console.log('Expected:', expected);
console.log('Computed:', computed);
console.log('Match:', computed === expected);