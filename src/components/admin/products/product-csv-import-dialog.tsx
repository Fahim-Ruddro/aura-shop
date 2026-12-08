"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  Download,
  FileSpreadsheet,
  Loader2,
  Upload,
} from "lucide-react";
import { toast } from "sonner";
import { importProductsCsvAction } from "@/actions/products";
import { PRODUCT_IMPORT_TEMPLATE_CSV } from "@/lib/csv/product-csv";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

interface ProductCsvImportDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function ProductCsvImportDialog({
  open,
  onOpenChange,
}: ProductCsvImportDialogProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [csvText, setCsvText] = useState("");
  const [fileName, setFileName] = useState<string | null>(null);
  const [rowErrors, setRowErrors] = useState<string[]>([]);

  function handleDownloadTemplate() {
    const blob = new Blob([`\uFEFF${PRODUCT_IMPORT_TEMPLATE_CSV}`], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "aura-shop-products-import-template.csv";
    link.click();
    URL.revokeObjectURL(url);
  }

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileName(file.name);
    setRowErrors([]);
    const content = await file.text();
    setCsvText(content);
  }

  function handleImport(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!csvText.trim()) {
      toast.error("Upload a CSV file or paste CSV rows first.");
      return;
    }

    startTransition(async () => {
      const res = await importProductsCsvAction(csvText);
      if (res.error) {
        setRowErrors(res.rowErrors ?? []);
        toast.error(res.error);
        return;
      }

      toast.success(
        `CSV import complete: ${res.createdCount ?? 0} created, ${res.updatedCount ?? 0} updated.`
      );
      if (res.rowErrors && res.rowErrors.length > 0) {
        setRowErrors(res.rowErrors);
      } else {
        setCsvText("");
        setFileName(null);
        onOpenChange(false);
      }
      router.refresh();
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FileSpreadsheet className="h-5 w-5 text-emerald-600" />
            Import Products from CSV
          </DialogTitle>
          <DialogDescription>
            Upload a UTF-8 CSV file to create new products or update existing
            products matched by <code>slug</code>.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleImport} className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-muted/30 p-3 text-xs">
            <span className="text-muted-foreground">
              Need the expected column headers?
            </span>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleDownloadTemplate}
            >
              <Download className="mr-1.5 h-3.5 w-3.5 text-emerald-600" />
              Download Sample Template
            </Button>
          </div>

          <div className="space-y-2">
            <Label htmlFor="product-csv-file">Choose CSV File (.csv)</Label>
            <Input
              id="product-csv-file"
              type="file"
              accept=".csv,text/csv"
              onChange={handleFileChange}
            />
            {fileName && (
              <p className="text-xs text-emerald-700 dark:text-emerald-400">
                Loaded file: <strong>{fileName}</strong>
              </p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="product-csv-preview">
              CSV Content (Editable Preview)
            </Label>
            <Textarea
              id="product-csv-preview"
              rows={6}
              value={csvText}
              onChange={(e) => setCsvText(e.target.value)}
              placeholder="name,slug,category,brand,country_of_origin,price,sale_price,stock,status,short_description,full_description,image_url,tags"
              className="font-mono text-xs"
            />
          </div>

          {rowErrors.length > 0 && (
            <div
              role="alert"
              className="max-h-32 overflow-y-auto rounded-md border border-destructive/40 bg-destructive/10 p-3 text-xs text-destructive"
            >
              <p className="font-semibold">Rows skipped due to validation:</p>
              <ul className="mt-1 list-disc space-y-0.5 pl-4">
                {rowErrors.map((err, idx) => (
                  <li key={idx}>{err}</li>
                ))}
              </ul>
            </div>
          )}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={isPending}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={isPending || !csvText.trim()}
              className="bg-emerald-600 text-white hover:bg-emerald-700"
            >
              {isPending ? (
                <>
                  <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
                  Importing...
                </>
              ) : (
                <>
                  <Upload className="mr-1.5 h-4 w-4" />
                  Run CSV Import
                </>
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}