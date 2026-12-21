import { useEffect, useState } from "react";
import { Gem } from "lucide-react";
import { useParams } from "react-router-dom";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { industryService } from "@/services/industryService";
import { formatMgToGrams, formatPaiseToInr } from "@/utils/formatters";

export function PublicCataloguePage() {
  const { slug } = useParams();
  const [data, setData] = useState<Awaited<ReturnType<typeof industryService.getPublicCatalogue>> | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!slug) return;
    industryService
      .getPublicCatalogue(slug)
      .then(setData)
      .catch(() => setError("Catalogue not found or unpublished."));
  }, [slug]);

  if (error) {
    return <p className="py-12 text-center text-sm text-destructive">{error}</p>;
  }
  if (!data) {
    return <p className="py-12 text-center text-sm text-muted-foreground">Loading catalogue...</p>;
  }

  return (
    <div className="space-y-6">
      <div className="space-y-1 text-center">
        <Badge variant="secondary" className="gap-1">
          <Gem className="h-3.5 w-3.5 text-primary" />
          Upayog Jewellery Catalogue
        </Badge>
        <h1 className="text-3xl font-bold">{data.catalogue.title}</h1>
        {data.catalogue.description ? (
          <p className="text-sm text-muted-foreground">{data.catalogue.description}</p>
        ) : null}
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {data.items.map((item) => (
          <Card key={item.id}>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="text-base">{item.name}</CardTitle>
                <Badge variant="outline">{item.purity}</Badge>
              </div>
              <CardDescription className="font-mono text-xs">
                {item.itemCode} {item.huid ? `• HUID ${item.huid}` : ""}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              <p className="font-mono text-xs text-muted-foreground">
                Net Weight: {formatMgToGrams(item.netWeightMg)}
              </p>
              {item.valuation ? (
                <p className="font-mono text-lg font-bold text-primary">
                  {formatPaiseToInr(item.valuation.totalIndicativePaise)}
                </p>
              ) : null}
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
