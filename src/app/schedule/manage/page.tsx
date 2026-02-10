"use client";

import { useState, useEffect, useCallback } from "react";
import { format, parseISO, startOfWeek, addDays, isSameDay } from "date-fns";
import { Calendar as CalendarIcon, Clock, Plus, Trash2, User, Building } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {  Table,  TableBody,  TableCell,  TableHead,  TableHeader,  TableRow} from "@/components/ui/table";
import { execute, select } from "@/lib/database";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";

interface Employee {
  employee_id: number;
  first_name: string;
  last_name: string;
}

interface Shift {
  schedule_id: number;
  employee_id: number;
  employee_name: string;
  shift_date: string;
  start_time: string;
  end_time: string;
  position: string;
}

export default function ScheduleManagementPage() {
  const [date, setDate] = useState<Date | undefined>(new Date());
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [shifts, setShifts] = useState<Shift[]>([]);
  const [loading, setLoading] = useState(true);

  // Add Shift Dialog State
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [newShift, setNewShift] = useState({
    employeeId: "",
    date: new Date(),
    startTime: "09:00",
    endTime: "17:00",
    position: "Cashier"
  });

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      // Fetch Employees
      const empData = await select<Employee>("SELECT employee_id, first_name, last_name FROM employees WHERE employment_status = 'active'");
      setEmployees(empData);

      // Fetch Shifts (Future & Recent)
      const shiftData = await select<Shift>(`
        SELECT 
          es.schedule_id, es.employee_id, es.shift_date, es.start_time, es.end_time, es.position,
          (e.first_name || ' ' || e.last_name) as employee_name
        FROM employee_schedules es
        JOIN employees e ON es.employee_id = e.employee_id
        WHERE es.shift_date >= date('now', '-7 days')
        ORDER BY es.shift_date ASC, es.start_time ASC
      `);
      setShifts(shiftData);
    } catch (e) {
      console.error("Fetch error", e);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleCreateShift = async () => {
    if (!newShift.employeeId || !newShift.date) return;

    try {
      const formattedDate = format(newShift.date, "yyyy-MM-dd");
      
      await execute(
        `INSERT INTO employee_schedules (employee_id, store_id, shift_date, start_time, end_time, position)
         VALUES (?, 1, ?, ?, ?, ?)`,
        [newShift.employeeId, formattedDate, newShift.startTime, newShift.endTime, newShift.position]
      );
      
      toast.success("Shift added successfully");
      setIsAddOpen(false);
      fetchData();
    } catch (e) {
      console.error("Create shift error", e);
      toast.error("Failed to create shift");
    }
  };

  const handleDeleteShift = async (id: number) => {
    try {
      await execute("DELETE FROM employee_schedules WHERE schedule_id = ?", [id]);
      toast.success("Shift removed");
      fetchData();
    } catch (e) {
      toast.error("Failed to delete shift");
    }
  };

  // Filter shifts for selected date
  const selectedDateShifts = shifts.filter(s => 
    date && s.shift_date === format(date, "yyyy-MM-dd")
  );

  return (
    <div className="space-y-8">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Duty Roster Logic</h1>
          <p className="text-muted-foreground">Manage employee shifts and weekly schedules.</p>
        </div>
        <Button onClick={() => setIsAddOpen(true)} className="bg-emerald-600 hover:bg-emerald-500">
          <Plus className="w-4 h-4 mr-2" />
          Add Shift
        </Button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Calendar View */}
        <div className="lg:col-span-1">
          <Card className="border-border/40">
             <CardContent className="p-4">
               <Calendar
                 mode="single"
                 selected={date}
                 onSelect={setDate}
                 className="rounded-md border-0"
               />
             </CardContent>
          </Card>
          
          <div className="mt-4 space-y-2">
             <h3 className="text-sm font-bold uppercase tracking-widest text-muted-foreground">Quick Stats</h3>
             <Card className="bg-card/40 border-border/40 p-4 flex justify-between items-center">
                <span className="text-sm">Shifts this week</span>
                <span className="font-bold text-lg">{shifts.length}</span>
             </Card>
          </div>
        </div>

        {/* Shift List */}
        <div className="lg:col-span-2">
          <Card className="bg-card/40 border-border/40 min-h-[500px]">
            <CardHeader>
              <CardTitle className="flex items-center space-x-2">
                 <CalendarIcon className="w-5 h-5 text-emerald-500" />
                 <span>{date ? format(date, "EEEE, MMMM d, yyyy") : "Select a date"}</span>
              </CardTitle>
            </CardHeader>
            <CardContent>
              {selectedDateShifts.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-64 text-muted-foreground opacity-60">
                   <Clock className="w-12 h-12 mb-2" />
                   <p>No shifts scheduled for this date.</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {selectedDateShifts.map((shift) => (
                    <div key={shift.schedule_id} className="flex items-center justify-between p-4 rounded-xl border border-border/40 bg-background/40 hover:border-emerald-500/30 transition-colors group">
                       <div className="flex items-center space-x-4">
                          <div className="h-10 w-10 rounded-full bg-emerald-500/10 flex items-center justify-center text-emerald-500 font-bold">
                             {shift.employee_name.charAt(0)}
                          </div>
                          <div>
                             <h4 className="font-bold">{shift.employee_name}</h4>
                             <div className="flex items-center text-xs text-muted-foreground space-x-2">
                                <span className="capitalize">{shift.position}</span>
                                <span>•</span>
                                <span className="font-mono">{shift.start_time} - {shift.end_time}</span>
                             </div>
                          </div>
                       </div>
                       <Button variant="ghost" size="icon" onClick={() => handleDeleteShift(shift.schedule_id)} className="opacity-0 group-hover:opacity-100 text-destructive hover:bg-destructive/10 hover:text-destructive">
                          <Trash2 className="w-4 h-4" />
                       </Button>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      <Dialog open={isAddOpen} onOpenChange={setIsAddOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Schedule New Shift</DialogTitle>
            <DialogDescription>Assign a shift to an employee.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="space-y-2">
              <Label>Employee</Label>
              <Select onValueChange={(v) => setNewShift({...newShift, employeeId: v})}>
                <SelectTrigger>
                  <SelectValue placeholder="Select team member" />
                </SelectTrigger>
                <SelectContent>
                  {employees.map(e => (
                    <SelectItem key={e.employee_id} value={e.employee_id.toString()}>
                      {e.first_name} {e.last_name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            
            <div className="space-y-2">
              <Label>Date</Label>
              <div className="border border-input rounded-md p-2">
                 <Calendar
                    mode="single"
                    selected={newShift.date}
                    onSelect={(d: Date | undefined) => d && setNewShift({...newShift, date: d})}
                    className="rounded-md border-0"
                    initialFocus
                  />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Start Time</Label>
                <Input type="time" value={newShift.startTime} onChange={e => setNewShift({...newShift, startTime: e.target.value})} />
              </div>
              <div className="space-y-2">
                <Label>End Time</Label>
                <Input type="time" value={newShift.endTime} onChange={e => setNewShift({...newShift, endTime: e.target.value})} />
              </div>
            </div>

            <div className="space-y-2">
               <Label>Position</Label>
               <Select value={newShift.position} onValueChange={(v) => setNewShift({...newShift, position: v})}>
                 <SelectTrigger>
                   <SelectValue />
                 </SelectTrigger>
                 <SelectContent>
                   <SelectItem value="Cashier">Cashier</SelectItem>
                   <SelectItem value="Manager">Manager</SelectItem>
                   <SelectItem value="Stock Clerk">Stock Clerk</SelectItem>
                 </SelectContent>
               </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsAddOpen(false)}>Cancel</Button>
            <Button onClick={handleCreateShift} className="bg-emerald-600 hover:bg-emerald-500">Create Shift</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
