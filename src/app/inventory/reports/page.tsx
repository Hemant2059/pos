"use client";

import { useState, useEffect } from "react";
import { DollarSign, Package, TrendingDown, AlertTriangle, BarChart3, Download, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { select } from "@/lib/database";
import { toast } from "sonner";

interface StockValuation {
  total_products: number;
  total_stock: number;
  total_value: number;
}

interface LowStockProduct {
  product_id: number;
  sku: string;
  product_name: string;
  quantity_on_hand: number;
  reorder_level: number;
  category_name: string;
}

interface StockMovement {
  product_name: string;
  sku: string;
  transaction_type: string;
  quantity: number;
  transaction_date: string;
}

interface CategoryAnalysis {
  category_name: string;
  product_count: number;
  total_stock: number;
  total_value: number;
}

export default function InventoryReportsPage() {
  const [loading, setLoading] = useState(true);
  const [valuation, setValuation] = useState<StockValuation | null>(null);
  const [lowStock, setLowStock] = useState<LowStockProduct[]>([]);
  const [movements, setMovements] = useState<StockMovement[]>([]);
  const [categoryAnalysis, setCategoryAnalysis] = useState<CategoryAnalysis[]>([]);

  const fetchData = async () => {
    try {
      setLoading(true);

      // Stock Valuation
      const [valuationData] = await select<StockValuation>(`
        SELECT 
          COUNT(DISTINCT p.product_id) as total_products,
          SUM(COALESCE(i.quantity_on_hand, 0)) as total_stock,
          SUM(COALESCE(i.quantity_on_hand, 0) * COALESCE(p.cost_price, 0)) as total_value
        FROM products p
        LEFT JOIN inventory i ON p.product_id = i.product_id
        WHERE p.status = 'active'
      `);
      setValuation(valuationData);

      // Low Stock Items (aggregate across inventory to avoid duplicate rows and keys)
      const lowStockData = await select<LowStockProduct>(`
        SELECT 
          p.product_id,
          p.sku,
          p.product_name,
          COALESCE(SUM(i.quantity_on_hand), 0) as quantity_on_hand,
          p.reorder_level,
          c.name as category_name
        FROM products p
        LEFT JOIN inventory i ON p.product_id = i.product_id
        LEFT JOIN categories c ON p.category_id = c.category_id
        WHERE p.status = 'active'
        GROUP BY p.product_id
        HAVING COALESCE(SUM(i.quantity_on_hand), 0) <= p.reorder_level
        ORDER BY quantity_on_hand ASC
        LIMIT 50
      `);
      setLowStock(lowStockData);

      // Recent Stock Movements
      const movementsData = await select<StockMovement>(`
        SELECT 
          p.product_name,
          p.sku,
          it.transaction_type,
          it.quantity,
          it.transaction_date
        FROM inventory_transactions it
        JOIN products p ON it.product_id = p.product_id
        ORDER BY it.transaction_date DESC
        LIMIT 100
      `);
      setMovements(movementsData);

      // Category Analysis
      const categoryData = await select<CategoryAnalysis>(`
        SELECT 
          COALESCE(c.name, 'Uncategorized') as category_name,
          COUNT(p.product_id) as product_count,
          SUM(COALESCE(i.quantity_on_hand, 0)) as total_stock,
          SUM(COALESCE(i.quantity_on_hand, 0) * COALESCE(p.cost_price, 0)) as total_value
        FROM products p
        LEFT JOIN categories c ON p.category_id = c.category_id
        LEFT JOIN inventory i ON p.product_id = i.product_id
        WHERE p.status = 'active'
        GROUP BY c.name
        ORDER BY total_value DESC
      `);
      setCategoryAnalysis(categoryData);
    } catch (error) {
      console.error("Failed to load reports:", error);
      toast.error("Failed to load inventory reports");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const exportCSV = (data: any[], filename: string) => {
    if (data.length === 0) {
      toast.error("No data to export");
      return;
    }
    
    const headers = Object.keys(data[0]).join(",");
    const rows = data.map(row => Object.values(row).join(","));
    const csv = [headers, ...rows].join("\n");
    
    const blob = new Blob([csv], { type: "text/csv" });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${filename}-${new Date().toISOString().split("T")[0]}.csv`;
    a.click();
    toast.success("Report exported successfully");
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96">
        <Loader2 className="w-8 h-8 animate-spin text-emerald-500" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Inventory Reports & Analytics</h1>
          <p className="text-muted-foreground">Comprehensive inventory insights and analytics</p>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Stock Value</CardTitle>
            <DollarSign className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-emerald-600">
              ${(valuation?.total_value ?? 0).toFixed(2)}
            </div>
            <p className="text-xs text-muted-foreground">
              {valuation?.total_stock || 0} units across {valuation?.total_products || 0} products
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Low Stock Alerts</CardTitle>
            <AlertTriangle className="h-4 w-4 text-destructive" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-destructive">{lowStock.length}</div>
            <p className="text-xs text-muted-foreground">Products below reorder level</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Recent Movements</CardTitle>
            <TrendingDown className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{movements.length}</div>
            <p className="text-xs text-muted-foreground">Last 100 transactions</p>
          </CardContent>
        </Card>
      </div>

      {/* Detailed Reports */}
      <Tabs defaultValue="lowstock" className="space-y-4">
        <TabsList>
          <TabsTrigger value="lowstock">Low Stock</TabsTrigger>
          <TabsTrigger value="movements">Stock Movements</TabsTrigger>
          <TabsTrigger value="category">Category Analysis</TabsTrigger>
        </TabsList>

        <TabsContent value="lowstock" className="space-y-4">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle>Low Stock Products</CardTitle>
                  <CardDescription>Products at or below reorder level</CardDescription>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => exportCSV(lowStock, "low-stock-report")}
                >
                  <Download className="w-3 h-3 mr-2" />
                  Export CSV
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Product</TableHead>
                    <TableHead>Category</TableHead>
                    <TableHead className="text-center">Current Stock</TableHead>
                    <TableHead className="text-center">Reorder Level</TableHead>
                    <TableHead className="text-center">Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {lowStock.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={5} className="text-center text-muted-foreground py-8">
                        No low stock items. All products are adequately stocked! 🎉
                      </TableCell>
                    </TableRow>
                  ) : (
                    lowStock.map((item) => (
                      <TableRow key={item.product_id}>
                        <TableCell>
                          <div className="font-medium">{item.product_name}</div>
                          <div className="text-xs text-muted-foreground font-mono">{item.sku}</div>
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline">{item.category_name || "N/A"}</Badge>
                        </TableCell>
                        <TableCell className="text-center font-semibold">
                          {item.quantity_on_hand}
                        </TableCell>
                        <TableCell className="text-center text-muted-foreground">
                          {item.reorder_level}
                        </TableCell>
                        <TableCell className="text-center">
                          <Badge variant="destructive">
                            {item.quantity_on_hand === 0 ? "Out of Stock" : "Low Stock"}
                          </Badge>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="movements" className="space-y-4">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle>Stock Movement History</CardTitle>
                  <CardDescription>Recent inventory transactions</CardDescription>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => exportCSV(movements, "stock-movements-report")}
                >
                  <Download className="w-3 h-3 mr-2" />
                  Export CSV
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Product</TableHead>
                    <TableHead>Transaction Type</TableHead>
                    <TableHead className="text-center">Quantity</TableHead>
                    <TableHead>Date</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {movements.slice(0, 50).map((movement, index) => (
                    <TableRow key={index}>
                      <TableCell>
                        <div className="font-medium">{movement.product_name}</div>
                        <div className="text-xs text-muted-foreground font-mono">
                          {movement.sku}
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant={movement.quantity > 0 ? "default" : "secondary"}>
                          {movement.transaction_type}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-center">
                        <span className={movement.quantity > 0 ? "text-emerald-500" : "text-destructive"}>
                          {movement.quantity > 0 ? "+" : ""}
                          {movement.quantity}
                        </span>
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {new Date(movement.transaction_date).toLocaleString()}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="category" className="space-y-4">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle>Category-wise Analysis</CardTitle>
                  <CardDescription>Inventory distribution by category</CardDescription>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => exportCSV(categoryAnalysis, "category-analysis-report")}
                >
                  <Download className="w-3 h-3 mr-2" />
                  Export CSV
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Category</TableHead>
                    <TableHead className="text-center">Products</TableHead>
                    <TableHead className="text-center">Total Stock</TableHead>
                    <TableHead className="text-right">Total Value</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {categoryAnalysis.map((category, index) => (
                    <TableRow key={index}>
                      <TableCell className="font-medium">{category.category_name}</TableCell>
                      <TableCell className="text-center">{category.product_count}</TableCell>
                      <TableCell className="text-center">{category.total_stock}</TableCell>
                      <TableCell className="text-right font-semibold text-emerald-600">
                        ${category.total_value.toFixed(2)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
