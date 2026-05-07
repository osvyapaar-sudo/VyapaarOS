const crypto = require('crypto');

// Test with a known salt and password
const testSalt = 'AAAAAAAAAAAAAAAAAAAAAA=='; // 16 null bytes in base64
const testPassword = 'test';

const computed = crypto.pbkdf2Sync(testPassword, Buffer.from(testSalt, 'base64'), 210000, 32, 'sha256').toString('base64');
console.log('Computed:', computed);

// Now test with the exact same salt
const computed2 = crypto.pbkdf2Sync(testPassword, Buffer.from(testSalt, 'base64'), 210000, 32, 'sha256').toString('base64');
console.log('Computed2:', computed2);
console.log('Match:', computed === computed2);

// Test with the hash script's salt format
const hashScriptSalt = 'p/qKhtOeIAA5c+a4bPFkBA==';
const hashScriptHash = '0JPO8qOJZ5yiQffm/KwoMwyUwwxpNcQoDrwZ19ORFiU=';

const verify1 = crypto.pbkdf2Sync('bharat21kwal', Buffer.from(hashScriptSalt, 'base64'), 210000, 32, 'sha256').toString('base64');
console.log('Verify1:', verify1);
console.log('Match1:', verify1 === hashScriptHash);

// Let's also check what the script outputs
const salt = crypto.randomBytes(16).toString('base64');
console.log('Script salt:', salt);
const hash = crypto.pbkdf2Sync('bharat21kwal', Buffer.from(salt, 'base64'), 210000, 32, 'sha256').toString('base64');
console.log('Script hash:', hash);

// Verify immediately
const verify2 = crypto.pbkdf2Sync('bharat21kwal', Buffer.from(salt, 'base64'), 210000, 32, 'sha256').toString('base64');
console.log('Verify2:', verify2);
console.log('Match2:', hash === verify2);