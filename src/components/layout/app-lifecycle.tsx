"use client";

import { useEffect } from "react";
import { useAuthStore } from "@/store/auth-store";
import { execute, select } from "@/lib/database";
import { getCurrentWindow } from "@tauri-apps/api/window";

/**
 * AppLifecycle component handles global application events
 * like window closure to ensure data integrity (auto clock-out).
 */
export function AppLifecycle() {
  const { user, isClockedIn, activeShiftId, registerSessionId, logout } =
    useAuthStore();

  useEffect(() => {
    let unlisten: (() => void) | undefined;

    const setupListener = async () => {
      if (typeof globalThis === "undefined" || !(globalThis as any).__TAURI__) {
        return;
      }
      const tauriWindow = getCurrentWindow();

      unlisten = await tauriWindow.onCloseRequested(async (event) => {
        // Only trigger if a user is logged in
        if (user && isClockedIn) {
          try {
            // Prevent immediate closure to allow async cleanup
            event.preventDefault();

            const now = new Date().toISOString();
            console.log(
              "App closing. Performing auto clock-out for:",
              user.username,
            );

            // 1. Finalize attendance if active
            if (activeShiftId) {
              // Calculate break time if any
              const [shift] = await select<any>(
                "SELECT break_start, break_end FROM employee_time_clock WHERE time_entry_id = ?",
                [activeShiftId],
              );

              let breakSeconds = 0;
              if (shift?.break_start && !shift?.break_end) {
                // Still on break, end it now
                breakSeconds =
                  (new Date(now).getTime() -
                    new Date(shift.break_start).getTime()) /
                  1000;
              } else if (shift?.break_start && shift?.break_end) {
                breakSeconds =
                  (new Date(shift.break_end).getTime() -
                    new Date(shift.break_start).getTime()) /
                  1000;
              }

              await execute(
                "UPDATE employee_time_clock SET clock_out = ?, total_hours = ((strftime('%s', ?) - strftime('%s', clock_in)) - ?) / 3600.0 WHERE time_entry_id = ?",
                [now, now, breakSeconds, activeShiftId],
              );
            }

            // 2. Finalize register session if applicable (for cashiers)
            if (registerSessionId) {
              const [session] = await select<any>(
                "SELECT opening_balance, start_time FROM register_sessions WHERE session_id = ?",
                [registerSessionId],
              );
              if (session) {
                const [{ sales_total }] = await select<{ sales_total: number }>(
                  "SELECT COALESCE(SUM(total_amount), 0) as sales_total FROM sales_orders WHERE cashier_id = ? AND order_date >= ? AND order_status = 'completed'",
                  [user.employee_id, session.start_time],
                );

                const expected = session.opening_balance + sales_total;
                await execute(
                  "UPDATE register_sessions SET end_time = ?, closing_balance = ?, expected_balance = ?, discrepancy = 0, status = 'closed' WHERE session_id = ?",
                  [now, expected, expected, registerSessionId],
                );
              }
            }

            // 3. Clear session
            logout();

            // Finally, destroy the window to close the app
            await tauriWindow.destroy();
          } catch (err) {
            console.error("Auto clock-out failed during close:", err);
            await tauriWindow.destroy();
          }
        }
      });
    };

    setupListener();

    return () => {
      if (unlisten) unlisten();
    };
  }, [user, isClockedIn, activeShiftId, registerSessionId, logout]);

  return null;
}
