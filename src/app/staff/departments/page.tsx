"use client";

import { useEffect, useState } from "react";
import { select, execute } from "@/lib/database";
import { toast } from "sonner";
import { 
  Loader2, 
  Plus, 
  Search, 
  MoreVertical, 
  Pencil, 
  Trash2, 
  Building,
  Users,
  Briefcase
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

interface Department {
  department_id: number;
  department_code: string;
  name: string;
  description: string;
  manager_id: number | null;
  manager_name: string | null;
  parent_department_id: number | null;
  employee_count: number;
}

interface Employee {
  employee_id: number;
  first_name: string;
  last_name: string;
  full_name: string;
}

export default function DepartmentsPage() {
  const [loading, setLoading] = useState(true);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingDept, setEditingDept] = useState<Department | null>(null);

  const [formData, setFormData] = useState({
    department_code: "",
    name: "",
    description: "",
    manager_id: "none",
    parent_department_id: "none",
  });

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    setLoading(true);
    try {
      const emps = await select<Employee>("SELECT employee_id, first_name, last_name, first_name || ' ' || last_name as full_name FROM employees");
      setEmployees(emps);

      const depts = await select<Department>(`
        SELECT 
          d.*, 
          e.first_name || ' ' || e.last_name as manager_name,
          (SELECT COUNT(*) FROM employees WHERE department_id = d.department_id) as employee_count
        FROM departments d
        LEFT JOIN employees e ON d.manager_id = e.employee_id
        ORDER BY d.name
      `);
      setDepartments(depts);
    } catch (error) {
      console.error("Failed to fetch departments:", error);
      toast.error("Failed to load departments");
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.department_code || !formData.name) {
      toast.error("Please fill in required fields");
      return;
    }

    try {
      if (editingDept) {
        await execute(
          `UPDATE departments SET 
            department_code = ?, 
            name = ?, 
            description = ?, 
            manager_id = ?, 
            parent_department_id = ?,
            updated_at = CURRENT_TIMESTAMP
          WHERE department_id = ?`,
          [
            formData.department_code,
            formData.name,
            formData.description,
            formData.manager_id === "none" ? null : parseInt(formData.manager_id),
            formData.parent_department_id === "none" ? null : parseInt(formData.parent_department_id),
            editingDept.department_id
          ]
        );
        toast.success("Department updated");
      } else {
        await execute(
          `INSERT INTO departments (
            organization_id, department_code, name, description, manager_id, parent_department_id
          ) VALUES (?, ?, ?, ?, ?, ?)`,
          [
            1, // organization_id
            formData.department_code,
            formData.name,
            formData.description,
            formData.manager_id === "none" ? null : parseInt(formData.manager_id),
            formData.parent_department_id === "none" ? null : parseInt(formData.parent_department_id)
          ]
        );
        toast.success("Department created");
      }

      setIsDialogOpen(false);
      resetForm();
      fetchData();
    } catch (error) {
      console.error("Failed to save department:", error);
      toast.error("Failed to save department");
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm("Are you sure? This may affect employees in this department.")) return;
    try {
      await execute("DELETE FROM departments WHERE department_id = ?", [id]);
      toast.success("Department deleted");
      fetchData();
    } catch (error) {
      toast.error("Failed to delete department");
    }
  };

  const resetForm = () => {
    setFormData({
      department_code: "",
      name: "",
      description: "",
      manager_id: "none",
      parent_department_id: "none",
    });
    setEditingDept(null);
  };

  const handleEdit = (dept: Department) => {
    setEditingDept(dept);
    setFormData({
      department_code: dept.department_code,
      name: dept.name,
      description: dept.description || "",
      manager_id: dept.manager_id?.toString() || "none",
      parent_department_id: dept.parent_department_id?.toString() || "none",
    });
    setIsDialogOpen(true);
  };

  const filteredDepts = departments.filter(d => 
    d.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    d.department_code.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="p-8 space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Departments</h1>
          <p className="text-muted-foreground">Manage organizational units and department structures.</p>
        </div>
        <Dialog open={isDialogOpen} onOpenChange={(open) => {
          setIsDialogOpen(open);
          if (!open) resetForm();
        }}>
          <DialogTrigger asChild>
            <Button className="bg-emerald-600 hover:bg-emerald-700">
              <Plus className="w-4 h-4 mr-2" />
              Add Department
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-[450px]">
            <DialogHeader>
              <DialogTitle>{editingDept ? "Edit Department" : "Add Department"}</DialogTitle>
              <DialogDescription>
                Create a new organizational department.
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={handleSubmit} className="space-y-4 py-4">
              <div className="space-y-2">
                <Label htmlFor="dept_code">Department Code</Label>
                <Input 
                  id="dept_code" 
                  placeholder="e.g. IT-01" 
                  value={formData.department_code}
                  onChange={e => setFormData({...formData, department_code: e.target.value})}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="name">Department Name</Label>
                <Input 
                  id="name" 
                  placeholder="e.g. Information Technology" 
                  value={formData.name}
                  onChange={e => setFormData({...formData, name: e.target.value})}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="manager">Department Manager</Label>
                <Select 
                  value={formData.manager_id} 
                  onValueChange={v => setFormData({...formData, manager_id: v})}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select Manager" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">None</SelectItem>
                    {employees.map(e => (
                      <SelectItem key={e.employee_id} value={e.employee_id.toString()}>
                        {e.full_name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="parent">Parent Department</Label>
                <Select 
                  value={formData.parent_department_id} 
                  onValueChange={v => setFormData({...formData, parent_department_id: v})}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="None" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">None (Primary)</SelectItem>
                    {departments.filter(d => d.department_id !== editingDept?.department_id).map(d => (
                      <SelectItem key={d.department_id} value={d.department_id.toString()}>
                        {d.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="description">Description (Optional)</Label>
                <Input 
                  id="description" 
                  value={formData.description}
                  onChange={e => setFormData({...formData, description: e.target.value})}
                />
              </div>
              <DialogFooter className="pt-4">
                <Button type="button" variant="outline" onClick={() => setIsDialogOpen(false)}>Cancel</Button>
                <Button type="submit" className="bg-emerald-600 hover:bg-emerald-700">
                  {editingDept ? "Save Changes" : "Create Department"}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <CardTitle className="text-lg font-medium">Department List</CardTitle>
            <div className="relative">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                type="search"
                placeholder="Search departments..."
                className="pl-8 w-[250px] h-9"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="rounded-md border">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/50">
                  <TableHead className="w-[120px]">Code</TableHead>
                  <TableHead>Department Name</TableHead>
                  <TableHead>Manager</TableHead>
                  <TableHead className="text-center">Staff Count</TableHead>
                  <TableHead className="w-[80px]"></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  <TableRow>
                    <TableCell colSpan={5} className="h-24 text-center">
                      <div className="flex items-center justify-center">
                        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                      </div>
                    </TableCell>
                  </TableRow>
                ) : filteredDepts.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={5} className="h-24 text-center text-muted-foreground">
                      No departments found.
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredDepts.map((branch) => (
                    <TableRow key={branch.department_id} className="group hover:bg-muted/30">
                      <TableCell className="font-mono text-sm">{branch.department_code}</TableCell>
                      <TableCell className="font-medium">{branch.name}</TableCell>
                      <TableCell>
                        {branch.manager_name ? (
                          <div className="flex items-center gap-2">
                            <div className="w-6 h-6 rounded-full bg-slate-100 flex items-center justify-center text-[10px] font-bold">
                              {branch.manager_name.split(' ').map(n=>n[0]).join('')}
                            </div>
                            {branch.manager_name}
                          </div>
                        ) : (
                          <span className="text-muted-foreground text-sm italic">Not assigned</span>
                        )}
                      </TableCell>
                      <TableCell className="text-center">
                        <div className="flex items-center justify-center gap-1.5">
                          <Users className="w-3.5 h-3.5 text-muted-foreground" />
                          {branch.employee_count}
                        </div>
                      </TableCell>
                      <TableCell>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon" className="h-8 w-8 opacity-0 group-hover:opacity-100">
                              <MoreVertical className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem onClick={() => handleEdit(branch)}>
                              <Pencil className="mr-2 h-4 w-4" />
                              Edit
                            </DropdownMenuItem>
                            <DropdownMenuItem className="text-red-600" onClick={() => handleDelete(branch.department_id)}>
                              <Trash2 className="mr-2 h-4 w-4" />
                              Delete
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
