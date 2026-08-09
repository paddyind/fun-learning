import { Calculator, FlaskConical, BookOpen, Globe2, Leaf, HelpCircle, type LucideIcon } from "lucide-react";

const ICONS: Record<string, LucideIcon> = {
  Calculator,
  FlaskConical,
  BookOpen,
  Globe2,
  Leaf,
};

export function getSubjectIcon(name: string): LucideIcon {
  return ICONS[name] ?? HelpCircle;
}
