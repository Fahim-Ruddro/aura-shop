"use client";

import { useState, useTransition } from "react";
import { Loader2, Save, Truck } from "lucide-react";
import { toast } from "sonner";
import { updateDeliverySettingsAction } from "@/actions/settings";
import type { DeliveryFeeConfig } from "@/lib/config";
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

interface DeliverySettingsFormProps {
  initialSettings: DeliveryFeeConfig;
}

export function DeliverySettingsForm({
  initialSettings,
}: DeliverySettingsFormProps) {
  const [isPending, startTransition] = useTransition();
  const [insideDhaka, setInsideDhaka] = useState(
    String(initialSettings.insideDhakaFee)
  );
  const [outsideDhaka, setOutsideDhaka] = useState(
    String(initialSettings.outsideDhakaFee)
  );
  const [freeThreshold, setFreeThreshold] = useState(
    String(initialSettings.freeDeliveryThreshold)
  );

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    startTransition(async () => {
      const result = await updateDeliverySettingsAction({
        inside_dhaka_fee: Number(insideDhaka),
        outside_dhaka_fee: Number(outsideDhaka),
        free_delivery_threshold: Number(freeThreshold),
      });

      if (result.error) {
        toast.error(result.error);
        return;
      }

      toast.success("Delivery charges updated in database!");
    });
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Truck className="h-5 w-5 text-emerald-600" />
          Delivery Charges (BDT)
        </CardTitle>
        <CardDescription>
          Checkout and server-side order pricing read these values directly from the database.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-2">
              <Label htmlFor="inside-dhaka-fee">Inside Dhaka Charge (৳)</Label>
              <Input
                id="inside-dhaka-fee"
                type="number"
                min="0"
                step="1"
                value={insideDhaka}
                onChange={(e) => setInsideDhaka(e.target.value)}
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="outside-dhaka-fee">
                Outside Dhaka Charge (৳)
              </Label>
              <Input
                id="outside-dhaka-fee"
                type="number"
                min="0"
                step="1"
                value={outsideDhaka}
                onChange={(e) => setOutsideDhaka(e.target.value)}
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="free-delivery-threshold">
                Free Delivery Minimum (৳)
              </Label>
              <Input
                id="free-delivery-threshold"
                type="number"
                min="0"
                step="1"
                value={freeThreshold}
                onChange={(e) => setFreeThreshold(e.target.value)}
                required
              />
            </div>
          </div>

          <Button
            type="submit"
            disabled={isPending}
            className="bg-emerald-600 text-white hover:bg-emerald-700"
          >
            {isPending ? (
              <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
            ) : (
              <Save className="mr-1.5 h-4 w-4" />
            )}
            Save Delivery Settings
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
