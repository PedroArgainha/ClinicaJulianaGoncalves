// Run locally; paste into the server .env and never commit the private key.
import {createECDH} from 'node:crypto';
const key=createECDH('prime256v1');key.generateKeys();
console.log('PUSH_VAPID_PUBLIC_KEY='+key.getPublicKey().toString('base64url'));
const scalar=Buffer.alloc(32),privateKey=key.getPrivateKey();privateKey.copy(scalar,32-privateKey.length);
console.log('PUSH_VAPID_PRIVATE_KEY='+scalar.toString('base64url'));
