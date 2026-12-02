import { SHOP_CONFIG, type DeliveryFeeConfig } from "@/lib/config";
import { createClient } from "@/lib/supabase/server";

export async function getDeliveryFeeConfig(): Promise<DeliveryFeeConfig> {
  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("delivery_settings")
      .select("inside_dhaka_fee, outside_dhaka_fee, free_delivery_threshold")
      .eq("id", 1)
      .maybeSingle();

    if (error || !data) {
      return { ...SHOP_CONFIG.delivery };
    }

    return {
      insideDhakaFee: Number(data.inside_dhaka_fee),
      outsideDhakaFee: Number(data.outside_dhaka_fee),
      freeDeliveryThreshold: Number(data.free_delivery_threshold),
    };
  } catch {
    return { ...SHOP_CONFIG.delivery };
  }
}
