"use client";

import { useState, useEffect, useCallback } from "react";
import { Plus, Search, DollarSign, Calendar, FileText, Loader2, Filter } from "lucide-react";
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
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { select, execute } from "@/lib/database";
import { toast } from "sonner";
import { format } from "date-fns";
import { useAuthStore } from "@/store/auth-store";

interface Expense {
  expense_id: number;
  expense_number: string;
  expense_date: string;
  vendor_name: string;
  category_name: string;
  amount: number;
  payment_status: string;
  status: string;
  description: string;
}

interface ExpenseCategory {
    category_id: number;
    name: string;
}

export default function ExpensesPage() {
  const { user } = useAuthStore();
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [categories, setCategories] = useState<ExpenseCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Form State
  const [newExpense, setNewExpense] = useState({
    vendor: "",
    categoryId: "",
    amount: "",
    date: format(new Date(), "yyyy-MM-dd"),
    description: "",
    paymentMethod: "cash",
    status: "paid"
  });

  const fetchData = useCallback(async () => {
    try {
      setLoading(true);
      
      // Fetch Expenses
      const expenseData = await select<Expense>(`
        SELECT e.expense_id, e.expense_number, e.expense_date, e.vendor_name, 
               c.name as category_name, e.amount, e.payment_status, e.status, e.description
        FROM expenses e
        LEFT JOIN expense_categories c ON e.category_id = c.category_id
        ORDER BY e.expense_date DESC
      `);
      setExpenses(expenseData);

      // Fetch Categories
      const catData = await select<ExpenseCategory>("SELECT category_id, name FROM expense_categories WHERE is_active = 1");
      
      // If no categories, seed some
      if (catData.length === 0) {
          await execute("INSERT INTO expense_categories (category_code, name, organization_id) VALUES ('OPEX', 'Operating Expenses', 1)");
          await execute("INSERT INTO expense_categories (category_code, name, organization_id) VALUES ('UTIL', 'Utilities', 1)");
          await execute("INSERT INTO expense_categories (category_code, name, organization_id) VALUES ('RENT', 'Rent', 1)");
          const seeded = await select<ExpenseCategory>("SELECT category_id, name FROM expense_categories");
          setCategories(seeded);
      } else {
          setCategories(catData);
      }

    } catch (error) {
      console.error("Failed to fetch expenses:", error);
      toast.error("Failed to load expenses");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleCreateExpense = async () => {
    if (!newExpense.vendor || !newExpense.amount || !newExpense.categoryId) {
        toast.error("Please fill in all required fields");
        return;
    }

    try {
        setIsSubmitting(true);
        const expenseNumber = `EXP-${Date.now()}`;
        
        await execute(`
            INSERT INTO expenses (
                organization_id, expense_number, vendor_name, category_id, 
                amount, expense_date, description, payment_method, 
                payment_status, status, submitted_by
            ) VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `, [
            expenseNumber, 
            newExpense.vendor, 
            newExpense.categoryId, 
            parseFloat(newExpense.amount), 
            newExpense.date, 
            newExpense.description, 
            newExpense.paymentMethod, 
            newExpense.status, // payment_status
            'approved', // status
            user?.user_id || 1
        ]);

        toast.success("Expense recorded successfully");
        setIsDialogOpen(false);
        setNewExpense({
            vendor: "",
            categoryId: "",
            amount: "",
            date: format(new Date(), "yyyy-MM-dd"),
            description: "",
            paymentMethod: "cash",
            status: "paid"
        });
        fetchData();
    } catch (error) {
        console.error("Create expense failed:", error);
        toast.error("Failed to save expense");
    } finally {
        setIsSubmitting(false);
    }
  };

  const filteredExpenses = expenses.filter(e => 
    e.vendor_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    e.expense_number.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Expenses</h1>
          <p className="text-muted-foreground">Track and manage company expenditures.</p>
        </div>
        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
          <DialogTrigger asChild>
            <Button className="bg-emerald-600 hover:bg-emerald-700">
              <Plus className="w-4 h-4 mr-2" />
              New Expense
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-[500px]">
            <DialogHeader>
              <DialogTitle>Record New Expense</DialogTitle>
            </DialogHeader>
            <div className="grid gap-4 py-4">
              <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                      <Label>Date</Label>
                      <Input type="date" value={newExpense.date} onChange={e => setNewExpense({...newExpense, date: e.target.value})} />
                  </div>
                  <div className="space-y-2">
                       <Label>Amount ($)</Label>
                       <Input type="number" step="0.01" placeholder="0.00" value={newExpense.amount} onChange={e => setNewExpense({...newExpense, amount: e.target.value})} />
                  </div>
              </div>
              
              <div className="space-y-2">
                   <Label>Payee / Vendor</Label>
                   <Input placeholder="e.g. Office Depot, Utility Co." value={newExpense.vendor} onChange={e => setNewExpense({...newExpense, vendor: e.target.value})} />
              </div>

              <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>Category</Label>
                    <Select value={newExpense.categoryId} onValueChange={v => setNewExpense({...newExpense, categoryId: v})}>
                        <SelectTrigger>
                            <SelectValue placeholder="Select Category" />
                        </SelectTrigger>
                        <SelectContent>
                            {categories.map(c => (
                                <SelectItem key={c.category_id} value={c.category_id.toString()}>{c.name}</SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label>Payment Method</Label>
                    <Select value={newExpense.paymentMethod} onValueChange={v => setNewExpense({...newExpense, paymentMethod: v})}>
                        <SelectTrigger>
                            <SelectValue placeholder="Select Method" />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="cash">Cash</SelectItem>
                            <SelectItem value="card">Card</SelectItem>
                            <SelectItem value="bank_transfer">Bank Transfer</SelectItem>
                        </SelectContent>
                    </Select>
                  </div>
              </div>

              <div className="space-y-2">
                  <Label>Description</Label>
                  <Textarea placeholder="Details about this expense..." value={newExpense.description} onChange={e => setNewExpense({...newExpense, description: e.target.value})} rows={3} />
              </div>
            </div>
            <DialogFooter>
               <Button variant="outline" onClick={() => setIsDialogOpen(false)}>Cancel</Button>
               <Button onClick={handleCreateExpense} disabled={isSubmitting}>
                  {isSubmitting ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <DollarSign className="w-4 h-4 mr-2" />}
                  Record Expense
               </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <CardHeader className="py-4">
            <CardTitle className="text-sm font-medium text-muted-foreground">Total Expenses</CardTitle>
          </CardHeader>
          <CardContent>
             <div className="text-2xl font-bold">
                ${expenses.reduce((sum, e) => sum + e.amount, 0).toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2})}
             </div>
          </CardContent>
        </Card>
      </div>

      <div className="flex items-center space-x-2">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            placeholder="Search expenses..."
            className="pl-9"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
      </div>

      <div className="border rounded-lg overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Date</TableHead>
              <TableHead>Number</TableHead>
              <TableHead>Vendor</TableHead>
              <TableHead>Category</TableHead>
              <TableHead>Description</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Amount</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
             {loading ? (
                 <TableRow>
                     <TableCell colSpan={7} className="h-24 text-center"><Loader2 className="w-6 h-6 animate-spin mx-auto" /></TableCell>
                 </TableRow>
             ) : filteredExpenses.length === 0 ? (
                 <TableRow>
                     <TableCell colSpan={7} className="h-24 text-center text-muted-foreground">No expenses found.</TableCell>
                 </TableRow>
             ) : (
                 filteredExpenses.map(expense => (
                     <TableRow key={expense.expense_id}>
                         <TableCell>{format(new Date(expense.expense_date), "MMM d, yyyy")}</TableCell>
                         <TableCell className="font-mono text-xs">{expense.expense_number}</TableCell>
                         <TableCell className="font-medium">{expense.vendor_name}</TableCell>
                         <TableCell><Badge variant="outline">{expense.category_name}</Badge></TableCell>
                         <TableCell className="text-muted-foreground text-sm max-w-[200px] truncate">{expense.description}</TableCell>
                         <TableCell><Badge variant={expense.payment_status === 'paid' ? 'default' : 'secondary'} className="capitalize">{expense.payment_status}</Badge></TableCell>
                         <TableCell className="text-right font-bold text-destructive">-${expense.amount.toFixed(2)}</TableCell>
                     </TableRow>
                 ))
             )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
