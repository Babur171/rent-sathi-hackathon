"use client";

import { Button } from "@/components/ui";
import { Sheet } from "@/components/ui/sheet";

export function PreviewSheet() {
  return (
    <Sheet title="Filter sheet" closeLabel="Close" trigger={<Button variant="ghost">Open filter sheet</Button>}>
      <label className="flex min-h-11 items-center gap-2"><input type="checkbox" className="size-5 accent-primary" /> Delivery available</label>
    </Sheet>
  );
}
