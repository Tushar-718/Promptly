import { ResumeScreen } from "@/components/resume/resume-screen";

export default function ResumePage() {
  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="text-2xl font-bold">Resume review</h1>
        <p className="text-sm text-neutral-600">
          Get an ATS readiness score, feedback with quotes from your resume, and, with a job description, how well you
          match the role.
        </p>
      </div>
      <ResumeScreen />
    </div>
  );
}
