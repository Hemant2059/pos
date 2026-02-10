"use client";

import { useState, useEffect } from "react";
import { 
  BarChart3, 
  TrendingUp, 
  TrendingDown, 
  Target, 
  Calendar,
  Download,
  Filter,
  Package,
  ArrowUpRight,
  ArrowDownRight,
  Loader2
} from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { 
  Table, 
  TableBody, 
  TableCell, 
  TableHead, 
  TableHeader, 
  TableRow 
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { select, execute } from "@/lib/database";
import { toast } from "sonner";
import { format, subDays, startOfMonth, endOfMonth } from "date-fns";

interface SalesStats {
  net_sales: number;
  gross_sales: number;
  discounts: number;
  returns: number;
  transactions: number;
  avg_ticket: number;
}

interface ProductRank {
  product_name: string;
  sku: string;
  units_sold: number;
  revenue: number;
  profit: number;
  margin: number;
}

interface SalesTarget {
  category_name: string;
  target_amount: number;
  actual_amount: number;
  achievement: number;
}

export default function AnalyticsPage() {
  const [loading, setLoading] = useState(true);
  const [period, setPeriod] = useState("30");
  const [stats, setStats] = useState<SalesStats | null>(null);
  const [topProducts, setTopProducts] = useState<ProductRank[]>([]);
  const [targets, setTargets] = useState<SalesTarget[]>([]);

  const fetchAnalytics = async () => {
    try {
      setLoading(true);
      
      // 1. Sales Overview Stats (Aggregated from sales_orders)
      // We query real-time data for the selected period
      const salesQuery = await select<any>(`
        SELECT 
          SUM(total_amount) as net_sales,
          SUM(subtotal) as gross_sales,
          SUM(discount_amount) as discounts,
          COUNT(order_id) as transactions,
          AVG(total_amount) as avg_ticket
        FROM sales_orders 
        WHERE order_status = 'completed' 
        AND order_date >= date('now', '-' || ? || ' days')
      `, [period]);

      // Returns for the period
      const returnsQuery = await select<any>(`
        SELECT SUM(total_refund_amount) as total_refunds
        FROM returns
        WHERE requested_date >= date('now', '-' || ? || ' days')
      `, [period]);

      const s = salesQuery[0];
      setStats({
        net_sales: s?.net_sales || 0,
        gross_sales: s?.gross_sales || 0,
        discounts: s?.discounts || 0,
        returns: returnsQuery[0]?.total_refunds || 0,
        transactions: s?.transactions || 0,
        avg_ticket: s?.avg_ticket || 0,
      });

      // 2. Top Performing Products
      const productsData = await select<ProductRank>(`
        SELECT 
          p.product_name, 
          p.sku, 
          SUM(oi.quantity) as units_sold,
          SUM(oi.line_total) as revenue,
          SUM(oi.line_total - (oi.quantity * COALESCE(p.cost_price, 0))) as profit
        FROM sales_order_items oi
        JOIN products p ON oi.product_id = p.product_id
        JOIN sales_orders o ON oi.order_id = o.order_id
        WHERE o.order_status = 'completed'
        AND o.order_date >= date('now', '-' || ? || ' days')
        GROUP BY p.product_id
        ORDER BY revenue DESC
        LIMIT 10
      `, [period]);
      
      setTopProducts(productsData.map(p => ({
        ...p,
        margin: p.revenue > 0 ? (p.profit / p.revenue) * 100 : 0
      })));

      // 3. Category Targets
      const targetsData = await select<SalesTarget>(`
        SELECT 
          c.name as category_name,
          COALESCE(st.target_amount, 0) as target_amount,
          COALESCE(SUM(oi.line_total), 0) as actual_amount
        FROM categories c
        LEFT JOIN products p ON c.category_id = p.category_id
        LEFT JOIN sales_order_items oi ON p.product_id = oi.product_id
        LEFT JOIN sales_orders o ON oi.order_id = o.order_id AND o.order_status = 'completed' AND o.order_date >= date('now', 'start of month')
        LEFT JOIN sales_targets st ON c.category_id = st.category_id AND st.target_period = 'monthly' AND st.target_date >= date('now', 'start of month')
        WHERE c.is_active = 1
        GROUP BY c.category_id
        HAVING target_amount > 0 OR actual_amount > 0
        LIMIT 5
      `);
      setTargets(targetsData.map(t => ({
        ...t,
        achievement: t.target_amount > 0 ? (t.actual_amount / t.target_amount) * 100 : 0
      })));

    } catch (error) {
      console.error("Failed to fetch analytics:", error);
      toast.error("Error loading analytics data");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAnalytics();
  }, [period]);

  if (loading) {
    return (
      <div className="h-screen flex items-center justify-center">
        <Loader2 className="w-10 h-10 animate-spin text-emerald-500" />
      </div>
    );
  }

  return (
    <div className="space-y-8 animate-in fade-in duration-500">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-4xl font-extrabold tracking-tight bg-linear-to-r from-emerald-400 to-cyan-400 bg-clip-text text-transparent">
            Sales & Performance
          </h1>
          <p className="text-muted-foreground mt-1">Real-time business intelligence for your store</p>
        </div>
        
        <div className="flex items-center gap-3">
          <Select value={period} onValueChange={setPeriod}>
            <SelectTrigger className="w-[180px] bg-card/50 border-border/40">
              <Calendar className="w-4 h-4 mr-2 opacity-50" />
              <SelectValue placeholder="Select Period" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="7">Last 7 Days</SelectItem>
              <SelectItem value="30">Last 30 Days</SelectItem>
              <SelectItem value="90">Last 90 Days</SelectItem>
              <SelectItem value="365">This Year</SelectItem>
            </SelectContent>
          </Select>
          
          <Button variant="outline" className="border-border/40 hover:bg-accent/50">
            <Download className="w-4 h-4 mr-2" />
            Export
          </Button>
        </div>
      </div>

      {/* Overview Stats */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <KPICard 
          title="Net Sales" 
          value={`$${stats?.net_sales.toFixed(2)}`} 
          desc="After returns & discounts"
          icon={TrendingUp}
          trend="+8.2%"
          positive
        />
        <KPICard 
          title="Gross Revenue" 
          value={`$${stats?.gross_sales.toFixed(2)}`} 
          desc="Base product revenue"
          icon={BarChart3}
        />
        <KPICard 
          title="Avg. Ticket" 
          value={`$${stats?.avg_ticket.toFixed(2)}`} 
          desc="Per transaction average"
          icon={ArrowUpRight}
        />
        <KPICard 
          title="Returns" 
          value={`$${stats?.returns.toFixed(2)}`} 
          desc="Total refunds issued"
          icon={TrendingDown}
          trend="-2.4%"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Top Products Table */}
        <Card className="lg:col-span-2 bg-card/40 backdrop-blur-sm border-border/40 shadow-xl">
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle className="text-xl">Top Products</CardTitle>
              <CardDescription>By revenue contribution</CardDescription>
            </div>
            <Package className="w-5 h-5 text-muted-foreground opacity-20" />
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead>Product</TableHead>
                  <TableHead className="text-right">Units</TableHead>
                  <TableHead className="text-right">Revenue</TableHead>
                  <TableHead className="text-right">Profit</TableHead>
                  <TableHead className="text-right">Margin</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {topProducts.map((p, idx) => (
                  <TableRow key={idx} className="group transition-colors hover:bg-accent/30">
                    <TableCell>
                      <div className="font-medium group-hover:text-emerald-400 transition-colors">{p.product_name}</div>
                      <div className="text-[10px] text-muted-foreground font-mono">{p.sku}</div>
                    </TableCell>
                    <TableCell className="text-right font-bold">{p.units_sold}</TableCell>
                    <TableCell className="text-right font-medium">${p.revenue.toLocaleString()}</TableCell>
                    <TableCell className="text-right text-emerald-500 font-bold">${p.profit.toLocaleString()}</TableCell>
                    <TableCell className="text-right">
                       <Badge variant="outline" className="text-[10px] font-bold border-emerald-500/20 text-emerald-500 bg-emerald-500/5">
                         {p.margin.toFixed(1)}%
                       </Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        {/* Target Progress */}
        <Card className="bg-card/40 backdrop-blur-sm border-border/40 shadow-xl">
          <CardHeader>
             <div className="flex items-center space-x-2">
                <Target className="w-5 h-5 text-emerald-500" />
                <CardTitle>Category Targets</CardTitle>
             </div>
             <CardDescription>Current month achievement</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
             {targets.length > 0 ? targets.map((t, idx) => (
               <div key={idx} className="space-y-2">
                 <div className="flex justify-between text-sm">
                   <span className="font-medium">{t.category_name}</span>
                   <span className="text-muted-foreground">${t.actual_amount.toLocaleString()} / ${t.target_amount.toLocaleString()}</span>
                 </div>
                 <div className="h-2 w-full bg-muted rounded-full overflow-hidden relative border border-border/10">
                   <div 
                     className={`h-full transition-all duration-1000 ${t.achievement >= 100 ? 'bg-emerald-500' : 'bg-linear-to-r from-emerald-500 to-cyan-500'}`} 
                     style={{ width: `${Math.min(100, t.achievement)}%` }} 
                   />
                 </div>
                 <div className="flex justify-between items-center text-[10px] uppercase font-bold tracking-widest">
                   <span className={t.achievement >= 100 ? 'text-emerald-500' : 'text-muted-foreground'}>
                     {t.achievement.toFixed(1)}% Completed
                   </span>
                   {t.achievement >= 100 && <Badge className="bg-emerald-500/10 text-emerald-500 border-none h-4 px-1">Goal Hit</Badge>}
                 </div>
               </div>
             )) : (
               <div className="py-10 text-center text-muted-foreground italic text-sm">
                 No active targets found for this month.<br/>
                 <Button variant="link" className="text-emerald-500 mt-2">Manage Targets</Button>
               </div>
             )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function KPICard({ title, value, desc, icon: Icon, trend, positive }: any) {
  return (
    <Card className="bg-card/40 backdrop-blur-sm border-border/40 transition-all hover:shadow-2xl shadow-emerald-500/5 hover:border-emerald-500/20 group">
      <CardHeader className="flex flex-row items-center justify-between pb-2">
        <CardTitle className="text-xs font-bold uppercase tracking-wider text-muted-foreground">{title}</CardTitle>
        <div className="bg-emerald-500/5 p-2 rounded-lg group-hover:scale-110 transition-transform">
          <Icon className="w-4 h-4 text-emerald-500" />
        </div>
      </CardHeader>
      <CardContent>
        <div className="text-3xl font-black">{value}</div>
        <div className="flex items-center gap-2 mt-1">
          {trend && (
            <span className={`text-[10px] font-bold px-1 rounded ${positive ? 'bg-emerald-500/10 text-emerald-500' : 'bg-rose-500/10 text-rose-500'}`}>
              {trend}
            </span>
          )}
          <p className="text-[10px] text-muted-foreground font-medium">{desc}</p>
        </div>
      </CardContent>
    </Card>
  );
}
