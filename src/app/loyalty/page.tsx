"use client";

import { useState, useEffect, useCallback } from "react";
import { Loader2, Save, Users, Award, Percent, Settings, Gift } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { select, execute } from "@/lib/database";
import { toast } from "sonner";

interface LoyaltyProgram {
  program_id: number;
  program_name: string;
  points_per_dollar: number;
  points_redemption_value: number; // Value in $ of 1 point
  is_active: number;
}

interface LoyaltyMember {
  loyalty_id: number;
  first_name: string;
  last_name: string;
  member_number: string;
  points_balance: number;
  points_earned_lifetime: number;
  status: string;
}

export default function LoyaltyPage() {
  const [program, setProgram] = useState<LoyaltyProgram | null>(null);
  const [members, setMembers] = useState<LoyaltyMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Form State
  const [formData, setFormData] = useState({
    name: "",
    rate: "1",
    value: "0.01",
    active: true
  });

  const fetchData = useCallback(async () => {
    try {
      setLoading(true);
      // Fetch Program (Assume ID 1 or first active)
      const programs = await select<LoyaltyProgram>("SELECT * FROM loyalty_programs LIMIT 1");
      
      if (programs.length > 0) {
        const p = programs[0];
        setProgram(p);
        setFormData({
            name: p.program_name,
            rate: p.points_per_dollar?.toString() || "1",
            value: p.points_redemption_value?.toString() || "0.01",
            active: p.is_active === 1
        });
      } else {
        // Init default if missing
        try {
            // Get the first organization (created during setup)
            const orgs = await select<{organization_id: number}>("SELECT organization_id FROM organizations LIMIT 1");
            
            if (orgs.length === 0) {
                toast.error("No organization found. Please complete setup first.");
                return;
            }
            
            const orgId = orgs[0].organization_id;
            
            // Create Program
            await execute(
                "INSERT INTO loyalty_programs (organization_id, program_name, program_type, points_per_dollar, points_redemption_value) VALUES (?, 'Default Rewards', 'points', 1, 0.01)",
                [orgId]
            );
            
            // Retry fetch once safely
            const retry = await select<LoyaltyProgram>("SELECT * FROM loyalty_programs LIMIT 1");
            if (retry.length > 0) {
                 const p = retry[0];
                 setProgram(p);
                 setFormData({
                    name: p.program_name,
                    rate: p.points_per_dollar?.toString() || "1",
                    value: p.points_redemption_value?.toString() || "0.01",
                    active: p.is_active === 1
                 });
            }
        } catch (initErr) {
            console.error("Failed to init loyalty program:", initErr);
            toast.error("Could not initialize loyalty program. Please check database.");
        }
      }

      // Fetch Members
      const memberData = await select<LoyaltyMember>(`
        SELECT cl.*, c.first_name, c.last_name 
        FROM customer_loyalty cl
        JOIN customers c ON cl.customer_id = c.customer_id
        ORDER BY cl.points_balance DESC
        LIMIT 50
      `);
      setMembers(memberData);

    } catch (error) {
      console.error("Loyalty load failed:", error);
      toast.error("Failed to load loyalty data");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!program) return;
    setSaving(true);
    try {
        await execute(
            "UPDATE loyalty_programs SET program_name = ?, points_per_dollar = ?, points_redemption_value = ?, is_active = ?, updated_at = CURRENT_TIMESTAMP WHERE program_id = ?",
            [formData.name, parseFloat(formData.rate), parseFloat(formData.value), formData.active ? 1 : 0, program.program_id]
        );
        toast.success("Loyalty program updated");
        fetchData();
    } catch (error) {
        toast.error("Failed to save changes");
    } finally {
        setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Loyalty Program</h1>
        <p className="text-muted-foreground">Configure rewards and view member standings.</p>
      </div>

      <Tabs defaultValue="settings" className="w-full">
        <TabsList className="grid w-full grid-cols-2 max-w-[400px]">
          <TabsTrigger value="settings">Program Settings</TabsTrigger>
          <TabsTrigger value="members">Members</TabsTrigger>
        </TabsList>

        <TabsContent value="settings" className="space-y-4 py-4">
           {loading ? (
             <div className="flex h-40 items-center justify-center">
                <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
             </div>
           ) : (
             <div className="grid gap-6 md:grid-cols-2">
                <Card>
                    <CardHeader>
                        <CardTitle className="flex items-center">
                            <Settings className="w-5 h-5 mr-2" />
                            Configuration
                        </CardTitle>
                        <CardDescription>Define how customers earn and redeem points.</CardDescription>
                    </CardHeader>
                    <CardContent>
                        <form onSubmit={handleSave} className="space-y-4">
                            <div className="space-y-2">
                                <Label>Program Name</Label>
                                <Input value={formData.name} onChange={e => setFormData({...formData, name: e.target.value})} />
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <div className="space-y-2">
                                    <Label>Earning Rate</Label>
                                    <div className="relative">
                                        <Award className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                                        <Input className="pl-9" type="number" step="0.1" value={formData.rate} onChange={e => setFormData({...formData, rate: e.target.value})} />
                                    </div>
                                    <p className="text-[10px] text-muted-foreground">Points earned per $1 spent.</p>
                                </div>
                                <div className="space-y-2">
                                    <Label>Redemption Value</Label>
                                    <div className="relative">
                                        <Gift className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                                        <Input className="pl-9" type="number" step="0.001" value={formData.value} onChange={e => setFormData({...formData, value: e.target.value})} />
                                    </div>
                                    <p className="text-[10px] text-muted-foreground">Dollar value of 1 point (e.g. 0.01 = 1¢).</p>
                                </div>
                            </div>
                            <div className="flex items-center space-x-2 pt-2">
                                <Switch checked={formData.active} onCheckedChange={(c) => setFormData({...formData, active: c})} />
                                <Label>Program Active</Label>
                            </div>
                            <Button type="submit" disabled={saving} className="w-full bg-emerald-600 hover:bg-emerald-700">
                                {saving && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                                Save Changes
                            </Button>
                        </form>
                    </CardContent>
                </Card>

                <Card className="bg-muted/10 border-dashed">
                    <CardHeader>
                        <CardTitle>Preview</CardTitle>
                        <CardDescription>How it looks to the customer</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        <div className="p-4 bg-card rounded-lg border shadow-sm">
                            <div className="text-sm font-medium text-muted-foreground">Spend</div>
                            <div className="text-2xl font-bold">$100.00</div>
                            <div className="mt-2 flex items-center text-emerald-500 font-medium text-sm">
                                <Award className="w-4 h-4 mr-1" />
                                Earns {Math.floor(100 * parseFloat(formData.rate || "0"))} Points
                            </div>
                        </div>
                         <div className="p-4 bg-card rounded-lg border shadow-sm">
                            <div className="text-sm font-medium text-muted-foreground">Redeem</div>
                            <div className="text-2xl font-bold">1000 Points</div>
                            <div className="mt-2 flex items-center text-emerald-500 font-medium text-sm">
                                <Gift className="w-4 h-4 mr-1" />
                                Value: ${(1000 * parseFloat(formData.value || "0")).toFixed(2)}
                            </div>
                        </div>
                    </CardContent>
                </Card>
             </div>
           )}
        </TabsContent>

        <TabsContent value="members" className="space-y-4 py-4">
            <Card>
                <CardHeader>
                    <CardTitle>Top Members</CardTitle>
                    <CardDescription>Highest point holders</CardDescription>
                </CardHeader>
                <CardContent className="p-0">
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead>Member</TableHead>
                                <TableHead>ID</TableHead>
                                <TableHead className="text-right">Balance</TableHead>
                                <TableHead className="text-right">Lifetime Earned</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {members.length === 0 ? (
                                <TableRow>
                                    <TableCell colSpan={4} className="h-24 text-center text-muted-foreground">No members found.</TableCell>
                                </TableRow>
                            ) : members.map(m => (
                                <TableRow key={m.loyalty_id}>
                                    <TableCell className="font-medium">{m.first_name} {m.last_name}</TableCell>
                                    <TableCell className="font-mono text-xs text-muted-foreground">{m.member_number}</TableCell>
                                    <TableCell className="text-right">
                                        <Badge variant="secondary" className="font-bold text-emerald-600 bg-emerald-500/10 border-emerald-200/50">
                                            {m.points_balance} pts
                                        </Badge>
                                    </TableCell>
                                    <TableCell className="text-right text-muted-foreground">{m.points_earned_lifetime}</TableCell>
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
