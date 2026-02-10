"use client";

import { useState, useEffect, useCallback } from "react";
import { Clock, Calendar, History, Loader2, ArrowLeftRight } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useAuthStore } from "@/store/auth-store";
import { select } from "@/lib/database";
import { format } from "date-fns";

interface ShiftLog {
  time_entry_id: number;
  clock_in: string;
  clock_out: string|null;
  total_hours: number|null;
}

export default function AttendancePage() {
  const { user } = useAuthStore();
  const [logs, setLogs] = useState<ShiftLog[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchLogs = useCallback(async () => {
    if (!user?.employee_id) return;
    try {
      setLoading(true);
      const data = await select<ShiftLog>(
        "SELECT time_entry_id, clock_in, clock_out, total_hours FROM employee_time_clock WHERE employee_id = ? ORDER BY clock_in DESC",
        [user.employee_id]
      );
      setLogs(data);
    } catch (error) {
      console.error("Failed to fetch logs:", error);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    fetchLogs();
  }, [fetchLogs]);

  const totalHours = logs.reduce((acc, log) => acc + (log.total_hours || 0), 0);

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">My Attendance</h1>
          <p className="text-muted-foreground">Review your shift history and hours worked.</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card className="bg-card/50 border-border/40">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Total Sessions</CardTitle>
            <Clock className="w-4 h-4 text-emerald-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{logs.length}</div>
          </CardContent>
        </Card>
        <Card className="bg-card/50 border-border/40">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Lifetime Hours</CardTitle>
            <Calendar className="w-4 h-4 text-cyan-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{totalHours.toFixed(1)} hrs</div>
          </CardContent>
        </Card>
        <Card className="bg-card/50 border-border/40">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Status</CardTitle>
            <History className="w-4 h-4 text-amber-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">Excellent</div>
          </CardContent>
        </Card>
      </div>

      <div className="border border-border/40 rounded-lg overflow-hidden bg-card">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead>Date</TableHead>
              <TableHead>Clock In</TableHead>
              <TableHead>Clock Out</TableHead>
              <TableHead className="text-right">Hours</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              <TableRow>
                <TableCell colSpan={4} className="h-24 text-center">
                  <div className="flex items-center justify-center">
                    <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
                    <span className="ml-2 text-muted-foreground">Loading logs...</span>
                  </div>
                </TableCell>
              </TableRow>
            ) : logs.length === 0 ? (
              <TableRow>
                <TableCell colSpan={4} className="h-24 text-center text-muted-foreground">
                  No attendance records found.
                </TableCell>
              </TableRow>
            ) : (
              logs.map((log) => (
                <TableRow key={log.time_entry_id} className="group hover:bg-muted/30">
                  <TableCell className="font-medium">
                    {format(new Date(log.clock_in), "EEE, MMM d, yyyy")}
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {format(new Date(log.clock_in), "HH:mm:ss")}
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {log.clock_out ? format(new Date(log.clock_out), "HH:mm:ss") : (
                      <span className="text-emerald-500 font-bold animate-pulse">Running...</span>
                    )}
                  </TableCell>
                  <TableCell className="text-right font-bold text-emerald-500">
                    {log.total_hours ? `${log.total_hours.toFixed(2)}` : "-"}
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
