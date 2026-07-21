import { TextDecoder, TextEncoder } from 'node:util';
import 'whatwg-fetch';

Object.assign(globalThis, {
  TextDecoder,
  TextEncoder,
});
