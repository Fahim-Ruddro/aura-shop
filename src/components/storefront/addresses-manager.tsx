"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  Loader2,
  MapPin,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import {
  createSavedAddressAction,
  deleteSavedAddressAction,
  setDefaultAddressAction,
  updateSavedAddressAction,
} from "@/actions/addresses";
import type { DeliveryZone, Profile, SavedAddress } from "@/types/database";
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
import { Textarea } from "@/components/ui/textarea";

interface AddressesManagerProps {
  profile: Profile;
  addresses: SavedAddress[];
}

export function AddressesManager({
  profile,
  addresses,
}: AddressesManagerProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(addresses.length === 0);

  const [label, setLabel] = useState("Home");
  const [fullName, setFullName] = useState(profile.full_name || "");
  const [phone, setPhone] = useState(profile.phone || "");
  const [city, setCity] = useState("Dhaka");
  const [area, setArea] = useState("Dhanmondi");
  const [addressLine, setAddressLine] = useState("");
  const [deliveryZone, setDeliveryZone] =
    useState<DeliveryZone>("inside_dhaka");
  const [isDefault, setIsDefault] = useState(addresses.length === 0);

  function resetForm() {
    setEditingId(null);
    setLabel("Home");
    setFullName(profile.full_name || "");
    setPhone(profile.phone || "");
    setCity("Dhaka");
    setArea("Dhanmondi");
    setAddressLine("");
    setDeliveryZone("inside_dhaka");
    setIsDefault(false);
    setShowForm(false);
  }

  function startEdit(addr: SavedAddress) {
    setEditingId(addr.id);
    setLabel(addr.label);
    setFullName(addr.full_name);
    setPhone(addr.phone);
    setCity(addr.city);
    setArea(addr.area);
    setAddressLine(addr.address_line);
    setDeliveryZone(addr.delivery_zone);
    setIsDefault(addr.is_default);
    setShowForm(true);
  }

  function handleSave(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const payload = {
      label: label.trim() || "Home",
      full_name: fullName.trim(),
      phone: phone.trim(),
      address_line: addressLine.trim(),
      city: city.trim(),
      area: area.trim(),
      delivery_zone: deliveryZone,
      is_default: isDefault,
    };

    startTransition(async () => {
      const result = editingId
        ? await updateSavedAddressAction(editingId, payload)
        : await createSavedAddressAction(payload);

      if (result.error) {
        toast.error(result.error);
        return;
      }

      toast.success(
        editingId ? "Address updated." : "New delivery address saved."
      );
      resetForm();
      router.refresh();
    });
  }

  function handleSetDefault(addressId: string) {
    startTransition(async () => {
      const result = await setDefaultAddressAction(addressId);
      if (result.error) {
        toast.error(result.error);
        return;
      }
      toast.success("Default delivery address updated.");
      router.refresh();
    });
  }

  function handleDelete(addressId: string) {
    startTransition(async () => {
      const result = await deleteSavedAddressAction(addressId);
      if (result.error) {
        toast.error(result.error);
        return;
      }
      toast.success("Address deleted.");
      router.refresh();
    });
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold">
            Address Book ({addresses.length})
          </h2>
          <p className="text-xs text-muted-foreground">
            Saved addresses auto-fill during checkout.
          </p>
        </div>

        {!showForm && (
          <Button
            type="button"
            size="sm"
            onClick={() => {
              resetForm();
              setShowForm(true);
            }}
            className="bg-emerald-600 text-white hover:bg-emerald-700"
          >
            <Plus className="mr-1.5 h-4 w-4" />
            Add Address
          </Button>
        )}
      </div>

      {/* Add / Edit Form */}
      {showForm && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              {editingId ? "Edit Saved Address" : "New Delivery Address"}
            </CardTitle>
            <CardDescription>
              Provide complete house, road, area, and district details.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSave} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-3">
                <div className="space-y-2">
                  <Label htmlFor="addr-label">Label</Label>
                  <Input
                    id="addr-label"
                    value={label}
                    onChange={(e) => setLabel(e.target.value)}
                    placeholder="Home / Office"
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="addr-name">Recipient Name</Label>
                  <Input
                    id="addr-name"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="addr-phone">Phone Number</Label>
                  <Input
                    id="addr-phone"
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    required
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <div className="space-y-2">
                  <Label htmlFor="addr-zone">Delivery Zone</Label>
                  <select
                    id="addr-zone"
                    value={deliveryZone}
                    onChange={(e) =>
                      setDeliveryZone(e.target.value as DeliveryZone)
                    }
                    className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
                  >
                    <option value="inside_dhaka">Inside Dhaka (৳60)</option>
                    <option value="outside_dhaka">Outside Dhaka (৳120)</option>
                  </select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="addr-city">City / District</Label>
                  <Input
                    id="addr-city"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="addr-area">Area / Thana</Label>
                  <Input
                    id="addr-area"
                    value={area}
                    onChange={(e) => setArea(e.target.value)}
                    required
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="addr-line">Street / House Address</Label>
                <Textarea
                  id="addr-line"
                  value={addressLine}
                  onChange={(e) => setAddressLine(e.target.value)}
                  placeholder="House 12, Road 5, Block C..."
                  rows={2}
                  required
                  minLength={8}
                />
              </div>

              <div className="flex items-center gap-2">
                <input
                  id="addr-default"
                  type="checkbox"
                  checked={isDefault}
                  onChange={(e) => setIsDefault(e.target.checked)}
                  className="h-4 w-4 rounded border-input accent-emerald-600"
                />
                <Label htmlFor="addr-default" className="cursor-pointer text-sm">
                  Set as default delivery address
                </Label>
              </div>

              <div className="flex items-center gap-2">
                <Button
                  type="submit"
                  disabled={isPending}
                  className="bg-emerald-600 text-white hover:bg-emerald-700"
                >
                  {isPending && (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  )}
                  {editingId ? "Update Address" : "Save Address"}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={resetForm}
                  disabled={isPending}
                >
                  Cancel
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {/* Saved Addresses Grid */}
      {addresses.length === 0 && !showForm ? (
        <div className="rounded-xl border border-dashed py-12 text-center">
          <MapPin className="mx-auto h-9 w-9 text-muted-foreground" />
          <p className="mt-2 font-medium">No saved addresses yet</p>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {addresses.map((addr) => (
            <Card key={addr.id} className="flex flex-col justify-between">
              <CardContent className="space-y-2 pt-5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Badge variant="outline" className="uppercase">
                      {addr.label}
                    </Badge>
                    <Badge variant="secondary" className="capitalize text-xs">
                      {addr.delivery_zone.replace("_", " ")}
                    </Badge>
                  </div>
                  {addr.is_default && (
                    <Badge className="bg-emerald-600 text-white">Default</Badge>
                  )}
                </div>

                <p className="pt-1 font-semibold text-foreground">
                  {addr.full_name}
                </p>
                <p className="text-xs text-muted-foreground">{addr.phone}</p>
                <p className="text-xs leading-relaxed text-foreground">
                  {addr.address_line}, {addr.area}, {addr.city}
                </p>

                <div className="flex flex-wrap items-center gap-2 pt-3">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => startEdit(addr)}
                  >
                    <Pencil className="mr-1 h-3.5 w-3.5" />
                    Edit
                  </Button>

                  {!addr.is_default && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      disabled={isPending}
                      onClick={() => handleSetDefault(addr.id)}
                    >
                      <CheckCircle2 className="mr-1 h-3.5 w-3.5 text-emerald-700" />
                      Set Default
                    </Button>
                  )}

                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    disabled={isPending}
                    onClick={() => handleDelete(addr.id)}
                    className="text-muted-foreground hover:text-destructive"
                  >
                    <Trash2 className="mr-1 h-3.5 w-3.5" />
                    Delete
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}