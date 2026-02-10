"use client";

import { useState, useEffect } from "react";
import { 
  FileSearch, 
  User, 
  Activity, 
  Search,
  Filter,
  ArrowUpDown,
  Calendar,
  Eye,
  Loader2,
  Clock,
  Database
} from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { 
  Table, 
  TableBody, 
  TableCell, 
  TableHead, 
  TableHeader, 
  TableRow 
} from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { select } from "@/lib/database";
import { format } from "date-fns";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

interface AuditEntry {
  audit_id: number;
  username: string;
  action_type: string;
  table_name: string;
  record_id: number;
  old_values: string;
  new_values: string;
  ip_address: string;
  timestamp: string;
}

export default function AuditLogsPage() {
  const [logs, setLogs] = useState<AuditEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [selectedLog, setSelectedLog] = useState<AuditEntry | null>(null);

  const fetchLogs = async () => {
    try {
      setLoading(true);
      const data = await select<any>(`
        SELECT a.*, u.username
        FROM audit_log a
        LEFT JOIN users u ON a.user_id = u.user_id
        ORDER BY a.timestamp DESC
        LIMIT 200
      `);
      setLogs(data);
    } catch (error) {
      console.error("Failed to fetch audit logs:", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLogs();
  }, []);

  const filteredLogs = logs.filter(log => 
    log.action_type.toLowerCase().includes(search.toLowerCase()) ||
    log.table_name?.toLowerCase().includes(search.toLowerCase()) ||
    log.username?.toLowerCase().includes(search.toLowerCase()) ||
    log.record_id?.toString().includes(search)
  );

  const getActionBadge = (action: string) => {
    switch (action.toLowerCase()) {
      case 'create': return <Badge className="bg-emerald-500/10 text-emerald-500 border-none">CREATE</Badge>;
      case 'update': return <Badge className="bg-blue-500/10 text-blue-500 border-none">UPDATE</Badge>;
      case 'delete': return <Badge variant="destructive" className="bg-rose-500/10 text-rose-500 border-none">DELETE</Badge>;
      case 'login': return <Badge className="bg-amber-500/10 text-amber-500 border-none">LOGIN</Badge>;
      case 'logout': return <Badge className="bg-slate-500/10 text-slate-500 border-none">LOGOUT</Badge>;
      default: return <Badge variant="outline">{action.toUpperCase()}</Badge>;
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-2 duration-500">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">System Audit Logs</h1>
          <p className="text-muted-foreground">Monitor system activity and compliance</p>
        </div>
        
        <div className="flex items-center gap-2">
           <div className="relative w-72">
             <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
             <Input 
               placeholder="Search logs..." 
               className="pl-9 bg-card border-border/40 focus:ring-emerald-500/20"
               value={search}
               onChange={(e) => setSearch(e.target.value)}
             />
           </div>
           <Button variant="outline" size="icon" onClick={fetchLogs} className="border-border/40">
             <Clock className="w-4 h-4" />
           </Button>
        </div>
      </div>

      <Card className="bg-card/50 border-border/40 shadow-xl backdrop-blur-sm overflow-hidden">
        <CardContent className="p-0">
          <Table>
            <TableHeader className="bg-muted/30">
              <TableRow>
                <TableHead className="w-[180px]">Timestamp</TableHead>
                <TableHead>User</TableHead>
                <TableHead>Action</TableHead>
                <TableHead>Target</TableHead>
                <TableHead className="text-right">ID</TableHead>
                <TableHead className="text-right">Details</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={6} className="h-64 text-center">
                    <Loader2 className="w-8 h-8 animate-spin text-emerald-500 mx-auto" />
                  </TableCell>
                </TableRow>
              ) : filteredLogs.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="h-64 text-center text-muted-foreground">
                    No activity logs found.
                  </TableCell>
                </TableRow>
              ) : (
                filteredLogs.map((log) => (
                  <TableRow key={log.audit_id} className="group hover:bg-emerald-500/5 transition-colors">
                    <TableCell className="text-xs font-mono text-muted-foreground">
                      {format(new Date(log.timestamp), "MMM d, HH:mm:ss")}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <div className="w-6 h-6 rounded-full bg-emerald-500/20 flex items-center justify-center text-[10px] font-bold text-emerald-500">
                          {log.username?.charAt(0).toUpperCase() || 'S'}
                        </div>
                        <span className="text-sm font-medium">{log.username || "System"}</span>
                      </div>
                    </TableCell>
                    <TableCell>{getActionBadge(log.action_type)}</TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <Database className="w-3 h-3 text-muted-foreground" />
                        <span className="text-xs uppercase tracking-tight font-bold opacity-70">{log.table_name || "-"}</span>
                      </div>
                    </TableCell>
                    <TableCell className="text-right text-xs font-mono">
                      {log.record_id || "-"}
                    </TableCell>
                    <TableCell className="text-right">
                       <Button 
                         variant="ghost" 
                         size="icon" 
                         className="h-8 w-8 opacity-0 group-hover:opacity-100 transition-opacity"
                         onClick={() => setSelectedLog(log)}
                       >
                         <Eye className="w-4 h-4 text-emerald-500" />
                       </Button>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Log Details Dialog */}
      <Dialog open={!!selectedLog} onOpenChange={() => setSelectedLog(null)}>
        <DialogContent className="max-w-2xl bg-card border-border/40">
          <DialogHeader>
            <DialogTitle>Audit Entry Details</DialogTitle>
            <DialogDescription>
               Detailed state change for {selectedLog?.table_name} record #{selectedLog?.record_id}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="bg-muted/20 p-3 rounded-lg border border-border/10">
                <div className="text-[10px] uppercase font-bold text-muted-foreground mb-1">Old Values</div>
                <pre className="text-xs font-mono overflow-auto max-h-40 whitespace-pre-wrap">
                  {selectedLog?.old_values ? JSON.stringify(JSON.parse(selectedLog.old_values), null, 2) : "No previous state"}
                </pre>
              </div>
              <div className="bg-emerald-500/5 p-3 rounded-lg border border-emerald-500/10">
                <div className="text-[10px] uppercase font-bold text-emerald-500 mb-1">New Values</div>
                <pre className="text-xs font-mono overflow-auto max-h-40 whitespace-pre-wrap">
                  {selectedLog?.new_values ? JSON.stringify(JSON.parse(selectedLog.new_values), null, 2) : "No changes recorded"}
                </pre>
              </div>
            </div>
            <div className="flex justify-between items-center text-[10px] text-muted-foreground px-1">
               <span>IP Address: {selectedLog?.ip_address || "Local"}</span>
               <span>Audit ID: {selectedLog?.audit_id}</span>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
