"use client";

import { useState, useEffect, useCallback } from "react";
import { Bell, Mail, Smartphone, AlertCircle, CheckCircle2, Loader2, Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { select, execute } from "@/lib/database";
import { toast } from "sonner";
import { format } from "date-fns";

interface NotificationTemplate {
    template_id: number;
    template_name: string;
    template_type: string;
    event_trigger: string;
    subject: string;
    body_template: string;
    is_active: number;
}

interface NotificationLog {
    log_id: number;
    recipient_type: string;
    recipient_email: string;
    notification_type: string;
    subject: string;
    status: string;
    created_at: string;
}

export default function NotificationsPage() {
    const [templates, setTemplates] = useState<NotificationTemplate[]>([]);
    const [logs, setLogs] = useState<NotificationLog[]>([]);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    
    // Edit State
    const [selectedTemplate, setSelectedTemplate] = useState<NotificationTemplate | null>(null);

    const fetchData = useCallback(async () => {
        try {
            setLoading(true);
            const tmpl = await select<NotificationTemplate>("SELECT * FROM notification_templates ORDER BY template_name");
            setTemplates(tmpl);

            const lg = await select<NotificationLog>(`
                SELECT log_id, recipient_type, recipient_email, notification_type, subject, status, created_at
                FROM notification_logs 
                ORDER BY created_at DESC LIMIT 50
            `);
            setLogs(lg);

            // Seed if empty
            if (tmpl.length === 0) {
                 await execute(`
                    INSERT INTO notification_templates (template_code, template_name, template_type, event_trigger, subject, body_template, organization_id)
                    VALUES 
                    ('ORDER_CONFIRM_EMAIL', 'Order Confirmation', 'email', 'order_placed', 'Order Confirmation #{order_number}', 'Thank you for your order! Your order #{order_number} has been received.', 1),
                    ('WELCOME_EMAIL', 'Welcome Email', 'email', 'user_signup', 'Welcome to RetailPOS', 'Welcome {first_name}, thanks for joining us!', 1)
                 `);
                 const seeded = await select<NotificationTemplate>("SELECT * FROM notification_templates");
                 setTemplates(seeded);
            }

        } catch (error) {
            console.error("Failed to load notifications:", error);
            toast.error("Failed to load notifications");
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchData();
    }, [fetchData]);

    const handleSaveTemplate = async () => {
        if (!selectedTemplate) return;
        setSaving(true);
        try {
            await execute(`
                UPDATE notification_templates 
                SET subject = ?, body_template = ?, is_active = ?
                WHERE template_id = ?
            `, [
                selectedTemplate.subject,
                selectedTemplate.body_template,
                selectedTemplate.is_active,
                selectedTemplate.template_id
            ]);
            toast.success("Template updated successfully");
            fetchData();
        } catch (error) {
            toast.error("Failed to update template");
        } finally {
            setSaving(false);
        }
    };

    return (
        <div className="space-y-6">
             <div>
                <h1 className="text-3xl font-bold tracking-tight">Notifications</h1>
                <p className="text-muted-foreground">Manage email/SMS templates and view logs.</p>
            </div>

            <Tabs defaultValue="templates" className="w-full">
                <TabsList>
                    <TabsTrigger value="templates">Templates</TabsTrigger>
                    <TabsTrigger value="logs">History Logs</TabsTrigger>
                </TabsList>

                <TabsContent value="templates" className="space-y-4 py-4">
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                        <div className="md:col-span-1 space-y-4">
                            {templates.map(t => (
                                <Card 
                                    key={t.template_id} 
                                    className={`cursor-pointer transition-all hover:bg-accent ${selectedTemplate?.template_id === t.template_id ? 'border-emerald-500 bg-emerald-500/5' : ''}`}
                                    onClick={() => setSelectedTemplate(t)}
                                >
                                    <CardHeader className="p-4">
                                        <div className="flex justify-between items-start">
                                            <CardTitle className="text-sm font-medium">{t.template_name}</CardTitle>
                                            {t.template_type === 'email' ? <Mail className="w-4 h-4 text-muted-foreground" /> : <Smartphone className="w-4 h-4 text-muted-foreground" />}
                                        </div>
                                        <CardDescription className="text-xs">{t.event_trigger}</CardDescription>
                                    </CardHeader>
                                </Card>
                            ))}
                        </div>

                        <div className="md:col-span-2">
                            {selectedTemplate ? (
                                <Card>
                                    <CardHeader>
                                        <CardTitle className="flex justify-between items-center">
                                            Edit Template
                                            <Badge variant={selectedTemplate.is_active ? 'default' : 'secondary'}>
                                                {selectedTemplate.is_active ? 'Active' : 'Inactive'}
                                            </Badge>
                                        </CardTitle>
                                        <CardDescription>
                                            Customize the content sent to users. Variables available: {'{name}'}, {'{order_number}'}.
                                        </CardDescription>
                                    </CardHeader>
                                    <CardContent className="space-y-4">
                                        <div className="space-y-2">
                                            <Label>Subject Line</Label>
                                            <Input value={selectedTemplate.subject} onChange={e => setSelectedTemplate({...selectedTemplate, subject: e.target.value})} />
                                        </div>
                                        <div className="space-y-2">
                                            <Label>Body Content</Label>
                                            <Textarea 
                                                className="min-h-[200px] font-mono text-sm" 
                                                value={selectedTemplate.body_template} 
                                                onChange={e => setSelectedTemplate({...selectedTemplate, body_template: e.target.value})} 
                                            />
                                        </div>
                                        <div className="flex items-center space-x-2">
                                            <Switch 
                                                checked={selectedTemplate.is_active === 1} 
                                                onCheckedChange={c => setSelectedTemplate({...selectedTemplate, is_active: c ? 1 : 0})} 
                                            />
                                            <Label>Enable this notification</Label>
                                        </div>
                                    </CardContent>
                                    <CardFooter className="justify-end">
                                        <Button onClick={handleSaveTemplate} disabled={saving}>
                                            {saving ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <Save className="w-4 h-4 mr-2" />}
                                            Save Changes
                                        </Button>
                                    </CardFooter>
                                </Card>
                            ) : (
                                <div className="h-full flex items-center justify-center border rounded-lg bg-muted/5 text-muted-foreground p-10">
                                    Select a template to edit
                                </div>
                            )}
                        </div>
                    </div>
                </TabsContent>

                <TabsContent value="logs" className="py-4">
                    <Card>
                        <CardHeader>
                            <CardTitle>Delivery Logs</CardTitle>
                            <CardDescription>Recent notifications sent by the system.</CardDescription>
                        </CardHeader>
                        <CardContent>
                            <Table>
                                <TableHeader>
                                    <TableRow>
                                        <TableHead>Time</TableHead>
                                        <TableHead>To</TableHead>
                                        <TableHead>Subject</TableHead>
                                        <TableHead>Type</TableHead>
                                        <TableHead>Status</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {logs.length === 0 ? (
                                        <TableRow>
                                            <TableCell colSpan={5} className="h-24 text-center text-muted-foreground">No logs found.</TableCell>
                                        </TableRow>
                                    ) : logs.map(log => (
                                        <TableRow key={log.log_id}>
                                            <TableCell className="text-xs text-muted-foreground">{format(new Date(log.created_at), "MMM d, HH:mm")}</TableCell>
                                            <TableCell className="font-medium text-xs">{log.recipient_email}</TableCell>
                                            <TableCell className="text-sm">{log.subject}</TableCell>
                                            <TableCell className="capitalize text-xs">{log.notification_type}</TableCell>
                                            <TableCell>
                                                <Badge variant={log.status === 'sent' ? 'default' : 'secondary'} className="text-[10px] uppercase">
                                                    {log.status}
                                                </Badge>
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
