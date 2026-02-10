"use client";

import {
  LayoutDashboard,
  ShoppingCart,
  Package,
  History,
  Settings,
  Users,
  LogOut,
  User as UserIcon,
  Calendar,
  Clock as ClockIcon,
  Users2,
  CalendarRange,
  Award,
  TrendingUp,
  Building,
  FileText,
  BarChart,
  Upload,
  ArrowRightLeft,
  DollarSign,
  Tag,
  CreditCard,
  RefreshCcw,
  ShieldCheck,
  LayoutGrid,
  Cpu,
  Wrench,
  Bell,
  Percent,
} from "lucide-react";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarFooter,
  SidebarHeader,
  SidebarRail,
} from "@/components/ui/sidebar";
import * as React from "react";
import { useEffect } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useAuthStore, UserRole } from "@/store/auth-store";
import { TimeClockWidget } from "./time-clock-widget";
import { LockScreen } from "@/components/layout/lock-screen";
import { execute, select } from "@/lib/database";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

const mainItems = [
  {
    title: "Dashboard",
    url: "/",
    icon: LayoutDashboard,
    roles: ["admin", "accountant"],
  },
  {
    title: "Sales Analytics",
    url: "/analytics",
    icon: BarChart,
    roles: ["admin", "accountant"],
  },
];

const salesItems = [
  {
    title: "Point of Sale",
    url: "/pos",
    icon: ShoppingCart,
    roles: ["admin", "sale", "cashier"],
  },
  {
    title: "Sales History",
    url: "/history",
    icon: History,
    roles: ["admin", "accountant"],
  },
  {
    title: "Gift Cards",
    url: "/gift-cards",
    icon: CreditCard,
    roles: ["admin", "sale"],
  },
  {
    title: "Customers",
    url: "/customers",
    icon: Users,
    roles: ["admin", "sale"],
  },
  {
    title: "Loyalty Program",
    url: "/loyalty",
    icon: Award,
    roles: ["admin", "sale"],
  },
  {
    title: "Quotations",
    url: "/sales/quotations",
    icon: FileText,
    roles: ["admin", "sale"],
  },
  {
    title: "Repairs",
    url: "/sales/repairs",
    icon: Wrench,
    roles: ["admin", "sale"],
  },
];

const afterSalesItems = [
  {
    title: "Returns",
    url: "/returns",
    icon: RefreshCcw,
    roles: ["admin", "sale"],
  },
  {
    title: "Warranties",
    url: "/warranties",
    icon: ShieldCheck,
    roles: ["admin", "sale"],
  },
];

const inventoryItems = [
  {
    title: "Products",
    url: "/inventory",
    icon: Package,
    roles: ["admin", "inventory"],
  },
  {
    title: "Categories",
    url: "/categories",
    icon: LayoutGrid,
    roles: ["admin", "inventory"],
  },
  {
    title: "Stock Adjustments",
    url: "/inventory/adjustments",
    icon: TrendingUp,
    roles: ["admin", "inventory"],
  },
  {
    title: "Suppliers",
    url: "/inventory/suppliers",
    icon: Building,
    roles: ["admin", "inventory"],
  },
  {
    title: "Purchase Orders",
    url: "/inventory/purchase-orders",
    icon: FileText,
    roles: ["admin", "inventory"],
  },
  {
    title: "Inventory Reports",
    url: "/inventory/reports",
    icon: BarChart,
    roles: ["admin", "inventory"],
  },
  {
    title: "Bulk Operations",
    url: "/inventory/bulk",
    icon: Upload,
    roles: ["admin", "inventory"],
  },
  {
    title: "Transfers",
    url: "/inventory/transfers",
    icon: ArrowRightLeft,
    roles: ["admin", "inventory"],
  },
];

const pricingItems = [
  {
    title: "Price Lists",
    url: "/pricing/price-lists",
    icon: DollarSign,
    roles: ["admin"],
  },
  {
    title: "Promotions",
    url: "/pricing/promotions",
    icon: Tag,
    roles: ["admin"],
  },
];

