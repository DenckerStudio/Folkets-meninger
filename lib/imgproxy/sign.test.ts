import assert from 'node:assert/strict';
import { signImgproxyPath } from '@/lib/imgproxy/sign';

// Vector from imgproxy docs (key/salt "secret"/"hello" in hex).
const keyHex = '736563726574';
const saltHex = '68656c6c6f';
const path =
  '/rs:fill:300:400:0/g:sm/aHR0cDovL2V4YW1wbGUuY29tL2ltYWdlcy9jdXJpb3NpdHkuanBn.png';

assert.equal(signImgproxyPath(path, keyHex, saltHex), 'gOB-w2GQGjvL6c9n1NkOvmzm7sPCIGVr2qacyzV2naY');

console.log('lib/imgproxy/sign.test.ts: ok');