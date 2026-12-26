import test from 'node:test';
import assert from 'node:assert/strict';
import { encodeNecHex, encodeSharp15Bit } from './irEncoder';

test('encodeSharp15Bit creates valid 38kHz Sharp double-frame pulse array', () => {
  const res = encodeSharp15Bit('0x01', '0x16', 1, 38000);
  assert.equal(res.protocol, 'sharp');
  assert.equal(res.frequencyHz, 38000);
  assert.equal(res.hexSummary, 'SHARP 0x01:0x16');
  // 15 bits + stop = 32 entries per frame, 2 frames = 64 entries
  assert.equal(res.pattern.length, 64);
  assert.ok(res.pattern.every((n) => n > 0));
});

test('encodeNecHex creates valid 38kHz NEC leader + 32 bits + stop pulse array', () => {
  const res = encodeNecHex('0x40BF48B7', 1, 38000);
  assert.equal(res.protocol, 'nec');
  assert.equal(res.frequencyHz, 38000);
  assert.equal(res.pattern[0], 9000);
  assert.equal(res.pattern[1], 4500);
  // leader (2) + 32 bits (64) + stop (2) = 68 entries
  assert.equal(res.pattern.length, 68);
  assert.equal(res.hexSummary, 'NEC 0x40BF48B7');
});
