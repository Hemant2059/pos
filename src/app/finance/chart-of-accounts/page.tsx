"use client";

import { useEffect, useState } from "react";
import { select, execute } from "@/lib/database";
import { toast } from "sonner";
import { 
  Loader2, 
  Plus, 
  Search, 
  Filter, 
  MoreVertical, 
  Pencil, 
  Trash2, 
  FolderTree,
  Building2,
  Wallet,
  TrendingUp,
  TrendingDown,
  PieChart
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";

interface AccountType {
  account_type_id: number;
  type_code: string;
  name: string;
  category: string;
  normal_balance: string;
}

interface Account {
  account_id: number;
  account_code: string;
  account_name: string;
  account_type_id: number;
  account_type: string;
  normal_balance: string;
  current_balance: number;
  is_active: number;
  description: string;
  parent_account_id: number | null;
}

export default function ChartOfAccountsPage() {
  const [loading, setLoading] = useState(true);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [accountTypes, setAccountTypes] = useState<AccountType[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingAccount, setEditingAccount] = useState<Account | null>(null);

  const [formData, setFormData] = useState({
    account_code: "",
    account_name: "",
    account_type_id: "",
    description: "",
    parent_account_id: "none",
  });

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    setLoading(true);
    try {
      const types = await select<AccountType>("SELECT * FROM account_types ORDER BY category, name");
      setAccountTypes(types);

      const accs = await select<Account>(`
        SELECT a.*, t.name as account_type_display 
        FROM chart_of_accounts a
        JOIN account_types t ON a.account_type_id = t.account_type_id
        ORDER BY a.account_code
      `);
      setAccounts(accs);
    } catch (error) {
      console.error("Failed to fetch COA data:", error);
      toast.error("Failed to load Chart of Accounts");
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.account_code || !formData.account_name || !formData.account_type_id) {
      toast.error("Please fill in all required fields");
      return;
    }

    try {
      const selectedType = accountTypes.find(t => t.account_type_id === parseInt(formData.account_type_id));
      if (!selectedType) return;

      if (editingAccount) {
        await execute(
          `UPDATE chart_of_accounts SET 
            account_code = ?, 
            account_name = ?, 
            account_type_id = ?, 
            account_type = ?, 
            normal_balance = ?, 
            description = ?, 
            parent_account_id = ?,
            updated_at = CURRENT_TIMESTAMP
          WHERE account_id = ?`,
          [
            formData.account_code,
            formData.account_name,
            parseInt(formData.account_type_id),
            selectedType.category,
            selectedType.normal_balance,
            formData.description,
            formData.parent_account_id === "none" ? null : parseInt(formData.parent_account_id),
            editingAccount.account_id
          ]
        );
        toast.success("Account updated successfully");
      } else {
        await execute(
          `INSERT INTO chart_of_accounts (
            organization_id, account_code, account_name, account_type_id, account_type, normal_balance, description, parent_account_id
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            1, // organization_id
            formData.account_code,
            formData.account_name,
            parseInt(formData.account_type_id),
            selectedType.category,
            selectedType.normal_balance,
            formData.description,
            formData.parent_account_id === "none" ? null : parseInt(formData.parent_account_id)
          ]
        );
        toast.success("Account created successfully");
      }

      setIsDialogOpen(false);
      resetForm();
      fetchData();
    } catch (error) {
      console.error("Failed to save account:", error);
      toast.error("Failed to save account");
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm("Are you sure you want to delete this account?")) return;
    try {
      await execute("DELETE FROM chart_of_accounts WHERE account_id = ?", [id]);
      toast.success("Account deleted");
      fetchData();
    } catch (error) {
      toast.error("Failed to delete account. It might be in use.");
    }
  };

  const resetForm = () => {
    setFormData({
      account_code: "",
      account_name: "",
      account_type_id: "",
      description: "",
      parent_account_id: "none",
    });
    setEditingAccount(null);
  };

  const handleEdit = (account: Account) => {
    setEditingAccount(account);
    setFormData({
      account_code: account.account_code,
      account_name: account.account_name,
      account_type_id: account.account_type_id.toString(),
      description: account.description || "",
      parent_account_id: account.parent_account_id?.toString() || "none",
    });
    setIsDialogOpen(true);
  };

  const filteredAccounts = accounts.filter(a => 
    a.account_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    a.account_code.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const getCategoryColor = (cat: string) => {
    switch(cat.toLowerCase()) {
      case 'asset': return 'bg-blue-500/10 text-blue-500 border-blue-500/20';
      case 'liability': return 'bg-red-500/10 text-red-500 border-red-500/20';
      case 'equity': return 'bg-purple-500/10 text-purple-500 border-purple-500/20';
      case 'revenue': return 'bg-emerald-500/10 text-emerald-500 border-emerald-500/20';
      case 'expense': return 'bg-orange-500/10 text-orange-500 border-orange-500/20';
      default: return 'bg-slate-500/10 text-slate-500 border-slate-500/20';
    }
  };

  const getCategoryIcon = (cat: string) => {
    switch(cat.toLowerCase()) {
      case 'asset': return <Wallet className="w-4 h-4" />;
      case 'liability': return <TrendingDown className="w-4 h-4" />;
      case 'equity': return <PieChart className="w-4 h-4" />;
      case 'revenue': return <TrendingUp className="w-4 h-4" />;
      case 'expense': return <Building2 className="w-4 h-4" />;
      default: return <FolderTree className="w-4 h-4" />;
    }
  };

  return (
    <div className="p-8 space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Chart of Accounts</h1>
          <p className="text-muted-foreground">Manage your organization's financial accounts and ledger structure.</p>
        </div>
        <Dialog open={isDialogOpen} onOpenChange={(open) => {
          setIsDialogOpen(open);
          if (!open) resetForm();
        }}>
          <DialogTrigger asChild>
            <Button className="bg-emerald-600 hover:bg-emerald-700">
              <Plus className="w-4 h-4 mr-2" />
              Add Account
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-[500px]">
            <DialogHeader>
              <DialogTitle>{editingAccount ? "Edit Account" : "Add New Account"}</DialogTitle>
              <DialogDescription>
                Create a new account in your chart of accounts.
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={handleSubmit} className="space-y-4 py-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="account_code">Account Code</Label>
                  <Input 
                    id="account_code" 
                    placeholder="e.g. 1001" 
                    value={formData.account_code}
                    onChange={e => setFormData({...formData, account_code: e.target.value})}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="account_type">Account Type</Label>
                  <Select 
                    value={formData.account_type_id} 
                    onValueChange={v => setFormData({...formData, account_type_id: v})}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select Type" />
                    </SelectTrigger>
                    <SelectContent>
                      {accountTypes.map(t => (
                        <SelectItem key={t.account_type_id} value={t.account_type_id.toString()}>
                          {t.name} ({t.category})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="account_name">Account Name</Label>
                <Input 
                  id="account_name" 
                  placeholder="e.g. Petty Cash" 
                  value={formData.account_name}
                  onChange={e => setFormData({...formData, account_name: e.target.value})}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="parent_account">Parent Account (Optional)</Label>
                <Select 
                  value={formData.parent_account_id} 
                  onValueChange={v => setFormData({...formData, parent_account_id: v})}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="None" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">None (Primary Account)</SelectItem>
                    {accounts.filter(a => a.account_id !== editingAccount?.account_id).map(a => (
                      <SelectItem key={a.account_id} value={a.account_id.toString()}>
                        {a.account_code} - {a.account_name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="description">Description</Label>
                <Input 
                  id="description" 
                  placeholder="Additional details..." 
                  value={formData.description}
                  onChange={e => setFormData({...formData, description: e.target.value})}
                />
              </div>
              <DialogFooter className="pt-4">
                <Button type="button" variant="outline" onClick={() => setIsDialogOpen(false)}>Cancel</Button>
                <Button type="submit" className="bg-emerald-600 hover:bg-emerald-700">
                  {editingAccount ? "Save Changes" : "Create Account"}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <CardTitle className="text-lg font-medium">Ledger Accounts</CardTitle>
            <div className="flex items-center gap-2">
              <div className="relative">
                <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                  type="search"
                  placeholder="Search accounts..."
                  className="pl-8 w-[250px] h-9"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </div>
              <Button variant="outline" size="icon" className="h-9 w-9">
                <Filter className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="rounded-md border">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/50">
                  <TableHead className="w-[100px]">Code</TableHead>
                  <TableHead>Account Name</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Category</TableHead>
                  <TableHead className="text-right">Balance</TableHead>
                  <TableHead className="w-[80px]"></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  <TableRow>
                    <TableCell colSpan={6} className="h-24 text-center">
                      <div className="flex items-center justify-center">
                        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                        <span className="ml-2 text-muted-foreground">Loading accounts...</span>
                      </div>
                    </TableCell>
                  </TableRow>
                ) : filteredAccounts.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className="h-24 text-center text-muted-foreground">
                      No accounts found. Create your first account to get started.
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredAccounts.map((account) => (
                    <TableRow key={account.account_id} className="group hover:bg-muted/30">
                      <TableCell className="font-mono text-sm font-medium">{account.account_code}</TableCell>
                      <TableCell>
                        <div className="flex flex-col">
                          <span className="font-medium">{account.account_name}</span>
                          {account.description && (
                            <span className="text-xs text-muted-foreground line-clamp-1">{account.description}</span>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>
                        {(account as any).account_type_display}
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className={`flex items-center gap-1 w-fit capitalize font-normal ${getCategoryColor(account.account_type)}`}>
                          {getCategoryIcon(account.account_type)}
                          {account.account_type}
                        </Badge>
                      </TableCell>
                      <TableCell className={`text-right font-mono ${account.current_balance < 0 ? 'text-red-500' : ''}`}>
                        {new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(account.current_balance || 0)}
                      </TableCell>
                      <TableCell>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon" className="h-8 w-8 opacity-0 group-hover:opacity-100 transition-opacity">
                              <MoreVertical className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" className="w-[160px]">
                            <DropdownMenuItem onClick={() => handleEdit(account)}>
                              <Pencil className="mr-2 h-4 w-4" />
                              Edit Account
                            </DropdownMenuItem>
                            <DropdownMenuItem className="text-red-600 focus:text-red-700" onClick={() => handleDelete(account.account_id)}>
                              <Trash2 className="mr-2 h-4 w-4" />
                              Delete
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
      
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card className="bg-blue-500/5 border-blue-500/10">
          <CardContent className="pt-6">
            <div className="flex items-center gap-4">
              <div className="p-3 bg-blue-500/10 rounded-xl">
                <Wallet className="w-6 h-6 text-blue-500" />
              </div>
              <div>
                <p className="text-sm font-medium text-muted-foreground">Total Assets</p>
                <p className="text-2xl font-bold text-blue-600">
                  {new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(
                    accounts.filter(a => a.account_type.toLowerCase() === 'asset').reduce((sum, a) => sum + (a.current_balance || 0), 0)
                  )}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="bg-red-500/5 border-red-500/10">
          <CardContent className="pt-6">
            <div className="flex items-center gap-4">
              <div className="p-3 bg-red-500/10 rounded-xl">
                <TrendingDown className="w-6 h-6 text-red-500" />
              </div>
              <div>
                <p className="text-sm font-medium text-muted-foreground">Total Liabilities</p>
                <p className="text-2xl font-bold text-red-600">
                  {new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(
                    accounts.filter(a => a.account_type.toLowerCase() === 'liability').reduce((sum, a) => sum + (a.current_balance || 0), 0)
                  )}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="bg-emerald-500/5 border-emerald-500/10">
          <CardContent className="pt-6">
            <div className="flex items-center gap-4">
              <div className="p-3 bg-emerald-500/10 rounded-xl">
                <PieChart className="w-6 h-6 text-emerald-500" />
              </div>
              <div>
                <p className="text-sm font-medium text-muted-foreground">Net Equity</p>
                <p className="text-2xl font-bold text-emerald-600">
                  {new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(
                    accounts.filter(a => a.account_type.toLowerCase() === 'equity').reduce((sum, a) => sum + (a.current_balance || 0), 0)
                  )}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
