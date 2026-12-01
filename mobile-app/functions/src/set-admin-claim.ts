import { applicationDefault, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';

const [uid, ...options] = process.argv.slice(2);
const projectOption = options.indexOf('--project');
const projectId = projectOption >= 0 ? options[projectOption + 1] : undefined;
const resolvedProjectId = projectId || process.env.GOOGLE_CLOUD_PROJECT || process.env.GCLOUD_PROJECT;
const revoke = options.includes('--revoke');
if (!uid || options.some((option, index) => option === '--project' && !options[index + 1])) {
  throw new Error('Usage: npm run admin:claim -- <firebase-auth-uid> --project <firebase-project-id> [--revoke]');
}
if (!resolvedProjectId) {
  throw new Error('Specify --project <firebase-project-id> so the claim is applied to the intended Califnco project.');
}

initializeApp({ credential: applicationDefault(), projectId: resolvedProjectId });
const auth = getAuth();

async function changeClaim() {
  const user = await auth.getUser(uid);
  const claims = { ...user.customClaims };
  if (revoke) delete claims.admin;
  else claims.admin = true;
  await auth.setCustomUserClaims(uid, claims);
  console.log(`Admin claim ${revoke ? 'removed from' : 'granted to'} ${uid}. The user must sign in again or refresh their ID token.`);
}

changeClaim().catch((error: unknown) => { console.error(error); process.exitCode = 1; });
