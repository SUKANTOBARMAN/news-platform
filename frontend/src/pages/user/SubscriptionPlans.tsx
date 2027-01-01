import { useNavigate } from "react-router-dom";
import "@/pages/public/billing.css"
import EmptyState from "@/components/common/EmptyState";
import ErrorMessage from "@/components/common/ErrorMessage";
import Loading from "@/components/common/Loading";
import PlanCard from "@/components/common/PlanCard";
import { useMySubscription, useSubscribe } from "@/hooks/useBilling";
import { usePlans } from "@/hooks/useBilling";

export default function SubscriptionPlansPage() {
  const { data: plans, isLoading, isError } = usePlans();
  const { data: mySubscription } = useMySubscription();
  const subscribeMutation = useSubscribe();
  const navigate = useNavigate();

  function handleSubscribe(planId: number) {
    subscribeMutation.mutate(
      { planId },
      {
        onSuccess: () => navigate("/checkout"),
      },
    );
  }

  if (isLoading) return <Loading />;
  if (isError) return <ErrorMessage />;

  return (
    <div>
      <h2>সাবস্ক্রিপশন প্ল্যান</h2>
      <p className="page-description">আনলিমিটেড আর্টিকেল, বিজ্ঞাপন-মুক্ত পড়ার অভিজ্ঞতা পেতে সাবস্ক্রাইব করো।</p>

      {mySubscription && mySubscription.status === "active" && (
        <div className="info-banner">
          তোমার একটা সক্রিয় সাবস্ক্রিপশন আছে ({mySubscription.plan.name})।{" "}
          <a href="/checkout">দেখো</a>
        </div>
      )}

      {subscribeMutation.isError && (
        <p className="form-error">সাবস্ক্রাইব করা যায়নি — হয়তো আগে থেকেই একটা সক্রিয় প্ল্যান আছে।</p>
      )}

      <div className="plans-grid">
        {plans?.map((plan) => (
          <PlanCard
            key={plan.id}
            plan={plan}
            onSubscribe={handleSubscribe}
            isSubscribing={subscribeMutation.isPending}
            isCurrentPlan={mySubscription?.plan_id === plan.id && mySubscription.status === "active"}
          />
        ))}
      </div>

      {plans && plans.length === 0 && <EmptyState title="এখনো কোনো প্ল্যান নেই" hint="প্ল্যান যোগ হলে এখানে দেখা যাবে।" />}
    </div>
  );
}