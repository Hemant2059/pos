"use client";

import { useState, useEffect, useCallback } from "react";
import { Search, RotateCcw, Eye, Loader2, ArrowLeft, CheckCircle2, AlertCircle, FileText, Printer } from "lucide-react";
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
import { select, execute } from "@/lib/database";
import { toast } from "sonner";
import { format } from "date-fns";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Textarea } from "@/components/ui/textarea";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

interface Return {
  return_id: number;
  return_number: string;
  order_number: string;
  customer_name: string;
  refund_amount: number;
  status: string;
  return_date: string;
  refund_method: string;
}

interface CreditNote {
  credit_note_id: number;
  credit_note_number: string;
  credit_date: string;
  customer_name: string;
  total_amount: number;
  status: string;
  return_number?: string;
}

interface OrderItem {
  order_item_id: number;
  product_id: number;
  product_name: string;
  sku: string;
  quantity: number;
  unit_price: number;
  line_total: number;
  quantity_returned_already: number;
}

export default function ReturnsPage() {
  const [activeTab, setActiveTab] = useState("returns");
  const [returns, setReturns] = useState<Return[]>([]);
  const [creditNotes, setCreditNotes] = useState<CreditNote[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  
  // New Return Process State
  const [isProcessingNew, setIsProcessingNew] = useState(false);
  const [orderSearch, setOrderSearch] = useState("");
  const [searchingOrder, setSearchingOrder] = useState(false);
  const [foundOrder, setFoundOrder] = useState<any>(null);
  const [orderItems, setOrderItems] = useState<OrderItem[]>([]);
  const [selectedItems, setSelectedItems] = useState<Record<number, number>>({});
  const [returnReason, setReturnReason] = useState("");
  const [refundMethod, setRefundMethod] = useState("cash"); // cash, card, store_credit
  const [isCreating, setIsCreating] = useState(false);

  const fetchData = useCallback(async () => {
    try {
      setLoading(true);
      // Fetch Returns
      const returnsData = await select<Return>(`
        SELECT r.return_id, r.return_number, o.order_number, 
               (c.first_name || ' ' || c.last_name) as customer_name,
               r.refund_amount, r.status, r.return_date, r.refund_method
        FROM sales_returns r
        JOIN sales_orders o ON r.order_id = o.order_id
        LEFT JOIN customers c ON r.customer_id = c.customer_id
        ORDER BY r.return_date DESC
      `);
      setReturns(returnsData);

      // Fetch Credit Notes
      const creditNotesData = await select<CreditNote>(`
        SELECT cn.credit_note_id, cn.credit_note_number, cn.credit_date,
               (c.first_name || ' ' || c.last_name) as customer_name,
               cn.total_amount, cn.status, sr.return_number
        FROM credit_notes cn
        LEFT JOIN customers c ON cn.customer_id = c.customer_id
        LEFT JOIN sales_returns sr ON cn.return_id = sr.return_id
        ORDER BY cn.credit_date DESC
      `);
      setCreditNotes(creditNotesData);

    } catch (error) {
      console.error("Failed to fetch data:", error);
      toast.error("Failed to load data");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleSearchOrder = async () => {
    if (!orderSearch) return;
    try {
      setSearchingOrder(true);
      // Check for exact match first, then partial
      const orders = await select<any>(`
        SELECT o.order_id, o.order_number, o.customer_id, o.branch_id, o.total_amount,
               (c.first_name || ' ' || c.last_name) as customer_name
        FROM sales_orders o
        LEFT JOIN customers c ON o.customer_id = c.customer_id
        WHERE o.order_number LIKE ? AND o.order_status = 'completed'
        LIMIT 1
      `, [`%${orderSearch}%`]);

      if (orders.length > 0) {
        setFoundOrder(orders[0]);
        // Fetch items for this order
        const items = await select<OrderItem>(`
           SELECT soi.order_item_id, soi.product_id, p.product_name, p.sku, 
                  soi.quantity, soi.unit_price, soi.line_total,
                  COALESCE((SELECT SUM(quantity_returned) FROM sales_return_items WHERE order_item_id = soi.order_item_id), 0) as quantity_returned_already
           FROM sales_order_items soi
           JOIN products p ON soi.product_id = p.product_id
           WHERE soi.order_id = ?
        `, [orders[0].order_id]);
        setOrderItems(items);
        setSelectedItems({});
      } else {
        toast.error("Order not found or not eligible for return");
      }
    } catch (error) {
      console.error(error);
      toast.error("Error searching order");
    } finally {
      setSearchingOrder(false);
    }
  };

  const toggleItem = (itemId: number, maxQty: number) => {
    setSelectedItems(prev => {
      if (prev[itemId]) {
        const { [itemId]: _, ...rest } = prev;
        return rest;
      }
      return { ...prev, [itemId]: 1 };
    });
  };

  const updateItemQty = (itemId: number, qty: number, maxQty: number) => {
    if (qty < 1 || qty > maxQty) return;
    setSelectedItems(prev => ({ ...prev, [itemId]: qty }));
  };

  const handleProcessReturn = async () => {
    if (Object.keys(selectedItems).length === 0) {
      toast.error("Select at least one item to return");
      return;
    }

    try {
      setIsCreating(true);
      const returnNumber = `RET-${Date.now()}`;
      
      // Calculate total refund
      let totalRefund = 0;
      let taxRefund = 0; // Simplified tax calculation for now

      for (const itemId in selectedItems) {
        const item = orderItems.find(i => i.order_item_id === parseInt(itemId));
        if (item) {
          totalRefund += item.unit_price * selectedItems[parseInt(itemId)];
        }
      }

      // 1. Create Return record in sales_returns
      await execute(`
        INSERT INTO sales_returns (return_number, order_id, customer_id, branch_id, refund_amount, return_reason, status, refund_method, total_amount, organization_id)
        VALUES (?, ?, ?, ?, ?, ?, 'completed', ?, ?, 1)
      `, [returnNumber, foundOrder.order_id, foundOrder.customer_id, foundOrder.branch_id, totalRefund, returnReason, refundMethod, totalRefund]);

      const [{ return_id }] = await select<{ return_id: number }>("SELECT last_insert_rowid() as return_id");

      // 2. Create Return Items and Update Inventory
      for (const itemId in selectedItems) {
        const item = orderItems.find(i => i.order_item_id === parseInt(itemId));
        if (item) {
          const qty = selectedItems[parseInt(itemId)];
          
          await execute(`
            INSERT INTO sales_return_items (return_id, order_item_id, product_id, quantity_returned, unit_price, line_total, condition)
            VALUES (?, ?, ?, ?, ?, ?, 'opened')
          `, [return_id, item.order_item_id, item.product_id, qty, item.unit_price, item.unit_price * qty]);

          // Update inventory (Restock)
          // Note: Check branch_id
          await execute(`
            UPDATE inventory 
            SET quantity_available = quantity_available + ?, 
                quantity_on_hand = quantity_on_hand + ?
            WHERE product_id = ? AND branch_id = ?
          `, [qty, qty, item.product_id, foundOrder.branch_id]);
        }
      }

      // 3. Create Credit Note if requested
      if (refundMethod === 'store_credit') {
        const cnNumber = `CN-${Date.now()}`;
        await execute(`
           INSERT INTO credit_notes (credit_note_number, organization_id, branch_id, customer_id, invoice_id, return_id, credit_date, reason, total_amount, balance, status, created_by)
           VALUES (?, 1, ?, ?, NULL, ?, CURRENT_DATE, ?, ?, ?, 'issued', 1)
        `, [cnNumber, foundOrder.branch_id, foundOrder.customer_id, return_id, "Return Refund", totalRefund, totalRefund]);
        // Note: invoice_id is NULL because it's a return, not invoice credit. Schema allows NULL.
        
        toast.success(`Return processed & Credit Note ${cnNumber} issued`);
      } else {
        toast.success("Return processed successfully");
      }

      setIsProcessingNew(false);
      resetReturnProcess();
      fetchData();
    } catch (error) {
      console.error("Failed to process return:", error);
      toast.error("Failed to process return");
    } finally {
      setIsCreating(false);
    }
  };

  const resetReturnProcess = () => {
    setFoundOrder(null);
    setOrderItems([]);
    setSelectedItems({});
    setOrderSearch("");
    setReturnReason("");
    setRefundMethod("cash");
  };

  const filteredReturns = returns.filter((r) =>
    r.return_number.toLowerCase().includes(searchQuery.toLowerCase()) ||
    r.order_number.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const filteredCreditNotes = creditNotes.filter((cn) =>
    cn.credit_note_number.toLowerCase().includes(searchQuery.toLowerCase()) ||
    (cn.customer_name && cn.customer_name.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  if (isProcessingNew) {
    return (
      <div className="space-y-6 max-w-6xl mx-auto p-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-4">
            <Button variant="ghost" onClick={() => setIsProcessingNew(false)}>
              <ArrowLeft className="w-4 h-4 mr-2" /> Back
            </Button>
            <h1 className="text-3xl font-bold tracking-tight">Process Return</h1>
          </div>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Find Order</CardTitle>
            <CardDescription>Scan receipt barcode or enter order number</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex space-x-2">
              <Input
                placeholder="Enter Order Number (e.g., ORD-...)"
                value={orderSearch}
                onChange={(e) => setOrderSearch(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleSearchOrder()}
                autoFocus
              />
              <Button onClick={handleSearchOrder} disabled={searchingOrder}>
                {searchingOrder ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <Search className="w-4 h-4 mr-2" />}
                Search
              </Button>
            </div>
          </CardContent>
        </Card>

        {foundOrder && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
            <div className="lg:col-span-2 space-y-6">
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg flex justify-between items-center">
                    <span>Select Items to Return</span>
                    <Badge variant="outline">{foundOrder.order_number}</Badge>
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="w-[50px]">Select</TableHead>
                        <TableHead>Product</TableHead>
                        <TableHead className="text-center">Order Qty</TableHead>
                        <TableHead className="text-center">Return Qty</TableHead>
                        <TableHead className="text-right">Price</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {orderItems.map((item) => {
                        const maxReturnable = item.quantity - item.quantity_returned_already;
                        const isSelected = !!selectedItems[item.order_item_id];
                        
                        return (
                          <TableRow key={item.order_item_id} className={maxReturnable === 0 ? "opacity-50" : ""}>
                            <TableCell>
                              <Input
                                type="checkbox"
                                className="w-4 h-4"
                                checked={isSelected}
                                disabled={maxReturnable <= 0}
                                onChange={() => toggleItem(item.order_item_id, maxReturnable)}
                              />
                            </TableCell>
                            <TableCell>
                              <div className="font-medium">{item.product_name}</div>
                              <div className="text-xs text-muted-foreground">{item.sku}</div>
                              {item.quantity_returned_already > 0 && (
                                <div className="text-[10px] text-emerald-600 font-bold mt-1">
                                  {item.quantity_returned_already} ALREADY RETURNED
                                </div>
                              )}
                            </TableCell>
                            <TableCell className="text-center">{item.quantity}</TableCell>
                            <TableCell className="text-center">
                              {isSelected ? (
                                <div className="flex items-center justify-center space-x-2">
                                  <Button 
                                    variant="outline" 
                                    size="icon" 
                                    className="h-6 w-6"
                                    onClick={() => updateItemQty(item.order_item_id, selectedItems[item.order_item_id] - 1, maxReturnable)}
                                  >-</Button>
                                  <span className="w-6 text-sm font-bold">{selectedItems[item.order_item_id]}</span>
                                  <Button 
                                    variant="outline" 
                                    size="icon" 
                                    className="h-6 w-6"
                                    onClick={() => updateItemQty(item.order_item_id, selectedItems[item.order_item_id] + 1, maxReturnable)}
                                  >+</Button>
                                </div>
                              ) : "-"}
                            </TableCell>
                            <TableCell className="text-right">${item.unit_price.toFixed(2)}</TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">Return Details</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-2">
                    <Label>Reason for Return</Label>
                    <Textarea
                      placeholder="Why is the customer returning these items?"
                      value={returnReason}
                      onChange={(e) => setReturnReason(e.target.value)}
                    />
                  </div>
                  <div className="space-y-2">
                     <Label>Refund Method</Label>
                     <RadioGroup value={refundMethod} onValueChange={setRefundMethod} className="flex space-x-4">
                        <div className="flex items-center space-x-2">
                          <RadioGroupItem value="cash" id="r1" />
                          <Label htmlFor="r1">Cash Refund</Label>
                        </div>
                        <div className="flex items-center space-x-2">
                          <RadioGroupItem value="card" id="r2" />
                          <Label htmlFor="r2">Card Refund</Label>
                        </div>
                        <div className="flex items-center space-x-2">
                          <RadioGroupItem value="store_credit" id="r3" />
                          <Label htmlFor="r3">Store Credit / Credit Note</Label>
                        </div>
                     </RadioGroup>
                  </div>
                </CardContent>
              </Card>
            </div>

            <div className="space-y-6">
              <Card className="sticky top-6 border-emerald-500/20 shadow-lg">
                <CardHeader className="bg-emerald-500/5">
                  <CardTitle className="text-lg text-emerald-700">Return Summary</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4 pt-6">
                  <div className="flex justify-between items-center text-sm">
                    <span className="text-muted-foreground">Customer</span>
                    <span className="font-medium">{foundOrder.customer_name || 'Guest'}</span>
                  </div>
                  <div className="flex justify-between items-center text-sm">
                    <span className="text-muted-foreground">Original Order Total</span>
                    <span className="font-medium">${foundOrder.total_amount?.toFixed(2)}</span>
                  </div>
                  <div className="border-t border-dashed border-border my-2" />
                  
                  <div className="flex justify-between items-center text-sm">
                    <span className="text-muted-foreground">Items to Return</span>
                    <span className="font-medium">{Object.values(selectedItems).reduce((a, b) => a + b, 0)}</span>
                  </div>
                   <div className="flex justify-between items-center text-sm font-bold">
                    <span className="">Refund Amount</span>
                    <span className="text-lg text-emerald-600">
                      ${Object.keys(selectedItems).reduce((sum, itemId) => {
                        const item = orderItems.find(i => i.order_item_id === parseInt(itemId));
                        return sum + (item ? item.unit_price * selectedItems[parseInt(itemId)] : 0);
                      }, 0).toFixed(2)}
                    </span>
                  </div>

                  <Button 
                    className="w-full h-12 text-lg font-bold bg-emerald-600 hover:bg-emerald-700 mt-4 shadow-emerald-500/20 shadow-lg" 
                    disabled={isCreating || Object.keys(selectedItems).length === 0}
                    onClick={handleProcessReturn}
                  >
                    {isCreating ? <Loader2 className="w-5 h-5 animate-spin mr-2" /> : <RotateCcw className="w-5 h-5 mr-2" />}
                    Confirm Return
                  </Button>
                </CardContent>
              </Card>
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6 p-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Returns & Credit Notes</h1>
          <p className="text-muted-foreground">Manage customer returns, refunds, and credit notes.</p>
        </div>
        <Button className="bg-emerald-600 hover:bg-emerald-700 shadow-lg shadow-emerald-500/20" onClick={() => setIsProcessingNew(true)}>
          <RotateCcw className="w-4 h-4 mr-2" />
          Process New Return
        </Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card className="bg-card shadow-sm">
          <CardHeader className="py-4">
            <CardTitle className="text-sm font-medium text-muted-foreground">Total Returns</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{returns.length}</div>
          </CardContent>
        </Card>
        <Card className="bg-card shadow-sm">
          <CardHeader className="py-4">
            <CardTitle className="text-sm font-medium text-muted-foreground">Total Refunded</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-destructive">
               ${returns.reduce((sum, r) => sum + r.refund_amount, 0).toFixed(2)}
            </div>
          </CardContent>
        </Card>
         <Card className="bg-card shadow-sm">
          <CardHeader className="py-4">
            <CardTitle className="text-sm font-medium text-muted-foreground">Active Credit Notes</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-emerald-600">
               {creditNotes.filter(cn => cn.status !== 'refunded').length}
            </div>
          </CardContent>
        </Card>
        <Card className="bg-card shadow-sm">
          <CardHeader className="py-4">
            <CardTitle className="text-sm font-medium text-muted-foreground">Credit Balance</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-emerald-600">
              ${creditNotes.reduce((sum, cn) => sum + cn.total_amount, 0).toFixed(2)}
            </div>
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="returns" className="w-full" onValueChange={setActiveTab}>
        <div className="flex items-center justify-between">
            <TabsList>
                <TabsTrigger value="returns">Sales Returns</TabsTrigger>
                <TabsTrigger value="credit-notes">Credit Notes</TabsTrigger>
            </TabsList>
            <div className="relative w-64">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input
                    placeholder="Search..."
                    className="pl-9 h-9"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                />
            </div>
        </div>
        
        <TabsContent value="returns" className="mt-4">
            <div className="border border-border/40 rounded-lg overflow-hidden bg-card shadow-sm">
                <Table>
                <TableHeader>
                    <TableRow>
                    <TableHead>Return #</TableHead>
                    <TableHead>Order #</TableHead>
                    <TableHead>Customer</TableHead>
                    <TableHead>Amount</TableHead>
                    <TableHead>Refund Method</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Date</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                </TableHeader>
                <TableBody>
                    {loading ? (
                    <TableRow>
                        <TableCell colSpan={8} className="h-24 text-center">
                        <Loader2 className="w-6 h-6 animate-spin mx-auto text-muted-foreground" />
                        </TableCell>
                    </TableRow>
                    ) : filteredReturns.length === 0 ? (
                    <TableRow>
                        <TableCell colSpan={8} className="h-24 text-center text-muted-foreground">
                        No returns found.
                        </TableCell>
                    </TableRow>
                    ) : (
                    filteredReturns.map((r) => (
                        <TableRow key={r.return_id} className="group hover:bg-muted/30">
                        <TableCell className="font-mono text-xs font-medium">{r.return_number}</TableCell>
                        <TableCell className="font-mono text-xs">{r.order_number}</TableCell>
                        <TableCell className="font-medium">{r.customer_name || 'Guest'}</TableCell>
                        <TableCell className="font-bold text-destructive">
                            -${r.refund_amount.toFixed(2)}
                        </TableCell>
                         <TableCell className="capitalize">{r.refund_method.replace('_', ' ')}</TableCell>
                        <TableCell>
                            <Badge variant="outline" className="capitalize bg-emerald-500/10 text-emerald-500 border-emerald-500/20">
                            {r.status}
                            </Badge>
                        </TableCell>
                        <TableCell className="text-muted-foreground text-xs">
                            {format(new Date(r.return_date), "MMM d, yyyy")}
                        </TableCell>
                         <TableCell className="text-right">
                            <Button variant="ghost" size="icon" title="View Details">
                                <Eye className="w-4 h-4" />
                            </Button>
                         </TableCell>
                        </TableRow>
                    ))
                    )}
                </TableBody>
                </Table>
            </div>
        </TabsContent>
        
        <TabsContent value="credit-notes" className="mt-4">
             <div className="border border-border/40 rounded-lg overflow-hidden bg-card shadow-sm">
                <Table>
                <TableHeader>
                    <TableRow>
                    <TableHead>Credit Note #</TableHead>
                    <TableHead>Date</TableHead>
                    <TableHead>Customer</TableHead>
                    <TableHead>Ref Return #</TableHead>
                    <TableHead>Total Amount</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                </TableHeader>
                <TableBody>
                    {loading ? (
                    <TableRow>
                        <TableCell colSpan={7} className="h-24 text-center">
                        <Loader2 className="w-6 h-6 animate-spin mx-auto text-muted-foreground" />
                        </TableCell>
                    </TableRow>
                    ) : filteredCreditNotes.length === 0 ? (
                    <TableRow>
                        <TableCell colSpan={7} className="h-24 text-center text-muted-foreground">
                        No credit notes found.
                        </TableCell>
                    </TableRow>
                    ) : (
                    filteredCreditNotes.map((cn) => (
                        <TableRow key={cn.credit_note_id} className="group hover:bg-muted/30">
                        <TableCell className="font-mono text-xs font-medium">{cn.credit_note_number}</TableCell>
                        <TableCell className="text-muted-foreground text-xs">
                            {format(new Date(cn.credit_date), "MMM d, yyyy")}
                        </TableCell>
                        <TableCell className="font-medium">{cn.customer_name || 'Guest'}</TableCell>
                        <TableCell className="font-mono text-xs text-muted-foreground">{cn.return_number || '-'}</TableCell>
                        <TableCell className="font-bold text-emerald-600">
                            ${cn.total_amount.toFixed(2)}
                        </TableCell>
                        <TableCell>
                            <Badge variant="outline" className="capitalize border-border">
                            {cn.status}
                            </Badge>
                        </TableCell>
                         <TableCell className="text-right">
                             <div className="flex justify-end space-x-1">
                                <Button variant="ghost" size="icon" title="View">
                                    <Eye className="w-4 h-4" />
                                </Button>
                                <Button variant="ghost" size="icon" title="Print">
                                    <Printer className="w-4 h-4" />
                                </Button>
                             </div>
                         </TableCell>
                        </TableRow>
                    ))
                    )}
                </TableBody>
                </Table>
            </div>
        </TabsContent>
        </Tabs>
    </div>
  );
}
