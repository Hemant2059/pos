"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { select, execute } from "@/lib/database";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import { Trash2, Database, RefreshCw } from "lucide-react";

export default function DevToolsPage() {
  const [dbInfo, setDbInfo] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  const checkDatabase = async () => {
    setLoading(true);
    try {
      const users = await select<{count: number}>("SELECT count(*) as count FROM users");
      const orgs = await select<{count: number}>("SELECT count(*) as count FROM organizations");
      const stores = await select<{count: number}>("SELECT count(*) as count FROM stores");
      
      setDbInfo({
        userCount: users[0]?.count || 0,
        orgCount: orgs[0]?.count || 0,
        storeCount: stores[0]?.count || 0,
      });
      
      toast.success("Database checked");
    } catch (error) {
      console.error("Check failed:", error);
      toast.error("Failed to check database");
    } finally {
      setLoading(false);
    }
  };

  const resetDatabase = async () => {
    if (!confirm("This will DELETE ALL DATA. Are you sure?")) return;
    
    setLoading(true);
    try {
      // Disable foreign key constraints temporarily
      await execute("PRAGMA foreign_keys = OFF");
      
      // Delete all data from tables (order doesn't matter with FK off)
      await execute("DELETE FROM loyalty_transactions");
      await execute("DELETE FROM sales_order_items");
      await execute("DELETE FROM sales_orders");
      await execute("DELETE FROM payments");
      await execute("DELETE FROM customer_loyalty");
      await execute("DELETE FROM customer_addresses");
      await execute("DELETE FROM customers");
      await execute("DELETE FROM loyalty_programs");
      await execute("DELETE FROM employee_time_clock");
      await execute("DELETE FROM employee_schedules");
      await execute("DELETE FROM register_sessions");
      await execute("DELETE FROM users");
      await execute("DELETE FROM employees");
      await execute("DELETE FROM inventory");
      await execute("DELETE FROM products");
      await execute("DELETE FROM stores");
      await execute("DELETE FROM organizations");
      
      // Re-enable foreign key constraints
      await execute("PRAGMA foreign_keys = ON");
      
      toast.success("Database reset! Redirecting to setup...");
      setTimeout(() => {
        router.replace("/setup");
      }, 1500);
    } catch (error) {
      console.error("Reset failed:", error);
      toast.error("Failed to reset database");
      // Re-enable FK even on error
      try {
        await execute("PRAGMA foreign_keys = ON");
      } catch (e) {
        console.error("Failed to re-enable FK:", e);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="p-8 space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Development Tools</h1>
        <p className="text-muted-foreground">Database inspection and reset utilities</p>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center">
              <Database className="w-5 h-5 mr-2" />
              Database Status
            </CardTitle>
            <CardDescription>View current database state</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <Button onClick={checkDatabase} disabled={loading} className="w-full">
              <RefreshCw className="w-4 h-4 mr-2" />
              Check Database
            </Button>
            
            {dbInfo && (
              <div className="space-y-2 p-4 bg-muted rounded-lg">
                <div className="flex justify-between">
                  <span className="text-sm text-muted-foreground">Users:</span>
                  <span className="font-bold">{dbInfo.userCount}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-sm text-muted-foreground">Organizations:</span>
                  <span className="font-bold">{dbInfo.orgCount}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-sm text-muted-foreground">Stores:</span>
                  <span className="font-bold">{dbInfo.storeCount}</span>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="border-destructive">
          <CardHeader>
            <CardTitle className="flex items-center text-destructive">
              <Trash2 className="w-5 h-5 mr-2" />
              Reset Database
            </CardTitle>
            <CardDescription>Delete all data and start fresh</CardDescription>
          </CardHeader>
          <CardContent>
            <Button 
              onClick={resetDatabase} 
              disabled={loading}
              variant="destructive"
              className="w-full"
            >
              Reset All Data
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
