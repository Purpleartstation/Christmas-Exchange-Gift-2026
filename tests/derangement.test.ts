import assert from 'node:assert/strict';
import {
  generateDerangement,
  sealAssignment,
  unsealAssignment,
  verifyDerangementInvariants,
  type EligibleParticipant,
} from '../server/assignmentEngine.ts';

function makeParticipants(count: number): EligibleParticipant[] {
  return Array.from({ length: count }, (_, i) => ({
    userId: `user_${i + 1}`,
    fullName: `Participant ${i + 1}`,
    anonymousName: `ElfCodename${i + 1}`,
    wishlist: [`Gift idea A for ${i + 1}`, `Gift idea B for ${i + 1}`],
  }));
}

const TEST_SIZES = [2, 3, 5, 10, 20];

for (const n of TEST_SIZES) {
  const participants = makeParticipants(n);
  // Run 50 randomized trials per size to ensure statistical reliability
  for (let trial = 0; trial < 50; trial++) {
    const pairs = generateDerangement(participants);
    verifyDerangementInvariants(participants, pairs);

    assert.equal(pairs.length, n, `Expected ${n} assignments`);
    const recipientSet = new Set<string>();
    const giverSet = new Set<string>();

    for (const pair of pairs) {
      assert.notEqual(
        pair.giver.userId,
        pair.recipient.userId,
        `Self-assignment on N=${n}, trial=${trial}`
      );
      giverSet.add(pair.giver.userId);
      recipientSet.add(pair.recipient.userId);
    }

    assert.equal(giverSet.size, n, `Every participant must give once (N=${n})`);
    assert.equal(recipientSet.size, n, `Every participant must receive once (N=${n})`);
  }
  console.log(`PASS: Verified 50 trials for N=${n} participants.`);
}

// Verify N < 2 throws
assert.throws(() => generateDerangement(makeParticipants(1)), /At least 2/);
assert.throws(() => generateDerangement([]), /At least 2/);
console.log('PASS: Rejects fewer than 2 participants.');

// Verify AES-256-GCM sealing & context tampering protection
const sealed = sealAssignment({
  eventId: 'christmas-exchange-2026',
  giverId: 'user_1',
  giverName: 'Participant 1',
  recipientId: 'user_2',
  recipientName: 'Participant 2',
  recipientAnonymousName: 'FrostyPine22',
  recipientWishlist: ['Coffee tumbler'],
});

const unsealed = unsealAssignment(sealed, 'christmas-exchange-2026', 'user_1');
assert.equal(unsealed.recipientId, 'user_2');
assert.equal(unsealed.recipientName, 'Participant 2');
assert.equal(unsealed.recipientAnonymousName, 'FrostyPine22');

assert.throws(
  () => unsealAssignment(sealed, 'christmas-exchange-2026', 'user_2'),
  'Wrong giverId must fail GCM authentication'
);
console.log('PASS: Sealed assignment encryption and anti-tamper AAD check passed.');
