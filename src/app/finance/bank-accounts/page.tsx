"use client";

import { useState, useEffect, useCallback } from "react";
import { Plus, Search, Building, CreditCard, Wallet, Loader2, ArrowUpRight, ArrowDownLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { select, execute } from "@/lib/database";
import { toast } from "sonner";
import { format } from "date-fns";

interface BankAccount {
  bank_account_id: number;
  bank_name: string;
  account_name: string;
  account_number: string;
  current_balance: number;
  currency_code: string;
  account_type: string;
}

interface Transaction {
    transaction_id: number;
    transaction_date: string;
    description: string;
    amount: number; // positive or negative
    type: string; // 'credit' or 'debit'
}

export default function BankAccountsPage() {
  const [accounts, setAccounts] = useState<BankAccount[]>([]);
  const [loading, setLoading] = useState(true);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // New Account Form
  const [newAccount, setNewAccount] = useState({
      bankName: "",
      accountName: "",
      accountNumber: "",
      type: "checking",
      currency: "USD",
      openingBalance: "0.00"
  });

  const fetchData = useCallback(async () => {
    try {
      setLoading(true);
      const data = await select<BankAccount>(`
        SELECT * FROM bank_accounts ORDER BY bank_name
      `);
      setAccounts(data);
    } catch (error) {
      console.error("Failed to fetch bank accounts:", error);
      toast.error("Failed to load bank accounts");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleCreateAccount = async () => {
      if (!newAccount.bankName || !newAccount.accountName || !newAccount.accountNumber) {
          toast.error("Please fill in all required fields");
          return;
      }

      try {
          setIsSubmitting(true);
          const balance = parseFloat(newAccount.openingBalance) || 0;
          
          await execute(`
            INSERT INTO bank_accounts (
                organization_id, bank_name, account_name, account_number, 
                account_type, currency_code, opening_balance, current_balance, 
                is_active
            ) VALUES (1, ?, ?, ?, ?, ?, ?, ?, 1)
          `, [
              newAccount.bankName,
              newAccount.accountName,
              newAccount.accountNumber,
              newAccount.type,
              newAccount.currency,
              balance,
              balance // current starts same as opening
          ]);

          toast.success("Bank account added successfully");
          setIsDialogOpen(false);
          setNewAccount({
              bankName: "",
              accountName: "",
              accountNumber: "",
              type: "checking",
              currency: "USD",
              openingBalance: "0.00"
          });
          fetchData();
      } catch (error) {
          console.error("Failed to create account:", error);
          toast.error("Failed to add bank account");
      } finally {
          setIsSubmitting(false);
      }
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Bank Accounts</h1>
          <p className="text-muted-foreground">Manage your banking and cash accounts.</p>
        </div>
        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
          <DialogTrigger asChild>
            <Button className="bg-emerald-600 hover:bg-emerald-700">
              <Plus className="w-4 h-4 mr-2" />
              Add Account
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-[425px]">
            <DialogHeader>
              <DialogTitle>Add New Bank Account</DialogTitle>
            </DialogHeader>
            <div className="grid gap-4 py-4">
               <div className="space-y-2">
                   <Label>Bank Name</Label>
                   <Input placeholder="e.g. Chase, Bank of America" value={newAccount.bankName} onChange={e => setNewAccount({...newAccount, bankName: e.target.value})} />
               </div>
               <div className="space-y-2">
                   <Label>Account Nickname</Label>
                   <Input placeholder="e.g. Primary Checking" value={newAccount.accountName} onChange={e => setNewAccount({...newAccount, accountName: e.target.value})} />
               </div>
               <div className="space-y-2">
                   <Label>Account Number</Label>
                   <Input placeholder="XXXX-XXXX-XXXX" value={newAccount.accountNumber} onChange={e => setNewAccount({...newAccount, accountNumber: e.target.value})} />
               </div>
               <div className="grid grid-cols-2 gap-4">
                   <div className="space-y-2">
                       <Label>Account Type</Label>
                       <Input placeholder="checking/savings" value={newAccount.type} onChange={e => setNewAccount({...newAccount, type: e.target.value})} />
                   </div>
                   <div className="space-y-2">
                       <Label>Opening Balance</Label>
                       <Input type="number" placeholder="0.00" value={newAccount.openingBalance} onChange={e => setNewAccount({...newAccount, openingBalance: e.target.value})} />
                   </div>
               </div>
            </div>
            <DialogFooter>
                <Button variant="outline" onClick={() => setIsDialogOpen(false)}>Cancel</Button>
                <Button onClick={handleCreateAccount} disabled={isSubmitting}>
                    {isSubmitting ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <Building className="w-4 h-4 mr-2" />}
                    Add Account
                </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {loading ? (
             <div className="col-span-3 flex justify-center py-10">
                 <Loader2 className="w-8 h-8 animate-spin text-emerald-500" />
             </div>
          ) : accounts.length === 0 ? (
             <div className="col-span-3 text-center py-10 text-muted-foreground border rounded-lg bg-muted/5">
                 No bank accounts found. Add one to get started.
             </div>
          ) : (
             accounts.map(account => (
                 <Card key={account.bank_account_id} className="relative overflow-hidden group hover:shadow-lg transition-all">
                     <div className="absolute top-0 right-0 p-4 opacity-10 group-hover:opacity-20 transition-opacity">
                         <Building className="w-24 h-24" />
                     </div>
                     <CardHeader className="pb-2">
                         <CardTitle className="flex justify-between items-center">
                            <span>{account.bank_name}</span>
                            <Badge variant="outline" className="text-xs uppercase">{account.account_type}</Badge>
                         </CardTitle>
                         <CardDescription className="font-mono text-xs pt-1">
                             {account.account_number}
                         </CardDescription>
                     </CardHeader>
                     <CardContent>
                         <div className="mt-4">
                             <p className="text-sm text-muted-foreground mb-1">Current Balance</p>
                             <h3 className="text-3xl font-bold tracking-tight text-emerald-600">
                                 {account.currency_code} {account.current_balance.toLocaleString(undefined, {minimumFractionDigits: 2})}
                             </h3>
                         </div>
                         <div className="mt-4 border-t pt-4 flex justify-between text-sm text-muted-foreground">
                             <span>{account.account_name}</span>
                             <span>Active</span>
                         </div>
                     </CardContent>
                 </Card>
             ))
          )}
      </div>

      {/* Placeholder for Transactions Table */}
      <Card className="mt-8">
          <CardHeader>
              <CardTitle>Recent Banking Activity</CardTitle>
              <CardDescription>Consolidated view of all bank transactions.</CardDescription>
          </CardHeader>
          <CardContent>
              <Table>
                  <TableHeader>
                      <TableRow>
                          <TableHead>Date</TableHead>
                          <TableHead>Account</TableHead>
                          <TableHead>Description</TableHead>
                          <TableHead className="text-right">Debit</TableHead>
                          <TableHead className="text-right">Credit</TableHead>
                      </TableRow>
                  </TableHeader>
                  <TableBody>
                      <TableRow>
                          <TableCell colSpan={5} className="h-24 text-center text-muted-foreground">
                              No recent transactions to display.
                          </TableCell>
                      </TableRow>
                  </TableBody>
              </Table>
          </CardContent>
      </Card>
    </div>
  );
}
