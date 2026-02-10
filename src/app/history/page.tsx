"use client";

import { useState, useEffect, useCallback } from "react";
import { Search, History, Eye, Calendar, DollarSign, Tag, Loader2, Download, FileSpreadsheet, FileText } from "lucide-react";
import { exportToCSV, exportToExcel, exportToPDF } from "@/lib/export";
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
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { select } from "@/lib/database";
import { toast } from "sonner";
import { format } from "date-fns";

interface SaleOrder {
  order_id: number;
  order_number: string;
  order_date: string;
  subtotal: number;
  tax_amount: number;
  total_amount: number;
  customer_name?: string;
  payment_methods?: string;
}

interface SaleItem {
  product_name: string;
  sku: string;
  quantity: number;
  unit_price: number;
  line_total: number;
}

export default function HistoryPage() {
  const [sales, setSales] = useState<SaleOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedOrder, setSelectedOrder] = useState<SaleOrder | null>(null);
  const [orderItems, setOrderItems] = useState<SaleItem[]>([]);
  const [loadingItems, setLoadingItems] = useState(false);

  const fetchSales = useCallback(async () => {
    try {
      setLoading(true);
      const data = await select<any>(`
        SELECT o.order_id, o.order_number, o.order_date, o.subtotal, o.tax_amount, o.total_amount,
               (c.first_name || ' ' || c.last_name) as customer_name,
               (SELECT group_concat(payment_method) FROM payments WHERE order_id = o.order_id) as payment_methods
        FROM sales_orders o
        LEFT JOIN customers c ON o.customer_id = c.customer_id
        ORDER BY o.order_date DESC
      `);
      setSales(data);
    } catch (error) {
      console.error("Failed to fetch sales:", error);
      toast.error("Failed to load sales history");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchSales();
  }, [fetchSales]);

  const viewOrderDetails = async (order: SaleOrder) => {
    setSelectedOrder(order);
    try {
      setLoadingItems(true);
      const items = await select<SaleItem>(`
        SELECT p.product_name, p.sku, soi.quantity, soi.unit_price, soi.line_total
        FROM sales_order_items soi
        JOIN products p ON soi.product_id = p.product_id
        WHERE soi.order_id = ?
      `, [order.order_id]);
      setOrderItems(items);
    } catch (error) {
      toast.error("Failed to load order items");
    } finally {
      setLoadingItems(false);
    }
  };

  const filteredSales = sales.filter((s) =>
    s.order_number.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handleExport = (type: 'csv' | 'excel' | 'pdf') => {
    const headers = ["Order #", "Date", "Customer", "Payment", "Subtotal", "Tax", "Total"];
    const data = filteredSales.map(s => [
      s.order_number,
      new Date(s.order_date).toLocaleDateString(),
      s.customer_name || "Guest",
      s.payment_methods?.replace(',', ', ') || "N/A",
      s.subtotal.toFixed(2),
      s.tax_amount.toFixed(2),
      s.total_amount.toFixed(2)
    ]);

    const config = {
      filename: `sales_history_${new Date().toISOString().split('T')[0]}`,
      title: "Sales History Report",
      headers,
      data
    };

    if (type === 'csv') exportToCSV(config);
    else if (type === 'excel') exportToExcel(config);
    else exportToPDF(config);
    
    toast.success(`${type.toUpperCase()} exported successfully`);
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Sales History</h1>
          <p className="text-muted-foreground">Monitor and review all store transactions.</p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => handleExport('csv')} className="h-9 px-3">
            <Download className="w-4 h-4 mr-2 text-emerald-500" />
            CSV
          </Button>
          <Button variant="outline" size="sm" onClick={() => handleExport('excel')} className="h-9 px-3">
            <FileSpreadsheet className="w-4 h-4 mr-2 text-emerald-500" />
            Excel
          </Button>
          <Button variant="outline" size="sm" onClick={() => handleExport('pdf')} className="h-9 px-3">
            <FileText className="w-4 h-4 mr-2 text-emerald-500" />
            PDF
          </Button>
          <div className="border-l border-border/40 pl-2">
            <Button variant="outline" onClick={fetchSales} disabled={loading}>
              <History className={`w-4 h-4 mr-2 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </Button>
          </div>
        </div>
      </div>

      <div className="flex items-center space-x-2">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            placeholder="Search order number..."
            className="pl-9 bg-muted/50"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
      </div>

      <div className="border border-border/40 rounded-lg overflow-hidden bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Order #</TableHead>
              <TableHead>Date</TableHead>
              <TableHead>Customer</TableHead>
              <TableHead>Payment</TableHead>
              <TableHead>Total</TableHead>
              <TableHead className="text-right">Action</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              <TableRow>
                <TableCell colSpan={6} className="h-24 text-center">
                  <div className="flex items-center justify-center">
                    <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
                    <span className="ml-2">Loading sales...</span>
                  </div>
                </TableCell>
              </TableRow>
            ) : filteredSales.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="h-24 text-center text-muted-foreground">
                  No transactions found.
                </TableCell>
              </TableRow>
            ) : (
              filteredSales.map((sale) => (
                <TableRow key={sale.order_id} className="group hover:bg-muted/30">
                  <TableCell className="font-mono text-xs">{sale.order_number}</TableCell>
                  <TableCell className="text-muted-foreground text-xs">
                    {format(new Date(sale.order_date), "MMM d, HH:mm")}
                  </TableCell>
                  <TableCell className="font-medium text-xs">{sale.customer_name || "Guest"}</TableCell>
                  <TableCell>
                    <Badge variant="outline" className="text-[10px] capitalize">
                      {sale.payment_methods?.replace(',', ', ') || "N/A"}
                    </Badge>
                  </TableCell>
                  <TableCell className="font-bold text-emerald-500">
                    ${sale.total_amount.toFixed(2)}
                  </TableCell>
                  <TableCell className="text-right">
                    <Dialog>
                      <DialogTrigger asChild>
                        <Button 
                          variant="ghost" 
                          size="sm"
                          onClick={() => viewOrderDetails(sale)}
                        >
                          <Eye className="w-4 h-4 mr-2" />
                          View
                        </Button>
                      </DialogTrigger>
                      <DialogContent className="sm:max-w-[600px]">
                        <DialogHeader>
                          <DialogTitle className="flex justify-between items-center pr-6">
                            <span>Order Details</span>
                            <span className="font-mono text-sm text-muted-foreground">{selectedOrder?.order_number}</span>
                          </DialogTitle>
                        </DialogHeader>
                        
                        <div className="grid grid-cols-3 gap-4 my-4">
                          <div className="bg-muted/50 p-3 rounded-lg">
                            <div className="text-xs text-muted-foreground flex items-center mb-1">
                              <Calendar className="w-3 h-3 mr-1" /> DATE
                            </div>
                            <div className="text-sm font-medium">
                              {selectedOrder && format(new Date(selectedOrder.order_date), "MMM d, yyyy")}
                            </div>
                          </div>
                          <div className="bg-muted/50 p-3 rounded-lg">
                            <div className="text-xs text-muted-foreground flex items-center mb-1">
                              <Tag className="w-3 h-3 mr-1" /> ITEMS
                            </div>
                            <div className="text-sm font-medium">{orderItems.length}</div>
                          </div>
                          <div className="bg-muted/50 p-3 rounded-lg border border-emerald-500/20">
                            <div className="text-xs text-emerald-500/70 flex items-center mb-1">
                              <DollarSign className="w-3 h-3 mr-1" /> TOTAL
                            </div>
                            <div className="text-sm font-bold text-emerald-500">
                              ${selectedOrder?.total_amount.toFixed(2)}
                            </div>
                          </div>
                        </div>

                        <ScrollArea className="max-h-[300px] border rounded-md">
                          <Table>
                            <TableHeader className="bg-muted/30">
                              <TableRow>
                                <TableHead>Product</TableHead>
                                <TableHead className="text-center">Qty</TableHead>
                                <TableHead className="text-right">Unit</TableHead>
                                <TableHead className="text-right">Total</TableHead>
                              </TableRow>
                            </TableHeader>
                            <TableBody>
                              {loadingItems ? (
                                <TableRow>
                                  <TableCell colSpan={4} className="h-20 text-center">
                                    <Loader2 className="w-4 h-4 animate-spin inline mr-2" />
                                    Loading items...
                                  </TableCell>
                                </TableRow>
                              ) : (
                                orderItems.map((item, idx) => (
                                  <TableRow key={idx}>
                                    <TableCell>
                                      <div className="font-medium text-xs">{item.product_name}</div>
                                      <div className="text-[10px] text-muted-foreground">{item.sku}</div>
                                    </TableCell>
                                    <TableCell className="text-center text-xs">{item.quantity}</TableCell>
                                    <TableCell className="text-right text-xs">${item.unit_price.toFixed(2)}</TableCell>
                                    <TableCell className="text-right text-xs font-medium">${item.line_total.toFixed(2)}</TableCell>
                                  </TableRow>
                                ))
                              )}
                            </TableBody>
                          </Table>
                        </ScrollArea>
                        
                        <div className="flex justify-end space-x-4 pt-4 text-sm">
                          <div className="text-muted-foreground text-right space-y-1">
                            <p>Subtotal:</p>
                            <p>Tax:</p>
                            <p className="text-foreground font-bold">Total:</p>
                          </div>
                          <div className="text-right space-y-1 font-medium">
                            <p>${selectedOrder?.subtotal.toFixed(2)}</p>
                            <p>${selectedOrder?.tax_amount.toFixed(2)}</p>
                            <p className="text-emerald-500 font-bold">${selectedOrder?.total_amount.toFixed(2)}</p>
                          </div>
                        </div>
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
