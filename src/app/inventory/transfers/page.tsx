"use client";

import { useState, useEffect } from "react";
import { Plus, Search, Loader2, ArrowRightLeft, Package, Building, CheckCircle2 } from "lucide-react";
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
import { Card, CardContent } from "@/components/ui/card";
import { select, execute } from "@/lib/database";
import { toast } from "sonner";
import { format } from "date-fns";
import { useAuthStore } from "@/store/auth-store";

interface Transfer {
  transfer_id: number;
  transfer_number: string;
  from_store_name: string;
  to_store_name: string;
  status: string;
  transfer_date: string;
  item_count: number;
}

interface Store {
  store_id: number;
  store_name: string;
}

interface Product {
  product_id: number;
  product_name: string;
  sku: string;
  quantity_on_hand: number;
}

export default function TransfersPage() {
  const [transfers, setTransfers] = useState<Transfer[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);

  const fetchData = async () => {
    try {
      setLoading(true);
      const data = await select<Transfer>(`
        SELECT 
          t.transfer_id,
          t.transfer_number,
          s1.name as from_store_name,
          s2.name as to_store_name,
          t.status,
          COALESCE(t.shipped_date, t.received_date, datetime('now')) as transfer_date,
          COUNT(ti.transfer_item_id) as item_count
        FROM inventory_transfers t
        JOIN stores s1 ON t.from_store_id = s1.store_id
        JOIN stores s2 ON t.to_store_id = s2.store_id
        LEFT JOIN inventory_transfer_items ti ON t.transfer_id = ti.transfer_id
        GROUP BY t.transfer_id
        ORDER BY t.transfer_id DESC
      `);
      setTransfers(data);
    } catch (error) {
      console.error("Failed to load transfers:", error);
      toast.error("Failed to load transfers");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const filteredTransfers = transfers.filter((t) =>
    t.transfer_number.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const getStatusBadge = (status: string) => {
    const variants: Record<string, any> = {
      pending: "secondary",
      in_transit: "default",
      completed: "default",
      cancelled: "destructive",
    };
    return <Badge variant={variants[status]}>{status.replace("_", " ").toUpperCase()}</Badge>;
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Inventory Transfers</h1>
          <p className="text-muted-foreground">Transfer stock between stores</p>
        </div>
        <Dialog open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen}>
          <DialogTrigger asChild>
            <Button className="bg-emerald-600 hover:bg-emerald-700">
              <Plus className="w-4 h-4 mr-2" />
              New Transfer
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Create Stock Transfer</DialogTitle>
            </DialogHeader>
            <TransferForm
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
            placeholder="Search transfers..."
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
              <TableHead>Transfer #</TableHead>
              <TableHead>From</TableHead>
              <TableHead>To</TableHead>
              <TableHead>Date</TableHead>
              <TableHead className="text-center">Items</TableHead>
              <TableHead>Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              <TableRow>
                <TableCell colSpan={6} className="h-32 text-center">
                  <Loader2 className="w-6 h-6 animate-spin mx-auto mb-2 text-emerald-500" />
                  Loading transfers...
                </TableCell>
              </TableRow>
            ) : filteredTransfers.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="h-32 text-center text-muted-foreground">
                  No transfers found. Create one to get started.
                </TableCell>
              </TableRow>
            ) : (
              filteredTransfers.map((transfer) => (
                <TableRow key={transfer.transfer_id}>
                  <TableCell className="font-mono font-semibold">{transfer.transfer_number}</TableCell>
                  <TableCell>{transfer.from_store_name}</TableCell>
                  <TableCell>{transfer.to_store_name}</TableCell>
                  <TableCell className="text-sm">
                    {format(new Date(transfer.transfer_date), "MMM d, yyyy")}
                  </TableCell>
                  <TableCell className="text-center">{transfer.item_count}</TableCell>
                  <TableCell>{getStatusBadge(transfer.status)}</TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}

function TransferForm({ onSuccess }: { onSuccess: () => void }) {
  const { user } = useAuthStore();
  const [stores, setStores] = useState<Store[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [formData, setFormData] = useState({
    fromStoreId: "",
    toStoreId: "",
    notes: "",
  });
  const [items, setItems] = useState<Array<{ productId: string; quantity: string }>>([
    { productId: "", quantity: "" },
  ]);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const loadData = async () => {
      const storeData = await select<Store>("SELECT store_id, name as store_name FROM stores");
      setStores(storeData);
    };
    loadData();
  }, []);

  useEffect(() => {
    if (formData.fromStoreId) {
      const loadProducts = async () => {
        const productData = await select<Product>(
          `SELECT p.product_id, p.product_name, p.sku, COALESCE(i.quantity_on_hand, 0) as quantity_on_hand
           FROM products p
           LEFT JOIN inventory i ON p.product_id = i.product_id AND i.store_id = ?
           WHERE p.status = 'active' AND COALESCE(i.quantity_on_hand, 0) > 0`,
          [formData.fromStoreId]
        );
        setProducts(productData);
      };
      loadProducts();
    }
  }, [formData.fromStoreId]);

  const addItem = () => setItems([...items, { productId: "", quantity: "" }]);
  const removeItem = (index: number) => setItems(items.filter((_, i) => i !== index));
  const updateItem = (index: number, field: string, value: string) => {
    const updated = [...items];
    updated[index] = { ...updated[index], [field]: value };
    setItems(updated);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.fromStoreId || !formData.toStoreId || items.length === 0) {
      toast.error("Please fill in all required fields");
      return;
    }

    if (formData.fromStoreId === formData.toStoreId) {
      toast.error("Source and destination stores must be different");
      return;
    }

    setSubmitting(true);
    try {
      const transferNumber = `TRF-${Date.now()}`;

      await execute(
        `INSERT INTO inventory_transfers (
          transfer_number, from_store_id, to_store_id, status, notes, created_by
        ) VALUES (?, ?, ?, 'pending', ?, ?)`,
        [transferNumber, formData.fromStoreId, formData.toStoreId, formData.notes, user?.employee_id]
      );

      const [{ id }] = await select<{ id: number }>("SELECT last_insert_rowid() as id");

      for (const item of items) {
        if (item.productId && item.quantity) {
          await execute(
            `INSERT INTO inventory_transfer_items (transfer_id, product_id, quantity_requested)
             VALUES (?, ?, ?)`,
            [id, item.productId, parseInt(item.quantity)]
          );

          // Update inventory
          await execute(
            `UPDATE inventory SET quantity_on_hand = quantity_on_hand - ?, quantity_available = quantity_available - ?
             WHERE product_id = ? AND store_id = ?`,
            [parseInt(item.quantity), parseInt(item.quantity), item.productId, formData.fromStoreId]
          );

          await execute(
            `INSERT INTO inventory (product_id, store_id, quantity_on_hand, quantity_available)
             VALUES (?, ?, ?, ?)
             ON CONFLICT(product_id, store_id) DO UPDATE SET
             quantity_on_hand = quantity_on_hand + ?, quantity_available = quantity_available + ?`,
            [item.productId, formData.toStoreId, parseInt(item.quantity), parseInt(item.quantity), parseInt(item.quantity), parseInt(item.quantity)]
          );
        }
      }

      toast.success("Transfer created successfully");
      onSuccess();
    } catch (error) {
      console.error("Transfer creation failed:", error);
      toast.error("Failed to create transfer");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label>From Store *</Label>
          <Select value={formData.fromStoreId} onValueChange={(v) => setFormData({ ...formData, fromStoreId: v })}>
            <SelectTrigger>
              <SelectValue placeholder="Select source store" />
            </SelectTrigger>
            <SelectContent>
              {stores.map((s) => (
                <SelectItem key={s.store_id} value={s.store_id.toString()}>
                  {s.store_name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <Label>To Store *</Label>
          <Select value={formData.toStoreId} onValueChange={(v) => setFormData({ ...formData, toStoreId: v })}>
            <SelectTrigger>
              <SelectValue placeholder="Select destination store" />
            </SelectTrigger>
            <SelectContent>
              {stores.filter(s => s.store_id.toString() !== formData.fromStoreId).map((s) => (
                <SelectItem key={s.store_id} value={s.store_id.toString()}>
                  {s.store_name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <Label>Transfer Items *</Label>
          <Button type="button" variant="outline" size="sm" onClick={addItem} disabled={!formData.fromStoreId}>
            <Plus className="w-3 h-3 mr-1" />
            Add Item
          </Button>
        </div>

        <div className="border rounded-lg p-4 space-y-3 max-h-[300px] overflow-y-auto">
          {items.map((item, index) => (
            <div key={index} className="grid grid-cols-12 gap-2 items-end">
              <div className="col-span-8 space-y-1">
                <Label className="text-xs">Product</Label>
                <Select
                  value={item.productId}
                  onValueChange={(v) => updateItem(index, "productId", v)}
                  disabled={!formData.fromStoreId}
                >
                  <SelectTrigger className="h-9">
                    <SelectValue placeholder="Select product" />
                  </SelectTrigger>
                  <SelectContent>
                    {products.map((p) => (
                      <SelectItem key={p.product_id} value={p.product_id.toString()}>
                        {p.product_name} ({p.sku}) - Stock: {p.quantity_on_hand}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="col-span-3 space-y-1">
                <Label className="text-xs">Quantity</Label>
                <Input
                  type="number"
                  min="1"
                  className="h-9"
                  value={item.quantity}
                  onChange={(e) => updateItem(index, "quantity", e.target.value)}
                  placeholder="0"
                />
              </div>
              <div className="col-span-1">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => removeItem(index)}
                  disabled={items.length === 1}
                  className="h-9 w-9 p-0"
                >
                  ✕
                </Button>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="space-y-2">
        <Label>Notes</Label>
        <Textarea
          value={formData.notes}
          onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
          rows={2}
          placeholder="Transfer notes..."
        />
      </div>

      <DialogFooter>
        <Button variant="outline" type="button" onClick={onSuccess}>
          Cancel
        </Button>
        <Button type="submit" disabled={submitting} className="bg-emerald-600 hover:bg-emerald-700">
          {submitting && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
          Create Transfer
        </Button>
      </DialogFooter>
    </form>
  );
}
