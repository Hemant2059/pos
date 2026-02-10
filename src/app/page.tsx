"use client";

import { useState, useEffect } from "react";
import { 
  TrendingUp, 
  ShoppingBag, 
  Users, 
  AlertTriangle,
  ArrowUpRight,
  Plus
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { select } from "@/lib/database";
import Link from "next/link";

interface Stats {
  todaySales: number;
  totalOrders: number;
  lowStockItems: number;
  customerCount: number;
}

import { useAuthStore } from "@/store/auth-store";
import { useRouter } from "next/navigation";

export default function DashboardPage() {
  const { user } = useAuthStore();
  const router = useRouter();
  const [stats, setStats] = useState<Stats>({
    todaySales: 0,
    totalOrders: 0,
    lowStockItems: 0,
    customerCount: 0
  });
  const [recentSales, setRecentSales] = useState<any[]>([]);

  useEffect(() => {
    if (user && (user.role === 'cashier' || user.role === 'sale')) {
      router.push("/pos");
      return;
    }

    async function fetchStats() {
      try {
        const orders = await select<any>("SELECT SUM(total_amount) as total, COUNT(*) as count FROM sales_orders WHERE DATE(order_date) = DATE('now') AND order_status = 'completed'");
        const lowStock = await select<any>("SELECT COUNT(*) as count FROM inventory WHERE quantity_available <= 5");
        const customers = await select<any>("SELECT COUNT(*) as count FROM customers");
        const recent = await select<any>("SELECT order_number, total_amount, order_date FROM sales_orders WHERE order_status = 'completed' ORDER BY order_date DESC LIMIT 5");
        
        setStats({
          todaySales: orders[0]?.total || 0,
          totalOrders: orders[0]?.count || 0,
          lowStockItems: lowStock[0]?.count || 0,
          customerCount: customers[0]?.count || 0
        });
        setRecentSales(recent);
      } catch (error) {
        console.warn("Database not ready for dashboard stats", error);
      }
    }
    fetchStats();
  }, [user, router]);

  return (
    <div className="space-y-8">
      <div className="flex justify-between items-end">
        <div>
          <h1 className="text-4xl font-bold tracking-tight capitalize">Welcome back, {user?.username}</h1>
          <p className="text-muted-foreground mt-2">Here&rsquo;s the {user?.role} overview for your store today.</p>
        </div>
        <Link href="/pos">
          <Button className="bg-emerald-600 hover:bg-emerald-700 h-11 px-6">
            <Plus className="w-4 h-4 mr-2" />
            New Transaction
          </Button>
        </Link>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatsCard 
          title="Today's Sales" 
          value={`$${stats.todaySales.toFixed(2)}`}
          description="+12% from yesterday"
          icon={TrendingUp}
          trend="up"
        />
        <StatsCard 
          title="Total Orders" 
          value={stats.totalOrders.toString()}
          description="Across all channels"
          icon={ShoppingBag}
        />
        <StatsCard 
          title="Low Stock Alerts" 
          value={stats.lowStockItems.toString()}
          description="Items needing attention"
          icon={AlertTriangle}
          variant={stats.lowStockItems > 0 ? "warning" : "default"}
        />
        <StatsCard 
          title="Active Customers" 
          value={stats.customerCount.toString()}
          description="Total registered"
          icon={Users}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="bg-card/50 border-border/40">
          <CardHeader>
            <CardTitle>Recent Activity</CardTitle>
          </CardHeader>
          <CardContent>
            {recentSales.length > 0 ? (
              <div className="space-y-4">
                {recentSales.map((sale, idx) => (
                  <div key={idx} className="flex items-center justify-between p-3 rounded-lg bg-muted/20 border border-border/20">
                    <div className="flex flex-col">
                      <span className="text-sm font-mono">{sale.order_number}</span>
                      <span className="text-[10px] text-muted-foreground">
                        {new Date(sale.order_date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>
                    <span className="font-bold text-emerald-500">${sale.total_amount.toFixed(2)}</span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground py-10 text-center italic">
                Recent transactions will appear here as they are completed.
              </p>
            )}
          </CardContent>
        </Card>

        <Card className="bg-card/50 border-border/40">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Quick Actions</CardTitle>
            <ArrowUpRight className="w-4 h-4 text-muted-foreground" />
          </CardHeader>
          <CardContent className="grid grid-cols-2 gap-4">
            <QuickActionButton label="Add Product" href="/inventory" />
            <QuickActionButton label="Manage Stock" href="/inventory" />
            <QuickActionButton label="View Reports" href="/history" />
            <QuickActionButton label="Store Settings" href="/settings" />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function StatsCard({ 
  title, 
  value, 
  description, 
  icon: Icon, 
  trend, 
  variant = "default" 
}: { 
  title: string, 
  value: string, 
  description: string, 
  icon: any, 
  trend?: "up" | "down",
  variant?: "default" | "warning"
}) {
  return (
    <Card className="border-border/40 transition-all hover:border-emerald-500/30">
      <CardHeader className="flex flex-row items-center justify-between pb-2">
        <CardTitle className="text-sm font-medium text-muted-foreground">{title}</CardTitle>
        <Icon className={`w-4 h-4 ${variant === "warning" ? "text-amber-500" : "text-muted-foreground"}`} />
      </CardHeader>
      <CardContent>
        <div className="text-2xl font-bold">{value}</div>
        <div className="flex items-center text-xs text-muted-foreground pt-1">
          {trend === "up" && <ArrowUpRight className="w-3 h-3 text-emerald-500 mr-1" />}
          {description}
        </div>
      </CardContent>
    </Card>
  );
}

function QuickActionButton({ label, href }: { label: string, href: string }) {
  return (
    <Link href={href}>
      <Button variant="secondary" className="w-full h-20 bg-muted/30 hover:bg-emerald-500/10 hover:text-emerald-500 border-none transition-all">
        {label}
      </Button>
    </Link>
  );
}
