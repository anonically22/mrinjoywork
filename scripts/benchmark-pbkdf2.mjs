import { hashPassword, verifyPassword } from '../src/lib/auth.js';

async function main() {
  const samplePassword = 'CorrectHorseBatteryStaple!2026';
  const stored = await hashPassword(samplePassword);

  // Warmup
  await verifyPassword(samplePassword, stored);

  const runs = 10;
  const times = [];
  for (let i = 0; i < runs; i++) {
    const start = performance.now();
    const ok = await verifyPassword(samplePassword, stored);
    const elapsed = performance.now() - start;
    if (!ok) throw new Error('Verification unexpectedly failed');
    times.push(elapsed);
  }

  const min = Math.min(...times);
  const max = Math.max(...times);
  const avg = times.reduce((a, b) => a + b, 0) / times.length;

  console.log(`PBKDF2-SHA256 (100,000 iterations) over ${runs} runs:`);
  console.log(`  min: ${min.toFixed(2)} ms`);
  console.log(`  avg: ${avg.toFixed(2)} ms`);
  console.log(`  max: ${max.toFixed(2)} ms`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
