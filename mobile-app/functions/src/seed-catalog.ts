import { applicationDefault, initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import catalog from './catalog.json';

initializeApp({ credential: applicationDefault() });
const db = getFirestore();

async function seedCatalog() {
  const products = catalog as Array<{ id: string; [key: string]: unknown }>;
  for (let start = 0; start < products.length; start += 400) {
    const batch = db.batch();
    products.slice(start, start + 400).forEach((product) => {
      const { id, ...data } = product;
      batch.set(db.collection('products').doc(id), data);
    });
    await batch.commit();
  }
  console.log(`Seeded ${products.length} public Califnco products.`);
}

seedCatalog().catch((error: unknown) => { console.error(error); process.exitCode = 1; });
