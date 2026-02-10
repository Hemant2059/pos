"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Store, User, CheckCircle2, ArrowRight, ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { execute, select } from "@/lib/database";
import { toast } from "sonner";

export default function SetupPage() {
  const router = useRouter();
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);

  // Form State
  const [orgData, setOrgData] = useState({
    orgName: "",
    storeName: "",
    currency: "USD",
  });

  const [adminData, setAdminData] = useState({
    firstName: "",
    lastName: "",
    username: "",
    password: "",
    confirmPassword: "",
    email: "",
  });

  const handleOrgSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!orgData.orgName || !orgData.storeName) {
      toast.error("Please fill in all fields");
      return;
    }
    setStep(2);
  };

  const handleAdminSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminData.username || !adminData.password || !adminData.firstName) {
      toast.error("Please fill in all required fields");
      return;
    }
    if (adminData.password !== adminData.confirmPassword) {
      toast.error("Passwords do not match");
      return;
    }
    
    setLoading(true);
    try {
      // 0. Ensure database is initialized
      const { initDb } = await import("@/lib/database");
      await initDb();

      // 1. Check if store exists, create if not
      const { select: selectDb } = await import("@/lib/database");
      const stores = await selectDb("SELECT store_id FROM stores WHERE store_id = 1");
      
      if (stores.length === 0) {
        // Create initial store record
        await execute(
          "INSERT INTO stores (store_id, store_code, name, email, is_active) VALUES (1, 'MAIN', ?, ?, 1)",
          [orgData.storeName, adminData.email || null]
        );
      } else {
        // Update existing store
        await execute(
          "UPDATE stores SET name = ?, email = ?, updated_at = CURRENT_TIMESTAMP WHERE store_id = 1",
          [orgData.storeName, adminData.email || null]
        );
      }

      // 2. Create Employee (Admin)
      const empCode = `EMP-${Date.now().toString().slice(-4)}`;
      await execute(
        "INSERT INTO employees (employee_code, first_name, last_name, email, hire_date, position, status) VALUES (?, ?, ?, ?, DATE('now'), 'Administrator', 'active')",
        [empCode, adminData.firstName, adminData.lastName || "", adminData.email || ""]
      );
      const empResult = await select<{id: number}>("SELECT last_insert_rowid() as id");
      const empId = empResult[0]?.id;

      // 3. Create User (Admin)
      await execute(
        "INSERT INTO users (employee_id, username, password_hash, role, status) VALUES (?, ?, ?, 'admin', 'active')",
        [empId, adminData.username, adminData.password]
      );

      // Success
      toast.success("Setup Complete! Redirecting to login...");
      setTimeout(() => {
        router.push(`/login?username=${encodeURIComponent(adminData.username)}`);
      }, 1500);

    } catch (error) {
      console.error("Setup failed:", error);
      toast.error("Setup failed. Please check the console.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen grid place-items-center bg-muted/40 p-4">
      <Card className="w-full max-w-lg shadow-xl border-t-4 border-t-emerald-500">
        <CardHeader>
          <div className="flex items-center space-x-2 mb-2">
            <div className="p-2 bg-emerald-500/10 rounded-lg">
                {step === 1 ? <Store className="w-6 h-6 text-emerald-600" /> : <User className="w-6 h-6 text-emerald-600" />}
            </div>
            <span className="text-sm font-bold tracking-wider text-muted-foreground uppercase">Step {step} of 2</span>
          </div>
          <CardTitle className="text-2xl">
            {step === 1 ? "Organization Setup" : "Administrator Account"}
          </CardTitle>
          <CardDescription>
            {step === 1 
              ? "Let's get your store configured. Enter your business details below." 
              : "Create the primary admin account to manage your store."}
          </CardDescription>
        </CardHeader>

        <CardContent>
          {step === 1 && (
            <form id="org-form" onSubmit={handleOrgSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="orgName">Organization / Company Name</Label>
                <Input 
                  id="orgName" 
                  placeholder="e.g. My Retail Store Inc." 
                  value={orgData.orgName}
                  onChange={(e) => setOrgData({...orgData, orgName: e.target.value})}
                  autoFocus
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                    <Label htmlFor="storeName">Store Name</Label>
                    <Input 
                      id="storeName" 
                      placeholder="e.g. Downtown Branch" 
                      value={orgData.storeName}
                      onChange={(e) => setOrgData({...orgData, storeName: e.target.value})}
                    />
                </div>
                <div className="space-y-2">
                    <Label htmlFor="currency">Currency</Label>
                     <Select value={orgData.currency} onValueChange={(v) => setOrgData({...orgData, currency: v})}>
                      <SelectTrigger>
                        <SelectValue placeholder="Select" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="USD">USD ($)</SelectItem>
                        <SelectItem value="EUR">EUR (€)</SelectItem>
                        <SelectItem value="GBP">GBP (£)</SelectItem>
                        <SelectItem value="CAD">CAD ($)</SelectItem>
                      </SelectContent>
                    </Select>
                </div>
              </div>
            </form>
          )}

          {step === 2 && (
            <form id="admin-form" onSubmit={handleAdminSubmit} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                    <Label>First Name</Label>
                    <Input 
                        value={adminData.firstName} 
                        onChange={e => setAdminData({...adminData, firstName: e.target.value})} 
                        autoFocus
                    />
                </div>
                <div className="space-y-2">
                    <Label>Last Name</Label>
                    <Input 
                        value={adminData.lastName} 
                        onChange={e => setAdminData({...adminData, lastName: e.target.value})} 
                    />
                </div>
              </div>
              <div className="space-y-2">
                  <Label>Email</Label>
                  <Input 
                    type="email" 
                    placeholder="admin@example.com"
                    value={adminData.email}
                    onChange={e => setAdminData({...adminData, email: e.target.value})}
                  />
              </div>
              <div className="space-y-2 pt-2">
                  <Label>Username</Label>
                  <Input 
                    placeholder="admin"
                    value={adminData.username}
                    onChange={e => setAdminData({...adminData, username: e.target.value})}
                  />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                    <Label>Password</Label>
                    <Input 
                        type="password"
                        value={adminData.password} 
                        onChange={e => setAdminData({...adminData, password: e.target.value})} 
                    />
                </div>
                <div className="space-y-2">
                    <Label>Confirm</Label>
                    <Input 
                        type="password"
                        value={adminData.confirmPassword} 
                        onChange={e => setAdminData({...adminData, confirmPassword: e.target.value})} 
                    />
                </div>
              </div>
            </form>
          )}
        </CardContent>

        <CardFooter className="flex justify-between">
            {step === 2 ? (
                <Button variant="ghost" onClick={() => setStep(1)} disabled={loading}>
                    <ArrowLeft className="w-4 h-4 mr-2" /> Back
                </Button>
            ) : (
                <div /> // Spacer
            )}

            {step === 1 ? (
                <Button form="org-form" type="submit" className="bg-emerald-600 hover:bg-emerald-700">
                    Next Step <ArrowRight className="w-4 h-4 ml-2" />
                </Button>
            ) : (
                <Button form="admin-form" type="submit" disabled={loading} className="bg-emerald-600 hover:bg-emerald-700">
                    {loading ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <CheckCircle2 className="w-4 h-4 mr-2" />}
                    Complete Setup
                </Button>
            )}
        </CardFooter>
      </Card>
      
      <div className="absolute bottom-4 text-center text-xs text-muted-foreground opacity-50">
        Retail POS v2.0 &bull; Setup Wizard
      </div>
    </div>
  );
}
