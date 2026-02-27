import { useEffect } from "react";
import { contrastForeground } from "@/lib/color-utils";

/**
 * Applies a hex color as the `--primary` and `--primary-foreground` CSS
 * custom properties on `:root`. Safe to call on every render — the effect
 * only fires when `hex` changes.
 */
export function usePrimaryColor(hex: string): void {
    useEffect(() => {
        if (!hex || !/^#[0-9a-fA-F]{6}$/.test(hex)) return;
        document.documentElement.style.setProperty("--primary", hex);
        document.documentElement.style.setProperty("--primary-foreground", contrastForeground(hex));
    }, [hex]);
}
