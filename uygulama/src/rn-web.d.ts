/**
 * React Native Web'in desteklediği ama React Native tiplerinde olmayan özellikler (yalnız web'de etkili).
 *  - aria-current: menü / sekme / sayfalama (eski panel aria-current="page")
 */
import "react-native";

declare module "react-native/Libraries/Components/View/ViewAccessibility" {
  interface AccessibilityProps {
    "aria-current"?: "page" | "step" | "location" | "date" | "time" | "true" | "false" | boolean;
    "aria-controls"?: string;
    "aria-haspopup"?: "dialog" | "listbox" | "menu" | "true" | boolean;
    "aria-describedby"?: string;
    "aria-autocomplete"?: "list" | "none" | "inline" | "both";
    "aria-activedescendant"?: string;
    "aria-invalid"?: boolean;
    "aria-required"?: boolean;
    "aria-pressed"?: boolean;
    "aria-atomic"?: boolean;
    "aria-multiline"?: boolean;
    title?: string;
  }
}
