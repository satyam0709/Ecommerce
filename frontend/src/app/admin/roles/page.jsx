"use client";
import { KeyRound, Pencil, Plus, Trash2 } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { PageHeader } from "@/components/admin/PageHeader";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { Select } from "@/components/ui/Select";
import { Switch } from "@/components/ui/Switch";
import { Textarea } from "@/components/ui/Textarea";
import { useToast } from "@/components/ui/Toast";
import { apiDelete, apiGet, apiList, apiPatch, apiPost, errorMessage } from "@/lib/api";
import { titleCase } from "@/lib/format";
import { useAuth } from "@/lib/auth";
const emptyRoleForm = {
  name: "",
  slug: "",
  description: "",
  permissions: [],
  isActive: true,
};
const emptyStaffForm = {
  name: "",
  email: "",
  password: "",
  mobile: "",
  role: "staff",
  roleRef: "",
  permissions: [],
  isActive: true,
  status: "active",
};
const tableHead = "px-4 py-3 font-medium";
const tableCell = "px-4 py-3 align-top";
function isArray(value) {
  return Array.isArray(value);
}
function PermissionPicker({ available, selected, onChange }) {
  const grouped = useMemo(() => {
    const map = new Map();
    for (const permission of available) {
      const moduleName = permission.split(":")[0] ?? "other";
      const list = map.get(moduleName) ?? [];
      list.push(permission);
      map.set(moduleName, list);
    }
    return [...map.entries()].sort(([left], [right]) => left.localeCompare(right));
  }, [available]);
  const toggle = (permission) => {
    onChange(
      selected.includes(permission)
        ? selected.filter((item) => item !== permission)
        : [...selected, permission],
    );
  };
  const toggleGroup = (permissions, enabled) => {
    if (enabled) {
      onChange([...new Set([...selected, ...permissions])]);
    } else {
      const remove = new Set(permissions);
      onChange(selected.filter((item) => !remove.has(item)));
    }
  };
  if (available.length === 0) {
    return <p className="text-body text-muted">No permissions are available for this account.</p>;
  }
  return (
    <div className="max-h-80 space-y-4 overflow-y-auto pr-2">
      {grouped.map(([moduleName, permissions]) => {
        const allChecked = permissions.every((permission) => selected.includes(permission));
        return (
          <div key={moduleName} className="rounded-md border border-line p-3">
            <div className="mb-2 flex items-center justify-between gap-3">
              <p className="text-label-md text-ink">{titleCase(moduleName)}</p>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => toggleGroup(permissions, !allChecked)}
              >
                {allChecked ? "Clear" : "Select all"}
              </Button>
            </div>
            <div className="flex flex-wrap gap-x-4 gap-y-2">
              {permissions.map((permission) => {
                const action = permission.split(":")[1] ?? permission;
                return (
                  <label
                    key={permission}
                    htmlFor={`permission-${permission}`}
                    className="flex cursor-pointer items-center gap-2 rounded-lg border border-line/80 bg-surface px-3 py-2 text-body-sm text-muted transition-colors hover:border-accent/30 hover:bg-accent-soft/30"
                  >
                    <input
                      id={`permission-${permission}`}
                      type="checkbox"
                      checked={selected.includes(permission)}
                      onChange={() => toggle(permission)}
                      className="size-4 shrink-0 text-accent accent-current focus-visible:ring-4 focus-visible:ring-accent/20"
                    />
                    {titleCase(action)}
                  </label>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}
export default function AdminRolesPage() {
  const { toast } = useToast();
  const { user } = useAuth();
  const canManage = user?.role === "superadmin";
  const [available, setAvailable] = useState([]);
  const [roles, setRoles] = useState([]);
  const [staff, setStaff] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshKey, setRefreshKey] = useState(0);
  const [roleModalOpen, setRoleModalOpen] = useState(false);
  const [roleEditing, setRoleEditing] = useState(null);
  const [roleForm, setRoleForm] = useState(emptyRoleForm);
  const [roleSaving, setRoleSaving] = useState(false);
  const [staffModalOpen, setStaffModalOpen] = useState(false);
  const [staffEditing, setStaffEditing] = useState(null);
  const [staffForm, setStaffForm] = useState(emptyStaffForm);
  const [staffSaving, setStaffSaving] = useState(false);
  const [passwordTarget, setPasswordTarget] = useState(null);
  const [password, setPassword] = useState("");
  const [passwordSaving, setPasswordSaving] = useState(false);
  const load = useCallback(async () => {
    await Promise.resolve();
    setLoading(true);
    try {
      const [permissionData, roleResult, staffResult] = await Promise.all([
        apiGet("/users/permissions"),
        apiList("/users/roles?limit=100"),
        apiList("/users/staff?limit=100"),
      ]);
      setAvailable(
        isArray(permissionData.available)
          ? permissionData.available.filter((item) => typeof item === "string")
          : [],
      );
      setRoles(roleResult.items);
      setStaff(staffResult.items);
    } catch (error) {
      toast({
        title: "Could not load roles and staff",
        description: errorMessage(error),
        variant: "error",
      });
    } finally {
      setLoading(false);
    }
  }, [toast]);
  useEffect(() => {
    queueMicrotask(() => void load());
  }, [load, refreshKey]);
  const roleName = (roleRef) => {
    if (!roleRef) {
      return "—";
    }
    return roles.find((role) => String(role._id) === String(roleRef))?.name ?? "Custom role";
  };
  const openRoleCreate = () => {
    setRoleEditing(null);
    setRoleForm(emptyRoleForm);
    setRoleModalOpen(true);
  };
  const openRoleEdit = (role) => {
    setRoleEditing(role);
    setRoleForm({
      name: String(role.name ?? ""),
      slug: String(role.slug ?? ""),
      description: String(role.description ?? ""),
      permissions: Array.isArray(role.permissions)
        ? role.permissions.filter((item) => typeof item === "string")
        : [],
      isActive: role.isActive !== false,
    });
    setRoleModalOpen(true);
  };
  const saveRole = async () => {
    setRoleSaving(true);
    try {
      const payload = {
        name: roleForm.name,
        description: roleForm.description,
        permissions: roleForm.permissions,
        isActive: roleForm.isActive,
        ...(roleEditing ? {} : { slug: roleForm.slug }),
      };
      if (roleEditing?._id) {
        await apiPatch(`/users/roles/${encodeURIComponent(String(roleEditing._id))}`, payload);
      } else {
        await apiPost("/users/roles", payload);
      }
      toast({ title: roleEditing ? "Role updated" : "Role created", variant: "success" });
      setRoleModalOpen(false);
      setRefreshKey((key) => key + 1);
    } catch (error) {
      toast({ title: "Save failed", description: errorMessage(error), variant: "error" });
    } finally {
      setRoleSaving(false);
    }
  };
  const deleteRole = async (role) => {
    if (!role._id || role.isSystem || !window.confirm(`Delete role "${role.name ?? "Unnamed"}"?`)) {
      return;
    }
    try {
      await apiDelete(`/users/roles/${encodeURIComponent(String(role._id))}`);
      toast({ title: "Role deleted", variant: "success" });
      setRefreshKey((key) => key + 1);
    } catch (error) {
      toast({ title: "Delete failed", description: errorMessage(error), variant: "error" });
    }
  };
  const openStaffCreate = () => {
    setStaffEditing(null);
    setStaffForm(emptyStaffForm);
    setStaffModalOpen(true);
  };
  const openStaffEdit = (person) => {
    setStaffEditing(person);
    setStaffForm({
      name: String(person.name ?? ""),
      email: String(person.email ?? ""),
      password: "",
      mobile: String(person.mobile ?? ""),
      role: person.role === "admin" || person.role === "superadmin" ? "admin" : "staff",
      roleRef: person.roleRef ? String(person.roleRef) : "",
      permissions: Array.isArray(person.permissions)
        ? person.permissions.filter((item) => typeof item === "string")
        : [],
      isActive: person.isActive !== false,
      status: person.status === "blocked" ? "blocked" : "active",
    });
    setStaffModalOpen(true);
  };
  const saveStaff = async () => {
    setStaffSaving(true);
    try {
      if (staffEditing?._id) {
        await apiPatch(`/users/staff/${encodeURIComponent(String(staffEditing._id))}`, {
          name: staffForm.name,
          mobile: staffForm.mobile,
          role: staffForm.role,
          roleRef: staffForm.roleRef || null,
          permissions: staffForm.permissions,
          isActive: staffForm.isActive,
          status: staffForm.status,
        });
      } else {
        await apiPost("/users/staff", {
          name: staffForm.name,
          email: staffForm.email,
          password: staffForm.password,
          mobile: staffForm.mobile,
          role: staffForm.role,
          ...(staffForm.roleRef ? { roleRef: staffForm.roleRef } : {}),
          permissions: staffForm.permissions,
        });
      }
      toast({
        title: staffEditing ? "Staff account updated" : "Staff account created",
        variant: "success",
      });
      setStaffModalOpen(false);
      setRefreshKey((key) => key + 1);
    } catch (error) {
      toast({ title: "Save failed", description: errorMessage(error), variant: "error" });
    } finally {
      setStaffSaving(false);
    }
  };
  const deleteStaff = async (person) => {
    if (!person._id || !window.confirm(`Delete ${person.name ?? "this account"}?`)) {
      return;
    }
    try {
      await apiDelete(`/users/staff/${encodeURIComponent(String(person._id))}`);
      toast({ title: "Staff account deleted", variant: "success" });
      setRefreshKey((key) => key + 1);
    } catch (error) {
      toast({ title: "Delete failed", description: errorMessage(error), variant: "error" });
    }
  };
  const savePassword = async () => {
    if (!passwordTarget?._id) {
      return;
    }
    setPasswordSaving(true);
    try {
      await apiPatch(`/users/staff/${encodeURIComponent(String(passwordTarget._id))}/password`, {
        password,
      });
      toast({ title: "Password changed", variant: "success" });
      setPasswordTarget(null);
      setPassword("");
    } catch (error) {
      toast({
        title: "Password change failed",
        description: errorMessage(error),
        variant: "error",
      });
    } finally {
      setPasswordSaving(false);
    }
  };
  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="System"
        title="Roles & staff"
        description={
          canManage
            ? "Define permission sets and manage back-office accounts."
            : "View role permissions and back-office accounts."
        }
      />

      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-h3">Roles</h2>
            <p className="text-body-sm text-muted">
              {roles.length} role{roles.length === 1 ? "" : "s"} configured
            </p>
          </div>
          {canManage ? (
            <Button size="sm" onClick={openRoleCreate}>
              <Plus aria-hidden="true" className="size-4" /> Add role
            </Button>
          ) : null}
        </div>

        <Card padding="none" className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[620px] border-collapse text-left text-body">
              <thead className="bg-accent-soft text-label-sm uppercase tracking-wide text-muted">
                <tr>
                  <th className={tableHead}>Role</th>
                  <th className={tableHead}>Slug</th>
                  <th className={tableHead}>Permissions</th>
                  <th className={tableHead}>Status</th>
                  {canManage ? <th className={`${tableHead} text-right`}>Actions</th> : null}
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={canManage ? 5 : 4} className="px-4 py-10 text-center text-muted">
                      Loading roles…
                    </td>
                  </tr>
                ) : roles.length === 0 ? (
                  <tr>
                    <td colSpan={canManage ? 5 : 4} className="px-4 py-10 text-center text-muted">
                      No roles found.
                    </td>
                  </tr>
                ) : (
                  roles.map((role, index) => (
                    <tr
                      key={String(role._id ?? index)}
                      className="border-t border-line hover:bg-accent-soft/40"
                    >
                      <td className={tableCell}>
                        <div className="flex items-center gap-2">
                          <p className="font-medium">{role.name ?? "Unnamed role"}</p>
                          {role.isSystem ? <Badge variant="outline">System</Badge> : null}
                        </div>
                        {role.description ? (
                          <p className="text-body-sm text-subtle">{role.description}</p>
                        ) : null}
                      </td>
                      <td className={`${tableCell} text-muted`}>{role.slug ?? "—"}</td>
                      <td className={tableCell}>
                        <Badge variant="default">{role.permissions?.length ?? 0}</Badge>
                      </td>
                      <td className={tableCell}>
                        <Badge variant={role.isActive === false ? "outline" : "success"}>
                          {role.isActive === false ? "Inactive" : "Active"}
                        </Badge>
                      </td>
                      {canManage ? (
                        <td className={`${tableCell} text-right`}>
                          <div className="flex justify-end gap-1">
                            <Button
                              variant="ghost"
                              size="sm"
                              aria-label={`Edit ${role.name ?? "role"}`}
                              onClick={() => openRoleEdit(role)}
                            >
                              <Pencil aria-hidden="true" className="size-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              aria-label={`Delete ${role.name ?? "role"}`}
                              disabled={Boolean(role.isSystem)}
                              onClick={() => void deleteRole(role)}
                            >
                              <Trash2 aria-hidden="true" className="size-4 text-danger" />
                            </Button>
                          </div>
                        </td>
                      ) : null}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </Card>
      </section>

      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-h3">Staff accounts</h2>
            <p className="text-body-sm text-muted">
              {staff.length} account{staff.length === 1 ? "" : "s"}
            </p>
          </div>
          {canManage ? (
            <Button size="sm" onClick={openStaffCreate}>
              <Plus aria-hidden="true" className="size-4" /> Add staff
            </Button>
          ) : null}
        </div>

        <Card padding="none" className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[700px] border-collapse text-left text-body">
              <thead className="bg-accent-soft text-label-sm uppercase tracking-wide text-muted">
                <tr>
                  <th className={tableHead}>Name</th>
                  <th className={tableHead}>Role</th>
                  <th className={tableHead}>Permissions</th>
                  <th className={tableHead}>Status</th>
                  {canManage ? <th className={`${tableHead} text-right`}>Actions</th> : null}
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={canManage ? 5 : 4} className="px-4 py-10 text-center text-muted">
                      Loading staff…
                    </td>
                  </tr>
                ) : staff.length === 0 ? (
                  <tr>
                    <td colSpan={canManage ? 5 : 4} className="px-4 py-10 text-center text-muted">
                      No staff accounts found.
                    </td>
                  </tr>
                ) : (
                  staff.map((person, index) => (
                    <tr
                      key={String(person._id ?? index)}
                      className="border-t border-line hover:bg-accent-soft/40"
                    >
                      <td className={tableCell}>
                        <p className="font-medium">{person.name ?? "Unnamed"}</p>
                        <p className="text-body-sm text-subtle">{person.email ?? "—"}</p>
                      </td>
                      <td className={tableCell}>
                        <p>{titleCase(person.role ?? "staff")}</p>
                        {person.roleRef ? (
                          <p className="text-body-sm text-subtle">{roleName(person.roleRef)}</p>
                        ) : null}
                      </td>
                      <td className={tableCell}>
                        <Badge variant="default">{person.permissions?.length ?? 0}</Badge>
                      </td>
                      <td className={tableCell}>
                        <Badge
                          variant={
                            person.status === "blocked" || person.isActive === false
                              ? "danger"
                              : "success"
                          }
                        >
                          {person.status === "blocked" || person.isActive === false
                            ? "Blocked"
                            : "Active"}
                        </Badge>
                      </td>
                      {canManage ? (
                        <td className={`${tableCell} text-right`}>
                          <div className="flex justify-end gap-1">
                            <Button
                              variant="ghost"
                              size="sm"
                              aria-label={`Edit ${person.name ?? "account"}`}
                              onClick={() => openStaffEdit(person)}
                            >
                              <Pencil aria-hidden="true" className="size-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              aria-label={`Change password for ${person.name ?? "account"}`}
                              onClick={() => {
                                setPasswordTarget(person);
                                setPassword("");
                              }}
                            >
                              <KeyRound aria-hidden="true" className="size-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              aria-label={`Delete ${person.name ?? "account"}`}
                              disabled={person.role === "superadmin"}
                              onClick={() => void deleteStaff(person)}
                            >
                              <Trash2 aria-hidden="true" className="size-4 text-danger" />
                            </Button>
                          </div>
                        </td>
                      ) : null}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </Card>
      </section>

      {canManage ? (
        <>
          <Modal
            open={roleModalOpen}
            onClose={() => setRoleModalOpen(false)}
            title={roleEditing ? "Edit role" : "Add role"}
            description="Grant only the permissions this role needs."
            size="lg"
            footer={
              <>
                <Button variant="secondary" onClick={() => setRoleModalOpen(false)}>
                  Cancel
                </Button>
                <Button
                  disabled={roleSaving || !roleForm.name.trim()}
                  onClick={() => void saveRole()}
                >
                  {roleSaving ? "Saving…" : "Save role"}
                </Button>
              </>
            }
          >
            <div className="space-y-5">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label htmlFor="role-name" className="block text-label-md text-ink">
                    Name <span className="text-danger">*</span>
                  </label>
                  <Input
                    id="role-name"
                    value={roleForm.name}
                    onChange={(event) =>
                      setRoleForm((current) => ({ ...current, name: event.target.value }))
                    }
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="role-slug" className="block text-label-md text-ink">
                    Slug
                  </label>
                  <Input
                    id="role-slug"
                    value={roleForm.slug}
                    disabled={Boolean(roleEditing)}
                    placeholder="store-manager"
                    onChange={(event) =>
                      setRoleForm((current) => ({ ...current, slug: event.target.value }))
                    }
                  />
                </div>
                <div className="space-y-1.5 sm:col-span-2">
                  <label htmlFor="role-description" className="block text-label-md text-ink">
                    Description
                  </label>
                  <Textarea
                    id="role-description"
                    rows={2}
                    value={roleForm.description}
                    onChange={(event) =>
                      setRoleForm((current) => ({ ...current, description: event.target.value }))
                    }
                  />
                </div>
                <div className="space-y-1.5 sm:col-span-2">
                  <span className="block text-label-md text-ink">Status</span>
                  <div className="flex h-11 items-center justify-between gap-3 rounded-full border border-line bg-surface px-4">
                    <span className="text-body text-muted">
                      {roleForm.isActive ? "Active" : "Inactive"}
                    </span>
                    <Switch
                      checked={roleForm.isActive}
                      onCheckedChange={(checked) =>
                        setRoleForm((current) => ({ ...current, isActive: checked }))
                      }
                      label="Role active"
                    />
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between gap-3">
                  <p className="text-label-md text-ink">Permissions</p>
                  <Badge variant="default">{roleForm.permissions.length} selected</Badge>
                </div>
                <PermissionPicker
                  available={available}
                  selected={roleForm.permissions}
                  onChange={(permissions) =>
                    setRoleForm((current) => ({ ...current, permissions }))
                  }
                />
              </div>
            </div>
          </Modal>

          <Modal
            open={staffModalOpen}
            onClose={() => setStaffModalOpen(false)}
            title={staffEditing ? "Edit staff account" : "Add staff account"}
            description="Assign a role and fine-grained permissions for back-office access."
            size="lg"
            footer={
              <>
                <Button variant="secondary" onClick={() => setStaffModalOpen(false)}>
                  Cancel
                </Button>
                <Button
                  disabled={
                    staffSaving ||
                    !staffForm.name.trim() ||
                    (!staffEditing && (!staffForm.email.trim() || staffForm.password.length < 8))
                  }
                  onClick={() => void saveStaff()}
                >
                  {staffSaving ? "Saving…" : "Save account"}
                </Button>
              </>
            }
          >
            <div className="space-y-5">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label htmlFor="staff-name" className="block text-label-md text-ink">
                    Name <span className="text-danger">*</span>
                  </label>
                  <Input
                    id="staff-name"
                    value={staffForm.name}
                    onChange={(event) =>
                      setStaffForm((current) => ({ ...current, name: event.target.value }))
                    }
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="staff-email" className="block text-label-md text-ink">
                    Email
                  </label>
                  <Input
                    id="staff-email"
                    type="email"
                    value={staffForm.email}
                    disabled={Boolean(staffEditing)}
                    onChange={(event) =>
                      setStaffForm((current) => ({ ...current, email: event.target.value }))
                    }
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="staff-password" className="block text-label-md text-ink">
                    Password
                  </label>
                  <Input
                    id="staff-password"
                    type="password"
                    value={staffForm.password}
                    disabled={Boolean(staffEditing)}
                    placeholder={
                      staffEditing ? "Use the key button to change" : "At least 8 characters"
                    }
                    onChange={(event) =>
                      setStaffForm((current) => ({ ...current, password: event.target.value }))
                    }
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="staff-mobile" className="block text-label-md text-ink">
                    Mobile
                  </label>
                  <Input
                    id="staff-mobile"
                    value={staffForm.mobile}
                    onChange={(event) =>
                      setStaffForm((current) => ({ ...current, mobile: event.target.value }))
                    }
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="staff-role" className="block text-label-md text-ink">
                    Account type
                  </label>
                  <Select
                    id="staff-role"
                    value={staffForm.role}
                    onChange={(event) =>
                      setStaffForm((current) => ({
                        ...current,
                        role: event.target.value === "admin" ? "admin" : "staff",
                      }))
                    }
                  >
                    <option value="staff">Staff</option>
                    <option value="admin">Admin</option>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="staff-role-ref" className="block text-label-md text-ink">
                    Role
                  </label>
                  <Select
                    id="staff-role-ref"
                    value={staffForm.roleRef}
                    onChange={(event) =>
                      setStaffForm((current) => ({ ...current, roleRef: event.target.value }))
                    }
                  >
                    <option value="">No role assigned</option>
                    {roles
                      .filter((role) => role.isActive !== false)
                      .map((role) => (
                        <option
                          key={String(role._id ?? role.slug ?? role.name)}
                          value={String(role._id ?? "")}
                        >
                          {role.name ?? role.slug ?? "Unnamed role"}
                        </option>
                      ))}
                  </Select>
                </div>
                {staffEditing ? (
                  <>
                    <div className="space-y-1.5">
                      <span className="block text-label-md text-ink">Account active</span>
                      <div className="flex h-11 items-center justify-between gap-3 rounded-full border border-line bg-surface px-4">
                        <span className="text-body text-muted">
                          {staffForm.isActive ? "Enabled" : "Disabled"}
                        </span>
                        <Switch
                          checked={staffForm.isActive}
                          onCheckedChange={(checked) =>
                            setStaffForm((current) => ({ ...current, isActive: checked }))
                          }
                          label="Account active"
                        />
                      </div>
                    </div>
                    <div className="space-y-1.5">
                      <label htmlFor="staff-status" className="block text-label-md text-ink">
                        Status
                      </label>
                      <Select
                        id="staff-status"
                        value={staffForm.status}
                        onChange={(event) =>
                          setStaffForm((current) => ({
                            ...current,
                            status: event.target.value === "blocked" ? "blocked" : "active",
                          }))
                        }
                      >
                        <option value="active">Active</option>
                        <option value="blocked">Blocked</option>
                      </Select>
                    </div>
                  </>
                ) : null}
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between gap-3">
                  <p className="text-label-md text-ink">Direct permissions</p>
                  <Badge variant="default">{staffForm.permissions.length} selected</Badge>
                </div>
                <p className="text-body-sm text-subtle">
                  These are added on top of permissions inherited from the assigned role.
                </p>
                <PermissionPicker
                  available={available}
                  selected={staffForm.permissions}
                  onChange={(permissions) =>
                    setStaffForm((current) => ({ ...current, permissions }))
                  }
                />
              </div>
            </div>
          </Modal>

          <Modal
            open={passwordTarget !== null}
            onClose={() => {
              setPasswordTarget(null);
              setPassword("");
            }}
            title="Change password"
            description={
              passwordTarget
                ? `Set a new password for ${passwordTarget.name ?? "this account"}.`
                : undefined
            }
            footer={
              <>
                <Button
                  variant="secondary"
                  onClick={() => {
                    setPasswordTarget(null);
                    setPassword("");
                  }}
                >
                  Cancel
                </Button>
                <Button
                  disabled={passwordSaving || password.length < 8}
                  onClick={() => void savePassword()}
                >
                  {passwordSaving ? "Saving…" : "Change password"}
                </Button>
              </>
            }
          >
            <div className="space-y-1.5">
              <label htmlFor="new-staff-password" className="block text-label-md text-ink">
                New password
              </label>
              <Input
                id="new-staff-password"
                type="password"
                value={password}
                placeholder="At least 8 characters"
                onChange={(event) => setPassword(event.target.value)}
              />
            </div>
          </Modal>
        </>
      ) : null}
    </div>
  );
}
