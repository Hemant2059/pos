"use client";

import { useEffect, useState } from "react";
import { useAuthStore } from "@/store/auth-store";
import { useRouter } from "next/navigation";
import { select, execute } from "@/lib/database";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  CardFooter,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { Loader2, User as UserIcon, Shield } from "lucide-react";

export default function AccountPage() {
  const { user, login } = useAuthStore();
  const router = useRouter();
  const [loading, setLoading] = useState(true);

  const [userForm, setUserForm] = useState({
    username: "",
    full_name: "",
    email: "",
  });

  const [empForm, setEmpForm] = useState({
    first_name: "",
    last_name: "",
    phone: "",
    email: "",
  });

  const [pwdForm, setPwdForm] = useState({
    current: "",
    next: "",
    confirm: "",
  });

  const [savingProfile, setSavingProfile] = useState(false);
  const [savingPwd, setSavingPwd] = useState(false);

  useEffect(() => {
    const init = async () => {
      if (!user?.user_id) {
        router.push("/login");
        return;
      }
      // In web preview (non-Tauri), skip DB reads and use store values
      if (typeof globalThis === "undefined" || !(globalThis as any).__TAURI__) {
        setUserForm({
          username: user.username || "",
          full_name: "",
          email: "",
        });
        setLoading(false);
        return;
      }
      try {
        const [u] = await select<any>(
          "SELECT user_id, username, full_name, email, employee_id, password_hash FROM users WHERE user_id = ?",
          [user.user_id],
        );
        if (u) {
          setUserForm({
            username: u.username || "",
            full_name: u.full_name || "",
            email: u.email || "",
          });
          if (u.employee_id) {
            const [e] = await select<any>(
              "SELECT first_name, last_name, phone, email FROM employees WHERE employee_id = ?",
              [u.employee_id],
            );
            if (e) {
              setEmpForm({
                first_name: e.first_name || "",
                last_name: e.last_name || "",
                phone: e.phone || "",
                email: e.email || "",
              });
            }
          }
        }
      } catch (err) {
        toast.error("Failed to load account");
      } finally {
        setLoading(false);
      }
    };
    init();
  }, [user, router]);

  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user?.user_id) return;
    setSavingProfile(true);
    try {
      if (typeof globalThis === "undefined" || !(globalThis as any).__TAURI__) {
        login({ ...user, username: userForm.username });
        toast.success("Profile updated");
        setSavingProfile(false);
        return;
      }
      await execute(
        "UPDATE users SET username = ?, full_name = ?, email = ?, updated_at = CURRENT_TIMESTAMP WHERE user_id = ?",
        [userForm.username, userForm.full_name, userForm.email, user.user_id],
      );
      if (user?.employee_id) {
        await execute(
          "UPDATE employees SET first_name = ?, last_name = ?, phone = ?, email = ?, updated_at = CURRENT_TIMESTAMP WHERE employee_id = ?",
          [
            empForm.first_name,
            empForm.last_name,
            empForm.phone,
            empForm.email,
            user.employee_id,
          ],
        );
      }
      login({ ...user, username: userForm.username }); // keep store in sync
      toast.success("Profile updated");
    } catch (err) {
      toast.error("Failed to update profile");
    } finally {
      setSavingProfile(false);
    }
  };

  const changePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user?.user_id) return;
    if (!pwdForm.next || pwdForm.next.length < 6) {
      toast.error("New password must be at least 6 characters");
      return;
    }
    if (pwdForm.next !== pwdForm.confirm) {
      toast.error("Passwords do not match");
      return;
    }
    setSavingPwd(true);
    try {
      if (typeof globalThis === "undefined" || !(globalThis as any).__TAURI__) {
        toast.success("Password changed");
        setPwdForm({ current: "", next: "", confirm: "" });
        setSavingPwd(false);
        return;
      }
      const [u] = await select<any>(
        "SELECT password_hash FROM users WHERE user_id = ?",
        [user.user_id],
      );
      if (u && u.password_hash !== pwdForm.current) {
        toast.error("Current password is incorrect");
        setSavingPwd(false);
        return;
      }
      await execute(
        "UPDATE users SET password_hash = ?, updated_at = CURRENT_TIMESTAMP WHERE user_id = ?",
        [pwdForm.next, user.user_id],
      );
      toast.success("Password changed");
      setPwdForm({ current: "", next: "", confirm: "" });
    } catch (err) {
      toast.error("Failed to change password");
    } finally {
      setSavingPwd(false);
    }
  };

  if (loading) {
    return (
      <div className="p-8 flex items-center justify-center">
        <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="p-8 space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">My Account</h1>
          <p className="text-muted-foreground">
            Update your personal details and password
          </p>
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <UserIcon className="w-5 h-5" />
              Personal Details
            </CardTitle>
            <CardDescription>
              Update your user profile and contact info
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={saveProfile} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Username</Label>
                  <Input
                    value={userForm.username}
                    onChange={(e) =>
                      setUserForm({ ...userForm, username: e.target.value })
                    }
                  />
                </div>
                <div className="space-y-2">
                  <Label>Full Name</Label>
                  <Input
                    value={userForm.full_name}
                    onChange={(e) =>
                      setUserForm({ ...userForm, full_name: e.target.value })
                    }
                  />
                </div>
              </div>
              <div className="space-y-2">
                <Label>Email</Label>
                <Input
                  type="email"
                  value={userForm.email}
                  onChange={(e) =>
                    setUserForm({ ...userForm, email: e.target.value })
                  }
                />
              </div>
              {user?.employee_id && (
                <>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label>First Name</Label>
                      <Input
                        value={empForm.first_name}
                        onChange={(e) =>
                          setEmpForm({ ...empForm, first_name: e.target.value })
                        }
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Last Name</Label>
                      <Input
                        value={empForm.last_name}
                        onChange={(e) =>
                          setEmpForm({ ...empForm, last_name: e.target.value })
                        }
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label>Phone</Label>
                      <Input
                        value={empForm.phone}
                        onChange={(e) =>
                          setEmpForm({ ...empForm, phone: e.target.value })
                        }
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Work Email</Label>
                      <Input
                        type="email"
                        value={empForm.email}
                        onChange={(e) =>
                          setEmpForm({ ...empForm, email: e.target.value })
                        }
                      />
                    </div>
                  </div>
                </>
              )}
              <CardFooter className="p-0 pt-2">
                <Button
                  type="submit"
                  disabled={savingProfile}
                  className="bg-emerald-600 hover:bg-emerald-700"
                >
                  {savingProfile && (
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  )}
                  Save Changes
                </Button>
              </CardFooter>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Shield className="w-5 h-5" />
              Change Password
            </CardTitle>
            <CardDescription>Update your login password</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={changePassword} className="space-y-4">
              <div className="space-y-2">
                <Label>Current Password</Label>
                <Input
                  type="password"
                  value={pwdForm.current}
                  onChange={(e) =>
                    setPwdForm({ ...pwdForm, current: e.target.value })
                  }
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>New Password</Label>
                  <Input
                    type="password"
                    value={pwdForm.next}
                    onChange={(e) =>
                      setPwdForm({ ...pwdForm, next: e.target.value })
                    }
                  />
                </div>
                <div className="space-y-2">
                  <Label>Confirm Password</Label>
                  <Input
                    type="password"
                    value={pwdForm.confirm}
                    onChange={(e) =>
                      setPwdForm({ ...pwdForm, confirm: e.target.value })
                    }
                  />
                </div>
              </div>
              <CardFooter className="p-0 pt-2">
                <Button
                  type="submit"
                  disabled={savingPwd}
                  className="bg-emerald-600 hover:bg-emerald-700"
                >
                  {savingPwd && (
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  )}
                  Update Password
                </Button>
              </CardFooter>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
