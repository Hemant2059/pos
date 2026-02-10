"use client";

import { useState, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Lock, User, Loader2, ShieldCheck, Banknote } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { useAuthStore, UserRole } from "@/store/auth-store";
import { select, execute } from "@/lib/database";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";

export default function LoginPage() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [showCashDialog, setShowCashDialog] = useState(false);
  const [openingBalance, setOpeningBalance] = useState("0");
  const [pendingUser, setPendingUser] = useState<any>(null);

  const router = useRouter();
  const searchParams = useSearchParams();
  const { login, setClockInStatus, setRegisterSession } = useAuthStore();

  // Auto-fill username from setup completion
  useEffect(() => {
    const usernameParam = searchParams.get('username');
    if (usernameParam) {
      setUsername(usernameParam);
      toast.success("Setup complete! Please log in with your new account.");
    }
  }, [searchParams]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);

    try {
      const users = await select<any>(
        "SELECT u.user_id, u.username, u.role, u.employee_id, u.password_hash FROM users u WHERE u.username = ? AND u.status = 'active'",
        [username]
      );

      if (users.length > 0 && users[0].password_hash === password) {
        const userData = {
          user_id: users[0].user_id,
          username: users[0].username,
          role: users[0].role as UserRole,
          employee_id: users[0].employee_id,
        };
        
        setPendingUser(userData);

        if (userData.role === 'cashier') {
          setShowCashDialog(true);
        } else {
          await finalizeLogin(userData);
        }
      } else {
        toast.error("Invalid username or password");
      }
    } catch (error) {
      console.error("Login failed:", error);
      toast.error("An error occurred during login");
    } finally {
      setIsLoading(false);
    }
  };

  const finalizeLogin = async (user: any, cashBalance: string = "0") => {
    try {
      // 1. Auto Clock-In
      const now = new Date().toISOString();
      await execute(
        "INSERT INTO employee_time_clock (employee_id, store_id, clock_in) VALUES (?, 1, ?)",
        [user.employee_id, now]
      );
      const [{ time_entry_id }] = await select<{ time_entry_id: number }>("SELECT last_insert_rowid() as time_entry_id");
      setClockInStatus(time_entry_id);

      // 2. Register Session (if cashier)
      if (user.role === 'cashier') {
        await execute(
          "INSERT INTO register_sessions (employee_id, store_id, start_time, opening_balance, status) VALUES (?, 1, ?, ?, 'open')",
          [user.employee_id, now, parseFloat(cashBalance)]
        );
        const [{ session_id }] = await select<{ session_id: number }>("SELECT last_insert_rowid() as session_id");
        setRegisterSession(session_id);
      }

      // 3. Log Activity
      await execute(
        "INSERT INTO audit_log (user_id, action_type, table_name, timestamp) VALUES (?, 'login', 'users', ?)",
        [user.user_id, now]
      );

      // 4. Finalize Zustand & Redirect
      login(user);
      toast.success(`Welcome back, ${user.username}!`);
      
      if (user.role === 'cashier' || user.role === 'sale') {
        router.push("/pos");
      } else if (user.role === 'inventory') {
        router.push("/inventory");
      } else {
        router.push("/");
      }
    } catch (error) {
      console.error("Shift initialization failed:", error);
      toast.error("Cloud not initialize shift. Please try again.");
    }
  };

  const handleCashSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (pendingUser) {
      await finalizeLogin(pendingUser, openingBalance);
      setShowCashDialog(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[radial-gradient(ellipse_at_top,var(--tw-gradient-stops))] from-emerald-900/20 via-background to-background p-4">
      <div className="w-full max-w-md animate-in fade-in zoom-in-95 duration-500">
        <div className="flex justify-center mb-8">
          <div className="bg-emerald-500/10 p-4 rounded-2xl border border-emerald-500/20 shadow-2xl shadow-emerald-500/10">
            <ShieldCheck className="w-12 h-12 text-emerald-500" />
          </div>
        </div>
        
        <Card className="bg-card/40 backdrop-blur-xl border-border/40 shadow-2xl relative overflow-hidden group">
          <div className="absolute top-0 left-0 w-full h-1 bg-linear-to-r from-emerald-500 to-cyan-500 opacity-50" />
          
          <CardHeader className="space-y-1 text-center">
            <CardTitle className="text-3xl font-bold tracking-tight">RetailPOS Access</CardTitle>
            <CardDescription className="text-muted-foreground/60">
              Enter your credentials to manage your store
            </CardDescription>
          </CardHeader>
          
          <CardContent>
            <form onSubmit={handleLogin} className="space-y-4">
              <div className="space-y-2">
                <div className="relative group">
                  <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground transition-colors group-focus-within:text-emerald-500" />
                  <Input
                    placeholder="Username"
                    className="pl-10 h-12 bg-background/50 border-border/40 focus:border-emerald-500/50 transition-all text-base"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    required
                  />
                </div>
              </div>
              
              <div className="space-y-2">
                <div className="relative group">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground transition-colors group-focus-within:text-emerald-500" />
                  <Input
                    type="password"
                    placeholder="Password"
                    className="pl-10 h-12 bg-background/50 border-border/40 focus:border-emerald-500/50 transition-all text-base"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                  />
                </div>
              </div>
              
              <Button 
                type="submit" 
                className="w-full h-12 text-base font-semibold bg-emerald-600 hover:bg-emerald-500 transition-all shadow-lg shadow-emerald-500/20 active:scale-[0.98]"
                disabled={isLoading}
              >
                {isLoading ? (
                  <>
                    <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                    Authenticating...
                  </>
                ) : (
                  "Unlock POS System"
                )}
              </Button>
            </form>
          </CardContent>
          
          <CardFooter className="flex flex-col space-y-4 text-center">
            <div className="bg-muted/30 p-4 rounded-lg border border-border/20">
              <p className="text-[10px] text-muted-foreground uppercase tracking-widest font-bold mb-2">Sample Credentials</p>
              <div className="grid grid-cols-2 gap-2 text-[11px]">
                <div className="text-left"><span className="text-emerald-500 font-mono">admin</span> / password123</div>
                <div className="text-left"><span className="text-cyan-500 font-mono">cashier</span> / password123</div>
              </div>
            </div>
            <p className="text-[10px] text-muted-foreground/40">
              &copy; 2026 RetailPOS Advanced Security Module
            </p>
          </CardFooter>
        </Card>
      </div>

      <Dialog open={showCashDialog} onOpenChange={setShowCashDialog}>
        <DialogContent className="sm:max-w-md bg-card/95 backdrop-blur-md border-border/40">
          <DialogHeader>
            <DialogTitle className="flex items-center space-x-2">
              <Banknote className="w-5 h-5 text-emerald-500" />
              <span>Register Opening Balance</span>
            </DialogTitle>
            <DialogDescription>
              Please input the total amount of cash currently in the drawer.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCashSubmit}>
            <div className="flex items-center space-x-4 py-4">
              <div className="relative flex-1">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground font-bold">$</span>
                <Input
                  type="number"
                  step="0.01"
                  className="pl-8 h-12 text-xl font-bold bg-muted/20"
                  value={openingBalance}
                  onChange={(e) => setOpeningBalance(e.target.value)}
                  autoFocus
                  required
                />
              </div>
            </div>
            <DialogFooter>
              <Button type="submit" className="w-full bg-emerald-600 hover:bg-emerald-500 h-11 text-base font-bold">
                Confirm & Open Register
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
