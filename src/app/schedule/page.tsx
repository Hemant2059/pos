"use client";

import { useState, useEffect, useCallback } from "react";
import { Calendar, Clock, MapPin, Tag, Loader2, ChevronRight } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useAuthStore } from "@/store/auth-store";
import { select } from "@/lib/database";
import { format, isToday, isTomorrow, parseISO } from "date-fns";

interface Schedule {
  schedule_id: number;
  shift_start: string;
  shift_end: string;
  shift_type: string;
  status: string;
  store_name: string;
}

export default function SchedulePage() {
  const { user } = useAuthStore();
  const [schedules, setSchedules] = useState<Schedule[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchSchedules = useCallback(async () => {
    if (!user?.employee_id) return;
    try {
      setLoading(true);
      const data = await select<Schedule>(
        `SELECT 
           es.schedule_id, 
           (es.shift_date || 'T' || es.start_time) as shift_start, 
           (es.shift_date || 'T' || es.end_time) as shift_end, 
           COALESCE(es.position, 'Standard') as shift_type, 
           'Scheduled' as status, 
           s.name as store_name 
         FROM employee_schedules es
         JOIN stores s ON es.store_id = s.store_id
         WHERE es.employee_id = ? 
           AND datetime(es.shift_date || ' ' || es.end_time) >= datetime('now')
         ORDER BY es.shift_date ASC, es.start_time ASC`,
        [user.employee_id]
      );
      setSchedules(data);
    } catch (error) {
      console.error("Failed to fetch schedules:", error);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    fetchSchedules();
  }, [fetchSchedules]);

  const getDayLabel = (date: string) => {
    const d = parseISO(date);
    if (isToday(d)) return "Today";
    if (isTomorrow(d)) return "Tomorrow";
    return format(d, "EEEE, MMM d");
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">My Schedule</h1>
        <p className="text-muted-foreground font-medium">Your upcoming shifts and assignments.</p>
      </div>

      {loading ? (
        <div className="flex flex-col items-center justify-center py-20">
          <Loader2 className="w-10 h-10 animate-spin text-emerald-500 mb-4" />
          <p className="text-muted-foreground animate-pulse uppercase tracking-[0.2em] text-xs font-bold">Retrieving Shifts</p>
        </div>
      ) : schedules.length === 0 ? (
        <Card className="bg-muted/10 border-dashed border-border/60 py-12">
          <CardContent className="flex flex-col items-center text-center">
            <Calendar className="w-12 h-12 text-muted-foreground/30 mb-4" />
            <h3 className="text-lg font-semibold">No Upcoming Shifts</h3>
            <p className="text-muted-foreground max-w-sm mx-auto mt-2">
              You don&rsquo;t have any shifts assigned for the upcoming days. Contact your manager if you believe this is an error.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="lg:col-span-2 space-y-4">
            <h2 className="text-sm font-bold uppercase tracking-widest text-muted-foreground/60 px-1">Upcoming Roster</h2>
            {schedules.map((shift) => (
              <Card key={shift.schedule_id} className="bg-card/40 border-border/40 hover:border-emerald-500/30 transition-all overflow-hidden group">
                <div className="flex">
                  <div className="w-2 bg-emerald-500 group-hover:bg-emerald-400 transition-colors" />
                  <CardContent className="p-6 flex-1">
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                      <div className="space-y-3">
                        <div className="flex items-center space-x-2">
                          <Badge variant="outline" className="bg-emerald-500/10 text-emerald-500 border-none px-2 rounded-sm capitalize">
                            {getDayLabel(shift.shift_start)}
                          </Badge>
                          <Badge variant="secondary" className="bg-muted/50 text-[10px] uppercase font-bold tracking-tighter">
                            {shift.shift_type}
                          </Badge>
                        </div>
                        <div className="flex flex-col">
                          <span className="text-2xl font-bold tracking-tight">
                            {format(parseISO(shift.shift_start), "h:mm a")} - {format(parseISO(shift.shift_end), "h:mm a")}
                          </span>
                          <div className="flex items-center text-muted-foreground mt-1 text-sm font-medium">
                            <MapPin className="w-3 h-3 mr-1" />
                            {shift.store_name}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center space-x-4">
                        <div className="text-right hidden md:block">
                          <p className="text-[10px] uppercase font-bold text-muted-foreground tracking-widest mb-1">Status</p>
                          <span className="text-xs font-bold capitalize text-emerald-500/80">{shift.status}</span>
                        </div>
                        <ChevronRight className="w-5 h-5 text-muted-foreground/30 group-hover:text-emerald-500 transition-colors" />
                      </div>
                    </div>
                  </CardContent>
                </div>
              </Card>
            ))}
          </div>

          <div className="space-y-6">
            <Card className="bg-linear-to-br from-emerald-500 to-cyan-600 border-none text-white overflow-hidden relative">
              <div className="absolute top-0 right-0 p-8 opacity-10">
                <Clock className="w-32 h-32" />
              </div>
              <CardHeader>
                <CardTitle className="text-lg font-bold">Next Shift</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="text-3xl font-black tracking-tighter">
                  {format(parseISO(schedules[0].shift_start), "EEE, MMM d")}
                </div>
                <div className="flex items-center text-emerald-50/80 font-medium">
                  <Clock className="w-4 h-4 mr-2" />
                  {format(parseISO(schedules[0].shift_start), "h:mm a")}
                </div>
                <div className="pt-2">
                  <Badge className="bg-white/20 hover:bg-white/30 text-white border-none backdrop-blur-md">
                    Standard 8h Shift
                  </Badge>
                </div>
              </CardContent>
            </Card>

            <Card className="bg-card/40 border-border/40">
              <CardHeader>
                <CardTitle className="text-sm font-bold uppercase tracking-widest text-muted-foreground">Stats</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex justify-between items-center px-1">
                  <span className="text-sm text-muted-foreground">Shifts this week</span>
                  <span className="font-bold">{schedules.filter(s => isToday(parseISO(s.shift_start)) || parseISO(s.shift_start) > new Date()).length}</span>
                </div>
                <div className="flex justify-between items-center px-1">
                  <span className="text-sm text-muted-foreground">Hours scheduled</span>
                  <span className="font-bold">40.0</span>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      )}
    </div>
  );
}