const staffItems = [
  {
    title: "Attendance",
    url: "/attendance",
    icon: ClockIcon,
    roles: ["admin", "sale", "cashier", "inventory", "accountant"],
  },
  {
    title: "Schedule",
    url: "/schedule",
    icon: Calendar,
    roles: ["admin", "sale", "cashier", "inventory", "accountant"],
  },
  {
    title: "Duty Roster",
    url: "/schedule/manage",
    icon: CalendarRange,
    roles: ["admin"],
  },
  {
    title: "Staff Management",
    url: "/staff",
    icon: Users2,
    roles: ["admin"],
  },
  {
    title: "Departments",
    url: "/staff/departments",
    icon: Building,
    roles: ["admin"],
  },
];

const financeItems = [
  {
    title: "Chart of Accounts",
    url: "/finance/chart-of-accounts",
    icon: LayoutGrid,
    roles: ["admin", "accountant"],
  },
  {
    title: "Journal Entries",
    url: "/finance/journal-entries",
    icon: FileText,
    roles: ["admin", "accountant"],
  },
  {
    title: "Bank Accounts",
    url: "/finance/bank-accounts",
    icon: Building,
    roles: ["admin", "accountant"],
  },
  {
    title: "Expenses",
    url: "/finance/expenses",
    icon: DollarSign,
    roles: ["admin", "accountant"],
  },
];

const settingsItems = [
  {
    title: "Settings",
    url: "/settings",
    icon: Settings,
    roles: ["admin"],
  },
  {
    title: "Notifications",
    url: "/settings/notifications",
    icon: Bell,
    roles: ["admin"],
  },
  {
    title: "Tax Rates",
    url: "/settings/taxes",
    icon: Percent,
    roles: ["admin"],
  },
  {
    title: "Receipt & Printer",
    url: "/settings/receipt",
    icon: FileText,
    roles: ["admin"],
  },
  {
    title: "Hardware",
    url: "/settings/hardware",
    icon: Cpu,
    roles: ["admin"],
  },
  {
    title: "Audit Logs",
    url: "/settings/audit",
    icon: FileText,
    roles: ["admin"],
  },
  {
    title: "My Account",
    url: "/account",
    icon: UserIcon,
    roles: ["admin", "sale", "cashier", "inventory", "accountant"],
  },
];

