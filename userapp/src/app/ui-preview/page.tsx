import { notFound } from "next/navigation";
import { CardSkeleton } from "@/components/listing-card";
import { Alert, Button, Card, Field } from "@/components/ui";
import { PreviewSheet } from "./preview-sheet";

export default function ComponentPreview() {
  if (process.env.NODE_ENV !== "development") notFound();
  return (
    <section className="mx-auto max-w-2xl space-y-5">
      <h1 className="text-3xl font-semibold tracking-tight">Component preview</h1>
      <Card className="space-y-4">
        <Field name="preview-task" label="Equipment or task" hint="Try a short task description" placeholder="Projector for a workshop" />
        <Field name="preview-invalid" label="Rental dates" error="Choose a rental date" />
        <div className="flex flex-wrap gap-2">
          <Button disabled>Loading…</Button>
          <PreviewSheet />
        </div>
      </Card>
      <Alert tone="info">No listings in this category.</Alert>
      <Alert tone="pending">Payment confirmation pending.</Alert>
      <Alert tone="error">Results could not be loaded.</Alert>
      <Alert tone="success">Equipment saved.</Alert>
      <div className="max-w-80"><CardSkeleton /></div>
    </section>
  );
}
