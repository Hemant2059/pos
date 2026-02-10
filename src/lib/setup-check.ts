import { getDb } from './database';

/**
 * Check if this is a first-time setup (no users exist in database)
 */
export async function isFirstTimeSetup(): Promise<boolean> {
  try {
    const db = await getDb();
    const result = await db.select<{ count: number }[]>("SELECT COUNT(*) as count FROM users");
    return result[0]?.count === 0;
  } catch (error) {
    // If users table doesn't exist or any error, assume first-time setup
    console.log("Setup check error (assuming first-time):", error);
    return true;
  }
}

/**
 * Mark setup as complete by checking if users exist
 */
export async function isSetupComplete(): Promise<boolean> {
  return !(await isFirstTimeSetup());
}
