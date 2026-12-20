import type { ReactNode } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { CARD_HOVER } from "./dashboard-styles";

interface ChartCardProps {
  title: string;
  description: string;
  className?: string;
  contentClassName?: string;
  children: ReactNode;
}

/** A titled card that frames one chart. */
export function ChartCard({
  title,
  description,
  className,
  contentClassName,
  children,
}: ChartCardProps) {
  return (
    <Card className={cn(className, CARD_HOVER)}>
      <CardHeader className="pb-3">
        <CardTitle className="text-base">{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent className={contentClassName}>{children}</CardContent>
    </Card>
  );
}
