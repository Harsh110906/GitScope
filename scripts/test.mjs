// Runs the test suite through Vite, so tests load code the same way the app does.
import { createServer } from 'vite';

const server = await createServer({ appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true }, server: { middlewareMode: true, hmr: false, watch: null } });
try {
  const { runRepositoryIntelligenceTests } = await server.ssrLoadModule('/src/tests/repoIntelligence.test.ts');
  const { passed, failed, log } = runRepositoryIntelligenceTests();
  console.log(log.join('\n'));
  console.log(`\n${passed} passed, ${failed} failed`);
  if (failed > 0 || passed === 0) process.exitCode = 1;
} finally {
  await server.close();
}
