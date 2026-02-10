"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import { 
  Users, 
  Clock, 
  Calendar, 
  TrendingUp, 
  Loader2, 
  UserCheck, 
  UserMinus,
  Search,
  ArrowRight
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
import { Badge } from "@/components/ui/badge";
import { select } from "@/lib/database";
import { format } from "date-fns";

interface TeamMember {
  employee_id: number;
  first_name: string;
  last_name: string;
  email: string;
  username: string;
  role: string;
  status: string;
  department_name: string | null;
  last_clock_in: string | null;
  currently_clocked_in: boolean;
}

interface RecentShift {
  time_entry_id: number;
  employee_name: string;
  role: string;
  clock_in: string;
  clock_out: string | null;
  total_hours: number | null;
}

interface Department {
  department_id: number;
  name: string;
}

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Plus, Trash2, Edit, Save, X, MoreHorizontal, Landmark, ShieldAlert, HeartPulse, Building } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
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
import { execute } from "@/lib/database";
import { toast } from "sonner";

export default function StaffManagementPage() {
  const [team, setTeam] = useState<TeamMember[]>([]);
  const [recentShifts, setRecentShifts] = useState<RecentShift[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  
  // Add Employee State
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
  const [newEmployee, setNewEmployee] = useState({
    firstName: "",
    lastName: "",
    email: "",
    role: "cashier",
    username: "",
    password: "",
    departmentId: "none",
    pan: "",
    aadhaar: "",
    bankName: "",
    accountNumber: "",
    ifscCode: "",
    emergencyName: "",
    emergencyPhone: "",
    salaryType: "monthly",
    basicSalary: "0",
  });
  const [isSubmitting, setIsSubmitting] = useState(false);

  const fetchData = useCallback(async () => {
    try {
      setLoading(true);
      
      // Fetch departments
      const deptData = await select<Department>("SELECT department_id, name FROM departments ORDER BY name");
      setDepartments(deptData);

      // Fetch team members with their current status and department
      const teamData = await select<any>(`
        SELECT 
          e.employee_id, e.first_name, e.last_name, e.email, u.role, u.status, u.username,
          d.name as department_name,
          (SELECT clock_in FROM employee_time_clock WHERE employee_id = e.employee_id ORDER BY clock_in DESC LIMIT 1) as last_clock_in,
          EXISTS(SELECT 1 FROM employee_time_clock WHERE employee_id = e.employee_id AND clock_out IS NULL) as currently_clocked_in
        FROM employees e
        JOIN users u ON e.employee_id = u.employee_id
        LEFT JOIN departments d ON e.department_id = d.department_id
        ORDER BY u.status ASC, e.first_name ASC
      `);
      setTeam(teamData);

      // Fetch recent 10 shifts system-wide
      const shifts = await select<any>(`
        SELECT 
          etc.time_entry_id, (e.first_name || ' ' || e.last_name) as employee_name, u.role,
          etc.clock_in, etc.clock_out, etc.total_hours
        FROM employee_time_clock etc
        JOIN employees e ON etc.employee_id = e.employee_id
        JOIN users u ON e.employee_id = u.employee_id
        ORDER BY etc.clock_in DESC
        LIMIT 10
      `);
      setRecentShifts(shifts);
    } catch (error) {
      console.error("Failed to fetch staff data:", error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleCreateEmployee = async () => {
    if (!newEmployee.firstName || !newEmployee.username || !newEmployee.password) {
      toast.error("Please fill in all required fields (First Name, Username, Password)");
      return;
    }
    
    setIsSubmitting(true);
    try {
      // 1. Create Employee Record with advanced fields
      await execute(
        `INSERT INTO employees (
          organization_id, department_id, first_name, last_name, email, 
          pan_number, aadhaar_number, bank_name, account_number, ifsc_code,
          emergency_contact_name, emergency_contact_phone,
          salary_type, basic_salary,
          hire_date, employment_status
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, DATE('now'), 'active')`,
        [
          1, // organization_id
          newEmployee.departmentId === "none" ? null : parseInt(newEmployee.departmentId),
          newEmployee.firstName,
          newEmployee.lastName,
          newEmployee.email,
          newEmployee.pan,
          newEmployee.aadhaar,
          newEmployee.bankName,
          newEmployee.accountNumber,
          newEmployee.ifscCode,
          newEmployee.emergencyName,
          newEmployee.emergencyPhone,
          newEmployee.salaryType,
          parseFloat(newEmployee.basicSalary) || 0
        ]
      );
      
      const [{ id: empId }] = await select<{ id: number }>("SELECT last_insert_rowid() as id");

      // 2. Create User Record
      await execute(
        `INSERT INTO users (employee_id, username, password_hash, role, status)
         VALUES (?, ?, ?, ?, 'active')`,
        [empId, newEmployee.username, newEmployee.password, newEmployee.role]
      );

      toast.success("Employee created successfully");
      setIsAddDialogOpen(false);
      resetNewEmployeeForm();
      fetchData();
    } catch (error: any) {
      console.error("Create failed", error);
      if (error.toString().includes("UNIQUE")) {
        toast.error("Username or Email already exists");
      } else {
         toast.error("Failed to create employee");
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const resetNewEmployeeForm = () => {
    setNewEmployee({
      firstName: "",
      lastName: "",
      email: "",
      role: "cashier",
      username: "",
      password: "",
      departmentId: "none",
      pan: "",
      aadhaar: "",
      bankName: "",
      accountNumber: "",
      ifscCode: "",
      emergencyName: "",
      emergencyPhone: "",
      salaryType: "monthly",
      basicSalary: "0",
    });
  };

  const toggleStatus = async (employeeId: number, currentStatus: string) => {
    try {
      await execute(
        "UPDATE users SET status = ? WHERE employee_id = ?",
        [currentStatus === 'active' ? 'inactive' : 'active', employeeId]
      );
      toast.success(currentStatus === 'active' ? "Employee deactivated" : "Employee activated");
      fetchData();
    } catch (e) {
      toast.error("Failed to update status");
    }
  };

  const filteredTeam = team.filter(m => 
    `${m.first_name} ${m.last_name}`.toLowerCase().includes(searchQuery.toLowerCase()) ||
    m.role.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const currentlyIn = team.filter(m => m.currently_clocked_in).length;

  return (
    <div className="space-y-8">
      <div className="flex justify-between items-end">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Staff Management</h1>
          <p className="text-muted-foreground font-medium">Oversee team attendance, schedules, and work performance.</p>
        </div>
        <div className="flex gap-3">
          <Button variant="outline" className="border-border/40" onClick={() => fetchData()}>
             Refresh
          </Button>
          <Button className="bg-emerald-600 hover:bg-emerald-500" onClick={() => setIsAddDialogOpen(true)}>
            <Plus className="w-4 h-4 mr-2" />
            Add Employee
          </Button>
        </div>
      </div>

      <Dialog open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen}>
        <DialogContent className="max-w-3xl">
          <DialogHeader>
            <DialogTitle>Add New Team Member</DialogTitle>
            <DialogDescription>Create a comprehensive employee profile and login credentials.</DialogDescription>
          </DialogHeader>
          
          <Tabs defaultValue="basic" className="w-full">
            <TabsList className="grid w-full grid-cols-4">
              <TabsTrigger value="basic">Basic Info</TabsTrigger>
              <TabsTrigger value="personal">Personal & ID</TabsTrigger>
              <TabsTrigger value="banking">Banking</TabsTrigger>
              <TabsTrigger value="emergency">Emergency</TabsTrigger>
            </TabsList>

            <TabsContent value="basic" className="space-y-4 py-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>First Name <span className="text-destructive">*</span></Label>
                  <Input value={newEmployee.firstName} onChange={e => setNewEmployee({...newEmployee, firstName: e.target.value})} placeholder="e.g. John" />
                </div>
                <div className="space-y-2">
                  <Label>Last Name</Label>
                  <Input value={newEmployee.lastName} onChange={e => setNewEmployee({...newEmployee, lastName: e.target.value})} placeholder="e.g. Doe" />
                </div>
                <div className="space-y-2">
                  <Label>Email</Label>
                  <Input value={newEmployee.email} onChange={e => setNewEmployee({...newEmployee, email: e.target.value})} placeholder="john@example.com" />
                </div>
                <div className="space-y-2">
                  <Label>Department</Label>
                  <Select value={newEmployee.departmentId} onValueChange={(v: string) => setNewEmployee({...newEmployee, departmentId: v})}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select Department" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">Not assigned</SelectItem>
                      {departments.map(d => (
                        <SelectItem key={d.department_id} value={d.department_id.toString()}>{d.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Role <span className="text-destructive">*</span></Label>
                  <Select value={newEmployee.role} onValueChange={(v: string) => setNewEmployee({...newEmployee, role: v})}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="cashier">Cashier</SelectItem>
                      <SelectItem value="manager">Manager</SelectItem>
                      <SelectItem value="admin">Admin</SelectItem>
                      <SelectItem value="accountant">Accountant</SelectItem>
                      <SelectItem value="inventory">Inventory Clerk</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Username <span className="text-destructive">*</span></Label>
                  <Input value={newEmployee.username} onChange={e => setNewEmployee({...newEmployee, username: e.target.value})} placeholder="Login username" />
                </div>
                <div className="space-y-2 col-span-2">
                  <Label>Password <span className="text-destructive">*</span></Label>
                  <Input type="password" value={newEmployee.password} onChange={e => setNewEmployee({...newEmployee, password: e.target.value})} placeholder="Initial password" />
                </div>
              </div>
            </TabsContent>

            <TabsContent value="personal" className="space-y-4 py-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>PAN Number</Label>
                  <Input value={newEmployee.pan} onChange={e => setNewEmployee({...newEmployee, pan: e.target.value})} placeholder="ABCDE1234F" />
                </div>
                <div className="space-y-2">
                  <Label>Aadhaar Number</Label>
                  <Input value={newEmployee.aadhaar} onChange={e => setNewEmployee({...newEmployee, aadhaar: e.target.value})} placeholder="1234 5678 9012" />
                </div>
                <div className="space-y-2">
                  <Label>Salary Type</Label>
                  <Select value={newEmployee.salaryType} onValueChange={(v: string) => setNewEmployee({...newEmployee, salaryType: v})}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="monthly">Monthly Fixed</SelectItem>
                      <SelectItem value="hourly">Hourly Rate</SelectItem>
                      <SelectItem value="weekly">Weekly</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Basic Salary / Rate</Label>
                  <Input type="number" value={newEmployee.basicSalary} onChange={e => setNewEmployee({...newEmployee, basicSalary: e.target.value})} placeholder="0.00" />
                </div>
              </div>
            </TabsContent>

            <TabsContent value="banking" className="space-y-4 py-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2 col-span-2">
                  <Label>Bank Name</Label>
                  <div className="relative">
                    <Landmark className="absolute left-3 top-3 w-4 h-4 text-muted-foreground" />
                    <Input className="pl-10" value={newEmployee.bankName} onChange={e => setNewEmployee({...newEmployee, bankName: e.target.value})} placeholder="e.g. HDFC Bank" />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label>Account Number</Label>
                  <Input value={newEmployee.accountNumber} onChange={e => setNewEmployee({...newEmployee, accountNumber: e.target.value})} placeholder="000000000000" />
                </div>
                <div className="space-y-2">
                  <Label>IFSC Code</Label>
                  <Input value={newEmployee.ifscCode} onChange={e => setNewEmployee({...newEmployee, ifscCode: e.target.value})} placeholder="HDFC0001234" />
                </div>
              </div>
            </TabsContent>

            <TabsContent value="emergency" className="space-y-4 py-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Emergency Contact Name</Label>
                  <div className="relative">
                    <HeartPulse className="absolute left-3 top-3 w-4 h-4 text-muted-foreground" />
                    <Input className="pl-10" value={newEmployee.emergencyName} onChange={e => setNewEmployee({...newEmployee, emergencyName: e.target.value})} placeholder="e.g. Spouse or Parent" />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label>Emergency Contact Phone</Label>
                  <Input value={newEmployee.emergencyPhone} onChange={e => setNewEmployee({...newEmployee, emergencyPhone: e.target.value})} placeholder="+91 98765 43210" />
                </div>
              </div>
            </TabsContent>
          </Tabs>

          <DialogFooter>
            <Button variant="outline" onClick={() => setIsAddDialogOpen(false)}>Cancel</Button>
            <Button onClick={handleCreateEmployee} disabled={isSubmitting} className="bg-emerald-600 hover:bg-emerald-500">
               {isSubmitting ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <Save className="w-4 h-4 mr-2" />}
               Create Employee
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatsCard 
          title="Total Staff" 
          value={team.length.toString()} 
          icon={Users} 
          subtitle="Registered employees" 
        />
        <StatsCard 
          title="Currently In" 
          value={currentlyIn.toString()} 
          icon={UserCheck} 
          subtitle="Active sessions" 
          variant={currentlyIn > 0 ? "success" : "default"}
        />
        <StatsCard 
           title="Managers"
           value={team.filter(m => m.role === 'manager').length.toString()}
           icon={Users}
           subtitle="Supervisors"
        />
        <StatsCard 
           title="Cashiers"
           value={team.filter(m => m.role === 'cashier').length.toString()}
           icon={Users}
           subtitle="Point of Sale"
        />
      </div>

      <Tabs defaultValue="list" className="w-full">
        <TabsList>
          <TabsTrigger value="list">All Staff</TabsTrigger>
          <TabsTrigger value="shifts">Recent Activity</TabsTrigger>
        </TabsList>
        
        <TabsContent value="list" className="space-y-4">
             <div className="flex items-center justify-between">
                <Input 
                   placeholder="Search employees..." 
                   value={searchQuery}
                   onChange={e => setSearchQuery(e.target.value)}
                   className="max-w-xs"
                />
             </div>
             
             <div className="rounded-md border border-border/40">
               <Table>
                 <TableHeader>
                   <TableRow>
                     <TableHead>Name</TableHead>
                     <TableHead>Department</TableHead>
                     <TableHead>Role</TableHead>
                     <TableHead>Status</TableHead>
                     <TableHead>Last Clock In</TableHead>
                     <TableHead className="text-right">Actions</TableHead>
                   </TableRow>
                 </TableHeader>
                 <TableBody>
                   {filteredTeam.map((member) => (
                     <TableRow key={member.employee_id} className={member.status !== 'active' ? "opacity-50 bg-muted/20" : ""}>
                       <TableCell className="font-medium">
                          {member.first_name} {member.last_name}
                          <div className="text-[10px] text-muted-foreground">{member.email || "No email"}</div>
                       </TableCell>
                       <TableCell>
                         {member.department_name ? (
                           <Badge variant="secondary" className="font-normal">
                             <Building className="w-3 h-3 mr-1 opacity-70" />
                             {member.department_name}
                           </Badge>
                         ) : (
                           <span className="text-xs text-muted-foreground italic">None</span>
                         )}
                       </TableCell>
                       <TableCell>
                         <Badge variant="outline" className="capitalize">{member.role}</Badge>
                       </TableCell>
                       <TableCell>
                         <div className="flex items-center gap-2">
                           {member.currently_clocked_in && <Badge className="bg-emerald-500 text-white hover:bg-emerald-600">On Shift</Badge>}
                           {member.status !== 'active' && <Badge variant="destructive">Inactive</Badge>}
                           {member.status === 'active' && !member.currently_clocked_in && <span className="text-xs text-muted-foreground">Off Duty</span>}
                         </div>
                       </TableCell>
                       <TableCell className="text-muted-foreground text-sm">
                          {member.last_clock_in ? format(new Date(member.last_clock_in), "MMM d, h:mm a") : "Never"}
                       </TableCell>
                       <TableCell className="text-right">
                         <DropdownMenu>
                           <DropdownMenuTrigger asChild>
                             <Button variant="ghost" className="h-8 w-8 p-0">
                               <MoreHorizontal className="h-4 w-4" />
                             </Button>
                           </DropdownMenuTrigger>
                           <DropdownMenuContent align="end">
                             <DropdownMenuLabel>Actions</DropdownMenuLabel>
                             <DropdownMenuItem onClick={() => navigator.clipboard.writeText(member.first_name)}>
                               Copy Name
                             </DropdownMenuItem>
                             <DropdownMenuSeparator />
                             <DropdownMenuItem onClick={() => toggleStatus(member.employee_id, member.status)}>
                               {member.status === 'active' ? "Deactivate User" : "Activate User"}
                             </DropdownMenuItem>
                           </DropdownMenuContent>
                         </DropdownMenu>
                       </TableCell>
                     </TableRow>
                   ))}
                 </TableBody>
               </Table>
             </div>
        </TabsContent>

        <TabsContent value="shifts">
           {/* Reusing existing Recent Shifts Table logic */}
           <Card className="border-border/40 shadow-none">
             <CardContent className="p-0">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Employee</TableHead>
                      <TableHead>Clock In</TableHead>
                      <TableHead>Clock Out</TableHead>
                      <TableHead className="text-right">Hours</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {recentShifts.map((shift) => (
                      <TableRow key={shift.time_entry_id}>
                        <TableCell>
                          <span className="font-medium">{shift.employee_name}</span>
                          <span className="ml-2 text-xs text-muted-foreground capitalize">({shift.role})</span>
                        </TableCell>
                        <TableCell>{format(new Date(shift.clock_in), "MMM d, HH:mm")}</TableCell>
                        <TableCell>
                          {shift.clock_out ? format(new Date(shift.clock_out), "HH:mm") : <span className="text-emerald-500 font-bold text-xs">ACTIVE</span>}
                        </TableCell>
                        <TableCell className="text-right font-mono">
                          {shift.total_hours ? shift.total_hours.toFixed(2) : "-"}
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

function StatsCard({ title, value, icon: Icon, subtitle, variant = "default" }: any) {
  return (
    <Card className="border-border/40 bg-card/40 backdrop-blur-sm">
      <CardHeader className="flex flex-row items-center justify-between pb-2">
        <CardTitle className="text-sm font-medium text-muted-foreground uppercase tracking-widest">{title}</CardTitle>
        <Icon className={`w-4 h-4 ${variant === "success" ? "text-emerald-500" : "text-muted-foreground"}`} />
      </CardHeader>
      <CardContent>
        <div className="text-3xl font-black tracking-tighter">{value}</div>
        <p className="text-[10px] text-muted-foreground pt-1 font-bold whitespace-nowrap">{subtitle}</p>
      </CardContent>
    </Card>
  );
}

function NotificationItem({ title, time, warning }: any) {
  return (
    <div className={`p-3 rounded-xl border ${warning ? 'bg-amber-500/5 border-amber-500/20' : 'bg-muted/20 border-border/40'} flex justify-between items-center`}>
      <div className="flex flex-col">
        <span className={`text-xs font-bold ${warning ? 'text-amber-500' : ''}`}>{title}</span>
        <span className="text-[10px] text-muted-foreground">{time}</span>
      </div>
      {warning && <Clock className="w-3 h-3 text-amber-500" />}
    </div>
  );
}
