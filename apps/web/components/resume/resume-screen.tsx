"use client";

import { ResumeForm } from "@/components/resume/resume-form";
import { ReviewResults } from "@/components/resume/review-results";
import { useReviewResume } from "@/hooks/use-resume";
import { describeError } from "@/lib/error-message";

export function ResumeScreen() {
  const review = useReviewResume();

  return (
    <div className="space-y-8">
      <ResumeForm onSubmit={(input) => review.mutate(input)} isPending={review.isPending} />

      {review.error && (
        <p role="alert" className="rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {describeError(review.error)}
        </p>
      )}

      {review.data && !review.isPending && <ReviewResults result={review.data} />}
    </div>
  );
}
