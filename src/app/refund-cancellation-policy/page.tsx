import type { Metadata } from "next";
import { LegalPolicyShell } from "@/components/legal/LegalPolicyShell";

export const metadata: Metadata = {
  title: "Refund & Cancellation Policy | The Q Bowl",
  description:
    "Understand The Q Bowl order cancellation rules, meal subscription skip/pause policies, and refund timelines.",
};

export default function RefundCancellationPolicyPage() {
  return (
    <LegalPolicyShell
      activePolicy="refund"
      title="Refund & Cancellation Policy"
      subtitle="Because every Q Bowl meal is freshly cooked to order, our cancellation and refund rules balance fairness for customers with zero food waste."
      lastUpdated="December 12, 2026"
    >
      <section className="space-y-2">
        <h2 className="font-outfit font-black text-base sm:text-lg uppercase tracking-wide text-black">
          1. Single Order Cancellations
        </h2>
        <ul className="list-disc pl-5 space-y-1.5 font-medium">
          <li>
            <strong>Before Kitchen Acceptance (`PENDING`):</strong> If you need to cancel an order before the kitchen accepts or starts preparing it, please contact our support desk immediately at{" "}
            <a href="tel:+919389434343" className="underline font-bold">
              +91 93894 34343
            </a>
            . Approved pre-preparation cancellations qualify for a 100% refund.
          </li>
          <li>
            <strong>After Preparation Starts (`PREPARING` / `READY` / `OUT_FOR_DELIVERY`):</strong> Because customized bowls, biryanis, and fresh meals are prepared specifically per order, orders cannot be cancelled or refunded once cooking has begun.
          </li>
          <li>
            <strong>Customer Unavailability / Incorrect Address:</strong> If our delivery partner is unable to reach you due to an incorrect address pin, unreachable phone number, or non-response at the doorstep after reasonable attempts, the order is treated as fulfilled and is non-refundable.
          </li>
        </ul>
      </section>

      <section className="space-y-2">
        <h2 className="font-outfit font-black text-base sm:text-lg uppercase tracking-wide text-black">
          2. Eligible Refund &amp; Replacement Cases
        </h2>
        <p className="font-medium">
          You are eligible for a full or partial refund, wallet credit, or immediate fresh replacement if:
        </p>
        <ul className="list-disc pl-5 space-y-1.5 font-medium">
          <li>You received the wrong dish, wrong portion size (e.g., Half Plate instead of Full Plate), or a Veg/Non-Veg mismatch.</li>
          <li>Paid add-ons or items from your order were missing upon delivery.</li>
          <li>The food arrived damaged, spilled due to packaging failure, or spoiled/unfit for consumption.</li>
          <li>Your payment was debited for an order that failed to confirm or was cancelled by The Q Bowl due to kitchen closure or stock unavailability.</li>
        </ul>
        <p className="text-xs text-zinc-600 font-semibold pt-1">
          Please report quality or missing-item issues within <strong>2 hours of delivery</strong> via{" "}
          <strong>Customer Dashboard → My Complaints</strong> (attach a clear photo where applicable) or WhatsApp/call{" "}
          <strong>+91 93894 34343</strong>.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="font-outfit font-black text-base sm:text-lg uppercase tracking-wide text-black">
          3. Refund Processing &amp; Timelines
        </h2>
        <ul className="list-disc pl-5 space-y-1.5 font-medium">
          <li>
            <strong>Online Payments (UPI, Cards, NetBanking via Razorpay):</strong> Approved refunds are initiated to your original payment source and typically reflect within{" "}
            <strong>5–7 business days</strong>, depending on your bank or UPI provider.
          </li>
          <li>
            <strong>Q Bowl Wallet Credit:</strong> If you choose wallet credit for faster resolution, refunds are credited within <strong>24 hours</strong> of approval for use on future orders.
          </li>
          <li>
            <strong>Cash on Delivery (COD):</strong> Verified discrepancies on delivered COD orders are settled via immediate replacement, wallet credit, or direct UPI transfer.
          </li>
        </ul>
      </section>

      <section className="space-y-2">
        <h2 className="font-outfit font-black text-base sm:text-lg uppercase tracking-wide text-black">
          4. Meal Subscription Pause, Skip &amp; Cancellation
        </h2>
        <ul className="list-disc pl-5 space-y-1.5 font-medium">
          <li>
            <strong>Skipping / Pausing Days:</strong> Subscribers can skip or pause upcoming meal dates from the dashboard before the kitchen preparation cutoff without losing meal credits.
          </li>
          <li>
            <strong>Subscription Cancellation:</strong> If you request permanent cancellation of an active subscription, remaining unconsumed meal credits are calculated on a pro-rata basis (deducting meals already delivered/prepared and any promotional bundle discounts). Approved net refunds are processed within{" "}
            <strong>5–7 business days</strong>.
          </li>
        </ul>
      </section>
    </LegalPolicyShell>
  );
}
