import { db, pgClient } from "./index";
import { sql } from "drizzle-orm";

async function main() {
  console.log("Syncing verification_requests.aadhaar_document to nullable...");
  await db.execute(
    sql`ALTER TABLE verification_requests ALTER COLUMN aadhaar_document DROP NOT NULL;`
  );

  const check = await db.execute(sql`
    SELECT column_name, is_nullable
    FROM information_schema.columns
    WHERE table_name = 'verification_requests'
      AND column_name IN ('aadhaar_document', 'id_proof_document')
    ORDER BY column_name;
  `);

  console.log("verification_requests columns:", check);
  await pgClient.end();
}

main().catch(async (err) => {
  console.error("Failed to sync verification_requests schema:", err);
  await pgClient.end();
  process.exit(1);
});
