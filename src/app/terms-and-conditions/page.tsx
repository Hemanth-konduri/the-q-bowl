import type { Metadata } from "next";
import { LegalPolicyShell } from "@/components/legal/LegalPolicyShell";

export const metadata: Metadata = {
  title: "Terms & Conditions | The Q Bowl",
  description:
    "Read the Terms and Conditions governing meal orders, customizations, subscriptions, and delivery services at The Q Bowl.",
};

export default function TermsAndConditionsPage() {
  return (
    <LegalPolicyShell
      activePolicy="terms"
      title="Terms & Conditions"
      subtitle="By accessing The Q Bowl website, app, or placing a food order or meal subscription, you agree to be bound by the following Terms & Conditions."
      lastUpdated="December 12, 2026"
    >
      <section className="space-y-2">
        <h2 className="font-outfit font-black text-base sm:text-lg uppercase tracking-wide text-black">
          1. Service Overview &amp; Delivery Zones
        </h2>
        <p className="font-medium">
          The Q Bowl operates a fresh cloud kitchen serving daily meals, customizable protein bowls, rice bowls, biryanis, curries, and recurring meal subscriptions within active delivery hubs around Rajanagaram and Rajamahendravaram (Rajahmundry), Andhra Pradesh. Service availability depends on kitchen operating hours, daily capacity, and whether your delivery pin falls within our active delivery radius.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="font-outfit font-black text-base sm:text-lg uppercase tracking-wide text-black">
          2. Account Registration &amp; Accuracy
        </h2>
        <ul className="list-disc pl-5 space-y-1.5 font-medium">
          <li>You are responsible for maintaining the confidentiality of your account login and providing accurate contact details, delivery address, and map pin location.</li>
          <li>For orders verified via Delivery QR Code, please keep your QR code or recipient available at the delivery location to confirm handover.</li>
          <li>The Q Bowl reserves the right to suspend accounts involved in fraudulent payments, abusive behavior toward delivery staff, or misuse of promotional codes.</li>
        </ul>
      </section>

      <section className="space-y-2">
        <h2 className="font-outfit font-black text-base sm:text-lg uppercase tracking-wide text-black">
          3. Menu, Customizations, Add-ons &amp; Pricing
        </h2>
        <ul className="list-disc pl-5 space-y-1.5 font-medium">
          <li>All prices displayed are in Indian Rupees (₹). Final payable amounts—including base dish price, portion size (such as Half Plate / Full Plate), paid add-ons, applicable delivery fees, and coupon discounts—are calculated and confirmed at checkout.</li>
          <li>Dish availability may change during the day based on fresh ingredient stock and kitchen prep slots.</li>
          <li>Product images are for illustration; minor variations in garnish or seasonal vegetables may occur while keeping portion weights and quality consistent.</li>
        </ul>
      </section>

      <section className="space-y-2">
        <h2 className="font-outfit font-black text-base sm:text-lg uppercase tracking-wide text-black">
          4. Meal Subscriptions &amp; Meal Credits
        </h2>
        <ul className="list-disc pl-5 space-y-1.5 font-medium">
          <li>Subscription plans grant a fixed number of meal credits scheduled across your selected delivery days and meal slots (Lunch / Dinner).</li>
          <li>You may pause or skip upcoming scheduled deliveries before the daily kitchen preparation cutoff so unused meal credits remain preserved in your balance.</li>
          <li>Active subscribers receive priority meal allocation during peak hours, subject to scheduled delivery cutoffs and accurate address availability.</li>
        </ul>
      </section>

      <section className="space-y-2">
        <h2 className="font-outfit font-black text-base sm:text-lg uppercase tracking-wide text-black">
          5. Dietary &amp; Allergen Disclaimer
        </h2>
        <p className="font-medium">
          Our kitchen prepares both Vegetarian and Non-Vegetarian dishes, as well as ingredients such as dairy (paneer, curd, butter), legumes, nuts, sesame, soy, and gluten-containing spices. While we follow strict hygiene and separate prep practices, trace cross-contact cannot be completely ruled out. Please note severe allergies in order instructions or check with our support desk before ordering.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="font-outfit font-black text-base sm:text-lg uppercase tracking-wide text-black">
          6. Delivery Timings &amp; Force Majeure
        </h2>
        <p className="font-medium">
          Estimated preparation and delivery times (typically 25–35 minutes for single orders, or batch windows for subscriptions) are good-faith estimates and may vary due to weather, traffic, campus entry restrictions, or peak kitchen volume.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="font-outfit font-black text-base sm:text-lg uppercase tracking-wide text-black">
          7. Governing Law &amp; Updates
        </h2>
        <p className="font-medium">
          These Terms &amp; Conditions are governed by the laws of India, with jurisdiction in Rajamahendravaram, Andhra Pradesh. We may update these terms from time to time; continued use of The Q Bowl after updates constitutes acceptance of the revised terms.
        </p>
      </section>
    </LegalPolicyShell>
  );
}
