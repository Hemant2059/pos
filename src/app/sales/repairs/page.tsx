"use client";

import { useEffect, useState, useCallback } from "react";
import { select, execute } from "@/lib/database";
import { toast } from "sonner";
import { 
  Loader2, 
  Search, 
  Wrench, 
  Plus, 
  Clock, 
  CheckCircle2, 
  AlertCircle,
  Smartphone,
  Calendar,
  User,
  MoreVertical,
  History,
  Phone,
  Save,
  X,
  CreditCard,
  Printer
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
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
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { format } from "date-fns";
import { Badge } from "@/components/ui/badge";

interface RepairOrder {
  repair_id: number;
  repair_number: string;
  device_model: string;
  device_imei: string;
  device_serial_number: string;
  problem_description: string;
  estimated_cost: number;
  estimated_completion_date: string;
  status: string;
  customer_name: string;
  customer_phone: string;
  created_at: string;
}

interface Customer {
  customer_id: number;
  first_name: string;
  last_name: string;
  phone: string;
}

export default function RepairsPage() {
  const [loading, setLoading] = useState(true);
  const [repairs, setRepairs] = useState<RepairOrder[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  
  // Create State
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [newRepair, setNewRepair] = useState({
    customerId: "",
    deviceModel: "",
    imei: "",
    serialNumber: "",
    description: "",
    estimatedCost: "0",
    completionDate: format(new Date(Date.now() + 86400000 * 3), "yyyy-MM-dd"), // 3 days default
  });
  const [isSubmitting, setIsSubmitting] = useState(false);

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const repairData = await select<any>(`
        SELECT 
          r.repair_id, r.repair_number, r.device_model, r.device_imei, r.device_serial_number,
          r.problem_description, r.estimated_cost, r.estimated_completion_date, r.status, r.created_at,
          (c.first_name || ' ' || c.last_name) as customer_name, c.phone as customer_phone
        FROM repair_orders r
        LEFT JOIN customers c ON r.customer_id = c.customer_id
        ORDER BY r.created_at DESC
      `);
      setRepairs(repairData);

      const customerData = await select<Customer>("SELECT customer_id, first_name, last_name, phone FROM customers ORDER BY first_name ASC");
      setCustomers(customerData);
    } catch (error) {
      console.error("Failed to fetch repairs:", error);
      toast.error("Failed to load repairs");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleCreateRepair = async () => {
    if (!newRepair.customerId || !newRepair.deviceModel) {
      toast.error("Please fill in required fields (Customer & Device Model)");
      return;
    }

    setIsSubmitting(true);
    try {
      const repairNo = `REP-${Date.now().toString().slice(-6)}`;
      await execute(
        `INSERT INTO repair_orders (
          organization_id, branch_id, repair_number, customer_id, device_model, 
          device_imei, device_serial_number, problem_description, estimated_cost, estimated_completion_date, status, created_by
        ) VALUES (1, 1, ?, ?, ?, ?, ?, ?, ?, ?, 'received', 1)`,
        [
          repairNo,
          parseInt(newRepair.customerId),
          newRepair.deviceModel,
          newRepair.imei,
          newRepair.serialNumber,
          newRepair.description,
          parseFloat(newRepair.estimatedCost) || 0,
          newRepair.completionDate
        ]
      );

      toast.success(`Repair Order ${repairNo} created!`);
      setIsAddDialogOpen(false);
      resetForm();
      fetchData();
    } catch (error) {
       console.error(error);
       toast.error("Failed to create repair order");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleStatusChange = async (id: number, newStatus: string) => {
    try {
      await execute("UPDATE repair_orders SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE repair_id = ?", [newStatus, id]);
      toast.success(`Status updated to ${newStatus}`);
      fetchData();
    } catch (error) {
      console.error(error);
      toast.error("Update failed");
    }
  };

  const resetForm = () => {
    setNewRepair({
      customerId: "",
      deviceModel: "",
      imei: "",
      serialNumber: "",
      description: "",
      estimatedCost: "0",
      completionDate: format(new Date(Date.now() + 86400000 * 3), "yyyy-MM-dd"),
    });
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'received': return <Badge variant="outline" className="bg-slate-100 text-slate-700">Received</Badge>;
      case 'diagnosing': return <Badge variant="secondary" className="bg-purple-100 text-purple-700 border-purple-200">Diagnosing</Badge>;
      case 'quoted': return <Badge variant="secondary" className="bg-cyan-100 text-cyan-700 border-cyan-200">Quoted</Badge>;
      case 'approved': return <Badge variant="secondary" className="bg-teal-100 text-teal-700 border-teal-200">Approved</Badge>;
      case 'awaiting_parts': return <Badge variant="secondary" className="bg-amber-100 text-amber-700 border-amber-200">Parts Ordered</Badge>;
      case 'repairing': return <Badge variant="secondary" className="bg-blue-100 text-blue-700 border-blue-200">Repairing</Badge>;
      case 'testing': return <Badge variant="secondary" className="bg-indigo-100 text-indigo-700 border-indigo-200">Testing</Badge>;
      case 'ready': return <Badge variant="secondary" className="bg-emerald-100 text-emerald-700 border-emerald-200 font-bold">Ready for Pickup</Badge>;
      case 'picked_up': return <Badge variant="secondary" className="bg-green-100 text-green-800 border-green-200">Picked Up</Badge>;
      case 'cancelled': return <Badge variant="destructive" className="bg-red-100 text-red-700 border-red-200 hover:bg-red-200">Cancelled</Badge>;
      default: return <Badge variant="outline">{status}</Badge>;
    }
  };

  const filteredRepairs = repairs.filter(r => 
    r.repair_number.toLowerCase().includes(searchQuery.toLowerCase()) ||
    r.device_model.toLowerCase().includes(searchQuery.toLowerCase()) ||
    (r.customer_name && r.customer_name.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  return (
    <div className="p-8 space-y-8">
      <div className="flex justify-between items-end">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Repair Management</h1>
          <p className="text-muted-foreground font-medium">Track device repairs, statuses, and customer service.</p>
        </div>
        <div className="flex gap-3">
          <Button variant="outline" className="border-border/40" onClick={fetchData}>
             Refresh
          </Button>
          <Button className="bg-black hover:bg-neutral-800" onClick={() => setIsAddDialogOpen(true)}>
            <Plus className="w-4 h-4 mr-2" />
            New Repair Order
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card className="bg-slate-50 border-slate-200 shadow-sm">
           <CardHeader className="py-3 px-4">
             <CardTitle className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Received</CardTitle>
           </CardHeader>
           <CardContent className="py-0 px-4 pb-4">
             <div className="text-2xl font-bold text-slate-700">{repairs.filter(r => r.status === 'received').length}</div>
           </CardContent>
        </Card>
        <Card className="bg-blue-50 border-blue-200 shadow-sm">
           <CardHeader className="py-3 px-4">
             <CardTitle className="text-xs font-semibold text-blue-500 uppercase tracking-wider">In Repair</CardTitle>
           </CardHeader>
           <CardContent className="py-0 px-4 pb-4">
             <div className="text-2xl font-bold text-blue-700">{repairs.filter(r => ['repairing', 'diagnosing', 'testing'].includes(r.status)).length}</div>
           </CardContent>
        </Card>
        <Card className="bg-amber-50 border-amber-200 shadow-sm">
           <CardHeader className="py-3 px-4">
             <CardTitle className="text-xs font-semibold text-amber-500 uppercase tracking-wider">On Hold / Parts</CardTitle>
           </CardHeader>
           <CardContent className="py-0 px-4 pb-4">
             <div className="text-2xl font-bold text-amber-700">{repairs.filter(r => ['awaiting_parts', 'quoted'].includes(r.status)).length}</div>
           </CardContent>
        </Card>
        <Card className="bg-emerald-50 border-emerald-200 shadow-sm">
           <CardHeader className="py-3 px-4">
             <CardTitle className="text-xs font-semibold text-emerald-500 uppercase tracking-wider">Ready</CardTitle>
           </CardHeader>
           <CardContent className="py-0 px-4 pb-4">
             <div className="text-2xl font-bold text-emerald-700">{repairs.filter(r => r.status === 'ready').length}</div>
           </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="pb-3 border-b">
          <div className="flex items-center justify-between">
            <CardTitle className="text-lg font-bold">Active Repairs</CardTitle>
            <div className="relative">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                type="search"
                placeholder="Search repairs, customers..."
                className="pl-8 w-[350px] bg-muted/30 border-none shadow-none focus-visible:ring-1"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/30">
                <TableHead className="pl-6 w-[120px]">Order #</TableHead>
                <TableHead>Customer</TableHead>
                <TableHead>Device</TableHead>
                <TableHead>Problem</TableHead>
                <TableHead>Est. Date</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right pr-6">Est. Cost</TableHead>
                <TableHead className="w-[80px]"></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={8} className="h-32 text-center">
                    <Loader2 className="w-8 h-8 animate-spin mx-auto text-muted-foreground opacity-20" />
                  </TableCell>
                </TableRow>
              ) : filteredRepairs.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={8} className="h-32 text-center text-muted-foreground">
                    No repair orders found.
                  </TableCell>
                </TableRow>
              ) : (
                filteredRepairs.map((repair) => (
                  <TableRow key={repair.repair_id} className="hover:bg-muted/30 group">
                    <TableCell className="pl-6 font-mono font-medium text-xs">{repair.repair_number}</TableCell>
                    <TableCell>
                      <div className="flex flex-col">
                        <span className="font-semibold">{repair.customer_name}</span>
                        <span className="text-[10px] text-muted-foreground flex items-center gap-1">
                          <Phone className="w-2.5 h-2.5" /> {repair.customer_phone}
                        </span>
                      </div>
                    </TableCell>
                    <TableCell>
                       <div className="flex items-center gap-2">
                         <Smartphone className="w-4 h-4 text-muted-foreground" />
                         <span className="font-medium">{repair.device_model}</span>
                       </div>
                       {repair.device_imei && <span className="text-[10px] text-muted-foreground ml-6 block">IMEI: {repair.device_imei}</span>}
                       {repair.device_serial_number && <span className="text-[10px] text-muted-foreground ml-6 block">SN: {repair.device_serial_number}</span>}
                    </TableCell>
                    <TableCell className="max-w-[200px] truncate text-xs text-muted-foreground italic">
                      "{repair.problem_description}"
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1.5 text-xs">
                        <Calendar className="w-3 h-3 text-muted-foreground" />
                        {repair.estimated_completion_date ? format(new Date(repair.estimated_completion_date), "MMM d") : "-"}
                      </div>
                    </TableCell>
                    <TableCell>
                       <Select 
                         defaultValue={repair.status} 
                         onValueChange={(v) => handleStatusChange(repair.repair_id, v)}
                       >
                         <SelectTrigger className="w-[140px] h-8 text-[11px] border-none bg-transparent hover:bg-muted p-0 shadow-none focus:ring-0">
                            <SelectValue>{getStatusBadge(repair.status)}</SelectValue>
                         </SelectTrigger>
                         <SelectContent>
                           <SelectItem value="received">Received</SelectItem>
                           <SelectItem value="diagnosing">Diagnosing</SelectItem>
                           <SelectItem value="quoted">Quoted</SelectItem>
                           <SelectItem value="approved">Approved</SelectItem>
                           <SelectItem value="awaiting_parts">Awaiting Parts</SelectItem>
                           <SelectItem value="repairing">Repairing</SelectItem>
                           <SelectItem value="testing">Testing</SelectItem>
                           <SelectItem value="ready">Ready for Pickup</SelectItem>
                           <SelectItem value="picked_up">Picked Up</SelectItem>
                           <SelectItem value="cancelled">Cancelled</SelectItem>
                         </SelectContent>
                       </Select>
                    </TableCell>
                    <TableCell className="text-right pr-6 font-bold text-emerald-600">
                      ${repair.estimated_cost?.toFixed(2) || '0.00'}
                    </TableCell>
                    <TableCell className="pr-2">
                       <Button variant="ghost" size="icon" className="h-8 w-8 opacity-0 group-hover:opacity-100 transition-opacity">
                         <MoreVertical className="w-4 h-4" />
                       </Button>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Dialog open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Create Repair Order</DialogTitle>
            <DialogDescription>Record a new hardware repair request.</DialogDescription>
          </DialogHeader>
          
          <div className="grid grid-cols-2 gap-4 py-4">
            <div className="space-y-2 col-span-2">
              <Label>Customer <span className="text-destructive">*</span></Label>
              <Select value={newRepair.customerId} onValueChange={(v) => setNewRepair({...newRepair, customerId: v})}>
                <SelectTrigger>
                  <SelectValue placeholder="Select Customer" />
                </SelectTrigger>
                <SelectContent>
                  {customers.map(c => (
                    <SelectItem key={c.customer_id} value={c.customer_id.toString()}>
                      {c.first_name} {c.last_name} ({c.phone})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            
            <div className="space-y-2">
               <Label>Device Model <span className="text-destructive">*</span></Label>
               <Input 
                 placeholder="e.g. iPhone 13 Pro" 
                 value={newRepair.deviceModel} 
                 onChange={e => setNewRepair({...newRepair, deviceModel: e.target.value})} 
               />
            </div>
            <div className="space-y-2">
               <Label>IMEI</Label>
               <Input 
                 placeholder="Optional" 
                 value={newRepair.imei} 
                 onChange={e => setNewRepair({...newRepair, imei: e.target.value})} 
               />
            </div>
             <div className="space-y-2">
               <Label>Serial Number</Label>
               <Input 
                 placeholder="Optional" 
                 value={newRepair.serialNumber} 
                 onChange={e => setNewRepair({...newRepair, serialNumber: e.target.value})} 
               />
            </div>
            
            <div className="space-y-2 col-span-2">
               <Label>Problem Description</Label>
               <Textarea 
                 placeholder="Describe the issue in detail..." 
                 className="h-24"
                 value={newRepair.description} 
                 onChange={e => setNewRepair({...newRepair, description: e.target.value})} 
               />
            </div>

            <div className="space-y-2">
               <Label>Estimated Cost ($)</Label>
               <Input 
                 type="number" 
                 placeholder="0.00" 
                 value={newRepair.estimatedCost} 
                 onChange={e => setNewRepair({...newRepair, estimatedCost: e.target.value})} 
               />
            </div>
            <div className="space-y-2">
               <Label>Estimated Completion Date</Label>
               <Input 
                 type="date" 
                 value={newRepair.completionDate} 
                 onChange={e => setNewRepair({...newRepair, completionDate: e.target.value})} 
               />
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setIsAddDialogOpen(false)}>Cancel</Button>
            <Button 
              className="bg-black hover:bg-neutral-800" 
              onClick={handleCreateRepair} 
              disabled={isSubmitting}
            >
              {isSubmitting ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <Save className="w-4 h-4 mr-2" />}
              Create Repair Order
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
