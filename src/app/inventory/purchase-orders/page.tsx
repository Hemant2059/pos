"use client";

import { useState, useEffect } from "react";
import { Plus, Search, Loader2, Package, FileText, Check, Clock, Truck, AlertCircle } from "lucide-react";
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { select, execute } from "@/lib/database";
import { toast } from "sonner";
import { format } from "date-fns";
import { useAuthStore } from "@/store/auth-store";

interface PurchaseOrder {
  purchase_order_id: number;
  po_number: string;
  supplier_id: number;
  supplier_name: string;
  status: string;
  order_date: string;
  expected_delivery_date: string;
  total_amount: number;
  created_by_name: string;
}

interface POItem {
  po_item_id: number;
  product_id: number;
  product_name: string;
  sku: string;
  quantity_ordered: number;
  quantity_received: number;
  unit_cost: number;
  line_total: number;
}

interface Supplier {
  supplier_id: number;
  name: string;
}

interface Product {
  product_id: number;
  product_name: string;
  sku: string;
  cost_price: number;
}

export default function PurchaseOrdersPage() {
  const [purchaseOrders, setPurchaseOrders] = useState<PurchaseOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);

  const fetchData = async () => {
    try {
      setLoading(true);
      const data = await select<PurchaseOrder>(`
        SELECT 
          po.purchase_order_id,
          po.po_number,
          po.supplier_id,
          s.name as supplier_name,
          po.status,
          po.order_date,
          po.expected_delivery_date,
          po.total_amount,
          COALESCE(e.first_name || ' ' || e.last_name, 'System') as created_by_name
        FROM purchase_orders po
        JOIN suppliers s ON po.supplier_id = s.supplier_id
        LEFT JOIN users u ON po.created_by = u.user_id
        LEFT JOIN employees e ON u.employee_id = e.employee_id
        ORDER BY po.order_date DESC
      `);
      setPurchaseOrders(data);
    } catch (error) {
      console.error("Failed to load purchase orders:", error);
      toast.error("Failed to load purchase orders");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const filteredPOs = purchaseOrders.filter((po) => {
    const matchesSearch =
      po.po_number.toLowerCase().includes(searchQuery.toLowerCase()) ||
      po.supplier_name.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesStatus = statusFilter === "all" || po.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const getStatusBadge = (status: string) => {
    const variants: Record<string, { variant: any; icon: any }> = {
      draft: { variant: "secondary", icon: FileText },
      ordered: { variant: "default", icon: Clock },
      partial: { variant: "outline", icon: Package },
      received: { variant: "default", icon: Check },
    };
    const config = variants[status] || variants.draft;
    const Icon = config.icon;
    return (
      <Badge variant={config.variant} className="gap-1">
        <Icon className="w-3 h-3" />
        {status.charAt(0).toUpperCase() + status.slice(1)}
      </Badge>
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Purchase Orders</h1>
          <p className="text-muted-foreground">Create and manage purchase orders from suppliers</p>
        </div>
        <Dialog open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen}>
          <DialogTrigger asChild>
            <Button className="bg-emerald-600 hover:bg-emerald-700">
              <Plus className="w-4 h-4 mr-2" />
              New Purchase Order
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Create Purchase Order</DialogTitle>
            </DialogHeader>
            <POForm
              onSuccess={() => {
                setIsAddDialogOpen(false);
                fetchData();
              }}
            />
          </DialogContent>
        </Dialog>
      </div>

      <div className="flex items-center gap-4">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            placeholder="Search by PO# or supplier..."
            className="pl-9 bg-muted/50"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-[180px]">
            <SelectValue placeholder="Filter by status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Status</SelectItem>
            <SelectItem value="draft">Draft</SelectItem>
            <SelectItem value="ordered">Ordered</SelectItem>
            <SelectItem value="partial">Partially Received</SelectItem>
            <SelectItem value="received">Received</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="border border-border/40 rounded-lg overflow-hidden bg-card">
        <Table>
          <TableHeader>
            <TableRow className="bg-muted/30 hover:bg-muted/30">
              <TableHead>PO Number</TableHead>
              <TableHead>Supplier</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Order Date</TableHead>
              <TableHead>Expected</TableHead>
              <TableHead className="text-right">Total</TableHead>
              <TableHead>Created By</TableHead>
              <TableHead className="text-center">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              <TableRow>
                <TableCell colSpan={8} className="h-32 text-center">
                  <Loader2 className="w-6 h-6 animate-spin mx-auto mb-2 text-emerald-500" />
                  Loading purchase orders...
                </TableCell>
              </TableRow>
            ) : filteredPOs.length === 0 ? (
              <TableRow>
                <TableCell colSpan={8} className="h-32 text-center text-muted-foreground">
                  No purchase orders found. Create one to get started.
                </TableCell>
              </TableRow>
            ) : (
              filteredPOs.map((po) => (
                <TableRow key={po.purchase_order_id} className="group">
                  <TableCell className="font-mono font-semibold">{po.po_number}</TableCell>
                  <TableCell>{po.supplier_name}</TableCell>
                  <TableCell>{getStatusBadge(po.status)}</TableCell>
                  <TableCell className="text-sm">
                    {format(new Date(po.order_date), "MMM d, yyyy")}
                  </TableCell>
                  <TableCell className="text-sm">
                    {po.expected_delivery_date
                      ? format(new Date(po.expected_delivery_date), "MMM d, yyyy")
                      : "—"}
                  </TableCell>
                  <TableCell className="text-right font-semibold">
                    ${po.total_amount.toFixed(2)}
                  </TableCell>
                  <TableCell className="text-sm text-muted-foreground">
                    {po.created_by_name}
                  </TableCell>
                  <TableCell className="text-center">
                    <Dialog>
                      <DialogTrigger asChild>
                        <Button variant="outline" size="sm">
                          <Package className="w-3 h-3 mr-1" />
                          View/Receive
                        </Button>
                      </DialogTrigger>
                      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
                        <DialogHeader>
                          <DialogTitle>Purchase Order: {po.po_number}</DialogTitle>
                        </DialogHeader>
                        <ReceiveStockDialog poId={po.purchase_order_id} onSuccess={fetchData} />
                      </DialogContent>
                    </Dialog>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}

function POForm({ onSuccess }: { onSuccess: () => void }) {
  const { user } = useAuthStore();
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [formData, setFormData] = useState({
    supplierId: "",
    expectedDate: "",
    notes: "",
  });
  const [items, setItems] = useState<Array<{ productId: string; quantity: string; unitCost: string }>>([
    { productId: "", quantity: "", unitCost: "" },
  ]);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const loadData = async () => {
      const supplierData = await select<Supplier>("SELECT supplier_id, name FROM suppliers WHERE status = 'active'");
      setSuppliers(supplierData);
      const productData = await select<Product>(
        "SELECT product_id, product_name, sku, cost_price FROM products WHERE status = 'active'"
      );
      setProducts(productData);
    };
    loadData();
  }, []);

  const addItem = () => {
    setItems([...items, { productId: "", quantity: "", unitCost: "" }]);
  };

  const removeItem = (index: number) => {
    setItems(items.filter((_, i) => i !== index));
  };

  const updateItem = (index: number, field: string, value: string) => {
    const updated = [...items];
    updated[index] = { ...updated[index], [field]: value };
    setItems(updated);
  };

  const calculateTotal = () => {
    return items.reduce((sum, item) => {
      const qty = parseFloat(item.quantity) || 0;
      const cost = parseFloat(item.unitCost) || 0;
      return sum + qty * cost;
    }, 0);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.supplierId || items.length === 0) {
      toast.error("Please select a supplier and add at least one item");
      return;
    }

    setSubmitting(true);
    try {
      // Generate PO number
      const poNumber = `PO-${Date.now()}`;
      const total = calculateTotal();

      // Insert PO
      await execute(
        `INSERT INTO purchase_orders (
          po_number, supplier_id, store_id, status, expected_delivery_date, total_amount, notes, created_by
        ) VALUES (?, ?, 1, 'draft', ?, ?, ?, ?)`,
        [poNumber, formData.supplierId, formData.expectedDate || null, total, formData.notes, user?.employee_id]
      );

      const [{ id }] = await select<{ id: number }>("SELECT last_insert_rowid() as id");

      // Insert PO items
      for (const item of items) {
        if (item.productId && item.quantity && item.unitCost) {
          const lineTotal = parseFloat(item.quantity) * parseFloat(item.unitCost);
          await execute(
            `INSERT INTO purchase_order_items (purchase_order_id, product_id, quantity_ordered, unit_cost, line_total)
             VALUES (?, ?, ?, ?, ?)`,
            [id, item.productId, parseInt(item.quantity), parseFloat(item.unitCost), lineTotal]
          );
        }
      }

      toast.success("Purchase order created successfully");
      onSuccess();
    } catch (error) {
      console.error("PO creation failed:", error);
      toast.error("Failed to create purchase order");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label>Supplier *</Label>
          <Select value={formData.supplierId} onValueChange={(v) => setFormData({ ...formData, supplierId: v })}>
            <SelectTrigger>
              <SelectValue placeholder="Select supplier" />
            </SelectTrigger>
            <SelectContent>
              {suppliers.map((v) => (
                <SelectItem key={v.supplier_id} value={v.supplier_id.toString()}>
                  {v.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <Label>Expected Delivery Date</Label>
          <Input
            type="date"
            value={formData.expectedDate}
            onChange={(e) => setFormData({ ...formData, expectedDate: e.target.value })}
          />
        </div>
      </div>

      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <Label>Order Items *</Label>
          <Button type="button" variant="outline" size="sm" onClick={addItem}>
            <Plus className="w-3 h-3 mr-1" />
            Add Item
          </Button>
        </div>

        <div className="border rounded-lg p-4 space-y-3 max-h-[300px] overflow-y-auto">
          {items.map((item, index) => (
            <div key={index} className="grid grid-cols-12 gap-2 items-end">
              <div className="col-span-5 space-y-1">
                <Label className="text-xs">Product</Label>
                <Select
                  value={item.productId}
                  onValueChange={(v) => {
                    updateItem(index, "productId", v);
                    const product = products.find((p) => p.product_id.toString() === v);
                    if (product) {
                      updateItem(index, "unitCost", product.cost_price.toString());
                    }
                  }}
                >
                  <SelectTrigger className="h-9">
                    <SelectValue placeholder="Select product" />
                  </SelectTrigger>
                  <SelectContent>
                    {products.map((p) => (
                      <SelectItem key={p.product_id} value={p.product_id.toString()}>
                        {p.product_name} ({p.sku})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="col-span-2 space-y-1">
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
              <div className="col-span-2 space-y-1">
                <Label className="text-xs">Unit Cost</Label>
                <Input
                  type="number"
                  step="0.01"
                  className="h-9"
                  value={item.unitCost}
                  onChange={(e) => updateItem(index, "unitCost", e.target.value)}
                  placeholder="0.00"
                />
              </div>
              <div className="col-span-2 space-y-1">
                <Label className="text-xs">Line Total</Label>
                <div className="h-9 px-3 flex items-center bg-muted rounded-md text-sm font-semibold">
                  ${((parseFloat(item.quantity) || 0) * (parseFloat(item.unitCost) || 0)).toFixed(2)}
                </div>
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
          rows={3}
          placeholder="Additional notes or instructions..."
        />
      </div>

      <Card className="bg-muted/30">
        <CardContent className="p-4 flex items-center justify-between">
          <span className="font-semibold">Total Amount:</span>
          <span className="text-2xl font-bold text-emerald-600">${calculateTotal().toFixed(2)}</span>
        </CardContent>
      </Card>

      <DialogFooter>
        <Button variant="outline" type="button" onClick={onSuccess}>
          Cancel
        </Button>
        <Button type="submit" disabled={submitting} className="bg-emerald-600 hover:bg-emerald-700">
          {submitting && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
          Create Purchase Order
        </Button>
      </DialogFooter>
    </form>
  );
}

function ReceiveStockDialog({ poId, onSuccess }: { poId: number; onSuccess: () => void }) {
  const [poDetails, setPODetails] = useState<any>(null);
  const [items, setItems] = useState<POItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadPO = async () => {
      try {
        const [po] = await select(`
          SELECT po.*, s.name as supplier_name
          FROM purchase_orders po
          JOIN suppliers s ON po.supplier_id = s.supplier_id
          WHERE po.purchase_order_id = ?
        `, [poId]);
        setPODetails(po);

        const itemsData = await select<POItem>(`
          SELECT 
            poi.po_item_id, poi.product_id, p.product_name, p.sku,
            poi.quantity_ordered, poi.quantity_received, poi.unit_cost, poi.line_total
          FROM purchase_order_items poi
          JOIN products p ON poi.product_id = p.product_id
          WHERE poi.purchase_order_id = ?
        `, [poId]);
        setItems(itemsData);
      } catch (error) {
        toast.error("Failed to load PO details");
      } finally {
        setLoading(false);
      }
    };
    loadPO();
  }, [poId]);

  const handleReceive = async (itemId: number, quantityReceived: number) => {
    try {
      const item = items.find((i) => i.po_item_id === itemId);
      if (!item) return;

      const newReceived = item.quantity_received + quantityReceived;
      
      // Update PO item
      await execute(
        "UPDATE purchase_order_items SET quantity_received = ? WHERE po_item_id = ?",
        [newReceived, itemId]
      );

      // Update inventory
      await execute(
        `UPDATE inventory SET 
          quantity_on_hand = quantity_on_hand + ?,
          quantity_available = quantity_available + ?,
          updated_at = CURRENT_TIMESTAMP
        WHERE product_id = ? AND store_id = 1`,
        [quantityReceived, quantityReceived, item.product_id]
      );

      // Record transaction
      const currentStock = await select<{ quantity_on_hand: number }>(
        "SELECT quantity_on_hand FROM inventory WHERE product_id = ? AND store_id = 1",
        [item.product_id]
      );
      const stock = currentStock[0]?.quantity_on_hand || 0;

      await execute(
        `INSERT INTO inventory_transactions (
          product_id, store_id, transaction_type, quantity, quantity_before, quantity_after,
          reference_type, reference_id, notes
        ) VALUES (?, 1, 'purchase', ?, ?, ?, 'po', ?, ?)`,
        [item.product_id, quantityReceived, stock - quantityReceived, stock, poId, `PO: ${poDetails.po_number}`]
      );

      // Check if all items are received
      const updatedItems = await select<POItem>(
        "SELECT * FROM purchase_order_items WHERE purchase_order_id = ?",
        [poId]
      );
      const allReceived = updatedItems.every((i) => i.quantity_received >= i.quantity_ordered);
      const anyReceived = updatedItems.some((i) => i.quantity_received > 0);

      const newStatus = allReceived ? "received" : anyReceived ? "partial" : "ordered";
      await execute("UPDATE purchase_orders SET status = ? WHERE purchase_order_id = ?", [newStatus, poId]);

      toast.success("Stock received successfully");
      onSuccess();
    } catch (error) {
      console.error("Receive error:", error);
      toast.error("Failed to receive stock");
    }
  };

  if (loading) {
    return <div className="flex justify-center py-8"><Loader2 className="w-6 h-6 animate-spin" /></div>;
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-4 text-sm">
        <div>
          <span className="text-muted-foreground">Supplier:</span>
          <div className="font-semibold">{poDetails.supplier_name}</div>
        </div>
        <div>
          <span className="text-muted-foreground">Order Date:</span>
          <div className="font-semibold">{format(new Date(poDetails.order_date), "MMM d, yyyy")}</div>
        </div>
      </div>

      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Product</TableHead>
            <TableHead className="text-center">Ordered</TableHead>
            <TableHead className="text-center">Received</TableHead>
            <TableHead className="text-center">Remaining</TableHead>
            <TableHead>Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {items.map((item) => {
            const remaining = item.quantity_ordered - item.quantity_received;
            return (
              <TableRow key={item.po_item_id}>
                <TableCell>
                  <div className="font-medium">{item.product_name}</div>
                  <div className="text-xs text-muted-foreground">{item.sku}</div>
                </TableCell>
                <TableCell className="text-center">{item.quantity_ordered}</TableCell>
                <TableCell className="text-center">{item.quantity_received}</TableCell>
                <TableCell className="text-center">
                  <Badge variant={remaining === 0 ? "default" : "secondary"}>{remaining}</Badge>
                </TableCell>
                <TableCell>
                  {remaining > 0 && (
                    <Button
                      size="sm"
                      onClick={() => handleReceive(item.po_item_id, remaining)}
                      className="bg-emerald-600 hover:bg-emerald-700"
                    >
                      <Check className="w-3 h-3 mr-1" />
                      Receive All
                    </Button>
                  )}
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
}
