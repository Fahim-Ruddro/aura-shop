"use client";

import { useState, useTransition } from "react";
import {
  Edit2,
  Loader2,
  Plus,
  Power,
  TicketPercent,
  X,
} from "lucide-react";
import { toast } from "sonner";
import {
  createCouponAction,
  toggleCouponStatusAction,
  updateCouponAction,
} from "@/actions/coupons";
import { formatBDT } from "@/lib/format";
import type { Coupon, DiscountType } from "@/types/database";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

interface CouponsManagerProps {
  coupons: Coupon[];
  canWrite: boolean;
}

function toDateInputValue(iso: string | null): string {
  if (!iso) return "";
  return new Date(iso).toISOString().slice(0, 10);
}

export function CouponsManager({ coupons, canWrite }: CouponsManagerProps) {
  const [isPending, startTransition] = useTransition();
  const [showForm, setShowForm] = useState(false);
  const [editingCoupon, setEditingCoupon] = useState<Coupon | null>(null);

  const [code, setCode] = useState("");
  const [discountType, setDiscountType] = useState<DiscountType>("percentage");
  const [discountValue, setDiscountValue] = useState("10");
  const [minOrderAmount, setMinOrderAmount] = useState("0");
  const [maxDiscountAmount, setMaxDiscountAmount] = useState("");
  const [startsAt, setStartsAt] = useState("");
  const [endsAt, setEndsAt] = useState("");
  const [totalUsageLimit, setTotalUsageLimit] = useState("");
  const [perCustomerLimit, setPerCustomerLimit] = useState("1");
  const [isActive, setIsActive] = useState(true);

  function openCreateForm() {
    setEditingCoupon(null);
    setCode("");
    setDiscountType("percentage");
    setDiscountValue("10");
    setMinOrderAmount("0");
    setMaxDiscountAmount("");
    setStartsAt("");
    setEndsAt("");
    setTotalUsageLimit("");
    setPerCustomerLimit("1");
    setIsActive(true);
    setShowForm(true);
  }

  function openEditForm(coupon: Coupon) {
    setEditingCoupon(coupon);
    setCode(coupon.code);
    setDiscountType(coupon.discount_type);
    setDiscountValue(String(coupon.discount_value));
    setMinOrderAmount(String(coupon.min_order_amount));
    setMaxDiscountAmount(
      coupon.max_discount_amount !== null
        ? String(coupon.max_discount_amount)
        : ""
    );
    setStartsAt(toDateInputValue(coupon.starts_at));
    setEndsAt(toDateInputValue(coupon.ends_at));
    setTotalUsageLimit(
      coupon.total_usage_limit !== null ? String(coupon.total_usage_limit) : ""
    );
    setPerCustomerLimit(
      coupon.per_customer_limit !== null
        ? String(coupon.per_customer_limit)
        : ""
    );
    setIsActive(coupon.is_active);
    setShowForm(true);
  }

  function handleSave(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();

    const payload = {
      code: code.trim().toUpperCase(),
      discount_type: discountType,
      discount_value: Number(discountValue),
      min_order_amount: Number(minOrderAmount || 0),
      max_discount_amount: maxDiscountAmount ? Number(maxDiscountAmount) : null,
      starts_at: startsAt || null,
      ends_at: endsAt || null,
      total_usage_limit: totalUsageLimit ? Number(totalUsageLimit) : null,
      per_customer_limit: perCustomerLimit ? Number(perCustomerLimit) : null,
      is_active: isActive,
    };

    startTransition(async () => {
      const result = editingCoupon
        ? await updateCouponAction(editingCoupon.id, payload)
        : await createCouponAction(payload);

      if (result.error) {
        toast.error(result.error);
        return;
      }

      toast.success(
        editingCoupon
          ? `Coupon ${payload.code} updated.`
          : `Coupon ${payload.code} created.`
      );
      setShowForm(false);
      setEditingCoupon(null);
    });
  }

  function handleToggleActive(coupon: Coupon) {
    startTransition(async () => {
      const res = await toggleCouponStatusAction(coupon.id, !coupon.is_active);
      if (res.error) {
        toast.error(res.error);
        return;
      }
      toast.success(
        `Coupon ${coupon.code} ${!coupon.is_active ? "activated" : "deactivated"}.`
      );
    });
  }

  return (
    <div className="space-y-6">
      {canWrite && (
        <div className="flex justify-end">
          <Button
            type="button"
            onClick={openCreateForm}
            className="bg-emerald-600 text-white hover:bg-emerald-700"
          >
            <Plus className="mr-1.5 h-4 w-4" />
            Add New Coupon
          </Button>
        </div>
      )}

      {showForm && canWrite && (
        <Card className="border-emerald-200">
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>
                {editingCoupon
                  ? `Edit Coupon: ${editingCoupon.code}`
                  : "Create Promotional Coupon"}
              </CardTitle>
              <CardDescription>
                Configure discount type, minimum order threshold, validity dates, and usage caps.
              </CardDescription>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => setShowForm(false)}
              aria-label="Close coupon form"
            >
              <X className="h-4 w-4" />
            </Button>
          </CardHeader>

          <CardContent>
            <form onSubmit={handleSave} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-3">
                <div className="space-y-2">
                  <Label htmlFor="coupon-code">Coupon Code *</Label>
                  <Input
                    id="coupon-code"
                    value={code}
                    onChange={(e) => setCode(e.target.value.toUpperCase())}
                    placeholder="ORGANIC15"
                    className="font-mono uppercase"
                    required
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="coupon-type">Discount Type *</Label>
                  <select
                    id="coupon-type"
                    value={discountType}
                    onChange={(e) =>
                      setDiscountType(e.target.value as DiscountType)
                    }
                    className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                  >
                    <option value="percentage">Percentage (%)</option>
                    <option value="fixed">Fixed Amount (৳ BDT)</option>
                  </select>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="coupon-value">
                    {discountType === "percentage"
                      ? "Discount Percentage (%) *"
                      : "Discount Amount (৳) *"}
                  </Label>
                  <Input
                    id="coupon-value"
                    type="number"
                    step="0.01"
                    min="0.01"
                    max={discountType === "percentage" ? "100" : undefined}
                    value={discountValue}
                    onChange={(e) => setDiscountValue(e.target.value)}
                    required
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-4">
                <div className="space-y-2">
                  <Label htmlFor="coupon-min">Min Order Amount (৳)</Label>
                  <Input
                    id="coupon-min"
                    type="number"
                    min="0"
                    step="1"
                    value={minOrderAmount}
                    onChange={(e) => setMinOrderAmount(e.target.value)}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="coupon-max-discount">
                    Max Discount Cap (৳)
                  </Label>
                  <Input
                    id="coupon-max-discount"
                    type="number"
                    min="1"
                    step="1"
                    value={maxDiscountAmount}
                    onChange={(e) => setMaxDiscountAmount(e.target.value)}
                    placeholder="Optional"
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="coupon-total-limit">Total Usage Limit</Label>
                  <Input
                    id="coupon-total-limit"
                    type="number"
                    min="1"
                    step="1"
                    value={totalUsageLimit}
                    onChange={(e) => setTotalUsageLimit(e.target.value)}
                    placeholder="Unlimited"
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="coupon-customer-limit">
                    Limit Per Customer
                  </Label>
                  <Input
                    id="coupon-customer-limit"
                    type="number"
                    min="1"
                    step="1"
                    value={perCustomerLimit}
                    onChange={(e) => setPerCustomerLimit(e.target.value)}
                    placeholder="Unlimited"
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <div className="space-y-2">
                  <Label htmlFor="coupon-starts">Start Date (Optional)</Label>
                  <Input
                    id="coupon-starts"
                    type="date"
                    value={startsAt}
                    onChange={(e) => setStartsAt(e.target.value)}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="coupon-ends">End Date (Optional)</Label>
                  <Input
                    id="coupon-ends"
                    type="date"
                    value={endsAt}
                    onChange={(e) => setEndsAt(e.target.value)}
                  />
                </div>

                <div className="flex items-end pb-2">
                  <label className="flex cursor-pointer items-center gap-2 text-sm font-medium">
                    <input
                      type="checkbox"
                      checked={isActive}
                      onChange={(e) => setIsActive(e.target.checked)}
                      className="h-4 w-4 rounded border-input accent-emerald-600"
                    />
                    Coupon is active immediately
                  </label>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setShowForm(false)}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={isPending}
                  className="bg-emerald-600 text-white hover:bg-emerald-700"
                >
                  {isPending && (
                    <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
                  )}
                  {editingCoupon ? "Save Changes" : "Create Coupon"}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <TicketPercent className="h-5 w-5 text-emerald-600" />
            Promotional Coupons ({coupons.length})
          </CardTitle>
          <CardDescription>
            All rules are enforced server-side when customers apply codes at checkout.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {coupons.length === 0 ? (
            <p className="py-12 text-center text-sm text-muted-foreground">
              No coupons created yet. Click &ldquo;Add New Coupon&rdquo; to create your first promo code.
            </p>
          ) : (
            <div className="overflow-x-auto rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Code</TableHead>
                    <TableHead>Discount</TableHead>
                    <TableHead>Min Order</TableHead>
                    <TableHead>Validity</TableHead>
                    <TableHead>Usage</TableHead>
                    <TableHead>Status</TableHead>
                    {canWrite && (
                      <TableHead className="text-right">Actions</TableHead>
                    )}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {coupons.map((coupon) => (
                    <TableRow key={coupon.id}>
                      <TableCell className="font-mono font-bold">
                        {coupon.code}
                      </TableCell>
                      <TableCell className="text-sm font-medium">
                        {coupon.discount_type === "percentage"
                          ? `${coupon.discount_value}%`
                          : formatBDT(coupon.discount_value)}
                        {coupon.max_discount_amount !== null && (
                          <span className="block text-xs text-muted-foreground">
                            Max: {formatBDT(coupon.max_discount_amount)}
                          </span>
                        )}
                      </TableCell>
                      <TableCell className="text-sm">
                        {formatBDT(coupon.min_order_amount)}
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {coupon.starts_at || coupon.ends_at ? (
                          <>
                            {coupon.starts_at
                              ? new Date(coupon.starts_at).toLocaleDateString("en-BD")
                              : "Any"}{" "}
                            –{" "}
                            {coupon.ends_at
                              ? new Date(coupon.ends_at).toLocaleDateString("en-BD")
                              : "No expiry"}
                          </>
                        ) : (
                          "Always valid"
                        )}
                      </TableCell>
                      <TableCell className="text-xs">
                        <span className="font-semibold">{coupon.used_count}</span>
                        {" / "}
                        {coupon.total_usage_limit ?? "∞"}
                        {coupon.per_customer_limit !== null && (
                          <span className="block text-muted-foreground">
                            {coupon.per_customer_limit}/customer
                          </span>
                        )}
                      </TableCell>
                      <TableCell>
                        {coupon.is_active ? (
                          <Badge className="bg-emerald-600 text-white hover:bg-emerald-600">
                            Active
                          </Badge>
                        ) : (
                          <Badge variant="secondary">Inactive</Badge>
                        )}
                      </TableCell>
                      {canWrite && (
                        <TableCell className="space-x-2 text-right">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => openEditForm(coupon)}
                          >
                            <Edit2 className="mr-1 h-3.5 w-3.5" />
                            Edit
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            disabled={isPending}
                            onClick={() => handleToggleActive(coupon)}
                          >
                            <Power className="mr-1 h-3.5 w-3.5" />
                            {coupon.is_active ? "Disable" : "Enable"}
                          </Button>
                        </TableCell>
                      )}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
