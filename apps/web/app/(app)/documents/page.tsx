import { DocumentsScreen } from "@/components/documents/documents-screen";

export default function DocumentsPage() {
  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="text-2xl font-bold">Ask your documents</h1>
        <p className="text-sm text-neutral-600">
          Upload a PDF or text file, then ask questions. Answers come only from the document and show the passages they
          are based on.
        </p>
      </div>
      <DocumentsScreen />
    </div>
  );
}
