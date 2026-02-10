"use client";

import { useState, useEffect } from "react";
import { Plus, Search, Loader2, Package, TrendingUp, TrendingDown, History, AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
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
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { select, execute } from "@/lib/database";
import { toast } from "sonner";
import { format } from "date-fns";
import { useAuthStore } from "@/store/auth-store";

interface Product {
  product_id: number;
 sku: string;
  product_name: string;
  quantity_on_hand: number;
}

interface Transaction {
  transaction_id: number;
  product_name: string;
  sku: string;
  transaction_type: string;
  quantity: number;
  quantity_before: number;
  quantity_after: number;
  reason: string;
  notes: string;
  transaction_date: string;
  created_by_name: string;
}

export default function StockAdjustmentsPage() {
  const { user } = useAuthStore();
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);

  const fetchData = async () => {
    try {
      setLoading(true);
      // Fetch transaction history
      const txData = await select<Transaction>(`
        SELECT 
          it.transaction_id,
          p.product_name,
          p.sku,
          it.transaction_type,
          it.quantity,
          it.quantity_before,
          it.quantity_after,
          it.reason,
          it.notes,
          it.transaction_date,
          COALESCE(e.first_name || ' ' || e.last_name, 'System') as created_by_name
        FROM inventory_transactions it
        JOIN products p ON it.product_id = p.product_id
        LEFT JOIN users u ON it.created_by = u.user_id
        LEFT JOIN employees e ON u.employee_id = e.employee_id
        WHERE it.transaction_type LIKE 'adjustment%' OR it.transaction_type = 'correction'
        ORDER BY it.transaction_date DESC
        LIMIT 200
      `);
      setTransactions(txData);

      // Fetch products for adjustment form
      const prodData = await select<Product>(`
        SELECT 
          p.product_id,
          p.sku,
          p.product_name,
          COALESCE(i.quantity_on_hand, 0) as quantity_on_hand
        FROM products p
        LEFT JOIN inventory i ON p.product_id = i.product_id
        WHERE p.status = 'active'
        ORDER BY p.product_name
      `);
      setProducts(prodData);
    } catch (error) {
      console.error("Failed to load adjustments:", error);
      toast.error("Failed to load data");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const filteredTransactions = transactions.filter(
    (tx) =>
      tx.product_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      tx.sku.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const getTypeIcon = (type: string) => {
    if (type === "adjustment_in") return <TrendingUp className="w-4 h-4 text-emerald-500" />;
    if (type === "adjustment_out") return <TrendingDown className="w-4 h-4 text-destructive" />;
    return <History className="w-4 h-4 text-blue-500" />;
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Stock Adjustments</h1>
          <p className="text-muted-foreground">Track and manage inventory corrections & adjustments</p>
        </div>
        <Dialog open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen}>
          <DialogTrigger asChild>
            <Button className="bg-emerald-600 hover:bg-emerald-700">
              <Plus className="w-4 h-4 mr-2" />
              New Adjustment
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>Create Stock Adjustment</DialogTitle>
            </DialogHeader>
            <AdjustmentForm
              products={products}
              onSuccess={() => {
                setIsAddDialogOpen(false);
                fetchData();
              }}
            />
          </DialogContent>
        </Dialog>
      </div>

      <div className="flex items-center space-x-2">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            placeholder="Search by product name or SKU..."
            className="pl-9 bg-muted/50"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
      </div>

      <div className="border border-border/40 rounded-lg overflow-hidden bg-card">
        <Table>
          <TableHeader>
            <TableRow className="bg-muted/30 hover:bg-muted/30">
              <TableHead className="w-[50px]">Type</TableHead>
              <TableHead>Product</TableHead>
              <TableHead className="text-center">Change</TableHead>
              <TableHead className="text-center">Before</TableHead>
              <TableHead className="text-center">After</TableHead>
              <TableHead>Reason</TableHead>
              <TableHead>Date</TableHead>
              <TableHead>By</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              <TableRow>
                <TableCell colSpan={8} className="h-32 text-center text-muted-foreground">
                  <Loader2 className="w-6 h-6 animate-spin mx-auto mb-2" />
                  Loading adjustments...
                </TableCell>
              </TableRow>
            ) : filteredTransactions.length === 0 ? (
              <TableRow>
                <TableCell colSpan={8} className="h-32 text-center text-muted-foreground italic">
                  No adjustments found. Create one to get started.
                </TableCell>
              </TableRow>
            ) : (
              filteredTransactions.map((tx) => (
                <TableRow key={tx.transaction_id} className="group">
                  <TableCell>{getTypeIcon(tx.transaction_type)}</TableCell>
                  <TableCell>
                    <div className="font-medium">{tx.product_name}</div>
                    <div className="text-xs text-muted-foreground font-mono">{tx.sku}</div>
                  </TableCell>
                  <TableCell className="text-center">
                    <Badge variant={tx.quantity > 0 ? "default" : "destructive"}>
                      {tx.quantity > 0 ? "+" : ""}{tx.quantity}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-center text-muted-foreground">{tx.quantity_before}</TableCell>
                  <TableCell className="text-center font-bold">{tx.quantity_after}</TableCell>
                  <TableCell>
                    <Badge variant="outline">{tx.reason || "N/A"}</Badge>
                    {tx.notes && (
                      <p className="text-xs text-muted-foreground mt-1 truncate max-w-[200px]">{tx.notes}</p>
                    )}
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground">
                    {format(new Date(tx.transaction_date), "MMM d, yyyy h:mm a")}
                  </TableCell>
                  <TableCell className="text-xs">{tx.created_by_name}</TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}

function AdjustmentForm({
  products,
  onSuccess,
}: {
  products: Product[];
  onSuccess: () => void;
}) {
  const { user } = useAuthStore();
  const [productId, setProductId] = useState("");
  const [adjustmentType, setAdjustmentType] = useState("increase");
  const [quantity, setQuantity] = useState("");
  const [reason, setReason] = useState("");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const selectedProduct = products.find((p) => p.product_id.toString() === productId);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!productId || !quantity || !reason) {
      toast.error("Please fill in all required fields");
      return;
    }

    setSubmitting(true);
    try {
      const qtyChange = adjustmentType === "increase" ? parseInt(quantity) : -parseInt(quantity);
      const currentStock = selectedProduct?.quantity_on_hand || 0;
      const newStock = currentStock + qtyChange;

      if (newStock < 0) {
        toast.error("Adjustment would result in negative stock");
        return;
      }

      const txType = adjustmentType === "increase" ? "adjustment_in" : "adjustment_out";

      // Insert transaction
      await execute(
        `INSERT INTO inventory_transactions (
          product_id, store_id, transaction_type, quantity, quantity_before, quantity_after,
          reason, notes, created_by
        ) VALUES (?, 1, ?, ?, ?, ?, ?, ?, ?)`,
        [productId, txType, qtyChange, currentStock, newStock, reason, notes, user?.employee_id || null]
      );

      // Update inventory
      await execute(
        "UPDATE inventory SET quantity_on_hand = ?, quantity_available = ?, updated_at = CURRENT_TIMESTAMP WHERE product_id = ?",
        [newStock, newStock, productId]
      );

      toast.success("Stock adjusted successfully");
      onSuccess();
    } catch (error) {
      console.error("Adjustment failed:", error);
      toast.error("Failed to adjust stock");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="space-y-2">
        <Label>
          Product <span className="text-destructive">*</span>
        </Label>
        <Select value={productId} onValueChange={setProductId}>
          <SelectTrigger>
            <SelectValue placeholder="Select a product" />
          </SelectTrigger>
          <SelectContent>
            {products.map((p) => (
              <SelectItem key={p.product_id} value={p.product_id.toString()}>
                {p.product_name} (SKU: {p.sku}) - Current: {p.quantity_on_hand}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {selectedProduct && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium">Current Stock</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{selectedProduct.quantity_on_hand} units</div>
          </CardContent>
        </Card>
      )}

      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label>
            Adjustment Type <span className="text-destructive">*</span>
          </Label>
          <Select value={adjustmentType} onValueChange={setAdjustmentType}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="increase">Increase Stock</SelectItem>
              <SelectItem value="decrease">Decrease Stock</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <Label>
            Quantity <span className="text-destructive">*</span>
          </Label>
          <Input
            type="number"
            min="1"
            value={quantity}
            onChange={(e) => setQuantity(e.target.value)}
            placeholder="Enter quantity"
            required
          />
        </div>
      </div>

      <div className="space-y-2">
        <Label>
          Reason <span className="text-destructive">*</span>
        </Label>
        <Select value={reason} onValueChange={setReason}>
          <SelectTrigger>
            <SelectValue placeholder="Select reason" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="damage">Damage</SelectItem>
            <SelectItem value="theft">Theft/Loss</SelectItem>
            <SelectItem value="expired">Expired</SelectItem>
            <SelectItem value="correction">Count Correction</SelectItem>
            <SelectItem value="return">Customer Return</SelectItem>
            <SelectItem value="found">Found/Recovered</SelectItem>
            <SelectItem value="other">Other</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="space-y-2">
        <Label>Notes</Label>
        <Textarea
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Additional details about this adjustment..."
          rows={3}
        />
      </div>

      {selectedProduct && quantity && (
        <Card className={adjustmentType === "increase" ? "bg-emerald-500/5 border-emerald-500/20" : "bg-destructive/5 border-destructive/20"}>
          <CardContent className="pt-4">
            <div className="flex items-center justify-between text-sm">
              <span>New Stock Level:</span>
              <span className="text-lg font-bold">
                {selectedProduct.quantity_on_hand + (adjustmentType === "increase" ? parseInt(quantity || "0") : -parseInt(quantity || "0"))} units
              </span>
            </div>
          </CardContent>
        </Card>
      )}

      <DialogFooter>
        <Button variant="outline" type="button" onClick={onSuccess}>
          Cancel
        </Button>
        <Button type="submit" disabled={submitting} className="bg-emerald-600 hover:bg-emerald-700">
          {submitting && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
          Confirm Adjustment
        </Button>
      </DialogFooter>
    </form>
  );
}
