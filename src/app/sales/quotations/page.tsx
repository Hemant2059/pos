"use client";

import { useEffect, useState } from "react";
import { select, execute } from "@/lib/database";
import { toast } from "sonner";
import { 
  Loader2, 
  Search, 
  Eye, 
  FileText, 
  CheckCircle2, 
  XCircle,
  Clock,
  Printer,
  MoreVertical,
  ArrowRight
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
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { format } from "date-fns";
import { Badge } from "@/components/ui/badge";

interface Quotation {
  order_id: number;
  order_number: string;
  customer_name: string;
  customer_phone: string;
  total_amount: number;
  order_date: string;
  order_status: string;
  item_count: number;
}

export default function QuotationsPage() {
  const [loading, setLoading] = useState(true);
  const [quotations, setQuotations] = useState<Quotation[]>([]);
  const [searchQuery, setSearchQuery] = useState("");

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    setLoading(true);
    try {
      const data = await select<any>(`
        SELECT 
          o.order_id, o.order_number, o.total_amount, o.order_date, o.order_status,
          c.first_name || ' ' || c.last_name as customer_name,
          c.phone as customer_phone,
          (SELECT COUNT(*) FROM sales_order_items WHERE order_id = o.order_id) as item_count
        FROM sales_orders o
        JOIN customers c ON o.customer_id = c.customer_id
        WHERE o.order_status = 'quotation'
        ORDER BY o.order_date DESC
      `);
      setQuotations(data);
    } catch (error) {
      console.error("Failed to fetch quotations:", error);
      toast.error("Failed to load quotations");
    } finally {
      setLoading(false);
    }
  };

  const handleConvert = async (id: number) => {
    try {
      await execute("UPDATE sales_orders SET order_status = 'confirmed' WHERE order_id = ?", [id]);
      toast.success("Quotation converted to order!");
      fetchData();
    } catch (error) {
       toast.error("Conversion failed");
    }
  };

  const handleCancel = async (id: number) => {
    if (!confirm("Cancel this quotation?")) return;
    try {
      await execute("UPDATE sales_orders SET order_status = 'cancelled' WHERE order_id = ?", [id]);
      toast.success("Quotation cancelled");
      fetchData();
    } catch (error) {
      toast.error("Action failed");
    }
  };

  const filteredQuotations = quotations.filter(q => 
    q.order_number.toLowerCase().includes(searchQuery.toLowerCase()) ||
    q.customer_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    q.customer_phone?.includes(searchQuery)
  );

  return (
    <div className="p-8 space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Quotations</h1>
          <p className="text-muted-foreground">Manage price estimates and sales leads.</p>
        </div>
        <div className="flex items-center gap-3">
           <Button variant="outline" onClick={fetchData}>Refresh</Button>
           <Button className="bg-emerald-600 hover:bg-emerald-700" onClick={() => window.location.href='/pos'}>
             New Quotation (POS)
           </Button>
        </div>
      </div>

      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <CardTitle className="text-lg font-medium">Pending Quotations</CardTitle>
            <div className="relative">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                type="search"
                placeholder="Search quotations..."
                className="pl-8 w-[300px] h-9"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="rounded-md border">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/50">
                  <TableHead>Quotation #</TableHead>
                  <TableHead>Customer</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead className="text-center">Items</TableHead>
                  <TableHead className="text-right">Total Amount</TableHead>
                  <TableHead className="w-[100px]">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  <TableRow>
                    <TableCell colSpan={6} className="h-24 text-center">
                      <div className="flex items-center justify-center">
                        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                      </div>
                    </TableCell>
                  </TableRow>
                ) : filteredQuotations.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className="h-24 text-center text-muted-foreground">
                      No pending quotations found.
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredQuotations.map((q) => (
                    <TableRow key={q.order_id} className="group hover:bg-muted/30">
                      <TableCell className="font-medium">{q.order_number}</TableCell>
                      <TableCell>
                        <div className="flex flex-col">
                          <span>{q.customer_name}</span>
                          <span className="text-xs text-muted-foreground">{q.customer_phone}</span>
                        </div>
                      </TableCell>
                      <TableCell className="text-sm">
                        {format(new Date(q.order_date), "MMM d, yyyy HH:mm")}
                      </TableCell>
                      <TableCell className="text-center">{q.item_count}</TableCell>
                      <TableCell className="text-right font-bold text-emerald-600">
                        ${q.total_amount.toFixed(2)}
                      </TableCell>
                      <TableCell>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon" className="h-8 w-8">
                              <MoreVertical className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" className="w-[180px]">
                            <DropdownMenuItem onClick={() => handleConvert(q.order_id)}>
                              <CheckCircle2 className="mr-2 h-4 w-4 text-emerald-600" />
                              Convert to Order
                            </DropdownMenuItem>
                            <DropdownMenuItem>
                              <Printer className="mr-2 h-4 w-4" />
                              Print Estimate
                            </DropdownMenuItem>
                            <DropdownMenuItem className="text-red-600" onClick={() => handleCancel(q.order_id)}>
                              <XCircle className="mr-2 h-4 w-4" />
                              Cancel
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

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
         <Card className="bg-emerald-500/5 border-emerald-500/10">
           <CardHeader className="pb-2">
             <CardTitle className="text-sm font-medium text-emerald-600">Sales Value in Pipeline</CardTitle>
           </CardHeader>
           <CardContent>
             <div className="text-3xl font-bold">
               ${quotations.reduce((sum, q) => sum + q.total_amount, 0).toFixed(2)}
             </div>
             <p className="text-xs text-muted-foreground mt-1">From {quotations.length} active quotations</p>
           </CardContent>
         </Card>
         <Card className="bg-blue-500/5 border-blue-500/10">
           <CardHeader className="pb-2">
             <CardTitle className="text-sm font-medium text-blue-600">Avg. Quotation Value</CardTitle>
           </CardHeader>
           <CardContent>
             <div className="text-3xl font-bold">
               ${quotations.length > 0 ? (quotations.reduce((sum, q) => sum + q.total_amount, 0) / quotations.length).toFixed(2) : "0.00"}
             </div>
             <p className="text-xs text-muted-foreground mt-1">Based on current pipeline</p>
           </CardContent>
         </Card>
      </div>
    </div>
  );
}
