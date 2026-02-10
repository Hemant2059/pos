"use client";

import { useState } from "react";
import { Lock, Coffee, Loader2, AlertCircle } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { useAuthStore } from "@/store/auth-store";
import { execute, select } from "@/lib/database";
import { toast } from "sonner";

export function LockScreen() {
  const { user, activeShiftId, setClockInStatus, isLocked, setLockedStatus, isOnBreak, setBreakStatus } = useAuthStore();
  const [password, setPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");

  const handleUnlock = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!password) return;
    setIsLoading(true);
    setError("");

    try {
      const [dbUser] = await select<any>(
        "SELECT password_hash FROM users WHERE username = ?", 
        [user?.username]
      );

      if (dbUser && dbUser.password_hash === password) {
         // Success!
         
         // 1. If was an official Break -> Update DB
         if (activeShiftId && isOnBreak) {
            const now = new Date().toISOString();
            await execute(
              "UPDATE employee_time_clock SET break_end = ? WHERE time_entry_id = ?",
              [now, activeShiftId]
            );
         }

         // 2. Clear statuses in Store
         setLockedStatus(false);
         setBreakStatus(false);
         toast.success("Welcome back!");
      } else {
        setError("Invalid password");
      }
    } catch (err) {
      console.error("Unlock failed", err);
      setError("Unlock failed");
    } finally {
      setIsLoading(false);
      setPassword("");
    }
  };

  return (
    <div className="fixed inset-0 z-[9999] bg-background flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-sm space-y-8 text-center animate-in fade-in zoom-in duration-300">
        <div className="mx-auto bg-primary/10 w-24 h-24 rounded-full flex items-center justify-center mb-6 ring-4 ring-primary/20">
          {isOnBreak ? <Coffee className="w-10 h-10 text-primary animate-pulse" /> : <Lock className="w-10 h-10 text-primary" />}
        </div>
        
        <div className="space-y-2">
          <h1 className="text-3xl font-bold tracking-tight">
            {isOnBreak ? "On Break" : "Session Locked"}
          </h1>
          <p className="text-muted-foreground">
            {isOnBreak 
              ? `Locked for ${user?.username} during break.` 
              : "System idle for security."} Enter password to resume.
          </p>
        </div>

        <form onSubmit={handleUnlock} className="space-y-4 pt-4">
          <div className="relative">
            <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input 
              type="password" 
              placeholder="Enter your password" 
              className="pl-10 h-12 text-lg"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoFocus
            />
          </div>
          
          {error && (
            <div className="flex items-center justify-center text-destructive text-sm font-medium animate-shake">
              <AlertCircle className="w-4 h-4 mr-2" />
              {error}
            </div>
          )}

          <Button 
            type="submit" 
            size="lg" 
            className="w-full h-12 text-base font-semibold shadow-lg shadow-primary/25"
            disabled={isLoading}
          >
            {isLoading ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : "Resume Session"}
          </Button>
        </form>
      </div>
    </div>
  );
}
