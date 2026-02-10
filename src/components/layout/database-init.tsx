"use client";

import { useEffect, useRef } from "react";
import { initDb, select } from "@/lib/database";
import { toast } from "sonner";
import { useRouter, usePathname } from "next/navigation";

export function DatabaseInit() {
  const initialized = useRef(false);
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (initialized.current) return;
    initialized.current = true;

    async function init() {
      try {
        if (typeof window !== "undefined" && !(window as any).__TAURI__) {
          return;
        }
        await initDb();
        
        // Check if system is set up (Has users)
        try {
            const result = await select<{count: number}>("SELECT count(*) as count FROM users");
            const userCount = result[0]?.count || 0;

            if (userCount === 0) {
                if (pathname !== "/setup") {
                    console.log("No users found. Redirecting to onboarding...");
                    router.replace("/setup");
                }
            } else {
                // System is initialized
                if (pathname === "/setup") {
                    // Prevent accessing setup if already done
                    router.replace("/login");
                }
            }
        } catch (checkErr) {
            console.error("Failed to check system status:", checkErr);
        }

      } catch (error) {
        console.error("Database initialization failed:", error);
        toast.error("Database initialization failed. Please restart the app.");
      }
    }

    init();
  }, [pathname, router]);

  return null;
}
