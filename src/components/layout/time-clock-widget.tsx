"use client";

import { useState, useEffect } from "react";
import { Clock, Play, Coffee, Loader2, History } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuthStore } from "@/store/auth-store";
import { execute, select } from "@/lib/database";
import { toast } from "sonner";

export function TimeClockWidget() {
  const { user, isClockedIn, activeShiftId, registerSessionId, setClockInStatus, setClockOutStatus, setRegisterSession } = useAuthStore();
  const [currentTime, setCurrentTime] = useState(new Date());
  const [isLoading, setIsLoading] = useState(false);
  const [isOnBreak, setIsOnBreak] = useState(false);
  const [drawerBalance, setDrawerBalance] = useState<number | null>(null);

  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  // Poll for Drawer Balance (Real-time cash tracking)
  useEffect(() => {
    let balanceTimer: NodeJS.Timeout;
    
    const fetchBalance = async () => {
      if (user?.role !== 'cashier' || !registerSessionId) {
        setDrawerBalance(null);
        return;
      }

      try {
        // 1. Get Opening Balance & Start Time
        const [session] = await select<any>(
          "SELECT opening_balance, start_time FROM register_sessions WHERE session_id = ?", 
          [registerSessionId]
        );
        
        if (!session) return;

        // 2. Get Total Cash In (Sales)
        // Note: Joining payments -> sales_orders. 
        // payments table has amount and payment_method. order_id links to sales_orders.
        const [{ cash_total }] = await select<{ cash_total: number }>(
          `SELECT COALESCE(SUM(p.amount), 0) as cash_total 
           FROM payments p
           JOIN sales_orders so ON p.order_id = so.order_id
           WHERE so.cashier_id = ? 
             AND p.payment_method = 'cash' 
             AND p.payment_status = 'completed'
             AND p.processed_at >= ?`,
          [user.employee_id, session.start_time]
        );

        setDrawerBalance(session.opening_balance + cash_total);
      } catch (e) {
        console.error("Failed to fetch drawer balance", e);
      }
    };

    if (isClockedIn && user?.role === 'cashier') {
      fetchBalance(); // Initial fetch
      balanceTimer = setInterval(fetchBalance, 5000); // Poll every 5s
    }

    return () => clearInterval(balanceTimer);
  }, [user, registerSessionId, isClockedIn]);

  // Sync state with database on mount
  useEffect(() => {
    async function syncState() {
      if (!user?.employee_id) return;
      try {
        console.log("Syncing time clock state for employee:", user.employee_id);
        
        // 1. Check for active shift
        const activeShifts = await select<any>(
          "SELECT time_entry_id FROM employee_time_clock WHERE employee_id = ? AND clock_out IS NULL ORDER BY clock_in DESC LIMIT 1",
          [user.employee_id]
        );
        
        if (activeShifts.length > 0) {
          const shiftId = activeShifts[0].time_entry_id;
          console.log("Found active shift:", shiftId);
          if (activeShiftId !== shiftId) {
             setClockInStatus(shiftId);
          }
        } else if (isClockedIn) {
          // If local state says clocked in but DB says no, trust DB? 
          // Or strictly sync:
          // setClockOutStatus(); 
          // Let's assume DB is truth.
          console.log("No active shift found in DB. Resetting local state.");
          setClockOutStatus();
        }

        // 2. Check for active register session (for cashiers)
        if (user.role === 'cashier') {
           const activeSessions = await select<any>(
            "SELECT session_id FROM register_sessions WHERE employee_id = ? AND status = 'open' ORDER BY start_time DESC LIMIT 1",
            [activeShifts.length > 0 ? user.employee_id : -1] // safe check
           );
           // Actually just query by employee_id, as a cashier usually has one session.
           const openSessions = await select<any>(
             "SELECT session_id FROM register_sessions WHERE employee_id = ? AND status = 'open' ORDER BY start_time DESC LIMIT 1",
             [user.employee_id]
           );
           
           if (openSessions.length > 0) {
             const sessionId = openSessions[0].session_id;
             console.log("Found active register session:", sessionId);
             if (registerSessionId !== sessionId) {
               setRegisterSession(sessionId);
             }
           } else if (registerSessionId) {
             setRegisterSession(null);
           }
        }

      } catch (e) {
        console.error("State sync failed:", e);
      }
    }
    
    syncState();
  }, [user, setClockInStatus, setClockOutStatus, setRegisterSession]); // Depend on user ID mostly

  // Check if current shift is on break
  useEffect(() => {
    async function checkBreakStatus() {
      if (!activeShiftId) return;
      try {
        console.log("Checking break status for shift:", activeShiftId);
        const shifts = await select<any>(
          "SELECT break_start, break_end FROM employee_time_clock WHERE time_entry_id = ?",
          [activeShiftId]
        );
        console.log("Break status result:", shifts);
        const shift = shifts[0];
        if (shift && shift.break_start && !shift.break_end) {
          setIsOnBreak(true);
          useAuthStore.getState().setBreakStatus(true);
        } else {
          setIsOnBreak(false);
          useAuthStore.getState().setBreakStatus(false);
        }
      } catch (e) {
        console.error("Failed to check break status", e);
      }
    }
    checkBreakStatus();
  }, [activeShiftId]);

  const handleClockIn = async () => {
    if (!user?.employee_id) return;
    setIsLoading(true);
    try {
      const now = new Date().toISOString();
      await execute(
        "INSERT INTO employee_time_clock (employee_id, store_id, clock_in) VALUES (?, 1, ?)",
        [user.employee_id, now]
      );
      const [{ id }] = await select<{ id: number }>("SELECT last_insert_rowid() as id");
      setClockInStatus(id);
      toast.success("Shift started");
    } catch (error) {
      toast.error("Failed to clock in");
    } finally {
      setIsLoading(false);
    }
  };

  const startBreak = async () => {
    if (!activeShiftId) return;
    setIsLoading(true);
    try {
      const now = new Date().toISOString();
      await execute(
        "UPDATE employee_time_clock SET break_start = ? WHERE time_entry_id = ?",
        [now, activeShiftId]
      );
      setIsOnBreak(true);
      useAuthStore.getState().setBreakStatus(true);
      toast.info("Break started");
    } catch (e) {
      toast.error("Failed to start break");
    } finally {
      setIsLoading(false);
    }
  };

  const endBreak = async () => {
    if (!activeShiftId) return;
    setIsLoading(true);
    try {
      const now = new Date().toISOString();
      await execute(
        "UPDATE employee_time_clock SET break_end = ? WHERE time_entry_id = ?",
        [now, activeShiftId]
      );
      setIsOnBreak(false);
      useAuthStore.getState().setBreakStatus(false);
      toast.success("Break ended. Welcome back!");
    } catch (e) {
      toast.error("Failed to end break");
    } finally {
      setIsLoading(false);
    }
  };

  const finalizeClockOut = async () => {
    if (!activeShiftId) return;
    setIsLoading(true);
    try {
      const now = new Date().toISOString();
      
      // Calculate break time if any
      const [shift] = await select<any>(
        "SELECT break_start, break_end FROM employee_time_clock WHERE time_entry_id = ?",
        [activeShiftId]
      );
      
      let breakSeconds = 0;
      if (shift?.break_start && shift?.break_end) {
        breakSeconds = (new Date(shift.break_end).getTime() - new Date(shift.break_start).getTime()) / 1000;
      } else if (shift?.break_start && !shift?.break_end) {
        // Still on break, end it now
        breakSeconds = (new Date(now).getTime() - new Date(shift.break_start).getTime()) / 1000;
      }

      // 1. Finalize attendance
      // Subtract break seconds from total duration
      await execute(
        "UPDATE employee_time_clock SET clock_out = ?, total_hours = ((strftime('%s', ?) - strftime('%s', clock_in)) - ?) / 3600.0 WHERE time_entry_id = ?",
        [now, now, breakSeconds, activeShiftId]
      );

      // 2. Finalize register session if applicable
      if (registerSessionId) {
        // Calculate expected balance
        const [session] = await select<any>("SELECT opening_balance, start_time FROM register_sessions WHERE session_id = ?", [registerSessionId]);
        const [{ sales_total }] = await select<{ sales_total: number }>(
          "SELECT COALESCE(SUM(total_amount), 0) as sales_total FROM sales_orders WHERE cashier_id = ? AND order_date >= ? AND order_status = 'completed'",
          [user?.employee_id, session.start_time]
        );
        
        const expected = session.opening_balance + sales_total;
        // Since cash out dialog is removed, we assume actual is expected or handle discrepancy differently
        const actual = expected; // Or some default/calculated value if no manual input
        const diff = actual - expected;

        await execute(
          "UPDATE register_sessions SET end_time = ?, closing_balance = ?, expected_balance = ?, discrepancy = ?, status = 'closed' WHERE session_id = ?",
          [now, actual, expected, diff, registerSessionId]
        );
        setRegisterSession(null);
      }
      
      setClockOutStatus();
      toast.success("Shift finalized");
    } catch (error) {
      console.error("Clock out failed:", error);
      toast.error("Failed to finalize shift");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="bg-card/40 border border-border/40 rounded-xl p-4 space-y-4 shadow-sm">
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-2 text-muted-foreground">
          <Clock className="w-4 h-4" />
          <span className="text-xs font-mono font-medium">
            {currentTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
          </span>
        </div>
        <div className={`h-2 w-2 rounded-full animate-pulse ${isClockedIn ? (isOnBreak ? 'bg-amber-500' : 'bg-emerald-500') : 'bg-muted'}`} />
      </div>

      <div className="grid grid-cols-1 gap-2">
        {!isClockedIn ? (
          <Button 
            onClick={handleClockIn} 
            disabled={isLoading}
            className="w-full bg-emerald-600 hover:bg-emerald-500 shadow-md shadow-emerald-500/10"
          >
            {isLoading ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <Play className="w-4 h-4 mr-2" />}
            Clock In
          </Button>
        ) : (
          <>
            {/* Clock Out handled by Sign Out. End Break handled by Lock Screen. */}
            {!isOnBreak && (
              <Button 
                variant="outline" 
                className="w-full border-border/40 hover:bg-accent/50"
                disabled={isLoading}
                onClick={startBreak}
              >
                <Coffee className="w-4 h-4 mr-2" />
                Take Break
              </Button>
            )}
          </>
        )}
      </div>

      {isClockedIn && (
        <div className="space-y-3">
          {user?.role === 'cashier' && (
            <div className="bg-background/50 rounded-lg p-3 border border-border/50 text-center">
              <span className="text-[10px] uppercase font-bold text-muted-foreground tracking-widest block mb-1">Cash In Drawer</span>
              {drawerBalance !== null ? (
                <span className="text-2xl font-bold tracking-tight text-emerald-500">
                  ${drawerBalance.toFixed(2)}
                </span>
              ) : (
                 <span className="text-xs text-muted-foreground animate-pulse">Calculating...</span>
              )}
            </div>
          )}
          
          <div className="text-[10px] text-center text-muted-foreground italic flex items-center justify-center">
            <History className="w-3 h-3 mr-1" />
            {isOnBreak ? "Currently on break" : "Active session running"}
          </div>
        </div>
      )}
    </div>
  );
}
