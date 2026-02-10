"use client";

import { useState, useEffect, useCallback } from "react";
import { Plus, Search, FileText, Loader2, Save, Trash2 } from "lucide-react";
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
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { select, execute } from "@/lib/database";
import { toast } from "sonner";
import { format } from "date-fns";
import { useAuthStore } from "@/store/auth-store";
import { Card, CardContent } from "@/components/ui/card";

interface JournalEntry {
  journal_id: number;
  journal_number: string;
  entry_date: string;
  description: string;
  total_debit: number;
  total_credit: number;
  status: string;
}

interface Account {
    account_id: number;
    account_code: string;
    account_name: string;
    account_type: string;
}

interface JournalLine {
    id: number; // temp id for UI
    accountId: string;
    description: string;
    debit: string;
    credit: string;
}

export default function JournalEntriesPage() {
  const { user } = useAuthStore();
  const [entries, setEntries] = useState<JournalEntry[]>([]);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [loading, setLoading] = useState(true);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Form State
  const [entryDate, setEntryDate] = useState(format(new Date(), "yyyy-MM-dd"));
  const [entryDesc, setEntryDesc] = useState("");
  const [lines, setLines] = useState<JournalLine[]>([
      { id: 1, accountId: "", description: "", debit: "", credit: "" },
      { id: 2, accountId: "", description: "", debit: "", credit: "" }
  ]);

  const fetchData = useCallback(async () => {
    try {
      setLoading(true);
      const data = await select<JournalEntry>(`
        SELECT * FROM journal_entries ORDER BY entry_date DESC, created_at DESC
      `);
      setEntries(data);

      const accs = await select<Account>(`
        SELECT account_id, account_code, account_name, account_type FROM chart_of_accounts WHERE is_active = 1 ORDER BY account_code
      `);

      // Seed if empty
      if (accs.length === 0) {
          await execute("INSERT INTO account_types (type_code, name, category, normal_balance) VALUES ('CASH', 'Cash', 'asset', 'debit')");
          await execute("INSERT INTO chart_of_accounts (account_code, account_name, account_type, account_type_id, normal_balance, organization_id) VALUES ('1000', 'Cash on Hand', 'asset', 1, 'debit', 1)");
          await execute("INSERT INTO chart_of_accounts (account_code, account_name, account_type, account_type_id, normal_balance, organization_id) VALUES ('2000', 'Accounts Payable', 'liability', 6, 'credit', 1)");
          const seeded = await select<Account>("SELECT account_id, account_code, account_name, account_type FROM chart_of_accounts");
          setAccounts(seeded);
      } else {
          setAccounts(accs);
      }

    } catch (error) {
      console.error("Failed to fetch journal entries:", error);
      toast.error("Failed to load journal entries");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const addLine = () => {
      setLines([...lines, { id: Date.now(), accountId: "", description: "", debit: "", credit: "" }]);
  };

  const removeLine = (id: number) => {
      if (lines.length > 2) {
          setLines(lines.filter(l => l.id !== id));
      } else {
          toast.error("Journal entry must have at least 2 lines");
      }
  };

  const updateLine = (id: number, field: keyof JournalLine, value: string) => {
      setLines(lines.map(l => l.id === id ? { ...l, [field]: value } : l));
  };

  const totalDebit = lines.reduce((sum, l) => sum + (parseFloat(l.debit) || 0), 0);
  const totalCredit = lines.reduce((sum, l) => sum + (parseFloat(l.credit) || 0), 0);
  const isBalanced = Math.abs(totalDebit - totalCredit) < 0.01;

  const handlePostEntry = async () => {
      if (!isBalanced) {
          toast.error("Journal entry is not balanced. Debits must equal Credits.");
          return;
      }
      if (lines.some(l => !l.accountId || (!l.debit && !l.credit))) {
          toast.error("Please fill in all account and amount fields.");
          return;
      }

      try {
          setIsSubmitting(true);
          const journalNumber = `JE-${Date.now()}`;
          
          // 1. Create Header
          await execute(`
            INSERT INTO journal_entries (
                journal_number, organization_id, entry_date, description, 
                total_debit, total_credit, status, posted_by, created_by
            ) VALUES (?, 1, ?, ?, ?, ?, 'posted', ?, ?)
          `, [
              journalNumber,
              entryDate,
              entryDesc || 'Manual Entry',
              totalDebit,
              totalCredit,
              user?.user_id || 1,
              user?.user_id || 1
          ]);

          const [{ journal_id }] = await select<{journal_id: number}>("SELECT last_insert_rowid() as journal_id");

          // 2. Create Lines & Update Account Balances
          for (let i = 0; i < lines.length; i++) {
              const line = lines[i];
              const debit = parseFloat(line.debit) || 0;
              const credit = parseFloat(line.credit) || 0;
              
              await execute(`
                INSERT INTO journal_entry_lines (
                    journal_id, account_id, line_number, description, 
                    debit_amount, credit_amount
                ) VALUES (?, ?, ?, ?, ?, ?)
              `, [
                  journal_id,
                  parseInt(line.accountId),
                  i + 1,
                  line.description || entryDesc,
                  debit,
                  credit
              ]);

              // Update Account Balance (Simple logic: Debit increases Asset/Expense, Credit increases Liability/Equity/Revenue)
              // Ideally this logic should be based on 'normal_balance' of the account type
              // keeping it simple for now: Balance = sum(debit) - sum(credit) for simplicity or handled by triggers/views 
              // We'll leave detailed balance updates for a more robust backend service or trigger
          }

          toast.success(`Journal Entry ${journalNumber} posted`);
          setIsDialogOpen(false);
          setEntryDesc("");
          setLines([
              { id: 1, accountId: "", description: "", debit: "", credit: "" },
              { id: 2, accountId: "", description: "", debit: "", credit: "" }
          ]);
          fetchData();

      } catch (error) {
          console.error("Post entry failed:", error);
          toast.error("Failed to post journal entry");
      } finally {
          setIsSubmitting(false);
      }
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Journal Entries</h1>
          <p className="text-muted-foreground">Record manual accounting entries and adjustments.</p>
        </div>
        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
          <DialogTrigger asChild>
            <Button className="bg-emerald-600 hover:bg-emerald-700">
              <Plus className="w-4 h-4 mr-2" />
              New Entry
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-[900px]">
            <DialogHeader>
              <DialogTitle>Post Journal Entry</DialogTitle>
            </DialogHeader>
            <div className="space-y-4 py-4">
                <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                        <Label>Date</Label>
                        <Input type="date" value={entryDate} onChange={e => setEntryDate(e.target.value)} />
                    </div>
                    <div className="space-y-2">
                        <Label>Memo / Description</Label>
                        <Input placeholder="Reason for entry..." value={entryDesc} onChange={e => setEntryDesc(e.target.value)} />
                    </div>
                </div>

                <div className="border rounded-lg overflow-hidden">
                    <Table>
                        <TableHeader className="bg-muted/50">
                            <TableRow>
                                <TableHead className="w-[30%]">Account</TableHead>
                                <TableHead className="w-[30%]">Description</TableHead>
                                <TableHead className="text-right w-[15%]">Debit</TableHead>
                                <TableHead className="text-right w-[15%]">Credit</TableHead>
                                <TableHead className="w-[10%]"></TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {lines.map((line, idx) => (
                                <TableRow key={line.id}>
                                    <TableCell>
                                        <Select value={line.accountId} onValueChange={v => updateLine(line.id, 'accountId', v)}>
                                            <SelectTrigger className="h-8">
                                                <SelectValue placeholder="Select Account" />
                                            </SelectTrigger>
                                            <SelectContent>
                                                {accounts.map(acc => (
                                                    <SelectItem key={acc.account_id} value={acc.account_id.toString()}>
                                                        {acc.account_code} - {acc.account_name}
                                                    </SelectItem>
                                                ))}
                                            </SelectContent>
                                        </Select>
                                    </TableCell>
                                    <TableCell>
                                        <Input className="h-8" value={line.description} onChange={e => updateLine(line.id, 'description', e.target.value)} />
                                    </TableCell>
                                    <TableCell>
                                        <Input className="h-8 text-right" type="number" placeholder="0.00" value={line.debit} 
                                            onChange={e => {
                                                updateLine(line.id, 'debit', e.target.value);
                                                if(e.target.value) updateLine(line.id, 'credit', '');
                                            }} 
                                        />
                                    </TableCell>
                                    <TableCell>
                                        <Input className="h-8 text-right" type="number" placeholder="0.00" value={line.credit} 
                                            onChange={e => {
                                                updateLine(line.id, 'credit', e.target.value);
                                                if(e.target.value) updateLine(line.id, 'debit', '');
                                            }} 
                                        />
                                    </TableCell>
                                    <TableCell>
                                        <Button variant="ghost" size="sm" onClick={() => removeLine(line.id)} className="text-destructive">
                                            <Trash2 className="w-4 h-4" />
                                        </Button>
                                    </TableCell>
                                </TableRow>
                            ))}
                        </TableBody>
                    </Table>
                </div>
                
                <div className="flex justify-between items-center px-4">
                    <Button variant="ghost" size="sm" onClick={addLine}>
                        <Plus className="w-4 h-4 mr-2" /> Add Line
                    </Button>
                    <div className="flex gap-8 text-sm font-bold">
                        <div className="flex gap-2">
                            <span className="text-muted-foreground">Total Debit:</span>
                            <span>{totalDebit.toFixed(2)}</span>
                        </div>
                        <div className="flex gap-2">
                            <span className="text-muted-foreground">Total Credit:</span>
                            <span>{totalCredit.toFixed(2)}</span>
                        </div>
                        <div className={isBalanced ? "text-emerald-500 flex items-center" : "text-destructive flex items-center"}>
                            {isBalanced ? "Balanced" : "Out of Balance"}
                        </div>
                    </div>
                </div>
            </div>
            <DialogFooter>
                <Button variant="outline" onClick={() => setIsDialogOpen(false)}>Cancel</Button>
                <Button onClick={handlePostEntry} disabled={isSubmitting || !isBalanced}>
                    {isSubmitting ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <Save className="w-4 h-4 mr-2" />}
                    Post Entry
                </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      <div className="grid grid-cols-1 gap-4">
         {loading ? (
             <div className="flex justify-center p-12"><Loader2 className="w-8 h-8 animate-spin text-muted-foreground" /></div>
         ) : entries.length === 0 ? (
             <Card className="text-center p-12 text-muted-foreground">
                 <p>No journal entries recorded.</p>
             </Card>
         ) : (
             <div className="border rounded-md overflow-hidden">
                 <Table>
                     <TableHeader>
                         <TableRow>
                             <TableHead>Date</TableHead>
                             <TableHead>Number</TableHead>
                             <TableHead>Description</TableHead>
                             <TableHead>Status</TableHead>
                             <TableHead className="text-right">Total Amount</TableHead>
                         </TableRow>
                     </TableHeader>
                     <TableBody>
                         {entries.map(entry => (
                             <TableRow key={entry.journal_id} className="hover:bg-muted/50 cursor-pointer">
                                 <TableCell>{format(new Date(entry.entry_date), "MMM d, yyyy")}</TableCell>
                                 <TableCell className="font-mono text-xs">{entry.journal_number}</TableCell>
                                 <TableCell>{entry.description}</TableCell>
                                 <TableCell><Badge variant="outline" className="uppercase text-[10px]">{entry.status}</Badge></TableCell>
                                 <TableCell className="text-right font-bold">${entry.total_debit.toFixed(2)}</TableCell>
                             </TableRow>
                         ))}
                     </TableBody>
                 </Table>
             </div>
         )}
      </div>
    </div>
  );
}
