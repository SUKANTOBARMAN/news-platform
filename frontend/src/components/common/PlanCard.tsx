import { formatPrice } from "@/lib/utils";
import type { Plan } from "@/types";
import { featureLabel } from "@/lib/labels";

interface PlanCardProps {
  plan: Plan;
  onSubscribe: (planId: number) => void;
  isSubscribing: boolean;
  isCurrentPlan?: boolean;
}

export default function PlanCard({ plan, onSubscribe, isSubscribing, isCurrentPlan }: PlanCardProps) {
  return (
    <div className={`plan-card ${isCurrentPlan ? "plan-card-active" : ""}`}>
      <h3>{plan.name}</h3>
      <p className="plan-price">
        {formatPrice(plan.price, plan.currency)}
        <span className="plan-cycle">/{plan.billing_cycle === "monthly" ? "মাস" : plan.billing_cycle}</span>
      </p>

      {plan.trial_days > 0 && <p className="plan-trial">{plan.trial_days} দিন ফ্রি ট্রায়াল</p>}

      <ul className="plan-features">
        {plan.features.length > 0 ? (
          plan.features.map((f) => <li key={f}>✓ {featureLabel(f)}</li>)
        ) : (
          <li>মৌলিক অ্যাক্সেস</li>
        )}
        {plan.free_articles_per_month !== null && (
          <li>মাসে {plan.free_articles_per_month}টা ফ্রি আর্টিকেল</li>
        )}
      </ul>

      {isCurrentPlan ? (
        <button className="btn-primary" disabled>
          বর্তমান প্ল্যান
        </button>
      ) : (
        <button className="btn-primary" onClick={() => onSubscribe(plan.id)} disabled={isSubscribing}>
          {isSubscribing ? "প্রসেসিং..." : "সাবস্ক্রাইব করো"}
        </button>
      )}
    </div>
  );
}