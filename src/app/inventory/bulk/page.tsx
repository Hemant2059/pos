"use client";

import { useState } from "react";
import { Upload, Download, FileSpreadsheet, Loader2, CheckCircle2, AlertCircle, Users, ShoppingCart, Tag, Package, Building2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { select, execute } from "@/lib/database";
import { toast } from "sonner";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export default function BulkOperationsPage() {
  const [importData, setImportData] = useState("");
  const [importing, setImporting] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [importResults, setImportResults] = useState<{ success: number; failed: number; errors: string[] } | null>(null);
  const [activeTab, setActiveTab] = useState("products");
  const [othersType, setOthersType] = useState("categories");

  const handleExport = async (type: string) => {
    setExporting(true);
    try {
      let data: any[] = [];
      let headers: string[] = [];
      let filename = "";

      if (type === 'products') {
        data = await select<any>(`
          SELECT 
            p.sku, p.product_name, p.description, c.name as category, b.name as brand,
            p.retail_price, p.cost_price, p.reorder_level, p.reorder_quantity,
            COALESCE(i.quantity_on_hand, 0) as stock, p.status
          FROM products p
          LEFT JOIN categories c ON p.category_id = c.category_id
          LEFT JOIN brands b ON p.brand_id = b.brand_id
          LEFT JOIN inventory i ON p.product_id = i.product_id
          WHERE p.status = 'active'
        `);
        headers = ["SKU", "Product Name", "Description", "Category", "Brand", "Retail Price", "Cost Price", "Reorder Level", "Reorder Qty", "Stock", "Status"];
        filename = "products";
      } else if (type === 'customers') {
        data = await select<any>("SELECT * FROM customers");
        headers = ["Customer Code", "First Name", "Last Name", "Email", "Phone", "Type", "Status"];
        data = data.map(c => ({
            ...c,
            "Customer Code": c.customer_code,
            "First Name": c.first_name,
            "Last Name": c.last_name,
            "Email": c.email,
            "Phone": c.phone,
            "Type": c.customer_type,
            "Status": c.status
        }));
        filename = "customers";
      } else if (type === 'sales') {
        data = await select<any>(`
          SELECT 
            so.order_number, so.order_date, c.first_name || ' ' || c.last_name as customer,
            so.order_status, so.payment_status, so.total_amount, so.payment_method
          FROM sales_orders so
          LEFT JOIN customers c ON so.customer_id = c.customer_id
          ORDER BY so.order_date DESC
        `);
        headers = ["Order #", "Date", "Customer", "Status", "Payment", "Total", "Method"];
        filename = "sales";
      } else if (type === 'others') {
          if (othersType === 'categories') {
              data = await select<any>("SELECT category_code, name, description FROM categories");
              headers = ["Code", "Name", "Description"];
              filename = "categories";
          } else if (othersType === 'suppliers') {
               data = await select<any>("SELECT supplier_code, name, contact_person, email, phone FROM suppliers");
               headers = ["Code", "Name", "Contact", "Email", "Phone"];
               filename = "suppliers";
          }
      }

      const csvContent = [
          headers.join(","),
          ...data.map(row => headers.map(h => {
              // Map header to object key if needed, mostly doing direct mapping or array index for simple cases
               // For products we did explicit mapping in the query or subsequent map.
               // Let's rely on the order of keys if they match or just value arrays.
               // Simpler approach:
               if(type === 'products') return [
                   row.sku, row.product_name, row.description || "", row.category || "", row.brand || "",
                   row.retail_price, row.cost_price, row.reorder_level, row.reorder_quantity, row.stock, row.status
               ][headers.indexOf(h)];
               
               if(type === 'customers') return row[h]; // Mapped above
               
               if(type === 'sales') return [
                   row.order_number, row.order_date, row.customer, row.order_status, row.payment_status, row.total_amount, row.payment_method
               ][headers.indexOf(h)];

               if(type === 'others') {
                   if(othersType === 'categories') return [row.category_code, row.name, row.description][headers.indexOf(h)];
                   if(othersType === 'suppliers') return [row.supplier_code, row.name, row.contact_person, row.email, row.phone][headers.indexOf(h)];
               }
               return "";
          }).map(v => `"${String(v ?? "").replace(/"/g, '""')}"`).join(","))
      ].join("\n");

      const blob = new Blob([csvContent], { type: "text/csv" });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${filename}-export-${new Date().toISOString().split("T")[0]}.csv`;
      a.click();
      
      toast.success(`Exported ${data.length} ${filename}`);
    } catch (error) {
      console.error("Export failed:", error);
      toast.error("Failed to export data");
    } finally {
      setExporting(false);
    }
  };

  const handleImport = async (type: string) => {
    if (!importData.trim()) {
      toast.error("Please paste CSV data");
      return;
    }

    setImporting(true);
    const results = { success: 0, failed: 0, errors: [] as string[] };

    try {
      const lines = importData.trim().split("\n");
      const headers = lines[0].split(",").map(h => h.trim().replace(/"/g, ""));

      for (let i = 1; i < lines.length; i++) {
        try {
          // Robust CSV parsing for quoted fields
           const rowSearch = /(".*?"|[^",]+)(?=\s*,|\s*$)/g;
           const values = (lines[i].match(rowSearch) || []).map(v => v.replace(/^"|"$/g, '').replace(/""/g, '"').trim());
           
          const row: any = {};
          headers.forEach((h, idx) => {
            row[h.toLowerCase().replace(/ /g, "_")] = values[idx];
          });

          if (type === 'products') {
               const [existing] = await select<any>("SELECT product_id FROM products WHERE sku = ?", [row.sku]);
               if (existing) {
                   await execute(
                       `UPDATE products SET product_name=?, description=?, retail_price=?, cost_price=?, 
                       reorder_level=?, reorder_quantity=?, status=? WHERE sku=?`,
                       [row.product_name, row.description, parseFloat(row.retail_price)||0, parseFloat(row.cost_price)||0, 
                       parseInt(row.reorder_level)||10, parseInt(row.reorder_qty)||20, row.status||'active', row.sku]
                   );
               } else {
                   await execute(
                       `INSERT INTO products (sku, product_name, description, retail_price, cost_price, reorder_level, reorder_quantity, status)
                       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
                       [row.sku, row.product_name, row.description, parseFloat(row.retail_price)||0, parseFloat(row.cost_price)||0,
                       parseInt(row.reorder_level)||10, parseInt(row.reorder_qty)||20, row.status||'active']
                   );
               }
          } else if (type === 'customers') {
              const [existing] = await select<any>("SELECT customer_id FROM customers WHERE customer_code = ? OR email = ?", [row.customer_code, row.email]);
              if (existing) {
                  await execute(
                      `UPDATE customers SET first_name=?, last_name=?, phone=?, customer_type=?, status=? WHERE customer_id=?`,
                      [row.first_name, row.last_name, row.phone, row.type||'retail', row.status||'active', existing.customer_id]
                  );
              } else {
                  await execute(
                      `INSERT INTO customers (customer_code, first_name, last_name, email, phone, customer_type, status)
                      VALUES (?, ?, ?, ?, ?, ?, ?)`,
                      [row.customer_code || `CUST-${Date.now()}-${i}`, row.first_name, row.last_name, row.email, row.phone, row.type||'retail', row.status||'active']
                  );
              }
          } else if (type === 'others') { // Importing Categories/Suppliers
              if (othersType === 'categories') {
                  // Logic for categories import
                  const [existing] = await select<any>("SELECT category_id FROM categories WHERE category_code = ?", [row.code]);
                  if (!existing) {
                       await execute("INSERT INTO categories (category_code, name, description) VALUES (?, ?, ?)", [row.code, row.name, row.description]);
                  }
              }
          }

          results.success++;
        } catch (error: any) {
          results.failed++;
          results.errors.push(`Line ${i + 1}: ${error.message}`);
        }
      }

      setImportResults(results);
      toast.success(`Import complete: ${results.success} succeeded, ${results.failed} failed`);
    } catch (error) {
      toast.error("Import failed: CSV parsing error");
    } finally {
      setImporting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Bulk Operations</h1>
        <p className="text-muted-foreground">Manage bulk data for your entire system</p>
      </div>

      <Tabs defaultValue="products" value={activeTab} onValueChange={setActiveTab} className="space-y-4">
        <TabsList className="grid w-full grid-cols-4 lg:w-[600px]">
          <TabsTrigger value="products" className="gap-2"><Package className="w-4 h-4"/> Products</TabsTrigger>
          <TabsTrigger value="customers" className="gap-2"><Users className="w-4 h-4"/> Customers</TabsTrigger>
          <TabsTrigger value="sales" className="gap-2"><ShoppingCart className="w-4 h-4"/> Sales</TabsTrigger>
          <TabsTrigger value="others" className="gap-2"><Tag className="w-4 h-4"/> Others</TabsTrigger>
        </TabsList>

        <div className="grid md:grid-cols-2 gap-6">
             {/* Left Column: Import/Export Actions */}
            <div className="space-y-6">
                 {activeTab === 'others' && (
                     <div className="flex items-center gap-4">
                         <Label>Select Type:</Label>
                         <Select value={othersType} onValueChange={setOthersType}>
                             <SelectTrigger className="w-[180px]">
                                 <SelectValue />
                             </SelectTrigger>
                             <SelectContent>
                                 <SelectItem value="categories">Categories</SelectItem>
                                 <SelectItem value="suppliers">Suppliers</SelectItem>
                             </SelectContent>
                         </Select>
                     </div>
                 )}

                 <Card>
                    <CardHeader>
                        <CardTitle>Export Data</CardTitle>
                        <CardDescription>Download {activeTab} data as CSV</CardDescription>
                    </CardHeader>
                    <CardContent>
                        <Button 
                            onClick={() => handleExport(activeTab)} 
                            disabled={exporting} 
                            className="w-full"
                            variant="outline"
                        >
                            {exporting ? <Loader2 className="w-4 h-4 mr-2 animate-spin"/> : <Download className="w-4 h-4 mr-2"/>}
                            Export {activeTab.charAt(0).toUpperCase() + activeTab.slice(1)} CSV
                        </Button>
                    </CardContent>
                 </Card>

                 {activeTab !== 'sales' && (
                     <Card>
                        <CardHeader>
                            <CardTitle>Import Data</CardTitle>
                            <CardDescription>Bulk create or update {activeTab}</CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-4">
                            <Textarea 
                                placeholder="Paste CSV content here..." 
                                className="font-mono text-xs min-h-[200px]"
                                value={importData}
                                onChange={(e) => setImportData(e.target.value)}
                            />
                            <Button 
                                onClick={() => handleImport(activeTab)} 
                                disabled={importing || !importData} 
                                className="w-full"
                            >
                                {importing ? <Loader2 className="w-4 h-4 mr-2 animate-spin"/> : <Upload className="w-4 h-4 mr-2"/>}
                                Import {activeTab.charAt(0).toUpperCase() + activeTab.slice(1)}
                            </Button>
                        </CardContent>
                     </Card>
                 )}
                 {activeTab === 'sales' && (
                      <Card className="bg-muted/50">
                          <CardContent className="p-6">
                              <p className="text-sm text-muted-foreground text-center">
                                  Bulk import for historical sales is currently in development. 
                                  Please stick to exporting sales data for reporting.
                              </p>
                          </CardContent>
                      </Card>
                 )}
            </div>

            {/* Right Column: Instructions/Results */}
            <div className="space-y-6">
                 <Card>
                     <CardHeader>
                         <CardTitle>Instructions</CardTitle>
                     </CardHeader>
                     <CardContent className="text-sm space-y-2 text-muted-foreground">
                         {activeTab === 'products' && (
                             <>
                                <p>• Header row is required: <code>sku, product_name, retail_price...</code></p>
                                <p>• SKU is the unique identifier for updates.</p>
                                <p>• Status defaults to 'active' if omitted.</p>
                             </>
                         )}
                         {activeTab === 'customers' && (
                             <>
                                <p>• Required: <code>first_name, email</code></p>
                                <p>• Update matches by <code>customer_code</code> or <code>email</code>.</p>
                             </>
                         )}
                         {activeTab === 'others' && (
                             <p>• Select either Categories or Suppliers to proceed.</p>
                         )}
                     </CardContent>
                 </Card>

                 {importResults && (
                    <Card className={importResults.failed > 0 ? "border-red-200 bg-red-50/50" : "border-green-200 bg-green-50/50"}>
                        <CardHeader className="pb-2">
                            <CardTitle className="text-base">Import Results</CardTitle>
                        </CardHeader>
                        <CardContent>
                            <div className="flex gap-4 mb-4">
                                <span className="flex items-center text-green-700 text-sm font-medium">
                                    <CheckCircle2 className="w-4 h-4 mr-1"/> {importResults.success} Success
                                </span>
                                <span className="flex items-center text-red-700 text-sm font-medium">
                                    <AlertCircle className="w-4 h-4 mr-1"/> {importResults.failed} Failed
                                </span>
                            </div>
                            {importResults.errors.length > 0 && (
                                <div className="max-h-[200px] overflow-y-auto text-xs font-mono bg-background p-2 rounded border">
                                    {importResults.errors.map((e, i) => (
                                        <div key={i} className="text-red-600 mb-1">{e}</div>
                                    ))}
                                </div>
                            )}
                        </CardContent>
                    </Card>
                 )}
            </div>
        </div>
      </Tabs>
    </div>
  );
}