export function AppSidebar({ ...props }: React.ComponentProps<typeof Sidebar>) {
  const router = useRouter();
  const pathname = usePathname();
  const { user, logout, activeShiftId, isOnBreak, isLocked, setLockedStatus } =
    useAuthStore();

  // Auto-lock idle timer (60 seconds)
  useEffect(() => {
    let idleTimer: NodeJS.Timeout;

    const resetTimer = () => {
      clearTimeout(idleTimer);
      // Only lock if we are: logged in, clocked in, and NOT already locked/on break
      if (user && activeShiftId && !isOnBreak && !isLocked) {
        idleTimer = setTimeout(() => {
          console.log("User idle for 60s. Auto-locking (Security Mode)...");
          setLockedStatus(true);
        }, 60000);
      }
    };

    // Events to track activity
    const events = [
      "mousedown",
      "mousemove",
      "keydown",
      "scroll",
      "touchstart",
    ];

    if (user && activeShiftId && !isOnBreak && !isLocked) {
      events.forEach((event) => document.addEventListener(event, resetTimer));
      resetTimer(); // Start initial timer
    }

    return () => {
      clearTimeout(idleTimer);
      events.forEach((event) =>
        document.removeEventListener(event, resetTimer),
      );
    };
  }, [user, activeShiftId, isOnBreak, isLocked, setLockedStatus]);

  const [showClosingDialog, setShowClosingDialog] = React.useState(false);
  const [closingBalance, setClosingBalance] = React.useState("");
  const [isLoading, setIsLoading] = React.useState(false);

  // ... (Auto-lock timer existing code) ...

  const handleLogout = async () => {
    // If cashier, trigger manual reconciliation first
    if (user?.role === "cashier" && activeShiftId) {
      setShowClosingDialog(true);
      return;
    }

    // Default Auto Clock Out (Blind)
    if (activeShiftId) {
      try {
        const now = new Date().toISOString();
        await execute(
          "UPDATE employee_time_clock SET clock_out = ?, total_hours = (strftime('%s', ?) - strftime('%s', clock_in)) / 3600.0 WHERE time_entry_id = ?",
          [now, now, activeShiftId],
        );
      } catch (e) {
        console.error("Auto clock-out failed", e);
      }
    }

    logout();
    router.replace("/login");
  };

  const finalizeLogoutWithCash = async () => {
    if (!activeShiftId || !user?.employee_id) return;
    setIsLoading(true);
    try {
      const now = new Date().toISOString();

      // 1. Get Open Session
      const sessions = await select<any>(
        "SELECT session_id, opening_balance, start_time FROM register_sessions WHERE employee_id = ? AND status = 'open' ORDER BY start_time DESC LIMIT 1",
        [user.employee_id],
      );

      if (sessions.length > 0) {
        const session = sessions[0];
        // 2. Calculate Expected
        const [{ sales_total }] = await select<{ sales_total: number }>(
          "SELECT COALESCE(SUM(total_amount), 0) as sales_total FROM sales_orders WHERE cashier_id = ? AND order_date >= ? AND order_status = 'completed'",
          [user.employee_id, session.start_time],
        );

        const expected = session.opening_balance + sales_total;
        const actual = parseFloat(closingBalance) || 0;
        const diff = actual - expected;

        // 3. Close Session with Data
        await execute(
          "UPDATE register_sessions SET end_time = ?, closing_balance = ?, expected_balance = ?, discrepancy = ?, status = 'closed' WHERE session_id = ?",
          [now, actual, expected, diff, session.session_id],
        );
      }

      // 4. Close Shift
      await execute(
        "UPDATE employee_time_clock SET clock_out = ?, total_hours = (strftime('%s', ?) - strftime('%s', clock_in)) / 3600.0 WHERE time_entry_id = ?",
        [now, now, activeShiftId],
      );

      logout();
      router.replace("/login");
    } catch (e) {
      console.error("Logout reconciliation failed", e);
      // Fallback force logout
      logout();
      router.replace("/login");
    } finally {
      setIsLoading(false);
      setShowClosingDialog(false);
    }
  };

  if (!user) return null;

  const filteredMain = mainItems.filter(
    (item) => user && item.roles.includes(user.role),
  );
  const filteredSales = salesItems.filter(
    (item) => user && item.roles.includes(user.role),
  );
  const filteredAfterSales = afterSalesItems.filter(
    (item) => user && item.roles.includes(user.role),
  );
  const filteredInventory = inventoryItems.filter(
    (item) => user && item.roles.includes(user.role),
  );
  const filteredFinance = financeItems.filter(
    (item) => user && item.roles.includes(user.role),
  );
  const filteredPricing = pricingItems.filter(
    (item) => user && item.roles.includes(user.role),
  );
  const filteredStaff = staffItems.filter(
    (item) => user && item.roles.includes(user.role),
  );
  const filteredSettings = settingsItems.filter(
    (item) => user && item.roles.includes(user.role),
  );

  return (
    <>
      <Dialog open={showClosingDialog} onOpenChange={setShowClosingDialog}>
        <DialogContent className="sm:max-w-md bg-card border-border/40">
          <DialogHeader>
            <DialogTitle>Closing Register Count</DialogTitle>
            <DialogDescription>
              Please enter the total cash amount in the drawer to finalize your
              shift.
            </DialogDescription>
          </DialogHeader>
          <div className="py-4">
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground font-bold">
                $
              </span>
              <Input
                type="number"
                value={closingBalance}
                onChange={(e) => setClosingBalance(e.target.value)}
                className="pl-8 text-lg font-bold"
                placeholder="0.00"
                autoFocus
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setShowClosingDialog(false)}
            >
              Cancel
            </Button>
            <Button
              onClick={finalizeLogoutWithCash}
              disabled={isLoading || !closingBalance}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {isLoading ? "Closing..." : "Confirm & Log Out"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Sidebar
        collapsible="icon"
        className="border-r border-border/40"
        {...props}
      >
        <SidebarHeader>
          <div className="px-3 py-4">
            <h1 className="text-xl font-bold bg-linear-to-r from-emerald-400 to-cyan-400 bg-clip-text text-transparent">
              RetailPOS
            </h1>
          </div>
          <div className="px-3">
            <TimeClockWidget />
          </div>
        </SidebarHeader>

        <SidebarContent>
          {/* Main Group */}
          {filteredMain.length > 0 && (
            <SidebarGroup>
              <SidebarGroupContent>
                <SidebarMenu>
                  {filteredMain.map((item) => (
                    <SidebarMenuItem key={item.title}>
                      <SidebarMenuButton
                        asChild
                        isActive={pathname === item.url}
                        tooltip={item.title}
                        className="hover:bg-accent/50 transition-colors"
                      >
                        <Link href={item.url}>
                          <item.icon className="w-5 h-5" />
                          <span>{item.title}</span>
                        </Link>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  ))}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          )}

          {/* Sales Group */}
          {filteredSales.length > 0 && (
            <SidebarGroup>
              <SidebarGroupLabel className="text-muted-foreground/50 text-[10px] uppercase tracking-wider px-4">
                Sales & Retail
              </SidebarGroupLabel>
              <SidebarGroupContent>
                <SidebarMenu>
                  {filteredSales.map((item) => (
                    <SidebarMenuItem key={item.title}>
                      <SidebarMenuButton
                        asChild
                        isActive={pathname === item.url}
                        tooltip={item.title}
                        className="hover:bg-accent/50 transition-colors"
                      >
                        <Link href={item.url}>
                          <item.icon className="w-5 h-5" />
                          <span>{item.title}</span>
                        </Link>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  ))}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          )}

          {/* After-Sales Group */}
          {filteredAfterSales.length > 0 && (
            <SidebarGroup>
              <SidebarGroupLabel className="text-muted-foreground/50 text-[10px] uppercase tracking-wider px-4">
                After-Sales & Help
              </SidebarGroupLabel>
              <SidebarGroupContent>
                <SidebarMenu>
                  {filteredAfterSales.map((item) => (
                    <SidebarMenuItem key={item.title}>
                      <SidebarMenuButton
                        asChild
                        isActive={pathname === item.url}
                        tooltip={item.title}
                        className="hover:bg-accent/50 transition-colors"
                      >
                        <Link href={item.url}>
                          <item.icon className="w-5 h-5" />
                          <span>{item.title}</span>
                        </Link>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  ))}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          )}

          {/* Inventory Group */}
          {filteredInventory.length > 0 && (
            <SidebarGroup>
              <SidebarGroupLabel className="text-muted-foreground/50 text-[10px] uppercase tracking-wider px-4">
                Inventory
              </SidebarGroupLabel>
              <SidebarGroupContent>
                <SidebarMenu>
                  {filteredInventory.map((item) => (
                    <SidebarMenuItem key={item.title}>
                      <SidebarMenuButton
                        asChild
                        isActive={pathname === item.url}
                        tooltip={item.title}
                        className="hover:bg-accent/50 transition-colors"
                      >
                        <Link href={item.url}>
                          <item.icon className="w-5 h-5" />
                          <span>{item.title}</span>
                        </Link>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  ))}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          )}

          {/* Finance Group */}
          {filteredFinance.length > 0 && (
            <SidebarGroup>
              <SidebarGroupLabel className="text-muted-foreground/50 text-[10px] uppercase tracking-wider px-4">
                Finance & Accounting
              </SidebarGroupLabel>
              <SidebarGroupContent>
                <SidebarMenu>
                  {filteredFinance.map((item) => (
                    <SidebarMenuItem key={item.title}>
                      <SidebarMenuButton
                        asChild
                        isActive={pathname === item.url}
                        tooltip={item.title}
                        className="hover:bg-accent/50 transition-colors"
                      >
                        <Link href={item.url}>
                          <item.icon className="w-5 h-5" />
                          <span>{item.title}</span>
                        </Link>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  ))}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          )}

          {/* Pricing Group */}
          {filteredPricing.length > 0 && (
            <SidebarGroup>
              <SidebarGroupLabel className="text-muted-foreground/50 text-[10px] uppercase tracking-wider px-4">
                Pricing
              </SidebarGroupLabel>
              <SidebarGroupContent>
                <SidebarMenu>
                  {filteredPricing.map((item) => (
                    <SidebarMenuItem key={item.title}>
                      <SidebarMenuButton
                        asChild
                        isActive={pathname === item.url}
                        tooltip={item.title}
                        className="hover:bg-accent/50 transition-colors"
                      >
                        <Link href={item.url}>
                          <item.icon className="w-5 h-5" />
                          <span>{item.title}</span>
                        </Link>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  ))}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          )}

          {/* Staff Group */}
          {filteredStaff.length > 0 && (
            <SidebarGroup>
              <SidebarGroupLabel className="text-muted-foreground/50 text-[10px] uppercase tracking-wider px-4">
                Staff & Schedule
              </SidebarGroupLabel>
              <SidebarGroupContent>
                <SidebarMenu>
                  {filteredStaff.map((item) => (
                    <SidebarMenuItem key={item.title}>
                      <SidebarMenuButton
                        asChild
                        isActive={pathname === item.url}
                        tooltip={item.title}
                        className="hover:bg-accent/50 transition-colors"
                      >
                        <Link href={item.url}>
                          <item.icon className="w-5 h-5" />
                          <span>{item.title}</span>
                        </Link>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  ))}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          )}

          {/* Admin Group */}
          {filteredSettings.length > 0 && (
            <SidebarGroup>
              <SidebarGroupLabel className="text-muted-foreground/50 text-[10px] uppercase tracking-wider px-4">
                Administration
              </SidebarGroupLabel>
              <SidebarGroupContent>
                <SidebarMenu>
                  {filteredSettings.map((item) => (
                    <SidebarMenuItem key={item.title}>
                      <SidebarMenuButton
                        asChild
                        isActive={pathname === item.url}
                        tooltip={item.title}
                        className="hover:bg-accent/50 transition-colors"
                      >
                        <Link href={item.url}>
                          <item.icon className="w-5 h-5" />
                          <span>{item.title}</span>
                        </Link>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  ))}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          )}
        </SidebarContent>

        <SidebarFooter className="p-4 border-t border-border/40">
          <SidebarMenu>
            <SidebarMenuItem>
              <div className="flex items-center space-x-3 px-2 py-2 mb-2">
                <div className="bg-emerald-500/10 p-2 rounded-lg">
                  <UserIcon className="w-4 h-4 text-emerald-500" />
                </div>
                <div className="flex flex-col">
                  <span className="text-xs font-bold truncate max-w-[100px]">
                    {user?.username}
                  </span>
                  <span className="text-[10px] text-muted-foreground uppercase opacity-70 tracking-tighter">
                    {user?.role}
                  </span>
                </div>
              </div>
              <SidebarMenuButton
                className="text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-all duration-300 rounded-lg"
                onClick={handleLogout}
              >
                <LogOut className="w-4 h-4 mr-2" />
                <span>Sign Out</span>
              </SidebarMenuButton>
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarFooter>
      </Sidebar>
    </>
  );
}
